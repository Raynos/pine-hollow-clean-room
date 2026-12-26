import type { Game } from '../game/game';
import { ITEMS, PLACE_NAMES } from '../game/data';
import { BONUS, CAREERS, POSTINGS, PURSE, TRAINING } from '../game/expeditions';
import { GLYPH } from './itemicons';

export function routeLine(g: Game): string {
  const e = g.expeditions, r = e.run;
  if (!r) return '';
  const place = PLACE_NAMES[e.marker!] || 'Brakkenhold Gate';
  // A star teaches one skill on both trails. Only show a reading while the
  // expedition view has a live measurement, never the saved marker's centre.
  const learned = !!e.history[r.id].master;
  const d = e.siteDistance;
  if (r.id === 'tracker') {
    if (!e.stalking) return 'Read the sign at ' + place;
    if (learned && d !== undefined) {
      if (d < 6) return 'Snowtip ' + Math.floor(d) + ' m • Back off to 6 m';
      if (d > 24) return 'Snowtip ' + Math.ceil(d) + ' m • Close to 24 m';
      return 'Snowtip ' + Math.round(d) + ' m • ' + (e.watching ? 'Hold ' + Math.floor(100 * e.watching) + '%' : 'Stand still and center him');
    }
    return e.watching ? 'Hold him in view • ' + Math.floor(100 * e.watching) + '%' : 'Stand still 6–24 m away. Center Snowtip for 2.5 s.';
  }
  if (r.id === 'keeper') {
    if (learned && d !== undefined && d < 14) return place + ' • Green lasts ' + Number(e.greenWindow.toFixed(2)) + ' s';
    return 'Wake the bud at ' + place + ' on green';
  }
  if (!r.step) return 'Meet the pair at ' + place;
  if (learned && e.lastLamp !== undefined) {
    const lead = 'Last lamp ' + Math.ceil(e.lastLamp) + ' m • ';
    if (e.lastLamp > 12) return lead + 'Stop and wait';
    if (r.step === 2 && !e.nearSite) return lead + 'East to Thanes’ Stair';
    return lead + (!e.partyReady && e.nearSite ? 'Regroup within 5 m' : place);
  }
  if (r.step === 2 && !e.nearSite) return 'East past Railhead. Climb the Thanes’ Stair to Gate Hall.';
  return (e.partyReady ? 'Lead both to ' : 'Wait for both • ') + place;
}

const leave = (armed: boolean) => `<button type="button" class="pp-btn${armed ? ' warn' : ''}" data-act="retire">${armed ? 'Confirm leaving this run' : 'Leave expedition'}</button>`;

export function expeditionBoard(g: Game, armed = false): string {
  const e = g.expeditions, r = e.run;
  if (g.player.level < 15) return '<p class="pp-intro">Three expeditions open here at level 15. Your journal tracks career pins now.</p>';
  const notes = CAREERS.map(id => {
    const p = POSTINGS[id], h = e.history[id];
    const actions = p.trails.map((trail, i) => {
      const mark = h.master & (1 << i) ? ' ★' : h.trails & (1 << i) ? ' ✓' : '';
      return `<button type="button" class="pp-btn${i ? '' : ' gold'}" data-act="depart" data-arg="${id}-${i}">${trail.name}${mark}</button>`;
    }).join('');
    return `<article class="pp-note elite s-available"><i class="pin">${GLYPH.pin}</i>
      <header><div class="lvl"><b>15</b></div><div><small>${p.career} · ${h.runs} ${h.runs === 1 ? 'trip' : 'trips'}</small><h3>${p.title}</h3></div></header>
      <p>${p.pitch}</p><div class="tg"><span>Mastery</span><b>${p.mastery}</b></div>
      <div class="tg"><span>${h.master ? 'Learned' : '★ Teaches'}</span><b>${p.reading}</b></div>
      <div class="tg"><span>${h.runs ? 'On the wall' : 'Trophy'}</span><b>${p.prize}</b></div>
      <div class="pp-rws"><span class="pp-rw">${ITEMS[p.supply].name}</span></div>
      <footer class="pp-trails">${!r ? actions : id === r.id ? `<p class="pp-state act">${e.trail!.name} · ${routeLine(g)}</p>${leave(armed)}` : '<span class="pp-state">Finish or leave your current trip</span>'}</footer></article>`;
  });
  return `<h4 class="pp-h">Expeditions<small>${PURSE} silver · ★ +${BONUS} · Replay anytime</small></h4><div class="pp-notes">${notes.join('')}</div>`;
}

export function careersHtml(g: Game, armed = false): string {
  const e = g.expeditions, r = e.run;
  let out = '<div class="pp-qd"><small class="pp-kicker">Hollow Lodge · Field record</small><h2>Careers</h2><div class="pp-orn"></div>';
  if (r) out += `<h4 class="pp-h">${e.posting!.title}<small>${e.trail!.name} · ${r.step + 1} / ${e.trail!.stops.length}</small></h4>
    <p class="pp-sum">${routeLine(g)}. ${r.clean ? 'Mastery • ' + e.posting!.mastery : 'Base reward on this run.'}</p><div class="pp-acts">${leave(armed)}</div>`;
  out += `<p class="pp-sum">Any ${TRAINING} checks earn a pin. Wear all three together. At level 15, take a trail at the hunting board. Finish without falling and meet its extra condition for a gold star. Each career’s first star teaches a skill for both trails.</p>`;
  for (const id of CAREERS) {
    const p = POSTINGS[id], h = e.history[id], credits = e.credits(id);
    out += `<h4 class="pp-h">${p.career}<small>${e.trained(id) ? 'Pin worn' : credits.filter(([,done]) => done).length + ' / ' + TRAINING}</small></h4><p class="pp-sum">${p.benefit}</p><ul class="pp-lore">`;
    for (const [text, done] of credits) out += done ? `<li class="got"><b>✓ ${text}</b></li>` : `<li>${GLYPH.lock}<span>${text}</span></li>`;
    out += '</ul>';
    if (h.runs) out += `<p class="pp-sum">${p.prize} · ${p.trails.map((t,i) => t.name + (h.master & (1 << i) ? ' ★' : h.trails & (1 << i) ? ' ✓' : ' —')).join(' · ')}<br>${p.result}${h.master ? '<br>★ ' + p.reading : ''}</p>`;
  }
  return out + '</div>';
}
