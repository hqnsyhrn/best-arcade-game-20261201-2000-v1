// Shared helpers: seeded RNG, math, and canvas-texture label sprites.
import * as THREE from 'three';

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const dist2d = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);

/** Rounded-rect path helper for canvas textures. */
export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/**
 * A floating nameplate sprite: name line + optional bar + sub line.
 * Redrawn on demand; cheap enough at ~10 Hz for a handful of entities.
 */
export function makeLabelSprite() {
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 96;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.6, 0.98, 1);
  sprite.renderOrder = 20;
  const ctx = canvas.getContext('2d');
  function draw(name, sub, frac, barColor) {
    ctx.clearRect(0, 0, 256, 96);
    ctx.fillStyle = 'rgba(10,18,38,0.82)';
    roundRect(ctx, 28, 4, 200, 88, 14); ctx.fill();
    ctx.strokeStyle = '#ffb300'; ctx.lineWidth = 4; ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 26px Arial';
    ctx.fillText(name, 128, 36);
    if (frac !== null && frac !== undefined) {
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      roundRect(ctx, 48, 46, 160, 14, 7); ctx.fill();
      ctx.fillStyle = barColor || '#ff5252';
      roundRect(ctx, 48, 46, 160 * clamp(frac, 0, 1), 14, 7); ctx.fill();
    }
    if (sub) {
      ctx.fillStyle = '#ffe082';
      ctx.font = '900 20px Arial';
      ctx.fillText(sub, 128, 82);
    }
    tex.needsUpdate = true;
  }
  return { sprite, draw };
}

/** Canvas texture painter: returns { canvas, ctx, tex } for dynamic boards. */
export function makeCanvasTexture(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return { canvas, ctx: canvas.getContext('2d'), tex };
}
