/* DOM chip groups for chapter interactions (keyboard accessible buttons). */
export function chips(ctx, label, items, onPick, { selected = -1, cls = [] } = {}) {
  const box = ctx.ui; box.replaceChildren();
  if (label) { const l = document.createElement('span'); l.className = 'lab'; l.textContent = label; box.append(l); }
  const btns = items.map((it, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'chip ' + (cls[i] || ''); b.textContent = it; b.setAttribute('aria-pressed', String(i === selected));
    b.onclick = () => { btns.forEach((x, j) => x.setAttribute('aria-pressed', String(j === i))); ctx.audio.play('press'); onPick(i); };
    box.append(b); return b;
  });
  return btns;
}
