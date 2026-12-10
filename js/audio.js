// Procedural Web Audio API sound synthesizer for Fidget Studio
// Zero external audio files — ultra-low latency tactile feedback.

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.muted = false;
    this.noiseBuffer = null;

    // Continuous ferrofluid hum nodes
    this.ferroHum = null;
  }

  ensureContext() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.72;
      this.masterGain.connect(this.ctx.destination);
      this._createNoiseBuffer();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  _createNoiseBuffer() {
    const sampleRate = this.ctx.sampleRate;
    const length = sampleRate * 1.0;
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.72, this.ctx.currentTime, 0.02);
    }
    if (muted) this.stopFerroHum();
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  // Helper: filtered noise burst
  _noiseBurst(time, duration, filterFreq, q, gainPeak, filterType = 'bandpass') {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, time);
    filter.Q.setValueAtTime(q, time);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(gainPeak, time + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    src.start(time, Math.random() * 0.5, duration + 0.02);
  }

  // =========================================================
  // 1. SWITCHBOARD SOUNDS
  // =========================================================
  playKeySwitch(type = 'blue', isUp = false) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const jitter = 0.96 + Math.random() * 0.08;

    if (type === 'blue') {
      // Sharp clicky transient + plastic thock
      this._noiseBurst(t, isUp ? 0.018 : 0.028, (isUp ? 4200 : 3400) * jitter, 3.2, isUp ? 0.16 : 0.34);
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime((isUp ? 1900 : 2600) * jitter, t);
      osc.frequency.exponentialRampToValueAtTime(320, t + 0.024);
      g.gain.setValueAtTime(isUp ? 0.08 : 0.18, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.028);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.032);
    } else if (type === 'brown') {
      // Tactile bump + warm thock
      this._noiseBurst(t, 0.026, (isUp ? 1800 : 1250) * jitter, 1.8, isUp ? 0.12 : 0.24);
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime((isUp ? 520 : 380) * jitter, t);
      osc.frequency.exponentialRampToValueAtTime(110, t + 0.038);
      g.gain.setValueAtTime(isUp ? 0.1 : 0.22, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.042);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.045);
    } else {
      // MX Red: smooth, deep linear thock
      this._noiseBurst(t, 0.022, (isUp ? 1100 : 750) * jitter, 1.2, isUp ? 0.08 : 0.18, 'lowpass');
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime((isUp ? 260 : 210) * jitter, t);
      osc.frequency.exponentialRampToValueAtTime(72, t + 0.045);
      g.gain.setValueAtTime(isUp ? 0.1 : 0.28, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.055);
    }
  }

  playHeavyToggle(isOn) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const base = isOn ? 1.08 : 0.92;
    // Metallic spring clunk
    this._noiseBurst(t, 0.045, 2200 * base, 2.5, 0.35);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(420 * base, t);
    osc.frequency.exponentialRampToValueAtTime(95 * base, t + 0.055);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1400, t);
    g.gain.setValueAtTime(0.22, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.065);
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.07);
  }

  playRotaryDetent(speed = 1) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const pitch = Math.min(1.4, 0.95 + speed * 0.08);
    this._noiseBurst(t, 0.015, 2900 * pitch, 4.0, 0.2);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1100 * pitch, t);
    osc.frequency.exponentialRampToValueAtTime(280, t + 0.016);
    g.gain.setValueAtTime(0.14, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.018);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.02);
  }

  playSliderNotch(stepIndex = 0) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const freq = 520 + stepIndex * 38;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.55, t + 0.022);
    g.gain.setValueAtTime(0.16, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.025);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.03);
  }

  playMicroButton(pitchMult = 1) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    this._noiseBurst(t, 0.02, 3200 * pitchMult, 3.0, 0.25);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(640 * pitchMult, t);
    osc.frequency.exponentialRampToValueAtTime(190 * pitchMult, t + 0.035);
    g.gain.setValueAtTime(0.24, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.045);
  }

  // =========================================================
  // 2. FERROFLUID AMBIENT MAGNETIC HUM
  // =========================================================
  updateFerroHum(intensity = 0, speed = 0) {
    if (this.muted) return;
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;

    if (!this.ferroHum) {
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc1.type = 'sine';
      osc2.type = 'triangle';
      osc1.frequency.value = 68;
      osc2.frequency.value = 102;

      filter.type = 'lowpass';
      filter.frequency.value = 180;
      filter.Q.value = 3.5;

      gain.gain.value = 0.0001;

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);

      osc1.start();
      osc2.start();

      this.ferroHum = { osc1, osc2, filter, gain };
    }

    const t = ctx.currentTime;
    const clamped = Math.max(0, Math.min(1, intensity));
    const spd = Math.max(0, Math.min(1, speed));
    const targetGain = clamped > 0.02 ? 0.015 + clamped * 0.075 + spd * 0.04 : 0.0001;
    const targetFreq = 62 + clamped * 46 + spd * 35;

    this.ferroHum.gain.gain.setTargetAtTime(targetGain, t, 0.06);
    this.ferroHum.osc1.frequency.setTargetAtTime(targetFreq, t, 0.06);
    this.ferroHum.osc2.frequency.setTargetAtTime(targetFreq * 1.505, t, 0.06);
    this.ferroHum.filter.frequency.setTargetAtTime(160 + clamped * 420 + spd * 300, t, 0.06);
  }

  stopFerroHum() {
    if (this.ferroHum && this.ctx) {
      this.ferroHum.gain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.05);
    }
  }

  // =========================================================
  // 3. POP & CRUNCH LAB SOUNDS
  // =========================================================
  playPop(material = 'bubble', combo = 0, reverse = false) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const comboBoost = 1 + Math.min(combo, 20) * 0.016;
    const jitter = (0.94 + Math.random() * 0.12) * comboBoost;

    if (material === 'bubble') {
      // Crisp plastic bubble pop
      this._noiseBurst(t, 0.022, 2600 * jitter, 2.2, 0.42);
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520 * jitter, t);
      osc.frequency.exponentialRampToValueAtTime(140 * jitter, t + 0.032);
      g.gain.setValueAtTime(0.32, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.038);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.042);
    } else if (material === 'popit') {
      // Silicone dimple bloop/pop
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      if (reverse) {
        osc.frequency.setValueAtTime(340 * jitter, t);
        osc.frequency.exponentialRampToValueAtTime(170 * jitter, t + 0.05);
      } else {
        osc.frequency.setValueAtTime(190 * jitter, t);
        osc.frequency.exponentialRampToValueAtTime(480 * jitter, t + 0.048);
      }
      g.gain.setValueAtTime(0.34, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.058);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.064);
      this._noiseBurst(t + 0.006, 0.018, 1200 * jitter, 2.0, 0.14);
    } else if (material === 'leaf') {
      // Multi-grain dry autumn leaf crunch
      const grains = 4;
      for (let i = 0; i < grains; i++) {
        const dt = i * (0.012 + Math.random() * 0.01);
        const freq = (2400 + Math.random() * 2800) * (0.9 + Math.random() * 0.2);
        this._noiseBurst(t + dt, 0.025 + Math.random() * 0.02, freq, 1.6, 0.22 - i * 0.03);
      }
    } else if (material === 'ice') {
      // Crystalline crack / shatter
      this._noiseBurst(t, 0.045, 5200 * jitter, 2.4, 0.28);
      const freqs = reverse ? [1800, 2950] : [2200, 3600, 4850];
      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f * jitter, t + idx * 0.006);
        g.gain.setValueAtTime(0.11 / (idx + 1), t + idx * 0.006);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09 + idx * 0.02);
        osc.connect(g);
        g.connect(this.masterGain);
        osc.start(t + idx * 0.006);
        osc.stop(t + 0.14);
      });
    }
  }

  // =========================================================
  // 4. RHYTHMIC PACHINKO CHIMES
  // =========================================================
  playChime(normX = 0.5, velocity = 0.7, instrument = 'marimba') {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;

    // C-major / D-minor pentatonic across 2 octaves
    const notes = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
    const idx = Math.max(0, Math.min(notes.length - 1, Math.floor(normX * notes.length)));
    const freq = notes[idx];
    const vol = Math.max(0.06, Math.min(0.32, velocity * 0.26));

    const osc = ctx.createOscillator();
    const g = ctx.createGain();

    if (instrument === 'marimba') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);

      // Woody overtone
      const over = ctx.createOscillator();
      const og = ctx.createGain();
      over.type = 'triangle';
      over.frequency.setValueAtTime(freq * 4, t);
      og.gain.setValueAtTime(vol * 0.22, t);
      og.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
      over.connect(og);
      og.connect(this.masterGain);
      over.start(t);
      over.stop(t + 0.05);
    } else if (instrument === 'glass') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * 2, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol * 0.85, t + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);

      const over = ctx.createOscillator();
      const og = ctx.createGain();
      over.type = 'sine';
      over.frequency.setValueAtTime(freq * 4.02, t);
      og.gain.setValueAtTime(vol * 0.25, t);
      og.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
      over.connect(og);
      og.connect(this.masterGain);
      over.start(t);
      over.stop(t + 0.26);
    } else if (instrument === 'kalimba') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.36);
      this._noiseBurst(t, 0.012, 3200, 3.0, vol * 0.3);
    } else {
      // Synth bell
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * 1.5, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol * 0.9, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
    }

    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.6);
  }

  // =========================================================
  // 5. SAFE-CRACKER DIAL SOUNDS
  // =========================================================
  playDialTick(isSweetSpot = false, nearness = 0) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;

    if (isSweetSpot) {
      // Noticeably heavier, resonant metallic sweet-spot click
      this._noiseBurst(t, 0.032, 1850, 4.5, 0.36);
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(840, t);
      osc.frequency.exponentialRampToValueAtTime(240, t + 0.055);
      g.gain.setValueAtTime(0.32, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.075);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.08);
    } else {
      const pitchShift = 1 - nearness * 0.14;
      this._noiseBurst(t, 0.012, 3400 * pitchShift, 5.0, 0.16 + nearness * 0.08);
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1450 * pitchShift, t);
      osc.frequency.exponentialRampToValueAtTime(520 * pitchShift, t + 0.012);
      g.gain.setValueAtTime(0.09 + nearness * 0.05, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.015);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.018);
    }
  }

  playTumblerDrop() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    this._noiseBurst(t, 0.05, 1100, 2.0, 0.4);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(320, t);
    osc.frequency.exponentialRampToValueAtTime(90, t + 0.085);
    g.gain.setValueAtTime(0.36, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.095);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.1);

    // Subtle confirmation ping
    const ping = ctx.createOscillator();
    const pg = ctx.createGain();
    ping.type = 'sine';
    ping.frequency.setValueAtTime(880, t + 0.04);
    pg.gain.setValueAtTime(0.14, t + 0.04);
    pg.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    ping.connect(pg);
    pg.connect(this.masterGain);
    ping.start(t + 0.04);
    ping.stop(t + 0.24);
  }

  playVaultUnlock() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;

    // Heavy mechanical bolt slide + thunk
    this._noiseBurst(t, 0.12, 700, 1.5, 0.45);
    const thud = ctx.createOscillator();
    const tg = ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(160, t);
    thud.frequency.exponentialRampToValueAtTime(42, t + 0.22);
    tg.gain.setValueAtTime(0.45, t);
    tg.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
    thud.connect(tg);
    tg.connect(this.masterGain);
    thud.start(t);
    thud.stop(t + 0.26);

    // Warm triumphant chord
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t + 0.08 + i * 0.045);
      g.gain.setValueAtTime(0.0001, t + 0.08 + i * 0.045);
      g.gain.linearRampToValueAtTime(0.12, t + 0.1 + i * 0.045);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.65 + i * 0.045);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t + 0.08 + i * 0.045);
      osc.stop(t + 0.72 + i * 0.045);
    });
  }
}

export const sound = new SoundEngine();
