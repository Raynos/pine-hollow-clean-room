#!/usr/bin/env node
// Set the mix from a measurement: each sound gets a trim (dB) that moves its loudness (LUFS-M,
// heard unpositioned at the master) to the target below. Run it after audio-measure, then measure
// again; loud sounds that reach the master limiter take two rounds to settle.
//
//   node scripts/audio-mix.mjs [label]      (default label: after)
//
// Writes src/audio/mix-trims.ts. The targets are the mix: change them here, not the trims.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('..', import.meta.url));
const label = process.argv[2] ?? 'after';
const raw = readFileSync(path.join(root, 'docs/media/v2/audio', label, 'measure.json'), 'utf8');
const rows = JSON.parse(raw);
// a measurement is used once: the trims it gives are relative to the trims it was rendered with
const stamp = createHash('sha1').update(raw).digest('hex').slice(0, 12);
const trimsFile = path.join(root, 'src/audio/mix-trims.ts');

// ───────────────────────── the targets (LUFS-M, loudest 400 ms) ─────────────────────────
// First match wins. The player's own guns are the loudest things; music and beds sit far under.
const TARGETS = [
  // the player's guns
  [/^rifle_fire$/, -12],
  [/^(lever|revolver|shotgun|dwarven)_fire$/, -13],
  [/^(pistol|ar|elven)_fire$/, -15],
  [/^crossbow_fire$/, -17],
  [/^bow_release$/, -18],
  [/^elven_charge$/, -19],
  [/^dwarven_vent$/, -17],
  [/^bow_draw$/, -24],
  [/^dry_fire$/, -34],
  [/^(rifle_bolt|rifle_reload_\w+|lever_cycle|revolver_cock|shotgun_pump|crossbow_crank|reload_\w+|holster|unholster|weapon_swap)$/, -25],
  // what the shot hits, and what it tells you
  [/^(bullet_hit_\w+|arrow_hit_\w+|impact_crit)$/, -29],
  [/^ricochet$/, -27],
  [/^bullet_whiz$/, -28],
  [/^arrow_fly$/, -22],
  [/^hit_confirm$/, -30],               // a 45 ms tick: LUFS-M (400 ms) reads it low
  [/^hit_crit$/, -25],
  [/^hit_kill$/, -23],
  [/^hit_armor$/, -27],
  [/^hurt_heavy$/, -20],
  [/^heartbeat$/, -24],
  // the player's body
  [/^footstep_\w+$/, -40],
  [/^jump$/, -34],
  [/^land_soft$/, -38],
  [/^land_hard$/, -30],
  [/^dodge$/, -24],
  [/^hurt$/, -24],
  [/^heal$/, -22],
  [/^swim_stroke$/, -30],
  [/^splash$/, -24],
  [/^sprint_(start|stop)$/, -31],
  [/^death$/, -15],
  [/^respawn$/, -16],
  // the wind-up cues: the most important sounds a creature makes
  [/^windup_\w+$/, -13],
  // creature voices, at their full-level distance
  [/^king_(alert|death)$/, -13],
  [/^\w+_idle$/, -26],
  [/^\w+_alert$/, -16],
  [/^\w+_attack$/, -18],
  [/^\w+_hurt$/, -20],
  [/^\w+_death$/, -16],
  [/^claw_swipe$/, -24],
  [/^charge_rush$/, -18],
  [/^slam_impact$/, -16],
  [/^wolf_pack_howl$/, -16],
  [/^boss_(roar|slam|phase)$/, -13],
  [/^enemy_alert$/, -26],
  [/^enemy_death_dissolve$/, -24],
  [/^(wolf_growl|wolf_howl|wolf_bite|boar_grunt|boar_charge|bear_roar|spider_skitter|spider_hiss|bat_screech|construct_clank|construct_charge|wisp_hum|wisp_burst|owl_screech|treant_groan|human_shout)$/, -17],
  // riding: a hoof under you is close; the gallop carries the weight
  [/^hoof_walk_\w+$/, -31],
  [/^hoof_trot_\w+$/, -28],
  [/^hoof_gallop_\w+$/, -24],
  [/^horse_whinny$/, -18],
  [/^horse_snort$/, -24],
  [/^horse_breath$/, -30],
  [/^mount_whistle$/, -22],
  [/^tack_creak$/, -29],
  // doors: a creak you notice, a latch you barely do, a bang when flung
  [/^door_creak$/, -27],
  [/^door_latch$/, -27],
  [/^door_slam_soft$/, -20],
  // the world
  [/^(rope_creak|zipline_attach|canoe_paddle)$/, -28],
  [/^(door_wood|chest_open|lever_pull)$/, -22],
  [/^(gate_rumble|door_stone|bell_dwarven|horn_elven|lift_start|lift_stop)$/, -16],
  [/^(waterfall_whoomph|anvil|cart_brake)$/, -18],
  // the interface: quiet, and the same from one click to the next
  [/^(ui_tap|xp_tick)$/, -35],          // ticks under 50 ms
  [/^(ui_open|ui_close|ui_error|coin|loot_common)$/, -32],
  [/^(quest_step|collectible|loot_rare)$/, -26],
  [/^(quest_accept|discover)$/, -24],
  [/^(quest_complete|level_up|loot_legendary)$/, -18],
  // music, by style (the calm themes and the states that are styles)
  [/^music:(lodge|stillwater|ashridge|east|hush|heartpine|elven|dwarven)$/, -27],
  [/^music:tension$/, -26],
  [/^music:(combat|victory)$/, -22],
  [/^music:boss$/, -21],
  // the ambience beds: the forest bed sets the level of them all
  [/^amb:forest$/, -27],
];

const target = (name) => { for (const [re, t] of TARGETS) if (re.test(name)) return t; return null; };

const old = {};
if (existsSync(trimsFile)) {
  if (readFileSync(trimsFile, 'utf8').includes(`measurement ${stamp}`)) {
    console.log('these trims already come from this measurement: measure again first');
    process.exit(0);
  }
  for (const m of readFileSync(trimsFile, 'utf8').matchAll(/^ {2}'([^']+)': (-?[\d.]+),$/gm)) old[m[1]] = Number(m[2]);
}

const trims = { ...old };
const report = [];
for (const r of rows) {
  const t = target(r.name);
  if (t === null || !(r.lufsM > -120)) continue;
  const was = old[r.name] ?? 0;
  if (Math.abs(t - r.lufsM) <= 1) continue; // close enough: leave the trim as it was measured
  const next = Math.max(-30, Math.min(30, Math.round((was + (t - r.lufsM)) * 2) / 2));
  trims[r.name] = next;
  if (Math.abs(t - r.lufsM) > 1) report.push(`${r.name.padEnd(24)} ${r.lufsM.toFixed(1).padStart(6)} -> ${t}  trim ${was} -> ${next}`);
}

const keys = Object.keys(trims).sort();
const body = keys.filter((k) => trims[k] !== 0).map((k) => `  '${k}': ${trims[k]},`).join('\n');
writeFileSync(trimsFile, `// Generated by scripts/audio-mix.mjs from a measurement: do not edit by hand.
// The trim (dB) for each sound and music style that brings it to its target loudness.
// Change the targets in the script and run it again. From measurement ${stamp}.
export const TRIMS: Readonly<Record<string, number>> = {
${body}
};
`);
console.log(report.length ? report.join('\n') : 'every sound within 1 dB of its target');
console.log(`${keys.length} trims -> src/audio/mix-trims.ts`);
