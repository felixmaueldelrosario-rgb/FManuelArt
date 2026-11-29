import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Everything (code, Pixi, art) is inlined into one HTML file, the same format
// as the original Yucayeque game, so it can be downloaded or published as is.
export default defineConfig({
  base: './',
  plugins: [viteSingleFile()],
  build: { assetsInlineLimit: 100000000, outDir: 'dist', emptyOutDir: true },
});
