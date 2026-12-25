import Entity from './Entity.js';
import { CLASSES, EXP_TO_NEXT, MAX_LEVEL, STAT_KEYS } from '../data/classes.js';
import { ITEMS, EQUIPMENT_SLOTS } from '../data/items.js';
import { VILLAGE_SPAWN } from '../data/mapData.js';
import { clamp } from '../core/IsoMath.js';

export const DEFAULT_NAME = '亞丁勇者';

export function createStatsLog() {
  return { playTimeSec: 0, monstersKilled: 0, bossKilled: 0, maxEnchantReached: 0,
    itemsBroken: 0, adenaEarned: 0, deaths: 0, victoryAt: null, killsById: {} };
}

export class Player extends Entity {
  level = 1;
  exp = 0;
  lawful = 0;
  freeStatPoints = 0;
  regenTimer = 0;
  attackCooldown = 0;
  cooldowns = new Map();
  nextUid = 1;

  constructor({ name = DEFAULT_NAME, classId = 'knight' } = {}) {
    if (!Object.hasOwn(CLASSES, classId)) throw new RangeError('Unknown class: ' + classId);
    const vocation = CLASSES[classId];
    const safeName = Array.from(String(name).replace(/[\u0000-\u001f\u007f]/gu, '').trim()).slice(0, 12).join('');
    super({ id: 'player', name: safeName || DEFAULT_NAME, spriteId: vocation.spriteId, ...VILLAGE_SPAWN });
    this.classId = classId;
    this.vocation = vocation;
    this.stats = { ...vocation.baseStats };
    this.adena = vocation.adena;
    this.equipment = Object.fromEntries(EQUIPMENT_SLOTS.map(slot => [
      slot, vocation.equipment[slot] ? this.makeItem(vocation.equipment[slot]) : null,
    ]));
    this.inventory = Object.entries(vocation.supplies).map(([id, qty]) => this.makeItem(id, qty));
    this.hotbar = [...vocation.hotbar];
    this.statsLog = createStatsLog();
    this.refreshDerived();
    this.hp = this.maxHp;
    this.mp = this.maxMp;
  }

  makeItem(itemId, qty = 1, enchant = 0) {
    const uid = 'inv_' + this.nextUid++;
    return ITEMS[itemId].stackable ? { uid, itemId, qty } : { uid, itemId, qty, enchant };
  }

  refreshDerived() {
    const totals = { ...this.stats };
    const bonuses = { hit: 0, crit: 0, hp: 0, mp: 0, hpRegen: 0, mpRegen: 0, moveSpeedPct: 0, mpDrain: 0 };
    let armorAC = 0;
    for (const entry of Object.values(this.equipment)) {
      if (!entry) continue;
      const item = ITEMS[entry.itemId];
      if (item.category === 'armor') armorAC += item.acMod - entry.enchant;
      for (const key of STAT_KEYS) totals[key] += item.bonus[key] ?? 0;
      for (const key of Object.keys(bonuses)) bonuses[key] += item.bonus[key] ?? 0;
    }
    const growthHp = this.growthHp ?? (this.level - 1) * this.vocation.hpGrowth;
    const growthMp = this.growthMp ?? (this.level - 1) * this.vocation.mpGrowth;
    this.totalStats = totals;
    this.bonuses = bonuses;
    this.armorAC = armorAC;
    this.maxHp = this.vocation.baseHp + growthHp + bonuses.hp;
    this.maxMp = this.vocation.baseMp + growthMp + bonuses.mp;
    if (Number.isFinite(this.hp)) this.hp = Math.min(this.hp, this.maxHp);
    if (Number.isFinite(this.mp)) this.mp = Math.min(this.mp, this.maxMp);
  }

  get ac() {
    return 10 - Math.floor(this.totalStats.dex / 4) + this.armorAC - Number(this.lawful >= 10000) + this.buffBonus('ac');
  }
  get weapon() { return this.equipment.weapon ? ITEMS[this.equipment.weapon.itemId] : null; }
  get weaponEnchant() { return this.equipment.weapon?.enchant ?? 0; }
  get dmgType() { return this.weapon?.dmgType ?? 'melee'; }
  get attackRange() { return this.dmgType === 'ranged' ? this.vocation.attackRange : 1.5; }
  get attackInterval() { return this.vocation.attackInterval / this.buffMultiplier('attack'); }
  get moveSpeed() { return 3.2 * (1 + this.bonuses.moveSpeedPct / 100) * this.buffMultiplier('movement'); }
  get expToNext() { return EXP_TO_NEXT[this.level]; }
  get nameColor() { return this.lawful >= 10000 ? '#3388ff' : this.lawful >= 1000 ? '#80c8ff' : '#ffffff'; }
  get displaySprite() { return this.buffs.has('buff_polymorph') ? this.polymorphSprite ?? 'poly_death_knight' : this.spriteId; }
  get magicMultiplier() { return 1 + this.totalStats.int * 0.06; }
  get hpRegen() { return Math.floor(this.totalStats.con * 0.25) + this.bonuses.hpRegen; }
  get mpRegen() { return Math.floor(this.totalStats.wis * 0.2) + this.bonuses.mpRegen + this.buffBonus('mpRegen'); }

