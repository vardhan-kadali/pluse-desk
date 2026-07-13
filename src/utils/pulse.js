/**
 * Creates an object to capture client-side keystroke dynamics and
 * compute simulated/real-time pulse scores for instant user feedback.
 */
export const createTypingTracker = () => {
  return {
    startTime: null,
    lastTime: null,
    backspaces: 0,
    totalKeys: 0,
    keyDelays: [],
    capsCount: 0,
    exclamationsCount: 0,
    questionsCount: 0,

    reset() {
      this.startTime = null;
      this.lastTime = null;
      this.backspaces = 0;
      this.totalKeys = 0;
      this.keyDelays = [];
      this.capsCount = 0;
      this.exclamationsCount = 0;
      this.questionsCount = 0;
    },

    recordKey(e) {
      const now = Date.now();

      // Start timer on first keystroke
      if (!this.startTime) {
        this.startTime = now;
      }

      this.totalKeys += 1;

      // Record delays between keys
      if (this.lastTime) {
        const delay = now - this.lastTime;
        // Ignore pauses longer than 6 seconds (assumed break in typing)
        if (delay < 6000) {
          this.keyDelays.push(delay);
        }
      }
      this.lastTime = now;

      // Identify Backspace and Delete keys
      if (e.key === 'Backspace' || e.key === 'Delete') {
        this.backspaces += 1;
      }

      // Check standard input keys
      if (e.key && e.key.length === 1) {
        if (e.key === '!') {
          this.exclamationsCount += 1;
        } else if (e.key === '?') {
          this.questionsCount += 1;
        } else if (e.key >= 'A' && e.key <= 'Z') {
          // Exclude punctuation shifting
          this.capsCount += 1;
        }
      }
    },

    calculateScores(text) {
      const backspace_ratio = this.totalKeys > 0 ? Math.min(1.0, this.backspaces / this.totalKeys) : 0;

      let typing_burst_delta = 0;
      if (this.keyDelays.length >= 3) {
        const sum = this.keyDelays.reduce((a, b) => a + b, 0);
        const mean = sum / this.keyDelays.length;
        const variance = this.keyDelays.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / this.keyDelays.length;
        const stdDev = Math.sqrt(variance);
        // Normalize coefficient of variation
        typing_burst_delta = mean > 0 ? Math.min(1.0, stdDev / mean) : 0;
      }

      // Calculate pause from last key pressed to now
      const now = Date.now();
      const currentPause = this.lastTime ? now - this.lastTime : 0;
      const send_pause_score = Math.min(1.0, currentPause / 5000);

      // Punctuation and capitals intensity
      const capsRatio = text.length > 0 ? (text.match(/[A-Z]/g) || []).length / text.length : 0;
      const excls = (text.match(/!/g) || []).length;
      const qns = (text.match(/\?/g) || []).length;
      const punctuation_intensity = Math.min(1.0, (capsRatio * 0.4) + (excls * 0.35) + (qns * 0.15));

      // Simple client-side sentiment estimation for instant slider feedback
      const lower = text.toLowerCase();
      const angryWords = ['angry', 'furious', 'terrible', 'worst', 'sucks', 'stupid', 'bad', 'waste', 'hate', 'annoyed', 'useless', 'garbage', 'broken', 'nonsense', 'crap'];
      const happyWords = ['thanks', 'great', 'awesome', 'good', 'happy', 'love', 'perfect', 'appreciate', 'nice', 'wonderful'];

      let sentiment_score = 0.0;
      let angryHits = angryWords.filter(w => lower.includes(w)).length;
      let happyHits = happyWords.filter(w => lower.includes(w)).length;

      if (excls > 1 && angryHits > 0) {
        angryHits += 1;
      }

      if (angryHits > 0) {
        sentiment_score = -0.3 - Math.min(0.7, angryHits * 0.2);
      } else if (happyHits > 0) {
        sentiment_score = 0.3 + Math.min(0.7, happyHits * 0.2);
      }

      const sentimentPenalty = (1.0 - sentiment_score) / 2.0;

      let frustration = Math.round(
        (backspace_ratio * 20) +
        (typing_burst_delta * 20) +
        (send_pause_score * 15) +
        (punctuation_intensity * 15) +
        (sentimentPenalty * 30)
      );
      frustration = Math.max(0, Math.min(100, frustration));

      const sentimentBonus = (sentiment_score + 1.0) / 2.0;
      let trust = Math.round(
        (sentimentBonus * 40) +
        ((1.0 - typing_burst_delta) * 20) +
        ((1.0 - backspace_ratio) * 20) +
        ((1.0 - Math.abs(0.3 - send_pause_score)) * 20)
      );
      trust = Math.max(0, Math.min(100, trust));

      return {
        frustration_index: frustration,
        trust_index: trust,
        metrics: {
          backspace_ratio,
          typing_burst_delta,
          send_pause_score,
          punctuation_intensity,
          currentPause
        }
      };
    }
  };
};
