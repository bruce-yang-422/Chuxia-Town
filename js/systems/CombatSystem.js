import { TRAINING_DUMMY } from '../data/mapData.js';
import { clamp, distance, gridDistance, randInt } from '../core/IsoMath.js';
import { skillForClass } from '../data/skills.js';
import { WEAPON_TYPES } from '../data/items.js';
import Projectile from '../entities/Projectile.js';

const PERCENT = 100;
const ATTACK_DURATIONS = { sword: 0.46, blade: 0.6, spear: 0.46, halberd: 0.52,
  bow: 0.52, crossbow: 0.52, hidden: 0.38, staff: 0.5, cast: 0.46 };

export function hitChance({ type, level, targetLevel, targetAc, stat = 0, hit = 0 }) {
  if (type === 'magic') {
    return clamp((80 + (level - targetLevel) * 0.6 + stat * 0.5 + hit) / PERCENT, 0.4, 0.98);
  }
  const defense = clamp(targetAc, -35, 12) * 0.65;
  return clamp((72 + (level - targetLevel) * 0.8 + defense + stat * 0.8 + hit) / PERCENT, 0.25, 0.95);
}

export function physicalReduction(ac) {
  const armor = Math.max(0, -ac);
  return Math.floor(66 * armor / (armor + 35));
}

export class CombatSystem {
  constructor(world) { this.world = world; }

  canFight(target) {
    const { player } = this.world;
    return Boolean(player?.alive && this.canFightFrom(player, target));
  }

  canFightFrom(point, target) {
    if (!target?.alive || target.invulnerable) return false;
    const { map } = this.world;
    const from = map.getZone(point.x, point.y);
    const to = map.getZone(target.x, target.y);
    if (target.monsterId === TRAINING_DUMMY) return from.zoneId === 'training' && to.zoneId === 'training';
    return from.zoneType !== 'safe' && to.zoneType !== 'safe' && this.world.canMonsterFightAt(target, point);
  }

  inRange(source, target, range) {
    return distance(source, target) <= range && this.world.hasLineOfSight(source, target);
  }

  animatePlayer(style, limit = Infinity) {
    const player = this.world.player;
    if (style === 'bow' && player.weapon?.id === 'eq_wpn_crossbow') style = 'crossbow';
    const duration = Math.min(ATTACK_DURATIONS[style] ?? 0.4, limit);
    player.attackPose = { style, duration };
    player.animate('attack', duration);
  }

  attack(target) {
    const { player } = this.world;
    if (!this.canFight(target) || player.stunned || player.attackCooldown > 0 ||
        !this.inRange(player, target, player.attackRange)) return false;
    player.attackCooldown = player.attackInterval;
    player.face(target);
    const style = player.dmgType === 'magic' ? 'cast' : player.weapon?.weaponType ?? 'unarmed';
    this.animatePlayer(style, player.attackInterval);
    this.weaponStrike(target, player.dmgType);
    return true;
  }

