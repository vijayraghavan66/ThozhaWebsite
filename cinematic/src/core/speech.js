/* Speech playback with word-timed captions and lip-sync envelopes.
   Lines are pre-rendered offline (scripts/make-speech.ps1 -> mp3, scripts/make-visemes.mjs -> visemes.json).
   The clock is the audio element when sound is on, otherwise a silent wall clock, so captions and mouths
   stay in sync whether or not the visitor enables sound. */
let LINES = null, VIS = null;
const ready = Promise.all([fetch('/speech/lines.json').then((r) => r.json()), fetch('/speech/visemes.json').then((r) => r.json())])
  .then(([l, v]) => { LINES = Object.fromEntries((Array.isArray(l) ? l : [l]).map((x) => [x.id, x])); VIS = v; });

export function createSpeech(audio, captionEl) {
  let cur = null;
  const speakerEl = document.createElement('b');
  const wordsEl = document.createTextNode('');
  captionEl.replaceChildren(speakerEl, wordsEl);
  const api = {
    ready,
    line: (id) => LINES?.[id],
    stop() { if (cur) { clearTimeout(cur.endTimer); cur.el?.pause(); cur = null; audio.duck?.(false); } wordsEl.data = ''; speakerEl.textContent = ''; captionEl.hidden = true; },
    /* speaker: label shown in captions ("Visitor sample", "Thozha (sample voice)") */
    play(id, speaker = '', onEnd) {
      api.stop(); const L = LINES?.[id], V = VIS?.[id]; if (!L) return null;
      const dur = V ? V.lo.length / V.fps : 3;
      const el = audio.enabled ? audio.voice(`/speech/${id}.mp3`) : null;
      cur = { id, L, V, el, t0: performance.now(), dur, words: -1, tokens: L.text.split(' '), onEnd, done: false };
      speakerEl.textContent = speaker ? `${speaker}  ` : '';
      if (el) audio.duck?.(true); captionEl.hidden = false; return cur;
    },
    get active() { return cur; },
    time() { if (!cur) return -1; return cur.el && !cur.el.paused && cur.el.currentTime > 0 ? cur.el.currentTime : (performance.now() - cur.t0) / 1000; },
    /* per-frame: returns {open, spread, words, progress} for the active line */
    tick() {
      if (!cur) return { open: 0, spread: 0, words: 0, progress: 0, id: null };
      const t = api.time(), V = cur.V; let open = 0, spread = 0;
      if (V) { const i = Math.min(V.lo.length - 1, Math.max(0, Math.floor(t * V.fps))); const j = Math.min(V.lo.length - 1, i + 1), f = t * V.fps - i; open = V.lo[i] * (1 - f) + V.lo[j] * f; spread = V.hi[i] * (1 - f) + V.hi[j] * f; }
      let words = 0;
      while (words < cur.L.words.length && cur.L.words[words].t <= t + 0.05) words++;
      if (words !== cur.words) { cur.words = words; wordsEl.data = cur.tokens.slice(0, words).join(' '); }
      const progress = t / cur.dur;
      if (t > cur.dur + 0.4 && !cur.done) {
        const ended = cur; ended.done = true; audio.duck?.(false);
        ended.endTimer = setTimeout(() => { if (cur !== ended) return; api.stop(); ended.onEnd?.(); }, 900);
      }
      return { open: t < cur.dur ? open : 0, spread: t < cur.dur ? spread : 0, words, progress, id: cur.id, text: cur.L.text };
    },
  };
  return api;
}
