import { NPCS } from './npcs.js';

export const MAP_SIZE = 112;
const MIN = -24;
const MAX = MIN + MAP_SIZE - 1;
export const MAP_BOUNDS = Object.freeze({ minX: MIN, minY: MIN, maxX: MAX, maxY: MAX });
export const VILLAGE_BOUNDS = Object.freeze({ minX: 24, minY: 24, maxX: 39, maxY: 39 });
export const VILLAGE_SPAWN = Object.freeze({ x: 32, y: 33 });
export const TOAD_LANDING = Object.freeze({ x: 28, y: 18 });
export const BOSS_NO_TELEPORT = Object.freeze({ xMin: 4, xMax: 15, yMin: 4, yMax: 15 });
export const ZONES = Object.freeze({
  village: { zoneId: 'village', zoneName: '初霞鎮', zoneType: 'safe', color: '#6e6a63' },
  meadow: { zoneId: 'meadow', zoneName: '靈藥外野', zoneType: 'normal', color: '#4e6e3a' },
  forest: { zoneId: 'forest', zoneName: '妖霧林', zoneType: 'normal', color: '#2e452c' },
  mine: { zoneId: 'mine', zoneName: '幽冥礦墟', zoneType: 'combat', color: '#3b3d42' },
});

export function getZone(x, y) {
  x = Math.round(x);
  y = Math.round(y);
  const village = VILLAGE_BOUNDS;
  if (x >= village.minX && x <= village.maxX && y >= village.minY && y <= village.maxY) return ZONES.village;
  const mineSouth = 38.5 + Math.sin(x * 0.19) * 3 + Math.sin(x * 0.37) * 1.5;
  const mineEast = (y >= 24 ? 23 : 19) + Math.sin(y * 0.16) * 1.1;
  if (x <= mineEast && y <= mineSouth) return ZONES.mine;
  const forestSouth = 56 + Math.sin(x * 0.15) * 5 + Math.cos(x * 0.31) * 2;
  if (y <= 23 || (x >= 40 && y <= forestSouth)) return ZONES.forest;
  return ZONES.meadow;
}

export function isBossArea(x, y) {
  const { xMin, xMax, yMin, yMax } = BOSS_NO_TELEPORT;
  return x >= xMin && x <= xMax && y >= yMin && y <= yMax;
}

const spawnGroups = {
  mob_scarecrow: [[30, 43], [32, 44], [35, 43], [36, 46], [30, 46]],
  mob_slime: [[26, 43], [29, 47], [32, 49], [25, 49], [33, 46], [29, 52], [-10, 48], [22, 64], [40, 67]],
  mob_gremlin: [[38, 43], [37, 49], [36, 52], [31, 55], [23, 53], [21, 47], [-4, 66], [8, 74], [52, 69]],
  mob_floating_eye: [[28, 55], [36, 56], [35, 59], [23, 57], [28, 73], [45, 76], [72, 68]],
  mob_orc: [[42, 31], [44, 35], [42, 37], [41, 26], [28, 20], [36, 20], [46, 29], [43, 42], [63, 31], [36, -7]],
  mob_orc_archer: [[46, 39], [47, 27], [42, 22], [48, 17], [38, 14], [49, 45], [68, 21], [52, -9]],
  mob_dwarf: [[48, 33], [50, 39], [53, 32], [51, 22], [33, 13], [46, 13], [55, 42], [74, 37], [33, -11]],
  mob_orc_fighter: [[55, 35], [55, 28], [58, 21], [53, 13], [44, 8], [29, 9], [53, 49], [72, 12], [69, 47]],
  mob_skeleton: [[21, 32], [18, 36], [16, 31], [20, 25], [14, 26], [17, 22], [13, 34], [-5, 29], [-10, 17]],
  mob_ghoul: [[11, 23], [14, 20], [9, 30], [18, 15], [13, 15], [8, 17], [-10, 5], [8, -10]],
  mob_skeleton_archer: [[18, 18], [16, 11], [11, 14], [8, 21], [5, 26], [-12, -5], [14, -10]],
  mob_spirit_toad: [[27, 17]],
  boss_giant_skeleton_guard: [[10, 10]],
};

export const SPAWNS = Object.freeze(Object.entries(spawnGroups).flatMap(([monsterId, coords]) =>
  coords.map(([x, y], index) => ({ id: monsterId + '_' + index, monsterId, x, y }))));

