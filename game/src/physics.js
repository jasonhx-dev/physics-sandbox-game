// physics.js — Tumble Tower Sandbox: a small, original 2D rigid-body engine.
// Bodies are circles and oriented boxes. The world steps gravity, distance
// constraints (cart axles, the wrecking-ball chain, the mouse drag spring),
// and collisions: circle-circle, circle-box and box-box via the separating
// axis theorem. No library, no network, plain JavaScript.

export const TAU = Math.PI * 2;

let nextBodyId = 1;

export function makeCircle(x, y, radius, options = {}) {
  return {
    id: nextBodyId++,
    kind: 'circle',
    x, y, vx: 0, vy: 0,
    angle: 0, angVel: 0,
    r: radius, w: radius * 2, h: radius * 2,
    mass: options.mass ?? radius * radius * 0.01,
    restitution: options.restitution ?? 0.35,
    friction: options.friction ?? 0.4,
    color: options.color ?? '#e74c3c',
    label: options.label ?? 'ball',
    static: false,
    startX: x, startY: y, startAngle: 0,
  };
}

export function makeBox(x, y, width, height, options = {}) {
  return {
    id: nextBodyId++,
    kind: 'box',
    x, y, vx: 0, vy: 0,
    angle: options.angle ?? 0, angVel: 0,
    w: width, h: height, r: 0,
    mass: options.mass ?? (width * height) / 900,
    restitution: options.restitution ?? 0.05,
    friction: options.friction ?? 0.6,
    color: options.color ?? '#d9a066',
    label: options.label ?? 'box',
    static: options.static ?? false,
    startX: x, startY: y, startAngle: options.angle ?? 0,
  };
}

// A distance constraint between two bodies (or a body and a fixed point).
// localA/localB are offsets in each body's own frame; a null body means a
// fixed anchor in world space.
export function makeConstraint(bodyA, localA, bodyB, localB, restLength, stiffness = 0.9) {
  return { bodyA, localA, bodyB, localB, restLength, stiffness };
}

export class World {
  constructor(width, height, groundY) {
    this.width = width;
    this.height = height;
    this.groundY = groundY;
    this.gravity = 1500;
    this.bodies = [];
    this.constraints = [];
    this.paused = false;
    this.impacts = []; // {x, y, strength} filled by collisions, read by render
  }

  add(body) { this.bodies.push(body); return body; }
  remove(body) {
    this.bodies = this.bodies.filter((b) => b !== body);
    this.constraints = this.constraints.filter((c) => c.bodyA !== body && c.bodyB !== body);
  }
  addConstraint(c) { this.constraints.push(c); return c; }

  bodyPoint(body, local) {
    const c = Math.cos(body.angle), s = Math.sin(body.angle);
    return { x: body.x + local.x * c - local.y * s, y: body.y + local.x * s + local.y * c };
  }

  step(dt) {
    if (this.paused) return;
    const sub = 2;
    const h = dt / sub;
    for (let i = 0; i < sub; i++) this.substep(h);
    // Keep impact sparks to the strongest few per frame.
    if (this.impacts.length > 24) this.impacts.length = 24;
  }

  substep(h) {
    for (const b of this.bodies) {
      if (b.static) continue;
      b.vy += this.gravity * h;
      b.vx *= (1 - 0.02 * h);
      b.vy *= (1 - 0.005 * h);
      b.angVel *= (1 - 0.4 * h);
      // Rolling resistance: a wheel coasts to a stop instead of rolling on
      // forever across the yard.
      if (b.label === 'wheel') b.vx *= (1 - 0.6 * h);
      // Rest damping: a body barely moving is settling, not bouncing —
      // bleed its last jitter away so stacks come to rest instead of
      // buzzing forever.
      const speed = Math.hypot(b.vx, b.vy);
      if (speed < 50) { b.vx *= 0.92; b.vy *= 0.92; }
      if (Math.abs(b.angVel) < 0.4) b.angVel *= 0.85;
      b.x += b.vx * h;
      b.y += b.vy * h;
      b.angle += b.angVel * h;
    }
    for (let i = 0; i < 3; i++) this.solveConstraints();
    this.collideWorld();
    for (let i = 0; i < 4; i++) this.collideBodies();
    // A second, position-only ground clamp: body collisions can shove a
    // resting crate a hair into the floor, and the frame must never render
    // it sunk. No velocity changes here, so it cannot steal a shove.
    this.collideWorld(true);
  }

