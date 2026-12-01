// Emberkeeper — boot, frame loop and screenshot modes.
// One job: wire input, world and render together, run the loop, and
// offer the ?shot= modes the maker uses to take real renders of the game:
//   ?shot=start  title screen
//   ?shot=play   mid-action frame, autopilot plays then fast-forwards
//   ?shot=shop   the between-wave shop, with costs
//   ?shot=end    game over, after a genuine doomed run
// &seed=N picks the run's seed (default 1). &ff=S sets the play
// fast-forward in seconds (default 38).

import { VIEW } from './config.js';
import { makeAudio } from './audio.js';
import { makeInput } from './input.js';
import { makeWorld } from './world.js';
import { makeRenderer } from './render.js';

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || 1) || 1;
const shot = params.get('shot') || '';
const ffSeconds = Number(params.get('ff') || 38) || 38;

const canvas = document.getElementById('game');
canvas.width = VIEW.w;
canvas.height = VIEW.h;

const audio = makeAudio();
const input = makeInput(canvas);
const game = makeWorld(seed, audio);
const { world } = game;
const renderer = makeRenderer(canvas);

// Surface any runtime error into the page so a headless run can see it.
window.addEventListener('error', (e) => {
  const el = document.getElementById('err');
  if (el) el.textContent = `ERROR: ${e.message} @ ${e.filename}:${e.lineno}`;
});

// First gesture unlocks sound (and, in the browser, starts the music).
window.addEventListener('pointerdown', () => audio.unlock(), { once: true });
window.addEventListener('keydown', () => audio.unlock(), { once: true });

function renderFrame() {
  renderer.draw(world, game.particles, game.floaters, game.beamHalfAngle());
}

function stepFrame(dt) {
  game.step(dt, input);
  input.endFrame();
}

// Fast-forward the simulation without rendering: the autopilot plays
// while the clock runs at a fixed step. Returns after `seconds` of
// game time, or earlier when `stopWhen` says so.
function fastForward(seconds, stopWhen) {
  const dt = 1 / 60;
  const steps = Math.min(Math.floor(seconds / dt), 60 * 600);
  for (let i = 0; i < steps; i++) {
    stepFrame(dt);
    if (stopWhen && stopWhen()) break;
  }
}

function takeShot() {
  if (shot === 'start') {
    // Title screen as-is.
  } else if (shot === 'play') {
    world.autopilot = true;
    game.startRun();
    fastForward(ffSeconds);
    // If the autopilot already cleared wave 1 into the shop, step back
    // into play so the cover is action, not a menu.
    if (world.state === 'shop') {
      game.startWave(world.wave + 1);
      fastForward(6);
    }
  } else if (shot === 'shop') {
    world.autopilot = true;
    game.startRun();
    // Stop at the first shop where the keeper can actually afford a
    // choice, so the frame shows a decision, not five greyed cards.
    fastForward(400, () => world.state === 'shop' && world.embers >= 15);
  } else if (shot === 'end') {
    world.autopilot = true;
    game.startRun();
    // Play well first so the game over shows a real final score, then
    // stand down and let the gloom take the flame for real.
    fastForward(40);
    world.doomed = true;
    fastForward(260, () => world.state === 'over');
    if (world.state !== 'over') {
      // A doomed run should always end; if it somehow did not, leave
      // the frame as the genuine state it reached.
      world.doomed = false;
    }
  }
  renderFrame();
  // Freeze the simulation on this exact frame: the loop keeps painting
  // it, but the world no longer advances, so a screenshot captures
  // precisely the state the fast-forward reached.
  frozen = true;
  let minD = 9999;
  for (const f of world.foes) minD = Math.min(minD, Math.hypot(f.x - 640, f.y - 386));
  const diag = `shot=${shot || 'none'} state=${world.state} wave=${world.wave} score=${world.score} frame=${world.frame} lives=${world.lives} banished=${world.banished} foes=${world.foes.length} minD=${Math.round(minD)} kx=${Math.round(world.keeper.x)} ky=${Math.round(world.keeper.y)} beam=${world.beamOn} fuel=${Math.round(world.fuel)} embers=${world.embers}`;
  document.title = `EMBERKEEPER ${diag}`;
  const el = document.getElementById('err');
  if (el && !el.textContent) el.textContent = `OK ${diag}`;
}

let frozen = false;

if (shot) {
  takeShot();
  // Keep painting the frozen frame so a screenshot always catches it.
  requestAnimationFrame(loop);
} else {
  requestAnimationFrame(loop);
}

let last = performance.now();
let fpsAcc = 0;
let fpsN = 0;
let fpsT = 0;

function loop(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
  last = now;
  fpsAcc += 1 / dt;
  fpsN++;
  fpsT += dt;
  if (fpsT >= 0.5) {
    world.fps = Math.round(fpsAcc / fpsN);
    fpsAcc = 0;
    fpsN = 0;
    fpsT = 0;
  }
  if (!frozen) stepFrame(dt);
  renderFrame();
  requestAnimationFrame(loop);
}
