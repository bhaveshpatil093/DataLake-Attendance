import { useState, useEffect, useRef } from 'react';

/**
 * Calculates the Euclidean distance between two 2D points.
 */
function getDistance(p1, p2) {
  return Math.sqrt(Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2));
}

/**
 * Calculates the Eye Aspect Ratio (EAR) using 6 representative points 
 * extracted from the MLKit 16-point eye contour array.
 * 
 * Standard EAR formula: (|p2 - p6| + |p3 - p5|) / (2 * |p1 - p4|)
 * For MLKit 16-point contours:
 * p1 = index 0 (Left-most corner)
 * p4 = index 8 (Right-most corner)
 * p2, p3 = indices 3, 5 (Upper eyelid)
 * p5, p6 = indices 11, 13 (Lower eyelid)
 */
function calculateEAR(eyeContourPoints) {
  if (!eyeContourPoints || eyeContourPoints.length < 16) {
    return 0;
  }
  
  const p1 = eyeContourPoints[0];
  const p2 = eyeContourPoints[3];
  const p3 = eyeContourPoints[5];
  const p4 = eyeContourPoints[8];
  const p5 = eyeContourPoints[11];
  const p6 = eyeContourPoints[13];

  const verticalDist1 = getDistance(p2, p6);
  const verticalDist2 = getDistance(p3, p5);
  const horizontalDist = getDistance(p1, p4);

  if (horizontalDist === 0) return 0; // Avoid division by zero

  const ear = (verticalDist1 + verticalDist2) / (2.0 * horizontalDist);
  return ear;
}

/**
 * Monitors a rolling window of the last 30 Eye Aspect Ratios to detect a complete
 * open -> closed -> open blink cycle.
 * 
 * @param {Object} face - The MLKit face object returned from useFaceDetection.
 * @returns {Object} { blinkCount, lastBlinkTimestamp, reset }
 */
export function useBlink(face) {
  const [blinkCount, setBlinkCount] = useState(0);
  const [lastBlinkTimestamp, setLastBlinkTimestamp] = useState(null);
  
  // Rolling window of recent EAR values
  const earHistory = useRef([]);
  // State machine tracking: 'open' | 'closed'
  const eyeState = useRef('open');
  // Timestamp when the eye closed
  const blinkStartTime = useRef(0);

  const EAR_THRESHOLD = 0.2; // Below this, eyes are considered closed
  const MAX_BLINK_DURATION_MS = 800; // Blinks taking longer than this are ignored

  useEffect(() => {
    if (!face || !face.contours) return;

    const leftEye = face.contours.LEFT_EYE;
    const rightEye = face.contours.RIGHT_EYE;

    if (!leftEye || !rightEye) return;

    const leftEAR = calculateEAR(leftEye);
    const rightEAR = calculateEAR(rightEye);
    
    // Average EAR of both eyes
    const avgEAR = (leftEAR + rightEAR) / 2.0;

    // Maintain a rolling window of size 30
    earHistory.current.push(avgEAR);
    if (earHistory.current.length > 30) {
      earHistory.current.shift();
    }

    const now = Date.now();

    if (avgEAR < EAR_THRESHOLD) {
      // Eyes have closed
      if (eyeState.current === 'open') {
        eyeState.current = 'closed';
        blinkStartTime.current = now;
      }
    } else {
      // Eyes are open
      if (eyeState.current === 'closed') {
        eyeState.current = 'open';
        
        // Calculate how long the eyes were closed
        const blinkDuration = now - blinkStartTime.current;
        
        // If it was a natural rapid blink (debounce fluctuations)
        if (blinkDuration > 50 && blinkDuration <= MAX_BLINK_DURATION_MS) {
          setBlinkCount(prev => prev + 1);
          setLastBlinkTimestamp(now);
        }
      }
    }
  }, [face]);

  const reset = () => {
    setBlinkCount(0);
    setLastBlinkTimestamp(null);
    earHistory.current = [];
    eyeState.current = 'open';
  };

  return { blinkCount, lastBlinkTimestamp, reset };
}
