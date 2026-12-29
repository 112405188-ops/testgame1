/* ==========================================================================
   《水豚激流大競速》 Web Audio Cartoon Synthesizer (BGM & Cute SFX)
   ========================================================================== */

class SoundSystem {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.bgmTimer = null;
    this.step = 0;
    this.isPlayingBgm = false;
  }

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted) {
      this.stopBgm();
    } else {
      this.init();
      if (this.wantBgm) this.startBgm();
    }
    return this.muted;
  }

  playTone(freq, duration = 0.12, type = 'triangle', vol = 0.15, slideTo = null, delay = 0) {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
    }

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playClick() {
    this.playTone(580, 0.07, 'sine', 0.14, 780);
  }

  playSelect() {
    this.playTone(523.25, 0.08, 'triangle', 0.15);
    this.playTone(659.25, 0.11, 'triangle', 0.15, null, 0.06);
  }

  playReady() {
    this.playTone(523.25, 0.08, 'triangle', 0.16);
    this.playTone(659.25, 0.08, 'triangle', 0.16, null, 0.07);
    this.playTone(783.99, 0.16, 'triangle', 0.18, null, 0.14);
  }

  playCountdown(isGo = false) {
    if (isGo) {
      this.playTone(784, 0.12, 'square', 0.12);
      this.playTone(1046.5, 0.32, 'triangle', 0.22, null, 0.08);
    } else {
      this.playTone(440, 0.16, 'triangle', 0.18);
    }
  }

  playPaddle() {
    this.playTone(210, 0.07, 'sine', 0.06, 130);
  }

  playOrange() {
    this.playTone(880, 0.08, 'sine', 0.14);
    this.playTone(1174.66, 0.14, 'sine', 0.15, null, 0.05);
  }

  playBoost() {
    this.playTone(330, 0.1, 'sawtooth', 0.1);
    this.playTone(494, 0.1, 'sawtooth', 0.11, null, 0.07);
    this.playTone(659, 0.12, 'sawtooth', 0.12, null, 0.14);
    this.playTone(987, 0.28, 'triangle', 0.18, 1250, 0.2);
  }

  playShield() {
    this.playTone(480, 0.15, 'sine', 0.15, 760);
    this.playTone(760, 0.2, 'sine', 0.14, 960, 0.1);
  }

  playShieldPop() {
    this.playTone(720, 0.12, 'sine', 0.16, 320);
  }

  playHit() {
    this.playTone(190, 0.22, 'sawtooth', 0.16, 75);
    this.playTone(140, 0.25, 'triangle', 0.16, 60, 0.04);
  }

  playBounce() {
    this.playTone(300, 0.18, 'sine', 0.18, 680);
  }

  playWin() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
    const times = [0, 0.11, 0.22, 0.34, 0.5, 0.63];
    const durs = [0.1, 0.1, 0.1, 0.16, 0.11, 0.38];
    notes.forEach((n, i) => {
      this.playTone(n, durs[i], 'triangle', 0.2, null, times[i]);
    });
  }

  startBgm() {
    this.wantBgm = true;
    if (this.muted || this.isPlayingBgm) return;
    this.init();
    if (!this.ctx) return;
    this.isPlayingBgm = true;

    // Cheerful tropical marimba river racing loop
    const melody = [
      523.25, 659.25, 783.99, 659.25, 880.0, 783.99, 659.25, 587.33,
      523.25, 659.25, 783.99, 1046.5, 880.0, 783.99, 659.25, 783.99,
      587.33, 698.46, 880.0, 698.46, 783.99, 659.25, 587.33, 523.25,
      587.33, 659.25, 698.46, 783.99, 880.0, 987.77, 1046.5, 783.99
    ];
    const bass = [
      261.63, 0, 196.0, 0, 220.0, 0, 196.0, 0,
      261.63, 0, 196.0, 0, 220.0, 0, 246.94, 0,
      293.66, 0, 220.0, 0, 196.0, 0, 261.63, 0,
      174.61, 0, 196.0, 0, 261.63, 0, 196.0, 0
    ];

    this.bgmTimer = setInterval(() => {
      if (this.muted || !this.isPlayingBgm) return;
      const idx = this.step % melody.length;
      const m = melody[idx];
      const b = bass[idx];
      if (m) this.playTone(m, 0.13, 'triangle', 0.055);
      if (b) this.playTone(b, 0.16, 'sine', 0.065);
      this.step++;
    }, 175);
  }

  stopBgm() {
    this.isPlayingBgm = false;
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }
}

window.soundFX = new SoundSystem();
