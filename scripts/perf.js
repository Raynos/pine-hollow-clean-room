// In-page frame meter for scripts/perf.sh. Evaluated once in the game page; installs window.__perf:
//   __perf.run(ms)        -> JSON: draw calls and triangles of one whole frame (main pass, both shadow
//                            cascades, the viewmodel and the post chain), split into main and shadow,
//                            and the CPU time of the game's own frame callback (performance.now()
//                            around the requestAnimationFrame callback) over `ms` milliseconds
//   __perf.breakdown(n)   -> JSON: one frame's draws grouped by object / material, top n by triangles,
//                            for the main pass and the shadow pass separately
// Counting is exact: renderer.renderBufferDirect is wrapped and renderer.info is read around each draw.
(() => {
  if (window.__perf) return 'ok';
  const p = window.__ph, r = p.gfx.renderer, info = r.info.render;
  // --- frame CPU time: wrap requestAnimationFrame so every frame callback is timed
  const raf = window.requestAnimationFrame.bind(window);
  const S = { cpu: [], gap: [], render: [], on: false, lastT: 0 };
  window.requestAnimationFrame = (cb) => raf((t) => {
    const t0 = performance.now();
    cb(t);
    const t1 = performance.now();
    if (S.on) { S.cpu.push(t1 - t0); if (S.lastT) S.gap.push(t - S.lastT); }
    S.lastT = t;
  });
  const gfx = p.gfx, render0 = gfx.render.bind(gfx);
  gfx.render = (dt) => { const t0 = performance.now(); render0(dt); if (S.on) S.render.push(performance.now() - t0); };
  // --- per-draw accounting
  let pass = 'main', rec = null;
  const sm = r.shadowMap, smRender = sm.render.bind(sm);
  sm.render = (...a) => { const prev = pass; pass = 'shadow'; try { smRender(...a); } finally { pass = prev; } };
  const rbd = r.renderBufferDirect.bind(r);
  r.renderBufferDirect = (camera, scene, geometry, material, object, group) => {
    if (!rec) return rbd(camera, scene, geometry, material, object, group);
    const c0 = info.calls, t0 = info.triangles;
    rbd(camera, scene, geometry, material, object, group);
    rec.push({ pass: camera === gfx.viewCamera ? 'view' : pass, object, material, calls: info.calls - c0, tris: info.triangles - t0, inst: info.calls > c0 ? (object.isInstancedMesh ? object.count : 1) : 0 });
  };
  const pathOf = (o) => { const n = []; for (let q = o; q && q !== gfx.scene; q = q.parent) if (q.name) n.push(q.name); return n.reverse().join('/'); };
  const matKey = (m) => {
    const k = m.customProgramCacheKey && m.customProgramCacheKey !== Object.getPrototypeOf(m).customProgramCacheKey ? m.customProgramCacheKey() : '';
    const kk = typeof k === 'string' && k.startsWith('ph:') ? k.split(':')[1] : '';
    return m.name || kk || m.type;
  };
  // labelled by the object's own material (the shadow pass draws with a depth material), instanced batches by tris per instance (the LOD)
  const label = (o) => { const m = Array.isArray(o.material) ? o.material[0] : o.material, g = o.geometry, t = (g.index ? g.index.count : g.attributes.position.count) / 3; return `${pathOf(o) || '(unnamed)'}|${o.isInstancedMesh ? 'inst' + Math.round(t) : o.isSkinnedMesh ? 'skin' : o.type}|${matKey(m)}`; };
  // which builder a draw comes from, by its label (material keys: src/world/forest.ts, scatter.ts, beasts.ts ...)
  const CATS = [
    [/\|(leaf30|barkbark_fir30)$/, 'trees: spruce (forest.ts)'], [/\|(leaf27|barkbark_pine27)$/, 'trees: pine (forest.ts)'], [/\|(leaf15|birch)$/, 'trees: birch (forest.ts)'],
    [/\|(leaf165|barkbark_old165)$/, 'trees: giant firs (forest.ts)'], [/\|bill$/, 'trees: far billboards (forest.ts)'],
    [/\|fern/, 'scatter: ferns'], [/\|grass/, 'scatter: grass'], [/\|rockcliff/, 'scatter: cliff pieces'], [/\|rock_moss/, 'scatter: rocks'],
    [/\|(dry_branches|dead_tree|tree_stump|pine_roots)/, 'scatter: deadwood'], [/\|terrain$/, 'terrain'],
    [/^(life:|\(unnamed\)\|skin\|char)/, 'people (src/chars, life)'], [/\|skin\|skin/, 'creatures (beasts.ts, rigs.ts)'],
    [/^canopy/, 'canopy town (canopy.ts)'], [/^heartwood|\|heart(leaf|bark|wood)/, 'Heartpine (heartpine.ts, heartwood.ts)'],
    [/^mines/, 'mines (mines.ts)'], [/^sites/, 'sites (sites*.ts)'], [/^water/, 'water'],
  ];
  const cat = (k) => { for (const [re, c] of CATS) if (re.test(k)) return c; return 'other'; };
  // records exactly one game frame: starts after this frame's callback, stops after the next one
  const one1 = () => new Promise((res) => raf(() => { rec = []; raf(() => { const a = rec; rec = null; res(a); }); }));
  const q = (a, f) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(f * s.length))]; };
  const r1 = (v) => Math.round(v * 100) / 100;
  window.__perf = {
    async run(ms = 5000) {
      // one frame's draw totals, split by pass
      const one = await one1();
      const tot = { calls: info.calls, tris: info.triangles };
      const sum = (ps) => one.filter((d) => ps.includes(d.pass)).reduce((a, d) => ({ calls: a.calls + d.calls, tris: a.tris + d.tris }), { calls: 0, tris: 0 });
      const main = sum(['main', 'view']), shadow = sum(['shadow']);
      S.cpu = []; S.gap = []; S.render = []; S.lastT = 0; S.on = true;
      await new Promise((res) => setTimeout(res, ms));
      S.on = false;
      return JSON.stringify({
        calls: tot.calls, tris: tot.tris, mainCalls: main.calls, mainTris: main.tris, shadowCalls: shadow.calls, shadowTris: shadow.tris,
        frames: S.cpu.length, cpuMed: r1(q(S.cpu, 0.5)), cpuP95: r1(q(S.cpu, 0.95)), renderMed: r1(q(S.render, 0.5)),
        gapMed: r1(q(S.gap, 0.5)), gapP95: r1(q(S.gap, 0.95)), pr: r1(gfx.pixelRatio), w: gfx.width, h: gfx.height,
        cam: gfx.camera.position.toArray().map((v) => Math.round(v * 10) / 10),
      });
    },
    async breakdown(n = 25) {
      const one = await one1();
      const out = {};
      for (const ps of ['main', 'shadow']) {
        const g = new Map();
        for (const d of one) {
          if ((d.pass === 'view' ? 'main' : d.pass) !== ps) continue;
          const k = label(d.object);
          const e = g.get(k) ?? { k, calls: 0, tris: 0, objs: new Set(), inst: 0, idx: 0, cast: d.object.castShadow };
          e.calls += d.calls; e.tris += d.tris; e.inst += d.inst; e.objs.add(d.object);
          g.set(k, e);
        }
        for (const e of g.values()) {
          for (const o of e.objs) { const gi = o.geometry; e.idx = Math.max(e.idx, gi.index ? gi.index.count / 3 : gi.attributes.position.count / 3); }
          e.n = e.objs.size; delete e.objs;
        }
        const list = [...g.values()].sort((a, b) => b.tris - a.tris);
        const tt = list.reduce((a, e) => a + e.tris, 0), tc = list.reduce((a, e) => a + e.calls, 0);
        const cats = {};
        for (const e of list) { const c = cat(e.k); const t = (cats[c] ??= { tris: 0, calls: 0 }); t.tris += e.tris; t.calls += e.calls; }
        out[ps] = { tris: tt, calls: tc, groups: list.length, top: list.slice(0, n), cats };
      }
      return JSON.stringify(out);
    },
  };
  return 'ok';
})();
