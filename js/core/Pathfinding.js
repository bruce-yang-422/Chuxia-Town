import { distance } from './IsoMath.js';

const STEPS = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [-1, -1], [1, -1]];

class MinHeap {
  nodes = [];

  push(node) {
    const nodes = this.nodes;
    let index = nodes.length;
    nodes.push(node);
    while (index > 0) {
      const parent = (index - 1) >> 1;
      if (nodes[parent].score <= node.score) break;
      nodes[index] = nodes[parent];
      index = parent;
    }
    nodes[index] = node;
  }

  pop() {
    const nodes = this.nodes;
    const top = nodes[0];
    const tail = nodes.pop();
    if (nodes.length === 0) return top;
    let index = 0;
    while (index * 2 + 1 < nodes.length) {
      let child = index * 2 + 1;
      if (nodes[child + 1]?.score < nodes[child].score) child++;
      if (tail.score <= nodes[child].score) break;
      nodes[index] = nodes[child];
      index = child;
    }
    nodes[index] = tail;
    return top;
  }
}

// Paths omit the starting cell. A radius searches for the closest reachable interaction position.
export function findPath(start, goal, isWalkable, { radius = 0, accepts, maxNodes = 4096 } = {}) {
  const origin = { x: Math.round(start.x), y: Math.round(start.y), cost: 0, parent: null };
  const destination = radius === 0 ? { x: Math.round(goal.x), y: Math.round(goal.y) } : goal;
  if (radius === 0 && !isWalkable(destination.x, destination.y)) return null;
  const heuristic = node => Math.max(0, distance(node, destination) - radius);
  const frontier = new MinHeap();
  const key = (x, y) => x + ',' + y;
  const explored = new Map([[key(origin.x, origin.y), 0]]);
  frontier.push({ ...origin, score: heuristic(origin) });
  let expanded = 0;
  while (frontier.nodes.length && expanded < maxNodes) {
    const current = frontier.pop();
    if (current.cost !== explored.get(key(current.x, current.y))) continue;
    expanded++;
    if (heuristic(current) === 0 && (!accepts || accepts(current))) {
      const path = [];
      for (let node = current; node.parent; node = node.parent) path.push({ x: node.x, y: node.y });
      return path.reverse();
    }
    for (const [dx, dy] of STEPS) {
      const x = current.x + dx;
      const y = current.y + dy;
      if (!isWalkable(x, y)) continue;
      const diagonal = dx !== 0 && dy !== 0;
      if (diagonal && (!isWalkable(current.x + dx, current.y) || !isWalkable(current.x, current.y + dy))) continue;
      const cost = current.cost + (diagonal ? Math.SQRT2 : 1);
      const cell = key(x, y);
      if ((explored.get(cell) ?? Infinity) <= cost) continue;
      explored.set(cell, cost);
      frontier.push({ x, y, cost, parent: current, score: cost + heuristic({ x, y }) });
    }
  }
  return null;
}

export class Pathfinding {
  constructor(map) {
    this.map = map;
  }

  findPath(start, goal, options) {
    const { width, height } = this.map;
    return findPath(start, goal, (x, y) => this.map.isWalkable(x, y), { maxNodes: width * height, ...options });
  }

  static findPath = findPath;
}

export default Pathfinding;
