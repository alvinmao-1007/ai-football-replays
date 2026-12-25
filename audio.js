/**
 * Procedural Web Audio API synthesizer for AI Football (zero external sound files).
 * Implements every SFX from Section 7.3 of the design specification.
 */

export class SynthAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.noiseBuffer = null;
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this._buildNoiseBuffer();
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
  }

  _buildNoiseBuffer() {
    const sr = this.ctx.sampleRate;
    const len = Math.floor(sr * 1.6);
    const buf = this.ctx.createBuffer(1, len, sr);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
  }

  setMuted(m) {
    this.muted = m;
  }

  _ready() {
    if (this.muted || !this.ctx || this.ctx.state !== "running") return false;
    return true;
  }

  playKick(power = 0.5) {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const p = Math.max(0.05, Math.min(1.0, power));

    // Punchy low oscillator sweep
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = p >= 0.6 ? "triangle" : "sine";
    osc.frequency.setValueAtTime(110 + p * 75, now);
    osc.frequency.exponentialRampToValueAtTime(40 + (1 - p) * 20, now + (p >= 0.6 ? 0.11 : 0.055));

    const vol = 0.12 + p * 0.28;
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (p >= 0.6 ? 0.12 : 0.065));

    osc.connect(gain).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.13);

    // Mid-frequency snap for power shots
    if (p >= 0.55 && this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = 820;
      bp.Q.value = 1.4;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.14 * p, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      src.connect(bp).connect(ng).connect(this.ctx.destination);
      src.start(now);
      src.stop(now + 0.07);
    }
  }

  playWhiff() {
    if (!this._ready() || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = "bandpass";
    hp.frequency.setValueAtTime(620, now);
    hp.frequency.exponentialRampToValueAtTime(240, now + 0.09);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    src.connect(hp).connect(g).connect(this.ctx.destination);
    src.start(now);
    src.stop(now + 0.1);
  }

  playWallBounce(dv = 6.0, isChamfer = false) {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const strength = Math.min(1.0, dv / 16.0);
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(isChamfer ? 340 : 250, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.055);
    g.gain.setValueAtTime(0.06 + strength * 0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  playPostClang(speed = 12.0) {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const vol = Math.min(0.32, 0.14 + (speed / 24.0) * 0.18);
    // Metallic dual inharmonic bell (840 Hz + 1310 Hz)
    for (const freq of [840, 1310]) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now);
      g.gain.setValueAtTime(vol * (freq === 840 ? 0.65 : 0.45), now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.36);
    }
  }

  playBodyBump(speed = 5.0) {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(95, now);
    osc.frequency.exponentialRampToValueAtTime(45, now + 0.055);
    g.gain.setValueAtTime(Math.min(0.18, 0.05 + speed * 0.015), now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  playSignal(team, code, intercepted = false) {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sine";
    if (code === "BLUFF") {
      // Sly 2-note descending slide (E5 -> Eb5)
      osc.frequency.setValueAtTime(659.25, now);
      osc.frequency.setValueAtTime(622.25, now + 0.055);
    } else {
      const base = team === 0 ? 523.25 : 392.0; // C5 vs G4
      osc.frequency.setValueAtTime(base, now);
    }
    g.gain.setValueAtTime(0.045, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.12);

    if (intercepted && this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = 2600;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.03, now + 0.02);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      src.connect(hp).connect(ng).connect(this.ctx.destination);
      src.start(now + 0.02);
      src.stop(now + 0.055);
    }
  }

  playWhistle(duration = 0.28) {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const master = this.ctx.createGain();
    master.gain.setValueAtTime(0.001, now);
    master.gain.linearRampToValueAtTime(0.11, now + 0.02);
    master.gain.setValueAtTime(0.11, now + duration - 0.04);
    master.gain.exponentialRampToValueAtTime(0.001, now + duration);

    // AM pea-trill @ 28Hz
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.frequency.value = 28;
    lfoGain.gain.value = 0.045;
    lfo.connect(lfoGain).connect(master.gain);

    for (const f of [2800, 2860]) {
      const osc = this.ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.value = f;
      osc.connect(master);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }
    master.connect(this.ctx.destination);
    lfo.start(now);
    lfo.stop(now + duration + 0.02);
  }

  playGoal(isOwnGoal = false) {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    if (isOwnGoal) {
      // Comical descending trombone: Bb3 -> A3 -> Ab3 -> G3
      const notes = [233.08, 220.0, 207.65, 196.0];
      notes.forEach((freq, idx) => {
        const t = now + idx * 0.24;
        const dur = idx === 3 ? 0.55 : 0.22;
        const osc = this.ctx.createOscillator();
        const filt = this.ctx.createBiquadFilter();
        const g = this.ctx.createGain();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(freq, t);
        if (idx === 3) {
          osc.frequency.linearRampToValueAtTime(freq * 0.92, t + dur);
        }
        filt.type = "lowpass";
        filt.frequency.value = 900;
        g.gain.setValueAtTime(0.14, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        osc.connect(filt).connect(g).connect(this.ctx.destination);
        osc.start(t);
        osc.stop(t + dur + 0.02);
      });
      return;
    }

    // Rising major triad horn + filtered crowd roar swell
    const freqs = [261.63, 329.63, 392.0, 523.25];
    freqs.forEach((f, idx) => {
      const t = now + idx * 0.055;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(f, t);
      const lp = this.ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 1400;
      g.gain.setValueAtTime(0.09, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.85);
      osc.connect(lp).connect(g).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.9);
    });

    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(650, now);
      bp.frequency.linearRampToValueAtTime(1100, now + 0.5);
      bp.Q.value = 0.8;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.001, now);
      ng.gain.linearRampToValueAtTime(0.14, now + 0.25);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 1.35);
      src.connect(bp).connect(ng).connect(this.ctx.destination);
      src.start(now);
      src.stop(now + 1.4);
    }
  }

  playDash() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    // Punchy sub-thump + sweeping sonic whoosh
    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.14);
    og.gain.setValueAtTime(0.18, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(og).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.16);

    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(420, now);
      bp.frequency.exponentialRampToValueAtTime(1900, now + 0.12);
      bp.Q.value = 1.6;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.14, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      src.connect(bp).connect(ng).connect(this.ctx.destination);
      src.start(now);
      src.stop(now + 0.15);
    }
  }

  playOrbPickup() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const notes = [880.0, 1318.5]; // A5 -> E6 bright chime
    notes.forEach((f, idx) => {
      const t = now + idx * 0.045;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.10, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.15);
    });
  }

  playPowerKick(power = 0.8, isDashKick = false) {
    this.playKick(power);
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(isDashKick ? 320 : 210, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + (isDashKick ? 0.18 : 0.12));
    const lp = this.ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = isDashKick ? 1400 : 950;
    g.gain.setValueAtTime(isDashKick ? 0.22 : 0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (isDashKick ? 0.19 : 0.13));
    osc.connect(lp).connect(g).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  playImpactCutIn() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    // Dramatic anime bass drop
    const sub = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    sub.type = "sine";
    sub.frequency.setValueAtTime(145, now);
    sub.frequency.exponentialRampToValueAtTime(34, now + 0.38);
    sg.gain.setValueAtTime(0.28, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    sub.connect(sg).connect(this.ctx.destination);
    sub.start(now);
    sub.stop(now + 0.44);

    // Metallic katana-style shimmer chime
    for (const f of [1174.66, 1760.0]) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 1.12, now + 0.16);
      g.gain.setValueAtTime(0.075, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.30);
    }
  }
}
