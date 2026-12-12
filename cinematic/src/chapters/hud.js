import { PAL, UI, drawArcCore, surface } from '../core/kit.js';

/* Illustrative recreation of the real Thozha desktop HUD (MarkThozha gui/: Arc Core centre, numbered
   HoloPanels, TASKS rows, dock). State is set by whichever chapter currently shows the laptop. */
export function makeHud() {
  const st = { power: 0, state: 'STANDBY', level: 0, transcript: '', reply: '', tasks: [], boot: 0 };
  const s = surface(1280, 800, (g, W, H, t) => {
    g.fillStyle = '#05060a'; g.fillRect(0, 0, W, H);
    if (st.power < 0.01) return;
    g.save(); g.globalAlpha = st.power;
    g.fillStyle = PAL.bg; g.fillRect(0, 0, W, H);
    // background grid + guide circles like the real painted scene
    g.strokeStyle = 'rgba(146,170,255,.05)'; g.lineWidth = 1; for (let x = 0; x < W; x += 40) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); } for (let y = 0; y < H; y += 40) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    const cx = W / 2, cy = H / 2 - 10;
    const b = st.boot; // boot build: panels slide/fade in sequentially
    g.strokeStyle = 'rgba(146,170,255,.12)'; [230, 300].forEach((r) => { g.beginPath(); g.arc(cx, cy, r * Math.min(1, b * 2), 0, 7); g.stroke(); });
    drawArcCore(g, cx, cy, 190 * Math.min(1, b * 1.6), t, st.state, st.level);
    UI.font(g, 13, 500, true); g.fillStyle = PAL.dim; g.textAlign = 'center'; g.fillText('VOICE INTERFACE', cx, 46); g.textAlign = 'left';
    UI.font(g, 15, 600, true); g.fillStyle = PAL.white; g.fillText('THOZHA 3.0', 28, 40); UI.font(g, 12, 400, true); g.fillStyle = PAL.dim; g.fillText('PERSONAL ASSISTANT', 140, 40);
    const pa = (i) => Math.max(0, Math.min(1, b * 3 - i * 0.35));
    const P = [[28, 70, 320, 220, '01  TASKS'], [W - 348, 70, 320, 220, '02  SYSTEMS'], [28, H - 300, 360, 200, '03  COMMUNICATIONS'], [W - 348, H - 300, 320, 200, '04  STATUS']];
    P.forEach(([x, y, w, h, n], i) => {
      const a = pa(i); if (a <= 0) return; UI.panel(g, x, y, w, h, n, a);
      // pulse line from panel tab to the centre
      g.save(); g.globalAlpha = a * 0.5; g.strokeStyle = 'rgba(146,170,255,.35)'; g.beginPath(); const px = x + (x < cx ? w : 0), py = y + 14; g.moveTo(px, py); g.lineTo(cx + (px < cx ? -200 : 200), cy); g.stroke();
      const q = (t * 0.4 + i * 0.25) % 1; g.fillStyle = PAL.pri; g.beginPath(); g.arc(px + (cx + (px < cx ? -200 : 200) - px) * q, py + (cy - py) * q, 3, 0, 7); g.fill(); g.restore();
    });
    g.globalAlpha = st.power;
    UI.font(g, 15, 400, true);
    if (pa(0) > 0) st.tasks.slice(0, 4).forEach((tk, i) => { const y = 120 + i * 42; g.fillStyle = tk.done ? PAL.green : tk.fail ? PAL.red : PAL.amber; g.fillText(tk.done ? '✓' : tk.fail ? '✕' : '•', 46, y); g.fillStyle = PAL.text; g.fillText(tk.label.slice(0, 26), 70, y); if (!tk.done && tk.p != null) UI.bar(g, 70, y + 10, 250, 4, tk.p, PAL.pri); });
    if (pa(0) > 0 && !st.tasks.length) { g.fillStyle = PAL.dim; g.fillText('No tasks running', 46, 120); }
    if (pa(1) > 0) ['CPU', 'MEMORY', 'GPU', 'DISK'].forEach((n, i) => { const x = W - 300 + (i % 2) * 140, y = 150 + Math.floor(i / 2) * 90, v = 0.25 + 0.2 * Math.sin(t * 0.7 + i * 1.7); g.strokeStyle = 'rgba(255,255,255,.08)'; g.lineWidth = 6; g.beginPath(); g.arc(x, y, 28, 0, 7); g.stroke(); g.strokeStyle = PAL.pri; g.beginPath(); g.arc(x, y, 28, -1.57, -1.57 + v * 6.28); g.stroke(); UI.font(g, 11, 500, true); g.fillStyle = PAL.dim; g.fillText(n, x - 22, y + 48); });
    if (pa(2) > 0) { UI.font(g, 19, 400); g.fillStyle = PAL.white; let y = UI.wrap(g, st.transcript ? '“' + st.transcript + '”' : '', 46, H - 240, 320, 26, 3); g.fillStyle = PAL.amber; UI.wrap(g, st.reply, 46, y + 6, 320, 26, 3); }
    if (pa(3) > 0) { UI.font(g, 14, 400, true); [['VOICE LINK', 'ONLINE', PAL.green], ['ENGINE', 'GEMINI LIVE', PAL.text], ['MEMORY', 'READY', PAL.text], ['SCREEN', 'IDLE', PAL.dim]].forEach(([a, v, c], i) => { g.fillStyle = PAL.dim; g.fillText(a, W - 326, H - 240 + i * 34); g.fillStyle = c; g.fillText(v, W - 180, H - 240 + i * 34); }); }
    // dock
    if (b > 0.6) { const n = 6, dx = 64; ['SETUP', 'CONTROLS', 'LOOK', 'PLUGINS', 'MEMORY', 'SCREEN'].forEach((l, i) => { const x = cx - (n - 1) * dx / 2 + i * dx; g.strokeStyle = 'rgba(146,170,255,.4)'; g.lineWidth = 1.5; g.beginPath(); g.arc(x, H - 52, 18, 0, 7); g.stroke(); UI.font(g, 9, 500, true); g.fillStyle = PAL.dim; g.textAlign = 'center'; g.fillText(l, x, H - 20); g.textAlign = 'left'; }); }
    UI.font(g, 11, 400, true); g.fillStyle = 'rgba(255,255,255,.28)'; g.fillText('ILLUSTRATIVE RECREATION', W - 210, H - 14);
    g.restore();
  });
  return { st, ...s };
}
