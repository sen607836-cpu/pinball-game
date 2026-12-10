// SoundEngine: every sound the game makes is synthesized with WebAudio.
// No audio files are shipped, so the game has nothing to load over the
// network. Sounds are short oscillator blips; mute toggles all of them.
export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.enabled = false;
  }

  // Browsers only let audio start after a user gesture, so the first
  // key press or click unlocks the context. Calling this is harmless
  // before any gesture: it just does nothing until one happens.
  unlock() {
    if (this.enabled) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.enabled = true;
    } catch {
      this.enabled = false;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  /** A short tone. freq slides to freqEnd over `dur` seconds. */
  blip(freq, dur = 0.07, type = 'square', vol = 0.05, freqEnd = null) {
    if (!this.enabled || this.muted || !this.ctx) return;
    try {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      if (freqEnd) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t + dur);
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    } catch {
      // Audio is decoration; a failure must never break the game.
    }
  }

  bumper() { this.blip(180, 0.08, 'square', 0.06, 90); }
  sling() { this.blip(320, 0.05, 'square', 0.04, 180); }
  flipper() { this.blip(700, 0.03, 'triangle', 0.03, 500); }
  target() { this.blip(520, 0.06, 'square', 0.05, 780); }
  rollover() { this.blip(880, 0.09, 'sine', 0.05, 1320); }
  ramp() {
    this.blip(440, 0.1, 'sine', 0.05, 880);
    setTimeout(() => this.blip(660, 0.1, 'sine', 0.05, 1320), 90);
  }
  letter() { this.blip(1040, 0.12, 'sine', 0.06, 1560); }
  lock() {
    this.blip(392, 0.1, 'triangle', 0.06);
    setTimeout(() => this.blip(523, 0.1, 'triangle', 0.06), 100);
    setTimeout(() => this.blip(659, 0.14, 'triangle', 0.06), 200);
  }
  jackpot() {
    [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.blip(f, 0.12, 'square', 0.05), i * 80));
  }
  drain() { this.blip(300, 0.35, 'sawtooth', 0.04, 70); }
  launch() { this.blip(200, 0.25, 'sine', 0.05, 900); }
  gameOver() {
    [392, 330, 262, 196].forEach((f, i) => setTimeout(() => this.blip(f, 0.18, 'triangle', 0.05), i * 160));
  }
  start() {
    [262, 392, 523].forEach((f, i) => setTimeout(() => this.blip(f, 0.1, 'triangle', 0.05), i * 90));
  }
}
