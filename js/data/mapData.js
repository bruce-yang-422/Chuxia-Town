import { NPCS } from './npcs.js';

export const MAP_SIZE = 160;
const MIN = -48;
const MAX = MIN + MAP_SIZE - 1;
export const MAP_BOUNDS = Object.freeze({ minX: MIN, minY: MIN, maxX: MAX, maxY: MAX });
export const VILLAGE_BOUNDS = Object.freeze({ minX: 18, minY: 18, maxX: 47, maxY: 47 });
export const TRAINING_BOUNDS = Object.freeze({ minX: 25, minY: 48, maxX: 42, maxY: 63 });
export const TRAINING_DUMMY = 'mob_scarecrow';
const GATE_MIN = 31;
const GATE_MAX = 34;
const WILD_MARGIN = 7;
const gardenBeds = [
  { minX: 19, minY: 26, maxX: 22, maxY: 33 },
  { minX: 44, minY: 26, maxX: 46, maxY: 30 },
  { minX: 27, minY: 19, maxX: 30, maxY: 23 },
  { minX: 27, minY: 40, maxX: 30, maxY: 46 },
  { minX: 37, minY: 42, maxX: 41, maxY: 46 },
  { minX: 36, minY: 21, maxX: 40, maxY: 26 },
  { minX: 35, minY: 36, maxX: 39, maxY: 40 },
];
export const VILLAGE_SPAWN = Object.freeze({ x: 32, y: 33 });
export const TOAD_LANDING = Object.freeze({ x: 30, y: 10 });
export const TOAD_SPAWN = Object.freeze({ x: 27, y: 8 });
const TOAD_CAVE = { x: 26, y: 6 };
const MINE_ENTRY = { x: 0, y: 0 };
export const BOSS_NO_TELEPORT = Object.freeze({ xMin: -5, xMax: 8, yMin: -3, yMax: 11 });
export const ZONES = Object.freeze({
  village: { zoneId: 'village', zoneName: '初霞鎮', zoneType: 'safe', color: '#6e6a63' },
  training: { zoneId: 'training', zoneName: '演武場', zoneType: 'safe', color: '#826c4c' },
  meadow: { zoneId: 'meadow', zoneName: '靈藥外野', zoneType: 'normal', color: '#4e6e3a' },
  forest: { zoneId: 'forest', zoneName: '妖霧林', zoneType: 'normal', color: '#2e452c' },
  mine: { zoneId: 'mine', zoneName: '幽冥礦墟', zoneType: 'combat', color: '#3b3d42' },
});

function contains({ minX, minY, maxX, maxY }, x, y) {
  return x >= minX && x <= maxX && y >= minY && y <= maxY;
}

function distanceFrom({ minX, maxX, minY, maxY }, x, y) {
  return Math.hypot(Math.max(minX - x, x - maxX, 0), Math.max(minY - y, y - maxY, 0));
}

function isWildEncounterTile(x, y) {
  return distanceFrom(VILLAGE_BOUNDS, x, y) >= WILD_MARGIN &&
    distanceFrom(TRAINING_BOUNDS, x, y) >= WILD_MARGIN;
}

export function getZone(x, y) {
  x = Math.round(x);
  y = Math.round(y);
  if (contains(VILLAGE_BOUNDS, x, y)) return ZONES.village;
  if (contains(TRAINING_BOUNDS, x, y)) return ZONES.training;
  const mineSouth = 41 + Math.sin(x * 0.16) * 4 + Math.sin(x * 0.31) * 2;
  const mineEast = (y >= 20 ? 12 : 14) + Math.sin(y * 0.13);
  if (x <= mineEast && y <= mineSouth) return ZONES.mine;
  const forestSouth = 55 + Math.sin(x * 0.15) * 4 + Math.cos(x * 0.25) * 2;
  if (y <= 17 || (x >= 48 && y <= forestSouth)) return ZONES.forest;
  return ZONES.meadow;
}

export function isBossArea(x, y) {
  const { xMin, xMax, yMin, yMax } = BOSS_NO_TELEPORT;
  return x >= xMin && x <= xMax && y >= yMin && y <= yMax;
}

