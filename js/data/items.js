export const EQUIPMENT_SLOTS = Object.freeze(['weapon', 'shield', 'helm', 'armor', 'cloak', 'gloves', 'boots']);
export const MAX_INVENTORY_SLOTS = 30;
export const MAX_STACK = 999;
export const MAX_ENCHANT = 9;
export const weaponEnchantBonus = enchant => enchant + Math.floor(enchant / 3);

export const WEAPON_TYPES = Object.freeze({
  sword: { name: '劍', dmgType: 'melee', stat: 'str', range: 1.5, interval: 0.9, crit: 5, pierceArmor: 0.3 },
  blade: { name: '刀', dmgType: 'melee', stat: 'str', range: 1.5, interval: 1.4, cleave: 2, stunChance: 0.1 },
  spear: { name: '槍', dmgType: 'melee', stat: 'str', range: 2, interval: 1.1, pierce: 0.6, twoHanded: true },
  halberd: { name: '戟', dmgType: 'melee', stat: 'str', range: 2, interval: 1.2, pullChance: 0.25, twoHanded: true },
  bow: { name: '弓弩', dmgType: 'ranged', stat: 'dex', range: 6, interval: 0.85, usesArrow: true, twoHanded: true },
  hidden: { name: '暗器', dmgType: 'ranged', stat: 'dex', range: 5, interval: 0.85, hits: 2 },
  staff: { name: '法杖', dmgType: 'magic', stat: 'int', range: 6.5, interval: 1.3, damageFactor: 0.75 },
});

export const STAFF_STRIKE = Object.freeze({ name: '法杖敲擊', dmgType: 'melee', stat: 'str', range: 1.5, interval: 1.3 });
export const UNARMED = Object.freeze({ name: '徒手', dmgType: 'melee', stat: 'str', range: 1.5, interval: 0.9 });

function equipment(id, name, slot, price, fields) {
  const weapon = slot === 'weapon';
  return { id, name, category: weapon ? 'weapon' : 'armor', slot, allowedClasses: [], price,
    sellPrice: Math.floor((price ?? 0) * 0.4), twoHanded: false, dmgMin: 0, dmgMax: 0, acMod: 0,
    safeEnchant: weapon ? 6 : 4, rare: false, stackable: false,
    icon: 'assets/icons/' + (weapon ? 'weapons/' : 'armors/') + id + '.png', ...fields,
    bonus: { hit: 0, crit: 0, str: 0, dex: 0, int: 0, hp: 0, mp: 0, hpRegen: 0,
      mpRegen: 0, moveSpeedPct: 0, mpDrain: 0, magicResist: 0, ...fields.bonus } };
}

function weapon(id, name, weaponType, dmgMin, dmgMax, price, bonus = {}, other = {}) {
  const { dmgType, twoHanded = false } = WEAPON_TYPES[weaponType];
  return equipment('eq_wpn_' + id, name, 'weapon', price, {
    weaponType, dmgType, twoHanded, dmgMin, dmgMax, bonus, ...other,
  });
}

function armor(id, name, slot, acMod, price, bonus = {}, other = {}) {
  return equipment('eq_' + id, name, slot, price, { acMod, bonus, ...other });
}

function item(id, name, category, price, desc, effects = {}) {
  return { id: 'item_' + id, name, category, price, sellPrice: Math.floor((price ?? 0) * 0.4),
    desc, stackable: true, rare: false, icon: 'assets/icons/items/item_' + id + '.png', ...effects };
}

const armorRare = { rare: true, sellPrice: 4500 };
const weaponRare = { rare: true, sellPrice: 6000 };

