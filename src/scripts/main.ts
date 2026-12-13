import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { initDemos } from './demos';

gsap.registerPlugin(ScrollTrigger);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const EASE = 'expo.out';

/* ---------- Smooth scroll ---------- */
let lenis: Lenis | null = null;
if (!reduced) {
  lenis = new Lenis({ duration: 1.1, smoothWheel: true });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis!.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}
document.querySelectorAll<HTMLAnchorElement>('a[href^="#"]').forEach((a) =>
  a.addEventListener('click', (e) => {
    const id = a.getAttribute('href')!;
    const el = id === '#top' ? document.body : document.querySelector<HTMLElement>(id);
    if (!el) return;
    e.preventDefault();
    closeMenu();
    if (lenis) lenis.scrollTo(el, { offset: id === '#top' ? 0 : -64 });
    else el.scrollIntoView();
    history.replaceState(null, '', id);
  }),
);

/* ---------- Nav ---------- */
const nav = document.getElementById('nav')!;
const menuBtn = document.getElementById('menuBtn')!;
const menu = document.getElementById('mobileMenu')!;
function closeMenu() { menu.classList.add('hidden'); menuBtn.setAttribute('aria-expanded', 'false'); }
menuBtn.addEventListener('click', () => {
  const open = menu.classList.toggle('hidden') === false;
  menuBtn.setAttribute('aria-expanded', String(open));
});
addEventListener('keydown', (e) => e.key === 'Escape' && closeMenu());
const setNav = () => {
  const s = scrollY > 24;
  nav.style.backgroundColor = s ? 'rgb(8 9 11 / 0.72)' : 'transparent';
  nav.style.backdropFilter = s ? 'saturate(160%) blur(16px)' : 'none';
  nav.style.borderColor = s ? 'var(--color-line)' : 'transparent';
};
addEventListener('scroll', setNav, { passive: true });
setNav();
const links = [...document.querySelectorAll<HTMLAnchorElement>('.nav-link')];
links.forEach((l) => {
  const sec = document.querySelector(l.getAttribute('href')!);
  if (sec) ScrollTrigger.create({ trigger: sec, start: 'top 50%', end: 'bottom 50%', onToggle: (s) => s.isActive && links.forEach((x) => x.setAttribute('aria-current', String(x === l))) });
});

/* ---------- Text split (word masks, preserves inline spans) ---------- */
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
  return el.querySelectorAll<HTMLElement>('.w > span');
}

/* ---------- Reveal system ---------- */
if (!reduced) {
  document.querySelectorAll<HTMLElement>('[data-split]').forEach((el) => {
    const words = split(el);
    gsap.set(words, { yPercent: 110 });
    ScrollTrigger.create({ trigger: el, start: 'top 88%', once: true, onEnter: () => gsap.to(words, { yPercent: 0, duration: 1.1, ease: EASE, stagger: 0.035 }) });
  });
  gsap.utils.toArray<HTMLElement>('[data-reveal]').forEach((el) => {
    gsap.set(el, { autoAlpha: 0, y: 28 });
    ScrollTrigger.create({ trigger: el, start: 'top 90%', once: true, onEnter: () => gsap.to(el, { autoAlpha: 1, y: 0, duration: 1.1, ease: EASE, delay: 0.08 }) });
  });
  gsap.utils.toArray<HTMLElement>('[data-stagger]').forEach((el) => {
    gsap.set(el.children, { autoAlpha: 0, y: 18 });
    ScrollTrigger.create({ trigger: el, start: 'top 90%', once: true, onEnter: () => gsap.to(el.children, { autoAlpha: 1, y: 0, duration: 0.9, ease: EASE, stagger: 0.07 }) });
  });
  // Section headings drift subtly (parallax) for seamless transitions
  gsap.utils.toArray<HTMLElement>('section .h2').forEach((h) =>
    gsap.fromTo(h, { y: 30 }, { y: -30, ease: 'none', scrollTrigger: { trigger: h, start: 'top bottom', end: 'bottom top', scrub: true } }),
  );
  // Final mark draws on scroll
  const fm = document.querySelectorAll('#finalMark [pathLength]');
  gsap.to(fm, { strokeDashoffset: 0, duration: 1.8, ease: 'power2.inOut', stagger: 0.25, scrollTrigger: { trigger: '#finalMark', start: 'top 85%' } });
} else {
  document.querySelectorAll<SVGElement>('#finalMark [pathLength]').forEach((p) => (p.style.strokeDashoffset = '0'));
}

/* ---------- Pointer spotlight ---------- */
document.querySelectorAll<HTMLElement>('.spot').forEach((el) =>
  el.addEventListener('pointermove', (e) => {
    const r = el.getBoundingClientRect();
    el.style.setProperty('--mx', `${e.clientX - r.left}px`);
    el.style.setProperty('--my', `${e.clientY - r.top}px`);
  }),
);

/* ---------- Hero listening core ---------- */
const core = document.getElementById('core') as unknown as SVGSVGElement;
const w1 = document.getElementById('coreWave')!;
const w2 = document.getElementById('coreWave2')!;
const dots = [...document.querySelectorAll<SVGCircleElement>('#orbitDots circle')];
const arc = core.querySelector<SVGElement>('.core-arc')!;
const arc2 = core.querySelector<SVGElement>('.core-arc2')!;
const status = document.getElementById('coreStatus')!;
let px = 0, py = 0, tx = 0, ty = 0, energy = 0.35, coreVisible = true;
addEventListener('pointermove', (e) => { tx = e.clientX / innerWidth - 0.5; ty = e.clientY / innerHeight - 0.5; energy = 1; }, { passive: true });
new IntersectionObserver(([e]) => (coreVisible = e.isIntersecting)).observe(core);
const states = ['Listening', 'Thinking', 'Speaking'];
let si = 0;
setInterval(() => { si = (si + 1) % 3; status.textContent = states[si]; }, 2600);

function wavePath(t: number, amp: number, freq: number, phase: number) {
  let d = '';
  for (let i = 0; i <= 64; i++) {
    const x = 110 + (280 * i) / 64;
    const env = Math.sin((Math.PI * i) / 64) ** 2;
    const y = 250 + Math.sin(i * freq + t * 2.2 + phase) * amp * env + Math.sin(i * freq * 0.37 - t * 1.3) * amp * 0.4 * env + py * 40 * env;
    d += (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1);
  }
  return d;
}
function drawCore(t: number) {
  px += (tx - px) * 0.06; py += (ty - py) * 0.06;
  energy += (0.35 - energy) * 0.01;
  const speak = si === 2 ? 1.4 : si === 1 ? 0.6 : 1;
  w1.setAttribute('d', wavePath(t, 46 * energy * speak, 0.32, 0));
  w2.setAttribute('d', wavePath(t, 30 * energy * speak, 0.21, 1.7));
  arc.setAttribute('transform', `rotate(${-90 + t * 22 + px * 40} 250 250)`);
  arc2.setAttribute('transform', `rotate(${-t * 34} 250 250)`);
  dots.forEach((d, i) => {
    const a = t * (0.4 + i * 0.17) + i * 2.1;
    const r = [200, 160, 128][i];
    d.setAttribute('cx', (250 + Math.cos(a) * r + px * 14).toFixed(1));
    d.setAttribute('cy', (250 + Math.sin(a) * r + py * 14).toFixed(1));
  });
}
if (reduced) drawCore(1);
else gsap.ticker.add((time) => { if (coreVisible) drawCore(time); });

initDemos(reduced);
