import { defineConfig } from 'vite';
// PH_PORT=5198 PH_NOHMR=1 vite --bypass-lock: a second dev server that never hot-reloads (scripted play-tests).
const port = Number(process.env.PH_PORT ?? 5199);
export default defineConfig({
  base: './',
  cacheDir: process.env.PH_NOHMR ? 'node_modules/.vite-test' : undefined,
  server: { port, strictPort: true, hmr: process.env.PH_NOHMR ? false : undefined },
  build: { target: 'es2022', chunkSizeWarningLimit: 4000 },
});
