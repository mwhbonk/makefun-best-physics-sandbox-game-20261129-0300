// World state and builders: everything the player (or a challenge preset, or a
// staged screenshot) puts into the physics world. Points and sticks are the raw
// material; the builders below turn them into beams, crates, carts and towers.

import { createCircle, createPhysics, createPoint, createStick, addCircle, addPoint, addStick } from './physics.js';
import { BEAM_MIN, BEAM_MAX, GRID, MATERIALS, SNAP_RADIUS, SPAWNABLES } from './materials.js';
import { GAP, STAR_LINE_Y, TARGET_RING } from './config.js';

let nextId = 1;

/** A fresh game: an empty physics world plus the player's tool and challenge state. */
export function createGame() {
  return {
    world: createPhysics(),
    tool: 'wood',
    paused: false,
    gravityFlipped: false,
    challenge: 'free',
    spent: 0, // build cost spent this challenge, against its budget
    score: 0,
    stars: 0,
    won: false,
    winTimer: 0,
    message: 'Drag to build. Beams snap to joints.',
    drag: null, // {x0, y0, x1, y1, kind} while a beam is being drawn
    grab: null, // {point, savedInvMass} while a part is held
    hover: { x: 0, y: 0, joint: null },
    undoStack: [],
    cart: null, // the bridge challenge's test cart
    towerTop: null, // highest tower point, for the wreck challenge
    audio: null, // set by main.js; audio hooks are no-ops until then
  };
}

/** The nearest joint within snap radius, or null. */
export function findJoint(world, x, y) {
  let best = null, bestD = SNAP_RADIUS;
  for (const p of world.points) {
    if (p.pinned) continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) { best = p; bestD = d; }
  }
  return best;
}

export function snapToGrid(v) {
  return Math.round(v / GRID) * GRID;
}

/** A joint at (x, y): reuse a nearby one, or create a fresh point there. */
export function jointAt(world, x, y) {
  return findJoint(world, x, y) ?? addPoint(world, createPoint(snapToGrid(x), snapToGrid(y), { id: nextId++ }));
}

/**
 * Lay a beam between two points. Returns the stick, or null when the span is
 * outside the allowed length (too short to grab, too long to hold itself up).
 */
export function addBeam(game, x0, y0, x1, y1, kind) {
  const len = Math.hypot(x1 - x0, y1 - y0);
  if (len < BEAM_MIN || len > BEAM_MAX) return null;
  const world = game.world;
  const a = jointAt(world, x0, y0);
  const b = jointAt(world, x1, y1);
  if (a === b) return null;
  for (const s of world.sticks) {
    if ((s.a === a && s.b === b) || (s.a === b && s.b === a)) return null; // no doubles
  }
  const stick = addStick(world, createStick(a, b, kind));
  stick.material = kind;
  return stick;
}

/** Drop a wheel: a rolling circle the player can drive with A/D when it has a frame. */
export function spawnWheel(game, x, y) {
  const c = addCircle(game.world, createCircle(x, y, SPAWNABLES.wheel.radius, { id: nextId++, kind: 'wheel', invMass: 0.8 }));
  c.p.radius = SPAWNABLES.wheel.radius;
  return c;
}

/** Drop a wrecking ball: heavy, round, made for smashing trusses. */
export function spawnBall(game, x, y) {
  const c = addCircle(game.world, createCircle(x, y, SPAWNABLES.ball.radius, { id: nextId++, kind: 'ball', invMass: 0.35 }));
  c.p.radius = SPAWNABLES.ball.radius;
  return c;
}

/** Build a crate: four corner points braced into a rigid-ish box. */
export function spawnBox(game, x, y) {
  const world = game.world;
  const s = SPAWNABLES.box.size / 2;
  const tl = addPoint(world, createPoint(x - s, y - s, { id: nextId++ }));
  const tr = addPoint(world, createPoint(x + s, y - s, { id: nextId++ }));
  const br = addPoint(world, createPoint(x + s, y + s, { id: nextId++ }));
  const bl = addPoint(world, createPoint(x - s, y + s, { id: nextId++ }));
  for (const [a, b] of [[tl, tr], [tr, br], [br, bl], [bl, tl], [tl, br], [tr, bl]]) {
    const stick = addStick(world, createStick(a, b, 'wood'));
    stick.material = 'wood';
    stick.crate = true;
  }
  return { tl, tr, br, bl };
}

