import { useState, useEffect, useRef } from 'react';

/**
 * Monitors the MLKit face yaw angle to orchestrate a head turn liveness challenge.
 * The user must start centered, turn their head to the left (yaw < -20 degrees),
 * and return to the center (yaw within ±10 degrees) within 3 seconds.
 * 
 * @param {Object} face - The MLKit face object returned from useFaceDetection.
 * @returns {Object} { headTurnDetected, currentPhase, reset }
 */
export function useHeadTurn(face) {
  const [headTurnDetected, setHeadTurnDetected] = useState(false);
  // Phases: 'idle' | 'awaiting-turn' | 'awaiting-return' | 'completed'
  const [currentPhase, setCurrentPhase] = useState('idle');

  // Timers to enforce the 3 second rule
  const challengeStartTime = useRef(0);

  const TURN_THRESHOLD = -20; // Turn left (negative yaw)
  const CENTER_TOLERANCE = 10; // ±10 degrees is considered centered
  const MAX_SEQUENCE_DURATION_MS = 3000; // Sequence must complete in 3 seconds

  useEffect(() => {
    if (!face) {
      // Reset if the face leaves the frame entirely
      if (currentPhase !== 'completed') {
        reset();
      }
      return;
    }

    if (currentPhase === 'completed') return;

    const yaw = face.yawAngle;
    const now = Date.now();

    // Check for sequence expiration
    if (challengeStartTime.current > 0 && (now - challengeStartTime.current > MAX_SEQUENCE_DURATION_MS)) {
      // Sequence expired, reset
      reset();
      return;
    }

    switch (currentPhase) {
      case 'idle':
        // Start the challenge only when the user is initially centered
        if (yaw > -CENTER_TOLERANCE && yaw < CENTER_TOLERANCE) {
          setCurrentPhase('awaiting-turn');
          challengeStartTime.current = now;
        }
        break;

      case 'awaiting-turn':
        // Wait for the user to turn their head to the left
        if (yaw < TURN_THRESHOLD) {
          setCurrentPhase('awaiting-return');
        }
        break;

      case 'awaiting-return':
        // Wait for the user to turn their head back to the center
        if (yaw > -CENTER_TOLERANCE && yaw < CENTER_TOLERANCE) {
          setCurrentPhase('completed');
          setHeadTurnDetected(true);
        }
        break;

      default:
        break;
    }
  }, [face, currentPhase]);

  const reset = () => {
    setHeadTurnDetected(false);
    setCurrentPhase('idle');
    challengeStartTime.current = 0;
  };

  return { headTurnDetected, currentPhase, reset };
}