const spawnGroups = {
  [TRAINING_DUMMY]: [[29, 54], [36, 54], [32, 57], [39, 58], [30, 60]],
  mob_slime: [[18, 60], [20, 70], [25, 72], [17, 66], [33, 72], [42, 72], [-13, 58], [18, 80], [52, 73]],
  mob_gremlin: [[48, 67], [51, 71], [38, 77], [29, 77], [15, 72], [17, 54], [-5, 77], [6, 87], [64, 80]],
  mob_floating_eye: [[30, 82], [43, 80], [54, 79], [21, 77], [28, 91], [55, 92], [91, 81]],
  mob_orc: [[58, 30], [59, 38], [56, 44], [56, 24], [34, 4], [41, 7], [64, 27], [61, 48], [75, 31], [39, -17]],
  mob_orc_archer: [[63, 38], [63, 20], [55, 13], [65, 12], [49, 7], [68, 47], [85, 19], [68, -15]],
  mob_dwarf: [[68, 31], [69, 41], [73, 34], [72, 23], [37, -2], [62, 3], [79, 43], [91, 35], [35, -23]],
  mob_orc_fighter: [[77, 32], [75, 24], [78, 19], [68, 1], [57, -7], [25, -5], [82, 48], [88, 6], [94, 45]],
  mob_skeleton: [[9, 34], [5, 39], [0, 32], [10, 25], [1, 24], [9, 17], [-1, 38], [-13, 33], [-19, 15]],
  mob_ghoul: [[-4, 26], [0, 19], [-8, 29], [6, 15], [0, 14], [-7, 12], [-20, 3], [-5, -17]],
  mob_skeleton_archer: [[2, 16], [10, 12], [-8, 9], [-11, 15], [-13, 24], [-23, -14], [5, -15]],
  mob_spirit_toad: [[TOAD_SPAWN.x, TOAD_SPAWN.y]],
  boss_giant_skeleton_guard: [[2, 4]],
};

export const SPAWNS = Object.freeze(Object.entries(spawnGroups).flatMap(([monsterId, coords]) =>
  coords.map(([x, y], index) => ({ id: monsterId + '_' + index, monsterId, x, y }))));

const terrain = {
  village: ['tile_cobble_01', 'tile_cobble_02'],
  training: ['tile_dirt_01', 'tile_dirt_01', 'tile_dirt_path'],
  meadow: ['tile_grass_01', 'tile_grass_02', 'tile_grass_flower'],
  forest: ['tile_dark_grass_01', 'tile_dark_grass_02'],
  mine: ['tile_rock_01', 'tile_rock_02', 'tile_rock_cracked'],
};

const pines = ['prop_tree_pine_01', 'prop_tree_pine_02', 'prop_tree_pine_03', 'prop_tree_pine_04',
  'prop_tree_pine_05', 'prop_tree_pine_06', 'prop_tree_pine_07'];
const broadleaf = ['prop_tree_oak_01', 'prop_tree_oak_02', 'prop_tree_oak_03', 'prop_tree_oak_04', 'prop_tree_birch_01'];
const deadwoods = ['prop_tree_dead_01', 'prop_tree_dead_02', 'prop_tree_dead_03'];
const cliffs = ['prop_cliff_01', 'prop_cliff_02', 'prop_cliff_03'];
const understory = ['prop_fern_01', 'prop_thicket_01'];

const routes = [
  [[32.5, 18], [32.5, 15], [30, 10], [26, 7]],
  [[32.5, 15], [36, 2], [37, -5], [44, -16], [45, -35]],
  [[32.5, 47], [32.5, 64], [31, 70], [35, 79], [53, 89], [67, 91], [83, 88], [97, 92]],
  [[47, 32.5], [54, 32.5], [61, 35], [70, 32], [84, 33], [95, 29], [103, 25]],
  [[18, 32.5], [11, 32.5], [6, 27], [3, 20], [2, 4]],
  [[2, 19], [-6, 18], [-17, 20], [-29, 14]],
  [[2, 4], [-5, -3], [-12, -14], [-7, -30]],
  [[31, 70], [23, 71], [13, 75], [6, 82], [-6, 85], [-26, 75]],
  [[83, 33], [84, 20], [86, 6], [79, -3], [65, -5], [50, -5], [37, -5]],
];
const roadSegments = routes.flatMap(path => path.slice(1).map((end, i) => [path[i], end]));
const ponds = [[0, 57, 9, 6], [82, 73, 9, 8], [78, 9, 6, 4], [-22, 65, 6, 4],
  [68, -22, 8, 5], [15, 97, 8, 4]];

