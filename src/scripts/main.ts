import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { initDemos } from './demos';

gsap.registerPlugin(ScrollTrigger);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
/* One motion vocabulary: a long, soft "settle" ease and a crisp "snap". */
const SETTLE = 'expo.out';
const $ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document) => r.querySelector(s) as T;
const $$ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document) => [...r.querySelectorAll(s)] as T[];

/* ---------- Smooth scroll ---------- */
let lenis: Lenis | null = null;
if (!reduced) {
  lenis = new Lenis({ duration: 1.15, smoothWheel: true });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis!.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}
$$<HTMLAnchorElement>('a[href^="#"]').forEach((a) =>
  a.addEventListener('click', (e) => {
    const id = a.getAttribute('href')!;
    const el = id === '#top' ? document.body : $<HTMLElement>(id);
    if (!el) return;
    e.preventDefault();
    closeMenu();
    if (lenis) lenis.scrollTo(el, { offset: 0, duration: 1.6 });
    else el.scrollIntoView();
    history.replaceState(null, '', id);
  }),
);

/* ---------- Nav: hides on scroll down, inverts over night chapters ---------- */
const nav = $('#nav');
const menuBtn = $('#menuBtn');
const menu = $('#mobileMenu');
function closeMenu() { menu.classList.add('hidden'); menuBtn.setAttribute('aria-expanded', 'false'); menuBtn.textContent = 'Menu'; document.documentElement.style.overflow = ''; lenis?.start(); }
menuBtn.addEventListener('click', () => {
  const open = menu.classList.toggle('hidden') === false;
  menuBtn.setAttribute('aria-expanded', String(open));
  menuBtn.textContent = open ? 'Close' : 'Menu';
  if (open) { lenis?.stop(); document.documentElement.style.overflow = 'hidden'; if (!reduced) gsap.from('#mobileMenu li', { xPercent: -8, autoAlpha: 0, duration: 0.7, stagger: 0.04, ease: SETTLE }); }
  else closeMenu();
});
addEventListener('keydown', (e) => e.key === 'Escape' && closeMenu());
let lastY = 0;
addEventListener('scroll', () => {
  const y = scrollY;
  const hide = y > 400 && y > lastY && menu.classList.contains('hidden');
  nav.style.transform = hide ? 'translateY(-110%)' : '';
  lastY = y;
}, { passive: true });
const links = $$<HTMLAnchorElement>('.nav-link');
links.forEach((l) => {
  const sec = $(l.getAttribute('href')!);
  if (sec) ScrollTrigger.create({ trigger: sec, start: 'top 50%', end: 'bottom 50%', onToggle: (s) => s.isActive && links.forEach((x) => x.setAttribute('aria-current', String(x === l))) });
});
const meta = $<HTMLMetaElement>('meta[name="theme-color"]');
$$('[data-night]').forEach((sec) =>
  ScrollTrigger.create({ trigger: sec, start: 'top 32px', end: 'bottom 32px', onToggle: (s) => {
    nav.classList.toggle('text-[var(--color-paper)]', s.isActive);
    meta?.setAttribute('content', s.isActive ? '#0b0e10' : '#e7eae4');
  } }),
);

/* ---------- Split text into masked words (keeps <em>) ---------- */
function split(el: HTMLElement) {
  el.setAttribute('aria-label', el.textContent!.replace(/\s+/g, ' ').trim());
  const walk = (node: Node) => {
    [...node.childNodes].forEach((c) => {
      if (c.nodeType === 3) {
        const frag = document.createDocumentFragment();
        c.textContent!.split(/(\s+)/).forEach((t) => {
          if (!t) return;
          if (/^\s+$/.test(t)) return frag.append(' ');
          const w = document.createElement('span'); w.className = 'w'; w.setAttribute('aria-hidden', 'true');
          const i = document.createElement('span'); i.textContent = t; w.append(i); frag.append(w);
        });
        c.replaceWith(frag);
      } else walk(c);
    });
  };
  walk(el);
  return $$<HTMLElement>('.w > span', el);
}

