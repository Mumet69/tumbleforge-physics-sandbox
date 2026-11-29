// Tumbleforge physics engine: circles, boxes, distance joints, gravity, wind.
// Deterministic: same inputs in the same order always give the same state.
// No randomness here; callers pass a seeded rng when they spawn anything random.
'use strict';

function tfVec(x, y) { return { x: x, y: y }; }

function tfClamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }

// A body is a circle or an oriented box. Static bodies have invMass 0.
function tfBody(opts) {
  const b = {
    id: opts.id || 0,
    kind: opts.kind || 'circle', // 'circle' | 'box'
    x: opts.x || 0, y: opts.y || 0,
    vx: opts.vx || 0, vy: opts.vy || 0,
    angle: opts.angle || 0, av: opts.av || 0,
    r: opts.r || 0, w: opts.w || 0, h: opts.h || 0,
    rest: (opts.rest === undefined) ? 0.25 : opts.rest,
    fric: (opts.fric === undefined) ? 0.55 : opts.fric,
    color: opts.color || '#e8b34b',
    label: opts.label || '',
    fixed: !!opts.fixed,
    dead: false,
    // scratch, rebuilt every step
    verts: null,
  };
  if (b.fixed) { b.invMass = 0; b.invI = 0; }
  else {
    const m = opts.mass || 1;
    b.invMass = 1 / m;
    if (b.kind === 'circle') b.invI = 1 / (0.5 * m * b.r * b.r);
    else b.invI = 1 / (m * (b.w * b.w + b.h * b.h) / 12);
  }
  return b;
}

// World corners of a box body, rebuilt on demand.
function tfBoxVerts(b) {
  const c = Math.cos(b.angle), s = Math.sin(b.angle);
  const hw = b.w / 2, hh = b.h / 2;
  const pts = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]];
  const out = [];
  for (let i = 0; i < 4; i++) {
    out.push({ x: b.x + pts[i][0] * c - pts[i][1] * s, y: b.y + pts[i][0] * s + pts[i][1] * c });
  }
  return out;
}

function tfCreateWorld(width, height) {
  return {
    width: width, height: height,
    gravity: 900, wind: 0,
    bodies: [], joints: [], particles: [],
    time: 0, steps: 0, nextId: 1,
    mouse: null, // {x, y, body, px, py} drag spring
    impacts: 0, // count of hard hits, for sound + score
  };
}

function tfAddBody(world, body) {
  body.id = world.nextId++;
  world.bodies.push(body);
  return body;
}

function tfAddJoint(world, joint) {
  // {a, b, ax, ay, bx, by, len} local anchor offsets; b may be null = world point (bx,by absolute)
  world.joints.push(joint);
  return joint;
}

function tfWorldPoint(body, lx, ly) {
  const c = Math.cos(body.angle), s = Math.sin(body.angle);
  return { x: body.x + lx * c - ly * s, y: body.y + lx * s + ly * c };
}

function tfPointVel(body, px, py) {
  const rx = px - body.x, ry = py - body.y;
  return { x: body.vx - body.av * ry, y: body.vy + body.av * rx };
}

// ---- collision helpers (SAT) ----
function tfProjectVerts(verts, ax, ay) {
  let mn = Infinity, mx = -Infinity;
  for (let i = 0; i < verts.length; i++) {
    const d = verts[i].x * ax + verts[i].y * ay;
    if (d < mn) mn = d; if (d > mx) mx = d;
  }
  return { mn: mn, mx: mx };
}

function tfClosestOnSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((px - ax) * dx + (py - ay) * dy) / len2;
  t = tfClamp(t, 0, 1);
  return { x: ax + dx * t, y: ay + dy * t };
}

// Returns {nx, ny, depth, px, py} or null. Normal points from a to b.
function tfCollide(a, b) {
  if (a.kind === 'circle' && b.kind === 'circle') return tfCircleCircle(a, b);
  if (a.kind === 'box' && b.kind === 'box') return tfBoxBox(a, b);
  if (a.kind === 'circle') { const r = tfCircleBox(a, b); return r ? { nx: -r.nx, ny: -r.ny, depth: r.depth, px: r.px, py: r.py } : null; }
  return tfCircleBox(b, a);
}

function tfCircleCircle(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const d2 = dx * dx + dy * dy, rr = a.r + b.r;
  if (d2 >= rr * rr || d2 === 0) return null;
  const d = Math.sqrt(d2);
  const nx = dx / d, ny = dy / d;
  return { nx: nx, ny: ny, depth: rr - d, px: a.x + nx * a.r, py: a.y + ny * a.r };
}

