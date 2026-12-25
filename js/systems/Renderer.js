import { clamp, gridToScreen, screenToGrid, TILE_W, TILE_H } from '../core/IsoMath.js';
import { CLASS_COLORS, PROP_FRAMES, VFX_FRAMES } from '../data/visuals.js';
import TerrainPainter from './TerrainPainter.js';

const vfxColors = {
  vfx_arrow: '#e4d8ab', vfx_energy_bolt: '#abf0ff', vfx_fireball_proj: '#f7803f',
  vfx_fireball_aoe: '#ee7e35', vfx_slash: '#e0e9eb', vfx_heal: '#a9ef8a',
  vfx_level_up: '#f4d375', vfx_stun: '#f2cf68', vfx_enchant_success: '#fff1a8',
  vfx_enchant_fail: '#83baff', vfx_teleport: '#c3e9ee', vfx_polymorph: '#c27d71',
};

const assetFps = { vfx_level_up: 10, vfx_enchant_fail: 12, vfx_stun: 9 };
const MIN_ZOOM = 1;
const MAX_ZOOM = 3.25;

function byDepth(a, b) {
  return (a.entity.x + a.entity.y) - (b.entity.x + b.entity.y) || a.layer - b.layer ||
    a.entity.x - b.entity.x;
}

export class Renderer {
  hover = null;
  layers = [];
  zoom = null;
  manualZoom = false;

  constructor(canvas, { assets, camera } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.assets = assets;
    this.terrain = new TerrainPainter(this.ctx, assets);
    this.camera = camera;
    this.resize(canvas.clientWidth || canvas.width, canvas.clientHeight || canvas.height);
  }

  resize(width, height, scale = 1) {
    this.cssWidth = Math.max(1, width);
    this.cssHeight = Math.max(1, height);
    this.scale = Math.max(1, scale);
    this.canvas.width = Math.round(this.cssWidth * this.scale);
    this.canvas.height = Math.round(this.cssHeight * this.scale);
    if (!this.manualZoom) this.zoom = clamp(this.cssHeight / 720 * 1.5, 1.5, 2.65);
    this.camera?.resize(this.width, this.height);
  }

  get width() { return this.cssWidth / this.zoom; }
  get height() { return this.cssHeight / this.zoom; }
  zoomBy(delta) {
    this.manualZoom = true;
    const zoom = clamp(this.zoom * Math.exp(-clamp(delta, -130, 130) * 0.002), MIN_ZOOM, MAX_ZOOM);
    if (zoom !== this.zoom) {
      this.zoom = zoom;
      this.camera?.resize(this.width, this.height);
    }
    return this.zoom;
  }

  get viewport() { return this.camera ?? { x: 0, y: 0 }; }
  toScreen(entity) { return gridToScreen(entity.x, entity.y, this.viewport); }
  toGrid(x, y) { return screenToGrid(x, y, this.viewport); }
  pointerToGrid(x, y) { return this.toGrid(x / this.zoom, y / this.zoom); }
  inView(point, xPad = 0, yPad = xPad) {
    return point.x >= -xPad && point.x <= this.width + xPad && point.y >= -yPad && point.y <= this.height + yPad;
  }

  draw(world) {
    if (world.camera && this.camera !== world.camera) {
      this.camera = world.camera;
      this.camera.resize(this.width, this.height);
    }
    const scale = this.scale * this.zoom;
    this.ctx.setTransform(scale, 0, 0, scale, 0, 0);
    this.ctx.imageSmoothingEnabled = true;
    this.ctx.imageSmoothingQuality = 'medium';
    this.ctx.fillStyle = '#14181b';
    this.ctx.fillRect(0, 0, this.width, this.height);
    if (!world.player) return;
    const time = world.player.statsLog.playTimeSec;
    this.terrain.draw(world.map, this, time);
    this.drawMarker(world.moveMarker, this.hover);
    for (const monster of world.monsters) {
      if (monster.chargingSkill) this.drawWarning(monster.chargingSkill);
    }
    this.layers = this.collectLayers(world);
    for (const entry of this.layers) this.drawGround(entry, time, world);
    for (const entry of this.layers) {
      if (entry.kind === 'prop') this.drawProp(entry, time);
      else if (entry.kind !== 'drop') this.drawActor(entry);
    }
    for (const effect of world.effects) this.drawEffect(effect);
    for (const projectile of world.projectiles) this.drawProjectile(projectile);
    for (const entry of this.layers) this.drawLabel(entry, world);
    for (const text of world.texts) this.drawText(text);
  }

