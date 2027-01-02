// Turning the board with a finger or the mouse: drag to look round, pinch or the wheel to come closer.
const keep = (v, a, b) => Math.min(b, Math.max(a, v));
export function steer(canvas, table) {
  const on = new Map(); let gap = 0;
  const two = () => { const [a, b] = [...on.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
  const closer = (k) => { table.zoom = keep(table.zoom * k, 0.85, table.mode === "far" ? 2.6 : 1.9); };
  const over = (e) => { on.delete(e.pointerId); gap = on.size === 2 ? two() : 0; table.held = on.size > 0; };
  const hear = { pointerdown(e) { canvas.setPointerCapture?.(e.pointerId); on.set(e.pointerId, [e.clientX, e.clientY]); gap = on.size === 2 ? two() : 0; table.held = true; },
    pointermove(e) { const p = on.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; if (on.size === 2) { const d = two(); if (gap) closer(d / gap); gap = d; } else if (on.size === 1) { table.yaw = keep(table.yaw - (dx / table.w) * 2.2, -0.8, 0.8); table.tilt = keep(table.tilt + (dy / table.h) * 1.5, -0.45, 0.6); } },
    pointerup: over, pointercancel: over, wheel(e) { e.preventDefault(); closer(Math.exp(-e.deltaY * 0.0011)); } };
  for (const [name, f] of Object.entries(hear)) canvas.addEventListener(name, f, { passive: false });
  return () => { for (const [name, f] of Object.entries(hear)) canvas.removeEventListener(name, f); };
}
