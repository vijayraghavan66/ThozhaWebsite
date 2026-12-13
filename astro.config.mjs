import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';

// GitHub Pages project site: https://vijayraghavan66.github.io/ThozhaWebsite/
export default defineConfig({
  site: 'https://vijayraghavan66.github.io',
  base: '/ThozhaWebsite',
  trailingSlash: 'ignore',
  output: 'static',
  build: { assets: '_assets', inlineStylesheets: 'auto' },
  vite: { plugins: [tailwindcss()] },
});
