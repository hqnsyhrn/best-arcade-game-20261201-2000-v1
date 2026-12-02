// Procedural WebAudio SFX — no audio files, no network.
// Bounce, swish, buzzer, whistle, score ding, crowd cheer, steal thud.
export class Sfx {
  constructor() {
    this.ctx = null; this.muted = false; this.cheerGain = null;
  }
  ensure() {
    if (!this.ctx) {
      try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { this.ctx = null; }
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  }
  tone(freq, dur, type = 'sine', vol = 0.2, slide = 0) {
    if (this.muted || !this.ensure()) return;
    const t0 = this.ctx.currentTime;
    const o = this.ctx.createOscillator(); const g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t0);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t0 + dur);
    g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g); g.connect(this.ctx.destination);
    o.start(t0); o.stop(t0 + dur + 0.02);
  }
  noise(dur, vol = 0.2, freq = 1200) {
    if (this.muted || !this.ensure()) return;
    const t0 = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.8;
    const g = this.ctx.createGain(); g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(this.ctx.destination); src.start(t0);
  }
  bounce() { this.tone(140, 0.09, 'sine', 0.22, -60); }
  swish() { this.noise(0.28, 0.3, 2600); }
  rim() { this.tone(320, 0.12, 'square', 0.1, -120); }
  ding() { this.tone(880, 0.18, 'triangle', 0.22); this.tone(1320, 0.22, 'triangle', 0.14); }
  steal() { this.tone(180, 0.16, 'sawtooth', 0.18, -80); }
  whistle() { this.tone(2400, 0.14, 'square', 0.08); setTimeout(() => this.tone(2400, 0.2, 'square', 0.08), 160); }
  buzzer() { this.tone(220, 0.7, 'sawtooth', 0.22, -40); }
  cheer() {
    if (this.muted || !this.ensure()) return;
    this.noise(0.9, 0.16, 900); this.noise(0.9, 0.1, 500);
    this.tone(523, 0.3, 'triangle', 0.1); this.tone(659, 0.3, 'triangle', 0.1);
  }
  click() { this.tone(660, 0.06, 'triangle', 0.12); }
}
