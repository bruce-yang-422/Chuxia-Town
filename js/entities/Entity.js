import { directionFor } from '../core/IsoMath.js';
import { BUFFS } from '../data/skills.js';

export class Entity {
  path = [];
  direction = 'se';
  animation = 'idle';
  animationTime = 0;
  animationLock = 0;
  buffs = new Map();
  alive = true;
  moving = false;
  segmentStarted = false;

  constructor({ id, name, x, y, spriteId = id }) {
    Object.assign(this, { id, name, x, y, spriteId });
  }

  get stunned() { return this.buffs.has('debuff_stun'); }
  get navigationStart() {
    if (this.segmentStarted && this.path.length) return this.path[0];
    return { x: Math.round(this.x), y: Math.round(this.y) };
  }

  face(target) {
    if (target.x !== this.x || target.y !== this.y) {
      this.direction = directionFor(target.x - this.x, target.y - this.y);
    }
  }

  setPath(path) {
    if (path === null) return false;
    const start = this.navigationStart;
    this.segmentStarted = Math.abs(this.x - start.x) > 0.000001 || Math.abs(this.y - start.y) > 0.000001;
    this.path = this.segmentStarted ? [start, ...path] : path;
    return true;
  }

  stop() {
    this.path = [];
    this.segmentStarted = false;
    this.moving = false;
    if (this.alive && this.animation === 'walk') this.animate('idle');
  }

  teleport(x, y) {
    this.stop();
    this.x = x;
    this.y = y;
  }

  animate(name, duration = 0) {
    if (this.animation !== name || duration > 0) this.animationTime = 0;
    this.animation = name;
    this.animationLock = duration;
  }

  updateMotion(dt, moveSpeed) {
    this.animationTime += dt;
    this.animationLock = Math.max(0, this.animationLock - dt);
    let remaining = this.alive && !this.stunned ? dt * moveSpeed : 0;
    this.moving = false;
    while (remaining > 0 && this.path.length) {
      const next = this.path[0];
      const dx = next.x - this.x;
      const dy = next.y - this.y;
      const length = Math.hypot(dx, dy);
      this.face(next);
      if (length > 0) this.moving = true;
      if (length <= remaining) {
        this.x = next.x;
        this.y = next.y;
        this.path.shift();
        this.segmentStarted = false;
        remaining -= length;
      } else {
        this.x += dx * remaining / length;
        this.y += dy * remaining / length;
        remaining = 0;
        this.segmentStarted = true;
      }
    }
    if (this.alive && this.animationLock === 0) this.animate(this.moving ? 'walk' : 'idle');
  }

  addBuff(id, duration = BUFFS[id]?.duration, source = null) {
    if (!Object.hasOwn(BUFFS, id) || !Number.isFinite(duration) || duration <= 0) return false;
    this.buffs.set(id, { time: duration, tick: 2, source });
    return true;
  }

  removeBuff(id) { return this.buffs.delete(id); }

  clearDebuffs() {
    for (const id of this.buffs.keys()) if (BUFFS[id].isDebuff) this.buffs.delete(id);
  }

  buffMultiplier(property) {
    let total = 1;
    for (const id of this.buffs.keys()) total *= BUFFS[id][property] ?? 1;
    return total;
  }

  buffBonus(property) {
    let total = 0;
    for (const id of this.buffs.keys()) total += BUFFS[id][property] ?? 0;
    return total;
  }

  updateBuffs(dt, onPoison) {
    for (const [id, buff] of this.buffs) {
      if (id === 'debuff_poison') {
        buff.tick -= Math.min(dt, buff.time);
        if (buff.tick <= 0.000001) {
          buff.tick += 2;
          onPoison?.(buff.source);
        }
      }
      buff.time -= dt;
      if (buff.time <= 0.000001) this.buffs.delete(id);
    }
  }

  getBuffs() {
    return Array.from(this.buffs, ([id, buff]) => {
      const { name, iconId, isDebuff } = BUFFS[id];
      return { id, name, icon: iconId ? 'assets/icons/items/' + iconId + '.png' :
        'assets/icons/buffs/' + id + '.svg', remainingSec: Math.ceil(buff.time), isDebuff: Boolean(isDebuff) };
    });
  }
}

export default Entity;
