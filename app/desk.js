// Desktop-only mechanics. Positions and distances are in logical pixels.
// Choose a monitor by the pet's centre, including when dragged off an edge.
import { displayAt, fitX } from './walkway.js';

export function bodySize(g, companion) {
  return { w: companion ? Math.round(g.petH * 0.95) : g.petW, h: g.petH, floor: g.floor };
}

// Default and manual recall position. Leave room for the entire window
// where possible, but keep her centred on a narrow work area.
export function home(area, g) {
  const spare = area.width - g.width;
  return {
    x: Math.round(area.x + Math.max(spare / 2, spare - 40)),
    y: area.y + area.height - g.height + g.floor,
  };
}

// Restore a floating position without dropping her to the floor. A tall
// pet can lose some bubble space on a small display, but keeps her feet.
export function fitPosition(pos, g, companion, displays) {
  const cx = pos.x + g.width / 2;
  const cy = pos.y + g.height - g.floor - g.petH / 2;
  const area = displayAt(displays, cx, cy).workArea;
  const { w } = bodySize(g, companion);
  if (cx + w / 2 <= area.x || cx - w / 2 >= area.x + area.width ||
      cy + g.petH / 2 <= area.y || cy - g.petH / 2 >= area.y + area.height) {
    return home(area, g);
  }
  return {
    x: fitX(pos.x, g.width, w, area),
    y: Math.min(Math.max(Math.round(pos.y), area.y), area.y + area.height - g.height + g.floor),
  };
}

export function landing(bounds, g, displays) {
  const x = bounds.x + bounds.width / 2;
  const y = bounds.y + bounds.height - g.floor - g.petH / 2;
  const a = displayAt(displays, x, y).workArea;
  const dest = {
    x: fitX(x - g.width / 2, g.width, bodySize(g, true).w, a),
    y: Math.round(a.y + a.height - g.height + g.floor),
  };
  const height = dest.y - bounds.y;
  return { dest, duration: Math.min(950, Math.max(140, 1000 * Math.sqrt(Math.abs(height) / (5.2 * g.petH)))) };
}

// A parabola with its apex 40 logical pixels above the higher floor.
// A large step up shouldn't launch her past the top of the next monitor.
export function hopPosition(from, to, fraction) {
  const t = Math.max(0, Math.min(1, fraction));
  const peak = Math.min(from.y, to.y) - 40;
  const height = (1 - t) * Math.sqrt(from.y - peak) - t * Math.sqrt(to.y - peak);
  return {
    x: Math.round(from.x + (to.x - from.x) * t),
    y: Math.round(peak + height * height),
  };
}

export function dropPosition(from, dest, fraction) {
  const u = Math.max(0, Math.min(1, fraction));
  // Downward motion accelerates. A release below the dock glides back up.
  const v = dest.y >= from.y ? u * u : 1 - (1 - u) ** 2;
  return {
    x: Math.round(from.x + (dest.x - from.x) * u * u * (3 - 2 * u)),
    y: Math.round(from.y + (dest.y - from.y) * v),
  };
}
