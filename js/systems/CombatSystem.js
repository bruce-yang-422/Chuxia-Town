import { clamp, distance, gridDistance, randInt } from '../core/IsoMath.js';
import { SKILLS } from '../data/skills.js';
import Projectile from '../entities/Projectile.js';

const PERCENT = 100;

export function hitChance({ type, level, targetLevel, targetAc, stat = 0, hit = 0 }) {
  if (type === 'magic') {
    return clamp((80 + (level - targetLevel) * 2 + stat * 0.5 + hit) / PERCENT, 0.4, 0.98);
  }
  return clamp((65 + (level - targetLevel) * 3 + targetAc * 1.5 + stat + hit) / PERCENT, 0.2, 0.95);
}

export function physicalReduction(ac) { return Math.floor(Math.max(0, -ac) * 0.35); }

export class CombatSystem {
  constructor(world) { this.world = world; }

  canFight(target) {
    const { player, map } = this.world;
    return Boolean(player?.alive && target?.alive && !target.invulnerable &&
      map.getZone(player.x, player.y).zoneType !== 'safe' && map.getZone(target.x, target.y).zoneType !== 'safe');
  }

  inRange(source, target, range) {
    return distance(source, target) <= range && this.world.hasLineOfSight(source, target);
  }

  attack(target) {
    const { player } = this.world;
    if (!this.canFight(target) || player.stunned || player.attackCooldown > 0 ||
        !this.inRange(player, target, player.attackRange)) return false;
    player.attackCooldown = player.attackInterval;
    player.face(target);
    player.animate('attack', Math.min(0.4, player.attackInterval));
    this.weaponStrike(target, player.dmgType);
    return true;
  }

  weaponStrike(target, type, multiplier = 1, skill = false) {
    const { player, inventory, random } = this.world;
    const { weapon, weaponEnchant, totalStats, bonuses } = player;
    let ammo = 0;
    if (type === 'ranged') {
      ammo = inventory.consume('item_arrow_silver') ? 2 + (target.data.undead ? 4 : 0) : -2;
    }
    const stat = type === 'ranged' ? totalStats.dex : totalStats.str;
    const raw = randInt(weapon?.dmgMin ?? 1, weapon?.dmgMax ?? 3, random) +
      Math.floor(stat * 0.5) + weaponEnchant + ammo + player.buffBonus('damage');
    const result = this.roll(player, target, {
      type, raw: raw * multiplier, stat, hit: bonuses.hit + player.buffBonus('hit'), crit: bonuses.crit,
    });
    if (type === 'ranged') {
      this.world.sound('sfx_arrow');
      this.projectile('vfx_arrow', player, target, 18, () => this.playerImpact(target, result, { skill }));
    } else {
      this.world.sound('sfx_swing');
      this.world.effect('vfx_slash', target, 0.24);
      this.playerImpact(target, result, { skill, restoreMp: bonuses.mpDrain });
    }
    return result;
  }

  roll(attacker, target, { type, raw, stat, hit = 0, crit = 0 }) {
    const chance = hitChance({ type, level: attacker.level, targetLevel: target.level,
      targetAc: target.ac, stat, hit });
    if (this.world.random() >= chance) return { dmg: 0, isCrit: false, isMiss: true };
    const isCrit = this.world.random() < (6 + crit) / PERCENT;
    const reduction = type === 'magic' ? 0 : physicalReduction(target.ac);
    return { dmg: Math.max(1, Math.floor(raw * (isCrit ? 1.5 : 1)) - reduction), isCrit, isMiss: false };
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
    const raw = randInt(data.dmgMin, data.dmgMax, this.world.random);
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
    if (this.canFight(monster) && distance(player, location) <= radius) {
      return this.damagePlayer(monster.name, { dmg: damage, isCrit: false, isMiss: false });
    }
    return false;
  }

  cast(skillId, target = this.world.target) {
    const { player } = this.world;
    if (!Object.hasOwn(SKILLS, skillId)) return false;
    const skill = SKILLS[skillId];
    if (!player?.alive || player.stunned || player.classId !== skill.classId) return false;
    if (player.level < skill.unlockLevel) return this.world.fail(skill.name + '需要 Lv.' + skill.unlockLevel + '。');
    if (player.cooldowns.has(skillId)) return false;
    if (skill.range && (!this.canFight(target) || !this.inRange(player, target, skill.range))) {
      return this.world.fail('沒有可施放技能的目標，或目標超出距離。');
    }
    if (player.mp < skill.mpCost) return this.world.fail('MP 不足。');
    player.mp -= skill.mpCost;
    player.cooldowns.set(skillId, skill.cooldownSec);
    if (skill.range) player.face(target);
    player.animate('attack', 0.4);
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

  castHeal(hp) {
    this.world.restore(hp * this.world.player.magicMultiplier);
    this.world.effect('vfx_heal', this.world.player, 0.55, { follow: true });
    this.world.sound('sfx_potion');
  }

  castMagic(target, area) {
    const { player } = this.world;
    const { int } = player.totalStats;
    const magicMultiplier = player.magicMultiplier;
    const hit = player.buffBonus('hit');
    const bonus = player.buffBonus('damage');
    const asset = area ? 'vfx_fireball_proj' : 'vfx_energy_bolt';
    this.projectile(asset, player, target, 12, () => {
      const center = cellOf(target);
      const enemies = area ? this.world.monsters.filter(enemy => gridDistance(cellOf(enemy), center) <= 1) : [target];
      if (area) this.world.effect('vfx_fireball_aoe', target, 0.5);
      this.world.sound(area ? 'sfx_fireball' : 'sfx_hit');
      for (const enemy of enemies) {
        if (!this.canFight(enemy)) continue;
        const raw = area ? randInt(26, 40, this.world.random) + int * 2.2 :
          randInt(10, 16, this.world.random) + int * 1.3;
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
