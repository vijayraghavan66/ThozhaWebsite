import { defineConfig } from 'vite';
import { execSync } from 'node:child_process';

const sha = (() => { try { return execSync('git rev-parse --short HEAD').toString().trim(); } catch { return 'nogit'; } })();
const dirty = (() => { try { return execSync('git status --porcelain').toString().trim() ? '+dirty' : ''; } catch { return ''; } })();

export default defineConfig({
  define: { __BUILD__: JSON.stringify(`cairn ${sha}${dirty}`) },
  build: { target: 'es2022', rollupOptions: { input: 'index.html' } },
});
