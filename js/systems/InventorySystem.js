import { ITEMS, EQUIPMENT_SLOTS, MAX_INVENTORY_SLOTS, MAX_STACK } from '../data/items.js';
import { SKILLS, skillForClass } from '../data/skills.js';
import { getShopItems } from '../data/npcs.js';

const sortOrder = ['potion', 'arrow', 'scroll', 'weapon', 'armor', 'quest'];
const shopQuantities = [1, 10, 50];

export class InventorySystem {
  constructor(world) { this.world = world; }
  get player() { return this.world.player; }
  get inventory() { return this.player.inventory; }
  get usedSlots() { return this.inventory.filter(Boolean).length; }

  snapshot() {
    const { equipment, adena, ac } = this.player;
    return { inventory: this.inventory.map(item => item && { ...item }),
      equipment: Object.fromEntries(Object.entries(equipment).map(([slot, item]) => [slot, item && { ...item }])),
      adena, totalAc: ac, usedSlots: this.usedSlots, maxSlots: MAX_INVENTORY_SLOTS };
  }

  notify({ refresh = false } = {}) {
    if (refresh) this.player.refreshDerived();
    this.world.emit('inventory:update', this.snapshot());
  }

  find(uid) { return typeof uid === 'string' ? this.inventory.find(item => item?.uid === uid) : undefined; }

  putInFreeSlot(entry) {
    const index = this.inventory.indexOf(null);
    if (index < 0) this.inventory.push(entry);
    else this.inventory[index] = entry;
  }

  getEquipmentEntry(reference) {
    return EQUIPMENT_SLOTS.includes(reference) ? this.player.equipment[reference] :
      this.find(reference) ?? Object.values(this.player.equipment).find(entry => entry?.uid === reference);
  }

  quantity(itemId) {
    let qty = 0;
    for (const item of this.inventory) if (item?.itemId === itemId) qty += item.qty;
    return qty;
  }

  canAdd(itemId, qty = 1) { return this.canAddBatch([[itemId, qty]]); }

  canAddBatch(items) {
    const totals = new Map();
    for (const [itemId, qty] of items) {
      if (!Object.hasOwn(ITEMS, itemId) || !Number.isSafeInteger(qty) || qty <= 0) return false;
      totals.set(itemId, (totals.get(itemId) ?? 0) + qty);
    }
    let free = MAX_INVENTORY_SLOTS - this.usedSlots;
    for (const [itemId, qty] of totals) {
      const item = ITEMS[itemId];
      if (item.category === 'currency') {
        if (!Number.isSafeInteger(this.player.adena + qty)) return false;
        continue;
      }
      const stackSpace = item.stackable ? this.inventory.reduce((sum, entry) =>
        sum + (entry?.itemId === itemId ? MAX_STACK - entry.qty : 0), 0) : 0;
      free -= Math.ceil(Math.max(0, qty - stackSpace) / (item.stackable ? MAX_STACK : 1));
      if (free < 0) return false;
    }
    return true;
  }

  add(itemId, qty = 1, { enchant = 0, notify = true, earned = true } = {}) {
    if (!this.canAdd(itemId, qty)) return false;
    const item = ITEMS[itemId];
    if (item.category === 'currency') {
      if (!Number.isSafeInteger(this.player.adena + qty)) return false;
      this.player.adena += qty;
      if (earned) this.player.statsLog.adenaEarned += qty;
    } else {
      if (item.stackable) {
        for (const entry of this.inventory) {
          if (entry?.itemId !== itemId) continue;
          const amount = Math.min(qty, MAX_STACK - entry.qty);
          entry.qty += amount;
          qty -= amount;
          if (!qty) break;
        }
      }
      while (qty > 0) {
        const size = item.stackable ? Math.min(qty, MAX_STACK) : 1;
        this.putInFreeSlot(this.player.makeItem(itemId, size, enchant));
        qty -= size;
      }
    }
    if (notify) this.notify();
    return true;
  }

  remove(uid, qty = 1, notify = true) {
    if (typeof uid !== 'string') return false;
    const index = this.inventory.findIndex(item => item?.uid === uid);
    if (index < 0 || !Number.isSafeInteger(qty) || qty <= 0 || this.inventory[index].qty < qty) return false;
    const entry = this.inventory[index];
    entry.qty -= qty;
    if (entry.qty === 0) this.inventory[index] = null;
    if (notify) this.notify();
    return true;
  }

  consume(itemId, qty = 1, notify = true) {
    if (!Number.isSafeInteger(qty) || qty < 1 || this.quantity(itemId) < qty) return false;
    for (const entry of [...this.inventory]) {
      if (entry?.itemId !== itemId) continue;
      const amount = Math.min(qty, entry.qty);
      this.remove(entry.uid, amount, false);
      qty -= amount;
      if (qty === 0) break;
    }
    if (notify) this.notify();
    return true;
  }

