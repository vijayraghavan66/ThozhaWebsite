/**
 * A small, original ambient sound bed built entirely with Web Audio.
 * Nothing starts until enable() or setEnabled(true) is called.
 */
export class Atmosphere {
  private context?: AudioContext;
  private master?: GainNode;
  private oscillators: OscillatorNode[] = [];
  private filters: BiquadFilterNode[] = [];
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

  /** Gently retune the bed for a chapter, avoiding abrupt transitions. */
  cue(chapter: number): void {
    if (this.disposed || !Number.isFinite(chapter)) return;
    this.chapter = Math.max(0, Math.floor(chapter));
    if (!this.context) return;
    const now = this.context.currentTime;
    const scale = [1, 1.122, 1.26, 1.498, 1.682];
    const shift = scale[this.chapter % scale.length];
    // Slowly shifting the partials gives each chapter a distinct, soft color.
    this.oscillators.forEach((osc, i) => {
      const base = [55, 82.41, 110][i] ?? 55;
      osc.frequency.cancelScheduledValues(now);
      osc.frequency.setTargetAtTime(base * shift, now, 2.8);
    });
    this.filters.forEach((filter, i) => {
      const base = [360, 760, 1450][i] ?? 360;
      filter.frequency.setTargetAtTime(base * (0.92 + (this.chapter % 4) * 0.055), now, 3.5);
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
    try { this.master?.disconnect(); } catch { /* Ignore already-disconnected nodes. */ }
    this.oscillators = [];
    this.filters = [];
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

    // Three nearly sine-like, low-register tones form a restrained evolving drone.
    const specs = [
      { frequency: 55, detune: -3, cutoff: 360, q: 0.45, gain: 0.33 },
      { frequency: 82.41, detune: 2, cutoff: 760, q: 0.35, gain: 0.19 },
      { frequency: 110, detune: -1, cutoff: 1450, q: 0.25, gain: 0.08 },
    ];
    specs.forEach((spec, i) => {
      const osc = context.createOscillator();
      const filter = context.createBiquadFilter();
      const voice = context.createGain();
      osc.type = i === 1 ? 'triangle' : 'sine';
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
