import { useState, useEffect, useRef, useCallback } from 'react';
import { LivenessStateMachine } from '../utils/livenessStateMachine';
import { useBlink } from './useBlink';
import { useSmile } from './useSmile';
import { useHeadTurn } from './useHeadTurn';

/**
 * Master hook that orchestrates the three liveness challenges in a randomized
 * sequence. Enforces a 15-second total completion limit and manages 
 * transition pauses between challenges.
 */
export function useLiveness(face) {
  // We hold the pure state machine in a ref so it persists across renders
  const machineRef = useRef(new LivenessStateMachine());
  
  // React state to trigger UI updates when the machine state changes
  const [orchestratorState, setOrchestratorState] = useState(machineRef.current.getPublicState());

  // Hook into the specific liveness detectors
  // We must call them unconditionally to obey Rules of Hooks
  const blinkData = useBlink(face);
  const smileData = useSmile(face);
  const headTurnData = useHeadTurn(face);

  const updateReactState = useCallback(() => {
    setOrchestratorState(machineRef.current.getPublicState());
  }, []);

  const start = useCallback(() => {
    machineRef.current.start();
    // Reset all sub-hooks to guarantee clean slate
    blinkData.reset();
    smileData.reset();
    headTurnData.reset();
    updateReactState();
  }, [blinkData, smileData, headTurnData, updateReactState]);

  const reset = useCallback(() => {
    machineRef.current.reset();
    blinkData.reset();
    smileData.reset();
    headTurnData.reset();
    updateReactState();
  }, [blinkData, smileData, headTurnData, updateReactState]);

  // Main Loop: Evaluate timeouts and state progression
  useEffect(() => {
    const machine = machineRef.current;
    if (machine.state === 'idle' || machine.state === 'completed' || machine.state === 'failed') {
      return;
    }

    // Interval to check the 15-second global timeout
    const interval = setInterval(() => {
      if (machine.evaluateTimeout()) {
        updateReactState();
      }
    }, 100);

    return () => clearInterval(interval);
  }, [updateReactState]);

  // Check for Challenge Completion
  useEffect(() => {
    const machine = machineRef.current;
    if (machine.state !== 'active') return;

    const currentChallenge = machine.getPublicState().currentChallenge;
    let challengePassed = false;

    if (currentChallenge === 'blink' && blinkData.blinkCount > 0) {
      challengePassed = true;
    } else if (currentChallenge === 'smile' && smileData.smileDetected) {
      challengePassed = true;
    } else if (currentChallenge === 'headTurn' && headTurnData.headTurnDetected) {
      challengePassed = true;
    }

    if (challengePassed) {
      // Transition to 'success_pause'
      machine.completeCurrentChallenge();
      updateReactState();

      // Wait 1 second (1000ms), then advance
      setTimeout(() => {
        machine.advanceToNextChallenge();
        updateReactState();
      }, 1000);
    }
  }, [
    blinkData.blinkCount, 
    smileData.smileDetected, 
    headTurnData.headTurnDetected, 
    updateReactState
  ]);

  return {
    ...orchestratorState,
    start,
    reset,
    // We optionally expose the current head turn phase so the UI can render arrows
    headTurnPhase: headTurnData.currentPhase
  };
}