  weaponStrike(target, type, multiplier = 1, skill = false) {
    const { player, inventory, random } = this.world;
    const { weapon, weaponBonusDamage, totalStats, bonuses, weaponStyle } = player;
    let ammo = 0;
    if (weaponStyle.usesArrow) ammo = inventory.consume('item_arrow_silver') ? 2 + (target.data.undead ? 4 : 0) : -2;
    const stat = totalStats[weaponStyle.stat];
    const raw = randInt(weapon?.dmgMin ?? 1, weapon?.dmgMax ?? 3, random) +
      Math.floor(stat * 0.5) + weaponBonusDamage + ammo;
    const damage = raw * (type === 'magic' ? player.magicMultiplier : 1) * (weaponStyle.damageFactor ?? 1) * multiplier;
    const options = { type, raw: damage, stat, hit: bonuses.hit + player.buffBonus('hit'),
      crit: bonuses.crit + (weaponStyle.crit ?? 0), pierceArmor: weaponStyle.pierceArmor };
    const result = this.roll(player, target, options);
    const impact = (hit = result) => this.playerImpact(target, hit, { skill, restoreMp: bonuses.mpDrain });
    if (weaponStyle.hits === 2 && !skill) {
      this.world.sound('sfx_swing');
      if (result.isMiss || result.dmg < 2) {
        this.projectile('vfx_throwing_knife', player, target, 22, () => impact());
      } else {
        const first = Math.ceil(result.dmg / 2);
        this.projectile('vfx_throwing_knife', player, target, 22, () => impact({ ...result, dmg: first }));
        this.projectile('vfx_throwing_knife', player, target, 16, () => impact({ ...result, dmg: result.dmg - first }));
      }
    } else if (type !== 'melee') {
      const arrow = type === 'ranged';
      this.world.sound(arrow ? 'sfx_arrow' : 'sfx_fireball');
      const projectile = arrow ? (weaponStyle.usesArrow ? 'vfx_arrow' : 'vfx_throwing_knife') : 'vfx_energy_bolt';
      this.projectile(projectile, player, target, arrow ? 18 : 12, () => impact());
    } else {
      this.world.sound('sfx_swing');
      this.world.effect('vfx_slash', target, 0.24);
      const landed = impact();
      if (landed && !skill) {
        if (weaponStyle.cleave) this.cleave(target, options, weaponStyle);
        if (weaponStyle.pierce) this.pierce(target, options, weaponStyle.pierce);
        if (target.alive && !target.isBoss && weaponStyle.pullChance && random() < weaponStyle.pullChance) this.pull(target);
      }
    }
    return result;
  }

  cleave(target, options, { cleave, stunChance }) {
    const { player, monsters, random } = this.world;
    const enemies = monsters.filter(enemy => enemy !== target && this.canFight(enemy) &&
      distance(enemy, target) <= 1.5 && this.inRange(player, enemy, player.attackRange + 1) &&
      this.world.hasLineOfSight(target, enemy)).slice(0, cleave);
    for (const enemy of enemies) {
      const result = this.roll(player, enemy, { ...options, raw: options.raw * 0.5 });
      this.playerImpact(enemy, result);
    }
    if (target.alive && random() < stunChance) {
      const duration = target.isBoss ? 0.5 : 1;
      target.addBuff('debuff_stun', duration);
      this.world.effect('vfx_stun', target, duration, { follow: true, loop: true });
    }
  }

  pierce(target, options, ratio) {
    const { player, monsters } = this.world;
    const length = distance(player, target);
    if (length < 0.01) return;
    const dx = (target.x - player.x) / length, dy = (target.y - player.y) / length;
    const behind = monsters.filter(enemy => {
      if (enemy === target || !this.canFight(enemy)) return false;
      const x = enemy.x - target.x, y = enemy.y - target.y;
      const along = x * dx + y * dy;
      return along > 0.15 && along <= 1.5 && Math.abs(x * dy - y * dx) <= 0.52 &&
        this.world.hasLineOfSight(player, enemy);
    }).sort((a, b) => distance(a, target) - distance(b, target))[0];
    if (behind) this.playerImpact(behind, this.roll(player, behind, { ...options, raw: options.raw * ratio }));
  }

  pull(target) {
    if (target.monsterId === TRAINING_DUMMY) return;
    const { player, monsters } = this.world;
    const start = cellOf(target), towards = cellOf(player);
    const x = start.x + Math.sign(towards.x - start.x), y = start.y + Math.sign(towards.y - start.y);
    const stop = { x, y };
    if ((x !== towards.x || y !== towards.y) && this.world.isMonsterWalkable(x, y, target) && this.world.hasLineOfSight(start, stop) &&
        !monsters.some(enemy => enemy !== target && enemy.alive && distance(enemy, stop) < 0.75)) {
      target.teleport(x, y);
    }
    target.addBuff('debuff_slow', 1);
  }

  roll(attacker, target, { type, raw, stat, hit = 0, crit = 0, pierceArmor = 0 }) {
    const chance = hitChance({ type, level: attacker.level, targetLevel: target.level,
      targetAc: target.ac, stat, hit });
    if (this.world.random() >= chance) return { dmg: 0, isCrit: false, isMiss: true };
    const isCrit = this.world.random() < (6 + crit) / PERCENT;
    const reduction = type === 'magic' ? target.magicResist ?? 0 : physicalReduction(target.ac) * (1 - pierceArmor);
    return { dmg: Math.max(1, Math.floor(raw * (isCrit ? 1.5 : 1) * (1 - reduction / PERCENT))), isCrit, isMiss: false };
  }