const hills = [
  [52, 24, 15, 19, 74], [56, 48, 14, 16, 57], [79, 28, 20, 14, 67],
  [32, 7, 18, 19, 62], [15, 21, 15, 19, 63], [4, 36, 17, 15, -34],
  [17, 58, 14, 15, 49], [45, 62, 14, 14, 43], [38, 77, 22, 18, -25],
  [21, 83, 20, 12, 41], [-12, 14, 20, 24, 82], [68, -8, 24, 18, 71],
];
const gardenHills = [
  [28.5, 20.8, 1.9, 2.3, 8], [28.5, 43, 1.9, 3.3, 11], [39, 44, 2.4, 2.4, 12],
  [38, 23.5, 2.4, 2.8, 15], [37, 38, 2.4, 2.4, 14],
];

function noise(x, y, seed = 0) {
  let n = Math.imul(x + 131, 0x165667b1) ^ Math.imul(y - 107, 0x27d4eb2d) ^ Math.imul(seed, 0x9e3779b1);
  n = Math.imul(n ^ (n >>> 15), 0x85ebca6b);
  return ((n ^ (n >>> 13)) >>> 0) / 0x100000000;
}

function pick(values, x, y, seed) {
  return values[Math.floor(noise(x, y, seed) * values.length)];
}

function segmentDistance(x, y, [[ax, ay], [bx, by]]) {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(x - ax - t * dx, y - ay - t * dy);
}

// Curved wooded slopes form the edge of the walkable valley.
function rimDepth(x, y) {
  const west = MIN + 6 + 2.1 * Math.sin(y * 0.12) + 1.8 * Math.cos(y * 0.25);
  const east = MAX - 6 + 2.6 * Math.sin(y * 0.10) - 1.3 * Math.cos(y * 0.32);
  const north = MIN + 5 + 2.5 * Math.sin(x * 0.14) + 1.3 * Math.cos(x * 0.39);
  const south = MAX - 5 + 2.4 * Math.sin(x * 0.12) - 1.8 * Math.cos(x * 0.32);
  return Math.min(x - west, east - x, y - north, south - y);
}

function waterDistance(x, y) {
  return Math.min(...ponds.map(([cx, cy, width, height]) => {
    const radial = Math.hypot((x - cx) / width, (y - cy) / height);
    return (radial - 1) * Math.min(width, height) + 0.55 * Math.sin(x * 0.55 + y * 0.33) +
      0.62 * Math.cos(y * 0.76 - x * 0.29);
  }));
}

function smoothstep(t) {
  t = Math.max(0, Math.min(1, t));
  return t * t * (3 - 2 * t);
}

function relief(x, y, formations) {
  let rise = 0;
  for (const [cx, cy, rx, ry, amount] of formations) {
    const radius = Math.hypot((x - cx) / rx, (y - cy) / ry);
    if (radius < 1) rise += (1 - smoothstep(radius)) * amount;
  }
  return rise;
}

function vertexHeight(gridX, gridY) {
  const x = gridX - 0.5;
  const y = gridY - 0.5;
  const wall = Math.min(distanceFrom(VILLAGE_BOUNDS, x, y), distanceFrom(TRAINING_BOUNDS, x, y));
  if (wall <= 0.75) return relief(x, y, gardenHills);
  const folds = 13 * Math.sin(x * 0.12 + y * 0.07) * Math.cos(y * 0.15) + 6 * Math.sin(y * 0.23 - x * 0.09);
  const rim = 45 * smoothstep(1 - rimDepth(x, y) / 14);
  const height = Math.max(-45, Math.min(128, relief(x, y, hills) + folds + rim));
  const shore = smoothstep((waterDistance(x, y) - 1) / 9);
  const lakebed = -25 + (height + 25) * shore;
  return lakebed * smoothstep((wall - 0.75) / 7);
}

function sceneryTile(x, y, distance = rimDepth(x, y)) {
  const rocky = x < 10 && y < 53 - Math.sin(x * 0.21) * 6 || y < -12 + Math.sin(x * 0.11) * 4;
  const zone = rocky ? ZONES.mine : ZONES.forest;
  const options = terrain[zone.zoneId];
  const tileId = noise(x, y, 10) < 0.74 ? options[0] : options[1];
  const shade = distance < -19 ? 3 : distance < -9 ? 2 : distance < -3 ? 1 : 0;
  return { x, y, tileId, surface: options[0], zone, shade, blocked: true };
}

