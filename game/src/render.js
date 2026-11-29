// Tumbleforge renderer: draws the world on a 2D canvas.
'use strict';

function tfDrawWorld(ctx, world, view) {
  const W = world.width, H = world.height;
  // sky
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#1c2b4a'); sky.addColorStop(0.55, '#2c4a6e'); sky.addColorStop(1, '#7a6a45');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  // sun + clouds
  ctx.fillStyle = '#ffd97a';
  ctx.beginPath(); ctx.arc(W - 150, 110, 42, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  for (let i = 0; i < 3; i++) {
    const cx = 180 + i * 380, cy = 90 + i * 36;
    ctx.beginPath(); ctx.ellipse(cx, cy, 90, 20, 0, 0, Math.PI * 2); ctx.fill();
  }
  // distant hills
  ctx.fillStyle = '#24405c';
  ctx.beginPath(); ctx.moveTo(0, 640); ctx.quadraticCurveTo(320, 520, 640, 630);
  ctx.quadraticCurveTo(960, 720, W, 600); ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.fill();
  // ground strip
  ctx.fillStyle = '#5d4a2f'; ctx.fillRect(0, H - 46, W, 46);
  ctx.fillStyle = '#6f5b38'; ctx.fillRect(0, H - 46, W, 6);
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  for (let x = 20; x < W; x += 90) ctx.fillRect(x, H - 34, 46, 4);
  // joints (ropes / axles)
  ctx.strokeStyle = '#d8c49a'; ctx.lineWidth = 3;
  for (const j of world.joints) {
    const pa = tfWorldPoint(j.a, j.ax, j.ay);
    let pb;
    if (j.b) pb = tfWorldPoint(j.b, j.bx, j.by);
    else pb = { x: j.bx, y: j.by };
    ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.stroke();
  }
  // bodies
  for (const b of world.bodies) {
    if (b.dead) continue;
    tfDrawBody(ctx, b);
  }
  // particles
  for (const p of world.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (view && view.banner) tfDrawBanner(ctx, view.banner, W);
}

function tfDrawBody(ctx, b) {
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.angle);
  if (b.kind === 'circle') {
    const g = ctx.createRadialGradient(-b.r * 0.35, -b.r * 0.35, b.r * 0.15, 0, 0, b.r);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.18, b.color); g.addColorStop(1, tfShade(b.color, -34));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, b.r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 2; ctx.stroke();
    // hub / face line so spin is visible
    ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(b.r * 0.8, 0); ctx.stroke();
    if (b.label === 'wheel') {
      ctx.fillStyle = '#c8ccd4';
      ctx.beginPath(); ctx.arc(0, 0, b.r * 0.32, 0, Math.PI * 2); ctx.fill();
    }
    if (b.label === 'bomb') {
      ctx.fillStyle = '#ff5a3c';
      ctx.beginPath(); ctx.arc(b.r * 0.5, -b.r * 0.55, 3.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ffb03a'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(b.r * 0.5, -b.r * 0.55); ctx.quadraticCurveTo(b.r * 0.9, -b.r * 0.9, b.r * 0.75, -b.r * 1.15); ctx.stroke();
    }
  } else {
    const g = ctx.createLinearGradient(0, -b.h / 2, 0, b.h / 2);
    g.addColorStop(0, tfShade(b.color, 26)); g.addColorStop(1, tfShade(b.color, -30));
    ctx.fillStyle = g;
    ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
    ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 2;
    ctx.strokeRect(-b.w / 2, -b.h / 2, b.w, b.h);
    if (b.label === 'crate') {
      ctx.strokeStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath();
      ctx.moveTo(-b.w / 2, -b.h / 2); ctx.lineTo(b.w / 2, b.h / 2);
      ctx.moveTo(b.w / 2, -b.h / 2); ctx.lineTo(-b.w / 2, b.h / 2);
      ctx.stroke();
    }
    if (b.label === 'plank' || b.label === 'rover') {
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(-b.w / 2 + 4, -b.h / 2 + 3, b.w - 8, 3);
    }
  }
  ctx.restore();
}

function tfDrawBanner(ctx, text, W) {
  ctx.save();
  ctx.font = 'bold 26px system-ui, sans-serif';
  const w = ctx.measureText(text).width + 36;
  ctx.fillStyle = 'rgba(10,14,22,0.72)';
  tfRoundRect(ctx, (W - w) / 2, 16, w, 44, 10); ctx.fill();
  ctx.fillStyle = '#ffd97a'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, W / 2, 39);
  ctx.restore();
}

function tfRoundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function tfShade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) + amt, g = ((n >> 8) & 255) + amt, b = (n & 255) + amt;
  r = Math.max(0, Math.min(255, r)); g = Math.max(0, Math.min(255, g)); b = Math.max(0, Math.min(255, b));
  return 'rgb(' + r + ',' + g + ',' + b + ')';
}
