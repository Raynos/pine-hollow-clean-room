// Line icons, 32x32 viewBox, drawn with stroke only (see .ph-btn svg / .ph-slot svg).
const svg = (d: string, extra = ''): string => `<svg viewBox="0 0 32 32" aria-hidden="true">${d.split('|').map((p) => `<path d="${p}"/>`).join('')}${extra}</svg>`;

export const ICON: Record<string, string> = {
  fire: svg('M16 3v7|M16 22v7|M3 16h7|M22 16h7', '<circle cx="16" cy="16" r="2.2" fill="currentColor" stroke="none"/>'),
  aim: svg('M16 5v5|M16 22v5|M5 16h5|M22 16h5', '<circle cx="16" cy="16" r="9.5"/>'),
  mount: svg('M8 5h5l-2 10c-1 8 11 8 10 0L19 5h5l2 10c2 16-22 16-20 0z|M9 15v2|M23 15v2|M13 24l2 1|M19 25l2-1'),
  jump: svg('M7 18l9-9 9 9|M7 26l9-9 9 9'),
  crouch: svg('M7 8l9 9 9-9|M6 25h20'),
  reload: svg('M25 16a9 9 0 1 1-3-6.7|M23 4v6h-6'),
  swap: svg('M6 11h18l-4-4|M26 21H8l4 4'),
  draw: svg('M8 26l3-12 9-8 4 3-7 9-2 8z|M16 14l4 3'),
  holster: svg('M9 6h10v9l-5 11-5-4z|M9 11h10'),
  dodge: svg('M5 22c4-1 7-4 9-9|M14 13l-1 5|M14 13l5 1|M20 9l7 0|M18 15l9 0|M16 21l11 0'),
  tonic: svg('M13 4h6|M14 4v7l-5 11a4 4 0 0 0 4 6h6a4 4 0 0 0 4-6l-5-11V4|M11 20h10'),
  use: svg('M11 16V8a2 2 0 0 1 4 0v7|M15 14V6a2 2 0 0 1 4 0v9|M19 15V9a2 2 0 0 1 4 0v10c0 6-3 9-8 9-4 0-6-2-8-6l-2-4a2 2 0 0 1 3-2l2 2'),
  map: svg('M4 8l8-3 8 3 8-3v19l-8 3-8-3-8 3z|M12 5v19|M20 8v19'),
  bag: svg('M8 12h16l2 15H6z|M12 12V9a4 4 0 0 1 8 0v3'),
  quests: svg('M9 5h14v22l-7-4-7 4z|M13 11h6|M13 16h6'),
  gear: svg('M16 4l2 3 4-1 1 4 4 1-1 4 3 2-3 2 1 4-4 1-1 4-4-1-2 3-2-3-4 1-1-4-4-1 1-4-3-2 3-2-1-4 4-1 1-4 4 1z', '<circle cx="16" cy="16" r="4"/>'),
  close: svg('M8 8l16 16|M24 8L8 24'),
  run: svg('M12 28l4-8-4-5 3-7 6 3 3 5|M8 14l4-5 5-1|M16 20l5 2 1 6', '<circle cx="20" cy="5" r="2.2"/>'),
  // weapons
  bow: svg('M9 3c9 5 9 21 0 26|M9 3v26|M9 16h18l-4-3|M27 16l-4 3'),
  starstring: svg('M9 3c10 4 10 22 0 26|M9 3v26|M9 16h14|M26 11l1.4 3.6 3.6 1.4-3.6 1.4-1.4 3.6-1.4-3.6-3.6-1.4 3.6-1.4z'),
  revolver: svg('M4 11h19v5H13l-2 3H8l-3 9H2l2-10z|M23 12h6|M12 11v5|M17 11v5'),
  pistol: svg('M5 10h23v6H14l-1 3H9l-2 9H3l2-12z|M12 16v3|M24 10v-2'),
  rifle: svg('M2 20l8-5h20v2.4H17l-3 2.2-2 4H9l1-3.6-7 2.4z|M30 15v-2|M18 15v-2.2h3|M14 17.4c0 3 2.4 3.2 4 1.8'),
  lever: svg('M2 19l9-5h19v3H16l-3 2-2 4H8l1-4-6 3z|M13 17c0 4 3 4 5 2|M30 14v-2'),
  crossbow: svg('M4 9c8-5 16-5 24 0|M4 9l12 5 12-5|M16 6v22|M13 22h6|M12 28h8'),
  ar15: svg('M2 14h7l1-2h13v2h7v2h-7l-1 2h-5l1 8h-4l-1-8h-4l-2 5H4l1-5H2z|M13 12v-3h7v3'),
  thunderbore: svg('M3 13h8l2-3h15v10H13l-2-3H8l-1 8H3l1-8z|M28 12h2v6h-2|M17 10v10|M22 10v10'),
};
export const icon = (id: string): string => ICON[id] ?? ICON.use;