/** Plant a bomb: a circle with a short fuse. Lighting it is input's job. */
export function spawnBomb(game, x, y) {
  const c = addCircle(game.world, createCircle(x, y, SPAWNABLES.bomb.radius, { id: nextId++, kind: 'bomb', invMass: 1 }));
  c.p.radius = SPAWNABLES.bomb.radius;
  c.fuse = 1.2; // seconds until it goes off on its own
  c.lit = false;
  return c;
}

/** A test cart: two motor wheels joined by a beam frame, driven right on its own. */
export function buildCart(game, x, y) {
  const world = game.world;
  const w1 = spawnWheel(game, x, y);
  const w2 = spawnWheel(game, x + 64, y);
  w1.motor = 0; w2.motor = 0;
  const top1 = addPoint(world, createPoint(x, y - 34, { id: nextId++ }));
  const top2 = addPoint(world, createPoint(x + 64, y - 34, { id: nextId++ }));
  for (const [a, b, kind] of [[w1.p, w2.p, 'steel'], [w1.p, top1, 'steel'], [w2.p, top2, 'steel'], [top1, top2, 'steel'], [w1.p, top2, 'steel'], [w2.p, top1, 'steel']]) {
    const stick = addStick(world, createStick(a, b, kind));
    stick.material = kind;
  }
  // A little flag so the player can see which way it wants to go.
  const flag = addPoint(world, createPoint(x + 32, y - 66, { id: nextId++ }));
  const fs = addStick(world, createStick(top1, flag, 'wood'));
  fs.material = 'wood';
  game.cart = { w1, w2, x0: x };
  return game.cart;
}

/** A truss tower of `stories` triangles, standing on the west cliff. */
export function buildTower(game, x, baseY, stories, kind = 'wood') {
  const world = game.world;
  const w = 90, h = 64;
  let prev = [addPoint(world, createPoint(x, baseY, { id: nextId++ })), addPoint(world, createPoint(x + w, baseY, { id: nextId++ }))];
  let top = prev;
  for (let i = 0; i < stories; i++) {
    const y = baseY - h * (i + 1);
    const a = addPoint(world, createPoint(x, y, { id: nextId++ }));
    const b = addPoint(world, createPoint(x + w, y, { id: nextId++ }));
    for (const [p, q] of [[prev[0], a], [prev[1], b], [prev[0], b], [prev[1], a], [a, b]]) {
      const stick = addStick(world, createStick(p, q, kind));
      stick.material = kind;
    }
    prev = [a, b];
    top = prev;
  }
  game.towerTop = top;
  return top;
}

/** A wooden truss bridge across the gap, built the way a player would build it. */
export function buildBridge(game, kind = 'wood') {
  const world = game.world;
  // The deck sits exactly on the cliff tops (y 620) so nothing drops on spawn,
  // and the truss hangs BELOW it: a truss above the deck is a wall the cart's
  // wheels run into at the first diagonal and never get past.
  const y = GAP.y;
  const n = 6;
  const step = (GAP.x1 - GAP.x0) / n;
  const link = (p, q) => {
    const stick = addStick(world, createStick(p, q, kind));
    stick.material = kind;
  };
  let prevTop = null, prevBot = null;
  for (let i = 0; i <= n; i++) {
    const x = GAP.x0 + step * i;
    // The deck's end joints are pinned to the cliff edges: a real bridge is anchored.
    const pinned = i === 0 || i === n;
    const top = addPoint(world, createPoint(x, y, { id: nextId++, pinned }));
    if (pinned) top.invMass = 0;
    // The lower chord lives only over the gap: a joint under the cliff edge would
    // sit inside the rock, and the ground would shove it out and tear the truss.
    const bot = pinned ? null : addPoint(world, createPoint(x, y + 46, { id: nextId++ }));
    if (prevTop) link(prevTop, top); // deck
    if (bot) link(top, bot); // post
    if (prevBot && bot) link(prevBot, bot); // lower chord
    if (prevTop && bot) link(prevTop, bot); // diagonal down
    if (prevBot) link(prevBot, top); // diagonal up
    prevTop = top; prevBot = bot;
  }
  return true;
}

