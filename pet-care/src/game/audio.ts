/** Tiny synthesized sound effects (no audio files needed). */
export class Sfx {
  muted = false;
  private ctx: AudioContext | null = null;
  private last = new Map<string, number>();

  /** Browsers only allow audio after a user gesture: call this from one. */
  unlock() {
    this.ctx ??= new AudioContext();
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  private ready(key: string, gapMs: number): boolean {
    if (this.muted || !this.ctx) return false;
    const now = performance.now();
    if (now - (this.last.get(key) ?? 0) < gapMs) return false;
    this.last.set(key, now);
    return true;
  }

  private tone(freq: number, dur: number, opts: { type?: OscillatorType; vol?: number; to?: number; delay?: number } = {}) {
    const ctx = this.ctx!;
    const start = ctx.currentTime + (opts.delay ?? 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = opts.type ?? 'sine';
    osc.frequency.setValueAtTime(freq, start);
    if (opts.to) osc.frequency.exponentialRampToValueAtTime(opts.to, start + dur);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(opts.vol ?? 0.12, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  }

  pop() {
    if (this.ready('pop', 60)) this.tone(520 + Math.random() * 200, 0.12, { to: 980 });
  }
  bubble() {
    if (this.ready('bubble', 70)) this.tone(700 + Math.random() * 500, 0.06, { vol: 0.04, to: 1300 });
  }
  sparkle() {
    if (this.ready('sparkle', 90)) this.tone(1400 + Math.random() * 600, 0.15, { type: 'triangle', vol: 0.05 });
  }
  heart() {
    if (this.ready('heart', 150)) this.tone(440 + Math.random() * 80, 0.18, { type: 'triangle', vol: 0.06, to: 620 });
  }
  munch() {
    if (this.ready('munch', 120)) this.tone(150 + Math.random() * 50, 0.07, { type: 'square', vol: 0.04, to: 90 });
  }
  boop() {
    if (this.ready('boop', 300)) this.tone(320, 0.22, { type: 'triangle', to: 170 });
  }
  woof() {
    if (this.ready('woof', 400)) {
      this.tone(380, 0.1, { type: 'sawtooth', vol: 0.05, to: 260 });
      this.tone(420, 0.12, { type: 'sawtooth', vol: 0.05, to: 280, delay: 0.14 });
    }
  }
  chime() {
    if (this.ready('chime', 200)) [660, 880, 1320].forEach((f, i) => this.tone(f, 0.3, { type: 'triangle', vol: 0.08, delay: i * 0.08 }));
  }
}
