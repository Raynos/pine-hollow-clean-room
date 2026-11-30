import { defineConfig } from 'vite';

// The soundtrack page (tools/media/trailer/audio.html) on a dev server of its
// own: no HMR and its own cache, so it never disturbs other dev servers. The
// root is the repo, so audio.ts can import the game's audio modules.
export default defineConfig({
  base: './',
  root: new URL('../../..', import.meta.url).pathname,
  cacheDir: 'node_modules/.vite-media-audio',
  server: { host: '127.0.0.1', hmr: false },
});