  projectile(assetId, from, target, speed, onImpact) {
    this.world.projectiles.push(new Projectile({ assetId, from, target, speed, onImpact }));
  }

  playerImpact(target, result, { skill = false, restoreMp = 0 } = {}) {
    if (!this.canFight(target)) return false;
    this.world.showHit(target, result, 'player', { skill });
    if (result.isMiss) return false;
    target.hp = Math.max(0, target.hp - result.dmg);
    if (restoreMp > 0) this.world.restore(0, restoreMp);
    if (target.hp === 0) this.world.killMonster(target);
    else {
      if (!target.chargingSkill) target.animate('hit', 0.16);
      target.noteHit(this.world);
    }
    return true;
  }

  monsterAttack(monster, player) {
    if (!this.canFight(monster)) return false;
    monster.attackCooldown = monster.attackInterval;
    monster.animate('attack', 0.38);
    const { data } = monster;
    const raw = randInt(data.dmgMin, data.dmgMax, this.world.random) * monster.damageMultiplier;
    const result = this.roll(monster, player, { type: data.dmgType, raw, stat: 0 });
    const impact = () => {
      if (!this.canFight(monster)) return;
      const landed = this.damagePlayer(monster.name, result);
      if (landed && player.alive && data.poisonChance && this.world.random() < data.poisonChance) {
        player.addBuff('debuff_poison', undefined, monster.name);
      }
    };
    if (data.dmgType === 'melee') {
      this.world.sound('sfx_swing');
      impact();
    } else {
      const arrow = data.dmgType === 'ranged';
      this.world.sound(arrow ? 'sfx_arrow' : 'sfx_fireball');
      this.projectile(arrow ? 'vfx_arrow' : 'vfx_energy_bolt', monster, player, 14, impact);
    }
    return true;
  }

  damagePlayer(sourceName, result, { poison = false } = {}) {
    const { player } = this.world;
    if (!player.alive) return false;
    this.world.showHit(player, result, 'monster', { poison });
    if (result.isMiss) return false;
    player.hp = Math.max(0, player.hp - result.dmg);
    if (player.hp === 0) this.world.playerDied(sourceName);
    else if (player.animation !== 'attack') player.animate('hit', 0.15);
    return true;
  }

  bossSlam(monster, location, { radius, damage }) {
    const { player } = this.world;
    this.world.effect('vfx_fireball_aoe', location, 0.45);
    this.world.sound('sfx_fireball');
    if (distance(player, location) <= radius + 5) this.world.camera?.shake(9, 320);
    return this.bossImpact(monster, location, radius, damage, 0.7);
  }

  bossStrike(monster, location, { radius, range, damage }) {
    if (distance(monster, location) > range || !this.world.hasLineOfSight(monster, location)) return false;
    this.world.effect('vfx_slash', location, 0.3);
    this.world.sound('sfx_swing');
    return this.bossImpact(monster, location, radius, damage, 1);
  }

  bossImpact(monster, location, radius, damage, armorFactor) {
    const { player } = this.world;
    if (!this.canFight(monster) || distance(player, location) > radius) return false;
    const reduction = physicalReduction(player.ac) * armorFactor / PERCENT;
    const dmg = Math.max(1, Math.floor(damage * monster.damageMultiplier * (1 - reduction)));
    return this.damagePlayer(monster.name, { dmg, isCrit: false, isMiss: false });
  }