  solveConstraints() {
    for (const c of this.constraints) {
      const pa = c.bodyA ? this.bodyPoint(c.bodyA, c.localA) : c.localA;
      const pb = c.bodyB ? this.bodyPoint(c.bodyB, c.localB) : c.localB;
      let dx = pb.x - pa.x, dy = pb.y - pa.y;
      const dist = Math.hypot(dx, dy) || 0.0001;
      const diff = (dist - c.restLength) / dist;
      dx *= diff * c.stiffness; dy *= diff * c.stiffness;
      const invA = c.bodyA && !c.bodyA.static ? 1 / c.bodyA.mass : 0;
      const invB = c.bodyB && !c.bodyB.static ? 1 / c.bodyB.mass : 0;
      const sum = invA + invB;
      if (sum === 0) continue;
      if (c.bodyA && invA > 0) { c.bodyA.x += dx * (invA / sum); c.bodyA.y += dy * (invA / sum); }
      if (c.bodyB && invB > 0) { c.bodyB.x -= dx * (invB / sum); c.bodyB.y -= dy * (invB / sum); }
    }
  }

  collideWorld(clampOnly = false) {
    for (const b of this.bodies) {
      if (b.static) continue;
      const r = b.kind === 'circle' ? b.r : Math.max(b.w, b.h) / 2;
      // Floor.
      const bottom = b.kind === 'circle' ? b.y + b.r : b.y + (b.h / 2) * Math.abs(Math.cos(b.angle)) + (b.w / 2) * Math.abs(Math.sin(b.angle));
      if (bottom > this.groundY) {
        const hit = Math.abs(b.vy);
        b.y -= bottom - this.groundY;
        if (!clampOnly && b.vy > 0) {
          if (hit > 260) this.impacts.push({ x: b.x, y: this.groundY, strength: Math.min(1, hit / 900) });
          b.vy = -b.vy * b.restitution;
          if (Math.abs(b.vy) < 30) b.vy = 0;
          b.vx *= (1 - b.friction * 0.4);
          b.angVel *= 0.7;
        }
      }
      // Walls.
      if (b.x - r < 0) { b.x = r; if (b.vx < 0) b.vx = -b.vx * b.restitution; }
      if (b.x + r > this.width) { b.x = this.width - r; if (b.vx > 0) b.vx = -b.vx * b.restitution; }
      if (b.y - r < -200) { b.y = -200 + r; b.vy = Math.abs(b.vy) * 0.2; }
    }
  }

