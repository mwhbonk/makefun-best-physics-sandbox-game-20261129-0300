// Mouse and keyboard: drag to build beams, click to spawn parts, grab to move
// them, erase to remove them. All coordinates are converted to the fixed
// 1280x720 logical field, so building feels the same at any window size.

import { MATERIALS, SPAWNABLES, BEAM_MIN, BEAM_MAX } from './materials.js';
import { addBeam, eraseAt, findJoint, pushUndo, spawnBall, spawnBomb, spawnBox, spawnWheel, snapToGrid, undo } from './world.js';
import { playError, playPlace, unlockAudio } from './audio.js';

export const TOOL_KEYS = { 1: 'wood', 2: 'steel', 3: 'rope', 4: 'wheel', 5: 'ball', 6: 'box', 7: 'bomb', 8: 'grab', 9: 'erase' };
const BEAM_TOOLS = new Set(['wood', 'steel', 'rope']);

function toField(canvas, clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((clientX - rect.left) / rect.width) * 1280,
    y: ((clientY - rect.top) / rect.height) * 720,
  };
}

/** Can the player afford this tool's cost under the challenge budget? */
function afford(game, cost) {
  const budget = game.budget ?? Infinity;
  return game.spent + cost <= budget;
}

function spend(game, cost) {
  game.spent += cost;
  updateScoreBox(game);
}

export function updateScoreBox(game) {
  const box = document.getElementById('scoreBox');
  if (!box) return;
  const budget = game.budget ?? Infinity;
  const budgetText = Number.isFinite(budget) ? ` · 💰 ${game.spent}/${budget}` : '';
  box.textContent = `⭐ ${game.stars}   🧱 ${game.world.sticks.length + game.world.circles.length} parts${budgetText}`;
}

export function setStatus(game, text) {
  game.message = text;
  const el = document.getElementById('statusLine');
  if (el) el.textContent = text;
  const sr = document.getElementById('status');
  if (sr) sr.textContent = text;
}

export function setTool(game, tool) {
  game.tool = tool;
  document.querySelectorAll('.tool[data-tool]').forEach((b) => {
    b.classList.toggle('active', b.dataset.tool === tool);
  });
  const hint = {
    wood: 'Drag to lay a wood beam. It snaps to joints — triangles hold, long spans sag.',
    steel: 'Drag to lay a steel beam. Strong and heavy: use it where wood would snap.',
    rope: 'Drag to hang a rope. It pulls only — great for suspending, useless as a strut.',
    wheel: 'Click to drop a wheel. Join it to a frame with beams, then drive with A / D.',
    ball: 'Click to drop a wrecking ball. Heavy balls smash trusses on impact.',
    box: 'Click to drop a crate. Stack them, bridge with them, hide behind them.',
    bomb: 'Click to plant a bomb. It blows after a short fuse — stand clear.',
    grab: 'Drag any joint or part to move it while the world runs.',
    erase: 'Click a beam or part to remove it.',
  }[tool];
  if (hint) setStatus(game, hint);
}

