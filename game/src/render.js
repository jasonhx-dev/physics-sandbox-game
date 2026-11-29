// render.js — draws the Tumble Tower Sandbox world on a 2D canvas.
// Materials read by colour and pattern: wooden planks, crate boxes, rubber
// wheels, steel balls. Impact sparks and a dust puff mark hard hits.

export function drawWorld(ctx, world, view, drag) {
  const W = view.width, H = view.height;
  // Warm sunset sky.
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#3a2a5e');
  sky.addColorStop(0.45, '#c94b6d');
  sky.addColorStop(0.75, '#f08a4b');
  sky.addColorStop(1, '#f7c873');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  // Distant hills.
  ctx.fillStyle = '#24384f';
  ctx.beginPath();
  ctx.moveTo(0, world.groundY);
  ctx.quadraticCurveTo(W * 0.25, world.groundY - 90, W * 0.5, world.groundY - 20);
  ctx.quadraticCurveTo(W * 0.75, world.groundY - 110, W, world.groundY - 30);
  ctx.lineTo(W, world.groundY);
  ctx.closePath();
  ctx.fill();
  // Low sun with a warm glow.
  const glow = ctx.createRadialGradient(W - 130, 120, 10, W - 130, 120, 90);
  glow.addColorStop(0, 'rgba(255, 214, 130, 0.9)');
  glow.addColorStop(1, 'rgba(255, 214, 130, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(W - 230, 20, 200, 200);
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath();
  ctx.arc(W - 130, 120, 34, 0, Math.PI * 2);
  ctx.fill();
  // Ground.
  ctx.fillStyle = '#4a3524';
  ctx.fillRect(0, world.groundY, W, H - world.groundY);
  ctx.fillStyle = '#5d9b4a';
  ctx.fillRect(0, world.groundY, W, 10);
  ctx.fillStyle = '#3a2a1c';
  for (let x = 24; x < W; x += 72) {
    ctx.fillRect(x, world.groundY + 22, 26, 4);
    ctx.fillRect(x + 14, world.groundY + 44, 20, 4);
  }

  // Wrecking-ball chain, drawn under the ball itself — only while the
  // ball is still hanging from it.
  for (const body of world.bodies) {
    if (body.label !== 'wrecking' || !world.wreckChain) continue;
    const pivot = world.wreckPivot;
    if (!pivot) continue;
    ctx.strokeStyle = '#8a8f98';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(pivot.x, pivot.y);
    ctx.lineTo(body.x, body.y);
    ctx.stroke();
    ctx.fillStyle = '#6b7280';
    ctx.beginPath();
    ctx.arc(pivot.x, pivot.y, 7, 0, Math.PI * 2);
    ctx.fill();
  }

  for (const body of world.bodies) {
    // Soft shadow on the ground, fading as the part rises.
    if (!body.static) {
      const heightAbove = Math.max(0, world.groundY - body.y);
      const fade = Math.max(0, 1 - heightAbove / 500);
      if (fade > 0.03) {
        const rx = (body.kind === 'circle' ? body.r : body.w / 2) * (0.7 + fade * 0.5);
        ctx.fillStyle = `rgba(20, 10, 5, ${0.28 * fade})`;
        ctx.beginPath();
        ctx.ellipse(body.x, world.groundY + 8, rx, 7, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    drawBody(ctx, body);
  }
  drawImpacts(ctx, world);

  // Drag line from the mouse to the grabbed body.
  if (drag && drag.body) {
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(drag.x, drag.y);
    ctx.lineTo(drag.body.x, drag.body.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(drag.x, drag.y, 10, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawBody(ctx, body) {
  ctx.save();
  ctx.translate(body.x, body.y);
  ctx.rotate(body.angle);
  if (body.kind === 'circle') drawBall(ctx, body);
  else if (body.label === 'plank') drawPlank(ctx, body);
  else if (body.label === 'ramp') drawPlank(ctx, body);
  else drawCrate(ctx, body);
  ctx.restore();
}

function drawBall(ctx, body) {
  const r = body.r;
  if (body.label === 'wheel') {
    ctx.fillStyle = '#22242a';
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c8ccd4';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.45, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#c8ccd4';
    ctx.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.45, Math.sin(a) * r * 0.45);
      ctx.lineTo(Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.9);
      ctx.stroke();
    }
    return;
  }
  const g = ctx.createRadialGradient(-r * 0.35, -r * 0.35, r * 0.15, 0, 0, r);
  g.addColorStop(0, '#f2f2f2');
  g.addColorStop(0.25, body.color);
  g.addColorStop(1, shade(body.color, -70));
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();
  if (body.label === 'wrecking') {
    ctx.strokeStyle = '#3a3f4a';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2); ctx.stroke();
  }
}

function drawCrate(ctx, body) {
  const w = body.w, h = body.h;
  ctx.fillStyle = body.color;
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.strokeStyle = shade(body.color, -70);
  ctx.lineWidth = 3;
  ctx.strokeRect(-w / 2, -h / 2, w, h);
  ctx.beginPath();
  ctx.moveTo(-w / 2, -h / 2); ctx.lineTo(w / 2, h / 2);
  ctx.moveTo(w / 2, -h / 2); ctx.lineTo(-w / 2, h / 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.3)';
  ctx.fillRect(-w / 2 + 4, -h / 2 + 4, w - 8, 8);
}

function drawPlank(ctx, body) {
  const w = body.w, h = body.h;
  ctx.fillStyle = body.color;
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.strokeStyle = '#6b4423';
  ctx.lineWidth = 2;
  ctx.strokeRect(-w / 2, -h / 2, w, h);
  ctx.strokeStyle = 'rgba(107,68,35,0.7)';
  ctx.beginPath();
  ctx.moveTo(-w / 2 + 6, 0);
  ctx.lineTo(w / 2 - 6, 0);
  ctx.stroke();
  ctx.fillStyle = '#5a3a1e';
  ctx.beginPath();
  ctx.arc(-w / 2 + 10, 0, 2.5, 0, Math.PI * 2);
  ctx.arc(w / 2 - 10, 0, 2.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawImpacts(ctx, world) {
  for (const hit of world.impacts) {
    const a = Math.max(0.15, hit.strength);
    // Dust puff.
    ctx.fillStyle = `rgba(214, 190, 150, ${a * 0.8})`;
    ctx.beginPath();
    ctx.arc(hit.x - 8, hit.y - 4, 6 + hit.strength * 12, 0, Math.PI * 2);
    ctx.arc(hit.x + 10, hit.y - 8, 5 + hit.strength * 10, 0, Math.PI * 2);
    ctx.arc(hit.x + 2, hit.y - 14, 4 + hit.strength * 8, 0, Math.PI * 2);
    ctx.fill();
    // Impact sparks.
    ctx.fillStyle = `rgba(255, 214, 90, ${a})`;
    ctx.beginPath();
    ctx.arc(hit.x, hit.y - 6, 4 + hit.strength * 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(255, 240, 170, ${a})`;
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      const ang = (i / 5) * Math.PI * 2 + hit.strength;
      ctx.beginPath();
      ctx.moveTo(hit.x + Math.cos(ang) * 6, hit.y - 6 + Math.sin(ang) * 6);
      ctx.lineTo(hit.x + Math.cos(ang) * (14 + hit.strength * 10), hit.y - 6 + Math.sin(ang) * (14 + hit.strength * 10));
      ctx.stroke();
    }
  }
  world.impacts.length = 0;
}

function shade(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amount));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amount));
  const b = Math.max(0, Math.min(255, (n & 255) + amount));
  return `rgb(${r},${g},${b})`;
}
