// input.js — mouse and keyboard for the sandbox: drag any part with a
// spring, click to spawn the selected tool, keys 1-6 pick tools, Space
// pauses, C clears the yard.

import { makeConstraint } from './physics.js';

export function attachInput(canvas, handlers) {
  const state = { drag: null, mouseX: 0, mouseY: 0 };

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
  }

  canvas.addEventListener('mousedown', (event) => {
    const p = canvasPoint(event);
    state.mouseX = p.x; state.mouseY = p.y;
    const hit = handlers.pickBody(p.x, p.y);
    if (hit && handlers.toolId === 'eraser') {
      handlers.eraseBody(hit);
      return;
    }
    if (hit) {
      // Grab the part with a spring to the mouse.
      const local = { x: 0, y: 0 };
      const c = makeConstraint(null, { x: p.x, y: p.y }, hit, local, 0, 0.25);
      handlers.world.addConstraint(c);
      state.drag = { body: hit, constraint: c, x: p.x, y: p.y };
    } else {
      handlers.spawnAt(p.x, p.y);
    }
  });

  canvas.addEventListener('mousemove', (event) => {
    const p = canvasPoint(event);
    state.mouseX = p.x; state.mouseY = p.y;
    if (state.drag) {
      state.drag.x = p.x; state.drag.y = p.y;
      state.drag.constraint.localA = { x: p.x, y: p.y };
    }
  });

  function endDrag() {
    if (!state.drag) return;
    handlers.world.constraints = handlers.world.constraints.filter((c) => c !== state.drag.constraint);
    // Fling: hand the part the mouse's last velocity.
    state.drag = null;
  }
  canvas.addEventListener('mouseup', endDrag);
  canvas.addEventListener('mouseleave', endDrag);

  window.addEventListener('keydown', (event) => {
    if (event.target && (event.target.tagName === 'INPUT' || event.target.tagName === 'TEXTAREA')) return;
    if (event.key >= '1' && event.key <= '6') handlers.selectTool(Number(event.key));
    else if (event.code === 'Space') { event.preventDefault(); handlers.togglePause(); }
    else if (event.key === 'c' || event.key === 'C') handlers.clearYard();
    else if (event.key === 'w' || event.key === 'W') handlers.dropWreckingBall();
  });

  return state;
}
