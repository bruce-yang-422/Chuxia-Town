const baseHotbar = ['item_potion_red', 'item_potion_green', '', '', '', 'item_scroll_tele',
  'item_scroll_return', 'item_scroll_poly'];

function vocation(id, name, baseStats, baseHp, baseMp, hpGrowth, mpGrowth, attackInterval, attackRange,
  weaponId, supplies, bindings) {
  return {
    id, name, spriteId: 'char_' + id, baseStats, baseHp, baseMp, hpGrowth, mpGrowth, attackInterval, attackRange,
    desc: { novice: '雲岫宗外門弟子', knight: '近戰防禦與持續作戰', elf: '遠程弓箭與靈活走位', mage: '五行法術與回元' }[id],
    equipment: { weapon: weaponId, armor: 'eq_arm_tunic' },
    supplies: { ...supplies, item_scroll_return: 3 },
    adena: id === 'novice' ? 300 : 500,
    hotbar: Object.assign([...baseHotbar], bindings),
  };
}

export const CLASSES = Object.freeze({
  novice: vocation('novice', '外門弟子', { str: 13, dex: 13, int: 13, con: 13, wis: 12 },
    95, 20, 4.8, 0.7, 0.9, 1.5, 'eq_wpn_short_sword',
    { eq_wpn_chopper: 1, eq_wpn_ash_spear: 1, eq_wpn_short_halberd: 1,
      eq_wpn_short_bow: 1, eq_wpn_throwing_knife: 1, item_arrow_silver: 200,
      item_talisman_bolt: 10, item_potion_red: 20, item_potion_blue: 3, item_potion_green: 2 },
    { 2: 'item_talisman_bolt', 3: 'item_talisman_bind', 4: 'item_talisman_fire', 7: 'item_potion_blue' }),
  knight: vocation('knight', '劍修', { str: 16, dex: 12, int: 8, con: 16, wis: 9 },
    120, 20, 6.6, 0.7, 0.9, 1.5, 'eq_wpn_short_sword',
    { item_potion_red: 20, item_potion_green: 2 },
    { 2: 'item_potion_brave', 3: 'skill_shock_stun', 4: 'skill_solid_carriage' }),
  elf: vocation('elf', '弓修', { str: 11, dex: 17, int: 12, con: 12, wis: 12 },
    90, 45, 4.5, 1.9, 0.85, 6.5, 'eq_wpn_short_bow',
    { item_potion_red: 20, item_potion_green: 2, item_arrow_silver: 200 },
    { 2: 'skill_wind_walk', 3: 'skill_triple_arrow', 4: 'skill_elven_heal' }),
  mage: vocation('mage', '法修', { str: 8, dex: 9, int: 18, con: 10, wis: 16 },
    75, 70, 3.3, 3.3, 1.05, 1.5, 'eq_wpn_wood_staff',
    { item_potion_red: 15, item_potion_blue: 10 },
    { 1: 'item_potion_blue', 2: 'skill_energy_bolt', 3: 'skill_heal',
      4: 'skill_slow', 5: 'skill_fireball' }),
});

export const CHARACTER_GENDERS = Object.freeze({ male: '男', female: '女' });

export function getCharacterGender(classId, gender) {
  return Object.hasOwn(CHARACTER_GENDERS, gender) ? gender : classId === 'elf' ? 'female' : 'male';
}

export function getAvatarId(classId, gender) {
  return classId === 'novice' && gender === 'female' ? 'novice_female' : classId;
}

export const REGION_LEVEL_CAP = 50;
export const MAX_LEVEL = REGION_LEVEL_CAP;
export const expToNext = level => Math.floor(10 + 2 * level + 0.027 * level ** 3);
export const EXP_TO_NEXT = Object.freeze(Array.from({ length: MAX_LEVEL + 1 },
  (_, level) => level > 0 && level < MAX_LEVEL ? expToNext(level) : 0));
export const STAT_KEYS = Object.freeze(['str', 'dex', 'int', 'con', 'wis']);

const REALMS = ['煉氣', '築基', '金丹', '元嬰', '化神', '煉虛', '合體', '大乘', '渡劫'];
const STAGES = ['前期', '中期', '後期', '圓滿'];
const STAGE_MULTIPLIERS = [1, 1.15, 1.35, 1.6];

export function realmOf(level) {
  if (!Number.isInteger(level) || level < 1 || level > 900) return null;
  const realmIndex = Math.floor((level - 1) / 100);
  const stageIndex = Math.floor(((level - 1) % 100) / 25);
  const realm = REALMS[realmIndex];
  const stage = STAGES[stageIndex];
  return { realm, stage, label: realm + stage, multiplier: STAGE_MULTIPLIERS[stageIndex] };
}
