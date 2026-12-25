import Entity from './Entity.js';
import { CLASSES, EXP_TO_NEXT, MAX_LEVEL, STAT_KEYS, getAvatarId, getCharacterGender, realmOf } from '../data/classes.js';
import { ITEMS, EQUIPMENT_SLOTS, MAX_ENCHANT, STAFF_STRIKE, UNARMED, WEAPON_TYPES, weaponEnchantBonus } from '../data/items.js';
import { VILLAGE_SPAWN } from '../data/mapData.js';
import { clamp } from '../core/IsoMath.js';

export const DEFAULT_NAME = '初霞散修';

const GM_EQUIPMENT = {
  weapon: 'eq_wpn_tsurugi', shield: 'eq_shd_tower', helm: 'eq_hlm_iron',
  armor: 'eq_arm_plate', cloak: 'eq_clk_magic', gloves: 'eq_glv_iron', boots: 'eq_bot_iron',
};
const GM_SPARE_WEAPONS = ['eq_wpn_damascus', 'eq_wpn_iron_spear', 'eq_wpn_iron_halberd', 'eq_wpn_yumi_bow', 'eq_wpn_bone_spike'];

export function createGmPlayer() {
  const player = new Player({ name: '初霞 GM', isGM: true });
  player.equipment = Object.fromEntries(EQUIPMENT_SLOTS.map(slot =>
    [slot, player.makeItem(GM_EQUIPMENT[slot], 1, MAX_ENCHANT)]));
  player.inventory = [
    ...GM_SPARE_WEAPONS.map(id => player.makeItem(id, 1, MAX_ENCHANT)),
    ...player.inventory.filter(entry => !ITEMS[entry.itemId].slot),
  ];
  player.gainExperience(EXP_TO_NEXT.reduce((total, exp) => total + exp, 0));
  player.hotbar[3] = 'skill_meridian_strike';
  player.hotbar[4] = 'skill_formation_burst';
  return player;
}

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
  quests = { completed: [], active: null };

  constructor({ name = DEFAULT_NAME, classId = 'novice', gender, isGM = false } = {}) {
    if (!Object.hasOwn(CLASSES, classId)) throw new RangeError('Unknown class: ' + classId);
    const vocation = CLASSES[classId];
    const safeName = Array.from(String(name).replace(/[\u0000-\u001f\u007f]/gu, '').trim()).slice(0, 12).join('');
    const characterGender = getCharacterGender(classId, gender);
    const avatarId = getAvatarId(classId, characterGender);
    const spriteId = avatarId === classId ? vocation.spriteId : 'char_' + avatarId;
    super({ id: 'player', name: safeName || DEFAULT_NAME, spriteId, ...VILLAGE_SPAWN });
    this.classId = classId;
    this.gender = characterGender;
    this.isGM = isGM;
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
    const bonuses = { hit: 0, crit: 0, hp: 0, mp: 0, hpRegen: 0, mpRegen: 0, moveSpeedPct: 0, mpDrain: 0, magicResist: 0 };
    let armorAC = 0;
    for (const entry of Object.values(this.equipment)) {
      if (!entry) continue;
      const item = ITEMS[entry.itemId];
      if (item.category === 'armor') armorAC += item.acMod - entry.enchant;
      for (const key of STAT_KEYS) totals[key] += item.bonus[key] ?? 0;
      for (const key of Object.keys(bonuses)) bonuses[key] += item.bonus[key] ?? 0;
    }
    if (this.quests.completed.includes('q_cave')) {
      bonuses.hp += 15;
      bonuses.mp += 10;
    }
    const growthHp = (this.level - 1) * this.vocation.hpGrowth + (this.growthHp ?? 0);
    const growthMp = (this.level - 1) * this.vocation.mpGrowth + (this.growthMp ?? 0);
    const { multiplier } = realmOf(this.level);
    this.totalStats = totals;
    this.bonuses = bonuses;
    this.armorAC = armorAC;
    this.maxHp = Math.floor((this.vocation.baseHp + growthHp) * multiplier) + bonuses.hp;
    this.maxMp = Math.floor((this.vocation.baseMp + growthMp) * multiplier) + bonuses.mp;
    if (Number.isFinite(this.hp)) this.hp = Math.min(this.hp, this.maxHp);
    if (Number.isFinite(this.mp)) this.mp = Math.min(this.mp, this.maxMp);
  }

  get ac() {
    return 10 - Math.floor(this.totalStats.dex / 4) + this.armorAC - Number(this.lawful >= 10000) + this.buffBonus('ac');
  }
  get weapon() { return this.equipment.weapon ? ITEMS[this.equipment.weapon.itemId] : null; }
  get weaponEnchant() { return this.equipment.weapon?.enchant ?? 0; }
  get levelDamage() { return Math.floor((this.level - 1) / 5); }
  get weaponBonusDamage() { return this.levelDamage + weaponEnchantBonus(this.weaponEnchant) + this.buffBonus('damage'); }
  get magicResist() { return clamp(this.bonuses.magicResist, 0, 45); }
  get weaponStyle() {
    const type = this.weapon?.weaponType;
    if (type === 'staff' && this.classId !== 'mage') return STAFF_STRIKE;
    return WEAPON_TYPES[type] ?? UNARMED;
  }
  get dmgType() { return this.weaponStyle.dmgType; }
  get attackRange() { return this.weaponStyle.range; }
  get attackInterval() { return this.weaponStyle.interval / this.buffMultiplier('attack'); }
  get moveSpeed() { return 3.2 * (1 + this.bonuses.moveSpeedPct / 100) * this.buffMultiplier('movement'); }
  get expToNext() { return EXP_TO_NEXT[this.level]; }
  get nameColor() { return this.lawful >= 10000 ? '#b3df98' : this.lawful >= 1000 ? '#79dac3' : '#ffffff'; }
  get displaySprite() { return this.buffs.has('buff_polymorph') ? this.polymorphSprite ?? 'poly_death_knight' : this.spriteId; }
  get magicMultiplier() { return 1 + this.totalStats.int * 0.06; }
  get hpRegen() { return Math.floor(this.totalStats.con * 0.25) + this.bonuses.hpRegen; }
  get mpRegen() { return Math.floor(this.totalStats.wis * 0.2) + this.bonuses.mpRegen + this.buffBonus('mpRegen'); }

  getVitals() {
    const { hp, maxHp, mp, maxMp, exp, expToNext, level, ac, adena, lawful, x, y } = this;
    return { hp, maxHp, mp, maxMp, exp, expToNext, level, ac, adena, lawful, realm: realmOf(level).label, x: Math.round(x), y: Math.round(y) };
  }

  gainExperience(amount) {
    const levels = [];
    if (this.level === MAX_LEVEL) return levels;
    this.exp += amount;
    while (this.level < MAX_LEVEL && this.exp >= this.expToNext) {
      this.exp -= this.expToNext;
      this.growthHp = (this.growthHp ?? 0) + Math.floor((this.totalStats.con - this.vocation.baseStats.con) / 2) * 2 / 7;
      this.growthMp = (this.growthMp ?? 0) + Math.floor((this.totalStats.wis - this.vocation.baseStats.wis) / 2) * 2 / 7;
      this.level++;
      if (this.level % 10 === 0) this.freeStatPoints++;
      const stageUp = this.level === 26;
      levels.push({ newLevel: this.level, freeStatPoints: this.freeStatPoints, stageUp });
    }
    if (this.level === MAX_LEVEL) this.exp = 0;
    if (levels.length) {
      const { maxHp, maxMp } = this;
      this.refreshDerived();
      const stageUp = levels.some(level => level.stageUp);
      this.hp = stageUp ? this.maxHp : this.hp + this.maxHp - maxHp;
      this.mp = stageUp ? this.maxMp : this.mp + this.maxMp - maxMp;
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
    const { name, classId, gender, isGM, level, exp, hp, mp, adena, lawful, freeStatPoints, stats,
      equipment, inventory, hotbar, nextUid, growthHp, growthMp, polymorphSprite } = this;
    return { name, classId, gender, ...(isGM ? { isGM } : {}), level, exp, hp, mp, adena, lawful, freeStatPoints, stats: { ...stats },
      position: this.navigationStart, equipment: Object.fromEntries(Object.entries(equipment)
        .map(([slot, item]) => [slot, item && { ...item }])),
      inventory: inventory.map(item => item && { ...item }), hotbar: [...hotbar], nextUid, growthHp, growthMp,
      polymorphSprite, quests: { completed: [...this.quests.completed], active: this.quests.active && { ...this.quests.active } },
      buffs: Array.from(this.buffs, ([id, buff]) => ({ id, ...buff })) };
  }

  static fromSave({ player: data, statsLog }) {
    const player = new Player(data);
    for (const key of ['level', 'exp', 'hp', 'mp', 'adena', 'lawful', 'freeStatPoints',
      'nextUid', 'growthHp', 'growthMp', 'polymorphSprite']) {
      if (data[key] !== undefined) player[key] = data[key];
    }
    player.quests = data.quests ?? { completed: [], active: null };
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