/** Wire the canvas, the toolbar buttons and the keyboard to one game. */
export function attachInput(canvas, game, hooks) {
  canvas.addEventListener('pointerdown', (e) => {
    unlockAudio();
    canvas.setPointerCapture(e.pointerId);
    const { x, y } = toField(canvas, e.clientX, e.clientY);
    game.hover.x = x; game.hover.y = y;
    const tool = game.tool;
    if (BEAM_TOOLS.has(tool)) {
      const cost = MATERIALS[tool].cost;
      if (!afford(game, cost)) { setStatus(game, 'Out of budget for this challenge — erase something first.'); playError(); return; }
      const joint = findJoint(game.world, x, y);
      const sx = joint ? joint.x : snapToGrid(x);
      const sy = joint ? joint.y : snapToGrid(y);
      game.drag = { x0: sx, y0: sy, x1: x, y1: y, kind: tool, cost };
      return;
    }
    if (tool === 'grab') {
      const joint = findJoint(game.world, x, y);
      if (joint) {
        game.grab = { point: joint, saved: joint.invMass };
        joint.invMass = 0;
      }
      return;
    }
    if (tool === 'erase') {
      pushUndo(game);
      if (eraseAt(game, x, y)) { playPlace(); updateScoreBox(game); }
      else game.undoStack.pop();
      return;
    }
    const def = SPAWNABLES[tool];
    if (!def) return;
    if (!afford(game, def.cost)) { setStatus(game, 'Out of budget for this challenge — erase something first.'); playError(); return; }
    pushUndo(game);
    if (tool === 'wheel') spawnWheel(game, x, y);
    else if (tool === 'ball') spawnBall(game, x, y);
    else if (tool === 'box') spawnBox(game, x, y);
    else if (tool === 'bomb') { const b = spawnBomb(game, x, y); b.lit = true; }
    spend(game, def.cost);
    playPlace();
  });

  canvas.addEventListener('pointermove', (e) => {
    const { x, y } = toField(canvas, e.clientX, e.clientY);
    game.hover.x = x; game.hover.y = y;
    game.hover.joint = findJoint(game.world, x, y);
    if (game.drag) { game.drag.x1 = x; game.drag.y1 = y; }
    if (game.grab) {
      game.grab.point.x = x; game.grab.point.y = y;
      game.grab.point.px = x; game.grab.point.py = y;
    }
  });

  canvas.addEventListener('pointerup', () => {
    if (game.drag) {
      const d = game.drag;
      game.drag = null;
      const len = Math.hypot(d.x1 - d.x0, d.y1 - d.y0);
      if (len < BEAM_MIN) { setStatus(game, 'Too short — drag a longer beam.'); return; }
      if (len > BEAM_MAX) { setStatus(game, 'Too long — one beam cannot span that far. Add a joint in the middle.'); playError(); return; }
      pushUndo(game);
      const stick = addBeam(game, d.x0, d.y0, d.x1, d.y1, d.kind);
      if (!stick) { game.undoStack.pop(); return; }
      spend(game, d.cost);
      playPlace();
    }
    if (game.grab) {
      game.grab.point.invMass = game.grab.saved;
      game.grab = null;
    }
  });

  canvas.addEventListener('pointerleave', () => {
    game.hover.joint = null;
    if (game.drag) game.drag = null;
    if (game.grab) { game.grab.point.invMass = game.grab.saved; game.grab = null; }
  });

  document.querySelectorAll('.tool[data-tool]').forEach((b) => {
    b.addEventListener('click', () => { unlockAudio(); setTool(game, b.dataset.tool); });
  });
  document.getElementById('btnPause')?.addEventListener('click', () => hooks.togglePause());
  document.getElementById('btnUndo')?.addEventListener('click', () => { if (undo(game)) updateScoreBox(game); });
  document.getElementById('btnClear')?.addEventListener('click', () => hooks.clear());
  document.getElementById('btnGravity')?.addEventListener('click', () => hooks.flipGravity());
  document.getElementById('challenge')?.addEventListener('change', (e) => hooks.setChallenge(e.target.value));

  window.addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'SELECT' || e.target.tagName === 'INPUT')) return;
    unlockAudio();
    const tool = TOOL_KEYS[e.key];
    if (tool) { setTool(game, tool); return; }
    if (e.key === ' ') { e.preventDefault(); hooks.togglePause(); }
    else if (e.key === 'z' || e.key === 'Z') { if (undo(game)) updateScoreBox(game); }
    else if (e.key === 'c' || e.key === 'C') hooks.clear();
    else if (e.key === 'g' || e.key === 'G') hooks.flipGravity();
    else if (e.key === 'a' || e.key === 'A') game.drive = -1;
    else if (e.key === 'd' || e.key === 'D') game.drive = 1;
  });
  window.addEventListener('keyup', (e) => {
    if (e.key === 'a' || e.key === 'A' || e.key === 'd' || e.key === 'D') game.drive = 0;
  });
}