const terrain = {
  village: ['tile_cobble_01', 'tile_cobble_02'],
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
  [[32.5, 24], [32.5, 21], [28, 18], [26, 16]],
  [[32.5, 23], [32.5, 21], [30, 16], [29, 8], [34, 1], [34, -15]],
  [[32.5, 39], [32.5, 47], [31, 54], [34, 62], [41, 67], [49, 66], [61, 67], [73, 71]],
  [[39, 32.5], [44, 32.5], [49, 34], [55, 31], [62, 33], [68, 28], [78, 24]],
  [[24, 32.5], [18, 32.5], [14, 30], [10, 27], [9, 20], [11, 14], [10, 10]],
  [[10, 19], [2, 17], [-6, 19], [-15, 15]],
  [[10, 10], [5, 4], [0, -2], [4, -12]],
  [[31, 54], [26, 56], [23, 61], [18, 62], [15, 69], [6, 73], [-5, 67]],
  [[68, 28], [64, 20], [64, 13], [61, 6], [54, 1], [42, 1], [34, 1]],
];
const roadSegments = routes.flatMap(path => path.slice(1).map((end, i) => [path[i], end]));
const ponds = [[5.8, 55, 10, 7.5], [71, 75, 7.6, 5.1], [56, 9, 5.2, 3.6], [-6.5, 52, 3.6, 2.5]];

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
  const road = roadDistance <= 1.17 + sample * 0.27 || (x === 32 || x === 33) && y >= 39 && y <= 47;
  const water = zone !== ZONES.village && lake < 0;
  let tileId = sample < 0.72 ? options[0] : options[sample > 0.91 && options[2] ? 2 : 1];
  let surface = options[0];
  if (water) tileId = surface = 'tile_water_01';
  else if (zone === ZONES.village && (x === 24 || y === 24 || x === 39 || y === 39)) tileId = 'tile_cobble_border';
  else if (zone !== ZONES.village && road) tileId = surface = 'tile_dirt_path';
  else if (x >= 29 && x <= 36 && y >= 42 && y <= 46) tileId = surface = 'tile_dirt_01';
  else if (isBossArea(x, y) && sample > 0.67) tileId = 'tile_rock_cracked';
  return { x, y, tileId, surface, zone, shade: 0, shore: lake < 1.95 && !water, blocked: water, road };
}

const index = (x, y) => (x - MIN) + (y - MIN) * MAP_SIZE;
const adjacent = [[-1, 0], [0, -1], [1, 0], [0, 1]];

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
  const anchors = [...SPAWNS, ...Object.values(NPCS), VILLAGE_SPAWN, { x: 32, y: 32 }, { x: 8, y: 8 }, { x: 11, y: 45 }, TOAD_LANDING, { x: 26, y: 15 }];
  const cells = Array.from({ length: MAP_SIZE ** 2 }, (_, i) =>
    terrainCell(MIN + i % MAP_SIZE, MIN + Math.floor(i / MAP_SIZE)));

  function getTile(x, y) {
    if (!Number.isInteger(x) || !Number.isInteger(y) || x < MIN || y < MIN || x > MAX || y > MAX) return null;
    return cells[index(x, y)];
  }

  function prop(assetId, x, y, blocked = true, { scale = 1, mirrored = false, footprint = [[0, 0]] } = {}) {
    props.push({ id: assetId + '@' + x + ',' + y, assetId, x, y, blocked, scale, mirrored });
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

  for (const side of [VILLAGE_BOUNDS.minX, VILLAGE_BOUNDS.maxX]) {
    for (let i = VILLAGE_BOUNDS.minX; i <= VILLAGE_BOUNDS.maxX; i++) {
      if (i === 32 || i === 33) continue;
      const corner = i === VILLAGE_BOUNDS.minX || i === VILLAGE_BOUNDS.maxX;
      prop(corner ? 'prop_fence_post' : 'prop_fence_se', i, side);
      if (!corner) prop('prop_fence_sw', side, i);
    }
  }
  prop('prop_well', 32, 32);
  prop('prop_monolith', 32, 28);
  const terrace = [[0, 0], [-1, 0]];
  const square = [...terrace, [0, -1], [-1, -1]];
  prop('prop_scripture_pavilion', 37, 27, true, { footprint: square });
  prop('prop_alchemy_hall', 29, 29, true, { footprint: terrace });
  prop('prop_forge_hall', 27, 31, true, { footprint: terrace });
  prop('prop_treasure_shop', 37, 31, true, { footprint: terrace });
  prop('prop_spirit_storehouse', 27, 37, true, { footprint: square });
  prop('prop_teleport_array', 28, 27, false);
  prop('prop_mine_entrance', 26, 15, true, { scale: 0.7 });
  prop('prop_bones_01', 25, 16, false);
  prop('prop_mine_entrance', 8, 8);
  for (const y of [42, 44, 45, 47]) {
    prop('prop_fence_sw', 28, y);
    prop('prop_fence_sw', 37, y);
  }
  for (const x of [30, 35, 36]) prop('prop_fence_se', x, 47);
  prop('prop_training_dummy_rack', 35, 42);
  for (const [x, y] of [[31, 25], [34, 25], [26, 16], [31, 38], [34, 38], [25, 31], [38, 34],
    [41, 30], [46, 23], [11, 9], [7, 9], [27, 56], [43, 66], [56, 31], [65, 29], [-4, 19]]) {
    prop('prop_torch', x, y, false);
  }

  for (const cell of cells) {
    const { x, y, zone } = cell;
    const key = index(x, y);
    if (zone === ZONES.village || reserved.has(key) || occupied.has(key) ||
        x >= 8 && x <= 14 && y >= 8 && y <= 13 || x >= 28 && x <= 36 && y >= 40 && y <= 48) continue;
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
    village: VILLAGE_BOUNDS,
    getTile, getZone, sceneryTile,
    isWalkable(x, y) { return getTile(x, y)?.blocked === false; },
  };
}

export const MAP = createMap();
export default MAP;
