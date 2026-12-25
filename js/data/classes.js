const baseHotbar = ['item_potion_red', 'item_potion_green', '', '', '', 'item_scroll_tele',
  'item_scroll_return', 'item_scroll_poly'];

function vocation(id, name, baseStats, baseHp, baseMp, hpGrowth, mpGrowth, attackInterval, attackRange,
  weaponId, supplies, bindings) {
  return {
    id, name, spriteId: 'char_' + id, baseStats, baseHp, baseMp, hpGrowth, mpGrowth, attackInterval, attackRange,
    desc: { knight: '近戰防禦與持續作戰', elf: '遠程弓箭與靈活走位', mage: '魔法傷害與治療' }[id],
    equipment: { weapon: weaponId, armor: 'eq_arm_tunic' },
    supplies: { ...supplies, item_scroll_return: 3 },
    adena: 500,
    hotbar: Object.assign([...baseHotbar], bindings),
  };
}

export const CLASSES = Object.freeze({
  knight: vocation('knight', '騎士', { str: 16, dex: 12, int: 8, con: 16, wis: 9 },
    120, 20, 28, 3, 0.9, 1.5, 'eq_wpn_short_sword',
    { item_potion_red: 20, item_potion_green: 2 },
    { 2: 'item_potion_brave', 3: 'skill_shock_stun', 4: 'skill_solid_carriage' }),
  elf: vocation('elf', '妖精', { str: 11, dex: 17, int: 12, con: 12, wis: 12 },
    90, 45, 19, 8, 0.85, 6.5, 'eq_wpn_short_bow',
    { item_potion_red: 20, item_potion_green: 2, item_arrow_silver: 200 },
    { 2: 'skill_wind_walk', 3: 'skill_triple_arrow', 4: 'skill_elven_heal' }),
  mage: vocation('mage', '法師', { str: 8, dex: 9, int: 18, con: 10, wis: 16 },
    75, 70, 14, 14, 1.05, 1.5, 'eq_wpn_wood_staff',
    { item_potion_red: 15, item_potion_blue: 10 },
    { 1: 'item_potion_blue', 2: 'skill_energy_bolt', 3: 'skill_heal',
      4: 'skill_slow', 5: 'skill_fireball' }),
});

export const MAX_LEVEL = 15;
export const EXP_TO_NEXT = Object.freeze([0, 60, 120, 220, 380, 620, 950, 1400, 2000, 2800,
  3800, 5000, 6500, 8500, 11000, 0]);
export const STAT_KEYS = Object.freeze(['str', 'dex', 'int', 'con', 'wis']);
