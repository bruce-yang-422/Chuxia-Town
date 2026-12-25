// js/data/* 的唯讀查詢層，以及 UI 共用的中文標籤。

const toMap = (source) => new Map(
  (Array.isArray(source) ? source.map((def) => [def.id, def]) : Object.entries(source))
    .map(([id, def]) => [id, { ...def, id }]),
);

export const SLOT_LABELS = {
  weapon: '主手', shield: '副手', helm: '頭盔', armor: '盔甲', cloak: '斗篷', gloves: '手套', boots: '長靴',
};
export const CLASS_LABELS = { knight: '騎士', elf: '妖精', mage: '法師' };
export const ZONE_LABELS = { grassland: '新手草原', forest: '妖魔森林', mine: '礦坑外圍' };
export const ZONE_TYPE_LABELS = { safe: 'Safe Zone', normal: 'Normal Zone', combat: 'Combat Zone' };
export const STAT_LABELS = { str: '力量', dex: '敏捷', int: '智力', con: '體質', wis: '精神' };
export const MAX_ENCHANT = 9;

export const isEquipment = (def) => Boolean(def?.slot);
export const isBindable = (def) => ['potion', 'scroll'].includes(def?.category);

/** 強化卷軸的目標類別；非強化卷軸為 null。 */
export function enchantTargetOf(itemId) {
  return /^item_scroll_(weapon|armor)(?:_blessed)?$/.exec(itemId ?? '')?.[1] ?? null;
}

export const titled = (name, enchant) => (enchant > 0 ? `+${enchant} ${name}` : name);

export function canUse(def, classId) {
  return !def.allowedClasses?.length || def.allowedClasses.includes(classId);
}

export function classLimitText(def) {
  const list = def.allowedClasses ?? [];
  if (!list.length || list.length === 3) return '全職業';
  return list.map((id) => CLASS_LABELS[id] ?? id).join('／');
}

/** 商店列用的一行摘要。 */
export function summaryOf(def) {
  if (def.category === 'weapon') return `傷 ${def.dmgMin}~${def.dmgMax}${def.twoHanded ? '・雙手' : ''}`;
  if (def.category === 'armor') return `${SLOT_LABELS[def.slot]}・AC ${def.acMod}`;
  return def.desc ?? '';
}

export class GameData {
  constructor({ items, skills, classes, monsters, npcs }) {
    this.items = toMap(items);
    this.skills = toMap(skills);
    this.classes = toMap(classes);
    this.monsters = toMap(monsters);
    this.npcs = toMap(npcs);
  }

  item(id) { return this.items.get(id) ?? null; }

  skill(id) { return this.skills.get(id) ?? null; }

  /** 熱鍵格可綁定的道具或技能。 */
  bindable(id) { return this.item(id) ?? this.skill(id); }

  skillsOf(classId) {
    return [...this.skills.values()]
      .filter((skill) => skill.classId === classId)
      .sort((a, b) => a.unlockLevel - b.unlockLevel);
  }
}
