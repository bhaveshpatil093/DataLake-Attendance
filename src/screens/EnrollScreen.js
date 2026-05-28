import React, { useState, useEffect, useRef, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, SafeAreaView, ActivityIndicator, Alert } from 'react-native';
import { Camera, useCameraDevice, useCameraPermission, usePhotoOutput } from 'react-native-vision-camera';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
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

  const [fullName, setFullName] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [department, setDepartment] = useState('');

  const [hasPermission, setHasPermission] = useState(false);
  const [isEnrolling, setIsEnrolling] = useState(false);
  const device = useCameraDevice('front');
  const { requestPermission: requestCameraPermission } = useCameraPermission();

  // v5: Photo output hook
  const photoOutput = usePhotoOutput();

  // Face detection output hook
  const { faceDetectorOutput, face, isFaceInFrame, isCentered } = useFaceDetection();

  // Track if face is stable for a brief moment before allowing capture
  const [isReadyToCapture, setIsReadyToCapture] = useState(false);

  useEffect(() => {
    (async () => {
      const isGranted = await requestCameraPermission();
      setHasPermission(isGranted);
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
      timeout = setTimeout(() => {
        setIsReadyToCapture(true);
      }, 500);
    } else {
      setIsReadyToCapture(false);
    }
    return () => clearTimeout(timeout);
  }, [isFaceInFrame, isCentered]);

  const isFormValid = fullName.trim().length > 0 && employeeId.trim().length > 0;
  const canSubmit = isFormValid && isReadyToCapture && !isEnrolling;

  const handleEnroll = async () => {
    if (!face) {
      showToast('Please align your face in the frame first.', 'error');
      return;
    }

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

      // 2. Capture a photo using the v5 API
      const photoFile = await photoOutput.capturePhotoToFile({}, {});
      const photoPath = `file://${photoFile.filePath}`;

      // 3. Crop the image to the detected face bounding box with 20% margin
      const bounds = face.bounds;
      const marginX = bounds.width * 0.2;
      const marginY = bounds.height * 0.2;
      const originX = Math.max(0, bounds.x - marginX);
      const originY = Math.max(0, bounds.y - marginY);
      // Use a safe minimum size for crop
      const cropWidth = Math.max(10, bounds.width + marginX * 2);
      const cropHeight = Math.max(10, bounds.height + marginY * 2);

      const manipResult = await ImageManipulator.manipulateAsync(
        photoPath,
        [{ crop: { originX, originY, width: cropWidth, height: cropHeight } }],
        { compress: 0.8, format: ImageManipulator.SaveFormat.JPEG, base64: true }
      );

      // 4. Extract face embedding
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
                style={StyleSheet.absoluteFill}
                device={device}
                isActive={!isEnrolling}
                outputs={[photoOutput, faceDetectorOutput]}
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
    paddingBottom: theme.spacing['64'],
  },
  formGroup: {
    marginBottom: theme.spacing['32'],
  },
  inputSpacing: {
    marginBottom: theme.spacing.lg,
  },
  cameraCard: {
    padding: 0,
    overflow: 'hidden',
    aspectRatio: 1,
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
    backgroundColor: 'rgba(62, 207, 142, 0.2)',
  },
  overlayTextContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: theme.spacing.md,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
  },
  overlayText: {
    fontFamily: 'Inter_500Medium',
    fontSize: 14,
    color: theme.colors.canvasWhite,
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
  submitButton: {
    marginTop: 'auto',
  },
});
