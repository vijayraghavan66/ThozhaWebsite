import "@fontsource-variable/inter-tight";
import "./site.css";
import { Stage } from "./scene";
import { Sound } from "./sound";

declare const __BUILD__: string;
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const loader = document.getElementById("loader")!;
const bar = document.getElementById("loadbar")!;
const canvas = document.getElementById("gl") as HTMLCanvasElement;
const build = document.getElementById("build")!;
build.textContent = __BUILD__;
if (import.meta.env.DEV || location.search.includes("build")) build.hidden = false;
document.documentElement.dataset.build = __BUILD__;

// Native scroll is the single input. The camera does the smoothing (critically
// damped in Stage), so there is exactly one smoothing layer.
const sections = [...document.querySelectorAll<HTMLElement>("[data-shot]")];
function progress(): number {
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
  await Promise.race([stage.ready, new Promise((_, r) => setTimeout(() => r(new Error("load timeout")), 30000))]);
} catch (e) {
  console.warn("3D unavailable, showing still", e);
  document.documentElement.classList.add("no-gl");
  stage = null;
}
loader.classList.add("done");

const io = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle("in", e.isIntersecting)), { threshold: 0.2 });
sections.forEach((s) => io.observe(s));

const sound = new Sound();
const sb = document.getElementById("sound") as HTMLButtonElement;
sb.addEventListener("click", () => {
  const on = sound.toggle();
  sb.setAttribute("aria-pressed", String(on));
  sb.textContent = on ? "Sound on" : "Sound off";
});

addEventListener("pointermove", (e) => stage?.pointer(e.clientX / innerWidth, e.clientY / innerHeight));
addEventListener("pointerdown", (e) => {
  if ((e.target as HTMLElement).closest("a,button")) return;
  stage?.press(true);
  if (stage?.grabbing) { document.documentElement.classList.add("grabbing"); sound.cue("move"); }
});
const release = () => { const g = stage?.grabbing; stage?.press(false); if (g) sound.cue("no"); document.documentElement.classList.remove("grabbing"); };
addEventListener("pointerup", release); addEventListener("pointercancel", release); addEventListener("blur", release);
canvas.addEventListener("contextmenu", (e) => e.preventDefault());
document.addEventListener("visibilitychange", () => stage?.setPaused(document.hidden));

const out = document.querySelector<HTMLElement>(".d-out")!;
document.querySelectorAll<HTMLButtonElement>(".d-act button").forEach((b) =>
  b.addEventListener("click", () => {
    const yes = b.dataset.a === "yes";
    out.textContent = yes ? "Allowed · ghost cursor enters 48 × 12 · 576" : "Declined · nothing was touched";
    out.dataset.state = yes ? "yes" : "no";
    sound.cue(yes ? "yes" : "no");
  }),
);

let lastShot = 0;
function frame(t: number) {
  const p = progress();
  const shot = Math.round(p);
  if (shot !== lastShot) { sound.cue("move"); lastShot = shot; }
  stage?.update(t / 1000, p);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
(window as any).__thozha = { progress, stage: () => stage, build: __BUILD__ };
