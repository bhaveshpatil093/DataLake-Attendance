/**
 * Shuffles an array in place using the Fisher-Yates algorithm.
 */
function shuffleArray(array) {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * A pure JavaScript state machine for the Liveness Validation Orchestrator.
 * Keeps logic unit-testable and fully decoupled from React hooks.
 */
export class LivenessStateMachine {
  constructor() {
    this.allChallenges = ['blink', 'smile', 'headTurn'];
    this.sequence = [];
    this.currentIndex = 0;
    this.state = 'idle'; // 'idle' | 'active' | 'success_pause' | 'completed' | 'failed'
    this.startTime = null;
    this.MAX_SESSION_DURATION_MS = 15000; // 15 seconds to pass all challenges
  }

  /**
   * Initializes a new session with a randomized sequence of challenges.
   */
  start() {
    this.sequence = shuffleArray(this.allChallenges);
    this.currentIndex = 0;
    this.state = 'active';
    this.startTime = Date.now();
  }

  /**
   * Progresses the machine to the next state upon completing a challenge.
   */
  completeCurrentChallenge() {
    if (this.state !== 'active') return;
    
    // We enter a 1-second pause to show the user a success message
    this.state = 'success_pause';
  }

  /**
   * Called after the success pause duration to load the next challenge
   * or complete the session.
   */
  advanceToNextChallenge() {
    if (this.state !== 'success_pause') return;

    this.currentIndex++;
    if (this.currentIndex >= this.sequence.length) {
      this.state = 'completed';
    } else {
      this.state = 'active';
    }
  }

  /**
   * Manually fails the session.
   */
  fail() {
    this.state = 'failed';
  }

  /**
   * Resets the entire state machine back to idle.
   */
  reset() {
    this.sequence = [];
    this.currentIndex = 0;
    this.state = 'idle';
    this.startTime = null;
  }

  /**
   * Evaluates whether the global 15-second timer has expired.
   * @returns {boolean} True if the session was just marked as failed due to timeout.
   */
  evaluateTimeout() {
    if (this.state !== 'active' && this.state !== 'success_pause') return false;

    const now = Date.now();
    if (now - this.startTime > this.MAX_SESSION_DURATION_MS) {
      this.state = 'failed';
      return true;
    }
    return false;
  }

  /**
   * Returns an object containing all relevant UI state derived from the machine.
   */
  getPublicState() {
    return {
      state: this.state,
      currentChallenge: this.state !== 'idle' ? this.sequence[this.currentIndex] : null,
      completedChallenges: this.sequence.slice(0, this.currentIndex),
      allChallengesPassed: this.state === 'completed',
      timeoutExpired: this.state === 'failed'
    };
  }
}
