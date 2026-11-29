// Challenges: goals beyond free play. Each one sets up the world, watches one
// win condition every frame, and awards stars from the cost par. Free Build
// never wins — it is the sandbox itself.

import { BUDGETS, PARS, STAR_LINE_Y, TARGET_RING } from './config.js';
import { buildCart, buildTower, clearWorld } from './world.js';
import { playWin } from './audio.js';

export const CHALLENGES = {
  free: {
    title: 'Free Build',
    brief: 'No budget, no goal — build anything, then break it.',
  },
  bridge: {
    title: 'Bridge the Gap',
    brief: 'Span the gap so the test cart can drive across. Triangles hold; flat decks sag.',
  },
  tower: {
    title: 'Sky Tower',
    brief: 'Build past the star line and hold it there for 3 seconds. Wide base, light top.',
  },
  wreck: {
    title: 'Wrecking Day',
    brief: 'A tower is standing. Flatten it with balls and bombs — 8 cost to spend.',
  },
  target: {
    title: 'Ring Shot',
    brief: 'Land a ball inside the red ring and keep it there for 1 second.',
  },
};

/** Set up a fresh world for a challenge and reset its budget and score. */
export function setupChallenge(game, id) {
  clearWorld(game);
  game.challenge = id;
  game.budget = BUDGETS[id];
  game.spent = 0;
  game.stars = 0;
  game.won = false;
  game.winTimer = 0;
  const brief = CHALLENGES[id]?.brief ?? '';
  if (id === 'bridge') {
    buildCart(game, 120, 620 - 22);
    game.message = `${brief} The cart is waiting on the west cliff.`;
  } else if (id === 'tower') {
    game.message = `${brief} Budget ${BUDGETS.tower} cost.`;
  } else if (id === 'wreck') {
    buildTower(game, 180, 620, 5, 'wood');
    game.message = `${brief} The tower is up. Knock it flat.`;
  } else if (id === 'target') {
    game.message = `${brief} Budget ${BUDGETS.target} cost — balls cost 2.`;
  } else {
    game.message = brief;
  }
  return game.message;
}

/** Stars from cost: at or under par is 3, under double par is 2, otherwise 1. */
export function starsFor(id, spent) {
  const par = PARS[id];
  if (!par) return 0;
  if (spent <= par) return 3;
  if (spent <= par * 2) return 2;
  return 1;
}

function awardWin(game) {
  if (game.won) return;
  game.won = true;
  game.stars = starsFor(game.challenge, game.spent);
  game.score += game.stars * 100;
  playWin();
  game.message = `🏆 ${CHALLENGES[game.challenge].title} complete — ${game.stars} star${game.stars === 1 ? '' : 's'}!`;
}

/**
 * Check the win condition. `dt` is the frame step; some wins need the state to
 * hold for a while (a tower that stands, a ball that stays in the ring).
 */
export function checkChallenge(game, dt) {
  if (game.won || game.challenge === 'free') return;
  const world = game.world;
  if (game.challenge === 'bridge') {
    const cart = game.cart;
    if (!cart) return;
    // The cart wins when a wheel stands on the east cliff.
    for (const w of [cart.w1, cart.w2]) {
      if (w.p.x > 780 && w.p.y < 640 && w.p.y > 560) { awardWin(game); return; }
    }
    // Driving the cart: it wants to go right the whole time.
    cart.w1.motor = 22; cart.w2.motor = 22;
    if (cart.w1.p.y > 690 || cart.w2.p.y > 690) {
      game.message = 'The cart fell in the pit — rebuild the bridge stronger and try again.';
    }
  } else if (game.challenge === 'tower') {
    let top = Infinity;
    for (const p of world.points) top = Math.min(top, p.y);
    if (top < STAR_LINE_Y) {
      game.winTimer += dt;
      if (game.winTimer > 3) awardWin(game);
    } else {
      game.winTimer = 0;
    }
  } else if (game.challenge === 'wreck') {
    let top = Infinity;
    for (const p of world.points) top = Math.min(top, p.y);
    // The tower starts at y 300 (5 stories from 620); flat means nothing above 540.
    if (world.points.length === 0 || top > 540) {
      game.winTimer += dt;
      if (game.winTimer > 1) awardWin(game);
    } else {
      game.winTimer = 0;
    }
  } else if (game.challenge === 'target') {
    let inside = false;
    for (const c of world.circles) {
      if (c.kind === 'ball' && Math.hypot(c.p.x - TARGET_RING.x, c.p.y - TARGET_RING.y) < TARGET_RING.r - 6) {
        inside = true;
        break;
      }
    }
    if (inside) {
      game.winTimer += dt;
      if (game.winTimer > 1) awardWin(game);
    } else {
      game.winTimer = 0;
    }
  }
}
