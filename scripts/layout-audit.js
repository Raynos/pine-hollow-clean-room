// In-page HUD overlap check. Stands the hunter near an NPC (window.__hcNpc, default the warden),
// turns the view through 24 headings and at each counts HUD boxes that overlap: world name plates
// over the minimap, tracker, horn panel, hotbar, menu or place name; the place name or a banner over
// the tracker; the horn panel over the tracker or minimap; an empty horn panel on screen.
(async () => {
  const p = window.__ph, root = document.getElementById('ui');
  const frames = (n) => new Promise((r) => { const f = () => (n-- <= 0 ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); });
  const vis = (e) => {
    if (!e) return null;
    for (let q = e; q && q !== document.body; q = q.parentElement) { const s = getComputedStyle(q); if (s.display === 'none' || s.visibility === 'hidden' || Number(s.opacity) < 0.05) return null; }
    const r = e.getBoundingClientRect();
    if (r.width < 1 || r.height < 1 || r.right < 0 || r.bottom < 0 || r.left > innerWidth || r.top > innerHeight) return null;
    return r;
  };
  const textBox = (e) => {
    // the box of an element's visible text and children (a plate's anchor div is 0 x 0)
    const kids = [...e.querySelectorAll('*')].filter((k) => k.children.length === 0 && (k.textContent || '').trim());
    let L = Infinity, T = Infinity, R = -Infinity, B = -Infinity;
    for (const k of kids) {
      if (!vis(k)) continue;
      // the ink of the text, not its block (a banner's h2 spans the whole width)
      const rg = document.createRange(); rg.selectNodeContents(k); const r = rg.getBoundingClientRect();
      if (r.width < 1) continue;
      L = Math.min(L, r.left); T = Math.min(T, r.top); R = Math.max(R, r.right); B = Math.max(B, r.bottom);
    }
    return R > L ? { left: L, top: T, right: R, bottom: B, text: kids.map((k) => k.textContent.trim()).join(' ').slice(0, 40) } : null;
  };
  const hit = (a, b) => a && b && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
  const npc = window.__hcNpc === 'none' ? null : p.director.interactables.find((i) => i.id === 'npc:' + (window.__hcNpc || 'warden'));
  const out = { layout: root.dataset.layout, w: innerWidth, h: innerHeight, steps: 0, overlaps: {}, examples: [] };
  const add = (k, ex) => { out.overlaps[k] = (out.overlaps[k] || 0) + 1; if (out.examples.length < 12) out.examples.push(k + ': ' + ex); };
  const R = Number(window.__hcR || 7);
  // with __hcHorn: a call on the horn, the panel opened (phones fold it) and kept awake
  const ui = p.life?.chatUI;
  if (window.__hcHorn && p.life?.chat) {
    p.life.chat.post({ from: 'oskar', name: 'Oskar Venn', text: 'Wolves at the reed turn, south of you. Bring your gun.', replies: [] });
    if (ui && !ui.open) ui.toggle();
  }
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    // a zone band over the whole walk, held at full strength (the long name is the worst case)
    if (i === 0) p.hud.announce(window.__hcBand || 'Stillwater Woods', 'Levels 1 – 3');
    for (const an of root.querySelector('.ph-banner').getAnimations()) an.currentTime = 1500;
    // walk round the NPC at R metres, looking along the circle (the NPC passes through every part of the screen)
    if (npc) { const x = npc.pos.x + Math.sin(a) * R, z = npc.pos.z + Math.cos(a) * R; p.player.teleport(x, (p.world.floorY(x, npc.pos.y + 2, z) ?? npc.pos.y) + 0.05, z); }
    p.rig.yaw = a + Math.PI / 2 + (i % 3 - 1) * 0.5;
    if (window.__hcHorn && ui) ui.act = performance.now();
    await frames(12);
    const touch = root.dataset.layout !== 'desktop';
    p.hud.prompt = 'Speak to Warden Maren';
    p.hud.update(1/60, p.player.body.position, p.rig.yaw);
    const prompt = vis(root.querySelector('.ph-prompt'));
    if (touch) {
      for (const btn of root.querySelectorAll('.ph-btn,.ph-stick .run'))
        if (hit(prompt, vis(btn))) add('prompt/button', btn.className);
      if (p.input.promptTouch === false) add('touch/key', 'keyboard prompt');
      const mini = vis(root.querySelector('.ph-mini'));
      if (mini && mini.width < (innerWidth < innerHeight ? 158 : 110)) add('minimap/size', mini.width);
      if (root.dataset.layout === 'landscape') {
        const feet = p.player.body.position.clone().project(p.gfx.camera);
        const x = (feet.x+1)*innerWidth/2, y = (1-feet.y)*innerHeight/2;
        const hero = {left:x-32,right:x+32,top:y-80,bottom:y+12};
        if (hit(hero,root.querySelector('.ph-vitals').getBoundingClientRect())) add('vitals/hunter','feet');
      }
    }
    out.steps++;
    const box = (sel) => vis(root.querySelector(sel));
    const mini = box('.ph-mini'), quest = textBox(root.querySelector('.ph-quest')), zone = textBox(root.querySelector('.ph-zone')), weap = box('.ph-weap'), menu = box('.ph-menu');
    const chatEl = root.querySelector('.lf-chat') || document.querySelector('.lf-chat'), chat = vis(chatEl);
    const banner = root.querySelector('.ph-banner.go') ? textBox(root.querySelector('.ph-banner')) : null;
    const hud = { minimap: mini, tracker: quest, horn: chat, hotbar: weap, menu, place: zone };
    for (const pl of root.querySelectorAll('.ph-plate')) {
      const b = textBox(pl); if (!b) continue;
      for (const [k, r] of Object.entries(hud)) if (hit(b, r)) add('plate/' + k, b.text);
    }
    if (hit(zone, quest)) add('place/tracker', zone.text);
    if (hit(banner, quest)) add('banner/tracker', banner.text);
    if (hit(banner, mini)) add('banner/minimap', banner.text);
    if (hit(banner, menu)) add('banner/menu', banner.text);
    if (hit(banner, zone)) add('banner/place', banner.text);
    if (hit(banner, chat)) add('banner/horn', banner.text);
    if (hit(chat, quest)) add('horn/tracker', '');
    if (hit(chat, mini)) add('horn/minimap', '');
    if (chat && !(chatEl.querySelector('.lf-log')?.textContent || '').trim()) add('horn/empty', '');
  }
  if (root.dataset.layout !== 'desktop') {
    p.panels.show('vendor','quartermaster');p.panels.update(0);
    const list=root.querySelector('.pp-vlist'), foot=root.querySelector('.pp-vfoot');
    if (list && foot) {
      list.scrollTop=list.scrollHeight;
      const bottom=list.querySelector('.pp-vrow:last-of-type')?.getBoundingClientRect().bottom;
      if (bottom && bottom+4>foot.getBoundingClientRect().top) add('shop/footer',String(bottom));
    }
    p.panels.close();
    p.panels.show('map');p.panels.update(0.1);
    const map=p.panels.map, ch=map.chrome();
    const ctx=map.ctx, draw=ctx.fillText.bind(ctx);
    ctx.fillText=function(str,x,y,...args){
      if (str.length>3 && str===str.toUpperCase()) {
        const m=ctx.measureText(str),width=m.width,box={left:x-width/2,right:x+width/2,top:y-8,bottom:y+8};
        if(ch.some(r=>hit(box,{left:r.x-r.w/2,right:r.x+r.w/2,top:r.y-r.h/2,bottom:r.y+r.h/2})))add('map/chrome',str);
      }
      return draw(str,x,y,...args);
    };
    for (let i=0;i<8;i++) {map.cx+=20;map.draw();}
    ctx.fillText=draw;p.panels.close();
  }
  return JSON.stringify(out);
})()
