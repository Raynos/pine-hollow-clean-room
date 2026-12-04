import {gzipSync} from 'node:zlib';
import {createServer} from 'vite';
import {stubDom} from './canvas-stub.mjs';
/** Run the shipped mesher on the build machine. Retain its floating-point
 * arrays and triangle order exactly so physics and rendering read the same data. */
export async function bakeCaves(emit){
  const server=await createServer({configFile:false,appType:'custom',logLevel:'error',server:{middlewareMode:true,hmr:false,ws:false,watch:null},optimizeDeps:{noDiscovery:true}});
  const globals=Object.fromEntries(['document','self','window','Image'].map(k=>[k,globalThis[k]]));
  try{
    const {meshField}=await server.ssrLoadModule('/src/world/cavemesh.ts');
    const {CELL,plan}=await server.ssrLoadModule('/src/world/mineplan.ts');
    const {prepareHeart}=await server.ssrLoadModule('/src/world/heartwood.ts');
    const {buildHeartwood}=await server.ssrLoadModule('/src/world/heartwood.ts');
    const {buildMines}=await server.ssrLoadModule('/src/world/mines.ts');
    const {meshSignature,verifyCavePack}=await server.ssrLoadModule('/src/world/cavesignature.ts');
    const {lightKey}=await server.ssrLoadModule('/src/world/cavelight.ts');
    const {Physics}=await server.ssrLoadModule('/src/core/physics.ts');
    const {Lamps}=await server.ssrLoadModule('/src/world/lamps.ts');
    stubDom();
    const urls=[];
    function save(id,input,rows,arrays){
      const json=Buffer.from(JSON.stringify({input,rows})),header=Buffer.alloc((4+json.length+3)&~3);
      header.writeUInt32LE(json.length);json.copy(header,4);
      const ref=emit({type:'asset',name:id+'.cavepack',source:gzipSync(Buffer.concat([header,...arrays]),{level:6})});
      urls.push(id+':import.meta.ROLLUP_FILE_URL_'+ref);
    }
    for(const id of ['mines','heartwood']){
      const heart=id==='heartwood'?prepareHeart('all'):null;
      const meshInput=id==='mines'?meshSignature(plan().s.build(),CELL):heart.meshInput;
      const chunks=id==='mines'?await meshField(plan().s.build(),{cell:CELL,chunk:24,ao:true}):await heart.chunks;
      const arrays=[],rows=[];
      for(const {key,origin,bounds,positions,normals,attrs,indices} of chunks){
        const data=[positions,normals,attrs,indices];
        rows.push({key,origin,bounds,lengths:data.map(a=>a.length)});
        arrays.push(...data.map(a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength)));
      }
      save(id,meshInput,rows,arrays);
      if(id==='heartwood'){
        const cut=heart.p.Fa-1;
        const crown=rows.map((row,i)=>({row,arrays:arrays.slice(4*i,4*i+4)})).filter(c=>c.row.origin[1]+12.5>cut);
        save('heartCrown',meshInput,crown.map(c=>c.row),crown.flatMap(c=>c.arrays));
      }
      const physics=await Physics.create(),lamps=new Lamps(3);
      const root=id==='mines'?await buildMines(physics,lamps):await buildHeartwood(physics,lamps);
      verifyCavePack(root.userData.meshInput,meshInput);
      if (!root.userData.lightInput) throw Error('Missing baked lamp field for '+id);
      const cache=new Map();
      root.traverse(object=>{
        const g=object.geometry;
        if(!g?.getAttribute('normal'))return;
        const rock=g.getAttribute('aCvLit');
        const key=rock?'chunk:'+object.name.slice('mines:chunk:'.length):lightKey(g);
        const values=rock?.array??g.getAttribute('aLampLit')?.array??new Float32Array(0);
        cache.set(key,Buffer.from(values.buffer,values.byteOffset,values.byteLength));
      });
      save(id==='mines'?'minesLight':'heartLight',root.userData.lightInput,[...cache].map(([key,bytes])=>[key,bytes.length/4]),[...cache.values()]);
    }
    return 'export const caveUrls={'+urls.join(',')+'};';
  }finally{await server.close();for(const [k,v] of Object.entries(globals)){if(v===undefined)delete globalThis[k];else globalThis[k]=v;}}
}