  collectLayers(world, selectableOnly = false) {
    const result = [];
    const add = (entity, kind, layer, margin) => {
      const point = this.toScreen(entity);
      if (this.inView(point, margin, margin)) result.push({ entity, point, kind, layer });
    };
    if (!selectableOnly) {
      for (const prop of world.map.props) add(prop, 'prop', 1, 185);
      add(world.player, 'player', 4, 80);
    }
    for (const drop of world.drops) add(drop, 'drop', 0, 40);
    for (const npc of world.npcs) add(npc, 'npc', 2, 90);
    for (const monster of world.monsters) {
      if (monster.alive || monster.deadTime < 2) add(monster, 'monster', monster.alive ? 3 : 0, monster.isBoss ? 125 : 80);
    }
    return result.sort(byDepth);
  }

  drawGround({ entity, point, kind }, time, world) {
    const { x, y } = point;
    if (kind === 'prop') return;
    if (kind === 'drop') {
      const ctx = this.ctx;
      ctx.save();
      ctx.globalAlpha = entity.opacity;
      if (!this.assets?.draw(ctx, 'drops', entity.assetId, { x, y, frame: entity.variant })) {
        this.ellipse(x, y, 6, 3, entity.rare ? '#99662d' : '#665748');
        this.diamond(x, y - 3, entity.rare ? 5 : 3, 3, entity.rare ? '#eaca76' : '#dbd6c7');
      }
      const pulse = (Math.sin(time * 6 + entity.age) + 1) * 0.5;
      ctx.globalAlpha *= 0.5 + pulse * 0.5;
      const sparkle = entity.rare && this.assets?.draw(ctx, 'vfx', 'vfx_drop_sparkle', {
        x: x + 4, y: y - 11, scale: 0.2 + pulse * 0.28, rotation: time,
      });
      if (!sparkle) this.star(x + 4, y - 11, (entity.rare ? 6 : 3) * (0.55 + pulse * 0.45),
        entity.rare ? '#ffe5a5' : '#e2e6df');
      ctx.restore();
      return;
    }
    if (entity.stationaryProp) {
      if (this.hover?.target === entity) this.ellipse(x, y, 27, 13.5, '#76582f55', '#e8bd65');
      return;
    }
    this.ellipse(x + 2, y + 1, entity.isBoss ? 31 : 14, entity.isBoss ? 11 : 5, 'rgba(11,14,23,0.45)');
    const highlighted = this.hover?.target === entity || (kind === 'monster' && world.selected === entity);
    if (highlighted && entity.alive) {
      const radius = entity.isBoss ? 33 : 20;
      this.ellipse(x, y, radius, radius / 2, kind === 'monster' ? '#7e27245c' : '#76582f55',
        kind === 'monster' ? '#e85d55' : '#e8bd65');
    }
  }