function terrainCell(x, y) {
  const edge = rimDepth(x, y);
  if (edge < 0) return sceneryTile(x, y, edge);
  const zone = getZone(x, y);
  const options = terrain[zone.zoneId];
  const sample = noise(x, y, 10);
  const lake = waterDistance(x, y);
  const roadDistance = Math.min(...roadSegments.map(segment => segmentDistance(x, y, segment)));
  const road = roadDistance <= 1.17 + sample * 0.27 ;
  const water = zone.zoneType !== 'safe' && lake < 0;
  const garden = zone === ZONES.village && gardenBeds.some(bounds => contains(bounds, x, y));
  let tileId = sample < 0.72 ? options[0] : options[sample > 0.91 && options[2] ? 2 : 1];
  let surface = options[0];
  if (water) tileId = surface = 'tile_water_01';
  else if (garden) tileId = surface = 'tile_grass_02';
  else if (zone === ZONES.village && (x === VILLAGE_BOUNDS.minX || y === VILLAGE_BOUNDS.minY ||
      x === VILLAGE_BOUNDS.maxX || y === VILLAGE_BOUNDS.maxY)) tileId = 'tile_cobble_border';
  else if (zone.zoneType !== 'safe' && road) tileId = surface = 'tile_dirt_path';
  else if (isBossArea(x, y) && sample > 0.67) tileId = 'tile_rock_cracked';
  return { x, y, tileId, surface, zone, shade: 0, shore: lake < 1.95 && !water, blocked: water, road };
}

const index = (x, y) => (x - MIN) + (y - MIN) * MAP_SIZE;
const adjacent = [[-1, 0], [0, -1], [1, 0], [0, 1]];
const VERTEX_SIZE = MAP_SIZE + 1;

function blockIsolatedCells(cells, getTile) {
  const reached = new Set();
  const frontier = [getTile(VILLAGE_SPAWN.x, VILLAGE_SPAWN.y)];
  reached.add(frontier[0]);
  for (let i = 0; i < frontier.length; i++) {
    const { x, y } = frontier[i];
    for (const [dx, dy] of adjacent) {
      const tile = getTile(x + dx, y + dy);
      if (!tile || tile.blocked || reached.has(tile)) continue;
      reached.add(tile);
      frontier.push(tile);
    }
  }
  for (const cell of cells) if (!reached.has(cell)) cell.blocked = true;
}

