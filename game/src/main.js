// Tumbleforge main: game loop, HUD, demo shots, boom timers.
'use strict';

function tfNewGame(canvas) {
  const game = {
    canvas: canvas,
    ctx: canvas.getContext('2d'),
    world: null,
    rng: tfRng(20261129),
    tool: 'ball',
    paused: false,
    built: 0,
    audio: tfAudio(),
    pendingBooms: [],
    bannerText: '', bannerUntil: 0,
    demo: 0,
  };
  game.pickTool = function (key) {
    game.tool = key;
    tfBuildToolbar(game, function (k) { game.pickTool(k); });
  };
  game.banner = function (text) {
    game.bannerText = text;
    game.bannerUntil = game.world ? game.world.time + 2.2 : 2.2;
  };
  game.clearDynamic = function () {
    for (const b of game.world.bodies) if (b.invMass !== 0) b.dead = true;
    game.world.joints.length = 0;
    game.world.particles.length = 0;
    game.pendingBooms.length = 0;
  };
  return game;
}

function tfStartFresh(game) {
  const world = tfCreateWorld(game.canvas.width, game.canvas.height);
  game.world = world;
  tfGround(world);
  // A starter yard: a small tower, a bridge and a rover waiting to play.
  tfBuildTower(world, 320, 700, game.rng);
  tfBuildBridge(world, 520, 1080, 330, game.rng);
  tfBuildVehicle(world, 950, 620);
  for (let i = 0; i < 5; i++) tfSpawnBall(world, 180 + i * 40, 150 + (i % 2) * 50, 13, game.rng);
  return world;
}

function tfStartDemo(game, shot) {
  const scene = tfDemoScene(shot);
  game.world = scene.world;
  game.demo = shot;
  tfRunSteps(scene.world, scene.seconds);
  tfBuildToolbar(game, function (k) { game.pickTool(k); });
  game.bannerText = 'Tumbleforge — ' + scene.title;
  game.bannerUntil = 999999;
  tfDrawWorld(game.ctx, scene.world, { banner: game.bannerText });
  document.title = 'Tumbleforge — ' + scene.title;
  const hud = document.getElementById('hud');
  if (hud) hud.textContent = 'Parts: ' + scene.world.bodies.length + '  •  ' + scene.title + '  •  Tumbleforge physics sandbox';
  return scene;
}

function tfTick(game) {
  if (!game.paused && !game.demo) {
    tfStep(game.world, 1 / 60);
    // bombs go off on their timer
    for (let i = game.pendingBooms.length - 1; i >= 0; i--) {
      const pb = game.pendingBooms[i];
      if (pb.body.dead) { game.pendingBooms.splice(i, 1); continue; }
      if (game.world.time >= pb.at) {
        tfExplode(game.world, pb.body.x, pb.body.y, 300, 240);
        tfBoom(game.audio);
        pb.body.dead = true;
        game.pendingBooms.splice(i, 1);
      }
    }
    // thud sounds on hard new impacts
    if (game.world.impacts > game.audio.lastImpacts) {
      tfThud(game.audio, game.world.impacts - game.audio.lastImpacts);
      game.audio.lastImpacts = game.world.impacts;
    }
  }
  const banner = (game.world.time < game.bannerUntil) ? game.bannerText : '';
  tfDrawWorld(game.ctx, game.world, { banner: banner || null });
  const hud = document.getElementById('hud');
  if (hud) {
    const parts = game.world.bodies.filter(function (b) { return !b.dead; }).length;
    hud.textContent = 'Parts: ' + parts + '  •  Built: ' + game.built + '  •  Impacts: ' + game.world.impacts +
      '  •  Tool: ' + game.tool + (game.paused ? '  •  PAUSED' : '');
  }
}

function tfBoot() {
  const canvas = document.getElementById('game');
  const game = tfNewGame(canvas);
  const params = new URLSearchParams(window.location.search);
  const shot = parseInt(params.get('shot') || '0', 10);
  if (shot >= 1 && shot <= 4) {
    tfStartDemo(game, shot);
    return game;
  }
  tfStartFresh(game);
  tfBuildToolbar(game, function (k) { game.pickTool(k); });
  tfAttachTools(game, canvas, game.audio);
  game.banner('Welcome to Tumbleforge — build something, then knock it down!');
  function loop() { tfTick(game); requestAnimationFrame(loop); }
  requestAnimationFrame(loop);
  return game;
}

window.addEventListener('DOMContentLoaded', tfBoot);