/* ---------- Motion system ---------- */
if (!reduced) {
  // Headlines: words rise out of their masks with a slight rotation â€” like type settling into a forme.
  $$('[data-split]').forEach((el) => {
    const words = split(el);
    gsap.set(words, { yPercent: 115, rotate: 4, transformOrigin: '0% 100%' });
    ScrollTrigger.create({ trigger: el, start: 'top 85%', once: true, onEnter: () => gsap.to(words, { yPercent: 0, rotate: 0, duration: 1.3, ease: SETTLE, stagger: 0.045 }) });
  });
  // Display lines: whole lines slide up from masks.
  $$('[data-lines], .display').forEach((el) => {
    const lines = $$('.ln > span', el);
    if (!lines.length) return;
    gsap.set(lines, { yPercent: 105 });
    ScrollTrigger.create({ trigger: el, start: 'top 88%', once: true, onEnter: () => gsap.to(lines, { yPercent: 0, duration: 1.5, ease: SETTLE, stagger: 0.09, delay: el.closest('#top') ? 0.15 : 0 }) });
  });
  // Chapter numerals: wipe in with a clip and drift on scroll (parallax depth on flat paper).
  $$('[data-num]').forEach((el) => {
    gsap.fromTo(el, { clipPath: 'inset(0 0 100% 0)', y: 40 }, { clipPath: 'inset(0 0 0% 0)', y: 0, duration: 1.4, ease: SETTLE, scrollTrigger: { trigger: el, start: 'top 85%' } });
    gsap.to(el, { yPercent: -35, ease: 'none', scrollTrigger: { trigger: el.closest('section'), start: 'top bottom', end: 'bottom top', scrub: true } });
  });
  // Body copy: a soft focus pull, not a fade-up.
  $$('[data-fade]').forEach((el) => {
    gsap.fromTo(el, { autoAlpha: 0, filter: 'blur(8px)' }, { autoAlpha: 1, filter: 'blur(0px)', duration: 1.2, ease: 'power2.out', clearProps: 'filter', scrollTrigger: { trigger: el, start: 'top 90%' } });
  });
  // Demo instruments: a curtain wipe from left with a counter-shift of the contents.
  $$('[data-wipe]').forEach((el) => {
    const tl = gsap.timeline({ scrollTrigger: { trigger: el, start: 'top 82%' } });
    tl.fromTo(el, { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: 1.4, ease: 'expo.inOut', clearProps: 'clipPath' })
      .from(el.children, { x: -40, duration: 1.4, ease: 'expo.out', stagger: 0.05 }, 0.2);
  });
  // Phone: rises with scroll and tilts upright, scrubbed.
  $$('[data-rise]').forEach((el) =>
    gsap.fromTo(el, { y: 140, rotate: -6 }, { y: -20, rotate: 0, ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'center 45%', scrub: 0.8 } }),
  );
  // Teach columns open like folded pages.
  $$('[data-steps]').forEach((el) =>
    gsap.from(el.children, { clipPath: 'inset(0 0 100% 0)', duration: 1.2, ease: 'expo.inOut', stagger: 0.15, clearProps: 'clipPath', scrollTrigger: { trigger: el, start: 'top 80%' } }),
  );
  // Trust ledger: hairlines draw, then entries settle.
  $$('[data-rows] .row').forEach((row) => {
    const tl = gsap.timeline({ scrollTrigger: { trigger: row, start: 'top 88%' } });
    tl.from(row.children, { y: 30, autoAlpha: 0, duration: 1, ease: SETTLE, stagger: 0.06 });
  });
  // "Yes. No. Stop." â€” each word ignites in sequence as you scroll past.
  const says = $$('.say');
  gsap.set(says, { color: '#4a524d' });
  const sayTl = gsap.timeline({ scrollTrigger: { trigger: '#companion', start: 'top 60%', end: 'center 40%', scrub: 0.6 } });
  says.forEach((s, i) => sayTl.to(s, { color: i === 0 ? '#b8f000' : '#e7eae4', duration: 1 }, i));
  // Strike-through on "Not claimed."
  gsap.to('#strike', { strokeDashoffset: 0, duration: 1, ease: 'power3.inOut', scrollTrigger: { trigger: '#strike', start: 'top 75%' }, delay: 0.6 });
  // Signature line under the final name, drawn with scroll.
  gsap.to('#sign path', { strokeDashoffset: 0, ease: 'none', scrollTrigger: { trigger: '#sign', start: 'top 95%', end: 'top 45%', scrub: 0.8 } });
  // Marquee follows scroll velocity a little.
  const mq = $('.marquee');
  if (mq) ScrollTrigger.create({ trigger: mq, start: 'top bottom', end: 'bottom top', onUpdate: (s) => gsap.to(mq, { skewX: gsap.utils.clamp(-8, 8, s.getVelocity() / -300), duration: 0.5, overwrite: true }) });
} else {
  $$<SVGPathElement>('#strike, #sign path').forEach((p) => (p.style.strokeDashoffset = '0'));
}