  drawProp({ entity, point }, time) {
    const { scale = 1, mirrored } = entity;
    const options = { ...point, scale, time: time + entity.x * 0.13 };
    if (mirrored) {
      this.ctx.save();
      this.ctx.translate(Math.round(point.x), 0);
      this.ctx.scale(-1, 1);
      const painted = this.assets?.draw(this.ctx, 'props', entity.assetId, { ...options, x: 0 });
      this.ctx.restore();
      if (painted) return;
    } else if (this.assets?.draw(this.ctx, 'props', entity.assetId, options)) return;

    const { x, y } = point;
    const id = entity.assetId;
    if (id.includes('fence') || id.includes('rack')) {
      const side = id === 'prop_fence_sw' ? -1 : 1;
      const width = id === 'prop_fence_post' ? 1 : 28;
      this.polygon([[x - width, y - width / 2 * side - 17], [x + width, y + width / 2 * side - 17],
        [x + width, y + width / 2 * side - 8], [x - width, y - width / 2 * side - 8]], '#715139', '#372a23');
      this.ctx.fillStyle = '#987055';
      this.ctx.fillRect(x - 3, y - 25, 6, 26);
    } else if (id.includes('tree')) {
      const dead = id.includes('dead');
      this.ctx.fillStyle = dead ? '#6b6357' : '#463529';
      this.ctx.fillRect(x - 5, y - 58, 10, 59);
      for (let i = 0; i < 3; i++) {
        this.polygon([[x - 33 + i * 5, y - 29 - i * 15], [x - 3, y - 66 - i * 14],
          [x + 30 - i * 5, y - 32 - i * 15], [x + 4, y - 23 - i * 15]],
        dead ? '#544e48' : ['#263c32', '#30493a', '#395443'][i], '#26302a');
      }
    } else if (/^prop_(fern|reeds|thicket)/.test(id)) {
      const color = id.includes('reeds') ? '#77754b' : '#425a3a';
      this.ellipse(x, y, 12, 4, '#1c242688');
      for (const shift of [-8, -4, 0, 4, 8]) {
        this.polygon([[x + shift, y - 19 + Math.abs(shift)], [x + shift + 3, y - 2], [x - 2, y + 2]], color);
      }
    } else if (id === 'prop_torch') {
      this.ctx.fillStyle = '#57443a';
      this.ctx.fillRect(x - 2, y - 25, 4, 26);
      this.ellipse(x, y - 28, 4, 6 + Math.sin(time * 14 + x), '#e89a3c');
      this.ellipse(x - 1, y - 27, 2, 3, '#ffe296');
    } else if (id === 'prop_well') {
      this.ellipse(x, y - 3, 22, 13, '#56534d', '#362f2b');
      this.ellipse(x, y - 10, 18, 8, '#292c36', '#a09781');
      this.polygon([[x - 25, y - 31], [x, y - 48], [x + 25, y - 31], [x, y - 22]], '#77503b', '#3e2927');
    } else if (id.includes('stall')) {
      this.ctx.fillStyle = '#563f2e';
      this.ctx.fillRect(x - 28, y - 33, 56, 34);
      this.polygon([[x - 37, y - 35], [x - 13, y - 62], [x + 29, y - 49],
        [x + 36, y - 29], [x + 5, y - 20]], id.includes('weapon') ? '#804638' : '#937e53', '#48352c');
    } else {
      const large = id.includes('entrance') || id.includes('large') || id.includes('cliff');
      const stone = id.includes('monolith') || id.includes('gravestone');
      const width = large ? 46 : stone ? 13 : 18;
      const height = id.includes('entrance') ? 66 : stone ? 47 : large ? 41 : 17;
      this.polygon([[x - width, y - 8], [x - width * 0.67, y - height], [x + width * 0.32, y - height - 4],
        [x + width, y - height * 0.52], [x + width, y - 3], [x, y + 5]], '#57595e', '#34323a');
      if (id.includes('entrance')) this.ellipse(x, y - 17, 26, 23, '#151820');
      if (id.includes('monolith')) this.star(x, y - 28, 8, '#87c7f0');
    }
  }

  drawActor({ entity, point, kind }) {
    if (entity.stationaryProp) return;
    const id = entity.displaySprite ?? entity.spriteId;
    if (this.assets?.drawSprite(this.ctx, id, { ...point, dir: entity.direction,
      anim: entity.animation, time: entity.animationTime })) return;
    this.fallbackActor(entity, point, kind);
  }

  fallbackActor(entity, { x, y }, kind) {
    const colors = { mob_slime: '#6b9255', mob_scarecrow: '#b08b55', mob_floating_eye: '#b59aa4',
      mob_orc: '#769369', mob_orc_archer: '#8b9c6b', mob_orc_fighter: '#9b6b52',
      mob_skeleton: '#c4baa0', mob_skeleton_archer: '#9b87a9', mob_ghoul: '#83915f' };
    const color = kind === 'player' ? CLASS_COLORS[entity.classId] :
      kind === 'npc' ? '#b69a65' : colors[entity.monsterId] ?? '#a59b8e';
    const scale = entity.isBoss ? 2 : 1;
    if (!entity.alive) {
      this.ellipse(x, y - 2, 15 * scale, 5 * scale, color);
      return;
    }
    if (entity.monsterId === 'mob_slime') {
      this.ellipse(x, y - 9, 13, 10 + Math.sin(entity.animationTime * 8), color, '#354332');
      this.ellipse(x - 4, y - 13, 4, 2, '#a4b977');
      return;
    }
    const hop = entity.moving ? Math.abs(Math.sin(entity.animationTime * 17)) * 3 : 0;
    const sx = scale * (entity.direction.endsWith('w') ? -1 : 1);
    this.ctx.save();
    this.ctx.translate(x, y - hop);
    this.ctx.scale(sx, scale);
    this.polygon([[-12, -27], [-7, -37], [7, -37], [12, -25], [8, -5], [-9, -5]],
      color, '#30303a');
    this.ellipse(2, -39, 8, 7, '#b69a7d', '#40363a');
    this.ctx.fillStyle = '#e2d5b9';
    this.ctx.fillRect(5, -41, 2, 1);
    this.polygon([[7, -20], [12, -23], [21, -39], [18, -20], [12, -12]], '#c8cdd1', '#413c43');
    this.ctx.restore();
  }