function createMap() {
  const props = [];
  const reserved = new Set();
  const occupied = new Set();
  const anchors = [...SPAWNS, ...Object.values(NPCS), VILLAGE_SPAWN, { x: 32, y: 32 }, MINE_ENTRY, TOAD_LANDING, TOAD_CAVE];
  const cells = Array.from({ length: MAP_SIZE ** 2 }, (_, i) =>
    terrainCell(MIN + i % MAP_SIZE, MIN + Math.floor(i / MAP_SIZE)));
  const heights = Float32Array.from({ length: VERTEX_SIZE ** 2 }, (_, i) =>
    vertexHeight(MIN + i % VERTEX_SIZE, MIN + Math.floor(i / VERTEX_SIZE)));

  function heightVertex(x, y) {
    if (x < MIN || y < MIN || x > MAX + 1 || y > MAX + 1) return vertexHeight(x, y);
    return heights[x - MIN + (y - MIN) * VERTEX_SIZE];
  }

  // Match the split used by the terrain renderer along the east-west line of each diamond.
  function heightAt(x, y) {
    const gridX = Math.floor(x + 0.5), gridY = Math.floor(y + 0.5);
    const u = x + 0.5 - gridX, v = y + 0.5 - gridY;
    const east = heightVertex(gridX + 1, gridY), west = heightVertex(gridX, gridY + 1);
    if (u + v <= 1) return (1 - u - v) * heightVertex(gridX, gridY) + u * east + v * west;
    return (u + v - 1) * heightVertex(gridX + 1, gridY + 1) + (1 - v) * east + (1 - u) * west;
  }

  function getTile(x, y) {
    if (!Number.isInteger(x) || !Number.isInteger(y) || x < MIN || y < MIN || x > MAX || y > MAX) return null;
    return cells[index(x, y)];
  }

  function prop(assetId, x, y, blocked = true, { scale = 1, mirrored = false, offsetY = 0, footprint = [[0, 0]] } = {}) {
    props.push({ id: assetId + '@' + x + ',' + y, assetId, x, y, blocked, scale, mirrored, offsetY });
    for (const [dx, dy] of footprint) {
      occupied.add(index(x + dx, y + dy));
      if (blocked) getTile(x + dx, y + dy).blocked = true;
    }
  }

  for (const { x, y } of anchors) {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const tile = getTile(x + dx, y + dy);
        if (tile) reserved.add(index(tile.x, tile.y));
      }
    }
  }

  function fence({ minX, maxX, minY, maxY }, includeNorth = true) {
    for (const y of includeNorth ? [minY, maxY] : [maxY]) {
      for (let x = minX + 1; x < maxX; x++) {
        if (x < GATE_MIN || x > GATE_MAX) prop('prop_fence_se', x, y);
      }
    }
    for (const x of [minX, maxX]) {
      for (let y = minY; y <= maxY; y++) {
        if (includeNorth && y >= GATE_MIN && y <= GATE_MAX) continue;
        const post = y === maxY || includeNorth && y === minY;
        prop(post ? 'prop_fence_post' : 'prop_fence_sw', x, y);
      }
    }
  }

  function building(assetId, x, y, depth, scale, facing) {
    const mirrored = facing === 'se';
    const footprint = Array.from({ length: 4 * depth }, (_, i) => {
      const front = -(i % 4);
      const side = -Math.floor(i / 4);
      return mirrored ? [side, front] : [front, side];
    });
    // The sprite's near corner is 13 logical pixels below its anchor at scale 1.
    // Align it with the near edge of the frontmost collision tile.
    prop(assetId, x, y, true, { scale, footprint, mirrored, offsetY: 16 - 13 * scale });
    for (const front of [-2, -1]) {
      const approach = getTile(x + (mirrored ? 1 : front), y + (mirrored ? front : 1));
      approach.tileId = 'tile_cobble_border';
      approach.surface = terrain.village[0];
    }
  }

  fence(VILLAGE_BOUNDS);
  fence(TRAINING_BOUNDS, false);
  prop('prop_well', 32, 32, true, { scale: 1.18 });
  prop('prop_monolith', NPCS.prop_monolith.x, NPCS.prop_monolith.y);
  building('prop_scripture_pavilion', 44, 25, 4, 2.24, 'sw');
  building('prop_alchemy_hall', 25, 24, 2, 2.28, 'se');
  building('prop_forge_hall', 25, 41, 2, 2.28, 'se');
  building('prop_treasure_shop', 44, 38, 2, 2.28, 'sw');
  building('prop_spirit_storehouse', 24, 33, 4, 2.24, 'se');
  prop('prop_teleport_array', NPCS.npc_arraymaster.x, NPCS.npc_arraymaster.y, false, { scale: 1.2 });
  prop('prop_mine_entrance', TOAD_CAVE.x, TOAD_CAVE.y, true, { scale: 1.18 });
  prop('prop_bones_01', TOAD_CAVE.x - 1, TOAD_CAVE.y + 1, false);
  prop('prop_mine_entrance', MINE_ENTRY.x, MINE_ENTRY.y, true, { scale: 1.4 });
  prop('prop_training_dummy_rack', 39, 51);
  prop('prop_training_dummy_rack', 27, 59);
  for (const [asset, x, y] of [
    ['prop_tree_pine_04', 20, 28], ['prop_tree_oak_03', 27, 21],
    ['prop_tree_pine_03', 45, 28], ['prop_tree_birch_01', 29, 43],
    ['prop_tree_oak_02', 40, 45], ['prop_fern_01', 20, 30],
    ['prop_thicket_01', 29, 21], ['prop_thicket_01', 38, 45],
    ['prop_tree_oak_04', 38, 24], ['prop_fern_01', 37, 22],
    ['prop_tree_birch_01', 36, 38], ['prop_thicket_01', 38, 39],
  ]) prop(asset, x, y, asset.includes('tree'));

  for (const [variant, x, y, scale, mirrored] of [
    [0, 28, 13, 1.1, false], [1, 26, 14, 0.86, true], [1, 36, 13, 1.05, false],
    [0, 51, 26, 1.12, false], [1, 51, 29, 1.05, true], [0, 51, 43, 1.06, true],
    [1, 54, 45, 0.92, false], [0, 14, 24, 1.05, false], [1, 12, 25, 0.9, true],
    [0, 21, 62, 0.92, true], [1, 23, 67, 0.83, false], [1, 45, 61, 0.95, true],
  ]) {
    if (!getTile(x, y).road && !reserved.has(index(x, y))) prop(cliffs[variant], x, y, true, { scale, mirrored });
  }

  for (const [x, y] of [[30, 19], [35, 19], [25, 7], [30, 46], [35, 46], [19, 30],
    [19, 35], [46, 30], [46, 35], [26, 50], [41, 50], [30, 62], [35, 62], [27, 67],
    [38, 69], [53, 30], [61, 33], [10, 30], [0, 4]]) {
    prop('prop_torch', x, y, false);
  }

  for (const cell of cells) {
    const { x, y, zone } = cell;
    const rise = Math.abs(heightVertex(x + 1, y + 1) - heightVertex(x, y)) +
      Math.abs(heightVertex(x + 1, y) - heightVertex(x, y + 1));
    if (rise >= 17 && zone.zoneType !== 'safe' && !cell.road && !cell.shore &&
        cell.surface !== 'tile_water_01') cell.tileId = cell.surface = 'tile_rock_02';
    const key = index(x, y);
    if (zone.zoneType === 'safe' || reserved.has(key) || occupied.has(key) || isBossArea(x, y)) continue;
    const edge = rimDepth(x, y);
    const cluster = Math.sin(x * 0.20 + y * 0.07) * Math.cos(y * 0.19 - x * 0.03) * 0.09;
    const sample = noise(x, y, 12);
    const scale = 0.79 + noise(x, y, 13) * 0.38;
    const mirrored = noise(x, y, 14) >= 0.5;
    const variation = { scale, mirrored };
    if (cell.blocked) {
      if (edge < 0 && edge > -15 && sample < (edge > -3 ? 0.32 : 0.10)) {
        const options = zone === ZONES.mine ? cliffs : [...pines, ...broadleaf, ...cliffs];
        prop(pick(options, x, y, 15), x, y, false, variation);
      }
      continue;
    }
    if (cell.road) continue;
    if (cell.shore && sample < 0.38) {
      prop(sample < 0.29 ? 'prop_reeds_01' : 'prop_rock_small', x, y, false, variation);
    } else if (zone === ZONES.forest && !cell.shore) {
      const trees = noise(Math.floor(x / 5), Math.floor(y / 5), 16) > 0.48 ? pines : broadleaf;
      if (sample < 0.18 + cluster) prop(pick(trees, x, y, 17), x, y, true, variation);
      else if (sample < 0.36 + cluster) prop(pick(understory, x, y, 18), x, y, false, variation);
    } else if (zone === ZONES.meadow && sample < 0.075 + cluster / 2) {
      if (sample < 0.030) prop(pick(broadleaf, x, y, 17), x, y, true, variation);
      else if (sample < 0.043) prop('prop_rock_small', x, y, true, variation);
      else prop(pick(understory, x, y, 18), x, y, false, { ...variation, scale: scale * 0.85 });
    } else if (zone === ZONES.mine && sample < 0.148 + cluster / 3) {
      const choices = sample < 0.048 ? deadwoods :
        ['prop_gravestone', 'prop_rock_large', 'prop_bones_01', 'prop_rock_small'];
      const asset = pick(choices, x, y, 17);
      prop(asset, x, y, asset !== 'prop_bones_01', variation);
    }
  }

  for (const npc of Object.values(NPCS)) if (!npc.walkable) getTile(npc.x, npc.y).blocked = true;
  blockIsolatedCells(cells, getTile);

  for (const cell of cells) {
    const neighboring = adjacent.map(([dx, dy]) => getTile(cell.x + dx, cell.y + dy))
      .map(neighbor => neighbor && neighbor.surface !== cell.surface ? neighbor.surface : null);
    cell.edges = neighboring.some(Boolean) ? neighboring : null;
  }

  return {
    width: MAP_SIZE, height: MAP_SIZE, ...MAP_BOUNDS, cells, props, spawns: SPAWNS,
    village: VILLAGE_BOUNDS, training: TRAINING_BOUNDS,
    getTile, getZone, sceneryTile, isWildEncounterTile, isBossArea, heightVertex, heightAt,
    heightRange: { min: -45, max: 128 },
    isWalkable(x, y) { return getTile(x, y)?.blocked === false; },
  };
}

export const MAP = createMap();
export default MAP;
