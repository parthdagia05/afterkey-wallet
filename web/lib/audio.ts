/**
 * Tiny synthesized sound engine (Web Audio API, zero audio files).
 * Browsers only allow audio after a user gesture, so nothing plays until start() is
 * called from a click. A module-level singleton lets the story page and the drill
 * share one AudioContext across client-side navigation.
 */
export type SoundName = "charge" | "crack" | "shatter" | "shield" | "whoosh" | "chime" | "blip" | "power";



class Engine {
  private ctx: AudioContext | null = null;
  private master!: GainNode;

  private noise!: AudioBuffer;

  enabled = false;

  get started() { return this.ctx !== null; }

  start() {
    if (this.ctx) { this.ctx.resume(); this.setEnabled(true); return; }
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    this.ctx = ctx;

    this.master = ctx.createGain();
    this.master.gain.value = 0;
    const comp = ctx.createDynamicsCompressor();
    this.master.connect(comp);
    comp.connect(ctx.destination);

    // Room reverb: a decaying-noise impulse response makes synth tones sit in a space
    // instead of sounding like dry oscillators.
    const irLen = Math.floor(ctx.sampleRate * 2.8);
    const ir = ctx.createBuffer(2, irLen, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const ch = ir.getChannelData(c);
      for (let i = 0; i < irLen; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / irLen, 2.6);
    }
    const conv = ctx.createConvolver();
    conv.buffer = ir;
    const wet = ctx.createGain();
    wet.gain.value = 0.38;
    this.master.connect(wet);
    wet.connect(conv);
    conv.connect(comp);

    const nb = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = nb.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.noise = nb;

    // No ambient bed on purpose: silence until something happens. Only short, event-driven sounds play.
    this.setEnabled(true);
  }

  setEnabled(on: boolean) {
    this.enabled = on;
    if (!this.ctx) return;
    this.master.gain.setTargetAtTime(on ? 0.85 : 0, this.ctx.currentTime, 0.35);
    if (on) this.ctx.resume();
  }

  /** Kept for API compatibility; there is no ambient bed to modulate any more. */
  setProgress(_p: number) { void _p; }

  // ---- helpers
  private tone(freq: number, type: OscillatorType, at: number, dur: number, vol: number, attack = 0.005, endFreq?: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = type;
    // humanize: tiny random pitch + timing drift so repeats never sound identical
    const h = 1 + (Math.random() - 0.5) * 0.008;
    at += Math.random() * 0.012;
    o.frequency.setValueAtTime(freq * h, at);
    if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq * h, at + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(vol, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    o.connect(g); g.connect(this.master);
    o.start(at); o.stop(at + dur + 0.05);
  }

  private burst(at: number, dur: number, vol: number, type: BiquadFilterType, f0: number, f1: number, q = 1) {
    const ctx = this.ctx!;
    const s = ctx.createBufferSource();
    s.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, at);
    f.frequency.exponentialRampToValueAtTime(f1, at + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(vol, at + Math.min(0.03, dur / 3));
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    s.connect(f); f.connect(g); g.connect(this.master);
    s.start(at, Math.random()); s.stop(at + dur + 0.05);
  }

  play(name: SoundName) {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime + 0.01;
    switch (name) {
      case "blip":
        this.tone(1500, "sine", t, 0.07, 0.04, 0.003, 950);
        break;
      case "whoosh":
        this.burst(t, 0.9, 0.22, "bandpass", 260, 3600, 1.2);
        break;
      case "power":
        // one soft, short chime
        [880, 1318.5].forEach((f, i) => this.tone(f, "sine", t + i * 0.1, 1.4, 0.05, 0.01));
        break;
      case "charge":
        // rising Shor's-algorithm riser
        this.tone(90, "sawtooth", t, 3.3, 0.14, 1.2, 1100);
        this.tone(135, "square", t, 3.3, 0.05, 1.6, 1650);
        this.burst(t, 3.3, 0.1, "bandpass", 400, 6000, 2);
        break;
      case "crack":
        for (let i = 0; i < 7; i++) this.burst(t + i * 0.1 + Math.random() * 0.05, 0.06, 0.3, "highpass", 2500 + Math.random() * 3000, 6000);
        this.tone(220, "sawtooth", t, 0.7, 0.08, 0.02, 70);
        break;
      case "shatter":
        this.tone(150, "sine", t, 1.5, 0.9, 0.01, 26);
        this.burst(t, 1.7, 0.6, "lowpass", 7000, 180, 0.8);
        for (let i = 0; i < 14; i++) this.tone(2000 + Math.random() * 4500, "sine", t + 0.04 + Math.random() * 0.9, 0.5, 0.05, 0.003);
        break;
      case "shield":
        [329.63, 493.88, 659.25, 987.77].forEach((f, i) => this.tone(f, "sine", t + i * 0.08, 4.5, 0.075, 0.5));
        this.tone(164.8, "triangle", t, 4.5, 0.08, 0.8);
        this.burst(t, 2.2, 0.08, "bandpass", 500, 5200, 3);
        break;
      case "chime":
        [880, 1318.5, 1760, 2637].forEach((f, i) => this.tone(f, "sine", t + i * 0.13, 2.4, 0.075, 0.01));
        break;
    }
  }
}

export const audio = new Engine();
