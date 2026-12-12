/* Thozha sound identity — original, fully synthesized with the Web Audio API (no samples, no libraries).
   Tone.js / Howler.js were evaluated and rejected: every sound here is generated, so Howler's sample
   playback adds nothing and Tone.js would add ~150 KB for transport features we do not use.
   Palette: D drone (D2 73.4 Hz) with minor-pentatonic partials; warm, physical, restrained. */
const D2 = 73.416, A2 = 110, D3 = 146.83, F3 = 174.61, A3 = 220, C4 = 261.63, D4 = 293.66, A4 = 440, F4 = 349.23, D5 = 587.33;

export function createAudio() {
  let an = null, ctx = null, master = null, bus = null, ambient = null, noiseBuf = null, enabled = false, vol = 0.68;
  const last = {}; const api = { get enabled() { return enabled; } };
  const stored = localStorage.getItem('thozha-sound');

  const rate = (k, ms) => { const t = performance.now(); if (last[k] && t - last[k] < ms) return false; last[k] = t; return true; };
  const ok = () => enabled && ctx && ctx.state === 'running';

  function init() {
    if (ctx) return;
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -20; comp.knee.value = 18; comp.ratio.value = 3.5; comp.attack.value = 0.008; comp.release.value = 0.25;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 9000; lp.Q.value = 0.5;
    master = ctx.createGain(); master.gain.value = 0;
    bus = ctx.createGain();
    // cheap warm room: two filtered feedback delays (no convolver, no samples)
    const wet = ctx.createGain(); wet.gain.value = 0.22;
    const d1 = ctx.createDelay(1); d1.delayTime.value = 0.113; const d2 = ctx.createDelay(1); d2.delayTime.value = 0.171;
    const fb = ctx.createGain(); fb.gain.value = 0.38; const tone = ctx.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 2400;
    bus.connect(d1); bus.connect(d2); d1.connect(tone); d2.connect(tone); tone.connect(fb); fb.connect(d1); fb.connect(d2); tone.connect(wet);
    bus.connect(comp); wet.connect(comp); comp.connect(lp); lp.connect(master); master.connect(ctx.destination); an = ctx.createAnalyser(); an.fftSize = 2048; master.connect(an);
    const n = ctx.sampleRate * 2, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    let br = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; br = (br + 0.02 * w) / 1.02; d[i] = br * 3.2 + w * 0.15; } // soft brown-ish noise
    noiseBuf = b;
  }

  /* Per-scene SFX bus: one-shots route through the current scene bus; api.cut() fades it out (~120 ms) and
     disconnects it, so rapid navigation/reversal never leaves stale sounds ringing. Ambient bed, score and
     friction use bedOut() into a long-lived ducking bus, so dialogue sits ~8 dB above the music. */
  let scene = null, duckG = null;
  function sfxBus() { if (!scene) { scene = ctx.createGain(); scene.connect(bus); } return scene; }
  api.cut = () => { if (!ctx || !scene) return; const old = scene; scene = null; old.gain.setTargetAtTime(0, ctx.currentTime, 0.04); setTimeout(() => old.disconnect(), 400); };
  const duck = () => { if (!duckG) { duckG = ctx.createGain(); duckG.connect(bus); } return duckG; };
  api.duck = (on) => { if (!ctx || !duckG) return; duckG.gain.setTargetAtTime(on ? 0.4 : 1, ctx.currentTime, on ? 0.08 : 0.5); };
  function bedOut(px = 0, py = 0, pz = -1) { const p = ctx.createPanner(); p.panningModel = 'equalpower'; p.positionX.value = px; p.positionY.value = py; p.positionZ.value = pz; p.connect(duck()); return p; }

  /* spatial output: HRTF panner placed from normalized screen coords (x,y in -1..1) */
  function out(px = 0, py = 0, pz = -1) {
    const p = ctx.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 1; p.rolloffFactor = 0.5;
    p.positionX.value = px * 1.6; p.positionY.value = py * 0.9; p.positionZ.value = pz; p.connect(sfxBus()); return p;
  }
  const env = (g, t, a, pk, d, s, r, hold = 0) => { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(pk, 0.0002), t + a); g.gain.exponentialRampToValueAtTime(Math.max(pk * s, 0.0002), t + a + d); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d + hold + r); return t + a + d + hold + r; };
  function osc(type, f, t, dur, dest, { f2, gain = 0.1, a = 0.005, d = 0.1, s = 0.3, r = 0.2, det = 0 } = {}) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur); o.detune.value = det;
    const end = env(g, t, a, gain, d, s, r, Math.max(0, dur - a - d)); o.connect(g); g.connect(dest); o.start(t); o.stop(end + 0.05); return g;
  }
  function noise(t, dur, dest, { type = 'bandpass', f = 3000, f2, q = 1, gain = 0.1, a = 0.002, r = 0.03 } = {}) {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur); fl.Q.value = q;
    const g = ctx.createGain(); const end = env(g, t, a, gain, dur, 0.3, r); s.connect(fl); fl.connect(g); g.connect(dest); s.start(t, Math.random() * 1.5); s.stop(end + 0.05);
  }
  const v = (x, amt = 0.03) => x * (1 + (Math.random() * 2 - 1) * amt);

  /* ---------- the sounds ---------- */
  api.sounds = {
    open() { // ~4.2s cinematic opening: sub swell + resonant material + resolving warm chord
      const t = ctx.currentTime + 0.05, o = out(0, 0, -1.2);
      osc('sine', D2 / 2, t, 4, o, { gain: 0.16, a: 1.6, d: 1.4, s: 0.5, r: 1.4 });
      osc('triangle', D2, t, 4, o, { gain: 0.07, a: 1.8, d: 1.2, s: 0.5, r: 1.2, det: -6 });
      noise(t, 2.6, o, { type: 'bandpass', f: 180, f2: 1400, q: 0.9, gain: 0.05, a: 1.7, r: 0.9 });
      [[D3, 2.1, 0.07], [A3, 2.4, 0.06], [F3, 2.7, 0.05], [D4, 3.0, 0.06], [A4, 3.3, 0.04]].forEach(([f, at, gn], i) => {
        osc('sine', f, t + at - 0.05, 1.8, o, { gain: gn, a: 0.06, d: 0.9, s: 0.25, r: 1.5 });
        osc('triangle', f * 2.0, t + at, 1.2, o, { gain: gn * 0.25, a: 0.01, d: 0.5, s: 0.1, r: 0.8 });
      });
    },
    activate() { // ~900ms: three-note rising motif D4 → F4 → A4, soft pluck with warm sine under
      const t = ctx.currentTime + 0.02, o = out(0.1, 0.1, -0.9);
      [[D4, 0], [F4, 0.21], [A4, 0.43]].forEach(([f, dt], i) => {
        osc('triangle', f, t + dt, 0.5, o, { gain: 0.1, a: 0.004, d: 0.18, s: 0.2, r: 0.35 });
        osc('sine', f / 2, t + dt, 0.5, o, { gain: 0.08, a: 0.01, d: 0.3, s: 0.2, r: 0.4 });
        osc('sine', f * 2.76, t + dt, 0.2, o, { gain: 0.012, a: 0.002, d: 0.09, s: 0.1, r: 0.1 });
      });
    },
    hoverDent(x = 0, y = 0) { if (!rate('hd', 220)) return; const t = ctx.currentTime, o = out(x, y);
      osc('sine', 118, t, 0.14, o, { f2: 74, gain: 0.07, a: 0.006, d: 0.09, s: 0.2, r: 0.12 }); noise(t, 0.06, o, { type: 'lowpass', f: 520, gain: 0.03, r: 0.05 }); },
    press(x = 0, y = 0) { if (!rate('pr', 120)) return; const t = ctx.currentTime, o = out(x, y);
      osc('sine', 96, t, 0.35, o, { f2: 58, gain: 0.16, a: 0.004, d: 0.14, s: 0.2, r: 0.25 });
      [1, 2.76, 5.4].forEach((m, i) => osc('sine', D4 * m, t, 1.2, o, { gain: 0.05 / (i + 1), a: 0.003, d: 1.0 / (i + 1), s: 0.05, r: 0.3 })); },
    detent(x = 0, y = 0) { if (!rate('dt', 28)) return; const t = ctx.currentTime, o = out(x, y);
      noise(t, 0.02, o, { type: 'bandpass', f: v(3200, 0.06), q: 2.2, gain: 0.12, r: 0.02 }); osc('sine', v(140, 0.05), t, 0.05, o, { gain: 0.1, a: 0.001, d: 0.025, s: 0.2, r: 0.03 }); },
    pin(dist = 0.5, x = 0, y = 0) { if (!rate('pin', 55)) return; const t = ctx.currentTime, o = out(x, y);
      osc('sine', v(1500 - dist * 700, 0.05), t, 0.03, o, { gain: 0.018, a: 0.001, d: 0.015, s: 0.1, r: 0.02 }); },
    beat(dir = 1) { if (!rate('beat', 400)) return; const t = ctx.currentTime, o = out(0, 0, -1);
      osc('sawtooth', dir > 0 ? 62 : 92, t, 0.5, o, { f2: dir > 0 ? 92 : 62, gain: 0.025, a: 0.08, d: 0.2, s: 0.4, r: 0.25 });
      noise(t, 0.55, o, { type: 'bandpass', f: dir > 0 ? 700 : 2400, f2: dir > 0 ? 2400 : 700, q: 0.7, gain: 0.04, a: 0.12, r: 0.3 }); },
    transform() { if (!rate('tf', 700)) return; const t = ctx.currentTime, o = out(0, 0, -1);
      noise(t, 0.9, o, { type: 'lowpass', f: 300, f2: 3200, q: 1.2, gain: 0.05, a: 0.3, r: 0.3 }); osc('sine', 110, t, 0.9, o, { f2: 220, gain: 0.05, a: 0.3, d: 0.4, s: 0.3, r: 0.3 }); },
    confirm() { const t = ctx.currentTime, o = out(0, -0.3, -0.8);
      [[A3, 0], [A3 * 1.5, 0.09]].forEach(([f, dt]) => { osc('triangle', f, t + dt, 0.3, o, { gain: 0.09, a: 0.003, d: 0.12, s: 0.15, r: 0.2 }); osc('sine', f * 2, t + dt, 0.15, o, { gain: 0.02, a: 0.002, d: 0.08, s: 0.1, r: 0.1 }); }); },
    warp(dir = 1) { if (!rate('warp', 500)) return; const t = ctx.currentTime, o = out(0, 0, -1); // optical transition: rising air + sub thump at the peak
      noise(t, 0.7, o, { type: 'bandpass', f: dir > 0 ? 400 : 3000, f2: dir > 0 ? 5200 : 300, q: 1.4, gain: 0.07, a: 0.45, r: 0.35 });
      osc('sine', 46, t + 0.6, 0.6, o, { f2: 34, gain: 0.22, a: 0.01, d: 0.3, s: 0.2, r: 0.4 });
      osc('triangle', D4 * (dir > 0 ? 1 : 0.75), t + 0.62, 0.8, o, { gain: 0.03, a: 0.01, d: 0.4, s: 0.2, r: 0.6 }); },
    hinge() { const t = ctx.currentTime, o = out(0.1, -0.2, -0.7); // damped friction hinge, magnetic release click first
      noise(t, 0.012, o, { type: 'highpass', f: 2500, gain: 0.14, r: 0.02 }); osc('sine', 820, t, 0.03, o, { gain: 0.03, a: 0.001, d: 0.02, s: 0.1, r: 0.02 });
      noise(t + 0.08, 1.3, o, { type: 'bandpass', f: 380, f2: 240, q: 3, gain: 0.03, a: 0.2, r: 0.4 }); },
    boot() { const t = ctx.currentTime + 0.05, o = out(0, 0, -0.8); // startup: soft chord bloom + glassy shimmer
      [[D3, 0], [A3, 0.06], [D4, 0.12], [F4 * 1.0595, 0.18], [A4, 0.24]].forEach(([f, dt]) => osc('sine', f, t + dt, 1.6, o, { gain: 0.045, a: 0.15, d: 0.8, s: 0.35, r: 1.4 }));
      noise(t, 1.2, o, { type: 'highpass', f: 6000, gain: 0.012, a: 0.4, r: 0.8 }); },
    click(x = 0, y = 0) { if (!rate('ck', 60)) return; const t = ctx.currentTime, o = out(x, y, -0.6); noise(t, 0.006, o, { type: 'bandpass', f: 4200, q: 3, gain: 0.16, r: 0.012 }); osc('sine', 1900, t, 0.02, o, { gain: 0.02, a: 0.001, d: 0.01, s: 0.1, r: 0.01 }); },
    type() { if (!rate('ty', 45)) return; const t = ctx.currentTime, o = out(v(0, 0.5) + 0.1, -0.3, -0.6); noise(t, 0.008, o, { type: 'bandpass', f: v(2600, 0.2), q: 2, gain: 0.06, r: 0.02 }); },
    notify() { const t = ctx.currentTime + 0.02, o = out(0.4, 0, -0.6); [[A4, 0], [D5, 0.12]].forEach(([f, dt]) => { osc('sine', f, t + dt, 0.4, o, { gain: 0.07, a: 0.003, d: 0.2, s: 0.2, r: 0.4 }); osc('sine', f * 3, t + dt, 0.1, o, { gain: 0.01, a: 0.002, d: 0.05, s: 0.1, r: 0.1 }); }); },
    approve() { const t = ctx.currentTime + 0.02, o = out(0, 0, -0.7); [[D4, 0], [A4, 0.09], [D5, 0.18]].forEach(([f, dt]) => osc('triangle', f, t + dt, 0.5, o, { gain: 0.07, a: 0.003, d: 0.2, s: 0.25, r: 0.5 })); },
    reject() { const t = ctx.currentTime + 0.02, o = out(0, 0, -0.7); [[A3, 0], [F3, 0.14]].forEach(([f, dt]) => osc('triangle', f, t + dt, 0.35, o, { gain: 0.08, a: 0.003, d: 0.15, s: 0.2, r: 0.35 })); osc('sine', 70, t, 0.3, o, { gain: 0.08, a: 0.01, d: 0.2, s: 0.2, r: 0.2 }); },
    fail() { const t = ctx.currentTime + 0.02, o = out(0, 0, -0.7); osc('sawtooth', 155, t, 0.25, o, { f2: 130, gain: 0.025, a: 0.01, d: 0.15, s: 0.3, r: 0.2 }); osc('sine', F3, t + 0.15, 0.3, o, { gain: 0.06, a: 0.01, d: 0.2, s: 0.2, r: 0.3 }); },
    success() { const t = ctx.currentTime + 0.02, o = out(0, 0.1, -0.7); [[D4, 0], [F4 * 1.0595, 0.1], [A4, 0.2], [D5, 0.3]].forEach(([f, dt]) => { osc('sine', f, t + dt, 0.9, o, { gain: 0.055, a: 0.004, d: 0.4, s: 0.3, r: 0.8 }); }); },
    route(side = 0) { if (!rate('rt', 300)) return; const t = ctx.currentTime, o = out(side, 0, -1); noise(t, 0.9, o, { type: 'bandpass', f: 600, f2: 2600, q: 4, gain: 0.05, a: 0.3, r: 0.4 }); osc('sine', side < 0 ? A3 : D4, t + 0.5, 1, o, { gain: 0.05, a: 0.05, d: 0.5, s: 0.3, r: 0.8 }); },
    tick(x = 0) { if (!rate('tk', 90)) return; const t = ctx.currentTime, o = out(x, 0, -0.8); osc('sine', v(1250, 0.08), t, 0.04, o, { gain: 0.02, a: 0.001, d: 0.03, s: 0.1, r: 0.03 }); },
    pulse() { if (!rate('pu', 140)) return; const t = ctx.currentTime, o = out(v(0, 1), v(0, 1), -1.2); osc('sine', v(D5, 0.01) * (Math.random() < 0.5 ? 1 : 1.5), t, 0.3, o, { gain: 0.012, a: 0.002, d: 0.2, s: 0.1, r: 0.3 }); },
    close() { const t = ctx.currentTime + 0.05, o = out(0, 0, -1.2); // ~3.5s warm major-ish resolve (D, A, F#, D5)
      osc('sine', D2, t, 3.4, o, { gain: 0.14, a: 0.9, d: 1.0, s: 0.5, r: 1.6 });
      [[D3, 0.1], [A3, 0.25], [185, 0.45], [D4, 0.7], [D5, 1.0]].forEach(([f, dt], i) => osc(i % 2 ? 'sine' : 'triangle', f, t + dt, 2.4, o, { gain: 0.05, a: 0.25, d: 1.0, s: 0.3, r: 1.8 }));
      noise(t, 1.5, o, { type: 'lowpass', f: 1800, f2: 400, gain: 0.025, a: 0.3, r: 1 }); },
  };

  /* continuous layers: ambient bed (generative drone) + dial friction */
  function startAmbient() {
    if (ambient) return; const t = ctx.currentTime; const g = ctx.createGain(); g.gain.value = 0; const o = bedOut(0, 0, -2); g.connect(o);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520; lp.Q.value = 0.4; lp.connect(g);
    const nodes = [];
    [[D2, 0.5], [A2, 0.28], [D3, 0.22], [F3, 0.08]].forEach(([f, gn], i) => {
      const os = ctx.createOscillator(); os.type = i % 2 ? 'triangle' : 'sine'; os.frequency.value = f; os.detune.value = (i - 1.5) * 4;
      const gg = ctx.createGain(); gg.gain.value = gn * 0.5; const lfo = ctx.createOscillator(); lfo.frequency.value = 0.04 + i * 0.023; const lg = ctx.createGain(); lg.gain.value = gn * 0.4;
      lfo.connect(lg); lg.connect(gg.gain); os.connect(gg); gg.connect(lp); os.start(t); lfo.start(t); nodes.push(os, lfo);
    });
    const ns = ctx.createBufferSource(); ns.buffer = noiseBuf; ns.loop = true; const nf = ctx.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = 260; nf.Q.value = 0.6; const ng = ctx.createGain(); ng.gain.value = 0.05; ns.connect(nf); nf.connect(ng); ng.connect(lp); ns.start(t); nodes.push(ns);
    g.gain.linearRampToValueAtTime(0.1, t + 4); ambient = { g, nodes };
  }
  let fric = null;
  api.friction = (speed) => { // 0..~6 rad/s
    if (!ok()) return; if (!fric) { const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.4; const g = ctx.createGain(); g.gain.value = 0; s.connect(f); f.connect(g); g.connect(bedOut(0.2, 0, -1)); s.start(); fric = { g, f }; }
    const x = Math.min(1, Math.abs(speed) / 6); fric.g.gain.setTargetAtTime(x * 0.07, ctx.currentTime, 0.04); fric.f.frequency.setTargetAtTime(500 + x * 2600, ctx.currentTime, 0.05);
  };

  /* controls + autoplay policy: nothing sounds until the user presses the Sound button */
  api.enable = async () => {
    init(); await ctx.resume(); if (enabled) return; enabled = true; localStorage.setItem('thozha-sound', 'on');
    master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setTargetAtTime(vol, ctx.currentTime, 0.05);
    api.sounds.open(); setTimeout(() => ctx && enabled && startAmbient(), 1800); api.onchange?.(true);
  };
  api.disable = () => { if (!ctx) { enabled = false; localStorage.setItem('thozha-sound', 'off'); api.onchange?.(false); return; } enabled = false; localStorage.setItem('thozha-sound', 'off'); master.gain.setTargetAtTime(0, ctx.currentTime, 0.08); api.friction(0); api.stopScore(); api.onchange?.(false); };
  /* score: the ambient bed's brightness and an evolving chord pad follow the chapter's intensity (0..1) */
  let score = null;
  const CHORDS = [[D3, F3, A3], [A2 * 1.335, C4 / 1.0, F3 * 1.0], [F3 / 1.0, A3, C4], [A2 * 1.0, D3 * 1.335, F3 * 1.122]];
  api.setScene = (intensity = 0.3, chord = 0) => {
    if (!ok()) return; const t = ctx.currentTime;
    if (!score) { const g = ctx.createGain(); g.gain.value = 0; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700; lp.connect(g); g.connect(bedOut(0, 0.2, -2.2));
      const vs = [0, 1, 2].map((i) => { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.detune.value = (i - 1) * 7; const og = ctx.createGain(); og.gain.value = 0.02; o.connect(og); og.connect(lp); o.start(); return o; });
      score = { g, lp, vs }; }
    const c = CHORDS[chord % CHORDS.length]; score.vs.forEach((o, i) => o.frequency.setTargetAtTime(c[i], t, 1.2));
    score.g.gain.setTargetAtTime(0.05 + intensity * 0.1, t, 1.5); score.lp.frequency.setTargetAtTime(400 + intensity * 1800, t, 1.5); arp.chord = c; arp.level = intensity; startArp();
  };
  /* generative arpeggio + sub pulse: tempo/density rise with chapter intensity; scheduled ahead on the
     audio clock, on the ducking music bus so dialogue stays clear. */
  const arp = { chord: CHORDS[0], level: 0, step: 0, next: 0, timer: null };
  function startArp() {
    if (arp.timer) return; arp.next = ctx.currentTime + 0.1;
    arp.timer = setInterval(() => {
      if (!ok()) return; const beat = 0.5 - arp.level * 0.22;
      while (arp.next < ctx.currentTime + 0.25) {
        const t = arp.next, i = arp.step++, o = bedOut(((i % 4) - 1.5) * 0.4, 0.1, -1.6);
        if (arp.level > 0.3) { const f = arp.chord[[0, 1, 2, 1][i % 4]] * (i % 8 > 3 ? 2 : 1); osc('triangle', f, t, 0.3, o, { gain: 0.012 + arp.level * 0.014, a: 0.004, d: 0.18, s: 0.1, r: 0.3 }); }
        if (i % 4 === 0) osc('sine', arp.chord[0] / 2, t, 0.45, o, { f2: arp.chord[0] / 2.4, gain: 0.03 + arp.level * 0.05, a: 0.01, d: 0.25, s: 0.1, r: 0.2 });
        arp.next += beat;
      }
    }, 100);
  }
  api.stopScore = () => { clearInterval(arp.timer); arp.timer = null; };
  /* voice lines play through an <audio> element routed into the same master bus (respects mute/volume) */
  api.voice = (url) => { if (!ok()) return null; const el = new Audio(url); el.crossOrigin = 'anonymous'; const src = ctx.createMediaElementSource(el); const g = ctx.createGain(); g.gain.value = 1.15; src.connect(g); g.connect(comp_bypass()); el.play().catch(() => {}); return el; };
  let _vb = null; const comp_bypass = () => { if (!_vb) { _vb = ctx.createGain(); _vb.connect(master); } return _vb; };
  api.setVolume = (x) => { vol = x; if (ctx && enabled) master.gain.setTargetAtTime(vol, ctx.currentTime, 0.05); };
  api.peak = () => { if (!an) return 0; const d = new Float32Array(an.fftSize); an.getFloatTimeDomainData(d); let p = 0; for (const x of d) p = Math.max(p, Math.abs(x)); return +p.toFixed(4); };
  api.state = () => ctx && ctx.state;
  api.toggle = () => (enabled ? api.disable() : api.enable());
  api.play = (name, ...args) => { if (ok()) api.sounds[name]?.(...args); };
  document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) { master.gain.setTargetAtTime(0, ctx.currentTime, 0.05); setTimeout(() => document.hidden && ctx.suspend(), 400); } else if (enabled) { ctx.resume(); master.gain.setTargetAtTime(vol, ctx.currentTime, 0.1); } });
  api.wasOn = stored === 'on'; // never auto-start: browsers require a gesture, so we only hint "Sound on" availability
  return api;
}
