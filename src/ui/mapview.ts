// Painted map of the forest floor (1 px per metre), shared by the minimap and the full map.
import { groundHeight, pathDistance, riverDistance, waterLevel, clearingAt, MANA, GIANTS, WORLD_HALF, trees, Species } from '../world/layout';
import type { Vec3 } from '../game/types';
import type { Enemy } from '../game/ai/types';

const SIZE = WORLD_HALF * 2;
let base: HTMLCanvasElement | null = null;

/** Lazily painted: muted hill-shaded greens, tan tracks, slate water, the Heartpine and the giants. */
export function baseMap(): HTMLCanvasElement {
  if (base) return base;
  const c = base = document.createElement('canvas'); c.width = c.height = SIZE;
  const ctx = c.getContext('2d')!; const img = ctx.createImageData(SIZE, SIZE); const d = img.data;
  for (let j = 0; j < SIZE; j++) for (let i = 0; i < SIZE; i++) {
    const x = i - WORLD_HALF + 0.5, z = j - WORLD_HALF + 0.5;
    const h = groundHeight(x, z);
    // light from the north-west
    const sh = Math.max(-1, Math.min(1, (groundHeight(x - 1.5, z - 1.5) - groundHeight(x + 1.5, z + 1.5)) * 0.22));
    const hi = Math.max(0, Math.min(1, h / 70));
    let r = 74 + hi * 80, g = 94 + hi * 58, b = 62 + hi * 60;
    const cl = clearingAt(x, z); r += cl * 22; g += cl * 24; b += cl * 6;
    const lit = 1 + sh * 0.5; r *= lit; g *= lit; b *= lit;
    const pd = pathDistance(x, z);
    if (pd < 2.4) { const k = Math.min(1, (2.4 - pd) / 1.2); r += (188 - r) * k; g += (164 - g) * k; b += (112 - b) * k; }
    const wl = waterLevel(x, z); const rd = riverDistance(x, z);
    if (wl > h + 0.05 || rd < 2.2) { const k = wl > h + 0.05 ? 1 : Math.min(1, (2.2 - rd) / 1); r += (70 - r) * k; g += (116 - g) * k; b += (132 - b) * k; }
    const o = (j * SIZE + i) * 4; d[o] = r; d[o + 1] = g; d[o + 2] = b; d[o + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  // canopy speckle
  ctx.fillStyle = 'rgba(22,40,24,0.2)';
  for (const t of trees()) { if (t.sp === Species.Giant || t.s < 0.8) continue; ctx.beginPath(); ctx.arc(t.x + WORLD_HALF, t.z + WORLD_HALF, 1.5 + t.s * 0.9, 0, 6.283); ctx.fill(); }
  for (const gt of GIANTS) { ctx.fillStyle = 'rgba(24,44,28,0.4)'; ctx.beginPath(); ctx.arc(gt.x + WORLD_HALF, gt.z + WORLD_HALF, gt.r * 2.6 + 3, 0, 6.283); ctx.fill(); ctx.fillStyle = '#5a4630'; ctx.beginPath(); ctx.arc(gt.x + WORLD_HALF, gt.z + WORLD_HALF, gt.r + 0.6, 0, 6.283); ctx.fill(); }
  // the Heartpine
  const mx = MANA.x + WORLD_HALF, mz = MANA.z + WORLD_HALF;
  const gr = ctx.createRadialGradient(mx, mz, MANA.trunkR * 0.4, mx, mz, MANA.rootR);
  gr.addColorStop(0, 'rgba(60,44,28,1)'); gr.addColorStop(0.42, 'rgba(60,44,28,1)'); gr.addColorStop(0.46, 'rgba(227,194,122,0.85)'); gr.addColorStop(0.5, 'rgba(40,56,36,0.7)'); gr.addColorStop(1, 'rgba(40,56,36,0)');
  ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(mx, mz, MANA.rootR, 0, 6.283); ctx.fill();
  return c;
}

/** North-up minimap centred on the player. `scale` = canvas px per metre at dpr 1. */
export function drawMinimap(cv: HTMLCanvasElement, pos: Vec3, yaw: number, scale: number, enemies: readonly Enemy[], markers: readonly { pos: Vec3; kind: string; mark?: string }[], quest: Vec3 | null): void {
  const ctx = cv.getContext('2d'); if (!ctx) return;
  const S = cv.width, R = S / 2; const k = (S / (cv.clientWidth || 104)) * scale * 2;
  ctx.save(); ctx.clearRect(0, 0, S, S);
  ctx.beginPath(); ctx.arc(R, R, R, 0, 6.283); ctx.clip();
  ctx.fillStyle = '#1c261c'; ctx.fillRect(0, 0, S, S);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(baseMap(), R - (pos.x + WORLD_HALF) * k, R - (pos.z + WORLD_HALF) * k, SIZE * k, SIZE * k);
  // vignette
  const vg = ctx.createRadialGradient(R, R, R * 0.55, R, R, R); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.35)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, S, S);
  const u = S / 104;
  // enemies
  for (const e of enemies) {
    if (e.state === 'dying') continue;
    const x = R + (e.pos.x - pos.x) * k, y = R + (e.pos.z - pos.z) * k; if ((x - R) ** 2 + (y - R) ** 2 > R * R) continue;
    ctx.fillStyle = e.aggro ? '#ff5a44' : e.elite || e.boss ? '#ffb648' : 'rgba(226,120,100,0.55)';
    ctx.beginPath(); ctx.arc(x, y, (e.elite || e.boss ? 3.2 : 2.1) * u, 0, 6.283); ctx.fill();
  }
  for (const m of markers) {
    const x = R + (m.pos.x - pos.x) * k, y = R + (m.pos.z - pos.z) * k; if ((x - R) ** 2 + (y - R) ** 2 > (R - 4 * u) ** 2) continue;
    if (m.mark) { ctx.fillStyle = '#ffb648'; ctx.font = `700 ${11 * u}px Georgia, serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(m.mark, x, y); }
    else { ctx.fillStyle = m.kind === 'npc' ? '#bfe59a' : '#e3c27a'; ctx.beginPath(); ctx.arc(x, y, 2 * u, 0, 6.283); ctx.fill(); }
  }
  // quest marker, clamped to the rim
  if (quest) {
    let dx = (quest.x - pos.x) * k, dy = (quest.z - pos.z) * k; const dl = Math.hypot(dx, dy), max = R - 7 * u;
    if (dl > max) { dx *= max / dl; dy *= max / dl; }
    ctx.save(); ctx.translate(R + dx, R + dy); ctx.rotate(Math.PI / 4); ctx.fillStyle = '#e3c27a'; ctx.strokeStyle = '#1a1a14'; ctx.lineWidth = 1.2 * u; ctx.fillRect(-3.4 * u, -3.4 * u, 6.8 * u, 6.8 * u); ctx.strokeRect(-3.4 * u, -3.4 * u, 6.8 * u, 6.8 * u); ctx.restore();
  }
  // player: view cone + arrow. forward = (-sin yaw, -cos yaw) in (x, z)
  ctx.translate(R, R); ctx.rotate(-yaw);
  const cone = ctx.createRadialGradient(0, 0, 0, 0, 0, 30 * u); cone.addColorStop(0, 'rgba(255,255,255,0.3)'); cone.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = cone; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 30 * u, -Math.PI / 2 - 0.55, -Math.PI / 2 + 0.55); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.strokeStyle = '#111'; ctx.lineWidth = 1.2 * u;
  ctx.beginPath(); ctx.moveTo(0, -6 * u); ctx.lineTo(4.2 * u, 4.6 * u); ctx.lineTo(0, 2.4 * u); ctx.lineTo(-4.2 * u, 4.6 * u); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
}
