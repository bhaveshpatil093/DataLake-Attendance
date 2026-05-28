import { useState } from 'react';
import { useFaceDetectorOutput } from 'react-native-vision-camera-face-detector';

export function useFaceDetection() {
  const [face, setFace] = useState(null);
  
  // Initialize the MLKit Face Detector Output
  const faceDetectorOutput = useFaceDetectorOutput({
    performanceMode: 'fast',
    runLandmarks: true,
    runContours: true,
    runClassifications: true,
    onFacesDetected: (faces) => {
      if (faces && faces.length > 0) {
        setFace(faces[0]); // Track the first face
      } else {
        setFace(null);
      }
    },
    onError: (error) => {
      console.warn('Face detection error:', error);
    }
  });

  const isFaceInFrame = face !== null;

  // Determine if the face is centered and at an acceptable size.
  // Basic heuristic: check head angles (yaw/pitch/roll) to ensure user is looking straight.
  let isCentered = false;
  
  if (face && face.bounds) {
    const isLookingStraight = 
      Math.abs(face.yawAngle) < 15 && 
      Math.abs(face.pitchAngle) < 15 && 
      Math.abs(face.rollAngle) < 15;

    isCentered = isLookingStraight; 
  }

  return {
    faceDetectorOutput,
    face,
    isFaceInFrame,
    isCentered
  };
}