  getVitals() {
    const { hp, maxHp, mp, maxMp, exp, expToNext, level, ac, adena, lawful, x, y } = this;
    return { hp, maxHp, mp, maxMp, exp, expToNext, level, ac, adena, lawful, x: Math.round(x), y: Math.round(y) };
  }

  gainExperience(amount) {
    const levels = [];
    if (this.level === MAX_LEVEL) return levels;
    this.exp += amount;
    while (this.level < MAX_LEVEL && this.exp >= this.expToNext) {
      this.exp -= this.expToNext;
      this.growthHp = (this.growthHp ?? (this.level - 1) * this.vocation.hpGrowth) +
        this.vocation.hpGrowth + Math.floor((this.totalStats.con - this.vocation.baseStats.con) / 2);
      this.growthMp = (this.growthMp ?? (this.level - 1) * this.vocation.mpGrowth) +
        this.vocation.mpGrowth + Math.floor((this.totalStats.wis - this.vocation.baseStats.wis) / 2);
      this.level++;
      if (this.level % 3 === 0) this.freeStatPoints++;
      levels.push({ newLevel: this.level, freeStatPoints: this.freeStatPoints });
    }
    if (this.level === MAX_LEVEL) this.exp = 0;
    if (levels.length) {
      const { maxHp, maxMp } = this;
      this.refreshDerived();
      this.hp += this.maxHp - maxHp;
      this.mp += this.maxMp - maxMp;
    }
    return levels;
  }

  allocateStat(key) {
    if (!this.alive || !STAT_KEYS.includes(key) || this.freeStatPoints < 1) return false;
    this.freeStatPoints--;
    this.stats[key]++;
    this.refreshDerived();
    return true;
  }

  heal(hp = 0, mp = 0) {
    if (!this.alive) return { hp: 0, mp: 0 };
    const beforeHp = this.hp;
    const beforeMp = this.mp;
    this.hp = clamp(this.hp + Math.floor(hp), 0, this.maxHp);
    this.mp = clamp(this.mp + Math.floor(mp), 0, this.maxMp);
    return { hp: this.hp - beforeHp, mp: this.mp - beforeMp };
  }

  update(dt, safe, onPoison) {
    if (!this.alive) {
      this.updateMotion(dt, 0);
      return;
    }
    this.statsLog.playTimeSec += dt;
    this.updateBuffs(dt, onPoison);
    if (!this.alive) return;
    this.updateMotion(dt, this.moveSpeed);
    this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    for (const [id, time] of this.cooldowns) {
      if (time <= dt) this.cooldowns.delete(id);
      else this.cooldowns.set(id, time - dt);
    }
    this.regenTimer += dt;
    if (this.regenTimer >= 3) {
      this.regenTimer -= 3;
      const multiplier = (safe ? 3 : 1) * (this.moving ? 1 : 1.5);
      return this.heal(this.hpRegen * multiplier, this.mpRegen * multiplier);
    }
  }

  die() {
    const expLost = Math.floor(this.exp * 0.05);
    this.exp -= expLost;
    this.hp = 0;
    this.alive = false;
    this.statsLog.deaths++;
    this.stop();
    this.animate('death');
    return expLost;
  }

  respawn() {
    if (this.alive) return false;
    this.teleport(VILLAGE_SPAWN.x, VILLAGE_SPAWN.y);
    this.clearDebuffs();
    this.attackCooldown = 0;
    this.hp = Math.ceil(this.maxHp / 2);
    this.mp = Math.ceil(this.maxMp / 2);
    this.alive = true;
    this.animate('idle');
    return true;
  }

  serialize() {
    const { name, classId, level, exp, hp, mp, adena, lawful, freeStatPoints, stats,
      equipment, inventory, hotbar, nextUid, growthHp, growthMp, polymorphSprite } = this;
    return { name, classId, level, exp, hp, mp, adena, lawful, freeStatPoints, stats: { ...stats },
      position: this.navigationStart, equipment: Object.fromEntries(Object.entries(equipment)
        .map(([slot, item]) => [slot, item && { ...item }])),
      inventory: inventory.map(item => item && { ...item }), hotbar: [...hotbar], nextUid, growthHp, growthMp,
      polymorphSprite, buffs: Array.from(this.buffs, ([id, buff]) => ({ id, ...buff })) };
  }

  static fromSave({ player: data, statsLog }) {
    const player = new Player(data);
    for (const key of ['level', 'exp', 'hp', 'mp', 'adena', 'lawful', 'freeStatPoints',
      'nextUid', 'growthHp', 'growthMp', 'polymorphSprite']) {
      if (data[key] !== undefined) player[key] = data[key];
    }
    player.stats = { ...data.stats };
    player.equipment = Object.fromEntries(EQUIPMENT_SLOTS.map(slot => [
      slot, data.equipment[slot] ? { ...data.equipment[slot] } : null,
    ]));
    player.inventory = data.inventory.map(item => item && { ...item });
    player.hotbar = [...data.hotbar];
    player.statsLog = { ...createStatsLog(), ...statsLog, killsById: { ...statsLog?.killsById } };
    player.teleport(data.position.x, data.position.y);
    for (const buff of data.buffs ?? []) {
      if (player.addBuff(buff.id, buff.time, buff.source)) player.buffs.get(buff.id).tick = buff.tick ?? 2;
    }
    player.refreshDerived();
    if (player.hp === 0) {
      player.alive = false;
      player.animate('death');
    }
    return player;
  }
}

export default Player;