function tfCircleBox(c, box) {
  const verts = tfBoxVerts(box);
  // axes: box edge normals
  const c0 = Math.cos(box.angle), s0 = Math.sin(box.angle);
  const axes = [{ x: c0, y: s0 }, { x: -s0, y: c0 }];
  let minOverlap = Infinity, bestAxis = null;
  for (let i = 0; i < 2; i++) {
    const ax = axes[i].x, ay = axes[i].y;
    const p = tfProjectVerts(verts, ax, ay);
    const cc = c.x * ax + c.y * ay;
    const overlap = Math.min(p.mx, cc + c.r) - Math.max(p.mn, cc - c.r);
    if (overlap <= 0) return null;
    if (overlap < minOverlap) { minOverlap = overlap; bestAxis = { x: ax, y: ay }; }
  }
  // closest point on box to circle centre
  let closest = null, bestD2 = Infinity;
  for (let i = 0; i < 4; i++) {
    const p = tfClosestOnSegment(c.x, c.y, verts[i].x, verts[i].y, verts[(i + 1) % 4].x, verts[(i + 1) % 4].y);
    const d2 = (p.x - c.x) * (p.x - c.x) + (p.y - c.y) * (p.y - c.y);
    if (d2 < bestD2) { bestD2 = d2; closest = p; }
  }
  let nx = c.x - closest.x, ny = c.y - closest.y;
  const d = Math.sqrt(bestD2);
  if (d === 0) { nx = bestAxis.x; ny = bestAxis.y; }
  else { nx /= d; ny /= d; }
  // normal must point from box to circle
  const dot = nx * bestAxis.x + ny * bestAxis.y;
  if (dot < 0) { nx = -nx; ny = -ny; }
  return { nx: nx, ny: ny, depth: minOverlap, px: closest.x, py: closest.y };
}

function tfBoxBox(a, b) {
  const va = tfBoxVerts(a), vb = tfBoxVerts(b);
  const axes = [];
  const ca = Math.cos(a.angle), sa = Math.sin(a.angle);
  const cb = Math.cos(b.angle), sb = Math.sin(b.angle);
  axes.push({ x: ca, y: sa }, { x: -sa, y: ca }, { x: cb, y: sb }, { x: -sb, y: cb });
  let minOverlap = Infinity, bestAxis = null;
  for (let i = 0; i < 4; i++) {
    const ax = axes[i].x, ay = axes[i].y;
    const pa = tfProjectVerts(va, ax, ay), pb = tfProjectVerts(vb, ax, ay);
    const overlap = Math.min(pa.mx, pb.mx) - Math.max(pa.mn, pb.mn);
    if (overlap <= 0) return null;
    if (overlap < minOverlap) { minOverlap = overlap; bestAxis = { x: ax, y: ay }; }
  }
  // orient normal from a to b
  let nx = bestAxis.x, ny = bestAxis.y;
  if ((b.x - a.x) * nx + (b.y - a.y) * ny < 0) { nx = -nx; ny = -ny; }
  // contact: midpoint of deepest vertex of b inside a (approx: average of verts)
  let px = (a.x + b.x) / 2, py = (a.y + b.y) / 2;
  return { nx: nx, ny: ny, depth: minOverlap, px: px, py: py };
}

function tfApplyImpulse(body, ix, iy, px, py) {
  if (body.invMass === 0) return;
  body.vx += ix * body.invMass;
  body.vy += iy * body.invMass;
  const rx = px - body.x, ry = py - body.y;
  body.av += body.invI * (rx * iy - ry * ix);
}

function tfResolveCollision(world, a, b, col) {
  const nx = col.nx, ny = col.ny;
  const pa = tfPointVel(a, col.px, col.py), pb = tfPointVel(b, col.px, col.py);
  const rvx = pb.x - pa.x, rvy = pb.y - pa.y;
  const vn = rvx * nx + rvy * ny;
  const invSum = a.invMass + b.invMass;
  if (invSum === 0) return;
  // positional correction (split by inverse mass)
  const corr = col.depth * 0.8 / invSum;
  a.x -= nx * corr * a.invMass; a.y -= ny * corr * a.invMass;
  b.x += nx * corr * b.invMass; b.y += ny * corr * b.invMass;
  if (vn >= 0) return;
  const rest = Math.min(a.rest, b.rest);
  const jn = -(1 + rest) * vn / invSum;
  const jx = jn * nx, jy = jn * ny;
  tfApplyImpulse(a, -jx, -jy, col.px, col.py);
  tfApplyImpulse(b, jx, jy, col.px, col.py);
  // friction
  const tx = -ny, ty = nx;
  const vt = rvx * tx + rvy * ty;
  const mu = Math.sqrt(a.fric * b.fric);
  let jt = -vt / invSum;
  jt = tfClamp(jt, -jn * mu, jn * mu);
  tfApplyImpulse(a, -jt * tx, -jt * ty, col.px, col.py);
  tfApplyImpulse(b, jt * tx, jt * ty, col.px, col.py);
  if (-vn > 260) {
    world.impacts++;
    tfBurst(world, col.px, col.py, 6, '#ffd27a', 90);
  }
}

