// A crown contains gaps. Test the entire box against the depth that actually
// reached the framebuffer, including the alpha-tested gaps between needles.
import * as THREE from 'three';

export interface TownCell { hidden: boolean; misses: number }
interface Cell extends TownCell {
  box: THREE.Box3; proxy: THREE.Mesh; query: WebGLQuery | null; generation: number;
}

export class CanopyOcclusion {
  enabled = true;
  private readonly cells = new Map<string,Cell>();
  private readonly probes = new THREE.Scene();
  private readonly geometry = new THREE.BoxGeometry();
  // Query geometry writes neither colour nor depth in any pass.
  private readonly probeMaterial = new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:false});
  private readonly eye = new THREE.Vector3(Infinity,0,0);
  private readonly rotation = new THREE.Quaternion();
  private readonly volume = new THREE.Frustum();
  private readonly matrix = new THREE.Matrix4();
  private generation = 0;
  private tick = 0;
  private cursor = 0;
  private list: Cell[] = [];

  add(box: THREE.Box3): TownCell | null {
    // Lower lift machinery can be seen from the ground; test only the town.
    if (box.min.y < 65) return null;
    const p = box.getCenter(new THREE.Vector3());
    const key = [p.x,p.y,p.z].map(v => Math.floor(v/24)).join(',');
    let cell = this.cells.get(key);
    if (!cell) {
      const proxy = new THREE.Mesh(this.geometry,this.probeMaterial);
      proxy.frustumCulled = false;
      cell = {box:box.clone(),proxy,query:null,generation:-1,hidden:false,misses:0};
      this.cells.set(key,cell);
    } else cell.box.union(box);
    return cell;
  }

  finish(): void {
    this.list = [...this.cells.values()];
    for (const c of this.list) {
      c.box.expandByScalar(1.5);
      c.box.getCenter(c.proxy.position); c.box.getSize(c.proxy.scale);
      c.proxy.updateMatrix(); c.proxy.matrixAutoUpdate = false;
      c.proxy.onBeforeRender = renderer => {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        c.query = gl.createQuery();
        if (c.query) gl.beginQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE,c.query);
      };
      c.proxy.onAfterRender = renderer => {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (c.query) gl.endQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE);
      };
    }
  }

  valid(cam: THREE.Camera): boolean {
    return this.enabled && cam.position.y < 65 && this.eye.distanceToSquared(cam.position)<0.04 &&
      this.rotation.angleTo(cam.quaternion)<0.012;
  }

  afterWorld(renderer: THREE.WebGLRenderer,cam: THREE.Camera): void {
    const gl = renderer.getContext() as WebGL2RenderingContext;
    if (!this.enabled || !gl.createQuery || !this.list.length) return;
    if (!this.valid(cam)) {
      this.eye.copy(cam.position); this.rotation.copy(cam.quaternion); this.generation++;
      for (const c of this.list) { c.hidden = false; c.misses = 0; }
    }
    if (cam.position.y >= 65 || ++this.tick % 3) return;
    this.volume.setFromProjectionMatrix(this.matrix.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
    this.probes.clear();
    for (const c of this.list) {
      if (!c.query || !gl.getQueryParameter(c.query,gl.QUERY_RESULT_AVAILABLE)) continue;
      if (c.generation === this.generation) {
        c.misses = gl.getQueryParameter(c.query,gl.QUERY_RESULT) ? 0 : c.misses+1;
        c.hidden = c.misses >= 2;
      }
      gl.deleteQuery(c.query); c.query = null;
    }
    for (let n=0;n<this.list.length && this.probes.children.length<12;n++) {
      const c = this.list[this.cursor]; this.cursor = (this.cursor+1)%this.list.length;
      if (c.query || !this.volume.intersectsBox(c.box)) continue;
      c.generation = this.generation;
      this.probes.add(c.proxy);
    }
    if (this.probes.children.length) renderer.render(this.probes,cam);
  }
}
