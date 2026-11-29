// Tumbleforge tools: the build toolbar, mouse drag, spawn and keyboard play.
'use strict';

// One entry per toolbar button: {key, name, hint}
const TF_TOOLS = [
  { key: 'ball', name: 'Ball', hint: 'Click to drop a bouncy ball' },
  { key: 'crate', name: 'Crate', hint: 'Click to drop a crate' },
  { key: 'plank', name: 'Plank', hint: 'Click to drop a plank' },
  { key: 'wheel', name: 'Wheel', hint: 'Click to drop a wheel' },
  { key: 'rover', name: 'Rover', hint: 'Click to spawn a rover' },
  { key: 'bridge', name: 'Bridge', hint: 'Click to span a rope bridge' },
  { key: 'tower', name: 'Tower', hint: 'Click to raise a crate tower' },
  { key: 'bomb', name: 'Bomb', hint: 'Click to drop a bomb, then it booms' },
  { key: 'grab', name: 'Grab', hint: 'Drag parts around, fling them' },
  { key: 'erase', name: 'Erase', hint: 'Click a part to remove it' },
];

function tfBuildToolbar(game, onPick) {
  const bar = document.getElementById('toolbar');
  bar.innerHTML = '';
  for (const t of TF_TOOLS) {
    const b = document.createElement('button');
    b.className = 'tool' + (game.tool === t.key ? ' active' : '');
    b.textContent = t.name;
    b.title = t.hint + '  (' + (TF_TOOLS.indexOf(t) + 1) + ')';
    b.addEventListener('click', function () { onPick(t.key); });
    bar.appendChild(b);
  }
  const hint = document.getElementById('hint');
  if (hint) hint.textContent = 'Pick a tool, click the yard to build. Drag with Grab. G flips gravity, W wind, Space pauses.';
}

function tfSpawnAt(game, tool, x, y) {
  const world = game.world, rng = game.rng;
  if (tool === 'ball') return tfSpawnBall(world, x, y, 14 + rng() * 10, rng);
  if (tool === 'crate') return tfSpawnCrate(world, x, y, 40 + rng() * 12, (rng() - 0.5) * 0.4, rng);
  if (tool === 'plank') return tfSpawnPlank(world, x, y, 110 + rng() * 40, (rng() - 0.5) * 0.5);
  if (tool === 'wheel') return tfSpawnWheel(world, x, y, 20 + rng() * 8);
  if (tool === 'rover') return tfBuildVehicle(world, x, y).chassis;
  if (tool === 'bridge') { tfBuildBridge(world, Math.max(150, x - 260), Math.min(world.width - 150, x + 260), y, rng); return null; }
  if (tool === 'tower') { tfBuildTower(world, x, y + 200, rng); return null; }
  if (tool === 'bomb') {
    const b = tfSpawnBomb(world, x, y);
    game.pendingBooms.push({ body: b, at: world.time + 1.2 });
    return b;
  }
  return null;
}

function tfBodyAt(world, x, y) {
  let best = null, bestD = Infinity;
  for (const b of world.bodies) {
    if (b.invMass === 0) continue;
    const dx = b.x - x, dy = b.y - y;
    const d = Math.sqrt(dx * dx + dy * dy);
    const reach = (b.kind === 'circle' ? b.r : Math.max(b.w, b.h) / 2) + 8;
    if (d < reach && d < bestD) { best = b; bestD = d; }
  }
  return best;
}

function tfAttachTools(game, canvas, audio) {
  let dragging = false, lastX = 0, lastY = 0;
  function pos(e) {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * (canvas.width / r.width), y: (e.clientY - r.top) * (canvas.height / r.height) };
  }
  canvas.addEventListener('pointerdown', function (e) {
    const p = pos(e);
    dragging = true; lastX = p.x; lastY = p.y;
    canvas.setPointerCapture(e.pointerId);
    const tool = game.tool;
    if (tool === 'grab') {
      const b = tfBodyAt(game.world, p.x, p.y);
      if (b) {
        const c = Math.cos(b.angle), s = Math.sin(b.angle);
        const lx = (p.x - b.x) * c + (p.y - b.y) * s;
        const ly = -(p.x - b.x) * s + (p.y - b.y) * c;
        game.world.mouse = { x: p.x, y: p.y, body: b, px: lx, py: ly };
      }
      return;
    }
    if (tool === 'erase') {
      const b = tfBodyAt(game.world, p.x, p.y);
      if (b) { b.dead = true; tfBlip(audio, 180, 0.08, 'square', 0.06); }
      return;
    }
    const made = tfSpawnAt(game, tool, p.x, p.y);
    if (made) { tfBlip(audio, 300 + game.rng() * 300, 0.07, 'sine', 0.08); game.built++; }
  });
  canvas.addEventListener('pointermove', function (e) {
    const p = pos(e);
    lastX = p.x; lastY = p.y;
    if (game.world.mouse) { game.world.mouse.x = p.x; game.world.mouse.y = p.y; }
  });
  canvas.addEventListener('pointerup', function () {
    dragging = false;
    game.world.mouse = null;
  });
  window.addEventListener('keydown', function (e) {
    if (e.key >= '1' && e.key <= '9') {
      const t = TF_TOOLS[parseInt(e.key, 10) - 1];
      if (t) game.pickTool(t.key);
    } else if (e.key === '0') { game.pickTool(TF_TOOLS[9].key); }
    else if (e.key === ' ' ) { e.preventDefault(); game.paused = !game.paused; }
    else if (e.key === 'g' || e.key === 'G') {
      game.world.gravity = -game.world.gravity;
      game.banner('Gravity flipped!');
    } else if (e.key === 'w' || e.key === 'W') {
      game.world.wind = game.world.wind === 0 ? 260 : (game.world.wind > 0 ? -260 : 0);
      game.banner(game.world.wind === 0 ? 'Wind calm' : (game.world.wind > 0 ? 'Wind blowing east' : 'Wind blowing west'));
    } else if (e.key === 'c' || e.key === 'C') { game.clearDynamic(); game.banner('Yard cleared'); }
  });
}
