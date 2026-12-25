function monster(id, name, level, zone, hp, ac, damage, aggro, attackRange, attackInterval,
  exp, lawful, adena, respawnSec, drops, options = {}) {
  return { id, name, level, zone: zone === 'meadow' ? 'grassland' : zone, hp, ac,
    dmgMin: damage[0], dmgMax: damage[1], dmgType: 'melee',
    isBoss: false, aggro, attackRange, attackInterval, exp, lawful, adenaMin: adena[0],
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
  monster('mob_scarecrow', '稻草人', 1, 'meadow', 50, 10, [0, 0], 'none', 0, 0,
    18, 0, [5, 10], 3, [[red, 0.2]], { moveSpeed: 0 }),
  monster('mob_slime', '史萊姆', 2, 'meadow', 45, 9, [4, 7], 'passive', 1.5, 1.4,
    25, 50, [10, 22], 8, [[red, 0.3], ['eq_arm_leather', 0.05]], { moveSpeed: 1.55 }),
  monster('mob_gremlin', '葛林', 3, 'meadow', 65, 8, [6, 10], 'passive', 1.5, 1.15,
    38, 70, [18, 35], 10, [[red, 0.3], ['item_scroll_tele', 0.1], ['eq_hlm_leather', 0.06]]),
  monster('mob_floating_eye', '漂浮之眼', 4, 'meadow', 80, 7, [9, 14], 'active', 5, 1.8,
    55, 90, [25, 45], 12, [['item_potion_blue', 0.25], ['eq_wpn_crystal_staff', 0.02],
      ['eq_clk_magic', 0.02]], { dmgType: 'magic', moveSpeed: 1.75 }),
  monster('mob_orc', '妖魔', 6, 'forest', 125, 5, [12, 18], 'passive', 1.5, 1.2,
    95, 120, [35, 65], 12, [[red, 0.35], ['eq_wpn_long_sword', 0.04], ['eq_arm_chain', 0.04], [armor, 0.015]]),
  monster('mob_orc_archer', '妖魔弓箭手', 7, 'forest', 115, 5, [14, 21], 'active', 5.5, 1.65,
    115, 140, [40, 75], 14, [['item_arrow_silver', 0.4, 30], ['eq_wpn_hunter_bow', 0.04],
      ['eq_hlm_elven', 0.03], [armor, 0.02]], { dmgType: 'ranged' }),
  monster('mob_dwarf', '侏儒', 8, 'forest', 160, 3, [15, 22], 'passive', 1.5, 1.4,
    135, 160, [75, 140], 15, [['item_potion_green', 0.2], ['eq_shd_elven', 0.04],
      ['eq_wpn_crystal_staff', 0.03], [armor, 0.025], [weapon, 0.015]]),
  monster('mob_orc_fighter', '妖魔戰士', 9, 'forest', 210, 1, [20, 29], 'active', 1.5, 1.45,
    175, 200, [65, 120], 16, [[orange, 0.3], ['eq_wpn_damascus', 0.035], ['eq_hlm_iron', 0.02],
      ['eq_glv_iron', 0.02], [weapon, 0.025], [poly, 0.04]]),
  monster('mob_skeleton', '骷髏', 11, 'mine', 280, -1, [26, 37], 'active', 1.5, 1.35,
    250, 260, [110, 190], 18, [[orange, 0.35], ['eq_wpn_katana', 0.025], ['eq_arm_plate', 0.015],
      ['eq_bot_iron', 0.015], [armor, 0.04], [weapon, 0.03], ['item_scroll_armor_blessed', 0.008],
      [poly, 0.025], ['eq_clk_magic', 0.015], ['eq_arm_magic_chain', 0.007], ['eq_wpn_mana_staff', 0.004]],
    { undead: true }),
  monster('mob_ghoul', '食屍鬼', 12, 'mine', 330, -2, [29, 42], 'active', 1.5, 1.5,
    310, 300, [130, 220], 20, [[orange, 0.35], ['item_antidote', 0.3], [weapon, 0.035], [armor, 0.045],
      [poly, 0.06], ['item_scroll_armor_blessed', 0.01]], { undead: true, poisonChance: 0.25 }),
  monster('mob_skeleton_archer', '骷髏神射手', 13, 'mine', 270, -2, [32, 46], 'active', 6, 1.8,
    350, 340, [140, 240], 20, [['item_arrow_silver', 0.5, 50], ['eq_wpn_crossbow', 0.03],
      ['eq_arm_magic_chain', 0.02], [weapon, 0.04], ['item_scroll_weapon_blessed', 0.01]],
    { undead: true, dmgType: 'ranged' }),
  monster('boss_giant_skeleton_guard', '巨型骷髏警衛', 15, 'mine', 1600, -6, [48, 68], 'active', 2, 1.6,
    1500, 1500, [1200, 2000], 120, [['item_guardian_emblem', 1], ['item_potion_white', 1, 3],
      ['eq_wpn_tsurugi', 0.3], ['eq_wpn_yumi_bow', 0.3], ['eq_wpn_mana_staff', 0.3],
      ['eq_arm_magic_chain', 0.3], ['eq_shd_tower', 0.3]],
    { undead: true, isBoss: true, moveSpeed: 1.7, warning: { interval: 10, duration: 1.4, radius: 2.5, damage: 95 },
      guaranteedChoice: ['item_scroll_weapon_blessed', 'item_scroll_armor_blessed'] }),
].map(entry => [entry.id, entry])));
