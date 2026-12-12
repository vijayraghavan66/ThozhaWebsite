// Coarse luminance map of screenshots (text) so frames can be sanity-checked for exposure/composition
// without an image viewer. Usage: node scripts/lumamap.mjs file.png [cols] [rows]
import { execFileSync } from 'node:child_process';
const [f, cols = 48, rows = 14] = [process.argv[2], +(process.argv[3] || 48), +(process.argv[4] || 14)];
const raw = execFileSync('ffmpeg', ['-loglevel', 'error', '-i', f, '-vf', `scale=${cols}:${rows}:flags=area,format=gray`, '-f', 'rawvideo', '-'], { maxBuffer: 1 << 24 });
const ramp = ' .:-=+*#%@';
let out = '';
for (let y = 0; y < rows; y++) { let l = ''; for (let x = 0; x < cols; x++) l += ramp[Math.min(9, Math.floor(raw[y * cols + x] / 25.6))]; out += l + '\n'; }
const vals = [...raw]; const mean = vals.reduce((a, b) => a + b, 0) / vals.length; const clip = vals.filter((v) => v > 245).length / vals.length;
console.log(`${f}  mean=${mean.toFixed(0)} clipped=${(clip * 100).toFixed(1)}%\n${out}`);