  drawMarker(marker, hover) {
    if (hover?.kind === 'ground') {
      const { x, y } = this.toScreen(hover);
      this.diamond(x, y, 30, 15, null, 'rgba(255,255,255,0.18)');
    }
    if (!marker) return;
    const { x, y } = this.toScreen(marker);
    const fade = 1 - marker.age / marker.duration;
    const width = 16 + (1 - fade) * 17;
    this.diamond(x, y, width, width / 2, null, 'rgba(123,240,131,' + fade + ')');
  }

  drawWarning(skill) {
    const { x, y } = this.toScreen(skill);
    const rx = skill.radius * (TILE_W / 2) * Math.SQRT2;
    const progress = 1 - skill.remainingSec / skill.duration;
    const image = this.assets?.getImage?.('vfx', 'vfx_boss_warning');
    const ctx = this.ctx;
    ctx.save();
    ctx.globalAlpha = 0.55 + 0.4 * progress;
    if (image) ctx.drawImage(image, x - rx, y - rx / 2, rx * 2, rx);
    else this.ellipse(x, y, rx, rx / 2, '#a9283677', '#ff534e', 2);
    this.ellipse(x, y, rx * (0.25 + 0.7 * progress), rx / 2 * (0.25 + 0.7 * progress), null, '#ffac79');
    ctx.restore();
  }

  drawEffect(effect) {
    if (effect.assetId === 'vfx_stun' && !effect.entity?.stunned) return;
    const { x, y } = this.toScreen(effect.entity ?? effect);
    if (!this.inView({ x, y }, 192)) return;
    const progress = clamp(effect.age / effect.duration, 0, 1);
    const def = this.assets?.getDef?.('vfx', effect.assetId);
    const frames = def?.frames ?? VFX_FRAMES[effect.assetId]?.[4] ?? 1;
    const fps = def?.fps ?? assetFps[effect.assetId] ?? 8;
    const time = effect.loop ? effect.age : progress * frames / fps;
    this.ctx.save();
    if (!this.assets?.draw(this.ctx, 'vfx', effect.assetId, { x, y, time, loop: effect.loop })) {
      this.ctx.globalAlpha = effect.loop ? 1 : 1 - progress;
      const color = vfxColors[effect.assetId];
      const radius = 7 + progress * 24;
      this.ellipse(x, y, radius, radius * 0.5, null, color);
      for (let i = 0; i < 5; i++) {
        const angle = i * Math.PI * 0.4 + effect.age * 2;
        this.star(x + Math.cos(angle) * radius, y - 12 - progress * 23 + Math.sin(angle) * radius * 0.6,
          2 + (i % 3), color);
      }
    }
    this.ctx.restore();
  }

  drawProjectile(projectile) {
    const { x, y } = this.toScreen(projectile);
    if (!this.inView({ x, y }, 36)) return;
    const ctx = this.ctx;
    ctx.save();
    if (!this.assets?.draw(ctx, 'vfx', projectile.assetId, { x, y: y - 24, time: projectile.age, rotation: projectile.angle })) {
      ctx.translate(x, y - 24);
      ctx.rotate(projectile.angle);
      this.polygon([[-11, -1], [4, -2], [9, 0], [4, 2], [-11, 1]], vfxColors[projectile.assetId]);
    }
    ctx.restore();
  }

