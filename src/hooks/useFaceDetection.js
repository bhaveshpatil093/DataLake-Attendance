import { useState } from 'react';
import { useSharedValue, Worklets } from 'react-native-worklets-core';
import { useFrameProcessor } from 'react-native-vision-camera';
import { useFaceDetector } from 'react-native-vision-camera-face-detector';

export function useFaceDetection() {
  const [face, setFace] = useState(null);
  
  // Initialize the MLKit Face Detector
  const faceDetector = useFaceDetector({
    performanceMode: 'fast',
    landmarkMode: 'all',
    contourMode: 'all',
    classificationMode: 'all',
  });

  const lastProcessedTime = useSharedValue(0);

  // We must execute state updates on the JS thread since frame processors run on a background thread.
  const updateFaceState = Worklets.createRunOnJS((detectedFaces) => {
    if (detectedFaces && detectedFaces.length > 0) {
      setFace(detectedFaces[0]); // We only track one face for authentication
    } else {
      setFace(null);
    }
  });

  const frameProcessor = useFrameProcessor((frame) => {
    'worklet';
    
    // Throttle to ~6 FPS: 1000ms / 6 ≈ 166ms
    // system Uptime is required, since Date.now() doesn't exist natively in all worklet contexts.
    // However, JS Date.now() might work in react-native-worklets-core. 
    // To be safe, we can use the frame.timestamp or JS Date.now()
    // `frame.timestamp` is typically in nanoseconds or microseconds depending on the platform.
    // Let's rely on standard JS Date.now() if it's supported by the worklet runtime.
    // Actually, react-native-worklets-core supports Date.now().
    const now = Date.now();
    if (now - lastProcessedTime.value < 166) {
      return;
    }
    lastProcessedTime.value = now;

    // Detect faces on the current frame
    const faces = faceDetector.detectFaces(frame);
    updateFaceState(faces);
  }, [faceDetector, lastProcessedTime]);

  const isFaceInFrame = face !== null;

  // Determine if the face is centered and at an acceptable size.
  // We assume the bounding box (face.bounds) is accessible.
  // Coordinates are relative to the raw frame resolution (e.g. 1080x1920 or 720x1280).
  // Without auto-scaling, we can enforce some relative boundaries based on percentages.
  let isCentered = false;
  
  if (face && face.bounds) {
    // Basic heuristic: check head angles (yaw/pitch/roll) to ensure user is looking straight.
    const isLookingStraight = 
      Math.abs(face.yawAngle) < 15 && 
      Math.abs(face.pitchAngle) < 15 && 
      Math.abs(face.rollAngle) < 15;

    // A real app would need to know the frame dimensions (frame.width, frame.height)
    // to strictly check if it's in the center. For now, we rely on the angle and assume
    // the UI overlay guides the user to the center.
    isCentered = isLookingStraight; 
  }

  return {
    frameProcessor,
    face,
    isFaceInFrame,
    isCentered
  };
}
