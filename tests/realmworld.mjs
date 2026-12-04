// The realms' collision worlds built in node (lane N), for tests of footing along their routes:
// the canopy (decks, stairs, bridges, halls), the mines (tunnels, halls, props) and the Heartwood
// (its carved field and props). Each realm is built into a Physics world of its own.
import { load } from './load.mjs';

// the builders paint textures on canvases and load images: give them ones that draw nothing
function ctx2d(cv) {
  const img = (w = cv.width, h = cv.height) => ({ data: new Uint8ClampedArray(Math.max(1, w * h * 4)), width: w, height: h });
  const fn = new Proxy(function () {}, { apply: () => grad, get: (_t, k) => (k === 'addColorStop' ? () => {} : undefined) });
  const grad = { addColorStop() {} };
  const special = { getImageData: (_x, _y, w, h) => img(w, h), createImageData: (w, h) => img(w, h), measureText: () => ({ width: 8 }), canvas: cv };
  const store = {};
  return new Proxy(store, { get: (t, k) => (k in special ? special[k] : k in t ? t[k] : fn), set: (t, k, v) => { t[k] = v; return true; } });
}
function stubDom() {
  const el = () => { const cv = { addEventListener() {}, removeEventListener() {}, style: {}, setAttribute() {}, width: 1, height: 1, toDataURL: () => '' }; cv.getContext = () => ctx2d(cv); return cv; };
  if (!globalThis.document?.createElement?.().getContext?.()) globalThis.document = { createElementNS: el, createElement: el };
  globalThis.self ??= globalThis;
  globalThis.window ??= globalThis;
  globalThis.Image ??= class { constructor() { this.width = 1; this.height = 1; } addEventListener() {} set src(_v) {} };
}

const cache = {};
/** the Physics world of one realm: 'canopy' | 'mines' | 'heartwood' */
export async function realmWorld(realm) {
  if (cache[realm]) return cache[realm];
  stubDom();
  const log = console.warn, info = console.info; console.warn = () => {}; console.info = () => {};
  try {
    const { Physics } = await load('/src/core/physics.ts');
    const ph = await Physics.create();
    const { Lamps } = await load('/src/world/lamps.ts');
    const lamps = new Lamps(3);
    let routes;
    if (realm === 'canopy') {
      const C = await load('/src/world/canopy.ts');
      C.buildCanopy(ph, lamps); routes = C.canopyRoutes();
    } else if (realm === 'mines') {
      const M = await load('/src/world/mines.ts');
      await M.buildMines(ph, lamps); routes = M.mineRoutes();
    } else {
      const H = await load('/src/world/heartwood.ts');
      await H.buildHeartwood(ph, lamps); routes = H.heartRoutes();
    }
    cache[realm] = { ph, routes };
    return cache[realm];
  } finally { console.warn = log; console.info = info; }
}
