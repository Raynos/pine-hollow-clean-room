// The realms' collision worlds built in node (lane N), for tests of footing along their routes:
// the canopy (decks, stairs, bridges, halls), the mines (tunnels, halls, props) and the Heartwood
// (its carved field and props). Each realm is built into a Physics world of its own.
import { load } from './load.mjs';

import {stubDom} from '../scripts/canvas-stub.mjs';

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
