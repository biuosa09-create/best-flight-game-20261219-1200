// WebAudio synth: engine drone tied to throttle, wind rush tied to speed,
// ring chimes, stall warble, touchdown thump. No audio files anywhere.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(ctx.destination);

    // Engine: two detuned saws through a lowpass, pitch follows throttle.
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 420; filter.Q.value = 2;
    this.oscA = ctx.createOscillator(); this.oscA.type = 'sawtooth';
    this.oscB = ctx.createOscillator(); this.oscB.type = 'square';
    this.oscA.connect(filter); this.oscB.connect(filter);
    filter.connect(this.engineGain); this.engineGain.connect(this.master);
    this.oscA.start(); this.oscB.start();
    this.engineFilter = filter;

    // Wind: looped filtered noise, gain follows airspeed.
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = last * 0.72 + white * 0.28;
      data[i] = last * 1.6;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer; noise.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass'; band.frequency.value = 900; band.Q.value = 0.6;
    this.windGain = ctx.createGain(); this.windGain.gain.value = 0;
    noise.connect(band); band.connect(this.windGain); this.windGain.connect(this.master);
    noise.start();
  }

  update(throttle, speed01, airborne) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const rpm = 52 + throttle * 118;
    this.oscA.frequency.setTargetAtTime(rpm, t, 0.08);
    this.oscB.frequency.setTargetAtTime(rpm * 0.5 + 3, t, 0.08);
    this.engineFilter.frequency.setTargetAtTime(300 + throttle * 900, t, 0.1);
    this.engineGain.gain.setTargetAtTime(this.muted ? 0 : 0.028 + throttle * 0.075, t, 0.1);
    this.windGain.gain.setTargetAtTime(
      this.muted || !airborne ? 0 : Math.pow(speed01, 1.7) * 0.16, t, 0.15);
  }

  tone(freq, dur, type = 'sine', gain = 0.16, when = 0, slideTo = null) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(this.master);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  }

  ringChime(streak) {
    const base = 660 * Math.pow(1.122, Math.min(streak, 8));
    this.tone(base, 0.5, 'sine', 0.18);
    this.tone(base * 1.5, 0.65, 'sine', 0.13, 0.07);
    this.tone(base * 2, 0.8, 'triangle', 0.08, 0.14);
  }

  stallWarble() { this.tone(880, 0.16, 'square', 0.045, 0, 660); }
  click() { this.tone(1250, 0.06, 'triangle', 0.08); }
  thump(hard) {
    this.tone(hard ? 70 : 95, 0.34, 'sine', hard ? 0.34 : 0.2, 0, 42);
    if (hard) this.tone(180, 0.2, 'sawtooth', 0.1, 0.02, 60);
  }
  crash() {
    this.tone(120, 0.9, 'sawtooth', 0.3, 0, 34);
    this.tone(64, 1.1, 'sine', 0.36, 0.05, 28);
  }
  fanfare() {
    [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.55, 'triangle', 0.16, i * 0.13));
    this.tone(1319, 0.9, 'sine', 0.14, 0.55);
  }
  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }
}
