import { useState, useEffect, useRef } from 'react';

/**
 * Monitors the MLKit smiling probability over a rolling window.
 * Determines if a genuine smile has been held above the 0.75 threshold 
 * for at least 400 milliseconds.
 * 
 * @param {Object} face - The MLKit face object returned from useFaceDetection.
 * @returns {Object} { smileDetected, currentSmileProbability, reset }
 */
export function useSmile(face) {
  const [smileDetected, setSmileDetected] = useState(false);
  const [currentSmileProbability, setCurrentSmileProbability] = useState(0);

  // Moving average window
  const probHistory = useRef([]);
  // Timestamp when the smile first crossed the threshold
  const smileStartTime = useRef(0);

  const SMILE_THRESHOLD = 0.75;
  const HOLD_DURATION_MS = 400; // Smile must be held for 400ms

  useEffect(() => {
    if (!face) {
      // Reset if face leaves the frame
      reset();
      return;
    }

    // smilingProbability might be undefined if classification is still warming up
    if (face.smilingProbability === undefined) return;

    // 1. Maintain a moving average to prevent flickering
    probHistory.current.push(face.smilingProbability);
    if (probHistory.current.length > 15) { // 15 frames roughly equates to ~1 second at 15 FPS
      probHistory.current.shift();
    }

    const sum = probHistory.current.reduce((a, b) => a + b, 0);
    const avgProb = sum / probHistory.current.length;
    
    setCurrentSmileProbability(avgProb);

    // 2. Evaluate threshold
    if (avgProb > SMILE_THRESHOLD) {
      if (smileStartTime.current === 0) {
        // Just started smiling
        smileStartTime.current = Date.now();
      } else {
        // Has been smiling, check duration
        const holdDuration = Date.now() - smileStartTime.current;
        if (holdDuration >= HOLD_DURATION_MS && !smileDetected) {
          setSmileDetected(true);
        }
      }
    } else {
      // Smile dropped below threshold, reset timer
      smileStartTime.current = 0;
    }
  }, [face, smileDetected]);

  const reset = () => {
    setSmileDetected(false);
    setCurrentSmileProbability(0);
    probHistory.current = [];
    smileStartTime.current = 0;
  };

  return { smileDetected, currentSmileProbability, reset };
}
