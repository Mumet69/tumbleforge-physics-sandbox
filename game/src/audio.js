// Tumbleforge audio: tiny synthesised pops and thuds, no audio files.
'use strict';

function tfAudio() {
  return { ctx: null, enabled: true, lastImpacts: 0 };
}

function tfAudioCtx(a) {
  if (!a.ctx) {
    try { a.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { a.ctx = null; }
  }
  if (a.ctx && a.ctx.state === 'suspended') a.ctx.resume();
  return a.ctx;
}

function tfBlip(a, freq, dur, type, vol) {
  if (!a.enabled) return;
  const ctx = tfAudioCtx(a);
  if (!ctx) return;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type || 'sine'; o.frequency.value = freq || 440;
  g.gain.setValueAtTime(vol || 0.12, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + (dur || 0.12));
  o.connect(g); g.connect(ctx.destination);
  o.start(); o.stop(ctx.currentTime + (dur || 0.12));
}

function tfThud(a, strength) {
  if (!a.enabled) return;
  const ctx = tfAudioCtx(a);
  if (!ctx) return;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = 'triangle'; o.frequency.setValueAtTime(120, ctx.currentTime);
  o.frequency.exponentialRampToValueAtTime(45, ctx.currentTime + 0.14);
  g.gain.setValueAtTime(Math.min(0.25, 0.05 + strength * 0.002), ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.16);
  o.connect(g); g.connect(ctx.destination);
  o.start(); o.stop(ctx.currentTime + 0.17);
}

function tfBoom(a) {
  if (!a.enabled) return;
  const ctx = tfAudioCtx(a);
  if (!ctx) return;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = 'sawtooth'; o.frequency.setValueAtTime(90, ctx.currentTime);
  o.frequency.exponentialRampToValueAtTime(30, ctx.currentTime + 0.5);
  g.gain.setValueAtTime(0.3, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.55);
  o.connect(g); g.connect(ctx.destination);
  o.start(); o.stop(ctx.currentTime + 0.56);
}
