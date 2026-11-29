// Verlet physics core: points, sticks and circles. No libraries, no network.
// One fixed step is 1/60 s. The loop runs several steps per frame when slow,
// none extra when fast, so the simulation is the same at any frame rate.

export const STEP = 1 / 60;
export const GRAVITY = 1400; // px / s^2, Earth-like at this scale
export const ITERATIONS = 5; // constraint relaxation passes per step

/** A point mass. px/py hold the previous position, so velocity is implicit. */
export function createPoint(x, y, opts = {}) {
  return {
    x, y, px: x, py: y,
    invMass: opts.pinned ? 0 : (opts.invMass ?? 1),
    radius: opts.radius ?? 0,
    pinned: !!opts.pinned,
    id: opts.id ?? 0,
  };
}

/** A distance constraint between two points. Rope pulls only; beams push and pull. */
export function createStick(a, b, kind) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  return {
    a, b, kind,
    rest: Math.hypot(dx, dy),
    strain: 0, // |current - rest| / rest, refreshed every solve; drives stress colour + breaking
    broken: false,
  };
}

/** A rolling body: one point with a radius, a spin angle and optional motor drive. */
export function createCircle(x, y, r, opts = {}) {
  const p = createPoint(x, y, opts);
  p.radius = r;
  return { p, r, spin: 0, motor: opts.motor ?? 0, kind: opts.kind ?? 'ball' };
}

/** The world: points, sticks, circles, ground segments and a particle list. */
export function createPhysics() {
  return {
    points: [],
    sticks: [],
    circles: [],
    particles: [],
    gravity: GRAVITY,
    time: 0,
    // Two cliffs with a gap between them; a shallow pit floor catches what falls through.
    grounds: [
      { x0: -200, x1: 520, y: 620 },
      { x0: 760, x1: 1480, y: 620 },
      { x0: 520, x1: 760, y: 700 },
    ],
    width: 1280,
    height: 720,
  };
}

export function addPoint(world, p) { world.points.push(p); return p; }
export function addStick(world, s) { world.sticks.push(s); return s; }
export function addCircle(world, c) { world.circles.push(c); world.points.push(c.p); return c; }

/** Verlet integration: move every free point by its velocity plus gravity. */
export function integratePoints(world, dt) {
  const g = world.gravity * dt * dt;
  for (const p of world.points) {
    if (p.invMass === 0) continue;
    const vx = (p.x - p.px) * 0.995; // air drag, tiny so towers still fall true
    const vy = (p.y - p.py) * 0.995;
    p.px = p.x; p.py = p.y;
    p.x += vx;
    p.y += vy + g;
  }
}

/** Relax every stick toward its rest length; record strain for stress + breaking. */
export function solveSticks(world) {
  for (const s of world.sticks) {
    if (s.broken) continue;
    const a = s.a, b = s.b;
    let dx = b.x - a.x, dy = b.y - a.y;
    const dist = Math.hypot(dx, dy) || 0.0001;
    const strain = (dist - s.rest) / s.rest;
    s.strain = strain;
    if (s.kind === 'rope' && strain <= 0) continue; // rope goes slack, never pushes
    const diff = (dist - s.rest) / dist;
    const w = a.invMass + b.invMass;
    if (w === 0) continue;
    const wa = a.invMass / w, wb = b.invMass / w;
    const ox = dx * diff, oy = dy * diff;
    a.x += ox * wa; a.y += oy * wa;
    b.x -= ox * wb; b.y -= oy * wb;
  }
}

/** Keep points out of the ground and inside the side walls. Circles roll on it. */
export function collideGround(world) {
  for (const p of world.points) {
    const r = p.radius || 0;
    for (const g of world.grounds) {
      if (p.x >= g.x0 - r && p.x <= g.x1 + r && p.y + r > g.y) {
        p.y = g.y - r;
        // Ground friction: kill most of the sideways slide on contact.
        const vx = p.x - p.px;
        p.px = p.x - vx * 0.55;
      }
    }
    if (p.x < r) { p.x = r; }
    if (p.x > world.width - r) { p.x = world.width - r; }
    if (p.y > world.height + 200) { p.y = world.height + 200; p.py = p.y; }
  }
  // Circles roll: spin follows horizontal travel, and a motor adds drive.
  for (const c of world.circles) {
    const vx = c.p.x - c.p.px;
    c.spin += (vx / c.r) * 0.9;
    if (c.motor !== 0) {
      c.p.px -= c.motor * STEP * STEP * 60;
      c.spin += c.motor * 0.02;
    }
  }
}

