// Emberkeeper — everything the eye sees.
// One job: draw the world, the keeper, the foes and every HUD panel
// from the state world.js owns. No rules live here, only pictures.

import {
  VIEW, HUD_TOP, HUD_BOTTOM, PLAY_TOP, PLAY_BOTTOM, ISLAND, WALK,
  KEEPER, LIVES, SHOP, PALETTE, comboMult, BRAVE_R,
} from './config.js';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, s, x, y, size, color, align, weight, font) {
  ctx.fillStyle = color;
  ctx.font = `${weight || 700} ${size}px ${font || 'Trebuchet MS, Verdana, sans-serif'}`;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(s, x, y);
}

function fmt(n) {
  return Math.floor(n).toLocaleString('en-US');
}

export function makeRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  // ------------------------------------------------------------ backdrop

  function drawSea(w, t) {
    const g = ctx.createLinearGradient(0, PLAY_TOP, 0, PLAY_BOTTOM);
    g.addColorStop(0, PALETTE.sea);
    g.addColorStop(1, PALETTE.seaDeep);
    ctx.fillStyle = g;
    ctx.fillRect(0, PLAY_TOP, VIEW.w, PLAY_BOTTOM - PLAY_TOP);
    // Slow rolling swell lines.
    ctx.strokeStyle = 'rgba(159, 216, 232, 0.13)';
    ctx.lineWidth = 2;
    for (let row = 0; row < 7; row++) {
      const y = PLAY_TOP + 40 + row * 82;
      ctx.beginPath();
      for (let x = 0; x <= VIEW.w; x += 16) {
        const yy = y + Math.sin(x * 0.011 + t * 0.7 + row * 1.7) * 7;
        if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
      }
      ctx.stroke();
    }
    // Foam ring lapping the island shore.
    const pulse = 1 + Math.sin(t * 1.3) * 0.02;
    ctx.strokeStyle = 'rgba(159, 216, 232, 0.5)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(ISLAND.x, ISLAND.y, (ISLAND.r + 10) * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(159, 216, 232, 0.18)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(ISLAND.x, ISLAND.y, (ISLAND.r + 22) * pulse, 0, Math.PI * 2);
    ctx.stroke();
  }

  function drawIsland(w, t) {
    // Sand ring.
    ctx.fillStyle = PALETTE.sand;
    ctx.beginPath();
    ctx.arc(ISLAND.x, ISLAND.y, ISLAND.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.sandDark;
    ctx.beginPath();
    ctx.arc(ISLAND.x, ISLAND.y, ISLAND.r - 16, 0, Math.PI * 2);
    ctx.fill();
    // Grass tufts and rocks, fixed by index so they never jump.
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2 + 0.35;
      const r = ISLAND.r - 8 - (i % 3) * 12;
      const x = ISLAND.x + Math.cos(a) * r;
      const y = ISLAND.y + Math.sin(a) * r;
      if (i % 3 === 0) {
        ctx.fillStyle = PALETTE.grass;
        ctx.beginPath();
        ctx.moveTo(x - 5, y);
        ctx.lineTo(x - 2, y - 9);
        ctx.lineTo(x + 1, y - 2);
        ctx.lineTo(x + 4, y - 10);
        ctx.lineTo(x + 6, y);
        ctx.closePath();
        ctx.fill();
      } else if (i % 3 === 1) {
        ctx.fillStyle = PALETTE.rock;
        ctx.beginPath();
        ctx.arc(x, y, 4 + (i % 2) * 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // The danger ring: the line a wisp must not cross.
    ctx.strokeStyle = w.danger ? `rgba(255, 90, 90, ${0.5 + Math.sin(t * 6) * 0.3})` : 'rgba(255, 179, 71, 0.35)';
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.arc(ISLAND.x, ISLAND.y, BRAVE_R, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function drawLighthouse(w, t) {
    const x = ISLAND.x;
    const y = ISLAND.y;
    // Rotating light sweep.
    const sweep = t * 0.45;
    ctx.save();
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = PALETTE.flame;
    ctx.beginPath();
    ctx.moveTo(x, y - 78);
    ctx.arc(x, y - 78, 300, sweep - 0.14, sweep + 0.14);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    // Tower: tapered stone, warm windows, gallery, lamp room.
    ctx.fillStyle = PALETTE.stoneDark;
    ctx.beginPath();
    ctx.moveTo(x - 30, y + 52);
    ctx.lineTo(x - 20, y - 66);
    ctx.lineTo(x + 20, y - 66);
    ctx.lineTo(x + 30, y + 52);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.stone;
    ctx.beginPath();
    ctx.moveTo(x - 30, y + 52);
    ctx.lineTo(x - 25, y - 10);
    ctx.lineTo(x + 25, y - 10);
    ctx.lineTo(x + 30, y + 52);
    ctx.closePath();
    ctx.fill();
    // Bands.
    ctx.fillStyle = 'rgba(255, 179, 71, 0.85)';
    ctx.fillRect(x - 24, y - 34, 48, 7);
    ctx.fillRect(x - 27, y + 14, 54, 7);
    // Lit windows.
    for (let i = 0; i < 3; i++) {
      const lit = i < w.lives;
      ctx.fillStyle = lit ? PALETTE.flame : '#24343f';
      ctx.beginPath();
      ctx.arc(x, y - 52 + i * 24, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Lamp room and flame.
    ctx.fillStyle = '#2c3a48';
    ctx.fillRect(x - 17, y - 88, 34, 24);
    const flick = 1 + Math.sin(t * 9) * 0.12 + Math.sin(t * 23) * 0.06;
    const fg = ctx.createRadialGradient(x, y - 78, 2, x, y - 78, 34 * flick);
    fg.addColorStop(0, '#fff6d8');
    fg.addColorStop(0.45, PALETTE.flame);
    fg.addColorStop(1, 'rgba(255, 123, 47, 0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.arc(x, y - 78, 34 * flick, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff6d8';
    ctx.beginPath();
    ctx.ellipse(x, y - 78, 7 * flick, 11 * flick, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // ------------------------------------------------------------ keeper

  // The keeper is drawn bigger than life so it reads at thumbnail size.
  const KEEPER_SCALE = 1.3;
  const LANTERN_R = 30 * KEEPER_SCALE;

  function drawKeeper(w, t) {
    const k = w.keeper;
    const bob = Math.sin(t * 3.2) * 2;
    const x = k.x;
    const y = k.y + bob;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(KEEPER_SCALE, KEEPER_SCALE);
    // Shadow.
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.ellipse(0, 26, 24, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    // Cloak: a big hand-drawn robe, not a stick figure.
    ctx.fillStyle = PALETTE.keeperCloak;
    ctx.beginPath();
    ctx.moveTo(0, -34);
    ctx.bezierCurveTo(14, -30, 20, -12, 22, 6);
    ctx.bezierCurveTo(23, 16, 18, 24, 10, 26);
    ctx.lineTo(-10, 26);
    ctx.bezierCurveTo(-18, 24, -23, 16, -22, 6);
    ctx.bezierCurveTo(-20, -12, -14, -30, 0, -34);
    ctx.closePath();
    ctx.fill();
    // Cloak trim and belt.
    ctx.strokeStyle = PALETTE.keeperTrim;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-19, 12);
    ctx.quadraticCurveTo(0, 20, 19, 12);
    ctx.stroke();
    ctx.fillStyle = PALETTE.keeperTrim;
    ctx.fillRect(-4, 2, 8, 5);
    // Hood and face.
    ctx.fillStyle = '#155e59';
    ctx.beginPath();
    ctx.arc(0, -30, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0d2f33';
    ctx.beginPath();
    ctx.arc(0, -29, 11, 0, Math.PI * 2);
    ctx.fill();
    // Warm eyes in the hood shadow.
    ctx.fillStyle = PALETTE.flame;
    ctx.beginPath();
    ctx.arc(-4.5, -30, 2.2, 0, Math.PI * 2);
    ctx.arc(4.5, -30, 2.2, 0, Math.PI * 2);
    ctx.fill();
    // Arm + the big lantern, held out toward the aim.
    const a = k.angle;
    const lx = Math.cos(a) * 30;
    const ly = Math.sin(a) * 30 - 8;
    ctx.strokeStyle = PALETTE.keeperCloak;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(6, -14);
    ctx.lineTo(lx, ly);
    ctx.stroke();
    // Lantern glow, then the lantern itself.
    const lg = ctx.createRadialGradient(lx, ly, 2, lx, ly, 46);
    lg.addColorStop(0, 'rgba(255, 233, 168, 0.85)');
    lg.addColorStop(0.4, 'rgba(255, 179, 71, 0.28)');
    lg.addColorStop(1, 'rgba(255, 179, 71, 0)');
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.arc(lx, ly, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3a2c14';
    ctx.beginPath();
    ctx.arc(lx, ly, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.flame;
    ctx.beginPath();
    ctx.arc(lx, ly, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#3a2c14';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(lx, ly - 12, 5, Math.PI, 0);
    ctx.stroke();
    ctx.restore();
  }

  function drawBeam(w, t) {
    if (!w.beamOn || w.state !== 'play') return;
    const k = w.keeper;
    const half = w.beamHalf;
    const lx = k.x + Math.cos(k.angle) * LANTERN_R;
    const ly = k.y + Math.sin(k.angle) * LANTERN_R - 8;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(lx, ly, 10, lx, ly, KEEPER.beamRange);
    g.addColorStop(0, 'rgba(255, 233, 168, 0.75)');
    g.addColorStop(0.6, 'rgba(255, 179, 71, 0.32)');
    g.addColorStop(1, 'rgba(255, 179, 71, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    ctx.arc(lx, ly, KEEPER.beamRange, k.angle - half, k.angle + half);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 233, 168, 0.8)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    ctx.lineTo(lx + Math.cos(k.angle - half) * KEEPER.beamRange, ly + Math.sin(k.angle - half) * KEEPER.beamRange);
    ctx.moveTo(lx, ly);
    ctx.lineTo(lx + Math.cos(k.angle + half) * KEEPER.beamRange, ly + Math.sin(k.angle + half) * KEEPER.beamRange);
    ctx.stroke();
    ctx.restore();
  }

  // ------------------------------------------------------------ foes & pickups

  function drawFoe(f, t) {
    const x = f.x;
    const y = f.y;
    const flash = f.flash > 0;
    ctx.save();
    ctx.translate(x, y);
    if (f.kind === 'brute') {
      // A hulking gloom brute: horned mass with a furnace mouth.
      ctx.fillStyle = 'rgba(127, 231, 255, 0.25)';
      ctx.beginPath();
      ctx.arc(0, 0, f.r + 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = flash ? '#ffffff' : '#274b63';
      ctx.beginPath();
      ctx.arc(0, 0, f.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#16303f';
      ctx.beginPath();
      ctx.moveTo(-f.r + 4, -f.r + 8);
      ctx.lineTo(-f.r - 8, -f.r - 10);
      ctx.lineTo(-f.r + 14, -f.r - 2);
      ctx.moveTo(f.r - 4, -f.r + 8);
      ctx.lineTo(f.r + 8, -f.r - 10);
      ctx.lineTo(f.r - 14, -f.r - 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.emberHot;
      ctx.beginPath();
      ctx.arc(-9, -4, 4, 0, Math.PI * 2);
      ctx.arc(9, -4, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff5a5a';
      ctx.beginPath();
      ctx.ellipse(0, 12, 12, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Wisp / skitter / splitter / mote: a glowing gloom blob with eyes.
      const wob = 1 + Math.sin(t * 5 + f.wobble) * 0.08;
      ctx.fillStyle = 'rgba(127, 231, 255, 0.28)';
      ctx.beginPath();
      ctx.arc(0, 0, (f.r + 8) * wob, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = flash ? '#ffffff' : PALETTE.pale;
      ctx.beginPath();
      ctx.arc(0, -2, f.r * wob, 0, Math.PI * 2);
      ctx.fill();
      // Tail wisps.
      ctx.fillStyle = flash ? '#ffffff' : 'rgba(217, 242, 255, 0.75)';
      ctx.beginPath();
      ctx.moveTo(-f.r * 0.7, 2);
      ctx.quadraticCurveTo(-f.r * 0.4, f.r + 8, 0, f.r + 4);
      ctx.quadraticCurveTo(f.r * 0.4, f.r + 8, f.r * 0.7, 2);
      ctx.closePath();
      ctx.fill();
      // Eyes: skitters get angry slants, splitters get three.
      ctx.fillStyle = '#0a3547';
      const eyes = f.kind === 'splitter' ? [-7, 0, 7] : [-5, 5];
      for (const ex of eyes) {
        ctx.beginPath();
        ctx.arc(ex, -5, f.kind === 'mote' ? 1.6 : 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
      if (f.kind === 'skitter') {
        ctx.strokeStyle = '#0a3547';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-9, -11);
        ctx.lineTo(-1, -8);
        ctx.moveTo(9, -11);
        ctx.lineTo(1, -8);
        ctx.stroke();
      }
    }
    // HP pips over brutes and splitters.
    if (f.maxHp > 1) {
      const wdt = 34;
      ctx.fillStyle = 'rgba(4, 26, 36, 0.8)';
      ctx.fillRect(-wdt / 2, -f.r - 14, wdt, 5);
      ctx.fillStyle = PALETTE.danger;
      ctx.fillRect(-wdt / 2, -f.r - 14, wdt * Math.max(0, f.hp / f.maxHp), 5);
    }
    ctx.restore();
  }

  function drawEmber(e, t) {
    const fade = e.age > e.life - 2 ? (e.life - e.age) / 2 : 1;
    const bob = Math.sin(t * 4 + e.bob) * 2;
    ctx.save();
    ctx.globalAlpha = Math.max(0, fade);
    ctx.translate(e.x, e.y + bob);
    if (e.kind === 'fool') {
      ctx.fillStyle = 'rgba(176, 111, 214, 0.3)';
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#7a3fa0';
      ctx.beginPath();
      ctx.arc(0, 0, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff5a5a';
      ctx.beginPath();
      ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(255, 209, 102, 0.35)';
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.ember;
      ctx.beginPath();
      ctx.moveTo(0, -7);
      ctx.quadraticCurveTo(4, 0, 0, 7);
      ctx.quadraticCurveTo(-4, 0, 0, -7);
      ctx.fill();
      ctx.fillStyle = '#fff6d8';
      ctx.beginPath();
      ctx.arc(0, -1, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawParticles(particles) {
    for (const p of particles.list) {
      const a = 1 - p.age / p.life;
      ctx.save();
      ctx.globalAlpha = Math.max(0, a);
      if (p.ring) {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 4 * a + 1;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (p.age / p.life), 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * a + 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawFloaters(floaters) {
    for (const f of floaters.list) {
      const a = 1 - f.age / f.life;
      ctx.save();
      ctx.globalAlpha = Math.max(0, a);
      text(ctx, f.text, f.x, f.y, f.big ? 22 : 15, f.color, 'center', 800);
      ctx.restore();
    }
  }

  // ------------------------------------------------------------ HUD

  function drawTopBar(w, t) {
    ctx.fillStyle = 'rgba(3, 20, 28, 0.92)';
    ctx.fillRect(0, 0, VIEW.w, HUD_TOP);
    ctx.fillStyle = PALETTE.amber;
    ctx.fillRect(0, HUD_TOP - 3, VIEW.w, 3);
    // Title with four numbers: wave, score, combo, fuel.
    text(ctx, 'EMBERKEEPER', 18, 26, 24, PALETTE.amber, 'left', 900);
    text(ctx, 'LAST LIGHT OF THE TIDE', 18, 48, 11, PALETTE.dim, 'left', 600);
    const title = `WAVE ${String(w.wave).padStart(2, '0')}  ·  SCORE ${fmt(w.score)}  ·  COMBO x${w.combo}  ·  FUEL ${Math.round((w.fuel / w.fuelMax) * 100)}%`;
    text(ctx, title, 640, 34, 21, PALETTE.ink, 'center', 800);
    // Lives: lantern windows, top right.
    for (let i = 0; i < LIVES; i++) {
      const x = 1150 + i * 34;
      const lit = i < w.lives;
      ctx.fillStyle = lit ? PALETTE.flame : '#24343f';
      rr(ctx, x, 16, 24, 30, 5);
      ctx.fill();
      ctx.strokeStyle = lit ? PALETTE.amber : '#3a4a56';
      ctx.lineWidth = 2;
      rr(ctx, x, 16, 24, 30, 5);
      ctx.stroke();
      if (lit) {
        ctx.fillStyle = '#3a2c14';
        ctx.fillRect(x + 11, 16, 2, 30);
        ctx.fillRect(x, 30, 24, 2);
      }
    }
    text(ctx, 'WINDOWS', 1150, 60, 10, PALETTE.dim, 'left', 700);
    // Wave progress + countdown under the title.
    if (w.state === 'play') {
      const done = w.waveBanished;
      const total = Math.max(1, w.waveTotal);
      text(ctx, `BANISHED ${done}/${total}`, 640, 56, 12, PALETTE.dim, 'center', 700);
      ctx.fillStyle = 'rgba(159, 216, 232, 0.25)';
      ctx.fillRect(500, 60, 280, 3);
      ctx.fillStyle = PALETTE.amber;
      ctx.fillRect(500, 60, 280 * (done / total), 3);
    } else if (w.state === 'shop') {
      text(ctx, `NEXT WAVE IN ${Math.ceil(w.shopTimer)}s — SPEND YOUR EMBERS`, 640, 56, 12, PALETTE.ember, 'center', 800);
    }
    // Danger banner.
    if (w.danger && w.state === 'play') {
      ctx.fillStyle = `rgba(255, 90, 90, ${0.75 + Math.sin(t * 8) * 0.25})`;
      text(ctx, 'FLAME IN DANGER!', 640, 96, 17, '#ff5a5a', 'center', 900);
    }
  }

  function drawObjectives(w) {
    const x = 14;
    let y = 84;
    ctx.fillStyle = PALETTE.panel;
    rr(ctx, x, y, 218, 108, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    rr(ctx, x, y, 218, 108, 10);
    ctx.stroke();
    text(ctx, 'KEEPER TASKS', x + 12, y + 20, 12, PALETTE.amber, 'left', 800);
    w.objectives.forEach((o, i) => {
      const oy = y + 42 + i * 22;
      ctx.fillStyle = o.done ? '#7dff9e' : PALETTE.ink;
      ctx.beginPath();
      ctx.arc(x + 20, oy - 4, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = o.done ? '#06222e' : PALETTE.panel;
      text(ctx, o.done ? '✓' : '', x + 20, oy, 11, o.done ? '#06222e' : PALETTE.panel, 'center', 900);
      text(ctx, o.label, x + 34, oy, 12, o.done ? '#7dff9e' : PALETTE.ink, 'left', 700);
      text(ctx, `${o.progress}/${o.target}`, x + 206, oy, 12, PALETTE.dim, 'right', 700);
    });
  }

  function drawRadar(w) {
    const cx = 1218;
    const cy = 128;
    const r = 52;
    ctx.fillStyle = PALETTE.panel;
    ctx.beginPath();
    ctx.arc(cx, cy, r + 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, r + 8, 0, Math.PI * 2);
    ctx.stroke();
    // Sea + island.
    ctx.fillStyle = PALETTE.seaLight;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.sand;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.3, 0, Math.PI * 2);
    ctx.fill();
    const scale = r / 560;
    for (const e of w.embersList) {
      if (e.kind !== 'ember') continue;
      ctx.fillStyle = PALETTE.ember;
      ctx.fillRect(cx + (e.x - ISLAND.x) * scale - 1, cy + (e.y - ISLAND.y) * scale - 1, 2, 2);
    }
    for (const f of w.foes) {
      const dx = (f.x - ISLAND.x) * scale;
      const dy = (f.y - ISLAND.y) * scale;
      if (Math.hypot(dx, dy) > r - 2) continue;
      ctx.fillStyle = f.kind === 'brute' ? '#ff5a5a' : PALETTE.gloom;
      ctx.beginPath();
      ctx.arc(cx + dx, cy + dy, f.kind === 'brute' ? 3.5 : 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    // The keeper, amber and bigger.
    ctx.fillStyle = PALETTE.amber;
    ctx.beginPath();
    ctx.arc(cx + (w.keeper.x - ISLAND.x) * scale, cy + (w.keeper.y - ISLAND.y) * scale, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.amber;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx + (w.keeper.x - ISLAND.x) * scale, cy + (w.keeper.y - ISLAND.y) * scale, 7, 0, Math.PI * 2);
    ctx.stroke();
    text(ctx, 'RADAR', cx, cy + r + 22, 10, PALETTE.dim, 'center', 700);
  }

  function drawMeters(w) {
    // Fuel + surge, bottom-left above the data bar.
    const x = 14;
    const y = 620;
    ctx.fillStyle = PALETTE.panel;
    rr(ctx, x, y, 250, 56, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    rr(ctx, x, y, 250, 56, 10);
    ctx.stroke();
    text(ctx, `FUEL ${Math.round(w.fuel)}/${w.fuelMax}`, x + 12, y + 19, 12, PALETTE.ink, 'left', 800);
    ctx.fillStyle = 'rgba(159, 216, 232, 0.25)';
    rr(ctx, x + 12, y + 26, 226, 8, 4);
    ctx.fill();
    ctx.fillStyle = w.fuel < 25 ? PALETTE.danger : PALETTE.amber;
    rr(ctx, x + 12, y + 26, 226 * Math.max(0, w.fuel / w.fuelMax), 8, 4);
    ctx.fill();
    // Surge.
    text(ctx, `SURGE ${Math.round(w.surge)}%  ${w.surge >= 100 ? '[E] BURST READY' : ''}`, x + 12, y + 50, 11, w.surge >= 100 ? '#7dff9e' : PALETTE.dim, 'left', 800);
    // Combo flame, bottom-right.
    const cx = 1266;
    const cy = 648;
    ctx.fillStyle = PALETTE.panel;
    rr(ctx, cx - 210, y, 210, 56, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    rr(ctx, cx - 210, y, 210, 56, 10);
    ctx.stroke();
    const mult = comboMult(w.combo);
    text(ctx, `COMBO x${w.combo}`, cx - 198, y + 22, 16, w.combo > 0 ? PALETTE.ember : PALETTE.dim, 'left', 900);
    text(ctx, `MULTIPLIER x${mult.toFixed(1)}`, cx - 198, y + 42, 11, PALETTE.dim, 'left', 700);
    ctx.fillStyle = 'rgba(159, 216, 232, 0.25)';
    rr(ctx, cx - 84, y + 12, 72, 32, 6);
    ctx.fill();
    ctx.fillStyle = PALETTE.emberHot;
    rr(ctx, cx - 84, y + 12, 72 * Math.min(1, w.comboTimer / 3), 32, 6);
    ctx.fill();
    text(ctx, `${w.comboTimer > 0 ? w.comboTimer.toFixed(1) + 's' : '—'}`, cx - 48, y + 34, 12, PALETTE.ink, 'center', 800);
  }

  function drawPowerups(w) {
    // Active timed effects with their countdowns, under the radar.
    const items = [];
    if (w.wideStacks > 0) items.push(`WIDE BEAM x${w.wideStacks}`);
    if (w.t < w.magnetUntil) items.push(`MAGNET ${Math.ceil(w.magnetUntil - w.t)}s`);
    if (w.surge >= 100) items.push('BURST READY [E]');
    if (items.length === 0) return;
    let y = 206;
    for (const s of items) {
      const wd = 14 + s.length * 8;
      ctx.fillStyle = PALETTE.panel;
      rr(ctx, 1218 - wd, y, wd, 24, 7);
      ctx.fill();
      ctx.strokeStyle = PALETTE.panelEdge;
      rr(ctx, 1218 - wd, y, wd, 24, 7);
      ctx.stroke();
      text(ctx, s, 1218 - wd + 8, y + 16, 11, PALETTE.ember, 'left', 800);
      y += 30;
    }
  }

  function drawBottomBar(w) {
    ctx.fillStyle = 'rgba(3, 20, 28, 0.92)';
    ctx.fillRect(0, VIEW.h - HUD_BOTTOM, VIEW.w, HUD_BOTTOM);
    ctx.fillStyle = PALETTE.amber;
    ctx.fillRect(0, VIEW.h - HUD_BOTTOM, VIEW.w, 2);
    const left = `FRAME ${String(w.frame).padStart(7, '0')}  ·  ${Math.round(w.fps)} FPS  ·  SEED ${w.seed}  ·  T ${w.t.toFixed(1)}s`;
    const mid = `BANISHED ${w.banished}  ·  EMBERS ${w.embers}  ·  BEST x${w.bestCombo}`;
    const right = 'WASD MOVE · MOUSE AIM · HOLD BEAM · E BURST';
    text(ctx, left, 14, VIEW.h - 12, 13, PALETTE.ink, 'left', 700);
    text(ctx, mid, 640, VIEW.h - 12, 13, PALETTE.dim, 'center', 700);
    text(ctx, right, 1266, VIEW.h - 12, 13, PALETTE.dim, 'right', 700);
  }

  // ------------------------------------------------------------ overlays

  function dim() {
    ctx.fillStyle = 'rgba(3, 16, 23, 0.72)';
    ctx.fillRect(0, PLAY_TOP, VIEW.w, PLAY_BOTTOM - PLAY_TOP);
  }

  function drawTitle(w) {
    dim();
    text(ctx, 'EMBERKEEPER', 640, 190, 64, PALETTE.amber, 'center', 900);
    text(ctx, 'LAST LIGHT OF THE TIDE', 640, 228, 20, PALETTE.ink, 'center', 700);
    text(ctx, 'Gloom wisps sail in from the dark sea to snuff the lighthouse flame.', 640, 272, 17, PALETTE.dim, 'center', 600);
    text(ctx, 'Hold your lantern beam on them to banish them. Catch the embers they drop.', 640, 298, 17, PALETTE.dim, 'center', 600);
    text(ctx, 'Banish them close to the flame for a BRAVE x3 bonus. Spend embers between waves.', 640, 324, 17, PALETTE.dim, 'center', 600);
    const box = { x: 440, y: 352, w: 400, h: 118 };
    ctx.fillStyle = PALETTE.panel;
    rr(ctx, box.x, box.y, box.w, box.h, 12);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    rr(ctx, box.x, box.y, box.w, box.h, 12);
    ctx.stroke();
    text(ctx, 'WASD / ARROWS — move the keeper', 640, 384, 15, PALETTE.ink, 'center', 700);
    text(ctx, 'MOUSE — aim the lantern  ·  HOLD CLICK / SPACE — beam', 640, 410, 15, PALETTE.ink, 'center', 700);
    text(ctx, 'E / RIGHT CLICK — surge burst when full', 640, 436, 15, PALETTE.ink, 'center', 700);
    text(ctx, '1-5 — buy in the shop  ·  P — pause  ·  M — mute', 640, 462, 15, PALETTE.ink, 'center', 700);
    if (Math.sin(w.t * 4) > -0.2) {
      text(ctx, 'PRESS ENTER TO LIGHT THE LAMP', 640, 530, 22, PALETTE.ember, 'center', 900);
    }
    if (w.best > 0) text(ctx, `BEST SCORE ${fmt(w.best)}`, 640, 566, 15, PALETTE.dim, 'center', 700);
  }

  function drawShop(w) {
    dim();
    text(ctx, `WAVE ${w.wave} CLEARED`, 640, 150, 34, PALETTE.ember, 'center', 900);
    text(ctx, `NEXT WAVE IN ${Math.ceil(w.shopTimer)}s   ·   YOUR EMBERS: ${w.embers}`, 640, 184, 17, PALETTE.ink, 'center', 700);
    const cw = 210;
    const ch = 150;
    const gap = 16;
    const total = SHOP.length * cw + (SHOP.length - 1) * gap;
    let x = (VIEW.w - total) / 2;
    const y = 220;
    SHOP.forEach((item) => {
      const owned = w.shopBought[item.id] || 0;
      const afford = w.embers >= item.cost && owned < item.max;
      ctx.fillStyle = afford ? 'rgba(29, 111, 106, 0.9)' : PALETTE.panel;
      rr(ctx, x, y, cw, ch, 12);
      ctx.fill();
      ctx.strokeStyle = afford ? PALETTE.ember : PALETTE.panelEdge;
      ctx.lineWidth = afford ? 2 : 1;
      rr(ctx, x, y, cw, ch, 12);
      ctx.stroke();
      text(ctx, `[${item.key}]`, x + cw / 2, y + 28, 13, PALETTE.dim, 'center', 800);
      text(ctx, item.name, x + cw / 2, y + 56, 16, afford ? PALETTE.ink : PALETTE.dim, 'center', 900);
      text(ctx, item.desc, x + cw / 2, y + 82, 11, PALETTE.dim, 'center', 600);
      text(ctx, owned > 0 ? `OWNED x${owned}` : '', x + cw / 2, y + 104, 12, '#7dff9e', 'center', 800);
      text(ctx, owned >= item.max ? 'MAXED OUT' : `${item.cost} EMBERS`, x + cw / 2, y + 132, 16, owned >= item.max ? PALETTE.dim : (afford ? PALETTE.ember : PALETTE.danger), 'center', 900);
      x += cw + gap;
    });
    text(ctx, 'Click a card or press its number — the wave starts when the timer ends.', 640, 410, 15, PALETTE.dim, 'center', 600);
    text(ctx, `SCORE ${fmt(w.score)}  ·  WAVE ${w.wave}  ·  BANISHED ${w.banished}`, 640, 442, 15, PALETTE.ink, 'center', 700);
  }

  function drawGameOver(w) {
    dim();
    const s = w.overStats || { score: 0, wave: 0, banished: 0, bestCombo: 0, embersBanked: 0, time: 0 };
    text(ctx, 'THE LIGHT GOES OUT', 640, 170, 44, '#ff8a7a', 'center', 900);
    text(ctx, 'The last window darkens. The tide takes the island.', 640, 208, 17, PALETTE.dim, 'center', 600);
    const box = { x: 430, y: 238, w: 420, h: 218 };
    ctx.fillStyle = PALETTE.panel;
    rr(ctx, box.x, box.y, box.w, box.h, 14);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    rr(ctx, box.x, box.y, box.w, box.h, 14);
    ctx.stroke();
    text(ctx, 'FINAL SCORE', 640, 276, 14, PALETTE.dim, 'center', 800);
    text(ctx, fmt(s.score), 640, 322, 48, PALETTE.amber, 'center', 900);
    const rows = [
      [`WAVES SURVIVED`, String(s.wave)],
      [`WISPS BANISHED`, String(s.banished)],
      [`BEST COMBO`, `x${s.bestCombo}`],
      [`EMBERS BANKED`, String(s.embersBanked)],
      [`TIME AFLOAT`, `${s.time.toFixed(0)}s`],
    ];
    rows.forEach((r, i) => {
      const ry = 356 + i * 22;
      text(ctx, r[0], 470, ry, 13, PALETTE.dim, 'left', 700);
      text(ctx, r[1], 810, ry, 13, PALETTE.ink, 'right', 800);
    });
    if (s.score >= w.best && s.score > 0) {
      text(ctx, 'NEW BEST SCORE!', 640, 486, 18, '#7dff9e', 'center', 900);
    } else if (w.best > 0) {
      text(ctx, `BEST SCORE ${fmt(w.best)}`, 640, 486, 15, PALETTE.dim, 'center', 700);
    }
    if (Math.sin(w.t * 4) > -0.2) {
      text(ctx, 'PRESS R TO LIGHT THE LAMP AGAIN', 640, 528, 20, PALETTE.ember, 'center', 900);
    }
  }

  function drawPaused(w) {
    dim();
    text(ctx, 'PAUSED', 640, 330, 44, PALETTE.ink, 'center', 900);
    text(ctx, 'Press P to keep the lamp lit', 640, 372, 16, PALETTE.dim, 'center', 600);
  }

  // ------------------------------------------------------------ frame

  function draw(w, particles, floaters, beamHalf) {
    const t = w.t;
    ctx.save();
    if (w.shake > 0) {
      const s = w.shake * 14;
      ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
    }
    ctx.clearRect(0, 0, VIEW.w, VIEW.h);
    ctx.fillStyle = PALETTE.seaDeep;
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    drawSea(w, t);
    drawIsland(w, t);
    // Embers under the beam, foes over them.
    for (const e of w.embersList) drawEmber(e, t);
    drawLighthouse(w, t);
    for (const f of w.foes) drawFoe(f, t);
    // Beam before the keeper so the lantern sits on top of it.
    const beamW = { ...w, beamHalf };
    drawBeam(beamW, t);
    drawKeeper(w, t);
    drawParticles(particles);
    drawFloaters(floaters);
    // Vignette when the flame is in danger.
    if (w.danger && w.state === 'play') {
      const vg = ctx.createRadialGradient(640, 386, 260, 640, 386, 720);
      vg.addColorStop(0, 'rgba(255, 60, 60, 0)');
      vg.addColorStop(1, `rgba(255, 60, 60, ${0.22 + Math.sin(t * 6) * 0.08})`);
      ctx.fillStyle = vg;
      ctx.fillRect(0, PLAY_TOP, VIEW.w, PLAY_BOTTOM - PLAY_TOP);
    }
    ctx.restore();
    drawObjectives(w);
    drawRadar(w);
    drawMeters(w);
    drawPowerups(w);
    drawTopBar(w, t);
    drawBottomBar(w);
    if (w.state === 'title') drawTitle(w);
    if (w.state === 'shop') drawShop(w);
    if (w.state === 'over') drawGameOver(w);
    if (w.state === 'paused') drawPaused(w);
  }

  return { draw, fmt };
}