  collideBodies() {
    const list = this.bodies;
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i], b = list[j];
        if (a.static && b.static) continue;
        if (a.kind === 'circle' && b.kind === 'circle') this.collideCircles(a, b);
        else if (a.kind === 'circle' && b.kind === 'box') this.collideCircleBox(a, b);
        else if (a.kind === 'box' && b.kind === 'circle') this.collideCircleBox(b, a);
        else this.collideBoxes(a, b);
      }
    }
  }

  // Impulse between two bodies at a contact point, along a normal.
  // angularScale scales the spin the impulse causes: 1 for contacts whose
  // point is exact (circle hits), 0 for box-box contacts, whose clipped
  // face points would otherwise torque a resting stack apart.
  applyImpulse(a, b, nx, ny, px, py, penetration, angularScale = 1) {
    const invA = a.static ? 0 : 1 / a.mass;
    const invB = b.static ? 0 : 1 / b.mass;
    const sum = invA + invB;
    if (sum === 0) return;
    // Positional correction (split by inverse mass).
    const corr = Math.max(0, penetration - 0.5) * 0.6;
    a.x -= nx * corr * (invA / sum); a.y -= ny * corr * (invA / sum);
    b.x += nx * corr * (invB / sum); b.y += ny * corr * (invB / sum);
    // Relative velocity at the contact point, including spin.
    const rax = px - a.x, ray = py - a.y;
    const rbx = px - b.x, rby = py - b.y;
    const vax = a.vx - a.angVel * ray, vay = a.vy + a.angVel * rax;
    const vbx = b.vx - b.angVel * rby, vby = b.vy + b.angVel * rbx;
    const rvx = vbx - vax, rvy = vby - vay;
    const vn = rvx * nx + rvy * ny;
    if (vn >= 0) return;
    // Restitution slop: a gentle touch is a rest, not a bounce.
    const e = Math.abs(vn) > 120 ? Math.min(a.restitution, b.restitution) : 0;
    const raCross = rax * ny - ray * nx;
    const rbCross = rbx * ny - rby * nx;
    const inertiaA = a.kind === 'circle' ? 0.5 * a.mass * a.r * a.r : (a.mass * (a.w * a.w + a.h * a.h)) / 12;
    const inertiaB = b.kind === 'circle' ? 0.5 * b.mass * b.r * b.r : (b.mass * (b.w * b.w + b.h * b.h)) / 12;
    const denom = sum + (raCross * raCross) / inertiaA + (rbCross * rbCross) / inertiaB;
    const j = (-(1 + e) * vn) / denom;
    const jx = j * nx, jy = j * ny;
    if (!a.static) {
      a.vx -= jx * invA; a.vy -= jy * invA;
      a.angVel -= ((rax * jy - ray * jx) / inertiaA) * angularScale;
    }
    if (!b.static) {
      b.vx += jx * invB; b.vy += jy * invB;
      b.angVel += ((rbx * jy - rby * jx) / inertiaB) * angularScale;
    }
    const speed = Math.abs(vn);
    if (speed > 240) this.impacts.push({ x: px, y: py, strength: Math.min(1, speed / 900) });
    // A little tangential friction.
    const tx = -ny, ty = nx;
    const vt = (vbx - vax) * tx + (vby - vay) * ty;
    const mu = Math.min(a.friction, b.friction) * 0.25;
    const jt = Math.max(-mu * j, Math.min(mu * j, -vt / denom));
    if (!a.static) { a.vx -= jt * tx * invA; a.vy -= jt * ty * invA; }
    if (!b.static) { b.vx += jt * tx * invB; b.vy += jt * ty * invB; }
  }

  collideCircles(a, b) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const dist = Math.hypot(dx, dy);
    const min = a.r + b.r;
    if (dist >= min || dist === 0) return;
    const nx = dx / dist, ny = dy / dist;
    this.applyImpulse(a, b, nx, ny, a.x + nx * a.r, a.y + ny * a.r, min - dist);
  }

  collideCircleBox(circle, box) {
    // Bring the circle centre into the box's local frame.
    const c = Math.cos(-box.angle), s = Math.sin(-box.angle);
    const dx = circle.x - box.x, dy = circle.y - box.y;
    const lx = dx * c - dy * s, ly = dx * s + dy * c;
    const cx = Math.max(-box.w / 2, Math.min(box.w / 2, lx));
    const cy = Math.max(-box.h / 2, Math.min(box.h / 2, ly));
    let nx, ny, depth;
    if (lx === cx && ly === cy) {
      // Centre inside the box: push out along the smallest exit.
      const ex = box.w / 2 - Math.abs(lx), ey = box.h / 2 - Math.abs(ly);
      if (ex < ey) { nx = lx > 0 ? 1 : -1; ny = 0; depth = ex + circle.r; }
      else { nx = 0; ny = ly > 0 ? 1 : -1; depth = ey + circle.r; }
    } else {
      const ddx = lx - cx, ddy = ly - cy;
      const d = Math.hypot(ddx, ddy);
      if (d >= circle.r) return;
      nx = ddx / d; ny = ddy / d; depth = circle.r - d;
    }
    // Rotate the normal back to world space.
    const cw = Math.cos(box.angle), sw = Math.sin(box.angle);
    const wnx = nx * cw - ny * sw, wny = nx * sw + ny * cw;
    const px = box.x + (cx * cw - cy * sw), py = box.y + (cx * sw + cy * cw);
    this.applyImpulse(box, circle, wnx, wny, px, py, depth);
  }

  boxCorners(box) {
    const c = Math.cos(box.angle), s = Math.sin(box.angle);
    const hw = box.w / 2, hh = box.h / 2;
    return [
      { x: box.x - hw * c + hh * s, y: box.y - hw * s - hh * c },
      { x: box.x + hw * c + hh * s, y: box.y + hw * s - hh * c },
      { x: box.x + hw * c - hh * s, y: box.y + hw * s + hh * c },
      { x: box.x - hw * c - hh * s, y: box.y - hw * s + hh * c },
    ];
  }

  collideBoxes(a, b) {
    const axes = [];
    for (const box of [a, b]) {
      const c = Math.cos(box.angle), s = Math.sin(box.angle);
      axes.push({ box, x: c, y: s });
      axes.push({ box, x: -s, y: c });
    }
    const cornersA = this.boxCorners(a), cornersB = this.boxCorners(b);
    let minOverlap = Infinity, bestAxis = null, bestOwner = null;
    for (const axis of axes) {
      let minA = Infinity, maxA = -Infinity, minB = Infinity, maxB = -Infinity;
      for (const p of cornersA) { const v = p.x * axis.x + p.y * axis.y; minA = Math.min(minA, v); maxA = Math.max(maxA, v); }
      for (const p of cornersB) { const v = p.x * axis.x + p.y * axis.y; minB = Math.min(minB, v); maxB = Math.max(maxB, v); }
      const overlap = Math.min(maxA, maxB) - Math.max(minA, minB);
      if (overlap <= 0) return;
      if (overlap < minOverlap) { minOverlap = overlap; bestAxis = axis; bestOwner = axis.box; }
    }
    // Normal points from A to B.
    let nx = bestAxis.x, ny = bestAxis.y;
    if ((b.x - a.x) * nx + (b.y - a.y) * ny < 0) { nx = -nx; ny = -ny; }
    // Face clipping (Box2D-lite): the box that owns the separating axis
    // gives the reference face; the other box gives the incident face.
    // Clipping the incident face to the reference face yields up to two
    // contact points that sit on the supporting face, so a stack rests
    // instead of tipping on a phantom corner.
    const refBox = bestOwner;
    const incBox = bestOwner === a ? b : a;
    const refSign = refBox === a ? 1 : -1;
    const rn = { x: nx * refSign, y: ny * refSign };
    const rt = { x: -rn.y, y: rn.x };
    // Half extents of the reference box along the normal and tangent.
    const cR = Math.cos(refBox.angle), sR = Math.sin(refBox.angle);
    const hwR = refBox.w / 2, hhR = refBox.h / 2;
    const refExtentN = Math.abs(hwR * (rn.x * cR + rn.y * sR)) + Math.abs(hhR * (rn.x * -sR + rn.y * cR));
    const refExtentT = Math.abs(hwR * (rt.x * cR + rt.y * sR)) + Math.abs(hhR * (rt.x * -sR + rt.y * cR));
    const refCenter = { x: refBox.x + rn.x * refExtentN, y: refBox.y + rn.y * refExtentN };
    // Incident face: the face of the incident box most facing the reference.
    const incCorners = this.boxCorners(incBox);
    let face = null, faceDot = Infinity;
    for (let i = 0; i < 4; i++) {
      const p = incCorners[i], q = incCorners[(i + 1) % 4];
      const mx = (p.x + q.x) / 2 - incBox.x, my = (p.y + q.y) / 2 - incBox.y;
      const d = mx * rn.x + my * rn.y;
      if (d < faceDot) { faceDot = d; face = [p, q]; }
    }
    // Clip the incident face against the reference face's side planes.
    let points = face.slice();
    const clip = (pts, offset, keepBelow) => {
      const out = [];
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i], q = pts[(i + 1) % pts.length];
        const dp = (p.x - refCenter.x) * rt.x + (p.y - refCenter.y) * rt.y - offset;
        const dq = (q.x - refCenter.x) * rt.x + (q.y - refCenter.y) * rt.y - offset;
        const inP = keepBelow ? dp <= 0 : dp >= 0;
        const inQ = keepBelow ? dq <= 0 : dq >= 0;
        if (inP) out.push(p);
        if (inP !== inQ) {
          const t = dp / (dp - dq);
          out.push({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t });
        }
      }
      return out;
    };
    points = clip(points, refExtentT, true);
    points = clip(points, -refExtentT, false);
    let contacts = 0;
    for (const p of points) {
      const sep = (p.x - refCenter.x) * rn.x + (p.y - refCenter.y) * rn.y;
      if (sep > 0.5) continue;
      this.applyImpulse(a, b, nx, ny, p.x, p.y, minOverlap + Math.max(0, -sep), 0);
      contacts += 1;
    }
    if (contacts === 0) {
      // Fallback: the boxes overlap but no face point survived clipping.
      const px = (a.x + b.x) / 2, py = (a.y + b.y) / 2;
      this.applyImpulse(a, b, nx, ny, px, py, minOverlap, 0);
    }
  }

  // Has a part toppled or been knocked away from where it started?
  static hasCollapsed(body) {
    if (body.static) return false;
    const tipped = Math.abs(body.angle) > 0.55;
    const moved = Math.hypot(body.x - body.startX, body.y - body.startY) > 70;
    return tipped || moved;
  }
}
