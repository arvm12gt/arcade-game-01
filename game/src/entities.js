// Emberkeeper — the things that move: foes, embers, particles.
// One job: spawn, steer and age every entity. It knows nothing about
// waves, shop or scoring; world.js owns those.

import { FOE, EMBER, ISLAND, VIEW, PLAY_TOP, PLAY_BOTTOM } from './config.js';

let foeId = 1;
let emberId = 1;

export function spawnFoe(kind, rng, speedBase, x, y) {
  const def = FOE[kind];
  // Spawn on a ring just outside the screen when no position is given.
  let px = x;
  let py = y;
  if (px === undefined) {
    const a = rng.angle();
    const r = Math.max(VIEW.w, VIEW.h) * 0.62;
    px = ISLAND.x + Math.cos(a) * r;
    py = ISLAND.y + Math.sin(a) * r * 0.8;
  }
  return {
    id: foeId++,
    kind,
    x: px,
    y: py,
    hp: def.hp,
    maxHp: def.hp,
    speed: def.speed * speedBase * rng.range(0.9, 1.12),
    r: def.r,
    wobble: rng.range(0, Math.PI * 2), // phase for the zigzag / bob
    wobbleSpeed: rng.range(1.5, 3.2),
    flash: 0, // white hit flash, seconds left
    dead: false,
  };
}

// Steer one foe one step toward the lighthouse flame.
export function stepFoe(f, dt, t) {
  const dx = ISLAND.x - f.x;
  const dy = ISLAND.y - f.y;
  const d = Math.hypot(dx, dy) || 1;
  let vx = (dx / d) * f.speed;
  let vy = (dy / d) * f.speed;
  // Skitters and motes zigzag; brutes plod straight.
  if (f.kind === 'skitter' || f.kind === 'mote') {
    const w = Math.sin(t * f.wobbleSpeed + f.wobble) * 0.85;
    const px = -dy / d;
    const py = dx / d;
    vx += px * w * f.speed;
    vy += py * w * f.speed;
  }
  // Wisps bob gently as they drift.
  if (f.kind === 'wisp' || f.kind === 'splitter') {
    const w = Math.sin(t * 1.4 + f.wobble) * 0.22;
    vx += (-dy / d) * w * f.speed;
    vy += (dx / d) * w * f.speed;
  }
  f.x += vx * dt;
  f.y += vy * dt;
  if (f.flash > 0) f.flash -= dt;
  // Clamp inside the playfield (foes enter from off-screen edges).
  f.x = Math.max(-60, Math.min(VIEW.w + 60, f.x));
  f.y = Math.max(PLAY_TOP - 60, Math.min(PLAY_BOTTOM + 60, f.y));
  return d;
}

export function spawnEmber(x, y, rng, wave) {
  const fool = wave >= 2 && rng.chance(EMBER.foolChance);
  return {
    id: emberId++,
    kind: fool ? 'fool' : 'ember',
    x,
    y,
    vx: rng.range(-14, 14),
    vy: rng.range(-22, -6),
    age: 0,
    life: EMBER.life,
    bob: rng.range(0, Math.PI * 2),
  };
}

export function stepEmber(e, dt, magnet) {
  e.age += dt;
  e.x += e.vx * dt;
  e.y += e.vy * dt;
  e.vx *= 0.98;
  e.vy = e.vy * 0.98 + 6 * dt; // settle downward slowly
  // Gentle bob so the field reads alive.
  e.y += Math.sin(e.age * 3 + e.bob) * 4 * dt;
  const r = magnet ? 3 : 1;
  return r;
}

// ---------------------------------------------------------------- particles

export function makeParticles() {
  const list = [];
  return {
    list,
    burst(x, y, color, n, speed, life, size) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = speed * (0.3 + Math.random() * 0.7);
        list.push({
          x, y,
          vx: Math.cos(a) * s,
          vy: Math.sin(a) * s,
          age: 0,
          life: life * (0.6 + Math.random() * 0.6),
          size: size * (0.6 + Math.random() * 0.8),
          color,
        });
      }
    },
    ring(x, y, color, maxR, life) {
      list.push({ x, y, vx: 0, vy: 0, age: 0, life, size: maxR, color, ring: true });
    },
    step(dt) {
      for (let i = list.length - 1; i >= 0; i--) {
        const p = list[i];
        p.age += dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.94;
        p.vy *= 0.94;
        if (p.age >= p.life) list.splice(i, 1);
      }
      if (list.length > 420) list.splice(0, list.length - 420);
    },
  };
}

// Floating score text that rises and fades.
export function makeFloaters() {
  const list = [];
  return {
    list,
    add(x, y, text, color, big) {
      list.push({ x, y, text, color, age: 0, life: big ? 1.4 : 1.0, big: !!big });
      if (list.length > 40) list.shift();
    },
    step(dt) {
      for (let i = list.length - 1; i >= 0; i--) {
        const f = list[i];
        f.age += dt;
        f.y -= 34 * dt;
        if (f.age >= f.life) list.splice(i, 1);
      }
    },
  };
}
