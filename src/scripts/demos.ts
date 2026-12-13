import { gsap } from 'gsap';

/* All demonstrations are browser-local simulations. Nothing here contacts the assistant. */

const $ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document) => r.querySelector(s) as T;
const $$ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document) => [...r.querySelectorAll(s)] as T[];
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!);

/** Run `fn` while element is on screen; pauses (cooperatively) when off screen. */
function whenVisible(el: Element, fn: () => void, once = true) {
  const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { fn(); if (once) io.disconnect(); } }, { threshold: 0.25 });
  io.observe(el);
}
function visibility(el: Element) {
  const s = { on: false };
  new IntersectionObserver(([e]) => (s.on = e.isIntersecting), { threshold: 0.05 }).observe(el);
  return s;
}
async function waitOn(s: { on: boolean }) { while (!s.on) await sleep(300); }

export function initDemos(reduced: boolean) {
  const pop = (el: Element) => !reduced && gsap.from(el, { y: 12, autoAlpha: 0, duration: 0.6, ease: 'expo.out' });

  /* ---------- 1. Conversation + waveform ---------- */
  const chat = $('#chat');
  const wave = $('#wave');
  const speaker = $('#speaker');
  const bars: HTMLElement[] = [];
  const nBars = 56;
  for (let i = 0; i < nBars; i++) { const b = document.createElement('span'); wave.append(b); bars.push(b); }
  let talker: 'idle' | 'you' | 'tz' = 'idle';
  const chatVis = visibility(chat);
  let wt = 0;
  if (!reduced) gsap.ticker.add(() => {
    if (!chatVis.on) return;
    wt += 0.08;
    const amp = talker === 'idle' ? 0.08 : talker === 'you' ? 0.7 : 0.9;
    wave.style.setProperty('--wave', talker === 'tz' ? 'var(--color-signal)' : 'var(--color-ink)');
    for (let i = 0; i < nBars; i++) {
      const n = Math.abs(Math.sin(i * 0.45 + wt * 1.7) * Math.sin(i * 0.13 - wt) + Math.sin(i * 0.9 + wt * 3.1) * 0.3);
      bars[i].style.height = `${Math.max(8, Math.min(100, (0.12 + n * amp) * 100))}%`;
    }
  });
  const script: [string, string][] = [
    ['you', 'Hey, what’s on my calendar this afternoon?'],
    ['tz', 'You have a design review at three, and then you’re free until —'],
    ['sys', '↳ you interrupted · echo guard handed the turn back'],
    ['you', 'Actually, just remind me ten minutes before it.'],
    ['tz', 'Done. I’ll say it aloud and show a notification at 2:50.'],
    ['you', 'And minimise Spotify, please.'],
    ['tz', 'Minimised Spotify’s window — your own windows weren’t touched.'],
  ];
  async function typeInto(el: HTMLElement, text: string) {
    if (reduced) { el.textContent = text; return; }
    for (let i = 1; i <= text.length; i++) { el.textContent = text.slice(0, i); await sleep(18); }
  }
  async function runChat() {
    for (;;) {
      chat.innerHTML = '';
      for (const [who, text] of script) {
        await waitOn(chatVis);
        const m = document.createElement('div');
        m.className = `msg ${who}`;
        chat.append(m); pop(m);
        talker = who === 'sys' ? 'idle' : (who as 'you' | 'tz');
        speaker.textContent = who === 'you' ? 'you · speaking' : who === 'tz' ? 'thozha · speaking' : 'barge‑in';
        await typeInto(m, text);
        talker = 'idle'; speaker.textContent = 'listening';
        await sleep(who === 'sys' ? 500 : 900);
        while (chat.scrollHeight > chat.clientHeight + 4 && chat.firstElementChild) chat.firstElementChild.remove();
      }
      await sleep(3200);
    }
  }
  whenVisible(chat, runChat);

  /* Voice picker signature */
  const sig = $<SVGPathElement>('#voiceSig path');
  const vname = $('#voiceName');
  const sigParams: Record<string, [number, number, string]> = {
    Charon: [0.06, 18, '#e0452a'], Puck: [0.16, 26, '#c48a17'], Kore: [0.1, 14, '#3346a8'], Fenrir: [0.045, 30, '#151310'], Aoede: [0.12, 22, '#b3261e'],
  };
  const drawSig = (v: string) => {
    const [f, a, c] = sigParams[v];
    let d = '';
    for (let x = 0; x <= 300; x += 3) {
      const env = Math.sin((Math.PI * x) / 300);
      d += (x ? 'L' : 'M') + x + ' ' + (40 + Math.sin(x * f) * a * env + Math.sin(x * f * 2.7) * a * 0.3 * env).toFixed(1);
    }
    sig.setAttribute('stroke', c);
    if (reduced) { sig.setAttribute('d', d); return; }
    gsap.to(sig, { autoAlpha: 0, duration: 0.15, onComplete: () => { sig.setAttribute('d', d); const L = sig.getTotalLength(); gsap.fromTo(sig, { strokeDasharray: L, strokeDashoffset: L, autoAlpha: 1 }, { strokeDashoffset: 0, duration: 0.9, ease: 'power3.out' }); } });
  };
  $$<HTMLButtonElement>('[data-voice]').forEach((b) =>
    b.addEventListener('click', () => {
      $$('[data-voice]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      vname.textContent = b.dataset.voice!;
      drawSig(b.dataset.voice!);
    }),
  );
  drawSig('Charon');

  /* ---------- 2. Routing ---------- */
  const routes = [
    { req: 'voice', out: 0, note: 'Live voice chat streams native audio to Gemini Live — low latency, interruptible, the default when a Gemini key is configured.' },
    { req: 'voice · no key', out: 1, note: 'No Gemini key? The signed‑in Codex CLI answers turn by turn, with local Whisper for speech and your system voice for replies. Slower, but fully working.' },
    { req: 'build task', out: 1, note: 'Software work goes to Codex as a background coder in an isolated workspace — then to an independent verifier.' },
    { req: 'local only', out: 2, note: 'Pick a local engine (Ollama, LM Studio, Whisper on CPU, system voice) and nothing leaves the machine. The panel says which is which.' },
  ];
  const outs = $$<SVGPathElement>('[data-out]');
  const nodes = $$<SVGGElement>('.rnode');
  const pulse = $<SVGCircleElement>('#rPulse');
  const rIn = $<SVGPathElement>('#rIn');
  let pulseTween: gsap.core.Timeline | null = null;
  function setRoute(i: number) {
    const r = routes[i];
    $$('[data-route]').forEach((b) => b.setAttribute('aria-pressed', String(b.getAttribute('data-route') === String(i))));
    $('#rReq').textContent = r.req;
    $('#routeNote').textContent = r.note;
    outs.forEach((p, k) => (p.style.opacity = k === r.out ? '1' : '0'));
    nodes.forEach((n, k) => n.querySelector('rect')!.setAttribute('stroke', k === r.out ? '#e0452a' : 'rgba(239,233,221,.2)'));
    if (!reduced) gsap.fromTo(nodes[r.out], { x: -10 }, { x: 0, duration: 0.9, ease: 'elastic.out(1,0.5)' });
    pulseTween?.kill();
    if (reduced) { pulse.style.display = 'none'; return; }
    const path = outs[r.out];
    const L1 = rIn.getTotalLength(), L2 = path.getTotalLength();
    const o = { t: 0 };
    pulseTween = gsap.timeline({ repeat: -1, repeatDelay: 0.3 })
      .to(o, { t: 1, duration: 0.9, ease: 'power1.inOut', onUpdate: () => { const p = rIn.getPointAtLength(o.t * L1); pulse.setAttribute('cx', String(p.x)); pulse.setAttribute('cy', String(p.y)); } })
      .set(o, { t: 0 })
      .to(o, { t: 1, duration: 0.9, ease: 'power1.inOut', onUpdate: () => { const p = path.getPointAtLength(o.t * L2); pulse.setAttribute('cx', String(p.x)); pulse.setAttribute('cy', String(p.y)); } });
  }
  $$<HTMLButtonElement>('[data-route]').forEach((b) => b.addEventListener('click', () => setRoute(+b.dataset.route!)));
  setRoute(0);

  /* ---------- 3. Agents + background work ---------- */
  const lanesEl = $('#lanes');
  const agents = [
    { id: 'researcher', c: 'var(--color-iris)', dep: '', task: 't1207…24b' },
    { id: 'coder', c: 'var(--color-mint)', dep: 'after researcher', task: 't1207…338' },
    { id: 'verifier', c: 'var(--color-amber)', dep: 'after coder', task: 't1207…f73' },
  ];
  lanesEl.innerHTML = agents.map((a) => `
    <div class="grid gap-3" data-lane="${a.id}">
      <div class="flex items-baseline gap-4">
        <span class="serif text-3xl md:text-4xl capitalize" style="font-weight:340">${a.id}</span>
        <span class="mono text-[11px] muted hidden sm:inline">${a.task}${a.dep ? ' · ' + a.dep : ''}</span>
        <span class="pill ml-auto" data-st>queued</span>
      </div>
      <div class="bar"><i style="--c:${a.c}"></i></div>
      <p class="mono text-[11px] muted h-4" data-note></p>
    </div>`).join('');
  const side = $('#sideChat');
  const runBtn = $<HTMLButtonElement>('#agRun'), steerBtn = $<HTMLButtonElement>('#agSteer'), cancelBtn = $<HTMLButtonElement>('#agCancel');
  let agToken = 0, steered = false;
  const lane = (id: string) => {
    const el = $(`[data-lane="${id}"]`);
    return {
      set(st: string, cls: string, pct: number, note = '') {
        const p = $('[data-st]', el); p.textContent = st; p.className = `pill ml-auto ${cls}`;
        $<HTMLElement>('i', el).style.width = pct + '%';
        $('[data-note]', el).textContent = note;
      },
    };
  };
  const sideSay = (who: 'you' | 'tz', t: string) => { const m = document.createElement('div'); m.className = `msg ${who}`; m.textContent = t; side.append(m); pop(m); while (side.children.length > 2) side.firstElementChild!.remove(); };
  async function progress(tok: number, id: string, notes: string[], ms: number) {
    const L = lane(id);
    for (let i = 1; i <= 20; i++) {
      if (tok !== agToken) return false;
      L.set('running', 'run', i * 5, notes[Math.min(notes.length - 1, Math.floor((i / 20) * notes.length))]);
      await sleep(reduced ? 20 : ms / 20);
    }
    return true;
  }
  async function runAgents() {
    const tok = ++agToken; steered = false;
    side.innerHTML = '';
    agents.forEach((a) => lane(a.id).set('queued', '', 0, a.dep ? 'waiting on dependency' : ''));
    runBtn.disabled = true; steerBtn.disabled = false; cancelBtn.disabled = false;
    if (!(await progress(tok, 'researcher', ['fetching pages · private‑address guard on', 'checking quotes against saved pages', 'notes written'], 2600))) return;
    lane('researcher').set('done', 'done', 100, '3 sources · report saved');
    sideSay('you', 'While that runs — what’s the weather tomorrow?');
    await sleep(500); sideSay('tz', 'Clear and 31° in the afternoon. Your build task is still going.');
    if (!(await progress(tok, 'coder', ['workspace isolated', 'writing notes.js + notes.test.js', steered ? 'applying your steer: JSON storage' : 'artifacts staged'], 3000))) return;
    lane('coder').set('done', 'done', 100, '3 artifacts staged');
    if (!(await progress(tok, 'verifier', ['copied snapshot · network off', 'node --test', 'hashes unchanged'], 2400))) return;
    lane('verifier').set('passed', 'done', 100, 'exit 0 · candidate tests only — coverage noted');
    sideSay('tz', 'Your notes CLI is ready and independently verified. The report says what the tests don’t cover.');
    runBtn.disabled = false; runBtn.textContent = 'Run again'; steerBtn.disabled = true; cancelBtn.disabled = true;
  }
  runBtn.addEventListener('click', runAgents);
  steerBtn.addEventListener('click', () => { steered = true; steerBtn.disabled = true; sideSay('you', 'Use a JSON file for storage.'); setTimeout(() => sideSay('tz', 'Steering the coder — noted at the next checkpoint.'), 400); });
  cancelBtn.addEventListener('click', () => {
    agToken++;
    agents.forEach((a) => { const st = $(`[data-lane="${a.id}"] [data-st]`); if (st.textContent !== 'done') lane(a.id).set('cancelled', 'fail', parseFloat($<HTMLElement>(`[data-lane="${a.id}"] i`).style.width) || 0, 'stopped at checkpoint · progress kept'); });
    sideSay('tz', 'Cancelled. Finished steps and checkpoints are kept.');
    runBtn.disabled = false; runBtn.textContent = 'Run again'; steerBtn.disabled = true; cancelBtn.disabled = true;
  });
  agents.forEach((a) => lane(a.id).set('queued', '', 0, ''));
  whenVisible(lanesEl, () => { if (!runBtn.disabled) runAgents(); });

  /* ---------- 4. Desktop + ghost cursor ---------- */
  const desk = $('#desk');
  const ghost = $<SVGElement>('#ghost');
  const out = $('#calcOut');
  const dlog = $('#deskLog');
  const deskVis = visibility(desk);
  let deskTok = 0;
  const keyEl = (k: string) => $(`#calcWin [data-k="${k}"]`);
  const centerOf = (el: Element) => {
    const d = desk.getBoundingClientRect(), r = el.getBoundingClientRect();
    return { x: r.left - d.left + r.width / 2 - 4, y: r.top - d.top + r.height / 2 - 2 };
  };
  const log = (t: string, ok = false) => { const p = document.createElement('p'); p.innerHTML = (ok ? '<span class="text-[var(--color-mint)]">✓</span> ' : '› ') + esc(t); dlog.append(p); pop(p); while (dlog.children.length > 4) dlog.firstElementChild!.remove(); };
  async function runDesk() {
    const tok = ++deskTok;
    dlog.innerHTML = ''; out.textContent = '0';
    gsap.set(ghost, { x: 60, y: 300, autoAlpha: 0 });
    await waitOn(deskVis);
    log('open_app Calculator'); await sleep(700);
    log('AX route · Calculator is foreground');
    gsap.to(ghost, { autoAlpha: 1, duration: 0.3 });
    let expr = '';
    for (const k of ['1', '2', '8', '×', '7', '=']) {
      if (tok !== deskTok) return;
      const el = keyEl(k), p = centerOf(el);
      await new Promise<void>((res) => (reduced ? (gsap.set(ghost, { x: p.x, y: p.y }), res()) : gsap.to(ghost, { x: p.x, y: p.y, duration: 0.7, ease: 'power3.inOut', onComplete: res })));
      el.classList.add('hit'); setTimeout(() => el.classList.remove('hit'), 220);
      if (k === '=') out.textContent = '896'; else { expr += k; out.textContent = expr; }
      await sleep(260);
    }
    log('read back: display = 896', true);
    $('#deskSay').textContent = '“Open Calculator and work out 128 × 7.”';
    await sleep(400); log('Thozha: “It’s 896.”', true);
    gsap.to(ghost, { autoAlpha: 0, duration: 0.6, delay: 1.4 });
    await sleep(5000);
    if (tok === deskTok) runDesk();
  }
  whenVisible(desk, runDesk);
  $('#deskReplay').addEventListener('click', () => { deskTok++; runDesk(); });

  /* ---------- 5. Android companion ---------- */
  const phBar = $('#phBar'), phPill = $('#phTaskPill'), phRes = $('#phResult'), appr = $('#approval');
  let phTimer = 0, phPct = 0, phCancelled = false;
  const phTick = () => {
    clearInterval(phTimer);
    phTimer = window.setInterval(() => {
      if (phCancelled) return;
      phPct = Math.min(100, phPct + 2); phBar.style.width = phPct + '%';
      if (phPct >= 100) { phPill.textContent = 'done'; phPill.className = 'pill done'; clearInterval(phTimer); }
    }, 220);
  };
  const decide = (txt: string, color: string) => {
    if (!reduced) gsap.to(appr, { height: 0, autoAlpha: 0, marginTop: 0, padding: 0, duration: 0.5, ease: 'expo.inOut' });
    else appr.style.display = 'none';
    phRes.innerHTML = `<span style="color:${color}">${esc(txt)}</span>`;
  };
  $('#phApprove').addEventListener('click', () => decide('✓ Approved · message sent, delivery confirmed', 'var(--color-mint)'));
  $('#phReject').addEventListener('click', () => decide('✕ Rejected · nothing was sent', 'var(--color-rose)'));
  $('#phCancel').addEventListener('click', () => {
    phCancelled = true; clearInterval(phTimer);
    if (phPct < 100) { phPill.textContent = 'cancelled'; phPill.className = 'pill fail'; }
    phRes.innerHTML = '<span style="color:var(--color-amber)">■ All tasks on this device cancelled</span>';
  });
  $('#phReset').addEventListener('click', () => {
    phCancelled = false; phPct = 0; phBar.style.width = '0%'; phPill.textContent = 'running'; phPill.className = 'pill run'; phRes.innerHTML = '';
    gsap.set(appr, { clearProps: 'all' }); appr.style.display = '';
    phTick();
  });
  whenVisible(appr, phTick);

  /* ---------- 6. Teach Mode ---------- */
  const consent = $<HTMLInputElement>('#tConsent'), start = $<HTMLButtonElement>('#tStart'), save = $<HTMLButtonElement>('#tSave');
  const len = $<HTMLInputElement>('#tLen');
  len.addEventListener('input', () => ($('#tLenOut').textContent = len.value));
  consent.addEventListener('change', () => (start.disabled = !consent.checked));
  const evs: [string, string, boolean][] = [
    ['app activated', 'Safari', true],
    ['menu opened', 'File', false],
    ['app activated', 'Notes', true],
    ['window focused', 'Notes · new note', false],
    ['secure field seen', 'observation paused', false],
  ];
  start.addEventListener('click', async () => {
    start.disabled = true; consent.disabled = true; save.disabled = true; $('#tSaved').textContent = '';
    const ul = $('#tEvents'), ol = $('#tSteps'); ul.innerHTML = ''; ol.innerHTML = '';
    start.textContent = 'Observing…';
    for (const [k, v, step] of evs) {
      await sleep(reduced ? 50 : 750);
      const li = document.createElement('li');
      li.className = 'flex justify-between gap-3 border-b border-[var(--line)] pb-2';
      li.innerHTML = `<span class="mono text-xs ${k.startsWith('secure') ? 'text-[var(--color-amber)]' : 'muted'}">${esc(k)}</span><span>${esc(v)}</span>`;
      ul.append(li); pop(li);
      if (step) {
        const s = document.createElement('li');
        s.className = 'flex items-center gap-3 border-b border-[var(--line)] py-2.5';
        s.innerHTML = `<span class="mono text-xs muted">${ol.children.length + 1}</span><span contenteditable="true" spellcheck="false" class="outline-none flex-1" aria-label="Editable step">open_app · ${esc(v)}</span>`;
        ol.append(s); pop(s);
      }
    }
    const n = document.createElement('li');
    n.className = 'text-xs muted pt-1'; n.textContent = 'Focus and menu events kept as review evidence — no safe executor for them yet.';
    ol.append(n);
    start.textContent = 'Session ended'; save.disabled = false;
  });
  save.addEventListener('click', () => {
    save.disabled = true;
    $('#tSaved').textContent = '✓ Saved v1 as a disabled draft · awaiting your review';
    setTimeout(() => { consent.disabled = false; consent.checked = false; start.textContent = 'Start observing'; }, 600);
  });

  /* ---------- 7. Verification terminal ---------- */
  const term = $('#term');
  const termVis = visibility(term);
  const lines: [string, string?][] = [
    ['$ verify_project --snapshot memory/tasks/…/files', 'dim'],
    ['sandbox: fresh workspace · network disabled'],
    ['limits: cpu 45s · file 16MB · 64 fds · wall‑time'],
    ['source sha256 recorded (3 files)'],
    ['$ node --test', 'dim'],
    ['✔ adds a note (3.1ms)', 'ok'],
    ['✔ lists notes (1.2ms)', 'ok'],
    ['✖ reports unwritable storage dir', 'bad'],
    ['exit 1 → returned to supervisor', 'warn'],
    [''],
    ['supervisor: fixed error path in add()', 'dim'],
    ['$ node --test   # independent re‑run', 'dim'],
    ['✔ 3 / 3 passing', 'ok'],
    ['exit 0 · source hashes unchanged', 'ok'],
    ['verdict: PASS WITH GAPS — tests are candidate‑authored', 'warn'],
  ];
  async function runTerm() {
    for (;;) {
      term.innerHTML = '';
      for (const [t, c] of lines) {
        await waitOn(termVis);
        const s = document.createElement('div');
        if (c) s.className = c;
        s.textContent = t || ' ';
        term.append(s);
        if (!reduced) gsap.from(s, { autoAlpha: 0, x: -6, duration: 0.35 });
        await sleep(reduced ? 30 : t.startsWith('$') ? 700 : 330);
      }
      await sleep(5000);
    }
  }
  whenVisible(term, runTerm);
}
