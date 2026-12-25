function skill(id, name, classId, unlockLevel, mpCost, cooldownSec, range, desc) {
  return { id, name, classId, unlockLevel, mpCost, cooldownSec, range, desc,
    icon: 'assets/icons/skills/' + id + '.svg' };
}

export const SKILLS = Object.freeze(Object.fromEntries([
  skill('skill_shock_stun', '衝擊之暈', 'knight', 4, 15, 8, 1.5, '140% 武器傷害，75% 機率暈眩。'),
  skill('skill_solid_carriage', '堅固防護', 'knight', 8, 20, 15, 0, '45 秒內 AC -4。'),
  skill('skill_wind_walk', '風之疾走', 'elf', 3, 15, 10, 0, '60 秒內移速 +25%。'),
  skill('skill_triple_arrow', '三重矢', 'elf', 6, 18, 4.5, 6.5, '連射三箭，每箭造成 75% 遠程傷害。'),
  skill('skill_elven_heal', '精靈治癒', 'elf', 9, 20, 5, 0, '回復 45 + INT × 2.5 HP。'),
  skill('skill_energy_bolt', '光箭', 'mage', 1, 6, 0.9, 6.5, '造成 10～16 + INT × 1.3 魔法傷害。'),
  skill('skill_heal', '初級治癒術', 'mage', 2, 12, 2, 0, '回復 35 + INT × 3 HP。'),
  skill('skill_slow', '緩速術', 'mage', 5, 15, 8, 6.5, '攻速及移速 -35%，持續 10 秒。'),
  skill('skill_fireball', '火球術', 'mage', 7, 28, 3.5, 6, '對 3×3 範圍造成 26～40 + INT × 2.2 魔法傷害。'),
].map(entry => [entry.id, entry])));

export const BUFFS = Object.freeze({
  buff_haste: { name: '加速', duration: 180, attack: 1.25, movement: 1.25 },
  buff_brave: { name: '勇敢', duration: 180, attack: 1.25, movement: 1.25 },
  buff_wind_walk: { name: '風之疾走', duration: 60, movement: 1.25 },
  buff_ac_up: { name: '堅固防護', duration: 45, ac: -4 },
  buff_polymorph: { name: '變身', duration: 300, attack: 1.3, hit: 5, damage: 3 },
  buff_mana_regen: { name: '精神回復', duration: 60, mpRegen: 3, iconId: 'item_potion_blue' },
  debuff_stun: { name: '暈眩', isDebuff: true },
  debuff_poison: { name: '中毒', duration: 10, isDebuff: true },
  debuff_slow: { name: '緩速', duration: 10, isDebuff: true, attack: 0.65, movement: 0.65 },
});