function tfSolveJoint(world, j) {
  const a = j.a;
  const pa = tfWorldPoint(a, j.ax, j.ay);
  let pbx, pby;
  if (j.b) { const p = tfWorldPoint(j.b, j.bx, j.by); pbx = p.x; pby = p.y; }
  else { pbx = j.bx; pby = j.by; }
  let dx = pbx - pa.x, dy = pby - pa.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d === 0) return;
  const diff = (d - j.len) / d;
  const wa = a.invMass, wb = j.b ? j.b.invMass : 0;
  const sum = wa + wb;
  if (sum === 0) return;
  const k = 0.9; // stiff rope / rod
  dx *= diff * k; dy *= diff * k;
  a.x += dx * (wa / sum); a.y += dy * (wa / sum);
  if (j.b) { j.b.x -= dx * (wb / sum); j.b.y -= dy * (wb / sum); }
}

function tfBurst(world, x, y, n, color, speed) {
  for (let i = 0; i < n; i++) {
    const ang = (i / n) * Math.PI * 2 + world.time;
    world.particles.push({
      x: x, y: y,
      vx: Math.cos(ang) * speed * (0.5 + (i % 3) * 0.25),
      vy: Math.sin(ang) * speed * (0.5 + (i % 3) * 0.25) - 40,
      life: 0.45, maxLife: 0.45, color: color, size: 2 + (i % 3),
    });
  }
  if (world.particles.length > 400) world.particles.splice(0, world.particles.length - 400);
}

function tfExplode(world, x, y, radius, power) {
  tfBurst(world, x, y, 26, '#ff9a3d', 420);
  tfBurst(world, x, y, 14, '#ffe08a', 300);
  for (const b of world.bodies) {
    if (b.invMass === 0) continue;
    const dx = b.x - x, dy = b.y - y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d < radius && d > 1) {
      const f = power * (1 - d / radius) / d;
      b.vx += dx * f; b.vy += dy * f - power * 0.12;
      b.av += (dx > 0 ? 1 : -1) * 2;
    }
  }
  world.impacts += 3;
}

function tfStep(world, dt) {
  world.time += dt; world.steps++;
  const bodies = world.bodies;
  for (const b of bodies) {
    if (b.invMass === 0) continue;
    b.vy += world.gravity * dt;
    b.vx += world.wind * dt;
    b.vx *= 0.999; b.vy *= 0.999; b.av *= 0.995;
    b.x += b.vx * dt; b.y += b.vy * dt;
    b.angle += b.av * dt;
  }
  // mouse drag spring
  if (world.mouse && world.mouse.body && !world.mouse.body.dead) {
    const m = world.mouse, b = m.body;
    const p = tfWorldPoint(b, m.px, m.py);
    const dx = m.x - p.x, dy = m.y - p.y;
    b.vx += dx * 22 * dt; b.vy += dy * 22 * dt;
    b.av += ((dx * (p.y - b.y) - dy * (p.x - b.x)) * 0.02) * dt;
  }
  // joints, a few relaxation passes
  for (let it = 0; it < 3; it++) {
    for (const j of world.joints) tfSolveJoint(world, j);
  }
  // collisions
  for (let i = 0; i < bodies.length; i++) {
    for (let k = i + 1; k < bodies.length; k++) {
      const a = bodies[i], b = bodies[k];
      if (a.dead || b.dead || (a.invMass === 0 && b.invMass === 0)) continue;
      const col = tfCollide(a, b);
      if (col) tfResolveCollision(world, a, b, col);
    }
  }
  // walls + floor: keep everything inside the yard
  for (const b of bodies) {
    if (b.invMass === 0 || b.dead) continue;
    const rad = b.kind === 'circle' ? b.r : Math.max(b.w, b.h) / 2;
    if (b.x < rad) { b.x = rad; if (b.vx < 0) b.vx = -b.vx * b.rest; }
    if (b.x > world.width - rad) { b.x = world.width - rad; if (b.vx > 0) b.vx = -b.vx * b.rest; }
    const floor = world.height - 46; // ground strip
    if (b.y > floor - rad * 0.4) {
      b.y = floor - rad * 0.4;
      if (b.vy > 0) {
        if (b.vy > 260) { world.impacts++; tfBurst(world, b.x, floor, 4, '#cbb37a', 70); }
        b.vy = -b.vy * b.rest; b.av *= 0.7;
      }
    }
    if (b.y < -80) { b.y = -80; if (b.vy < 0) b.vy = 0; }
  }
  // particles
  for (let i = world.particles.length - 1; i >= 0; i--) {
    const p = world.particles[i];
    p.life -= dt;
    if (p.life <= 0) { world.particles.splice(i, 1); continue; }
    p.vy += 500 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
  }
  // prune the dead
  for (let i = bodies.length - 1; i >= 0; i--) {
    if (bodies[i].dead) bodies.splice(i, 1);
  }
}

// Deterministic fixed-step runner used by demo shots and the main loop.
function tfRunSteps(world, seconds) {
  const dt = 1 / 60;
  const n = Math.round(seconds / dt);
  for (let i = 0; i < n; i++) tfStep(world, dt);
}
