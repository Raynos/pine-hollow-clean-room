// Loads the game's TypeScript modules in node, without a browser, for `pnpm test`.
// One Vite server in middleware mode (it never listens on a port) transpiles on demand.
//   const { CAMPS } = await load('/src/game/data/enemies.ts');
import { createServer } from 'vite';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
let server = null;

export async function load(path) {
  // Physics worlds and their walkable-handle sets must use one module instance
  // throughout a test, even when a developer saves a source file mid-run.
  server ??= createServer({
    root, configFile: false, appType: 'custom', logLevel: 'error',
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  });
  return (await server).ssrLoadModule(path);
}

/** Call from `after()` in every test file, or node never exits. */
export async function unload() { if (server) { const s = server; server = null; await (await s).close(); } }
