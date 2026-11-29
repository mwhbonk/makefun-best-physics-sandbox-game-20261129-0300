// Rendering: everything the judge sees. Sky, cliffs, beams with visible stress,
// rolling wheels, dust and splinters, the challenge markers (star line, target
// ring, gap sign) and the beam being drawn. All art is drawn in code — no images.

import { MATERIALS, BEAM_MIN, BEAM_MAX } from './materials.js';
import { PALETTE, STAR_LINE_Y, TARGET_RING } from './config.js';

const BREAK_STRAIN = { wood: 0.14, steel: 0.4, rope: 0.3 };

/** Set up a fresh renderer on a canvas; returns {draw, resize}. */
export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const clouds = [
    { x: 120, y: 90, s: 1.2 }, { x: 480, y: 60, s: 0.9 }, { x: 820, y: 110, s: 1.4 },
    { x: 1080, y: 70, s: 0.8 }, { x: 640, y: 140, s: 0.7 },
  ];
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    canvas.width = Math.max(1, Math.round(rect.width * dpr));
    canvas.height = Math.max(1, Math.round(rect.height * dpr));
  }
  resize();
  window.addEventListener('resize', resize);

  function draw(game) {
    const world = game.world;
    const w = canvas.width, h = canvas.height;
    const sx = w / 1280, sy = h / 720;
    ctx.save();
    ctx.scale(sx, sy);
    drawSky(ctx, clouds, world.time);
    drawHills(ctx);
    drawGround(ctx);
    drawChallengeMarkers(ctx, game);
    drawSticks(ctx, world);
    drawCircles(ctx, world);
    drawParticles(ctx, world);
    drawGhostBeam(ctx, game);
    drawJoints(ctx, game);
    drawPausedOverlay(ctx, game);
    ctx.restore();
  }
  return { draw, resize };
}

