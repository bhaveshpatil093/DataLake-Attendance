import React, { useState, useEffect, useRef, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, SafeAreaView, ActivityIndicator, Alert, Image } from 'react-native';
import { Camera, useCameraDevice } from 'react-native-vision-camera';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { Feather } from '@expo/vector-icons';
import * as Location from 'expo-location';
import * as Device from 'expo-device';
import * as ImageManipulator from 'expo-image-manipulator';
import { MMKV } from 'react-native-mmkv';

const storage = new MMKV();

import Header from '../components/Header';
import TextInput from '../components/TextInput';
import Card from '../components/Card';
import Button from '../components/Button';
import Pill from '../components/Pill';
import { useToast } from '../components/ToastProvider';
import { theme } from '../utils/theme';
import { useFaceDetection } from '../hooks/useFaceDetection';
import { useLiveness } from '../hooks/useLiveness';
import { getFaceByEmployeeId, insertAttendanceLog } from '../services/database';
import { extractFaceEmbedding, compareFaces } from '../utils/faceRecognition';
import { initModel } from '../utils/modelLoader';
import { strings } from '../utils/strings';
import { DEMO_PROFILES } from '../utils/demoData';

export default function VerifyScreen() {
  const navigation = useNavigation();
  const { showToast } = useToast();
  const cameraRef = useRef(null);

  const [employeeId, setEmployeeId] = useState('');
  const [prefetchedFace, setPrefetchedFace] = useState(null);
  const [isVerifying, setIsVerifying] = useState(false);
  const [hasPermission, setHasPermission] = useState(false);
  const [locationPerm, setLocationPerm] = useState(false);

  // Verification State
  const [enrolledRecord, setEnrolledRecord] = useState(null);
  const [isProcessingEmbedding, setIsProcessingEmbedding] = useState(false);
  const [verificationResult, setVerificationResult] = useState(null); // 'success' | 'failure' | null
  const [gpsCoords, setGpsCoords] = useState(null);

  useFocusEffect(
    useCallback(() => {
      // Lazy load the ML model only when screen opens
      initModel().catch(err => console.warn('Model load failed', err));
    }, [])
  );

  const device = useCameraDevice('front');
  
  // Face Detection & Liveness
  const { frameProcessor, face, isFaceInFrame, isCentered } = useFaceDetection();
  
  const { 
    state: livenessState,
    currentChallenge,
    completedChallenges,
    allChallengesPassed,
    timeoutExpired,
    start,
    reset: resetLiveness,
    headTurnPhase,
    activeChallenge
  } = useLiveness(face);

  const handleIdBlur = async () => {
    if (!employeeId) return;
    try {
      const faceRecord = await getFaceByEmployeeId(employeeId);
      if (faceRecord) {
        setPrefetchedFace(faceRecord);
      } else {
        setPrefetchedFace(null);
        showToast(strings.verify.notFound, 'error');
      }
    } catch (e) {
      console.error('Prefetch failed:', e);
    }
  };

  useEffect(() => {
    (async () => {
      const status = await Camera.requestCameraPermission();
      setHasPermission(status === 'granted');
      
      const locStatus = await Location.requestForegroundPermissionsAsync();
      setLocationPerm(locStatus.status === 'granted');
    })();
  }, []);

  const isValidId = employeeId.trim().length > 0;

  const handleStartVerification = async () => {
    // 1. Pre-Flight Check
    const isDemo = storage.getBoolean('DEMO_MODE') || false;
    let record = prefetchedFace || await getFaceByEmployeeId(employeeId);
    
    if (!record && isDemo && DEMO_PROFILES[employeeId]) {
      record = DEMO_PROFILES[employeeId];
    }
    
    if (!record) {
      Alert.alert("Not Enrolled", `No enrollment found for ID ${employeeId}.`);
      return;
    }

    // 2. Check Security Lockout
    const lockoutJson = storage.getString(`lockout_${employeeId}`);
    if (lockoutJson) {
      const lockoutState = JSON.parse(lockoutJson);
      if (lockoutState.count >= 5) {
        const diffMs = Date.now() - lockoutState.lastFailedAt;
        if (diffMs < 30 * 60 * 1000) {
          const remainMins = Math.ceil((30 * 60 * 1000 - diffMs) / 60000);
          Alert.alert(
            "Security Lockout", 
            `Too many failed verification attempts. This ID is locked for ${remainMins} more minutes to prevent brute-force attacks.`
          );
          return;
        } else {
          storage.delete(`lockout_${employeeId}`);
        }
      }
    }
    
    setEnrolledRecord(record);
    setIsVerifying(true);
    setVerificationResult(null);
    start();

    let coords = null;
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === 'granted') {
        const location = await Location.getCurrentPositionAsync({});
        coords = {
          latitude: location.coords.latitude,
          longitude: location.coords.longitude
        };
        setGpsCoords(coords);
      }
    } catch (err) {
      console.warn('GPS fetch failed', err);
      showToast(strings.verify.gpsFailed, 'warning');
    }
  };

  const handleCancel = () => {
    setIsVerifying(false);
    setIsProcessingEmbedding(false);
    resetLiveness();
  };

  const handleRetry = () => {
    setVerificationResult(null);
    setEmployeeId('');
  };

  // 3. Listen for all challenges passed
  useEffect(() => {
    let active = true;
    
    const processFinalVerification = async () => {
      if (!cameraRef.current || !face || !enrolledRecord) return;
      setIsProcessingEmbedding(true);

      try {
        const isDemo = storage.getBoolean('DEMO_MODE') || false;
        const isDemoProfile = isDemo && !!DEMO_PROFILES[employeeId];
        let isMatch = false;
        let score = 0;

        if (isDemoProfile) {
          // Demo Mode Bypass
          isMatch = true;
          score = 0.91; // Simulated confidence
        } else {
          // Real Flow
          const photo = await cameraRef.current.takePhoto({ quality: 80, skipMetadata: true });
          
          const bounds = face.bounds;
          const marginX = bounds.width * 0.2;
          const marginY = bounds.height * 0.2;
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

          const liveEmbedding = await extractFaceEmbedding(manipResult.base64, true);
          const storedEmbedding = new Float32Array(JSON.parse(enrolledRecord.embedding));

          const threshold = 0.75;
          isMatch = compareFaces(storedEmbedding, liveEmbedding, threshold);
          
          let dotProduct = 0;
          let normA = 0; let normB = 0;
          for (let i = 0; i < storedEmbedding.length; i++) {
            dotProduct += storedEmbedding[i] * liveEmbedding[i];
            normA += storedEmbedding[i] * storedEmbedding[i];
            normB += liveEmbedding[i] * liveEmbedding[i];
          }
          score = (normA === 0 || normB === 0) ? 0 : dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
        }

        // Security: Update Lockout state
        if (!isMatch) {
          const lockoutJson = storage.getString(`lockout_${employeeId}`);
          let state = lockoutJson ? JSON.parse(lockoutJson) : { count: 0, lastFailedAt: 0 };
          state.count += 1;
          state.lastFailedAt = Date.now();
          storage.set(`lockout_${employeeId}`, JSON.stringify(state));
        } else {
          storage.delete(`lockout_${employeeId}`);
        }

        // Save to DB
        await insertAttendanceLog(
          employeeId,
          isMatch,
          score,
          Device.modelId || Device.osName || 'Unknown Device',
          gpsCoords?.lat || null,
          gpsCoords?.long || null
        );

        if (active) {
          setIsVerifying(false);
          setIsProcessingEmbedding(false);
          resetLiveness();
          
          navigation.navigate('VerificationResult', {
            isMatch,
            score,
            employee: enrolledRecord,
            employeeId, // pass raw id for failure screen if needed
            timestamp: new Date().toISOString()
          });
        }

      } catch (e) {
        console.error('Verification flow error:', e);
        showToast(e.message || strings.verify.verifyFailed, 'error');
        resetLiveness();
        setIsVerifying(false);
      }
    };

    if (allChallengesPassed && isVerifying && !isProcessingEmbedding) {
      processFinalVerification();
    }

    return () => { active = false; };
  }, [allChallengesPassed, isVerifying, isProcessingEmbedding]);

  let instructionText = strings.verify.instruction;
  if (isProcessingEmbedding) {
    instructionText = strings.verify.processing;
  } else if (isVerifying && activeChallenge) {
    if (activeChallenge.type === 'BLINK') instructionText = strings.verify.liveness.step1;
    if (activeChallenge.type === 'HEAD_TURN' && headTurnPhase === 'left') instructionText = strings.verify.liveness.step2_left;
    if (activeChallenge.type === 'HEAD_TURN' && headTurnPhase === 'right') instructionText = strings.verify.liveness.step2_right;
    if (activeChallenge.type === 'SMILE') instructionText = strings.verify.liveness.step3;
  }
  
  if (allChallengesPassed) {
    instructionText = strings.verify.liveness.passed;
  } else if (timeoutExpired) {
    instructionText = strings.verify.liveness.failed;
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <Header />
      
      <ScrollView contentContainerStyle={styles.scrollContainer} showsVerticalScrollIndicator={false}>
        <Text style={styles.sectionHeader}>Verify Identity</Text>
        
        <View style={styles.instructionContainer} accessibilityLiveRegion="polite">
          <Text style={styles.instructionText}>{instructionText}</Text>
        </View>

        <View style={styles.formGroup}>
          <TextInput
            label="Employee ID"
            placeholder="Enter Employee ID"
            value={employeeId}
            onChangeText={setEmployeeId}
            onBlur={handleIdBlur}
            editable={!isVerifying}
            autoCapitalize="none"
          />
        </View>

        <Card style={styles.cameraCard}>
          {hasPermission && device ? (
            <View style={styles.cameraWrapper}>
              <Camera
                ref={cameraRef}
                style={StyleSheet.absoluteFill}
                device={device}
                isActive={isVerifying && !isProcessingEmbedding}
                photo={true}
                frameProcessor={frameProcessor}
                pixelFormat="yuv"
              />
              {/* Overlay Bounding Box */}
              {isVerifying && !isProcessingEmbedding && (
                <View style={[
                  styles.boundingBox,
                  isFaceInFrame && styles.boundingBoxActive,
                  isCentered && styles.boundingBoxCentered
                ]} />
              )}
              {(!isVerifying || isProcessingEmbedding) && (
                <View style={styles.cameraPlaceholder}>
                  <Feather name="camera-off" size={32} color={theme.colors.inkMute} />
                  <Text style={styles.cameraPlaceholderText}>Camera inactive</Text>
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

        {isVerifying && (
          <View style={styles.livenessContainer}>
            {/* 3-Step Progress Indicator */}
            <View style={styles.progressRow}>
              {[0, 1, 2].map((index) => {
                const isCompleted = completedChallenges.length > index;
                return (
                  <View 
                    key={index} 
                    style={[
                      styles.progressCircle, 
                      isCompleted && styles.progressCircleActive
                    ]}
                  />
                );
              })}
            </View>

            <Text style={[
              styles.instructionText,
              (allChallengesPassed || livenessState === 'success_pause') && styles.instructionTextSuccess,
              timeoutExpired && styles.instructionTextError
            ]}>
              {instructionText}
            </Text>
          </View>
        )}

        <View style={styles.buttonContainer}>
          {!isVerifying ? (
            <Button
              label="Start Verification"
              variant="primary"
              onPress={handleStartVerification}
              disabled={!isValidId}
            />
          ) : (
            <Button
              label="Cancel"
              variant="outline"
              onPress={handleCancel}
            />
          )}
        </View>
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
    flexGrow: 1,
  },
  sectionHeader: {
    fontFamily: 'Inter_500Medium',
    fontSize: 28,
    color: theme.colors.ink,
    letterSpacing: -0.5,
    marginBottom: theme.spacing.xl,
  },
  formGroup: {
    marginBottom: theme.spacing.xl,
  },
  cameraCard: {
    padding: 0,
    overflow: 'hidden',
    height: 380, // Tall card for verification
    marginBottom: theme.spacing.xl,
    borderWidth: 1,
    borderColor: theme.colors.hairline,
    borderRadius: theme.radius.lg, // 12px
  },
  cameraWrapper: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: theme.colors.canvasNight,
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
  cameraPlaceholder: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: theme.colors.canvasSoft,
  },
  cameraPlaceholderText: {
    ...theme.typography.caption,
    color: theme.colors.inkMute,
    marginTop: theme.spacing.md,
  },
  livenessContainer: {
    alignItems: 'center',
    marginBottom: theme.spacing.xl,
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: theme.spacing.md,
    gap: theme.spacing.md,
  },
  progressCircle: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: theme.colors.hairlineStrong,
  },
  progressCircleActive: {
    backgroundColor: theme.colors.primaryEmerald,
  },
  instructionText: {
    fontFamily: 'Inter_500Medium',
    fontSize: 18,
    color: theme.colors.ink,
    textAlign: 'center',
  },
  instructionTextSuccess: {
    color: theme.colors.primaryEmerald,
  },
  instructionTextError: {
    color: theme.colors.danger, // Red for timeout/error
  },
  buttonContainer: {
    marginTop: 'auto',
  },
});
