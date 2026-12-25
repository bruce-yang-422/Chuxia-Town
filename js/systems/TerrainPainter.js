import { TILE_W, TILE_H } from '../core/IsoMath.js';
import { TILE_COLORS } from '../data/visuals.js';

const WATER = 'tile_water_01';
const SHADE = [0, 0.12, 0.25, 0.42];
const RESOLUTION = 4;
const PIXEL_W = TILE_W * RESOLUTION;
const PIXEL_H = TILE_H * RESOLUTION;

export class TerrainPainter {
  stamps = new Map();
  textures = new Map();

  constructor(ctx, assets) {
    this.ctx = ctx;
    this.assets = assets;
    this.edgeMasks = Array.from({ length: 4 }, (_, edge) => this.makeEdgeMask(edge));
    this.blend = this.makeCanvas();
  }

  makeCanvas() {
    const canvas = this.ctx.canvas.ownerDocument.createElement('canvas');
    canvas.width = PIXEL_W;
    canvas.height = PIXEL_H;
    return canvas;
  }

  eachDiamondRow(callback) {
    for (let y = 0; y < PIXEL_H; y++) {
      const width = 2 + 4 * Math.min(y, PIXEL_H - 1 - y);
      callback(y, (PIXEL_W - width) / 2, width);
    }
  }

  makeEdgeMask(edge) {
    const canvas = this.makeCanvas();
    const ctx = canvas.getContext('2d');
    const mask = ctx.createImageData(PIXEL_W, PIXEL_H);
    this.eachDiamondRow((y, start, width) => {
      for (let x = start; x < start + width; x++) {
        const u = (y + 0.5) / PIXEL_H + (x + 0.5 - PIXEL_W / 2) / PIXEL_W;
        const v = (y + 0.5) / PIXEL_H - (x + 0.5 - PIXEL_W / 2) / PIXEL_W;
        const distance = [u, v, 1 - u, 1 - v][edge];
        mask.data[(y * PIXEL_W + x) * 4 + 3] = Math.round(128 * Math.max(0, 1 - distance / 0.36));
      }
    });
    ctx.putImageData(mask, 0, 0);
    return canvas;
  }

  texture(id, phase) {
    const key = id === WATER ? id + phase : id;
    if (this.textures.has(key)) return this.textures.get(key);
    const canvas = this.makeCanvas();
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = TILE_COLORS[id] ?? '#343f32';
    this.eachDiamondRow((y, x, width) => ctx.fillRect(x, y, width, 1));
    ctx.scale(RESOLUTION, RESOLUTION);
    this.assets?.draw(ctx, 'tiles', id, { x: TILE_W / 2, y: TILE_H / 2, time: phase / 2 });
    this.textures.set(key, canvas);
    return canvas;
  }

  stamp(tile, phase) {
    const { tileId, edges, shade = 0 } = tile;
    if (!edges && !shade) return this.texture(tileId, phase);
    const waterPhase = tileId === WATER || edges?.includes(WATER) ? phase : 0;
    const key = [tileId, ...(edges ?? []), shade, waterPhase].join('|');
    if (this.stamps.has(key)) return this.stamps.get(key);
    if (this.stamps.size >= 192) this.stamps.delete(this.stamps.keys().next().value);
    const canvas = this.makeCanvas();
    const ctx = canvas.getContext('2d');
    ctx.drawImage(this.texture(tileId, phase), 0, 0);
    edges?.forEach((id, i) => {
      if (!id) return;
      const blend = this.blend.getContext('2d');
      blend.clearRect(0, 0, PIXEL_W, PIXEL_H);
      blend.drawImage(this.texture(id, phase), 0, 0);
      blend.globalCompositeOperation = 'destination-in';
      blend.drawImage(this.edgeMasks[i], 0, 0);
      blend.globalCompositeOperation = 'source-over';
      ctx.drawImage(this.blend, 0, 0);
    });
    if (shade) {
      ctx.globalCompositeOperation = 'source-atop';
      ctx.fillStyle = 'rgba(21,34,31,' + SHADE[shade] + ')';
      ctx.fillRect(0, 0, PIXEL_W, PIXEL_H);
    }
    this.stamps.set(key, canvas);
    return canvas;
  }

  draw(map, viewport, time) {
    const corners = [viewport.toGrid(0, 0), viewport.toGrid(viewport.width, 0),
      viewport.toGrid(0, viewport.height), viewport.toGrid(viewport.width, viewport.height)];
    const xMin = Math.min(...corners.map(point => point.x)) - 1;
    const yMin = Math.min(...corners.map(point => point.y)) - 1;
    const xMax = Math.max(...corners.map(point => point.x)) + 1;
    const yMax = Math.max(...corners.map(point => point.y)) + 1;
    const phase = Math.floor(time * 2) % 2;
    const halfW = TILE_W / 2;
    const halfH = TILE_H / 2;
    const origin = viewport.toScreen({ x: xMin, y: yMin });

    for (let y = yMin; y <= yMax; y++) {
      const rowX = Math.round(origin.x - (y - yMin) * halfW);
      const rowY = Math.round(origin.y + (y - yMin) * halfH);
      const first = Math.max(xMin, xMin + Math.ceil((-halfW - rowX) / halfW),
        xMin + Math.ceil((-halfH - rowY) / halfH));
      const last = Math.min(xMax, xMin + Math.floor((viewport.width + halfW - rowX) / halfW),
        xMin + Math.floor((viewport.height + halfH - rowY) / halfH));
      for (let x = first; x <= last; x++) {
        const tile = map.getTile(x, y) ?? map.sceneryTile?.(x, y);
        if (!tile) continue;
        const dx = rowX + (x - xMin) * halfW - halfW;
        const dy = rowY + (x - xMin) * halfH - halfH;
        this.ctx.drawImage(this.stamp(tile, phase), dx, dy, TILE_W, TILE_H);
      }
    }
  }
}

export default TerrainPainter;