function drawSky(ctx, clouds, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, 720);
  grad.addColorStop(0, PALETTE.skyTop);
  grad.addColorStop(1, PALETTE.skyBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1280, 720);
  // Sun with a soft halo.
  ctx.fillStyle = '#fff3b0';
  ctx.beginPath(); ctx.arc(1120, 96, 44, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255, 243, 176, 0.35)';
  ctx.beginPath(); ctx.arc(1120, 96, 70, 0, Math.PI * 2); ctx.fill();
  // Drifting clouds.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (const c of clouds) {
    const x = ((c.x + time * 6) % 1400) - 60;
    ctx.beginPath();
    ctx.ellipse(x, c.y, 52 * c.s, 18 * c.s, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 34 * c.s, c.y + 6, 36 * c.s, 14 * c.s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawHills(ctx) {
  ctx.fillStyle = PALETTE.hillFar;
  ctx.beginPath();
  ctx.moveTo(0, 620);
  ctx.bezierCurveTo(220, 520, 420, 560, 640, 620);
  ctx.bezierCurveTo(860, 540, 1080, 570, 1280, 600);
  ctx.lineTo(1280, 720); ctx.lineTo(0, 720);
  ctx.fill();
}

function drawGround(ctx) {
  // West cliff, east cliff, and the pit floor between them.
  for (const [x0, x1, y, top] of [[-200, 520, 620, true], [760, 1480, 620, true], [520, 760, 700, false]]) {
    ctx.fillStyle = PALETTE.cliff;
    ctx.fillRect(x0, y, x1 - x0, 720 - y + 20);
    ctx.fillStyle = top ? PALETTE.cliffTop : PALETTE.pit;
    ctx.fillRect(x0, y, x1 - x0, 14);
    // Grass tufts / rock speckles so the ground reads as terrain, not a bar.
    ctx.fillStyle = 'rgba(0,0,0,0.15)';
    for (let x = x0 + 12; x < x1; x += 46) {
      ctx.fillRect(x, y + 22, 10, 6);
      ctx.fillRect(x + 22, y + 44, 8, 5);
    }
  }
  // Gap warning, painted on the pit floor: down there nothing the player builds covers it.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = 'bold 14px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('⚠ GAP — BRIDGE IT', 640, 696);
}

function drawChallengeMarkers(ctx, game) {
  if (game.challenge === 'tower') {
    ctx.strokeStyle = PALETTE.star;
    ctx.setLineDash([10, 8]);
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(60, STAR_LINE_Y); ctx.lineTo(1220, STAR_LINE_Y); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = PALETTE.star;
    ctx.font = 'bold 18px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('STAR LINE — build past this height', 70, STAR_LINE_Y - 10);
  }
  if (game.challenge === 'target') {
    ctx.strokeStyle = PALETTE.ring;
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(TARGET_RING.x, TARGET_RING.y, TARGET_RING.r, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(255, 89, 100, 0.12)';
    ctx.beginPath(); ctx.arc(TARGET_RING.x, TARGET_RING.y, TARGET_RING.r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.ring;
    ctx.font = 'bold 16px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('LAND THE BALL HERE', TARGET_RING.x, TARGET_RING.y - TARGET_RING.r - 10);
  }
  if (game.challenge === 'bridge') {
    drawBanner(ctx, 'BUILD A BRIDGE — the cart must cross');
  }
  if (game.challenge === 'wreck') {
    drawBanner(ctx, 'FLATTEN THE TOWER — balls and bombs only');
  }
  if (game.won) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(340, 250, 600, 110);
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 4;
    ctx.strokeRect(340, 250, 600, 110);
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 34px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('CHALLENGE COMPLETE!', 640, 300);
    ctx.fillStyle = '#fff';
    ctx.font = '18px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText(`STARS ${game.stars}   cost ${game.spent}  —  press C to build again`, 640, 334);
  }
}

/** A challenge's one-line goal on a dark plate, so clouds drifting behind never wash it out. */
function drawBanner(ctx, text) {
  ctx.font = 'bold 16px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  const w = ctx.measureText(text).width + 28;
  ctx.fillStyle = 'rgba(16, 22, 35, 0.78)';
  ctx.fillRect(640 - w / 2, 14, w, 30);
  ctx.fillStyle = '#ffd166';
  ctx.fillText(text, 640, 35);
}

function stressColor(kind, strain) {
  const limit = BREAK_STRAIN[kind] ?? 0.2;
  const ratio = Math.min(1, Math.abs(strain) / limit);
  const mat = MATERIALS[kind] ?? MATERIALS.wood;
  if (ratio < 0.45) return mat.color;
  // Blend toward hot red as the beam nears its breaking point.
  const t = (ratio - 0.45) / 0.55;
  const from = hexToRgb(mat.color);
  return `rgb(${Math.round(from[0] + (230 - from[0]) * t)}, ${Math.round(from[1] * (1 - t * 0.75))}, ${Math.round(from[2] * (1 - t * 0.7))})`;
}

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function drawSticks(ctx, world) {
  for (const s of world.sticks) {
    const mat = MATERIALS[s.material ?? s.kind] ?? MATERIALS.wood;
    const w = mat.width;
    if (s.kind === 'rope') {
      // Rope sags: a shallow curve between its ends.
      const mx = (s.a.x + s.b.x) / 2, my = (s.a.y + s.b.y) / 2;
      const slack = Math.max(0, s.rest - Math.hypot(s.b.x - s.a.x, s.b.y - s.a.y));
      ctx.strokeStyle = mat.color;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(s.a.x, s.a.y);
      ctx.quadraticCurveTo(mx, my + slack * 0.5, s.b.x, s.b.y);
      ctx.stroke();
      continue;
    }
    const color = stressColor(s.material ?? s.kind, s.strain);
    const ratio = Math.min(1, Math.abs(s.strain) / (BREAK_STRAIN[s.material ?? s.kind] ?? 0.2));
    if (ratio > 0.7) {
      // Hot beams glow so the player sees the failure coming.
      ctx.strokeStyle = 'rgba(255, 80, 40, 0.45)';
      ctx.lineWidth = w + 8;
      ctx.beginPath(); ctx.moveTo(s.a.x, s.a.y); ctx.lineTo(s.b.x, s.b.y); ctx.stroke();
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(s.a.x, s.a.y); ctx.lineTo(s.b.x, s.b.y); ctx.stroke();
    // Wood grain / steel shine: a thin lighter line down the beam's middle.
    ctx.strokeStyle = mat.light;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(s.a.x, s.a.y); ctx.lineTo(s.b.x, s.b.y); ctx.stroke();
    // Bolts at both joints.
    ctx.fillStyle = mat.dark;
    for (const p of [s.a, s.b]) {
      ctx.beginPath(); ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawCircles(ctx, world) {
  for (const c of world.circles) {
    const { x, y } = c.p;
    if (c.kind === 'wheel') {
      ctx.fillStyle = '#22242a';
      ctx.beginPath(); ctx.arc(x, y, c.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x, y, c.r - 3, 0, Math.PI * 2); ctx.stroke();
      // Spokes rotate with the roll, so motion reads at a glance.
      ctx.strokeStyle = '#e8e8e8';
      ctx.lineWidth = 3;
      for (let i = 0; i < 3; i++) {
        const a = c.spin + (i * Math.PI) / 3;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(a) * (c.r - 5), y + Math.sin(a) * (c.r - 5));
        ctx.stroke();
      }
      ctx.fillStyle = '#ffd166';
      ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill();
    } else if (c.kind === 'bomb') {
      ctx.fillStyle = '#1c1c22';
      ctx.beginPath(); ctx.arc(x, y, c.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#888';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, c.r - 2, 0, Math.PI * 2); ctx.stroke();
      // Fuse with a spark while lit.
      ctx.strokeStyle = '#d9a05b';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x, y - c.r); ctx.quadraticCurveTo(x + 6, y - c.r - 10, x + 2, y - c.r - 14); ctx.stroke();
      if (c.lit) {
        ctx.fillStyle = '#ffb703';
        ctx.beginPath(); ctx.arc(x + 2, y - c.r - 15, 3 + Math.random() * 2, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 11px Verdana, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('💣', x, y + 4);
    } else {
      // Wrecking ball: dark steel with a highlight, so its weight reads.
      const grad = ctx.createRadialGradient(x - 6, y - 7, 2, x, y, c.r);
      grad.addColorStop(0, '#6b7280');
      grad.addColorStop(1, '#1f2937');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(x, y, c.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#9ca3af';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, c.r - 1, 0, Math.PI * 2); ctx.stroke();
    }
  }
}

function drawParticles(ctx, world) {
  for (const pt of world.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.max);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;
}

function drawGhostBeam(ctx, game) {
  const d = game.drag;
  if (!d) return;
  const len = Math.hypot(d.x1 - d.x0, d.y1 - d.y0);
  // Same limits the input uses, so the green/red preview never disagrees with what gets built.
  const ok = len >= BEAM_MIN && len <= BEAM_MAX;
  ctx.strokeStyle = ok ? 'rgba(80, 220, 120, 0.9)' : 'rgba(255, 70, 60, 0.9)';
  ctx.lineWidth = 7;
  ctx.setLineDash([10, 6]);
  ctx.beginPath(); ctx.moveTo(d.x0, d.y0); ctx.lineTo(d.x1, d.y1); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = ok ? '#2f9e44' : '#d6336c';
  ctx.font = 'bold 13px Verdana, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`${Math.round(len)} px ${ok ? '✓' : '✗'}`, d.x1 + 10, d.y1 - 8);
}

function drawJoints(ctx, game) {
  const j = game.hover.joint;
  if (!j || game.tool === 'grab') return;
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(j.x, j.y, 12, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.arc(j.x, j.y, 3, 0, Math.PI * 2); ctx.fill();
}

function drawPausedOverlay(ctx, game) {
  if (!game.paused || game.shotMode) return;
  ctx.fillStyle = 'rgba(10, 14, 24, 0.45)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 44px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('⏸ PAUSED — build in peace', 640, 340);
  ctx.font = '18px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('Space to resume · beams stay where you put them', 640, 376);
}
