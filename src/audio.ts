/**
 * A small, original ambient sound bed built entirely with Web Audio.
 * Nothing starts until enable() or setEnabled(true) is called.
 */
export class Atmosphere {
  private context?: AudioContext;
  private master?: GainNode;
  private oscillators: OscillatorNode[] = [];
  private filters: BiquadFilterNode[] = [];
  private voices: GainNode[] = [];
  private enabled = false;
  private disposed = false;
  private volume = 0.18;
  private chapter = 0;
  private visibilityHandler?: () => void;
  private visibilityAttached = false;

  /** Create/resume audio on a user gesture, then attach visibility handling. */
  async enable(): Promise<void> {
    if (this.disposed) return;
    this.ensureGraph();
    this.attachVisibilityHandler();
    this.enabled = true;
    await this.context?.resume();
    this.applyOutputState();
  }

  /** Enable or mute output without destroying the evolving sound bed. */
  setEnabled(on: boolean): void {
    if (this.disposed) return;
    if (on) {
      this.ensureGraph();
      this.attachVisibilityHandler();
      this.enabled = true;
      // resume() can be gated by browser gesture policy; enable() is awaitable.
      void this.context?.resume().then(() => this.applyOutputState()).catch(() => {});
    } else {
      this.enabled = false;
    }
    this.applyOutputState();
  }

  /** Set master loudness from 0 (silent) to 1 (full configured level). */
  setVolume(v: number): void {
    if (this.disposed) return;
    this.volume = Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0;
    this.applyOutputState();
  }

  /** A soft filtered-noise swell acknowledging a navigation gesture (rising forward, falling back). */
  tick(dir: number): void {
    const c = this.context; if (this.disposed || !this.enabled || !c || !this.master) return;
    const now = c.currentTime, len = Math.floor(c.sampleRate * 0.9);
    const buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / len);
    const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    src.buffer = buf; f.type = 'bandpass'; f.Q.value = 6;
    f.frequency.setValueAtTime(dir > 0 ? 260 : 900, now); f.frequency.exponentialRampToValueAtTime(dir > 0 ? 900 : 240, now + 0.85);
    g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(0.08, now + 0.25); g.gain.linearRampToValueAtTime(0, now + 0.9);
    src.connect(f).connect(g).connect(this.master); src.start(now); src.stop(now + 0.92);
  }

  /** Gently retune the bed for a chapter, avoiding abrupt transitions. */
  cue(chapter: number): void {
    if (this.disposed || !Number.isFinite(chapter)) return;
    this.chapter = Math.max(0, Math.floor(chapter));
    if (!this.context) return;
    const now = this.context.currentTime;
    const cue = CUES[this.chapter % CUES.length];
    // A short retune gives each chapter a clear entrance without clicks.
    this.oscillators.forEach((osc, i) => {
      osc.frequency.cancelScheduledValues(now);
      osc.frequency.setTargetAtTime(cue.notes[i], now, 0.28);
    });
    this.filters.forEach((filter, i) => {
      filter.frequency.cancelScheduledValues(now);
      filter.frequency.setTargetAtTime(cue.cutoffs[i], now, 0.32);
      filter.Q.setTargetAtTime(cue.resonance[i], now, 0.32);
    });
    this.voices.forEach((voice, i) => {
      voice.gain.cancelScheduledValues(now);
      voice.gain.setTargetAtTime(cue.levels[i], now, 0.24);
    });
  }

  /** Stop nodes and release browser resources. Safe to call more than once. */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.enabled = false;
    if (this.visibilityAttached && typeof document !== 'undefined' && this.visibilityHandler) {
      document.removeEventListener('visibilitychange', this.visibilityHandler);
    }
    this.visibilityAttached = false;
    const context = this.context;
    this.oscillators.forEach((osc) => {
      try { osc.stop(); } catch { /* Node may already have stopped. */ }
      try { osc.disconnect(); } catch { /* Ignore already-disconnected nodes. */ }
    });
    this.filters.forEach((filter) => {
      try { filter.disconnect(); } catch { /* Ignore already-disconnected nodes. */ }
    });
    this.voices.forEach((voice) => {
      try { voice.disconnect(); } catch { /* Ignore already-disconnected nodes. */ }
    });
    try { this.master?.disconnect(); } catch { /* Ignore already-disconnected nodes. */ }
    this.oscillators = [];
    this.filters = [];
    this.voices = [];
    this.master = undefined;
    this.context = undefined;
    if (context && context.state !== 'closed') void context.close().catch(() => {});
  }

  private ensureGraph(): void {
    if (this.context || this.disposed) return;
    const AudioContextCtor = typeof window !== 'undefined'
      ? (window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext)
      : undefined;
    if (!AudioContextCtor) return;

    const context = new AudioContextCtor();
    const master = context.createGain();
    master.gain.value = 0;
    master.connect(context.destination);

    // Four quiet partials make a warm, architectural chamber tone.
    const initial = CUES[0];
    const detunes = [-2.5, 1.5, -1, 2];
    const types: OscillatorType[] = ['sine', 'triangle', 'sine', 'sine'];
    const specs = initial.notes.map((frequency, i) => ({
      frequency,
      detune: detunes[i],
      cutoff: initial.cutoffs[i],
      q: initial.resonance[i],
      gain: initial.levels[i],
    }));
    specs.forEach((spec, i) => {
      const osc = context.createOscillator();
      const filter = context.createBiquadFilter();
      const voice = context.createGain();
      osc.type = types[i];
      osc.frequency.value = spec.frequency;
      osc.detune.value = spec.detune;
      filter.type = 'lowpass';
      filter.frequency.value = spec.cutoff;
      filter.Q.value = spec.q;
      voice.gain.value = spec.gain;
      osc.connect(filter);
      filter.connect(voice);
      voice.connect(master);
      osc.start();
      this.oscillators.push(osc);
      this.filters.push(filter);
      this.voices.push(voice);
    });

    this.context = context;
    this.master = master;
    if (this.chapter) this.cue(this.chapter);
  }

  private attachVisibilityHandler(): void {
    if (this.visibilityAttached || typeof document === 'undefined') return;
    // Visibility is handled independently from the user's enabled preference:
    // hidden tabs are muted, then restored when visible if still enabled.
    this.visibilityHandler = () => this.applyOutputState();
    document.addEventListener('visibilitychange', this.visibilityHandler);
    this.visibilityAttached = true;
  }

  private applyOutputState(): void {
    const context = this.context;
    const master = this.master;
    if (!context || !master) return;
    const visible = typeof document === 'undefined' || document.visibilityState === 'visible';
    const target = this.enabled && visible ? this.volume * 0.22 : 0;
    master.gain.cancelScheduledValues(context.currentTime);
    master.gain.setTargetAtTime(target, context.currentTime, target === 0 ? 0.18 : 1.2);
  }
}

