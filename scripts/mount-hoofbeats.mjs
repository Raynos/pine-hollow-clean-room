// node scripts/mount-hoofbeats.mjs [fps] — 100 strides per gait on flat ground.
import { load, unload } from '../tests/load.mjs';

const fps = Number(process.argv[2] ?? 60);
if (!Number.isFinite(fps) || fps <= 0) throw new Error('Expected a positive frame rate');
const dt = 1 / fps;
const strides = 100;

try {
  const { Mount } = await load('/src/game/mount.ts');
  const { MOUNTS } = await load('/src/game/data/mounts.ts');
  const { RidingAudio, setHoofWater } = await load('/src/audio/riding.ts');
  const { audio } = await load('/src/audio/audio.ts');
  const horse = MOUNTS.find(m => m.id === 'horse');
  const rows = [];

  for (const [i, gait] of ['walk', 'trot', 'gallop'].entries()) {
    // Warm up for one stride on stone so its queued beats can be excluded by id.
    const floor = { point: { y: 0 }, normal: { x: 0, y: 1, z: 0 }, tag: 'stone' };
    const mount = new Mount({ physics: { raycast: () => floor } }, { body: { grounded: false } }, horse);
    const riding = new RidingAudio();
    mount.state = 'ridden';
    mount.speed = horse.speeds[gait];
    const strideTime = horse.strides[i] / mount.speed;
    const first = Math.round(strideTime * fps);
    const end = Math.round((strides + 1) * strideTime * fps);
    const strikes = { fl: 0, fr: 0, rl: 0, rr: 0 };
    let frame = 0, beats = 0, lastBeat = -Infinity, minGap = Infinity;

    // hoofFall samples water at the striking hoof before any merging.
    setHoofWater((x, y, z) => {
      if (floor.tag === 'ground') {
        const foot = mount.hooves.feet.find(f =>
          (f.anchor.x === x && f.anchor.z === z) || (f.point.x === x && f.point.z === z));
        strikes[foot.top.name.slice(0, 2)]++;
      }
      return false;
    });
    audio.play = id => {
      if (id !== `hoof_${gait}_ground`) return;
      beats++;
      minGap = Math.min(minGap, (frame - lastBeat) * dt);
      lastBeat = frame;
    };
    for (; frame < end; frame++) {
      if (frame === first) floor.tag = 'ground';
      mount.position.z -= mount.speed * dt;
      mount.draw(dt);
      riding.update(dt, mount);
    }
    // Drain at the same frame rate so the last beat keeps its playback time.
    for (let n = 0; n < Math.ceil(0.05 * fps); n++, frame++) riding.update(dt, mount);
    rows.push({ gait, ...strikes, beats, 'strides/s': (1 / strideTime).toFixed(2),
      'beats/s': (beats / ((end - first) * dt)).toFixed(2), 'min beat gap (ms)': (minGap * 1000).toFixed(1) });
  }
  console.log(`${strides} strides at ${fps} fps, strike counts before merging and beats at audio.play`);
  console.table(rows);
} finally {
  await unload();
}
