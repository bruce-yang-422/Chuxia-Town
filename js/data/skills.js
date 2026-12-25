import { CLASSES, MAX_LEVEL } from './classes.js';

function skill(id, name, classId, unlockLevel, mpCost, cooldownSec, range, desc) {
  return { id, name, classId, unlockLevel, mpCost, cooldownSec, range, desc,
    icon: 'assets/icons/skills/' + id + '.svg' };
}

export const SKILLS = Object.freeze(Object.fromEntries([
  skill('skill_shock_stun', '震嶽定身劍', 'knight', 12, 15, 8, 1.5, '140% 法器傷害，75% 機率暈眩。'),
  skill('skill_solid_carriage', '金身訣', 'knight', 25, 20, 15, 0, '45 秒內 護體 -4。'),
  skill('skill_wind_walk', '御風步', 'elf', 8, 15, 10, 0, '60 秒內移速 +25%。'),
  skill('skill_triple_arrow', '三星連珠', 'elf', 18, 18, 4.5, 6.5, '連射三箭，每箭造成 75% 遠程傷害。'),
  skill('skill_elven_heal', '青木回元術', 'elf', 30, 20, 5, 0, '回復 45 + 神識 × 2.5 點氣血。'),
  skill('skill_energy_bolt', '靈光指', 'mage', 1, 6, 0.9, 6.5, '造成 10～16 + 神識 × 1.3 魔法傷害。'),
  skill('skill_heal', '小回春術', 'mage', 5, 12, 2, 0, '回復 35 + 神識 × 3 點氣血。'),
  skill('skill_slow', '縛足術', 'mage', 15, 15, 8, 6.5, '攻速及移速 -35%，持續 10 秒。'),
  skill('skill_fireball', '炎爆術', 'mage', 22, 28, 3.5, 6, '對 3×3 範圍造成 26～40 + 神識 × 2.2 魔法傷害。'),
  { ...skill('skill_meridian_strike', '凝元擊', null, MAX_LEVEL, 10, 7, 6, '凝聚靈力攻擊單一目標。'),
    icon: 'assets/icons/skills/skill_energy_bolt.svg',
    spell: { min: 32, max: 44, scale: 1.6, area: false } },
  { ...skill('skill_formation_burst', '破陣波', null, MAX_LEVEL, 16, 12, 6, '對目標周圍 3×3 格造成法術傷害。'),
    icon: 'assets/icons/skills/skill_fireball.svg',
    spell: { min: 17, max: 25, scale: 1.3, area: true } },
].map(entry => [entry.id, entry])));

const WEAPON_REQUIREMENTS = Object.freeze({
  skill_shock_stun: ['sword', 'blade'],
  skill_triple_arrow: ['bow', 'hidden'],
  skill_slow: ['staff'],
  skill_fireball: ['staff'],
});
export function skillForClass(id, classId) {
  if (!Object.hasOwn(SKILLS, id)) return null;
  const def = SKILLS[id];
  const available = def.classId === null ? Object.hasOwn(CLASSES, classId) : def.classId === classId;
  return available ? { ...def, weaponTypes: WEAPON_REQUIREMENTS[id] } : null;
}

export const BUFFS = Object.freeze({
  buff_haste: { name: '疾風', duration: 180, attack: 1.25, movement: 1.25 },
  buff_brave: { name: '燃血', duration: 180, attack: 1.25, movement: 1.25 },
  buff_wind_walk: { name: '御風步', duration: 60, movement: 1.25 },
  buff_ac_up: { name: '金身訣', duration: 45, ac: -4 },
  buff_polymorph: { name: '法相', duration: 300, attack: 1.3, hit: 5, damage: 3 },
  buff_mana_regen: { name: '聚靈', duration: 60, mpRegen: 3, iconId: 'item_potion_blue' },
  debuff_stun: { name: '暈眩', isDebuff: true },
  debuff_poison: { name: '中毒', duration: 10, isDebuff: true },
  debuff_slow: { name: '緩速', duration: 10, isDebuff: true, attack: 0.65, movement: 0.65 },
});
