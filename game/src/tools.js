// tools.js — the sandbox's build tools: what each toolbar tool spawns,
// how the starting tower and the ramp are built, and the wrecking ball
// and cart that give the game its two showpiece moments.

import { makeBox, makeCircle, makeConstraint } from './physics.js';

export const TOOLS = [
  { id: 'ball', key: '1', name: 'Ball', hint: 'Click to drop a bouncy ball' },
  { id: 'box', key: '2', name: 'Box', hint: 'Click to drop a crate' },
  { id: 'plank', key: '3', name: 'Plank', hint: 'Click to drop a wooden plank' },
  { id: 'wheel', key: '4', name: 'Wheel', hint: 'Click to drop a rolling wheel' },
  { id: 'cart', key: '5', name: 'Spawn cart', hint: 'Click to spawn a rolling cart' },
  { id: 'eraser', key: '6', name: 'Eraser', hint: 'Click a part to remove it' },
];

const BALL_COLORS = ['#e74c3c', '#f39c12', '#2ecc71', '#9b59b6', '#1abc9c'];
let colorIndex = 0;

export function nextBallColor() {
  const c = BALL_COLORS[colorIndex % BALL_COLORS.length];
  colorIndex += 1;
  return c;
}

// Spawn one part of the chosen tool at (x, y). Returns the new body, or
// null when the tool removes instead of adding.
export function spawnBall(world, x, y) {
  const ball = makeCircle(x, y, 20 + Math.random() * 8, { color: nextBallColor(), restitution: 0.6, label: 'ball' });
  world.add(ball);
  return ball;
}

export function spawnCrate(world, x, y) {
  const size = 44 + Math.random() * 14;
  const box = makeBox(x, y, size, size, { color: '#3a7bd5', label: 'box' });
  world.add(box);
  return box;
}

export function spawnPlank(world, x, y) {
  const plank = makeBox(x, y, 130, 16, { color: '#b07a3e', label: 'plank', friction: 0.7 });
  world.add(plank);
  return plank;
}

export function spawnWheel(world, x, y) {
  const wheel = makeCircle(x, y, 26, { color: '#22242a', restitution: 0.25, friction: 0.8, label: 'wheel' });
  world.add(wheel);
  return wheel;
}

export function spawnToolPart(world, toolId, x, y) {
  if (toolId === 'ball') return spawnBall(world, x, y);
  if (toolId === 'box') return spawnCrate(world, x, y);
  if (toolId === 'plank') return spawnPlank(world, x, y);
  if (toolId === 'wheel') return spawnWheel(world, x, y);
  if (toolId === 'cart') return spawnCart(world, x, y);
  return null;
}

// A cart: a wooden chassis box riding on two rubber wheels, held together
// by stiff distance constraints that act as axles.
export function spawnCart(world, x, y) {
  const chassis = makeBox(x, y - 26, 96, 26, { color: '#c0392b', label: 'box', mass: 2.4 });
  const wheelL = makeCircle(x - 32, y, 24, { color: '#22242a', restitution: 0.2, friction: 0.9, label: 'wheel', mass: 1.6 });
  const wheelR = makeCircle(x + 32, y, 24, { color: '#22242a', restitution: 0.2, friction: 0.9, label: 'wheel', mass: 1.6 });
  world.add(chassis);
  world.add(wheelL);
  world.add(wheelR);
  world.addConstraint(makeConstraint(chassis, { x: -32, y: 13 }, wheelL, { x: 0, y: 0 }, 26, 1));
  world.addConstraint(makeConstraint(chassis, { x: 32, y: 13 }, wheelR, { x: 0, y: 0 }, 26, 1));
  return chassis;
}

// The starting tower: three storeys of blue crates with a plank floor
// between them, standing on the right of the yard, leaning slightly to the
// left so it already looks ready to fall, ready to be knocked down.
export function buildTower(world, groundY) {
  const cx = world.width - 260;
  const parts = [];
  const crate = (x, y, angle = 0) => {
    const b = makeBox(x, y, 52, 52, { color: '#3a7bd5', label: 'box', angle });
    world.add(b); parts.push(b); return b;
  };
  const plank = (x, y, w, angle = 0) => {
    const p = makeBox(x, y, w, 16, { color: '#b07a3e', label: 'plank', friction: 0.7, angle });
    world.add(p); parts.push(p); return p;
  };
  // Ground floor: three crates, then a plank roof.
  crate(cx - 56, groundY - 26);
  crate(cx, groundY - 26);
  crate(cx + 56, groundY - 26);
  plank(cx, groundY - 60, 190);
  // Second floor: three crates, then a plank roof.
  crate(cx - 56, groundY - 94);
  crate(cx, groundY - 94);
  crate(cx + 56, groundY - 94);
  plank(cx, groundY - 128, 190);
  // Third floor: two crates, then a plank roof.
  crate(cx - 28, groundY - 162);
  crate(cx + 28, groundY - 162);
  plank(cx, groundY - 196, 140);
  // Top: one crate, tilted a touch so the tower looks ready to fall.
  crate(cx, groundY - 230, 0.03);
  return parts;
}

// A static ramp on the left of the yard: carts spawned at its top roll
// down and across the ground.
export function buildRamp(world, groundY) {
  const ramp = makeBox(190, groundY - 70, 280, 18, {
    color: '#8a5a2b', label: 'ramp', static: true, angle: -0.3, friction: 0.4,
  });
  world.add(ramp);
  const post = makeBox(330, groundY - 80, 20, 160, { color: '#6b4423', label: 'ramp', static: true });
  world.add(post);
  return ramp;
}

// Hang a heavy steel wrecking ball from a pivot above the tower. While it
// is held, the chain keeps it parked; dropping it cuts the chain loose and
// flings it at the tower.
export function hangWreckingBall(world, groundY) {
  const pivot = { x: world.width - 520, y: 60 };
  world.wreckPivot = pivot;
  const ball = makeCircle(pivot.x, pivot.y + 260, 34, {
    color: '#5a6068', restitution: 0.15, friction: 0.5, label: 'wrecking', mass: 26,
  });
  world.add(ball);
  const chain = makeConstraint(null, pivot, ball, { x: 0, y: 0 }, 260, 1);
  world.addConstraint(chain);
  world.wreckChain = chain;
  return { ball, chain, pivot };
}

export function dropWreckingBall(world, wreck) {
  if (!wreck || wreck.dropped) return false;
  wreck.dropped = true;
  world.constraints = world.constraints.filter((c) => c !== wreck.chain);
  world.wreckChain = null;
  wreck.ball.vx = 620;
  wreck.ball.vy = -60;
  return true;
}
