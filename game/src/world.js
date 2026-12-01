// Emberkeeper — the game itself: state, waves, scoring, shop, lives.
// One job: own the rules. Render reads this state; input writes into it
// through step(); nothing here touches the canvas.

import {
  VIEW, ISLAND, WALK, KEEPER, LIVES, FOE, EMBER, SHOP, SHOP_SECONDS,
  OBJECTIVES, COMBO_WINDOW, BRAVE_MULT, BRAVE_R, comboMult, waveRecipe,
} from './config.js';
import { makeRng } from './random.js';
import { spawnFoe, stepFoe, spawnEmber, stepEmber, makeParticles, makeFloaters } from './entities.js';

export function makeWorld(seed, audio) {
  const rng = makeRng(seed);
  const particles = makeParticles();
  const floaters = makeFloaters();

  const world = {
    seed,
    state: 'title', // title | play | shop | over | paused
    t: 0, // seconds since the run started
    frame: 0,
    fps: 60,
    wave: 0,
    score: 0,
    lives: LIVES,
    embers: 0, // banked currency, spent in the shop
    embersBanked: 0, // lifetime collected, for the objective
    banished: 0, // lifetime wisps banished
    combo: 0,
    comboTimer: 0,
    bestCombo: 0,
    fuel: KEEPER.fuelMax,
    fuelMax: KEEPER.fuelMax,
    surge: 0,
    beamOn: false,
    beamAngle: -Math.PI / 2,
    wideStacks: 0,
    magnetUntil: 0,
    shopTimer: 0,
    shopBought: {},
    waveSpawned: 0,
    waveTotal: 0,
    waveBanished: 0,
    brutesSpawned: 0,
    splittersSpawned: 0,
    waveHurt: false, // a window lost this wave (clean-wave objective)
    spawnTimer: 0,
    burstTimer: 0,
    objectives: OBJECTIVES.map((o) => ({ ...o, done: false, progress: 0 })),
    foes: [],
    embersList: [],
    keeper: { x: ISLAND.x, y: ISLAND.y + 250, angle: -Math.PI / 2 },
    danger: false, // a foe is inside the danger ring
    shake: 0,
    best: 0,
    overStats: null,
    // The autopilot (demo mode + screenshots) drives this, never the player.
    autopilot: false,
    doomed: false,
    autoTarget: null,
  };

  try {
    world.best = Number(window.localStorage.getItem('emberkeeper.best') || 0) || 0;
  } catch { world.best = 0; }

  function saveBest() {
    if (world.score > world.best) {
      world.best = world.score;
      try { window.localStorage.setItem('emberkeeper.best', String(world.best)); } catch {}
    }
  }

  // ------------------------------------------------------------ waves

  function startWave(n) {
    const recipe = waveRecipe(n);
    world.wave = n;
    world.waveTotal = recipe.total;
    world.waveSpawned = 0;
    world.waveBanished = 0;
    world.waveHurt = false;
    world.spawnTimer = 0.4;
    world.burstTimer = recipe.burstEvery || 0;
    world.brutesSpawned = 0;
    world.splittersSpawned = 0;
    world.recipe = recipe;
    world.state = 'play';
    audio.waveHorn();
    floaters.add(ISLAND.x, ISLAND.y - 170, `WAVE ${n}`, '#ffd166', true);
  }

  function pickKind(recipe) {
    const r = rng.next();
    let bruteLeft = recipe.brutes - world.brutesSpawned;
    let splitLeft = recipe.splitters - world.splittersSpawned;
    if (bruteLeft > 0 && r < 0.08) { world.brutesSpawned++; return 'brute'; }
    if (splitLeft > 0 && r < 0.2) { world.splittersSpawned++; return 'splitter'; }
    if (r < recipe.skitterShare) return 'skitter';
    return 'wisp';
  }

  function spawnOne() {
    const kind = pickKind(world.recipe);
    world.foes.push(spawnFoe(kind, rng, world.recipe.speed));
    world.waveSpawned++;
  }

  function spawnBurst() {
    for (let i = 0; i < 5; i++) {
      const a = rng.angle();
      const r = 560;
      world.foes.push(spawnFoe('wisp', rng, world.recipe.speed,
        ISLAND.x + Math.cos(a) * r, ISLAND.y + Math.sin(a) * r * 0.7));
      world.waveSpawned++;
    }
    floaters.add(ISLAND.x, ISLAND.y - 200, 'GLOOM TIDE!', '#ff5a5a', true);
  }

  // ------------------------------------------------------------ scoring

  function award(foe, brave) {
    const mult = comboMult(world.combo);
    let pts = Math.round(FOE[foe.kind].score * mult * (brave ? BRAVE_MULT : 1));
    world.score += pts;
    world.banished++;
    world.waveBanished++;
    world.combo++;
    world.comboTimer = COMBO_WINDOW;
    if (world.combo > world.bestCombo) world.bestCombo = world.combo;
    const label = brave ? `+${pts} BRAVE!` : `+${pts}`;
    floaters.add(foe.x, foe.y - 14, label, brave ? '#ff9d5c' : '#eaf6ff', brave);
    particles.burst(foe.x, foe.y, '#d9f2ff', foe.kind === 'brute' ? 26 : 12, 180, 0.6, 3);
    audio.banish(world.combo);
    // Drops.
    const def = FOE[foe.kind];
    for (let i = 0; i < def.embers; i++) {
      world.embersList.push(spawnEmber(foe.x + rng.range(-10, 10), foe.y + rng.range(-10, 10), rng, world.wave));
    }
    if (foe.kind === 'splitter') {
      for (let i = 0; i < 3; i++) {
        const m = spawnFoe('mote', rng, world.recipe.speed, foe.x + rng.range(-16, 16), foe.y + rng.range(-16, 16));
        world.foes.push(m);
      }
    }
    checkObjectives();
  }

  function collectEmber(e) {
    if (e.kind === 'fool') {
      world.fuel = Math.max(0, world.fuel - EMBER.foolFuelCost);
      world.combo = 0;
      world.comboTimer = 0;
      floaters.add(e.x, e.y - 10, 'FOOL\'S EMBER! -10 FUEL', '#ff5a5a', true);
      particles.burst(e.x, e.y, '#b06fd6', 14, 140, 0.5, 3);
      audio.fool();
      return;
    }
    world.embers++;
    world.embersBanked++;
    world.score += EMBER.score;
    world.fuel = Math.min(world.fuelMax, world.fuel + EMBER.fuel);
    floaters.add(e.x, e.y - 8, `+${EMBER.score}`, '#ffd166', false);
    particles.burst(e.x, e.y, '#ffd166', 6, 90, 0.4, 2);
    audio.pickup();
    checkObjectives();
  }

  function checkObjectives() {
    for (const o of world.objectives) {
      if (o.done) continue;
      if (o.id === 'banish') o.progress = Math.min(world.banished, o.target);
      if (o.id === 'embers') o.progress = Math.min(world.embersBanked, o.target);
      if (o.progress >= o.target) {
        o.done = true;
        floaters.add(ISLAND.x, ISLAND.y - 200, `TASK DONE: ${o.label}`, '#7dff9e', true);
      }
    }
  }

  // ------------------------------------------------------------ damage

  function loseWindow(foe) {
    world.lives--;
    world.waveHurt = true;
    world.combo = 0;
    world.comboTimer = 0;
    world.shake = 0.45;
    particles.burst(ISLAND.x, ISLAND.y - 40, '#ff5a5a', 30, 260, 0.8, 4);
    particles.ring(ISLAND.x, ISLAND.y, '#ffb347', 260, 0.7);
    audio.hurt();
    // The flare scatters the nearest gloom so one breach is not a cascade.
    for (const f of world.foes) {
      const d = Math.hypot(f.x - ISLAND.x, f.y - ISLAND.y);
      if (d < 210) f.dead = true;
    }
    floaters.add(ISLAND.x, ISLAND.y - 190, 'THE FLAME FLICKERS!', '#ff5a5a', true);
    if (world.lives <= 0) endGame();
  }

  function endGame() {
    world.state = 'over';
    world.overStats = {
      score: world.score,
      wave: world.wave,
      banished: world.banished,
      bestCombo: world.bestCombo,
      embersBanked: world.embersBanked,
      time: world.t,
    };
    saveBest();
    audio.gameOver();
    audio.beamHum(false);
  }

  function burst() {
    if (world.surge < 100 || world.state !== 'play') return;
    world.surge = 0;
    world.fuel = Math.max(0, world.fuel - 10);
    world.shake = 0.3;
    particles.ring(world.keeper.x, world.keeper.y, '#ffe9a8', KEEPER.burstRadius, 0.6);
    audio.burst();
    for (const f of world.foes) {
      const d = Math.hypot(f.x - world.keeper.x, f.y - world.keeper.y);
      if (d < KEEPER.burstRadius + f.r) {
        f.hp -= KEEPER.burstDamage;
        f.flash = 0.25;
        if (f.hp <= 0 && !f.dead) {
          f.dead = true;
          award(f, d < BRAVE_R);
        }
      }
    }
  }

  // ------------------------------------------------------------ shop

  function openShop() {
    world.state = 'shop';
    world.shopTimer = SHOP_SECONDS;
    audio.shop();
  }

  function buy(item) {
    const owned = world.shopBought[item.id] || 0;
    if (owned >= item.max) { audio.denied(); return false; }
    if (world.embers < item.cost) { audio.denied(); return false; }
    world.embers -= item.cost;
    world.shopBought[item.id] = owned + 1;
    if (item.id === 'repair') world.lives = Math.min(LIVES, world.lives + 1);
    if (item.id === 'wide') world.wideStacks++;
    if (item.id === 'tank') world.fuelMax += 25;
    if (item.id === 'magnet') world.magnetUntil = world.t + 90;
    if (item.id === 'surge') world.surge = 100;
    particles.burst(world.keeper.x, world.keeper.y - 30, '#7dff9e', 16, 160, 0.6, 3);
    audio.buy();
    return true;
  }

  // ------------------------------------------------------------ keeper

  function beamHalfAngle() {
    return KEEPER.beamHalfAngle * (1 + 0.3 * world.wideStacks);
  }

  function stepKeeper(dt, input) {
    const k = world.keeper;
    const mv = input.moveVector();
    if (mv.x !== 0 || mv.y !== 0) {
      k.x += mv.x * KEEPER.speed * dt;
      k.y += mv.y * KEEPER.speed * dt;
    }
    // Keep the keeper on the walkable ring.
    const dx = k.x - ISLAND.x;
    const dy = k.y - ISLAND.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d < WALK.minR) { k.x = ISLAND.x + (dx / d) * WALK.minR; k.y = ISLAND.y + (dy / d) * WALK.minR; }
    if (d > WALK.maxR) { k.x = ISLAND.x + (dx / d) * WALK.maxR; k.y = ISLAND.y + (dy / d) * WALK.maxR; }
    k.x = Math.max(24, Math.min(VIEW.w - 24, k.x));
    k.y = Math.max(84, Math.min(684, k.y));
    // Aim: mouse when it has moved, else the nearest foe.
    if (input.mouseSeen) {
      world.beamAngle = Math.atan2(input.mouse.y - k.y, input.mouse.x - k.x);
    } else {
      const near = nearestFoe();
      if (near) world.beamAngle = Math.atan2(near.y - k.y, near.x - k.x);
    }
    k.angle = world.beamAngle;
  }

  function nearestFoe() {
    let best = null;
    let bd = Infinity;
    for (const f of world.foes) {
      if (f.dead) continue;
      const d = Math.hypot(f.x - world.keeper.x, f.y - world.keeper.y);
      if (d < bd) { bd = d; best = f; }
    }
    return best;
  }

  function stepBeam(dt) {
    const want = world.beamOn;
    const hasFuel = world.fuel > 0;
    const on = want && hasFuel && world.state === 'play';
    if (on) {
      world.fuel = Math.max(0, world.fuel - KEEPER.fuelDrain * dt);
    } else {
      world.fuel = Math.min(world.fuelMax, world.fuel + KEEPER.fuelRegen * dt);
    }
    audio.beamHum(on);
    if (!on) return;
    const k = world.keeper;
    const half = beamHalfAngle();
    let hitAny = false;
    for (const f of world.foes) {
      if (f.dead) continue;
      const dx = f.x - k.x;
      const dy = f.y - k.y;
      const d = Math.hypot(dx, dy);
      if (d > KEEPER.beamRange + f.r) continue;
      let da = Math.atan2(dy, dx) - world.beamAngle;
      while (da > Math.PI) da -= Math.PI * 2;
      while (da < -Math.PI) da += Math.PI * 2;
      if (Math.abs(da) > half + Math.atan2(f.r, Math.max(d, 1))) continue;
      f.hp -= KEEPER.beamDps * dt;
      f.flash = 0.08;
      hitAny = true;
      if (f.hp <= 0) {
        f.dead = true;
        const brave = Math.hypot(f.x - ISLAND.x, f.y - ISLAND.y) < BRAVE_R;
        award(f, brave);
      }
    }
    if (hitAny) world.surge = Math.min(100, world.surge + KEEPER.surgeGain * dt);
  }

  // ------------------------------------------------------------ autopilot

  let lastDt = 1 / 60;

  function autopilot(input) {
    // The demo driver: plays the game well enough to fill a screenshot
    // with action. It never runs for a human player. It locks onto one
    // foe until it dies (a lock that changed every frame made the keeper
    // orbit and never shoot), stands on the flame side of it, and sweeps
    // up golden embers whenever the flame is not in immediate danger.
    const k = world.keeper;
    const foes = world.foes.filter((f) => !f.dead);
    if (world.state === 'shop') {
      // Buy the cheapest useful thing, then wait the shop out.
      if (world.shopTimer > 9) {
        const order = ['repair', 'wide', 'tank', 'magnet', 'surge'];
        for (const id of order) {
          const item = SHOP.find((s) => s.id === id);
          if ((world.shopBought[id] || 0) < item.max && world.embers >= item.cost) {
            if (id === 'repair' && world.lives >= LIVES) continue;
            buy(item);
            break;
          }
        }
      }
      return;
    }
    if (world.state !== 'play') return;
    if (world.doomed) {
      world.beamOn = false;
      return;
    }
    // Danger check: the closest foe to the flame, in pixels.
    let dangerD = Infinity;
    for (const f of foes) {
      dangerD = Math.min(dangerD, Math.hypot(f.x - ISLAND.x, f.y - ISLAND.y));
    }
    // Ember detour: when nothing threatens the flame soon, sweep up the
    // nearest golden ember instead of standing idle.
    if (dangerD > 330) {
      let e = null;
      let be = Infinity;
      for (const em of world.embersList) {
        if (em.kind !== 'ember') continue;
        const d = Math.hypot(em.x - k.x, em.y - k.y);
        if (d < be) { be = d; e = em; }
      }
      if (e && be > 40) {
        moveKeeperToward(e.x, e.y);
        world.beamOn = false;
        return;
      }
    }
    // Target lock: keep the current target until it dies; switch only
    // when another foe is clearly closer to the flame.
    let target = foes.find((f) => f.id === world.autoTarget) || null;
    let targetD = target ? Math.hypot(target.x - ISLAND.x, target.y - ISLAND.y) : Infinity;
    for (const f of foes) {
      const d = Math.hypot(f.x - ISLAND.x, f.y - ISLAND.y);
      if (d < targetD - 80) { target = f; targetD = d; }
    }
    world.autoTarget = target ? target.id : null;
    if (!target) {
      world.beamOn = false;
      return;
    }
    // Stand 200px from the target on its flame side, so the beam lane is
    // short and the keeper is between the foe and the flame.
    const tx = target.x;
    const ty = target.y;
    const fx = ISLAND.x - tx;
    const fy = ISLAND.y - ty;
    const fd = Math.hypot(fx, fy) || 1;
    const px = tx + (fx / fd) * 200;
    const py = ty + (fy / fd) * 200;
    moveKeeperToward(px, py);
    world.beamAngle = Math.atan2(ty - k.y, tx - k.x);
    const dist = Math.hypot(tx - k.x, ty - k.y);
    world.beamOn = dist < KEEPER.beamRange * 0.95;
    if (world.surge >= 100) {
      let near = 0;
      for (const f of foes) {
        if (Math.hypot(f.x - k.x, f.y - k.y) < KEEPER.burstRadius) near++;
      }
      if (near >= 5) burst();
    }
  }

  // Move the keeper toward a point at full speed, then keep it on the
  // walkable ring. Shared by the autopilot's chase and ember detours.
  function moveKeeperToward(x, y) {
    const k = world.keeper;
    const dx = x - k.x;
    const dy = y - k.y;
    const d = Math.hypot(dx, dy);
    if (d > 10) {
      k.x += (dx / d) * KEEPER.speed * lastDt;
      k.y += (dy / d) * KEEPER.speed * lastDt;
    }
    const rx = k.x - ISLAND.x;
    const ry = k.y - ISLAND.y;
    const rd = Math.hypot(rx, ry) || 1;
    if (rd < WALK.minR) { k.x = ISLAND.x + (rx / rd) * WALK.minR; k.y = ISLAND.y + (ry / rd) * WALK.minR; }
    if (rd > WALK.maxR) { k.x = ISLAND.x + (rx / rd) * WALK.maxR; k.y = ISLAND.y + (ry / rd) * WALK.maxR; }
  }

  // ------------------------------------------------------------ main step

  function step(dt, input) {
    lastDt = dt;
    world.t += dt;
    world.frame++;
    if (world.shake > 0) world.shake = Math.max(0, world.shake - dt);
    if (world.comboTimer > 0) {
      world.comboTimer -= dt;
      if (world.comboTimer <= 0) world.combo = 0;
    }
    particles.step(dt);
    floaters.step(dt);

    if (world.state === 'title') {
      if (input.wasPressed('Enter') || input.wasPressed(' ')) startRun();
      return;
    }
    if (world.state === 'over') {
      if (input.wasPressed('r') || input.wasPressed('Enter')) startRun();
      return;
    }
    if (world.state === 'paused') {
      if (input.wasPressed('p') || input.wasPressed('Escape')) world.state = 'play';
      return;
    }

    if (input.wasPressed('p') || input.wasPressed('Escape')) { world.state = 'paused'; return; }
    if (input.wasPressed('m')) audio.toggleMute();

    if (world.autopilot) autopilot(input);

    if (world.state === 'shop') {
      world.shopTimer -= dt;
      // Shop hotkeys.
      for (const item of SHOP) {
        if (input.wasPressed(item.key)) buy(item);
      }
      if (world.shopTimer <= 0) startWave(world.wave + 1);
      // Embers still drift and fade in the shop.
      for (const e of world.embersList) stepEmber(e, dt, false);
      world.embersList = world.embersList.filter((e) => e.age < e.life);
      return;
    }

    if (world.state !== 'play') return;

    // Player control (ignored while the autopilot drives).
    if (!world.autopilot) {
      stepKeeper(dt, input);
      world.beamOn = input.beamHeld;
      if (input.wasPressed('e') || input.wasPressed('burst')) burst();
    } else {
      // Autopilot sets beamOn itself; burst is handled inside autopilot.
      if (input.wasPressed('e') || input.wasPressed('burst')) burst();
    }

    // Spawning.
    const recipe = world.recipe;
    if (world.waveSpawned < recipe.total) {
      world.spawnTimer -= dt;
      if (world.spawnTimer <= 0) {
        spawnOne();
        world.spawnTimer = recipe.spawnEvery * rng.range(0.75, 1.25);
      }
    }
    if (recipe.burstEvery > 0 && world.waveSpawned < recipe.total) {
      world.burstTimer -= dt;
      if (world.burstTimer <= 0) {
        spawnBurst();
        world.burstTimer = recipe.burstEvery;
      }
    }

    // Foes drift, burn, and reach the flame.
    stepBeam(dt);
    world.danger = false;
    for (const f of world.foes) {
      if (f.dead) continue;
      const d = stepFoe(f, dt, world.t);
      if (d < ISLAND.dangerR) world.danger = true;
      if (d < ISLAND.flameR) {
        f.dead = true;
        loseWindow(f);
        if (world.state !== 'play') return;
      }
    }
    world.foes = world.foes.filter((f) => !f.dead);

    // Embers drift; the keeper collects them. Nearby embers are pulled
    // in a little, so a kill at arm's length still pays.
    const magnet = world.t < world.magnetUntil;
    const pr = KEEPER.pickupR * (magnet ? 3 : 1);
    for (const e of world.embersList) {
      stepEmber(e, dt, magnet);
      const dx = world.keeper.x - e.x;
      const dy = world.keeper.y - e.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < 140) {
        e.x += (dx / d) * 150 * dt;
        e.y += (dy / d) * 150 * dt;
      }
      if (d < pr + 8) {
        e.age = 99; // collected
        collectEmber(e);
      }
    }
    world.embersList = world.embersList.filter((e) => e.age < e.life);

    // Wave cleared: every foe spawned is banished or gone, none alive.
    if (world.waveSpawned >= recipe.total && world.foes.length === 0) {
      if (!world.waveHurt) {
        const o = world.objectives.find((x) => x.id === 'clean');
        if (o && !o.done) {
          o.done = true;
          o.progress = 1;
          world.score += 500;
          floaters.add(ISLAND.x, ISLAND.y - 200, 'CLEAN WAVE! +500', '#7dff9e', true);
        }
      }
      openShop();
    }
  }

  function startRun() {
    world.state = 'play';
    world.t = 0;
    world.score = 0;
    world.lives = LIVES;
    world.embers = 0;
    world.embersBanked = 0;
    world.banished = 0;
    world.combo = 0;
    world.comboTimer = 0;
    world.bestCombo = 0;
    world.fuel = KEEPER.fuelMax;
    world.fuelMax = KEEPER.fuelMax;
    world.surge = 0;
    world.wideStacks = 0;
    world.magnetUntil = 0;
    world.shopBought = {};
    world.foes = [];
    world.embersList = [];
    world.keeper.x = ISLAND.x;
    world.keeper.y = ISLAND.y + 250;
    world.overStats = null;
    world.autoTarget = null;
    world.brutesSpawned = 0;
    world.splittersSpawned = 0;
    world.objectives = OBJECTIVES.map((o) => ({ ...o, done: false, progress: 0 }));
    startWave(1);
  }

  return {
    world,
    step,
    startRun,
    startWave,
    buy,
    burst,
    beamHalfAngle,
    SHOP,
    particles,
    floaters,
  };
}
