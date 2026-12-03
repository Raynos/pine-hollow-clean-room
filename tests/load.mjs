// Loads the game's TypeScript modules in node, without a browser, for `pnpm test`.
// One Vite server in middleware mode (it never listens on a port) transpiles on demand.
//   const { CAMPS } = await load('/src/game/data/enemies.ts');
import { createServer } from 'vite';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
let server = null;

export async function load(path) {
  server ??= await createServer({
    root, configFile: false, appType: 'custom', logLevel: 'error',
    server: { middlewareMode: true, hmr: false, ws: false },
    optimizeDeps: { noDiscovery: true },
  });
  return server.ssrLoadModule(path);
}

/** Call from `after()` in every test file, or node never exits. */
export async function unload() { if (server) { const s = server; server = null; await s.close(); } }