  equip(uid) {
    if (!this.player.alive) return false;
    if (typeof uid !== 'string') return false;
    const index = this.inventory.findIndex(item => item?.uid === uid);
    if (index < 0) return false;
    const entry = this.inventory[index];
    const item = ITEMS[entry.itemId];
    if (!item.slot) return false;
    if (item.allowedClasses.length && !item.allowedClasses.includes(this.player.classId)) {
      return this.world.fail('你的職業無法穿戴這件裝備。');
    }
    const equipment = this.player.equipment;
    if (item.slot === 'shield' && this.player.weapon?.twoHanded) {
      return this.world.fail('雙手武器不可持盾。');
    }
    const shield = item.twoHanded ? equipment.shield : null;
    const previous = equipment[item.slot];
    if (shield && this.usedSlots >= MAX_INVENTORY_SLOTS) {
      return this.world.fail('請先清理儲物袋空間。');
    }
    this.inventory[index] = previous;
    if (shield) {
      equipment.shield = null;
      this.putInFreeSlot(shield);
    }
    equipment[item.slot] = entry;
    this.notify({ refresh: true });
    return true;
  }

  unequip(slot) {
    if (!this.player.alive || !EQUIPMENT_SLOTS.includes(slot)) return false;
    const entry = this.player.equipment[slot];
    if (!entry) return false;
    if (this.usedSlots >= MAX_INVENTORY_SLOTS) return this.world.fail('請先清理儲物袋空間。');
    this.player.equipment[slot] = null;
    this.putInFreeSlot(entry);
    this.notify({ refresh: true });
    return true;
  }

  destroyGear(reference, notify = true) {
    const entry = this.getEquipmentEntry(reference);
    if (!entry || !ITEMS[entry.itemId].slot) return false;
    const slot = ITEMS[entry.itemId].slot;
    if (entry === this.player.equipment[slot]) this.player.equipment[slot] = null;
    else this.remove(entry.uid, 1, false);
    if (notify) this.notify({ refresh: true });
    return true;
  }

  buy(npcId, itemId, qty = 1) {
    if (!this.player.alive || this.world.activeNpc?.id !== npcId || !shopQuantities.includes(qty) ||
        !getShopItems(npcId, this.player.level).includes(itemId)) return false;
    const total = ITEMS[itemId].price * qty;
    if (this.player.adena < total) return this.world.fail('靈石不足。');
    if (!this.canAdd(itemId, qty)) return this.world.fail('請先清理儲物袋空間。');
    this.player.adena -= total;
    this.add(itemId, qty, { notify: false });
    this.notify();
    this.world.log('info', '已購買 ' + ITEMS[itemId].name + ' ×' + qty + '。');
    this.world.save();
    return true;
  }

  sellPrice(uid) {
    const entry = this.find(uid);
    if (!entry) return 0;
    const { sellPrice } = ITEMS[entry.itemId];
    return sellPrice + (entry.enchant ?? 0) * Math.floor(sellPrice * 0.1);
  }

  sell(npcId, uid, qty = 1, { confirmed = false } = {}) {
    if (!this.player.alive || this.world.activeNpc?.id !== npcId || this.world.activeNpc.type !== 'shop') return false;
    const entry = this.find(uid);
    if (!entry || !Number.isSafeInteger(qty) || qty <= 0 || qty > entry.qty) return false;
    const item = ITEMS[entry.itemId];
    const unitPrice = this.sellPrice(uid);
    if (unitPrice <= 0) return this.world.fail('這件物品無法出售。');
    if (entry.enchant >= 5 && !confirmed) return { requiresConfirmation: true, uid, qty, amount: unitPrice * qty };
    if (!Number.isSafeInteger(this.player.adena + unitPrice * qty)) return false;
    this.remove(uid, qty, false);
    this.add('item_adena', unitPrice * qty, { earned: false });
    this.world.log('info', '已出售 ' + item.name + ' ×' + qty + '。');
    this.world.save();
    return true;
  }

  swap(first, second) {
    if (!Number.isInteger(first) || !Number.isInteger(second) || first < 0 || first >= this.inventory.length ||
        second < 0 || second >= MAX_INVENTORY_SLOTS || first === second) return false;
    if (!this.inventory[first]) return false;
    while (this.inventory.length <= second) this.inventory.push(null);
    [this.inventory[first], this.inventory[second]] = [this.inventory[second], this.inventory[first]];
    this.notify();
    return true;
  }

  sort() {
    this.player.inventory = this.inventory.filter(Boolean).sort((a, b) => {
      const first = ITEMS[a.itemId];
      const second = ITEMS[b.itemId];
      return sortOrder.indexOf(first.category) - sortOrder.indexOf(second.category) ||
        first.name.localeCompare(second.name, 'zh-Hant') || (b.enchant ?? 0) - (a.enchant ?? 0);
    });
    this.notify();
  }

  setHotbar(index, id = '') {
    if (!Number.isInteger(index) || index < 0 || index >= 8 || typeof id !== 'string') return false;
    if (id && !Object.hasOwn(ITEMS, id) && !Object.hasOwn(SKILLS, id)) return false;
    if (id && (ITEMS[id]?.slot || ['currency', 'arrow', 'quest'].includes(ITEMS[id]?.category) ||
        (SKILLS[id] && !skillForClass(id, this.player.classId)))) return false;
    this.player.hotbar[index] = id;
    this.world.emit('hotbar:update', { hotbar: [...this.player.hotbar] });
    return true;
  }

  bindFirstEmpty(id) { return this.setHotbar(this.player.hotbar.indexOf(''), id); }

  swapHotbar(first, second) {
    if (![first, second].every(index => Number.isInteger(index) && index >= 0 && index < 8)) return false;
    const hotbar = this.player.hotbar;
    [hotbar[first], hotbar[second]] = [hotbar[second], hotbar[first]];
    this.world.emit('hotbar:update', { hotbar: [...hotbar] });
    return true;
  }
}

export default InventorySystem;
