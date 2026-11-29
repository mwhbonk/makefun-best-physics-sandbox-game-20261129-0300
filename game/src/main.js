// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between play and pause; challenges are
// checked every frame while the world runs.
//
// ?shot=cover|flight|bridge|build (with &seed=N) stages that scene instead of
// running the loop, paints it twice and sets window.__shotReady for a screenshot.

import { STEP, explode, stepPhysics } from './physics.js';
import { createGame, clearWorld } from './world.js';
import { createRenderer } from './render.js';
import { attachInput, setStatus, updateScoreBox } from './input.js';
import { checkChallenge, setupChallenge } from './challenges.js';
import { stageShot } from './shots.js';
import { playBoom, playCrack, playThud } from './audio.js';

/** The longest frame the loop catches up on; a longer stall is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 1;

const canvas = document.getElementById('game');
const status = document.getElementById('status');

function runShot(name) {
  const game = stageShot(name, seed);
  const renderer = createRenderer(canvas);
  const select = document.getElementById('challenge');
  if (select) select.value = game.challenge; // the shot's challenge, not Free Build
  let painted = 0;
  function paint() {
    renderer.draw(game);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
  setStatus(game, game.message);
  updateScoreBox(game);
}

function runGame() {
  const game = createGame();
  game.drive = 0;
  const renderer = createRenderer(canvas);
  setupChallenge(game, 'free');
  setStatus(game, game.message);
  updateScoreBox(game);

  const hooks = {
    togglePause() {
      game.paused = !game.paused;
      const btn = document.getElementById('btnPause');
      if (btn) btn.querySelector('.lbl').textContent = game.paused ? 'Play' : 'Pause';
      setStatus(game, game.paused ? 'Paused — build in peace, Space to resume.' : 'Running — watch it hold… or fall.');
    },
    clear() {
      clearWorld(game);
      setupChallenge(game, game.challenge);
      setStatus(game, game.message);
      updateScoreBox(game);
    },
    flipGravity() {
      game.gravityFlipped = !game.gravityFlipped;
      game.world.gravity = game.gravityFlipped ? -1400 : 1400;
      setStatus(game, game.gravityFlipped ? 'Gravity flipped — everything falls UP now.' : 'Gravity normal again.');
    },
    setChallenge(id) {
      setupChallenge(game, id);
      setStatus(game, game.message);
      updateScoreBox(game);
    },
  };
  attachInput(canvas, game, hooks);

  let accumulator = 0;
  let last = performance.now();
  let best = readBest();

  function frame(now) {
    requestAnimationFrame(frame);
    const elapsed = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    if (!game.paused) {
      accumulator += elapsed;
      while (accumulator >= STEP) {
        accumulator -= STEP;
        // Drive: A/D spins every wheel with a motor; the cart drives itself.
        for (const c of game.world.circles) {
          if (c.kind === 'wheel' && game.drive) c.motor = game.drive * 30;
        }
        // Bombs tick down, then go off.
        for (const c of [...game.world.circles]) {
          if (c.kind === 'bomb' && c.lit) {
            c.fuse -= STEP;
            if (c.fuse <= 0) {
              explode(game.world, c.p.x, c.p.y);
              game.world.circles = game.world.circles.filter((o) => o !== c);
              game.world.points = game.world.points.filter((p) => p !== c.p);
              playBoom();
            }
          }
        }
        const broke = stepPhysics(game.world, STEP);
        if (broke.length) playCrack();
        checkChallenge(game, STEP);
        if (game.won && game.score > best) {
          best = game.score;
          saveBest(best);
        }
      }
    }
    renderer.draw(game);
    // A hard landing thud when a ball or crate hits the ground fast.
    for (const c of game.world.circles) {
      const vy = c.p.y - c.p.py;
      if (vy > 14 && c.p.y + c.r >= 618) playThud();
    }
    status.textContent = game.message;
  }
  requestAnimationFrame(frame);
}

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem('tumbleworks-best') ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem('tumbleworks-best', String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

if (shot) runShot(shot);
else runGame();
