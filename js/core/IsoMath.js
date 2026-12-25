export const TILE_W = 64;
export const TILE_H = 32;

export function gridToWorld(gx, gy) {
  return { x: (gx - gy) * TILE_W / 2, y: (gx + gy) * TILE_H / 2 };
}

export function tileCenter(gx, gy) {
  return gridToWorld(gx + 0.5, gy + 0.5);
}

export function worldToGrid(wx, wy) {
  return {
    x: Math.floor((wx / (TILE_W / 2) + wy / (TILE_H / 2)) / 2),
    y: Math.floor((wy / (TILE_H / 2) - wx / (TILE_W / 2)) / 2),
  };
}

export function gridToScreen(gx, gy, camera = { x: 0, y: 0 }) {
  const world = tileCenter(gx, gy);
  return { x: world.x - camera.x, y: world.y - camera.y };
}

export function screenToGrid(sx, sy, camera = { x: 0, y: 0 }) {
  return worldToGrid(sx + camera.x, sy + camera.y);
}

export function screenToTerrainGrid(sx, sy, camera, map) {
  if (!map?.heightRange || !map.heightAt) return screenToGrid(sx, sy, camera);
  const worldX = sx + camera.x;
  const screenY = sy + camera.y;
  const diagonal = worldX / TILE_W;
  // Heights change along the same projected column without moving its screen X.
  let lower = screenY + map.heightRange.min;
  let upper = screenY + map.heightRange.max;
  for (let i = 0; i < 17; i++) {
    const sample = (lower + upper) / 2;
    const axis = sample / TILE_H - 0.5;
    const visibleY = sample - map.heightAt(axis + diagonal, axis - diagonal);
    if (visibleY < screenY) lower = sample;
    else upper = sample;
  }
  return worldToGrid(worldX, (lower + upper) / 2);
}

export function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function gridDistance(a, b) {
  return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
}

export function directionFor(dx, dy) {
  const { x, y } = gridToWorld(dx, dy);
  return (y >= 0 ? 's' : 'n') + (x >= 0 ? 'e' : 'w');
}

export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function randInt(min, max, random = Math.random) {
  return min + Math.min(max - min, Math.floor(random() * (max - min + 1)));
}

export default { TILE_W, TILE_H, gridToWorld, tileCenter, worldToGrid, gridToScreen, screenToGrid,
  distance, gridDistance, directionFor, clamp, randInt };
