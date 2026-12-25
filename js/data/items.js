export const EQUIPMENT_SLOTS = Object.freeze(['weapon', 'shield', 'helm', 'armor', 'cloak', 'gloves', 'boots']);
export const MAX_INVENTORY_SLOTS = 30;
export const MAX_STACK = 999;

function equipment(id, name, slot, allowedClasses, price, fields) {
  const weapon = slot === 'weapon';
  return { id, name, category: weapon ? 'weapon' : 'armor', slot, allowedClasses, price,
    sellPrice: Math.floor((price ?? 0) * 0.4), twoHanded: false, dmgMin: 0, dmgMax: 0, acMod: 0,
    safeEnchant: weapon ? 6 : 4, rare: false, stackable: false,
    icon: 'assets/icons/' + (weapon ? 'weapons/' : 'armors/') + id + '.png', ...fields,
    bonus: { hit: 0, crit: 0, str: 0, dex: 0, int: 0, hp: 0, mp: 0, hpRegen: 0,
      mpRegen: 0, moveSpeedPct: 0, mpDrain: 0, ...fields.bonus } };
}

function weapon(id, name, classId, dmgMin, dmgMax, price, bonus = {}, other = {}) {
  const twoHanded = classId === 'elf';
  return equipment('eq_wpn_' + id, name, 'weapon', [classId], price, {
    dmgMin, dmgMax, twoHanded, dmgType: twoHanded ? 'ranged' : 'melee', bonus, ...other,
  });
}

function armor(id, name, slot, allowedClasses, acMod, price, bonus = {}, other = {}) {
  return equipment('eq_' + id, name, slot, allowedClasses, price, { acMod, bonus, ...other });
}

function item(id, name, category, price, desc, effects = {}) {
  return { id: 'item_' + id, name, category, price, sellPrice: Math.floor((price ?? 0) * 0.4),
    desc, stackable: true, rare: false, icon: 'assets/icons/items/item_' + id + '.png', ...effects };
}

const knight = ['knight'];
const armorRare = { rare: true, sellPrice: 4500 };
const weaponRare = { rare: true, sellPrice: 6000 };

