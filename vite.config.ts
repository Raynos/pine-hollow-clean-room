import net from 'node:net';
import { defineConfig } from 'vite';

// Many agents and people run dev servers on this machine, some from this same checkout, so there is
// no fixed port: every server takes the first free one from 5600 up and prints it. PH_PORT pins one.
//   pnpm dev                              the hot-reloading server
//   PH_NOHMR=1 npx vite --bypass-lock     a server that never reloads (scripted play-tests); pass the
//                                         port it prints to scripts/*.sh as PH_PORT
const taken = (port: number): Promise<boolean> => new Promise((done) => {
  // spoken for if anything answers on either loopback, or if the port will not bind
  let left = 3, hit = false;
  const end = (t: boolean): void => { hit ||= t; if (--left === 0) done(hit); };
  for (const host of ['127.0.0.1', '::1']) {
    const c = net.connect({ port, host });
    c.setTimeout(300);
    c.once('connect', () => { c.destroy(); end(true); });
    c.once('timeout', () => { c.destroy(); end(false); });
    c.once('error', () => end(false));
  }
  const s = net.createServer();
  s.once('error', () => end(true));
  s.listen(port, () => s.close(() => end(false)));
});

export default defineConfig(async ({ command }) => {
  let port = Number(process.env.PH_PORT) || 0;
  if (!port && command === 'serve') { port = 5600; while (await taken(port)) port++; }
  return {
    base: './',
    // The compat distribution embeds its entire WASM module in the JavaScript
    // initializer. Emit those same bytes as WASM so the browser can stream it.
    plugins: [{
      name:'bake-static-caves',apply:'build',enforce:'pre',
      async transform(_source,id){
        if(!id.endsWith('/src/world/caveurls.ts'))return;
        const {bakeCaves}=await import('./scripts/prebake-caves.mjs');
        return await bakeCaves((asset:Parameters<typeof this.emitFile>[0])=>this.emitFile(asset));
      },
    },{
      name: 'rapier-wasm-asset', apply: 'build', enforce: 'pre',
      transform(code,id) {
        if (!id.endsWith('/rapier3d-compat/dist/rapier.mjs')) return;
        const inline = /[\w$]+\.toByteArray\("(AGFzbQ[A-Za-z0-9+/=]+)"\)\.buffer/;
        const found = code.match(inline);
        if (!found) return;
        const asset = this.emitFile({type:'asset',name:'rapier.wasm',
          source:Buffer.from(found[1],'base64')});
        return code.replace(inline,'import.meta.ROLLUP_FILE_URL_'+asset);
      },
    }],
    // one dependency cache per port, so two servers from one checkout never invalidate each other
    cacheDir: command === 'serve' ? `node_modules/.vite-${port}` : undefined,
    server: { port, strictPort: true, hmr: process.env.PH_NOHMR ? false : undefined },
    build: { target: 'es2022', chunkSizeWarningLimit: 4000,
      rolldownOptions: { output: { codeSplitting: { groups: [
        { name: 'physics', test: /node_modules.*rapier3d/ },
        { name: 'three', test: /node_modules.*[/\\]three[/\\]/ },
      ] } } } },
  };
});
