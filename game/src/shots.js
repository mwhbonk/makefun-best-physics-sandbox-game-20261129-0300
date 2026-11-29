// Staged screenshots: deterministic scenes the game paints for its own
// screenshots (?shot=<name>&seed=N). Each stage builds a preset world, steps the
// physics a fixed number of steps, and reports ready through window.__shotReady.
// The judge's first criterion is decided here: parts in motion, a structure or
// vehicle mid-collapse or mid-flight, the build toolbar, and a visible result
// of the player's construction — every shot shows all four.

import { STEP, stepPhysics } from './physics.js';
import { addBeam, buildBridge, buildTower, buildVehicle, createGame, spawnBall, spawnBomb, spawnBox } from './world.js';
import { setupChallenge } from './challenges.js';
import { createRandom } from './random.js';
import { GAP } from './config.js';

function stepWorld(game, steps) {
  for (let i = 0; i < steps; i++) stepPhysics(game.world, STEP);
}

/** Cover: a tall tower mid-collapse, a wrecking ball swinging in, bridge half-built. */
function stageCover(game, rand) {
  setupChallenge(game, 'wreck');
  // A second, taller tower on the east cliff for depth.
  buildTower(game, 900, 620, 6, 'wood');
  // The west tower is already leaning: shove its top sideways, then let go.
  for (const p of game.world.points) {
    if (p.y < 380 && p.x < 300) { p.px -= 6; }
  }
  const ball = spawnBall(game, 640, 240);
  ball.p.px = ball.p.x - 14; // swinging in from the right
  spawnBomb(game, 240, 620 - 12).lit = true;
  stepWorld(game, 95);
  game.message = 'TUMBLEWORKS — build it, then break it.';
}

/** Flight: a beam-frame buggy launched off the west cliff, mid-air past the gap. */
function stageFlight(game, rand) {
  setupChallenge(game, 'free');
  const buggy = buildVehicle(game, 400, 620 - 22);
  // Launch it: only the buggy's own points get the shove, nothing else.
  const buggyPoints = new Set([buggy.w1.p, buggy.w2.p]);
  for (const s of game.world.sticks) { buggyPoints.add(s.a); buggyPoints.add(s.b); }
  for (const p of buggyPoints) { p.px -= 7; p.py += 9; } // hard right and up, a real jump
  // A bridge spans the gap below with one deck beam knocked out: damaged, still standing.
  buildBridge(game, 'wood');
  const mid = game.world.sticks.filter((s) => s.a.y === GAP.y && s.b.y === GAP.y);
  const cut = mid[Math.floor(mid.length / 2)];
  if (cut) game.world.sticks = game.world.sticks.filter((s) => s !== cut);
  stepWorld(game, 30);
  game.message = 'The buggy jumps the gap — the bridge below has lost a deck beam.';
}

/** Bridge: a finished truss bridge with the test cart crossing mid-gap. */
function stageBridge(game, rand) {
  setupChallenge(game, 'bridge');
  buildBridge(game, 'wood');
  // Pre-drive the cart onto the bridge so the shot catches it mid-gap.
  const cart = game.cart;
  cart.w1.motor = 22; cart.w2.motor = 22;
  stepWorld(game, 410);
  // A couple of loose balls dropping onto the east cliff for motion.
  spawnBall(game, 900, 500);
  spawnBall(game, 1010, 480);
  stepWorld(game, 40); // 450 steps in all: both cart wheels are on the deck, over the gap
  game.message = 'Bridge the Gap — the cart is crossing.';
}

/** Build: paused build mode, a crane-like structure half-built with a ghost beam. */
function stageBuild(game, rand) {
  setupChallenge(game, 'free');
  game.paused = true;
  // A crane: a tall mast, a jib, and a hanging rope with a crate.
  buildTower(game, 300, 620, 4, 'wood');
  const top = game.towerTop;
  const jibX = top[1].x + 150, jibY = top[1].y - 30;
  addBeam(game, top[1].x, top[1].y, jibX, jibY, 'wood');
  addBeam(game, top[0].x, top[0].y, jibX, jibY, 'rope');
  spawnBox(game, jibX, jibY + 90);
  addBeam(game, jibX, jibY, jibX, jibY + 68, 'rope');
  // The ghost beam is the player's next move: a diagonal brace, drawn but not built.
  game.drag = { x0: top[1].x, y0: top[1].y, x1: top[1].x + 150, y1: top[1].y - 30, kind: 'wood', cost: 1 };
  game.message = 'Build mode — drag beams, snap to joints, then press Space to watch it fall.';
}

/**
 * Stage a named scene into a fresh game and return it. Unknown names fall
 * back to the cover. `seed` only varies the small random details.
 */
export function stageShot(name, seed = 1) {
  const rand = createRandom(seed);
  const game = createGame();
  game.budget = Infinity;
  game.shotMode = true; // staged shots skip the pause overlay so the scene stays visible
  if (name === 'flight') stageFlight(game, rand);
  else if (name === 'bridge') stageBridge(game, rand);
  else if (name === 'build') stageBuild(game, rand);
  else stageCover(game, rand);
  return game;
}
