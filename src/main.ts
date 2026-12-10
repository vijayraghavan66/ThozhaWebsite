import "@fontsource-variable/inter-tight";
import "./site.css";
import Lenis from "lenis";
import { Stage } from "./scene";
import { Sound } from "./sound";

const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const loader = document.getElementById("loader")!;
const bar = document.getElementById("loadbar")!;
const canvas = document.getElementById("gl") as HTMLCanvasElement;

// One scroll source: Lenis smooths wheel input lightly (lerp 0.1 ≈ 150 ms
// settle) so gentle scrolls move visibly and big flicks can't teleport the
// camera. Camera itself is then critically damped toward the scroll target.
const lenis = reduce ? null : new Lenis({ lerp: 0.1, wheelMultiplier: 0.9 });

const sections = [...document.querySelectorAll<HTMLElement>("[data-shot]")];
function progress(): number {
  // Continuous shot index: 0 at hero, 1 at intro... based on section centres.
  const mid = innerHeight * 0.5;
  for (let i = 0; i < sections.length - 1; i++) {
    const a = sections[i].getBoundingClientRect(), b = sections[i + 1].getBoundingClientRect();
    const ca = a.top + a.height / 2, cb = b.top + b.height / 2;
    if (mid <= cb) return i + Math.min(1, Math.max(0, (mid - ca) / (cb - ca)));
  }
  return sections.length - 1;
}

let stage: Stage | null = null;
try {
  stage = new Stage(canvas, { reduce, onProgress: (p) => (bar.style.transform = `scaleX(${p})`) });
  await stage.ready;
} catch (e) {
  console.warn("3D unavailable, showing still layout", e);
  document.documentElement.classList.add("no-gl");
  stage = null;
}
loader.classList.add("done");
document.documentElement.classList.add("ready");

// Reveal text as sections arrive.
const io = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle("in", e.isIntersecting)), { threshold: 0.25 });
sections.forEach((s) => io.observe(s));

// Pointer → stage (immediate, no smoothing here; stage owns the physics).
addEventListener("pointermove", (e) => stage?.pointer(e.clientX / innerWidth, e.clientY / innerHeight, e.pointerType));
addEventListener("pointerdown", () => stage?.press(true));
addEventListener("pointerup", () => stage?.press(false));
document.addEventListener("visibilitychange", () => stage?.setPaused(document.hidden));

// Approval illustration.
const out = document.querySelector<HTMLElement>(".d-out")!;
document.querySelectorAll<HTMLButtonElement>(".d-act button").forEach((b) =>
  b.addEventListener("click", () => {
    const yes = b.dataset.a === "yes";
    out.textContent = yes ? "Allowed · ghost cursor enters 48 × 12 · result 576" : "Declined · nothing was touched";
    out.dataset.state = yes ? "yes" : "no";
    stage?.approve(yes);
    sound.cue(yes ? "yes" : "no");
  }),
);

const sound = new Sound();
const sb = document.getElementById("sound") as HTMLButtonElement;
sb.addEventListener("click", () => {
  const on = sound.toggle();
  sb.setAttribute("aria-pressed", String(on));
  sb.textContent = on ? "Sound on" : "Sound off";
});

document.querySelectorAll<HTMLAnchorElement>('a[href^="#"]').forEach((a) =>
  a.addEventListener("click", (e) => {
    const t = document.querySelector(a.getAttribute("href")!);
    if (!t) return;
    e.preventDefault();
    lenis ? lenis.scrollTo(t as HTMLElement, { duration: 2.2 }) : t.scrollIntoView();
    (t as HTMLElement).setAttribute("tabindex", "-1");
    (t as HTMLElement).focus({ preventScroll: true });
  }),
);

let lastShot = 0;
function frame(t: number) {
  lenis?.raf(t);
  const p = progress();
  const shot = Math.round(p);
  if (shot !== lastShot) { sound.cue("move"); lastShot = shot; }
  stage?.update(t / 1000, p, lenis ? lenis.velocity : 0);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
(window as any).__thozha = { progress, stage: () => stage };
