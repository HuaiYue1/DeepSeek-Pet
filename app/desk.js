// Desktop-only mechanics. Positions and distances are in logical pixels.
// Choose a monitor by the pet's centre, including when dragged off an edge.
import { displayAt } from './walkway.js';

export function landing(bounds, g, displays) {
  const x = bounds.x + bounds.width / 2;
  const y = bounds.y + bounds.height - g.floor - g.petH / 2;
  const a = displayAt(displays, x, y).workArea;
  const radius = Math.min(a.width / 2, g.petH * 0.46);
  const centre = Math.max(a.x + radius, Math.min(a.x + a.width - radius, x));
  const dest = {
    x: Math.round(centre - g.width / 2),
    y: Math.round(a.y + a.height - g.height + g.floor),
  };
  const height = dest.y - bounds.y;
  return { dest, duration: Math.min(950, Math.max(140, 1000 * Math.sqrt(Math.abs(height) / (5.2 * g.petH)))) };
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