/* ---------- Pointer: follower dot + magnetic buttons ---------- */
if (fine && !reduced) {
  const cur = $('#cursor');
  const xTo = gsap.quickTo(cur, 'x', { duration: 0.35, ease: 'power3' });
  const yTo = gsap.quickTo(cur, 'y', { duration: 0.35, ease: 'power3' });
  addEventListener('pointermove', (e) => { cur.style.opacity = '1'; xTo(e.clientX); yTo(e.clientY); }, { passive: true });
  document.addEventListener('pointerleave', () => (cur.style.opacity = '0'));
  document.addEventListener('pointerover', (e) => cur.classList.toggle('big', !!(e.target as Element).closest('a,button,input,label,[contenteditable]')));
  $$('[data-magnetic]').forEach((el) => {
    const mx = gsap.quickTo(el, 'x', { duration: 0.8, ease: 'elastic.out(1, 0.4)' });
    const my = gsap.quickTo(el, 'y', { duration: 0.8, ease: 'elastic.out(1, 0.4)' });
    el.addEventListener('pointermove', (e) => { const r = el.getBoundingClientRect(); mx((e.clientX - r.left - r.width / 2) * 0.3); my((e.clientY - r.top - r.height / 2) * 0.4); });
    el.addEventListener('pointerleave', () => { mx(0); my(0); });
  });
}

/* ---------- Hero thread: a conversation line that listens ---------- */
const svg = $<SVGSVGElement>('#thread');
const path = $<SVGPathElement>('#threadPath');
const dot = $<SVGCircleElement>('#threadDot');
const status = $('#coreStatus');
const states = ['Listening', 'Thinking', 'Speaking'];
let si = 0;
if (!reduced) setInterval(() => { si = (si + 1) % 3; status.textContent = states[si]; }, 2800);
let tx = 0.5, ty = 0, px = 0.5, py = 0, energy = 0, threadOn = true;
svg.closest('section')!.addEventListener('pointermove', (e) => {
  const r = svg.getBoundingClientRect();
  tx = (e.clientX - r.left) / r.width;
  ty = gsap.utils.clamp(-1, 1, (e.clientY - (r.top + r.height / 2)) / (r.height * 1.5));
  energy = 1;
}, { passive: true });
new IntersectionObserver(([e]) => (threadOn = e.isIntersecting)).observe(svg);
function drawThread(t: number) {
  px += (tx - px) * 0.08; py += (ty - py) * 0.08;
  energy += ((si === 2 ? 0.75 : si === 1 ? 0.25 : 0.45) - energy) * 0.03;
  let d = '';
  const N = 120;
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    const x = u * 1600;
    const near = Math.exp(-Math.pow((u - px) * 5.5, 2));
    const voice = Math.sin(u * 46 - t * 5) * Math.sin(u * 7 + t * 1.3) * 34 * energy * (0.35 + near);
    const pull = py * 70 * near;
    const swell = Math.sin(u * Math.PI * 2 + t * 0.6) * 10;
    d += (i ? 'L' : 'M') + x.toFixed(1) + ' ' + (100 + voice + pull + swell).toFixed(1);
  }
  path.setAttribute('d', d);
  const L = path.getTotalLength();
  const p = path.getPointAtLength(((t * 0.06) % 1) * L);
  dot.setAttribute('cx', p.x.toFixed(1));
  dot.setAttribute('cy', p.y.toFixed(1));
}
if (reduced) drawThread(1.3);
else {
  gsap.ticker.add((time) => { if (threadOn) drawThread(time); });
}

initDemos(reduced);
