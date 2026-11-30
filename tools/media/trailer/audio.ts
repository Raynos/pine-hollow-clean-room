/**
 * The trailer soundtrack, rendered offline from the game's own audio engine
 * (src/audio/audio.ts): its generative score (src/audio/music.ts), its
 * procedural effects, its forest ambience and its mix (buses, reverb, echo,
 * compressor, limiter), on an OfflineAudioContext. Nothing recorded, nothing
 * from outside the game.
 *
 * Served by a Vite dev server as /tools/media/trailer/audio.html;
 * trailer/render.mjs calls `renderEdit('30', postUrl)` and the page posts a
 * 48 kHz 16-bit stereo WAV to serve.mjs. The edit (tempo, score states and
 * effect cues by beat) is trailer/cuts.json.
 *
 * The engine builds its own AudioContext on unlock(); here the constructor
 * hands it the offline context instead. Its per-frame update() only runs on a
 * running live context, so the renderer suspends the offline clock every
 * 0.1 s and calls the score and ambience schedulers itself, the way the
 * game's frame does. The score schedules 0.25 s ahead, so every note lands.
 */
import { audio } from '../../../src/audio/audio.ts';
import { SFX_IDS, type MusicState, type SfxId } from '../../../src/audio/types.ts';

const SR = 48000;
const TICK = 0.1;

interface Cue { at: number; sfx: string; gain?: number; pm?: number }
interface Edit { beats: number; music: { at: number; state: string }[]; cues: Cue[]; ambience?: { at: number; env?: string; rain?: number; water?: number; height?: number }[] }

/** the engine's private schedulers, called by hand while the offline clock is suspended */
interface Inner { ac?: BaseAudioContext | null; musicEng?: { update(now: number): void }; ambience?: { update(now: number, ahead: number): void }; loopList?: { hooks: { tick?: (now: number, ahead: number) => void } }[] }

async function renderEdit(id: string, post: string): Promise<string> {
  const cuts = await (await fetch('./cuts.json')).json();
  const e: Edit = cuts.edits[id], beat = 60 / cuts.bpm, len = e.beats * beat;
  const ctx = new OfflineAudioContext(2, Math.ceil(SR * len), SR);
  const W = window as unknown as { AudioContext: unknown };
  const Real = W.AudioContext;
  W.AudioContext = function () { return ctx; };
  // one page renders every edit: start each from a fresh engine state on its own context
  Object.assign(audio as unknown as Record<string, unknown>, { ac: null, voices: [], last: {}, loops: new Map(), loopList: [], convs: [], activeConv: 0, musicState: 'none', env: 'forest' });
  audio.unlock();
  W.AudioContext = Real;
  audio.setVolumes({ master: 1, sfx: 1, music: 0.8, ambience: 0.7 });
  audio.setListener({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: -1 }, { x: 0, y: 1, z: 0 });
  audio.setEnvironment('forest');
  audio.setAmbienceParams({ rain: 0, water: 0, height: 0, danger: 0 });
  const inner = audio as unknown as Inner;
  const missing = e.cues.filter((c) => !(SFX_IDS as readonly string[]).includes(c.sfx)).map((c) => c.sfx);
  const music = [...e.music].sort((a, b) => a.at - b.at).map((m) => ({ t: m.at * beat, state: m.state as MusicState }));
  const cues = e.cues.map((c) => ({ ...c, t: c.at * beat }));
  const amb = (e.ambience || []).map((a) => ({ ...a, t: a.at * beat }));
  const step = (t: number): void => {
    while (music.length && music[0].t <= t + 1e-6) audio.music(music.shift()!.state);
    while (amb.length && amb[0].t <= t + 1e-6) {
      const a = amb.shift()!;
      if (a.env) audio.setEnvironment(a.env as Parameters<typeof audio.setEnvironment>[0]);
      audio.setAmbienceParams({ rain: a.rain ?? 0, water: a.water ?? 0, height: a.height ?? 0 });
    }
    for (const c of cues) {
      if (c.t >= t && c.t < t + TICK) audio.play(c.sfx as SfxId, { volume: c.gain ?? 1, delay: c.t - t, pitch: c.pm });
    }
    try {
      for (const l of inner.loopList ?? []) l.hooks.tick?.(t, 0.2);
      inner.ambience?.update(t, 0.3);
      inner.musicEng?.update(t);
    } catch { /* as the game's own frame: never throw */ }
  };
  step(0);
  for (let t = TICK; t < len; t += TICK) {
    const at = (Math.round((t * SR) / 128) * 128) / SR;
    void ctx.suspend(at).then(() => { step(at); void ctx.resume(); });
  }
  const buf = await ctx.startRendering();
  // 16-bit PCM WAV
  const n = buf.length, L = buf.getChannelData(0), R = buf.getChannelData(1);
  const out = new DataView(new ArrayBuffer(44 + n * 4));
  const str = (o: number, s: string): void => { for (let i = 0; i < s.length; i++) out.setUint8(o + i, s.charCodeAt(i)); };
  str(0, 'RIFF'); out.setUint32(4, 36 + n * 4, true); str(8, 'WAVE'); str(12, 'fmt ');
  out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 2, true); out.setUint32(24, SR, true);
  out.setUint32(28, SR * 4, true); out.setUint16(32, 4, true); out.setUint16(34, 16, true); str(36, 'data'); out.setUint32(40, n * 4, true);
  let peak = 0;
  for (let i = 0; i < n; i++) {
    const l = Math.max(-1, Math.min(1, L[i])), r = Math.max(-1, Math.min(1, R[i]));
    peak = Math.max(peak, Math.abs(l), Math.abs(r));
    out.setInt16(44 + i * 4, l * 32767, true); out.setInt16(46 + i * 4, r * 32767, true);
  }
  await fetch(post, { method: 'POST', body: new Blob([out.buffer]) });
  return JSON.stringify({ seconds: len, peakDb: Math.round(200 * Math.log10(peak + 1e-9)) / 10, missing });
}

(window as unknown as { renderEdit: typeof renderEdit }).renderEdit = renderEdit;
