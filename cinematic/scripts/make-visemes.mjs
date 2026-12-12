// Offline lip-sync analysis (no Rhubarb binary available on the build machine; see docs/PIPELINE.md).
// For every public/speech/*.mp3 we measure, at 60 frames per second:
//   lo = RMS of the 150-1000 Hz band  (open vowels: jaw drop)
//   hi = RMS of the 2500-7000 Hz band (fricatives / "ee": lips spread, jaw nearly closed)
// and write public/speech/visemes.json { id: { fps, lo:[0..1], hi:[0..1] } }. The runtime blends
// jaw rotation from lo and mouth-corner spread from hi, so lips move even when sound is muted.
import { execFileSync } from 'node:child_process';
import { readdirSync, writeFileSync } from 'node:fs';
const dir = new URL('../public/speech/', import.meta.url).pathname.replace(/^\/(\w:)/, '$1');
const band = (file, filt) => {
  const out = execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-i', file, '-af', `${filt},aresample=48000,asetnsamples=n=800:p=0,astats=metadata=1:reset=1,ametadata=print:key=lavfi.astats.Overall.RMS_level:file=-`, '-f', 'null', '-'], { encoding: 'utf8', maxBuffer: 1 << 26 });
  return out.split('\n').filter((l) => l.includes('RMS_level')).map((l) => { const v = parseFloat(l.split('=')[1]); return Number.isFinite(v) ? v : -120; });
};
const norm = (a) => { const mx = Math.max(...a); return a.map((db) => Math.max(0, Math.min(1, (db - (mx - 38)) / 34))).map((x) => +x.toFixed(3)); };
const res = {};
for (const f of readdirSync(dir).filter((f) => f.endsWith('.mp3'))) {
  const p = dir + f, lo = band(p, 'bandpass=f=500:width_type=h:w=850'), hi = band(p, 'highpass=f=2500,lowpass=f=7000');
  res[f.replace('.mp3', '')] = { fps: 60, lo: norm(lo), hi: norm(hi) };
  console.log(f, lo.length, 'frames');
}
writeFileSync(dir + 'visemes.json', JSON.stringify(res));
