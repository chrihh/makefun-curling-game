// Synthesised rink sounds with WebAudio — no audio files, works offline.
// Granite clacks, sweeping swishes, a sliding rumble and little fanfares.
export class RinkAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.slideNodes = null;
  }
  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    return true;
  }
  toggleMute() { this.muted = !this.muted; if (this.master) this.master.gain.value = this.muted ? 0 : 0.5; return this.muted; }
  noiseBuffer(seconds = 1) {
    const rate = this.ctx.sampleRate;
    const buffer = this.ctx.createBuffer(1, rate * seconds, rate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }
  clack(force = 120) {
    if (!this.ensure() || this.muted) return;
    const t = this.ctx.currentTime;
    const gain = this.ctx.createGain();
    const peak = Math.min(0.85, 0.18 + force / 420);
    gain.gain.setValueAtTime(peak, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(2100 + Math.random() * 500, t);
    osc.frequency.exponentialRampToValueAtTime(640, t + 0.12);
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer(0.2);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass'; filter.frequency.value = 3200; filter.Q.value = 1.4;
    osc.connect(gain); noise.connect(filter); filter.connect(gain);
    gain.connect(this.master);
    osc.start(t); osc.stop(t + 0.18); noise.start(t); noise.stop(t + 0.18);
  }
  swish() {
    if (!this.ensure() || this.muted) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer(0.35);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass'; filter.Q.value = 0.8;
    filter.frequency.setValueAtTime(900, t);
    filter.frequency.linearRampToValueAtTime(2400, t + 0.14);
    filter.frequency.linearRampToValueAtTime(700, t + 0.32);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.22, t + 0.1);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
    src.connect(filter); filter.connect(gain); gain.connect(this.master);
    src.start(t); src.stop(t + 0.36);
  }
  startSlide() {
    if (!this.ensure() || this.muted || this.slideNodes) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer(2); src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 420;
    const gain = this.ctx.createGain(); gain.gain.value = 0.05;
    src.connect(filter); filter.connect(gain); gain.connect(this.master);
    src.start();
    this.slideNodes = { src, gain, filter };
  }
  slideLevel(speed) {
    if (!this.slideNodes) return;
    const t = this.ctx.currentTime;
    this.slideNodes.gain.gain.setTargetAtTime(Math.min(0.13, speed / 3200), t, 0.08);
    this.slideNodes.filter.frequency.setTargetAtTime(260 + speed * 1.5, t, 0.08);
  }
  stopSlide() {
    if (!this.slideNodes) return;
    const { src, gain } = this.slideNodes;
    gain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.06);
    setTimeout(() => { try { src.stop(); } catch (e) { /* already stopped */ } }, 220);
    this.slideNodes = null;
  }
  tone(freq, at, length, type = 'sine', volume = 0.2) {
    const t = this.ctx.currentTime + at;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type; osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(volume, t + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, t + length);
    osc.connect(gain); gain.connect(this.master);
    osc.start(t); osc.stop(t + length + 0.05);
  }
  fanfare(win = true) {
    if (!this.ensure() || this.muted) return;
    const notes = win ? [523.25, 659.25, 783.99, 1046.5] : [392, 329.63, 261.63];
    notes.forEach((freq, i) => this.tone(freq, i * 0.14, 0.5, 'triangle', 0.22));
  }
  click() { if (this.ensure() && !this.muted) this.tone(880, 0, 0.09, 'sine', 0.12); }
  release() { if (this.ensure() && !this.muted) this.tone(196, 0, 0.28, 'sine', 0.16); }
}