// Nine restrained tonal colors: open intervals, suspended chords and close
// dissonances, all voiced low enough to read as atmosphere rather than a tune.
const CUES = [
  { notes: [49, 73.42, 98, 146.83], cutoffs: [260, 560, 980, 1500], resonance: [0.35, 0.32, 0.28, 0.22], levels: [0.30, 0.14, 0.06, 0.018] },
  { notes: [51.91, 61.74, 77.78, 103.83], cutoffs: [300, 640, 1080, 1620], resonance: [0.38, 0.34, 0.3, 0.24], levels: [0.29, 0.12, 0.065, 0.022] },
  { notes: [46.25, 51.91, 69.3, 92.5], cutoffs: [240, 520, 920, 1420], resonance: [0.34, 0.38, 0.3, 0.22], levels: [0.32, 0.10, 0.07, 0.02] },
  { notes: [55, 65.41, 82.41, 110], cutoffs: [280, 600, 1040, 1580], resonance: [0.36, 0.32, 0.28, 0.22], levels: [0.28, 0.13, 0.06, 0.02] },
  { notes: [43.65, 55, 65.41, 87.31], cutoffs: [230, 500, 900, 1380], resonance: [0.34, 0.36, 0.32, 0.24], levels: [0.32, 0.13, 0.055, 0.018] },
  { notes: [49, 51.91, 73.42, 103.83], cutoffs: [270, 580, 1020, 1540], resonance: [0.4, 0.36, 0.3, 0.24], levels: [0.30, 0.09, 0.06, 0.02] },
  { notes: [41.2, 61.74, 69.3, 92.5], cutoffs: [220, 480, 880, 1340], resonance: [0.34, 0.32, 0.36, 0.25], levels: [0.33, 0.12, 0.055, 0.018] },
  { notes: [46.25, 51.91, 77.78, 103.83], cutoffs: [250, 540, 960, 1460], resonance: [0.36, 0.38, 0.3, 0.23], levels: [0.31, 0.10, 0.06, 0.02] },
  { notes: [43.65, 65.41, 77.78, 98], cutoffs: [235, 510, 930, 1440], resonance: [0.35, 0.32, 0.34, 0.23], levels: [0.32, 0.12, 0.06, 0.018] },
];
