function monster(id, name, level, zone, hp, ac, damage, aggro, attackRange, attackInterval,
  exp, lawful, adena, respawnSec, drops, options = {}) {
  return { id, name, level, zone: zone === 'meadow' ? 'grassland' : zone, hp, ac,
    dmgMin: damage[0], dmgMax: damage[1], dmgType: 'melee',
    isBoss: false, aggro, aggroRange: 4.5, attackRange, attackInterval, exp, lawful, adenaMin: adena[0],
    adenaMax: adena[1], respawnSec, moveSpeed: 2.2,
    drops: drops.map(([itemId, chance, quantity = 1]) => (
      { itemId, chance, qtyMin: quantity, qtyMax: quantity }
    )), ...options };
}

const red = 'item_potion_red';
const orange = 'item_potion_orange';
const armor = 'item_scroll_armor';
const weapon = 'item_scroll_weapon';
const poly = 'item_scroll_poly';

export const MONSTERS = Object.freeze(Object.fromEntries([
  monster('mob_scarecrow', '演武草人', 1, 'meadow', 38, 10, [0, 0], 'none', 0, 0,
    18, 0, [5, 10], 3, [[red, 0.2]], { moveSpeed: 0 }),
  monster('mob_slime', '泥靈', 3, 'meadow', 38, 9, [3, 6], 'passive', 1.5, 1.4,
    27, 50, [12, 23], 8, [['item_talisman_bolt', .2, 1], [red, 0.3], ['eq_arm_leather', 0.05]], { moveSpeed: 1.55 }),
  monster('mob_gremlin', '山魈', 7, 'meadow', 58, 7, [5, 8], 'passive', 1.5, 1.25,
    42, 70, [20, 38], 10, [['item_talisman_bind', .12, 1], [red, 0.3], ['item_scroll_tele', 0.1], ['eq_hlm_leather', 0.06]]),
  monster('mob_floating_eye', '窺靈妖瞳', 11, 'meadow', 74, 6, [6, 10], 'active', 4.5, 2,
    65, 90, [29, 50], 12, [['item_talisman_bolt', .3, 2], ['item_potion_blue', 0.25], ['eq_wpn_crystal_staff', 0.02],
      ['eq_clk_magic', 0.02]], { dmgType: 'magic', moveSpeed: 1.75, magicResist: 8 }),
  monster('mob_orc', '青面妖兵', 16, 'forest', 105, 3, [9, 15], 'passive', 1.5, 1.3,
    112, 120, [52, 82], 12, [['item_talisman_bolt', .2, 2], [red, 0.35], ['eq_wpn_long_sword', 0.04], ['eq_arm_chain', 0.04], [armor, 0.015]]),
  monster('mob_orc_archer', '青面妖弓手', 20, 'forest', 108, 2, [10, 16], 'active', 5, 1.85,
    145, 140, [60, 90], 14, [['item_talisman_bind', .15, 1], ['item_arrow_silver', 0.4, 30], ['eq_wpn_hunter_bow', 0.04],
      ['eq_hlm_elven', 0.03], [armor, 0.02]], { dmgType: 'ranged' }),
  monster('mob_dwarf', '盜礦地精', 24, 'forest', 139, 0, [13, 19], 'passive', 1.5, 1.4,
    175, 160, [86, 145], 15, [['item_talisman_fire', .1, 1], ['item_potion_green', 0.2], ['eq_shd_elven', 0.04],
      ['eq_wpn_crystal_staff', 0.03], [armor, 0.025], [weapon, 0.015]]),
  monster('mob_orc_fighter', '青面妖將', 29, 'forest', 176, -3, [17, 24], 'active', 1.5, 1.5,
    225, 200, [90, 148], 16, [['item_talisman_fire', .15, 1], [orange, 0.3], ['eq_wpn_damascus', 0.035], ['eq_hlm_iron', 0.02],
      ['eq_glv_iron', 0.02], [weapon, 0.025], [poly, 0.04]]),
  monster('mob_skeleton', '白骨兵', 35, 'mine', 214, -5, [20, 29], 'active', 1.5, 1.45,
    315, 260, [120, 205], 18, [['item_talisman_fire', .15, 1], [orange, 0.35], ['eq_wpn_katana', 0.025], ['eq_arm_plate', 0.015],
      ['eq_bot_iron', 0.015], [armor, 0.04], [weapon, 0.03], ['item_scroll_armor_blessed', 0.008],
      [poly, 0.025], ['eq_clk_magic', 0.015], ['eq_arm_magic_chain', 0.007], ['eq_wpn_mana_staff', 0.004]],
    { undead: true }),
  monster('mob_ghoul', '屍傀', 39, 'mine', 254, -7, [23, 33], 'active', 1.5, 1.6,
    400, 300, [145, 230], 20, [['item_talisman_bind', .2, 2], [orange, 0.35], ['item_antidote', 0.35], [weapon, 0.035], [armor, 0.045],
      [poly, 0.06], ['item_scroll_armor_blessed', 0.01]], { undead: true, poisonChance: 0.18 }),
  monster('mob_skeleton_archer', '白骨弓手', 42, 'mine', 206, -3, [23, 34], 'active', 5.5, 2,
    432, 340, [155, 245], 20, [['item_talisman_bolt', .3, 3], ['item_arrow_silver', 0.5, 50], ['eq_wpn_crossbow', 0.03],
      ['eq_arm_magic_chain', 0.02], [weapon, 0.04], ['item_scroll_weapon_blessed', 0.01]],
    { undead: true, dmgType: 'ranged' }),
  monster('mob_spirit_toad', '蝕靈蟾', 20, 'forest', 156, 1, [12, 18], 'passive', 1.5, 1.6,
    190, 160, [100, 160], 60, [], { moveSpeed: 1.9 }),
  monster('boss_giant_skeleton_guard', '幽冥骨將', 50, 'mine', 1120, -10, [34, 48], 'active', 2, 1.85,
    1500, 1500, [1200, 2000], 120, [['item_talisman_fire', 1, 5], ['item_guardian_emblem', 1], ['item_potion_white', 1, 3],
      ['eq_wpn_tsurugi', 0.3], ['eq_wpn_yumi_bow', 0.3], ['eq_wpn_mana_staff', 0.3],
      ['eq_arm_magic_chain', 0.3], ['eq_shd_tower', 0.3]],
    { undead: true, isBoss: true, aggroRange: 6, magicResist: 8, moveSpeed: 1.7,
      specials: [
        { id: 'boss_slam', name: '骨鎚碎地', interval: 12, duration: 2.1, radius: 2.4, damage: 72 },
        { id: 'boss_strike', name: '斷骨重擊', interval: 8, duration: 1.4, radius: 0.85, range: 2.4, damage: 54 },
      ],
      enrage: { threshold: 0.3, attack: 1.2, damage: 1.18, movement: 1.12 },
      summon: { count: 2, stats: { level: 32, hp: 98, ac: 1, dmgMin: 10, dmgMax: 16, attackInterval: 1.8 } },
      guaranteedChoice: ['item_scroll_weapon_blessed', 'item_scroll_armor_blessed'] }),
].map(entry => [entry.id, entry])));
