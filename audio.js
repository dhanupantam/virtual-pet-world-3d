/**
 * Procedural Web Audio synthesizer for Virtual Pet World 3D Simulator.
 * Provides gentle cozy background music and playful interactive sound effects.
 */
(function (global) {
  class PetAudio {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.bgmEnabled = true;
      this.bgmTimer = null;
      this.bgmStep = 0;
    }

    ensureContext() {
      if (!this.ctx) {
        const Ctx = global.AudioContext || global.webkitAudioContext;
        if (!Ctx) return null;
        this.ctx = new Ctx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    setMuted(muted) {
      this.muted = Boolean(muted);
      if (this.muted) {
        this.stopBgm();
      } else if (this.bgmEnabled) {
        this.startBgm();
      }
    }

    toggleMute() {
      this.setMuted(!this.muted);
      return this.muted;
    }

    playTone(freq, duration, type = 'sine', volume = 0.12, slideTo = null, delay = 0) {
      if (this.muted) return;
      const ctx = this.ensureContext();
      if (!ctx) return;

      const t = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      if (slideTo !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(25, slideTo), t + duration);
      }

      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(volume, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + duration + 0.03);
    }

    playClick() {
      this.playTone(540, 0.06, 'sine', 0.07, 680, 0);
    }

    playBark(pitchScale = 1) {
      this.playTone(320 * pitchScale, 0.09, 'triangle', 0.13, 520 * pitchScale, 0);
      this.playTone(460 * pitchScale, 0.1, 'triangle', 0.1, 280 * pitchScale, 0.09);
    }

    playPet() {
      this.playTone(523.25, 0.12, 'sine', 0.1, null, 0);
      this.playTone(659.25, 0.14, 'sine', 0.1, null, 0.07);
      this.playTone(783.99, 0.18, 'triangle', 0.1, null, 0.14);
    }

    playEat(isLiquid = false) {
      if (isLiquid) {
        this.playTone(360, 0.09, 'sine', 0.09, 540, 0);
        this.playTone(420, 0.1, 'sine', 0.08, 610, 0.14);
      } else {
        this.playTone(210, 0.06, 'square', 0.045, 130, 0);
        this.playTone(260, 0.06, 'triangle', 0.07, 170, 0.12);
        this.playTone(230, 0.06, 'square', 0.045, 140, 0.24);
      }
    }

    playBubble() {
      const base = 380 + Math.random() * 260;
      this.playTone(base, 0.11, 'sine', 0.09, base * 1.65, 0);
    }

    playBounce() {
      this.playTone(220, 0.12, 'sine', 0.11, 410, 0);
    }

    playSqueak() {
      this.playTone(760, 0.09, 'triangle', 0.1, 1080, 0);
      this.playTone(880, 0.08, 'triangle', 0.08, 640, 0.09);
    }

    playSleep() {
      this.playTone(392, 0.24, 'sine', 0.08, null, 0);
      this.playTone(329.63, 0.3, 'sine', 0.08, null, 0.2);
      this.playTone(261.63, 0.42, 'sine', 0.08, null, 0.42);
    }

    playUnlock() {
      [523.25, 659.25, 783.99, 1046.5].forEach((n, i) => {
        this.playTone(n, 0.16, 'triangle', 0.12, null, i * 0.08);
      });
    }

    playRoomSwitch() {
      this.playTone(340, 0.12, 'sine', 0.06, 480, 0);
    }

    startBgm() {
      if (this.muted || !this.bgmEnabled || this.bgmTimer !== null) return;
      const ctx = this.ensureContext();
      if (!ctx) return;

      // Gentle cozy music-box melody in F major / C major
      const notes = [
        523.25, 0, 659.25, 587.33, 523.25, 0, 440.0, 0,
        392.0, 0, 440.0, 523.25, 587.33, 0, 523.25, 0,
        659.25, 0, 783.99, 659.25, 587.33, 0, 523.25, 0,
        440.0, 523.25, 587.33, 0, 523.25, 0, 392.0, 0
      ];
      const bass = [261.63, 196.0, 220.0, 174.61];

      this.bgmTimer = global.setInterval(() => {
        if (this.muted || !this.bgmEnabled) return;
        const idx = this.bgmStep % notes.length;
        const n = notes[idx];
        if (n > 0) {
          this.playTone(n, 0.22, 'sine', 0.028);
        }
        if (idx % 8 === 0) {
          const b = bass[Math.floor(idx / 8) % bass.length];
          this.playTone(b, 0.45, 'triangle', 0.026);
        }
        this.bgmStep += 1;
      }, 280);
    }

    stopBgm() {
      if (this.bgmTimer !== null) {
        global.clearInterval(this.bgmTimer);
        this.bgmTimer = null;
      }
    }
  }

  global.PetSimAudio = new PetAudio();
})(window);
