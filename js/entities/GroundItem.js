import { ITEMS } from '../data/items.js';

const potionLooks = {
  item_potion_orange: 'drop_potion_orange', item_potion_white: 'drop_potion_white',
  item_potion_green: 'drop_potion_green', item_potion_brave: 'drop_potion_brave',
  item_potion_blue: 'drop_potion_blue', item_antidote: 'drop_antidote',
};
const DROP_LOOKS = { currency: 'drop_adena', scroll: 'drop_scroll', armor: 'drop_armor',
  arrow: 'drop_arrow', quest: 'drop_emblem' };
const DROP_SCALES = { currency: 0.48, potion: 0.46, scroll: 0.5, armor: 0.57,
  weapon: 0.62, arrow: 0.52, quest: 0.52 };

function dropLook(item) {
  if ((item.category === 'armor' || item.category === 'weapon') && item.rare) return 'drop_rare_chest';
  if (item.category === 'potion') return potionLooks[item.id] ?? 'drop_potion';
  if (item.category === 'weapon') {
    if (item.weaponType === 'bow') return 'drop_bow';
    if (item.weaponType === 'spear' || item.weaponType === 'halberd') return 'drop_polearm';
    if (item.weaponType === 'hidden') return 'drop_throwing';
    if (item.weaponType === 'staff') return 'drop_staff';
    return 'drop_weapon';
  }
  return DROP_LOOKS[item.category] ?? 'drop_scroll';
}

function stableVariant(id, itemId) {
  let hash = 2166136261;
  for (const character of id + ':' + itemId) hash = Math.imul(hash ^ character.charCodeAt(0), 16777619);
  return (hash >>> 0) % 3;
}

export class GroundItem {
  age = 0;
  duration = 180;
  interactionRange = 1.5;

  constructor({ id, itemId, qty, x, y }) {
    Object.assign(this, { id, itemId, qty, x, y });
    const data = ITEMS[itemId];
    this.name = data.name;
    this.rare = data.rare;
    this.assetId = dropLook(data);
    this.drawScale = this.assetId === 'drop_rare_chest' ? 0.56 : DROP_SCALES[data.category] ?? 0.5;
    this.variant = stableVariant(id, itemId);
  }

  get expired() { return this.age >= this.duration; }
  get opacity() { return Math.max(0, Math.min(1, (this.duration - this.age) / 3)); }
  update(dt) { this.age += dt; }
}

export default GroundItem;