export const ITEMS = Object.freeze(Object.fromEntries([
  weapon('short_sword', '短劍', 'knight', 4, 8, 200),
  weapon('long_sword', '長劍', 'knight', 6, 12, 1200, { hit: 1 }),
  weapon('damascus', '大馬士革刀', 'knight', 8, 15, 3500, { hit: 2 }),
  weapon('katana', '日本刀', 'knight', 10, 18, 8000, { hit: 3, crit: 5 }),
  weapon('tsurugi', '瑟魯基之劍', 'knight', 13, 23, null, { hit: 4, str: 1 }, weaponRare),
  weapon('short_bow', '短弓', 'elf', 4, 7, 200),
  weapon('hunter_bow', '獵人之弓', 'elf', 6, 11, 1500, { hit: 2 }),
  weapon('crossbow', '十字弓', 'elf', 9, 15, 4500, { hit: 3 }),
  weapon('yumi_bow', '尤米弓', 'elf', 12, 20, null, { hit: 4, dex: 1 }, weaponRare),
  weapon('wood_staff', '木杖', 'mage', 3, 6, 200, { int: 1 }),
  weapon('crystal_staff', '水晶魔杖', 'mage', 5, 9, 2800, { int: 1, mpRegen: 2 }),
  weapon('mana_staff', '瑪那魔杖', 'mage', 7, 12, null, { int: 2, mpDrain: 3, mpRegen: 3 }, weaponRare),
  armor('arm_tunic', '布衣', 'armor', [], -1, 150),
  armor('arm_leather', '皮甲', 'armor', [], -3, 600),
  armor('arm_chain', '鎖子甲', 'armor', ['knight', 'elf'], -5, 2000),
  armor('arm_plate', '鋼鐵盔甲', 'armor', knight, -7, 6000, { hp: 25 }),
  armor('arm_magic_chain', '抗魔鏈甲', 'armor', [], -6, null, { mp: 20, mpRegen: 2 }, armorRare),
  armor('hlm_leather', '皮帽', 'helm', [], -1, 400),
  armor('hlm_iron', '鐵盔', 'helm', knight, -3, 2200, { hp: 10 }),
  armor('hlm_elven', '精靈頭盔', 'helm', ['elf', 'mage'], -2, 2200, { mp: 15 }),
  armor('clk_cloth', '披風', 'cloak', [], -1, 500),
  armor('clk_magic', '抗魔斗篷', 'cloak', [], -2, 3000, { hpRegen: 1, mpRegen: 1 }),
  armor('glv_leather', '皮手套', 'gloves', [], -1, 400),
  armor('glv_iron', '鋼鐵手套', 'gloves', [], -2, 2400, { hit: 1 }),
  armor('bot_leather', '皮靴', 'boots', [], -1, 400),
  armor('bot_iron', '鋼鐵長靴', 'boots', [], -2, 2400, { moveSpeedPct: 5 }),
  armor('shd_wood', '木盾', 'shield', ['knight', 'mage'], -1, 500),
  armor('shd_elven', '精靈盾牌', 'shield', [], -2, 1800),
  armor('shd_tower', '塔盾', 'shield', knight, -4, 5000, { hp: 15 }, { rare: true }),
  item('potion_red', '紅色藥水', 'potion', 50, '立即恢復 40～55 HP。', { hp: [40, 55], cooldown: 0.4 }),
  item('potion_orange', '橙色藥水', 'potion', 140, '立即恢復 90～120 HP。', { hp: [90, 120], cooldown: 0.4 }),
  item('potion_white', '白色藥水', 'potion', 320, '立即恢復 180～230 HP。', { hp: [180, 230], cooldown: 0.4 }),
  item('potion_green', '加速藥水', 'potion', 250, '攻速與移速 +25%，持續 180 秒。', { buff: 'buff_haste' }),
  item('potion_brave', '勇敢藥水', 'potion', 400, '攻速與移速再 +25%，持續 180 秒。',
    { buff: 'buff_brave', allowedClasses: knight }),
  item('potion_blue', '藍色藥水', 'potion', 180, '立即恢復 40 MP，60 秒內自然回魔 +3。',
    { mp: 40, buff: 'buff_mana_regen' }),
  item('antidote', '解毒藥水', 'potion', 80, '立即解除中毒。', { removeBuff: 'debuff_poison' }),
  item('arrow_silver', '銀箭', 'arrow', 2, '射箭時自動消耗，傷害 +2，對不死系再 +4。'),
  item('scroll_tele', '瞬間移動卷軸', 'scroll', 120, '隨機傳送，礦坑危險區禁用。', { teleport: 'random' }),
  item('scroll_return', '指定傳送卷軸', 'scroll', 150, '立即傳送至村莊水井旁。', { teleport: 'return' }),
  item('scroll_armor', '對盔甲施法的卷軸', 'scroll', 3000, '防具強化 +1，安定值 +4。',
    { targetType: 'armor', rare: true }),
  item('scroll_weapon', '對武器施法的卷軸', 'scroll', 5000, '武器強化 +1，安定值 +6。',
    { targetType: 'weapon', rare: true }),
  item('scroll_armor_blessed', '祝福的防卷', 'scroll', null, '安定值前可跳級，超過時提高成功率。',
    { targetType: 'armor', blessed: true, rare: true }),
  item('scroll_weapon_blessed', '祝福的武卷', 'scroll', null, '安定值前可跳級，超過時提高成功率。',
    { targetType: 'weapon', blessed: true, rare: true }),
  item('scroll_poly', '變身卷軸', 'scroll', 1500, '變身 300 秒，攻速 +30%、命中 +5%、傷害 +3。',
    { buff: 'buff_polymorph', minLevel: 10, rare: true }),
  item('adena', '天幣', 'currency', null, '隱藏之谷的通用貨幣。'),
  item('guardian_emblem', '守護者徽章', 'quest', null, '擊敗礦坑守衛後取得的通關紀念。',
    { stackable: false, rare: true }),
].map(entry => [entry.id, entry])));
