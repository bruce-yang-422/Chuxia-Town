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

// Grip points are measured in each weapon PNG's 128 px source coordinates.
const weaponArt = {
  sword: { grip: [91, 30], axis: 2.34, size: 39, carry: 1.12, clip: 'slash', swing: [-1.87, 0.58] },
  blade: { grip: [40, 90], axis: -0.79, size: 39, carry: 1.34, clip: 'slash', swing: [-1.38, 0.96] },
  spear: { grip: [53, 75], axis: -0.80, size: 67, carry: -1.71, clip: 'thrust', swing: [-0.28, 0.09] },
  halberd: { grip: [51, 77], axis: -0.75, size: 59, carry: -1.29, clip: 'thrust', swing: [-1.07, 0.29] },
  bow: { grip: [51, 65], axis: -0.94, size: 43, carry: -0.92, clip: 'aim', swing: [-1.25, -1.15] },
  crossbow: { grip: [73, 54], axis: 2.33, size: 34, carry: 0.65, clip: 'aim', swing: [0.20, 0.10] },
  hidden: { grip: [78, 44], axis: 2.46, size: 16, carry: 1.09, clip: 'throw', swing: [-0.42, 0.33] },
  staff: { grip: [50, 78], axis: -0.83, size: 59, carry: -1.67, clip: 'slash', swing: [-1.91, 0.79] },
};

const carryHand = {
  male: {
    se: [[-4, -23], [-8, -25], [-4, -23], [-11, -25], [-3, -23]],
    ne: [[11, -23], [14, -34], [11, -23], [15, -34], [11, -23]],
  },
  female: {
    se: [[-5, -22], [-7, -23], [-5, -22], [0, -22], [-5, -22]],
    ne: [[7, -24], [12, -26], [7, -24], [11, -27], [7, -24]],
  },
};

