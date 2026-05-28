import React, { useEffect, useState } from 'react';
import { View, StyleSheet, Text, TouchableOpacity } from 'react-native';
import { Camera, useCameraDevice, useCameraPermission } from 'react-native-vision-camera';
import { useFaceDetection } from '../hooks/useFaceDetection';
import { useLiveness } from '../hooks/useLiveness';
import { Feather } from '@expo/vector-icons';
import { theme } from '../utils/theme';

export default function FaceDetectionCamera({ onFaceCentered }) {
  const [hasPermission, setHasPermission] = useState(false);
  const device = useCameraDevice('front');
  const { requestPermission: requestCameraPermission } = useCameraPermission();
  
  // Custom hook for MLKit face detection
  const { faceDetectorOutput, face, isFaceInFrame, isCentered } = useFaceDetection();
  
  // Master orchestrator hook
  const { 
    state: livenessState,
    currentChallenge,
    allChallengesPassed,
    timeoutExpired,
    start,
    reset,
    headTurnPhase
  } = useLiveness(face);

  // Optionally trigger callback when face is aligned perfectly
  // Start orchestrator automatically when user aligns face
  useEffect(() => {
    if (isCentered && livenessState === 'idle') {
      start();
    }
  }, [isCentered, livenessState, start]);

  // Trigger callback when everything is fully verified
  useEffect(() => {
    if (allChallengesPassed && onFaceCentered) {
      // Small delay for UI to settle
      setTimeout(() => {
        onFaceCentered(face);
      }, 500);
    }
  }, [allChallengesPassed, face, onFaceCentered]);

  useEffect(() => {
    (async () => {
      const isGranted = await requestCameraPermission();
      setHasPermission(isGranted);
    })();
  }, []);

  if (!hasPermission) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.text}>Requesting camera permission...</Text>
      </View>
    );
  }

  if (device == null) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.text}>No front camera found.</Text>
      </View>
    );
  }

  // To map MLKit coordinates (which are based on the video frame) to the UI Screen,
  // we need a generic coordinate mapping. However, for a simple overlay,
  // since device cameras vary drastically in aspect ratio, we can use a centered
  // guide box rather than drawing the exact raw scaled bounding box, OR 
  // we can use a rough auto-scaling strategy if view layout is known.
  // Because MLKit frame coordinates depend on orientation and sensor cropping, 
  // drawing the exact box in React Native via raw frame processor output requires complex math.
  // We will draw a fixed-size overlay guide in the center, and highlight it when `isFaceInFrame` is true.

  return (
    <View style={styles.container}>
      <Camera
        style={StyleSheet.absoluteFill}
        device={device}
        isActive={true}
        outputs={[faceDetectorOutput]}
        pixelFormat="yuv" // Recommended for MLKit performance
      />

      {/* Real-time Bounding Box / Overlay Guide */}
      <View style={styles.overlayContainer}>
        <View style={[
          styles.boundingBox,
          isFaceInFrame && styles.boundingBoxActive,
          isCentered && styles.boundingBoxSuccess
        ]} />
        {/* Feedback Header */}
        <Text style={styles.statusText}>
          {timeoutExpired 
            ? "Verification Timeout"
            : allChallengesPassed
            ? "Liveness Verified ✓"
            : !isFaceInFrame 
            ? "Position your face in the frame" 
            : !isCentered 
            ? "Look straight ahead" 
            : livenessState === 'idle'
            ? "Get Ready"
            : livenessState === 'success_pause'
            ? "Great! ✓"
            : livenessState === 'active'
            ? "Follow the instructions below"
            : ""}
        </Text>
        
        {/* Active Challenge Feedback */}
        {livenessState === 'active' && (
          <View style={styles.feedbackContainer}>
            {currentChallenge === 'blink' && (
              <Text style={styles.challengeText}>Please blink naturally</Text>
            )}
            
            {currentChallenge === 'smile' && (
              <Text style={styles.challengeText}>Now smile</Text>
            )}

            {currentChallenge === 'headTurn' && (
              <View style={styles.headTurnContainer}>
                <Text style={styles.challengeText}>
                  {headTurnPhase === 'awaiting-turn' 
                    ? "Turn head left" 
                    : headTurnPhase === 'awaiting-return'
                      ? "Turn back to center"
                      : "Look straight"}
                </Text>
                <Feather 
                  name={headTurnPhase === 'awaiting-turn' ? "arrow-left" : "arrow-right"} 
                  size={20} 
                  color={theme.colors.primaryEmerald} 
                  style={styles.arrowIcon}
                />
              </View>
            )}
          </View>
        )}

        {/* Retry Button on Timeout */}
        {timeoutExpired && (
          <TouchableOpacity style={styles.retryButton} onPress={reset}>
            <Text style={styles.retryButtonText}>Try Again</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.canvasNight,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: theme.colors.canvasWhite,
  },
  text: {
    fontFamily: 'Inter_400Regular',
    fontSize: 16,
    color: theme.colors.ink,
  },
  overlayContainer: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
  },
  boundingBox: {
    width: 250,
    height: 250,
    borderWidth: 3,
    borderColor: theme.colors.hairlineStrong, // Inactive color
    borderRadius: 12,
    backgroundColor: 'transparent',
  },
  boundingBoxActive: {
    borderColor: theme.colors.primaryEmerald, // Emerald hex 3ecf8e
  },
  boundingBoxSuccess: {
    borderColor: theme.colors.primaryDeep,
    backgroundColor: 'rgba(62, 207, 142, 0.1)', // Slight green tint
  },
  statusText: {
    marginTop: 24,
    fontFamily: 'Inter_500Medium',
    fontSize: 16,
    color: theme.colors.canvasWhite,
    textShadowColor: 'rgba(0, 0, 0, 0.75)',
    textShadowOffset: { width: -1, height: 1 },
    textShadowRadius: 10
  },
  feedbackContainer: {
    marginTop: 12,
    alignItems: 'center',
  },
  challengeText: {
    marginTop: 8,
    fontFamily: 'Inter_500Medium',
    fontSize: 14,
    color: theme.colors.canvasWhite,
    textShadowColor: 'rgba(0, 0, 0, 0.75)',
    textShadowOffset: { width: -1, height: 1 },
    textShadowRadius: 8
  },
  challengeTextSuccess: {
    color: theme.colors.primaryEmerald,
  },
  headTurnContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowIcon: {
    marginTop: 8,
    marginLeft: 8,
    textShadowColor: 'rgba(0, 0, 0, 0.75)',
    textShadowOffset: { width: -1, height: 1 },
    textShadowRadius: 8
  },
  retryButton: {
    marginTop: 32,
    backgroundColor: theme.colors.primaryEmerald,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  retryButtonText: {
    fontFamily: 'Inter_500Medium',
    fontSize: 16,
    color: theme.colors.canvasWhite,
  }
});
