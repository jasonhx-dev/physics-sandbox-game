// main.js — Tumble Tower Sandbox entry point: builds the yard, wires the
// toolbar and score panel to the world, runs the game loop, and keeps the
// goal count live ("Knock the tower down — N/12 parts down").

import { World } from './physics.js';
import { drawWorld } from './render.js';
import { attachInput } from './input.js';
import {
  TOOLS, buildTower, buildRamp, hangWreckingBall, dropWreckingBall,
  spawnCart, spawnToolPart,
} from './tools.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const VIEW = { width: 1280, height: 800 };
const GROUND_Y = 720;
const TOWER_PARTS = 12;

canvas.width = VIEW.width;
canvas.height = VIEW.height;

const world = new World(VIEW.width, VIEW.height, GROUND_Y);
let towerParts = [];
let wreck = null;
let startCart = null;
let ballsDropped = 0;
let toolId = 'ball';

const goalEl = document.getElementById('goal');
const partsEl = document.getElementById('stat-parts');
const collapsedEl = document.getElementById('stat-collapsed');
const ballsEl = document.getElementById('stat-balls');
const bannerEl = document.getElementById('banner');
const pauseBtn = document.getElementById('pause-btn');
const gravitySlider = document.getElementById('gravity');
const gravityValue = document.getElementById('gravity-value');

// How many of the starting tower's parts have toppled or been knocked away.
export function collapseCount() {
  return towerParts.filter((b) => World.hasCollapsed(b)).length;
}

function buildScene() {
  world.bodies = [];
  world.constraints = [];
  world.wreckPivot = null;
  ballsDropped = 0;
  wreck = null;
  buildRamp(world, GROUND_Y);
  towerParts = buildTower(world, GROUND_Y);
  wreck = hangWreckingBall(world, GROUND_Y);
  // A cart already waiting at the top of the ramp, ready to roll.
  startCart = spawnCart(world, 230, GROUND_Y - 131);
  updateHud();
}

function updateHud() {
  const down = collapseCount();
  const parts = world.bodies.filter((b) => !b.static).length;
  goalEl.textContent = `Knock the tower down — ${down}/${TOWER_PARTS} parts down`;
  partsEl.textContent = String(parts);
  collapsedEl.textContent = String(down);
  ballsEl.textContent = String(ballsDropped);
  if (down >= 8) {
    bannerEl.textContent = 'TOWER DOWN! Build it again or keep smashing!';
    bannerEl.hidden = false;
  } else {
    bannerEl.hidden = true;
  }
  pauseBtn.textContent = world.paused ? 'Resume' : 'Pause';
}

function selectTool(index) {
  const tool = TOOLS[index - 1];
  if (!tool) return;
  toolId = tool.id;
  document.querySelectorAll('[data-tool]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tool === toolId);
  });
  document.getElementById('hint').textContent = tool.hint;
}

function pickBody(x, y) {
  let best = null, bestDist = 55;
  for (const b of world.bodies) {
    if (b.static) continue;
    const d = Math.hypot(b.x - x, b.y - y);
    const reach = (b.kind === 'circle' ? b.r : Math.max(b.w, b.h) / 2) + 18;
    if (d < Math.max(bestDist, reach) && d < bestDist + reach) {
      if (!best || d < bestDist) { best = b; bestDist = d; }
    }
  }
  return best;
}

const input = attachInput(canvas, {
  world,
  get toolId() { return toolId; },
  pickBody,
  eraseBody(body) { world.remove(body); updateHud(); },
  spawnAt(x, y) {
    const made = spawnToolPart(world, toolId, x, y);
    if (made && toolId === 'ball') ballsDropped += 1;
    updateHud();
  },
  selectTool,
  togglePause() { world.paused = !world.paused; updateHud(); },
  clearYard() { buildScene(); },
  dropWreckingBall() {
    if (dropWreckingBall(world, wreck)) updateHud();
  },
});

document.querySelectorAll('[data-tool]').forEach((btn) => {
  btn.addEventListener('click', () => selectTool(Number(btn.dataset.index)));
});
document.getElementById('clear-btn').addEventListener('click', () => buildScene());
pauseBtn.addEventListener('click', () => { world.paused = !world.paused; updateHud(); });
document.getElementById('wreck-btn').addEventListener('click', () => {
  if (dropWreckingBall(world, wreck)) updateHud();
});
gravitySlider.addEventListener('input', () => {
  world.gravity = Number(gravitySlider.value);
  gravityValue.textContent = `${(world.gravity / 1500).toFixed(1)}x`;
});

// Screenshot modes (?shot=tower | collapse | cart): real renders of the
// game itself, driven by the same code the player uses.
const shot = new URLSearchParams(location.search).get('shot');
buildScene();
selectTool(1);
if (shot === 'collapse') {
  setTimeout(() => { dropWreckingBall(world, wreck); updateHud(); }, 400);
} else if (shot === 'cart') {
  // Push the cart that is already waiting on the ramp, so the shot shows
  // one cart mid-roll instead of two carts piled up.
  setTimeout(() => {
    if (startCart) startCart.vx = -80;
    updateHud();
  }, 300);
} else if (shot === 'play') {
  // A burst of play: balls and crates dropped over the yard, so the shot
  // shows the sandbox being played with, parts in motion.
  const drops = [
    [300, 'ball', 520, 90],
    [600, 'ball', 760, 70],
    [900, 'box', 880, 100],
    [1200, 'ball', 420, 80],
    [1500, 'plank', 980, 60],
  ];
  for (const [at, kind, x, y] of drops) {
    setTimeout(() => {
      const made = spawnToolPart(world, kind, x, y);
      if (made && kind === 'ball') ballsDropped += 1;
      updateHud();
    }, at);
  }
}

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  world.step(dt);
  drawWorld(ctx, world, VIEW, input.drag);
  updateHud();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