const femaleAttackHands = {
  se: { slash: [[-6, -45], [17, -22]], thrust: [[4, -26], [21, -22]],
    aim: [[20, -38], [20, -39]], throw: [[-5, -24], [25, -36]] },
  ne: { slash: [[0, -46], [21, -23]], thrust: [[10, -23], [24, -24]],
    aim: [[20, -40], [21, -40]], throw: [[-2, -25], [24, -40]] },
};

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
      for (const prop of world.map.props) add(prop, 'prop', 1, Math.max(185, 160 * (prop.scale ?? 1)));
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
      const scale = entity.drawScale;
      ctx.save();
      ctx.globalAlpha = entity.opacity;
      if (!this.assets?.draw(ctx, 'drops', entity.assetId, { x, y, frame: entity.variant, scale })) {
        this.ellipse(x, y, 5 * scale, 2.5 * scale, entity.rare ? '#99662d' : '#665748');
        this.diamond(x, y - 3 * scale, (entity.rare ? 6 : 4) * scale, 3 * scale,
          entity.rare ? '#eaca76' : '#dbd6c7');
      }
      const pulse = (Math.sin(time * 6 + entity.age) + 1) * 0.5;
      ctx.globalAlpha *= 0.5 + pulse * 0.5;
      const sparkle = entity.rare && this.assets?.draw(ctx, 'vfx', 'vfx_drop_sparkle', {
        x: x + 4 * scale, y: y - 11 * scale, scale: (0.2 + pulse * 0.28) * scale, rotation: time,
      });
      if (!sparkle) this.star(x + 4 * scale, y - 11 * scale, (entity.rare ? 6 : 3) * (0.55 + pulse * 0.45) * scale,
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
    const options = { ...point, y: point.y + (entity.offsetY ?? 0), scale, time: time + entity.x * 0.13 };
    if (mirrored) {
      this.ctx.save();
      this.ctx.translate(Math.round(point.x), 0);
      this.ctx.scale(-1, 1);
      const painted = this.assets?.draw(this.ctx, 'props', entity.assetId, { ...options, x: 0 });
      this.ctx.restore();
      if (painted) return;
    } else if (this.assets?.draw(this.ctx, 'props', entity.assetId, options)) return;

    const { x, y } = options;
    const id = entity.assetId;
    if (id === 'prop_teleport_array') {
      this.ellipse(x, y, 24, 12, '#224f46a0', '#91d9c4');
      this.diamond(x, y, 16, 8, '#80c8ac65');
    } else if (['prop_scripture_pavilion', 'prop_alchemy_hall', 'prop_forge_hall', 'prop_treasure_shop',
      'prop_spirit_storehouse'].includes(id)) {
      const height = id === 'prop_scripture_pavilion' ? 90 : 48;
      this.ctx.save();
      this.ctx.translate(x, y);
      this.ctx.scale(mirrored ? -scale : scale, scale);
      this.polygon([[-40, -height], [34, -height], [34, -14],
        [0, 5], [-40, -14]], '#584f3c', '#252b27');
      this.polygon([[-47, -height], [0, -height - 26], [42, -height],
        [0, -height + 17]], '#326355', '#224035');
      this.ctx.restore();
    } else if (id.includes('fence') || id.includes('rack')) {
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
    const opts = { ...point, dir: entity.direction, anim: entity.animation, time: entity.animationTime };
    const novice = kind === 'player' && entity.classId === 'novice' && id === entity.spriteId;
    const baseDirection = entity.direction === 'ne' || entity.direction === 'nw' ? 'ne' : 'se';
    const weapon = novice ? entity.weapon : null;
    const weaponType = weapon?.id === 'eq_wpn_crossbow' ? 'crossbow' : weapon?.weaponType;
    const art = weaponArt[weaponType];
    const pose = kind === 'player' && entity.attackPose;
    if (pose && entity.animation === 'attack') {
      const progress = entity.animationTime / pose.duration;
      const action = { spear: 'pole', hidden: 'throw', unarmed: 'cast' }[pose.style] ?? pose.style;
      if (id === 'char_novice' && this.assets?.drawSprite(this.ctx, id + '_' + action,
        { ...opts, anim: 'attack', progress })) return;
      if (id === 'char_novice_female') {
        const armed = pose.style !== 'cast' && pose.style !== 'unarmed' && art && pose.weaponId === weapon?.id;
        const clip = armed ? art.clip : 'throw';
        if (this.assets?.drawSprite(this.ctx, id + '_combat', { ...opts, anim: clip, progress })) {
          const frame = progress < 0.5 ? 0 : 1;
          if (armed && !(weaponType === 'hidden' && frame === 1)) {
            const hand = femaleAttackHands[baseDirection][clip][frame];
            const angle = art.swing[frame] - (baseDirection === 'ne' ? 0.4 : 0);
            this.drawHeldWeapon(weapon, art, point, entity.direction, hand, angle);
          }
          this.drawAttackGesture(entity, point, pose.style, progress);
          return;
        }
      }
      if (!this.assets?.drawSprite(this.ctx, id, { ...opts, progress })) this.fallbackActor(entity, point, kind);
      this.drawAttackGesture(entity, point, pose.style, progress);
      return;
    }
    if (!this.assets?.drawSprite(this.ctx, id, opts)) this.fallbackActor(entity, point, kind);
    if (art && (entity.animation === 'idle' || entity.animation === 'walk')) {
      const frame = entity.animation === 'walk' ? 1 + Math.floor(entity.animationTime * 8) % 4 : 0;
      const hand = carryHand[entity.gender][baseDirection][frame];
      this.drawHeldWeapon(weapon, art, point, entity.direction, hand, art.carry);
    }
  }

  drawHeldWeapon(weapon, art, point, direction, [handX, handY], angle) {
    const image = this.assets?.getImage('icons', weapon.id);
    if (!image) return;
    const sign = direction === 'nw' || direction === 'sw' ? -1 : 1;
    const { grip: [gripX, gripY], axis } = weapon.id === 'eq_wpn_damascus' ? weaponArt.sword : art;
    const scale = art.size / 128;
    this.ctx.save();
    this.ctx.translate(Math.round(point.x) + sign * handX, Math.round(point.y) + handY);
    this.ctx.scale(sign, 1);
    this.ctx.rotate(angle - axis);
    this.ctx.drawImage(image, -gripX * scale, -gripY * scale, art.size, art.size);
    this.ctx.restore();
  }

  drawAttackGesture(entity, { x, y }, style, progress) {
    if (progress < 0.16 || progress > 0.82 || ['cast', 'hidden', 'bow', 'crossbow'].includes(style)) return;
    const sign = entity.direction === 'nw' || entity.direction === 'sw' ? -1 : 1;
    const north = entity.direction === 'ne' || entity.direction === 'nw';
    const advance = Math.sin(progress * Math.PI);
    const poseX = x + sign * (9 + 10 * advance);
    const poseY = y - (north ? 32 : 23);
    const rotation = sign * (north ? -0.85 : 0.75);
    if (this.assets?.draw(this.ctx, 'vfx', 'vfx_slash',
      { x: poseX, y: poseY, rotation, scale: 0.54, time: progress * 0.24, loop: false })) return;
    this.ctx.save();
    this.ctx.strokeStyle = '#d9e9ec';
    this.ctx.beginPath();
    this.ctx.arc(poseX, poseY, 8, rotation, rotation + 1.7);
    this.ctx.stroke();
    this.ctx.restore();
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
      this.polygon([[-11, -1], [4, -2], [9, 0], [4, 2], [-11, 1]], vfxColors[projectile.assetId] ?? '#d8d9d0');
    }
    ctx.restore();
  }

  drawLabel({ entity, point, kind }, world) {
    const { x, y } = point;
    const hovered = this.hover?.target === entity;
    if (kind === 'prop') return;
    if (kind === 'drop') {
      if (hovered) this.label(entity.name, x, y - 8 - 30 * entity.drawScale, entity.rare ? '#f0cb7c' : '#ffffff', 12, true);
      return;
    }
    if (!entity.alive) return;
    if (kind === 'player') {
      this.label(entity.name, x, y - 58, entity.nameColor, 13);
      return;
    }
    if (kind === 'npc') {
      const height = entity.stationaryProp ? 80 : 57;
      this.label(entity.name, x, y - height, hovered ? '#fff1a8' : '#e3c174', 12);
      const marker = world.getQuestMarker?.(entity.id);
      if (marker) this.label(marker === 'available' ? '!' : '?', x, y - height - 13,
        marker === 'active' ? '#b3b5ae' : '#ffe19a', 17);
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
        const wide = kind === 'drop' ? Math.max(9, 20 * entry.entity.drawScale) : entry.entity.isBoss ? 31 : 19;
        const height = entry.entity.isBoss ? 102 : entry.entity.stationaryProp ? PROP_FRAMES.prop_monolith[3] - 7 :
          kind === 'drop' ? Math.max(11, 30 * entry.entity.drawScale) : 48;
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
