// GLB loading for the photo-scanned props. Each mesh node becomes a recentred, ground-seated Part.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { patchMaterial, pending } from './gfx';

export interface Part { name: string; geometry: THREE.BufferGeometry; material: THREE.MeshStandardMaterial; size: THREE.Vector3 }
const loader = new GLTFLoader();
const cache = new Map<string, Promise<Part[]>>();

export function loadModel(name: string, opts: { canopy?: boolean; tint?: number; roughness?: number } = {}): Promise<Part[]> {
  let p = cache.get(name);
  if (p) return p;
  const url = `./assets/models/${name}.glb`;
  p = loader.loadAsync(url).catch(async err => {
    // During a network change Chrome can abort just one prop. Retry a
    // transport failure once. A bad asset still reports the parsing error.
    if (!(err instanceof TypeError)) throw err;
    await new Promise(resolve => setTimeout(resolve, 300));
    return loader.loadAsync(url);
  }).then((gltf) => {
    const parts: Part[] = [];
    gltf.scene.updateMatrixWorld(true);
    const mats = new Map<THREE.Material, THREE.MeshStandardMaterial>();
    gltf.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const g = m.geometry.clone();
      g.applyMatrix4(m.matrixWorld);
      g.computeBoundingBox();
      const bb = g.boundingBox!;
      g.translate(-(bb.min.x + bb.max.x) / 2, -bb.min.y, -(bb.min.z + bb.max.z) / 2);
      g.computeBoundingBox(); g.computeBoundingSphere();
      let mat = mats.get(m.material as THREE.Material);
      if (!mat) {
        mat = m.material as THREE.MeshStandardMaterial;
        mat.metalness = 0;
        if (opts.roughness !== undefined) mat.roughness = opts.roughness;
        if (opts.tint !== undefined) mat.color.setHex(opts.tint);
        for (const t of [mat.map, mat.normalMap, mat.roughnessMap, mat.aoMap]) if (t) t.anisotropy = 4;
        patchMaterial(mat, { canopy: opts.canopy ?? true, key: 'model:' + name });
        mats.set(m.material as THREE.Material, mat);
      }
      parts.push({ name: m.name, geometry: g, material: mat, size: g.boundingBox!.getSize(new THREE.Vector3()) });
    });
    parts.sort((a, b) => a.name.localeCompare(b.name));
    return parts;
  });
  cache.set(name, p);
  pending.push(p.catch((e) => console.warn('model failed', name, e)));
  return p;
}
