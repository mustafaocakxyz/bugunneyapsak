import { activities } from "./content.js";

export const width = 180;
export const height = 570;
export const start = { x: 90, y: 294 };
export const jar = { x: 39, y: 287, name: "Salih Ameller Fanusu" };
export const door = house => ({ x: house.x, y: house.y + 12 });
export const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export function houseAt({ x, y }) {
  return activities.find(h => Math.abs(x - h.x) < 24 && y >= h.y - 52 && y <= h.y + 5);
}

export function jarAt({ x, y }) {
  return Math.abs(x - jar.x) < 19 && y >= jar.y - 27 && y <= jar.y + 4;
}

export function blocked({ x, y }) {
  return x < 10 || x > width - 10 || y < 50 || y > height - 24 ||
    (Math.abs(x - jar.x) < 16 && y > jar.y - 18 && y < jar.y + 3) ||
    (x > 122 && x < 160 && y > 266 && y < 294) ||
    activities.some(h => Math.abs(x - h.x) < 23 && y > h.y - 37 && y < h.y + 4);
}

// Check a whole stride, not just its endpoint, when trimming a walking route.
function clearLine(a, b) {
  const steps = Math.ceil(distance(a, b));
  for (let i = 1; i <= steps; i++) {
    if (blocked({ x: a.x + (b.x - a.x) * i / steps, y: a.y + (b.y - a.y) * i / steps })) return false;
  }
  return true;
}

// A tap can start on either side of a cottage. Only search the small walkable
// grid when a straight walk would hit a wall, then cut out unnecessary turns.
export function route(from, to) {
  if (blocked(to)) return [];
  if (clearLine(from, to)) return [to];
  const queue = [{ x: from.x, y: from.y }];
  const seen = new Set();
  const stride = 4;
  for (let i = 0; i < queue.length; i++) {
    const current = queue[i];
    if (distance(current, to) <= stride && clearLine(current, to)) {
      const turns = [to];
      for (let point = current; point.parent; point = point.parent) {
        if (!clearLine(point.parent, turns[0])) turns.unshift(point);
      }
      return turns;
    }
    for (const [dx, dy] of [[stride, 0], [-stride, 0], [0, stride], [0, -stride]]) {
      const point = { x: current.x + dx, y: current.y + dy, parent: current };
      const key = Math.round(point.y) * width + Math.round(point.x);
      if (!seen.has(key) && !blocked(point)) {
        seen.add(key);
        queue.push(point);
      }
    }
  }
  return [];
}
