// js/data/* 的唯讀查詢層，以及 UI 共用的中文標籤。

import { WEAPON_TYPES } from '../data/items.js';
import { skillForClass } from '../data/skills.js';

const toMap = (source) => new Map(
  (Array.isArray(source) ? source.map((def) => [def.id, def]) : Object.entries(source))
    .map(([id, def]) => [id, { ...def, id }]),
);

export const SLOT_LABELS = {
  weapon: '主手', shield: '副手', helm: '頭盔', armor: '盔甲', cloak: '斗篷', gloves: '手套', boots: '長靴',
};
export const CLASS_LABELS = { novice: '外門弟子', knight: '劍修', elf: '弓修', mage: '法修' };
export const ZONE_LABELS = { grassland: '靈藥外野', forest: '妖霧林', mine: '幽冥礦墟' };
export const ZONE_TYPE_LABELS = { safe: '護山安全區', normal: '野外修煉區', combat: '妖獸禁地' };
export const STAT_LABELS = { str: '力道', dex: '身法', int: '神識', con: '根骨', wis: '悟性' };
export const MAX_ENCHANT = 9;

export const isEquipment = (def) => Boolean(def?.slot);
export const isBindable = (def) => ['potion', 'scroll'].includes(def?.category);

/** 祭煉符籙的目標類別；非祭煉符籙為 null。 */
export function enchantTargetOf(itemId) {
  return /^item_scroll_(weapon|armor)(?:_blessed)?$/.exec(itemId ?? '')?.[1] ?? null;
}

export const titled = (name, enchant) => (enchant > 0 ? `+${enchant} ${name}` : name);

/** 商店列用的一行摘要。 */
export function summaryOf(def) {
  if (def.category === 'weapon') return `${WEAPON_TYPES[def.weaponType].name}・傷 ${def.dmgMin}~${def.dmgMax}${def.twoHanded ? '・雙手' : ''}`;
  if (def.category === 'armor') return `${SLOT_LABELS[def.slot]}・護體 ${def.acMod}`;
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

  skill(id, classId) { return classId ? skillForClass(id, classId) : this.skills.get(id) ?? null; }

  /** 熱鍵格可綁定的道具或技能。 */
  bindable(id) { return this.item(id) ?? this.skill(id); }

  skillsOf(classId) {
    return [...this.skills.keys()].map(id => this.skill(id, classId))
      .filter(Boolean)
      .sort((a, b) => a.unlockLevel - b.unlockLevel);
  }
}