export const ITEMS = Object.freeze(Object.fromEntries([
  weapon('short_sword', '精鐵短劍', 'sword', 4, 8, 200),
  weapon('long_sword', '青鋼長劍', 'sword', 9, 15, 1200, { hit: 2 }),
  weapon('damascus', '流紋刀', 'blade', 23, 35, 3500, { hit: 3 }),
  weapon('katana', '寒鐵長劍', 'sword', 16, 24, 6500, { hit: 4, crit: 5 }),
  weapon('tsurugi', '裂嶽劍', 'sword', 24, 34, null, { hit: 6, str: 2 }, weaponRare),
  weapon('chopper', '厚背柴刀', 'blade', 7, 12, 200),
  weapon('ash_spear', '白蠟長槍', 'spear', 5, 9, 200),
  weapon('iron_spear', '鐵脊長槍', 'spear', 19, 28, 3500, { hit: 3 }),
  weapon('short_halberd', '木柄短戟', 'halberd', 6, 10, 200),
  weapon('iron_halberd', '青鐵戟', 'halberd', 20, 31, 3500, { hit: 3 }),
  weapon('throwing_knife', '柳葉飛刀', 'hidden', 4, 6, 200),
  weapon('bone_spike', '透骨釘', 'hidden', 13, 21, 3500, { hit: 3 }),
  weapon('short_bow', '桑木弓', 'bow', 3, 6, 200),
  weapon('hunter_bow', '獵妖弓', 'bow', 8, 14, 1500, { hit: 2 }),
  weapon('crossbow', '機關弩', 'bow', 14, 22, 4500, { hit: 4 }),
  weapon('yumi_bow', '追月弓', 'bow', 18, 26, null, { hit: 5, dex: 2 }, weaponRare),
  weapon('wood_staff', '桃木杖', 'staff', 4, 7, 200, { int: 1 }),
  weapon('crystal_staff', '靈晶杖', 'staff', 13, 20, 2800, { int: 1, mpRegen: 2 }),
  weapon('mana_staff', '納元杖', 'staff', 18, 26, null, { int: 2, mpDrain: 3, mpRegen: 3 }, weaponRare),
  armor('arm_tunic', '外門布袍', 'armor', -1, 150),
  armor('arm_leather', '獸皮甲', 'armor', -3, 600),
  armor('arm_chain', '鎖環甲', 'armor', -6, 2000, { hp: 12 }),
  armor('arm_plate', '玄鐵重鎧', 'armor', -10, 6000, { hp: 32 }),
  armor('arm_magic_chain', '避法靈鎧', 'armor', -7, null, { mp: 20, mpRegen: 2, magicResist: 18 }, armorRare),
  armor('hlm_leather', '獸皮冠', 'helm', -1, 400),
  armor('hlm_iron', '鐵脊盔', 'helm', -4, 2200, { hp: 12 }),
  armor('hlm_elven', '凝神玉冠', 'helm', -2, 2200, { mp: 15, magicResist: 5 }),
  armor('clk_cloth', '粗布披風', 'cloak', -1, 500),
  armor('clk_magic', '避法披風', 'cloak', -2, 3000, { hpRegen: 1, mpRegen: 1, magicResist: 10 }),
  armor('glv_leather', '獸皮護手', 'gloves', -1, 400),
  armor('glv_iron', '玄鐵護手', 'gloves', -3, 2200, { hit: 2 }),
  armor('bot_leather', '輕行皮靴', 'boots', -1, 400),
  armor('bot_iron', '玄鐵戰靴', 'boots', -3, 2200, { moveSpeedPct: 5 }),
  armor('shd_wood', '桃木盾', 'shield', -1, 500),
  armor('shd_elven', '青藤盾', 'shield', -2, 1800),
  armor('shd_tower', '鎮山盾', 'shield', -6, 5000, { hp: 18 }, { rare: true }),
  item('potion_red', '回春丹', 'potion', 50, '立即恢復 40～55 點氣血。', { hp: [40, 55], cooldown: 0.4 }),
  item('potion_orange', '上品回春丹', 'potion', 140, '立即恢復 90～120 點氣血。', { hp: [90, 120], cooldown: 0.4 }),
  item('potion_white', '極品回春丹', 'potion', 320, '立即恢復 180～230 點氣血。', { hp: [180, 230], cooldown: 0.4 }),
  item('potion_green', '疾風丹', 'potion', 250, '攻速與移速 +25%，持續 180 秒。', { buff: 'buff_haste' }),
  item('potion_brave', '燃血丹', 'potion', 400, '攻速與移速再 +25%，持續 180 秒。',
    { buff: 'buff_brave' }),
  item('potion_blue', '聚靈丹', 'potion', 180, '立即恢復 40 點靈力，60 秒內自然回靈 +3。',
    { mp: 40, buff: 'buff_mana_regen' }),
  item('antidote', '清毒丹', 'potion', 80, '立即解除中毒。', { removeBuff: 'debuff_poison' }),
  item('arrow_silver', '破邪箭', 'arrow', 2, '射箭時自動消耗，傷害 +2，對不死系再 +4。'),
  item('scroll_tele', '縮地符', 'scroll', 120, '隨機傳送，幽冥礦墟禁用。', { teleport: 'random' }),
  item('scroll_return', '歸宗符', 'scroll', 150, '立即返回初霞鎮的靈泉井旁。', { teleport: 'return' }),
  item('scroll_armor', '鍛寶符', 'scroll', 3000, '護具祭煉 +1，安定值 +4。',
    { targetType: 'armor', rare: true }),
  item('scroll_weapon', '煉器符', 'scroll', 5000, '法器祭煉 +1，安定值 +6。',
    { targetType: 'weapon', rare: true }),
  item('scroll_armor_blessed', '天工鍛寶符', 'scroll', null, '安定值前可跳級，超過時提高成功率。',
    { targetType: 'armor', blessed: true, rare: true }),
  item('scroll_weapon_blessed', '天工煉器符', 'scroll', null, '安定值前可跳級，超過時提高成功率。',
    { targetType: 'weapon', blessed: true, rare: true }),
  item('scroll_poly', '法相真身符', 'scroll', 1500, '顯化法相 300 秒，攻速 +30%、命中 +5%、傷害 +3。',
    { buff: 'buff_polymorph', minLevel: 30, rare: true }),
  item('talisman_bolt', '靈光符', 'scroll', 15, '向目標射出靈光，消耗 3 點靈力。與炎爆符共用冷卻。',
    { spell: 'bolt', range: 6.5, mpCost: 3, cooldown: 4, cooldownGroup: 'attackTalisman' }),
  item('talisman_bind', '縛足符', 'scroll', 40, '使目標的攻速、移速降低 35%，持續 10 秒。消耗 5 點靈力。',
    { spell: 'bind', range: 6.5, mpCost: 5, cooldown: 15 }),
  item('talisman_fire', '炎爆符', 'scroll', 60, '引燃目標周圍 3×3 範圍，消耗 8 點靈力。與靈光符共用冷卻。',
    { spell: 'fire', range: 6, mpCost: 8, cooldown: 8, cooldownGroup: 'attackTalisman', minLevel: 15 }),
  item('adena', '靈石', 'currency', null, '宗門坊市的通用靈石。'),
  item('guardian_emblem', '內門薦令', 'quest', null, '持此令者，可入雲岫宗內門。',
    { stackable: false, rare: true }),
].map(entry => [entry.id, entry])));
