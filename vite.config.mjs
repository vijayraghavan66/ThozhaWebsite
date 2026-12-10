import {defineConfig} from 'vite';
export default defineConfig({build:{rollupOptions:{input:{main:'index.html',hero:'hero.html',contour:'contour.html',optics:'optics.html',intelligence:'intelligence.html',cinema:'cinema.html'}}}});
