(async () => {
  const p = __ph, c = document.getElementById('game');
  const w = (ms) => new Promise((r) => setTimeout(r, ms));
  p.input._locked = true;
  p.arsenal.equip(p.game.player.loadout[0]);
  await w(1500);
  const md = (b) => { c.dispatchEvent(new MouseEvent('mousedown', { button: b, bubbles: true })); window.dispatchEvent(new MouseEvent('mouseup', { button: b, bubbles: true })); };
  const out = { weapon: p.arsenal.current, toggles: p.input.toggles, holdMode: p.input.holdMode };
  md(0); await w(300); out.drawAt300ms = +p.arsenal.draw.toFixed(2);
  await w(1200); out.drawAt1500ms = +p.arsenal.draw.toFixed(2); out.sinceShotBeforeLoose = +p.arsenal.sinceShot.toFixed(2);
  md(0); await w(150); out.sinceShotAfterLoose = +p.arsenal.sinceShot.toFixed(2); out.drawAfterLoose = p.arsenal.draw;
  await w(1200); md(0); await w(500); out.drawBeforeEsc = +p.arsenal.draw.toFixed(2);
  const ss = p.arsenal.sinceShot; p.panels.show('gear'); await w(300); out.drawAfterEsc = p.arsenal.draw;
  p.panels.close(); p.input._locked = true; await w(500); out.noShotOnEsc = p.arsenal.sinceShot > ss;
  md(2); await w(700); out.aimAfterRightClick = p.input.down('aim'); out.adsAfterRightClick = +p.rig.ads.toFixed(2);
  md(2); await w(700); out.aimAfterSecondRightClick = p.input.down('aim'); out.adsAfterSecond = +p.rig.ads.toFixed(2);
  return JSON.stringify(out);
})()