  drawLabel({ entity, point, kind }, world) {
    const { x, y } = point;
    const hovered = this.hover?.target === entity;
    if (kind === 'prop') return;
    if (kind === 'drop') {
      if (hovered) this.label(entity.name, x, y - 32, entity.rare ? '#f0cb7c' : '#ffffff', 12, true);
      return;
    }
    if (!entity.alive) return;
    if (kind === 'player') {
      this.label(entity.name, x, y - 58, entity.nameColor, 13);
      return;
    }
    if (kind === 'npc') {
      this.label(entity.name, x, y - (entity.stationaryProp ? 80 : 57), hovered ? '#fff1a8' : '#e3c174', 12);
      return;
    }
    const base = y - (entity.isBoss ? 109 : 52);
    if (entity.isBoss || hovered || world.selected === entity) {
      this.label('Lv.' + entity.level + ' ' + entity.name, x, base - 10,
        entity.isBoss ? '#e486c7' : '#f0e5d7', entity.isBoss ? 15 : 12);
    }
    if (entity.hp < entity.maxHp || hovered || world.selected === entity) {
      const width = entity.isBoss ? 66 : 44;
      this.ctx.fillStyle = '#281d24';
      this.ctx.fillRect(Math.round(x - width / 2), Math.round(base), width, 5);
      this.ctx.fillStyle = '#bd3839';
      this.ctx.fillRect(Math.round(x - width / 2 + 1), Math.round(base + 1),
        Math.ceil((width - 2) * entity.hp / entity.maxHp), 3);
    }
  }

  drawText(text) {
    const { x, y } = this.toScreen(text);
    const fade = clamp((text.duration - text.age) / 0.3, 0, 1);
    const scale = 1 + (text.large ? 0.35 : 0.12) * (1 - Math.min(1, text.age / 0.15));
    this.ctx.save();
    this.ctx.globalAlpha = fade;
    this.label(text.text, x + text.offset, y - text.height - text.age * 36 / text.duration,
      text.color, Math.round((text.large ? 20 : 15) * scale));
    this.ctx.restore();
  }

  label(text, x, y, color, size, background = false) {
    const ctx = this.ctx;
    ctx.font = 'bold ' + size + 'px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (background) {
      const w = ctx.measureText(text).width + 14;
      ctx.fillStyle = 'rgba(16,16,20,0.8)';
      ctx.fillRect(x - w / 2, y - size / 2 - 3, w, size + 6);
    }
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#201b21';
    ctx.strokeText(text, x, y);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
  }

  polygon(points, fill, stroke) {
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (const point of points.slice(1)) ctx.lineTo(...point);
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.lineWidth = 1; ctx.strokeStyle = stroke; ctx.stroke(); }
  }

  diamond(x, y, rx, ry, fill, stroke) {
    this.polygon([[x, y - ry], [x + rx, y], [x, y + ry], [x - rx, y]], fill, stroke);
  }

  ellipse(x, y, rx, ry, fill, stroke, width = 1) {
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.lineWidth = width; ctx.strokeStyle = stroke; ctx.stroke(); }
  }

  star(x, y, radius, color) {
    this.polygon([[x, y - radius], [x + 1, y - 1], [x + radius, y], [x + 1, y + 1],
      [x, y + radius], [x - 1, y + 1], [x - radius, y], [x - 1, y - 1]], color);
  }

  hitTest(x, y, world) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
    x /= this.zoom;
    y /= this.zoom;
    const layers = this.collectLayers(world, true).reverse();
    for (const kind of ['monster', 'npc', 'drop']) {
      for (const entry of layers) {
        if (entry.kind !== kind || entry.entity.alive === false) continue;
        const wide = entry.entity.isBoss ? 31 : 19;
        const height = entry.entity.isBoss ? 102 : entry.entity.stationaryProp ? PROP_FRAMES.prop_monolith[3] - 7 :
          kind === 'drop' ? 30 : 48;
        if (Math.abs(x - entry.point.x) <= wide && y >= entry.point.y - height && y <= entry.point.y + 7) {
          return { kind, target: entry.entity };
        }
      }
    }
    const tile = this.toGrid(x, y);
    return { ...tile, kind: world.map.isWalkable(tile.x, tile.y) ? 'ground' : 'blocked' };
  }

  setHover(hit, world) {
    this.hover = hit;
    world.setHovered(hit?.kind === 'monster' ? hit.target : null);
  }
}

export default Renderer;
