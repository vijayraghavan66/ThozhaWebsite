/** Opt-in, procedural sound: a warm low drone (filtered noise + two detuned
 * sines) and short glass-like cues. No files, no autoplay. */
export class Sound {
  private ctx?: AudioContext;
  private master?: GainNode;
  on = false;

  toggle(): boolean {
    if (!this.ctx) this.start();
    this.on = !this.on;
    const g = this.master!.gain;
    g.cancelScheduledValues(this.ctx!.currentTime);
    g.setTargetAtTime(this.on ? 0.5 : 0, this.ctx!.currentTime, 0.4);
    if (this.on) this.ctx!.resume();
    return this.on;
  }

  private start() {
    const c = (this.ctx = new AudioContext());
    this.master = c.createGain(); this.master.gain.value = 0; this.master.connect(c.destination);
    const drone = c.createGain(); drone.gain.value = 0.08; drone.connect(this.master);
    for (const f of [55, 82.6]) {
      const o = c.createOscillator(); o.frequency.value = f; o.detune.value = Math.random() * 8 - 4;
      o.connect(drone); o.start();
    }
    const buf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const n = c.createBufferSource(); n.buffer = buf; n.loop = true;
    const lp = c.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 380;
    const ng = c.createGain(); ng.gain.value = 0.05;
    n.connect(lp).connect(ng).connect(this.master); n.start();
  }

  cue(kind: "move" | "yes" | "no") {
    if (!this.on || !this.ctx) return;
    const c = this.ctx, t = c.currentTime;
    const notes = kind === "yes" ? [660, 990] : kind === "no" ? [330] : [523];
    notes.forEach((f, i) => {
      const o = c.createOscillator(), g = c.createGain();
      o.type = "sine"; o.frequency.value = f;
      g.gain.setValueAtTime(0, t + i * 0.09);
      g.gain.linearRampToValueAtTime(kind === "move" ? 0.03 : 0.06, t + i * 0.09 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.09 + 1.6);
      o.connect(g).connect(this.master!); o.start(t + i * 0.09); o.stop(t + i * 0.09 + 1.7);
    });
  }
}