  cast(skillId, target = this.world.target) {
    const { player } = this.world;
    if (!player?.alive || player.stunned) return false;
    const skill = skillForClass(skillId, player.classId);
    if (!skill) return false;
    if (skill.weaponTypes && !skill.weaponTypes.includes(player.weapon?.weaponType)) {
      const types = skill.weaponTypes.map(id => WEAPON_TYPES[id].name).join('或');
      return this.world.fail('需要手持' + types + '。');
    }
    if (player.level < skill.unlockLevel) return this.world.fail(skill.name + '需要 Lv.' + skill.unlockLevel + '。');
    if (player.cooldowns.has(skillId)) return false;
    if (skill.range && (!this.canFight(target) || !this.inRange(player, target, skill.range))) {
      return this.world.fail('沒有可施放技能的目標，或目標超出距離。');
    }
    if (player.mp < skill.mpCost) return this.world.fail('靈力不足。');
    player.mp -= skill.mpCost;
    player.cooldowns.set(skillId, skill.cooldownSec);
    if (skill.range) player.face(target);
    const style = skillId === 'skill_shock_stun' || skillId === 'skill_triple_arrow' ?
      player.weapon.weaponType : 'cast';
    this.animatePlayer(style);
    if (skill.spell) {
      this.castMagic(target, skill.spell.area, skill.spell);
      return true;
    }
    switch (skillId) {
      case 'skill_shock_stun':
        if (!this.weaponStrike(target, 'melee', 1.4, true).isMiss && target.alive && this.world.random() < 0.75) {
          target.addBuff('debuff_stun', target.isBoss ? 1.5 : 2.5);
          this.world.effect('vfx_stun', target, target.isBoss ? 1.5 : 2.5, { follow: true, loop: true });
        }
        break;
      case 'skill_solid_carriage': player.addBuff('buff_ac_up'); break;
      case 'skill_wind_walk': player.addBuff('buff_wind_walk'); break;
      case 'skill_triple_arrow':
        for (let i = 0; i < 3; i++) this.weaponStrike(target, 'ranged', 0.75, true);
        break;
      case 'skill_elven_heal': this.castHeal(45 + player.totalStats.int * 2.5); break;
      case 'skill_heal': this.castHeal(35 + player.totalStats.int * 3); break;
      case 'skill_slow': target.addBuff('debuff_slow'); target.noteHit(this.world); break;
      case 'skill_energy_bolt': this.castMagic(target, false); break;
      case 'skill_fireball': this.castMagic(target, true); break;
    }
    return true;
  }

  useTalisman(item, target) {
    const { player } = this.world;
    if (!this.canFight(target) || !this.inRange(player, target, item.range)) {
      return this.world.fail('符籙需要戰鬥區域內、射程可及的目標。');
    }
    if (player.mp < item.mpCost) return this.world.fail('靈力不足。');
    player.mp -= item.mpCost;
    player.face(target);
    this.animatePlayer('cast');
    if (item.spell === 'bind') {
      target.addBuff('debuff_slow');
      target.noteHit(this.world);
    } else {
      this.castMagic(target, item.spell === 'fire');
    }
    return true;
  }

  castHeal(hp) {
    this.world.restore(hp * this.world.player.magicMultiplier);
    this.world.effect('vfx_heal', this.world.player, 0.55, { follow: true });
    this.world.sound('sfx_potion');
  }

  castMagic(target, area, power = area ? { min: 26, max: 40, scale: 2.2 } : { min: 10, max: 16, scale: 1.3 }) {
    const { player } = this.world;
    const { int } = player.totalStats;
    const magicMultiplier = player.magicMultiplier;
    const hit = player.buffBonus('hit');
    const bonus = player.buffBonus('damage') + Math.floor(player.levelDamage / 2);
    const asset = area ? 'vfx_fireball_proj' : 'vfx_energy_bolt';
    this.projectile(asset, player, target, 12, () => {
      const center = cellOf(target);
      const enemies = area ? this.world.monsters.filter(enemy => gridDistance(cellOf(enemy), center) <= 1) : [target];
      if (area) this.world.effect('vfx_fireball_aoe', target, 0.5);
      this.world.sound(area ? 'sfx_fireball' : 'sfx_hit');
      for (const enemy of enemies) {
        if (!this.canFight(enemy) || (power.area && !this.world.hasLineOfSight(target, enemy))) continue;
        const raw = randInt(power.min, power.max, this.world.random) + int * power.scale;
        const result = this.roll(player, enemy, { type: 'magic', stat: int, hit, raw: raw * magicMultiplier + bonus });
        this.playerImpact(enemy, result, { skill: true });
      }
    });
  }
}

function cellOf(entity) {
  return { x: Math.round(entity.x), y: Math.round(entity.y) };
}

export default CombatSystem;
