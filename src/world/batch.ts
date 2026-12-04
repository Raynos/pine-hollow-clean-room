// Lane T (docs/PERF.md, round 2): the built places drawn in one call per material.
//
// A Kit (kit.ts) already merges a site into one mesh per material, but there are dozens of sites and each has a
// dozen materials, so the sites alone were 190 draws at the first frame. Here every static kit mesh under the
// given roots goes into one THREE.BatchedMesh per material (WEBGL_multi_draw: one draw call for any number of
// parts), each original mesh one instance of it with its own bounding sphere:
//   - the main pass culls each part against the view exactly as three culled the mesh it was;
//   - the sun's shadow pass draws a part into a cascade only when its shadow can reach that cascade's slice of the
//     view (lod.ts shadowReaches, the test every other single caster gets), and three then culls it against the
//     cascade's own box;
//   - big meshes may be cut into chunks first (lod.ts chunkGeometry), each chunk a part, so they cull per chunk.
// The vertices, triangles, materials and the identity transform are the meshes' own, so the picture is the same.
// Left alone: anything animated or placed by a transform (door leaves, the mill wheel), transparent materials,
// skinned and instanced meshes. Colliders and walk surfaces are physics bodies, built before this; untouched.
import * as THREE from 'three';
import { chunkGeometry, cullOff, shadowReaches, sunCascade } from './lod';

/** attributes a part may have; a part without the lamp bake gets zeros, which is what the shader reads when it is unset */
const OK_ATTRS = new Set(['position', 'normal', 'uv', 'aLampLit']);
const ZERO_FILL = new Set(['aLampLit']);
const _id = new THREE.Matrix4();

function isIdentity(m: THREE.Matrix4): boolean {
  const e = m.elements, I = _id.elements;
  for (let i = 0; i < 16; i++) if (Math.abs(e[i] - I[i]) > 1e-6) return false;
  return true;
}

/** Can this mesh be a part of a batch: static, at the identity, one opaque material, plain attributes. */
function batchable(m: THREE.Mesh): boolean {
  if (!m.isMesh || m.type !== 'Mesh' || Array.isArray(m.material) || m.userData.noBatch) return false;
  const mat = m.material as THREE.Material, g = m.geometry;
  if (mat.transparent || !g.index || !isIdentity(m.matrixWorld) || m.onBeforeRender !== THREE.Mesh.prototype.onBeforeRender) return false;
  for (const k in g.attributes) if (!OK_ATTRS.has(k)) return false;
  for (let o: THREE.Object3D | null = m; o; o = o.parent) if (!o.visible || (o !== m && !isIdentity(o.matrix))) return false;
  return true;
}

export interface BatchOpts {
  /** cut a mesh of at least `min` triangles into chunks `cell` metres a side (lod.ts chunkGeometry) */
  chunk?: { cell: number; min: number };
}

/**
 * Moves every batchable mesh under `roots` into one BatchedMesh per material (and shadow flags), in a new group
 * named `name` (add it to the scene next to the roots). Returns the group.
 */
export function batchStatic(roots: THREE.Object3D[], name: string, o: BatchOpts = {}): THREE.Group {
  const out = new THREE.Group(); out.name = name;
  if (cullOff(name.split(':')[0] + 'merge')) return out;   // ?nocull=sitesmerge / canopymerge: as before, to measure
  const sets = new Map<string, { label: string; mat: THREE.Material; cast: boolean; recv: boolean; order: number; geos: THREE.BufferGeometry[] }>();
  const taken: THREE.Mesh[] = [];
  for (const r of roots) {
    r.updateMatrixWorld(true);
    r.traverse((ob) => {
      const m = ob as THREE.Mesh;
      if (!batchable(m)) return;
      const mat = m.material as THREE.Material, key = `${mat.uuid}|${m.castShadow}|${m.receiveShadow}|${m.renderOrder}`;
      let s = sets.get(key); if (!s) sets.set(key, (s = { label: m.name.split(':').pop() || mat.type, mat, cast: m.castShadow, recv: m.receiveShadow, order: m.renderOrder, geos: [] }));
      const g = m.geometry, n = g.index!.count / 3;
      s.geos.push(...(o.chunk && n >= o.chunk.min ? chunkGeometry(g, o.chunk.cell) : [g]));
      taken.push(m);
    });
  }
  for (const m of taken) { m.removeFromParent(); m.geometry.dispose(); }
  for (const s of sets.values()) {
    // one attribute set for all parts
    const names = new Map<string, number>();
    for (const g of s.geos) for (const k in g.attributes) names.set(k, g.attributes[k].itemSize);
    for (const g of s.geos) for (const [k, w] of names) if (!g.attributes[k] && ZERO_FILL.has(k)) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * w), w));
    const ok = s.geos.filter((g) => [...names.keys()].every((k) => g.attributes[k]));
    let nv = 0, ni = 0;
    for (const g of ok) { nv += g.attributes.position.count; ni += g.index!.count; }
    const bm = new THREE.BatchedMesh(ok.length, nv, ni, s.mat);
    bm.perObjectFrustumCulled = true; bm.sortObjects = false;
    bm.castShadow = s.cast; bm.receiveShadow = s.recv; bm.renderOrder = s.order;
    bm.name = name + ':' + s.label;
    const spheres: THREE.Sphere[] = [];
    for (const g of ok) {
      const gid = bm.addGeometry(g), id = bm.addInstance(gid);
      bm.setMatrixAt(id, _id);
      spheres.push(bm.getBoundingSphereAt(gid, new THREE.Sphere()) ?? new THREE.Sphere(new THREE.Vector3(), 1e5));
    }
    bm.computeBoundingBox(); bm.computeBoundingSphere();
    bm.userData.parts = ok.length; bm.userData.laneT = true;
    shadowCull(bm, spheres);
    out.add(bm);
  }
  return out;
}

/** In the main render's sun pass a part casts into a cascade only when its shadow can reach that cascade's slice of the view. */
function shadowCull(bm: THREE.BatchedMesh, spheres: THREE.Sphere[]): void {
  const proto = THREE.BatchedMesh.prototype, n = spheres.length;
  let shown = true;
  const all = (): void => { if (!shown) { for (let i = 0; i < n; i++) bm.setVisibleAt(i, true); shown = true; } };
  bm.onBeforeShadow = function (r, ob, cam, sc, g, dm, gr) {
    const ci = sunCascade(cam, sc);
    if (ci < 0) all();
    else { for (let i = 0; i < n; i++) bm.setVisibleAt(i, shadowReaches(spheres[i], ci)); shown = false; }
    proto.onBeforeShadow.call(this, r, ob, cam, sc, g, dm, gr);
  };
  bm.onBeforeRender = function (r, sc, cam, g, m, gr) {
    all();
    proto.onBeforeRender.call(this, r, sc, cam, g, m, gr);
  };
}
