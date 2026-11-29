// Tumbleforge world: what can be built, and the four staged demo scenes.
// All randomness comes from a seeded generator, so a demo shot is identical
// on every run.
'use strict';

function tfRng(seed) {
  let s = seed >>> 0;
  return function () {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const TF_COLORS = ['#e8b34b', '#e4572e', '#3d8bfd', '#2fbf71', '#9b5de5', '#f15bb5', '#00b8a9'];

function tfSpawnBall(world, x, y, r, rng) {
  return tfAddBody(world, tfBody({
    kind: 'circle', x: x, y: y, r: r || 16,
    mass: (r || 16) * (r || 16) * 0.004,
    color: TF_COLORS[Math.floor(rng() * TF_COLORS.length)],
    rest: 0.45, label: 'ball',
  }));
}

function tfSpawnCrate(world, x, y, size, angle, rng) {
  return tfAddBody(world, tfBody({
    kind: 'box', x: x, y: y, w: size || 44, h: size || 44,
    angle: angle || 0, mass: 1.6,
    color: rng ? TF_COLORS[Math.floor(rng() * TF_COLORS.length)] : '#c98f2e',
    rest: 0.2, label: 'crate',
  }));
}

function tfSpawnPlank(world, x, y, len, angle) {
  return tfAddBody(world, tfBody({
    kind: 'box', x: x, y: y, w: len || 120, h: 14,
    angle: angle || 0, mass: 1.2,
    color: '#b07a3f', rest: 0.15, label: 'plank',
  }));
}

function tfSpawnWheel(world, x, y, r) {
  return tfAddBody(world, tfBody({
    kind: 'circle', x: x, y: y, r: r || 22,
    mass: 1.4, color: '#2b2f36', rest: 0.3, fric: 0.9, label: 'wheel',
  }));
}

function tfSpawnBomb(world, x, y) {
  return tfAddBody(world, tfBody({
    kind: 'circle', x: x, y: y, r: 15,
    mass: 1.0, color: '#22242a', rest: 0.3, label: 'bomb',
  }));
}

function tfBuildVehicle(world, x, y) {
  // A little rover: chassis plank + two wheels on axle joints.
  const chassis = tfSpawnPlank(world, x, y, 110, 0);
  chassis.color = '#e4572e'; chassis.label = 'rover';
  const w1 = tfSpawnWheel(world, x - 38, y + 22, 22);
  const w2 = tfSpawnWheel(world, x + 38, y + 22, 22);
  tfAddJoint(world, { a: chassis, ax: -38, ay: 8, b: w1, bx: 0, by: 0, len: 0 });
  tfAddJoint(world, { a: chassis, ax: 38, ay: 8, b: w2, bx: 0, by: 0, len: 0 });
  return { chassis: chassis, w1: w1, w2: w2 };
}

function tfBuildTower(world, x, baseY, rng) {
  // A wobbly crate tower with a plank roof and balls on top.
  const bodies = [];
  let y = baseY;
  for (let row = 0; row < 5; row++) {
    const n = row < 2 ? 3 : 2;
    for (let i = 0; i < n; i++) {
      const bx = x + (i - (n - 1) / 2) * 48 + (rng() - 0.5) * 4;
      bodies.push(tfSpawnCrate(world, bx, y - 22, 44, (rng() - 0.5) * 0.06, rng));
    }
    y -= 46;
  }
  bodies.push(tfSpawnPlank(world, x, y - 8, 190, 0));
  bodies.push(tfSpawnBall(world, x - 40, y - 40, 15, rng));
  bodies.push(tfSpawnBall(world, x + 30, y - 40, 18, rng));
  return bodies;
}

function tfBuildBridge(world, x0, x1, y, rng) {
  // A rope bridge of planks chained by joints, with a crate on top.
  const planks = [];
  const n = 7;
  for (let i = 0; i < n; i++) {
    const px = x0 + (i + 0.5) * ((x1 - x0) / n);
    planks.push(tfSpawnPlank(world, px, y, (x1 - x0) / n + 6, 0));
  }
  for (let i = 0; i < n - 1; i++) {
    tfAddJoint(world, { a: planks[i], ax: 34, ay: 0, b: planks[i + 1], bx: -34, by: 0, len: 4 });
  }
  // pin the ends to the sky
  tfAddJoint(world, { a: planks[0], ax: -34, ay: 0, b: null, bx: x0, by: y - 6, len: 0 });
  tfAddJoint(world, { a: planks[n - 1], ax: 34, ay: 0, b: null, bx: x1, by: y - 6, len: 0 });
  tfSpawnCrate(world, (x0 + x1) / 2, y - 60, 46, 0, rng);
  tfSpawnBall(world, (x0 + x1) / 2 - 90, y - 90, 16, rng);
  return planks;
}

function tfGround(world) {
  // Static floor + two side posts the bridge can hang from.
  tfAddBody(world, tfBody({ kind: 'box', x: world.width / 2, y: world.height - 20, w: world.width + 40, h: 52, fixed: true, color: '#5d4a2f', label: 'ground' }));
  tfAddBody(world, tfBody({ kind: 'box', x: 130, y: 300, w: 26, h: 320, fixed: true, color: '#6b5a3e', label: 'post' }));
  tfAddBody(world, tfBody({ kind: 'box', x: world.width - 130, y: 300, w: 26, h: 320, fixed: true, color: '#6b5a3e', label: 'post' }));
  // A launch ramp for the rover.
  const ramp = tfAddBody(world, tfBody({ kind: 'box', x: 250, y: 640, w: 260, h: 18, angle: -0.42, fixed: true, color: '#7a6a45', label: 'ramp' }));
  return ramp;
}

// Staged scenes for the screenshots. Each builds a fresh world, then the
// caller pre-simulates it for a fixed time so the shot is mid-action.
function tfDemoScene(shot) {
  const W = 1280, H = 800;
  const world = tfCreateWorld(W, H);
  const rng = tfRng(1000 + shot * 77);
  tfGround(world);
  if (shot === 1) {
    // Tower mid-collapse: a bomb ball smashes into a tall crate tower.
    tfBuildTower(world, 640, 700, rng);
    tfBuildTower(world, 950, 700, rng);
    const bomb = tfSpawnBall(world, 300, 300, 20, rng);
    bomb.vx = 620; bomb.vy = 120; bomb.color = '#e4572e';
    for (let i = 0; i < 8; i++) tfSpawnBall(world, 120 + rng() * 200, 120 + rng() * 160, 12 + rng() * 10, rng);
    return { world: world, seconds: 1.15, title: 'Tower collapse' };
  }
  if (shot === 2) {
    // Rover mid-flight off the ramp, balls bouncing behind it.
    const v = tfBuildVehicle(world, 300, 540);
    v.chassis.vx = 560; v.chassis.vy = -420; v.w1.vx = 560; v.w2.vx = 560;
    v.chassis.av = 1.1; v.w1.av = 7; v.w2.av = 7;
    for (let i = 0; i < 6; i++) tfSpawnBall(world, 700 + rng() * 420, 200 + rng() * 220, 13 + rng() * 12, rng);
    tfSpawnPlank(world, 900, 300, 130, 0.5);
    const flyer = tfSpawnBall(world, 820, 260, 18, rng);
    flyer.vx = -220; flyer.vy = -160;
    tfSpawnCrate(world, 1000, 420, 44, 0.4, rng);
    return { world: world, seconds: 0.55, title: 'Rover flight' };
  }
  if (shot === 3) {
    // Rope bridge sagging under crates, balls rolling across.
    tfBuildBridge(world, 143, world.width - 143, 330, rng);
    tfSpawnBall(world, 300, 180, 17, rng).vx = 160;
    tfSpawnBall(world, 950, 160, 15, rng).vx = -140;
    for (let i = 0; i < 5; i++) tfSpawnCrate(world, 480 + i * 52, 120 + (i % 2) * 50, 40, 0, rng);
    return { world: world, seconds: 1.6, title: 'Bridge under load' };
  }
  // Shot 4: explosion in a ball pit, planks flying.
  for (let i = 0; i < 26; i++) tfSpawnBall(world, 420 + rng() * 440, 620 - Math.floor(i / 9) * 44, 13 + rng() * 9, rng);
  tfSpawnPlank(world, 640, 520, 200, 0.1);
  tfSpawnPlank(world, 560, 430, 160, -0.2);
  tfBuildTower(world, 1080, 700, rng);
  tfExplode(world, 640, 560, 320, 260);
  return { world: world, seconds: 0.45, title: 'Boom yard' };
}
