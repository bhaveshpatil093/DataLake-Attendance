import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, ScrollView, SafeAreaView, ActivityIndicator, Alert } from 'react-native';
import { Camera, useCameraDevice } from 'react-native-vision-camera';
import { useNavigation } from '@react-navigation/native';
import * as ImageManipulator from 'expo-image-manipulator';
import * as FileSystem from 'expo-file-system';

import Header from '../components/Header';
import TextInput from '../components/TextInput';
import Card from '../components/Card';
import Button from '../components/Button';
import { theme } from '../utils/theme';
import { useToast } from '../components/ToastProvider';
import { useFaceDetection } from '../hooks/useFaceDetection';
import { extractFaceEmbedding } from '../utils/faceRecognition';
import { getFaceByEmployeeId, insertEnrolledFace } from '../services/database';
import { initModel } from '../utils/modelLoader';
import { strings } from '../utils/strings';

export default function EnrollScreen() {
  const navigation = useNavigation();
  const { showToast } = useToast();
  const cameraRef = useRef(null);
  
  const [fullName, setFullName] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [department, setDepartment] = useState('');
  
  const [hasPermission, setHasPermission] = useState(false);
  const [isEnrolling, setIsEnrolling] = useState(false);
  const device = useCameraDevice('front');
  
  // Basic face detection for enrollment (we don't need full liveness here)
  const { frameProcessor, face, isFaceInFrame, isCentered } = useFaceDetection();

  // Track if face is stable for a brief moment before allowing capture
  const [isReadyToCapture, setIsReadyToCapture] = useState(false);

  useEffect(() => {
    (async () => {
      const status = await Camera.requestCameraPermission();
      setHasPermission(status === 'granted');
    })();
  }, []);

  useFocusEffect(
    useCallback(() => {
      // Lazy load the ML model only when screen opens
      initModel().catch(err => console.warn('Model load failed', err));
    }, [])
  );

  // Stabilize the capture readiness
  useEffect(() => {
    let timeout;
    if (isFaceInFrame && isCentered) {
      // Require the face to be centered for 500ms before enabling capture
      timeout = setTimeout(() => {
        setIsReadyToCapture(true);
      }, 500);
    } else {
      setIsReadyToCapture(false);
    }
    return () => clearTimeout(timeout);
  }, [isFaceInFrame, isCentered]);

  const getStatusText = () => {
    if (!isFaceInFrame) return "No face detected";
    if (!isCentered) return "Center your face";
    if (!isReadyToCapture) return "Hold still";
    return "Ready to capture";
  };

  const isFormValid = fullName.trim().length > 0 && employeeId.trim().length > 0;
  const canSubmit = isFormValid && isReadyToCapture && !isEnrolling;

  const handleEnroll = async () => {
    if (!cameraRef.current || !face) return;

    setIsEnrolling(true);

    try {
      // 1. Check if employee ID already exists before taking photo
      const existingRecord = await getFaceByEmployeeId(employeeId);
      if (existingRecord) {
        const proceed = await new Promise((resolve) => {
          Alert.alert(
            "Employee Exists",
            `An enrollment for ID ${employeeId} already exists. Do you want to overwrite it?`,
            [
              { text: "Cancel", style: "cancel", onPress: () => resolve(false) },
              { text: "Overwrite", style: "destructive", onPress: () => resolve(true) }
            ]
          );
        });

        if (!proceed) {
          setIsEnrolling(false);
          return;
        }
      }

      // 2. Capture a still frame from Vision Camera
      const photo = await cameraRef.current.takePhoto({
        quality: 80,
        skipMetadata: true
      });

      // 3. Crop the image to the detected face bounding box with 20% margin
      const bounds = face.bounds;
      const marginX = bounds.width * 0.2;
      const marginY = bounds.height * 0.2;

      // Ensure crop dimensions stay within image bounds
      const originX = Math.max(0, bounds.x - marginX);
      const originY = Math.max(0, bounds.y - marginY);
      const cropWidth = Math.min(photo.width - originX, bounds.width + marginX * 2);
      const cropHeight = Math.min(photo.height - originY, bounds.height + marginY * 2);

      const photoUri = photo.path.startsWith('file://') ? photo.path : `file://${photo.path}`;

      const manipResult = await ImageManipulator.manipulateAsync(
        photoUri,
        [{ crop: { originX, originY, width: cropWidth, height: cropHeight } }],
        { compress: 0.8, format: ImageManipulator.SaveFormat.JPEG, base64: true }
      );

      // 4. Pass the cropped face image base64 to extract embedding vector
      // Our utility is currently mocked to use deterministic values based on base64 string
      const embedding = await extractFaceEmbedding(manipResult.base64, true);

      // 5. Save to database
      const embeddingJson = JSON.stringify(Array.from(embedding));
      await insertEnrolledFace(employeeId, fullName, department || 'Field Ops', embeddingJson, manipResult.uri);

      // 6. Success Notification
      showToast(strings.enroll.enrollSuccess, 'success');
      navigation.navigate('EnrollmentSuccess', {
        employee: {
          name: fullName,
          employeeId: employeeId,
          thumbnailUri: manipResult.uri
        }
      });
      // Reset form
      setFullName('');
      setEmployeeId('');
      setDepartment('');
      
    } catch (error) {
      console.error("Enrollment failed:", error);
      showToast(error.message || strings.enroll.enrollFailed, 'error');
    } finally {
      setIsEnrolling(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <Header title={strings.enroll.header} showBack />
      
      <ScrollView contentContainerStyle={styles.scrollContainer}>
        <View style={styles.formGroup}>
          <TextInput
            label={strings.enroll.employeeIdLabel}
            placeholder={strings.enroll.employeeIdPlaceholder}
            value={employeeId}
            onChangeText={setEmployeeId}
            style={styles.inputSpacing}
          />
          <TextInput
            label={strings.enroll.fullNameLabel}
            placeholder={strings.enroll.fullNamePlaceholder}
            value={fullName}
            onChangeText={setFullName}
            style={styles.inputSpacing}
          />
          <TextInput
            label={strings.enroll.deptLabel}
            placeholder={strings.enroll.deptPlaceholder}
            value={department}
            onChangeText={setDepartment}
            style={styles.inputSpacing}
          />
        </View>

        <Card style={styles.cameraCard}>
          {hasPermission && device ? (
            <View style={styles.cameraWrapper}>
              <Camera
                ref={cameraRef}
                style={StyleSheet.absoluteFill}
                device={device}
                isActive={!isEnrolling}
                photo={true}
                frameProcessor={frameProcessor}
                pixelFormat="yuv"
              />
              <View style={[
                styles.boundingBox,
                isFaceInFrame && styles.boundingBoxActive,
                isCentered && styles.boundingBoxCentered,
                isReadyToCapture && styles.boundingBoxReady
              ]} />
              {!isFaceInFrame && (
                <View style={styles.overlayTextContainer}>
                  <Text style={styles.overlayText}>{strings.enroll.alignFace}</Text>
                </View>
              )}
              {isFaceInFrame && isCentered && (
                <View style={[styles.overlayTextContainer, { backgroundColor: theme.colors.primaryEmerald }]}>
                  <Text style={styles.overlayText}>{strings.enroll.holdSteady}</Text>
                </View>
              )}
            </View>
          ) : (
            <View style={styles.cameraPlaceholder}>
              <ActivityIndicator size="small" color={theme.colors.inkMute} />
              <Text style={styles.cameraPlaceholderText}>Loading camera...</Text>
            </View>
          )}
        </Card>

        <Button
          label={isEnrolling ? strings.enroll.processing : strings.enroll.startEnrollment}
          variant="primary"
          onPress={handleEnroll}
          disabled={!canSubmit}
          loading={isEnrolling}
          style={styles.submitButton}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: theme.colors.canvasWhite,
  },
  scrollContainer: {
    padding: theme.spacing.xl,
    paddingBottom: theme.spacing['64'], // 64px padding at bottom
  },
  sectionHeader: {
    fontFamily: 'Inter_500Medium',
    fontSize: 28,
    color: theme.colors.ink,
    letterSpacing: -0.5,
    marginBottom: theme.spacing.xl,
  },
  formGroup: {
    marginBottom: theme.spacing['32'],
  },
  inputSpacing: {
    marginBottom: theme.spacing.lg,
  },
  cameraCard: {
    padding: 0, // Override card padding to let camera fill
    overflow: 'hidden',
    aspectRatio: 1, // 1:1 aspect ratio
    marginBottom: theme.spacing.md,
  },
  cameraWrapper: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  boundingBox: {
    width: '60%',
    height: '60%',
    borderWidth: 3,
    borderColor: theme.colors.hairlineStrong,
    borderRadius: 12,
  },
  boundingBoxActive: {
    borderColor: theme.colors.primaryEmerald,
  },
  boundingBoxCentered: {
    borderColor: theme.colors.primaryDeep,
    backgroundColor: 'rgba(62, 207, 142, 0.1)',
  },
  boundingBoxReady: {
    backgroundColor: 'rgba(62, 207, 142, 0.2)', // Slightly darker green when ready
  },
  cameraPlaceholder: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: theme.colors.canvasSoft,
  },
  cameraPlaceholderText: {
    ...theme.typography.caption,
    color: theme.colors.inkMute,
    marginTop: theme.spacing.md,
  },
  statusLabel: {
    ...theme.typography.body16,
    color: theme.colors.inkMute,
    textAlign: 'center',
    marginBottom: theme.spacing['32'],
  },
  submitButton: {
    marginTop: 'auto',
  },
});