/** A beam-frame buggy with two driven wheels, for the flight screenshot and free play. */
export function buildVehicle(game, x, y) {
  const world = game.world;
  const w1 = spawnWheel(game, x, y);
  const w2 = spawnWheel(game, x + 78, y);
  w1.motor = 26; w2.motor = 26; // it drives itself, so the shot shows it mid-flight
  const t1 = addPoint(world, createPoint(x + 8, y - 40, { id: nextId++ }));
  const t2 = addPoint(world, createPoint(x + 70, y - 40, { id: nextId++ }));
  const nose = addPoint(world, createPoint(x + 96, y - 18, { id: nextId++ }));
  for (const [a, b, kind] of [[w1.p, w2.p, 'steel'], [w1.p, t1, 'wood'], [w2.p, t2, 'wood'], [t1, t2, 'wood'], [w1.p, t2, 'wood'], [w2.p, t1, 'wood'], [t2, nose, 'wood'], [w2.p, nose, 'wood']]) {
    const stick = addStick(world, createStick(a, b, kind));
    stick.material = kind;
  }
  return { w1, w2 };
}

/** Remove a stick and any point left holding nothing. */
export function eraseAt(game, x, y) {
  const world = game.world;
  let best = null, bestD = 30;
  for (const s of world.sticks) {
    const d = distToSegment(x, y, s.a.x, s.a.y, s.b.x, s.b.y);
    if (d < bestD) { best = s; bestD = d; }
  }
  if (best) {
    world.sticks = world.sticks.filter((s) => s !== best);
    pruneOrphans(world);
    return true;
  }
  for (const c of world.circles) {
    if (Math.hypot(c.p.x - x, c.p.y - y) < c.r + 8) {
      world.circles = world.circles.filter((o) => o !== c);
      world.points = world.points.filter((p) => p !== c.p);
      return true;
    }
  }
  return false;
}

export function pruneOrphans(world) {
  const used = new Set();
  for (const s of world.sticks) { used.add(s.a); used.add(s.b); }
  for (const c of world.circles) used.add(c.p);
  world.points = world.points.filter((p) => used.has(p) || p.pinned);
}

export function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1;
  const len2 = dx * dx + dy * dy || 0.0001;
  let t = ((px - x1) * dx + (py - y1) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + dx * t), py - (y1 + dy * t));
}

/** A plain snapshot of every point, stick and circle, for undo. */
export function snapshotWorld(world) {
  const ids = new Map(world.points.map((p, i) => [p, i]));
  return JSON.stringify({
    points: world.points.map((p) => [p.x, p.y, p.px, p.py, p.invMass, p.radius]),
    sticks: world.sticks.map((s) => [ids.get(s.a), ids.get(s.b), s.kind, s.material ?? s.kind, !!s.crate]),
    circles: world.circles.map((c) => [ids.get(c.p), c.r, c.kind, c.motor]),
  });
}

export function restoreWorld(game, snap) {
  const data = JSON.parse(snap);
  const world = game.world;
  world.points = data.points.map(([x, y, px, py, invMass, radius]) => {
    const p = createPoint(x, y, { id: nextId++, invMass });
    p.px = px; p.py = py; p.radius = radius;
    return p;
  });
  world.sticks = data.sticks.map(([ai, bi, kind, material, crate]) => {
    const s = createStick(world.points[ai], world.points[bi], kind);
    s.material = material; s.crate = crate;
    return s;
  });
  world.circles = data.circles.map(([pi, r, kind, motor]) => {
    const c = { p: world.points[pi], r, spin: 0, motor, kind };
    c.p.radius = r;
    return c;
  });
  game.cart = null;
  game.towerTop = null;
}

export function pushUndo(game) {
  game.undoStack.push(snapshotWorld(game.world));
  if (game.undoStack.length > 30) game.undoStack.shift();
}

export function undo(game) {
  const snap = game.undoStack.pop();
  if (!snap) return false;
  restoreWorld(game, snap);
  return true;
}

/** Clear everything the player built and re-run the challenge setup. */
export function clearWorld(game) {
  game.world = createPhysics();
  game.undoStack = [];
  game.cart = null;
  game.towerTop = null;
  game.spent = 0;
  game.won = false;
  game.winTimer = 0;
}

export { GAP, STAR_LINE_Y, TARGET_RING };