/** Circle bodies push stick endpoints apart on overlap, so balls smash structures. */
export function collideCirclesWithSticks(world) {
  for (const c of world.circles) {
    for (const s of world.sticks) {
      if (s.broken) continue;
      const ax = s.a.x, ay = s.a.y, bx = s.b.x, by = s.b.y;
      const dx = bx - ax, dy = by - ay;
      const len2 = dx * dx + dy * dy || 0.0001;
      let t = ((c.p.x - ax) * dx + (c.p.y - ay) * dy) / len2;
      t = Math.max(0, Math.min(1, t));
      const cx = ax + dx * t, cy = ay + dy * t;
      const ox = c.p.x - cx, oy = c.p.y - cy;
      const dist = Math.hypot(ox, oy) || 0.0001;
      const overlap = c.r - dist;
      if (overlap > 0) {
        const nx = ox / dist, ny = oy / dist;
        const push = overlap * 0.5;
        // Shove the nearer endpoint; the far one takes the rest through the stick.
        const w = s.a.invMass + s.b.invMass;
        if (w > 0) {
          s.a.x -= nx * push * (1 - t) * 2 * (s.a.invMass / w);
          s.a.y -= ny * push * (1 - t) * 2 * (s.a.invMass / w);
          s.b.x -= nx * push * t * 2 * (s.b.invMass / w);
          s.b.y -= ny * push * t * 2 * (s.b.invMass / w);
        }
        c.p.x += nx * push * 0.5; c.p.y += ny * push * 0.5;
      }
    }
  }
  // Circles also bounce off each other.
  for (let i = 0; i < world.circles.length; i++) {
    for (let j = i + 1; j < world.circles.length; j++) {
      const a = world.circles[i], b = world.circles[j];
      const dx = b.p.x - a.p.x, dy = b.p.y - a.p.y;
      const dist = Math.hypot(dx, dy) || 0.0001;
      const min = a.r + b.r;
      if (dist < min) {
        const nx = dx / dist, ny = dy / dist, push = (min - dist) / 2;
        a.p.x -= nx * push; a.p.y -= ny * push;
        b.p.x += nx * push; b.p.y += ny * push;
      }
    }
  }
}

/** Snap sticks whose strain passes the material limit; returns the breaks for effects. */
export function breakStressedSticks(world, limits) {
  const broke = [];
  for (const s of world.sticks) {
    if (s.broken) continue;
    const limit = limits[s.kind] ?? 0.2;
    if (Math.abs(s.strain) > limit) {
      s.broken = true;
      broke.push(s);
      spawnDebris(world, (s.a.x + s.b.x) / 2, (s.a.y + s.b.y) / 2, s.kind);
    }
  }
  if (broke.length) world.sticks = world.sticks.filter((s) => !s.broken);
  return broke;
}

/** A radial blast: shove every point in range away from the centre. */
export function explode(world, x, y, radius = 240, power = 900) {
  for (const p of world.points) {
    if (p.invMass === 0) continue;
    const dx = p.x - x, dy = p.y - y;
    const dist = Math.hypot(dx, dy) || 1;
    if (dist < radius) {
      const f = (1 - dist / radius) * power * STEP;
      p.px -= (dx / dist) * f * 0.12;
      p.py -= (dy / dist) * f * 0.12;
    }
  }
  for (let i = 0; i < 46; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 2 + Math.random() * 9;
    world.particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 3,
      life: 0.5 + Math.random() * 0.5, max: 1, size: 2 + Math.random() * 4,
      color: ['#ffb703', '#fb8500', '#ff5400', '#3a3a3a'][i % 4],
    });
  }
}

export function spawnDebris(world, x, y, kind) {
  const color = kind === 'steel' ? '#9aa5b1' : kind === 'rope' ? '#d9a05b' : '#c89b6a';
  for (let i = 0; i < 10; i++) {
    world.particles.push({
      x, y, vx: (Math.random() - 0.5) * 7, vy: -Math.random() * 5,
      life: 0.4 + Math.random() * 0.5, max: 0.9, size: 1.5 + Math.random() * 2.5, color,
    });
  }
}

/** Advance particles; dead ones are dropped. */
export function stepParticles(world, dt) {
  for (const pt of world.particles) {
    pt.life -= dt;
    pt.x += pt.vx; pt.y += pt.vy;
    pt.vy += 0.25; pt.vx *= 0.98;
  }
  world.particles = world.particles.filter((pt) => pt.life > 0);
}

/** One full physics step: integrate, relax, collide, break. */
export function stepPhysics(world, dt) {
  integratePoints(world, dt);
  for (let i = 0; i < ITERATIONS; i++) {
    solveSticks(world);
    collideGround(world);
    collideCirclesWithSticks(world);
  }
  const broke = breakStressedSticks(world, { wood: 0.14, steel: 0.4, rope: 0.3 });
  stepParticles(world, dt);
  world.time += dt;
  return broke;
}
