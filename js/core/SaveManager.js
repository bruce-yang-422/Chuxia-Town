import { CLASSES, EXP_TO_NEXT, MAX_LEVEL, STAT_KEYS } from '../data/classes.js';
import { ITEMS, EQUIPMENT_SLOTS, MAX_INVENTORY_SLOTS, MAX_STACK } from '../data/items.js';
import { BUFFS, SKILLS } from '../data/skills.js';
import { MAP, VILLAGE_SPAWN } from '../data/mapData.js';
import { MONSTERS } from '../data/monsters.js';

export const SAVE_KEY = 'hv_save_v1';
export const CORRUPT_BACKUP_KEY = 'hv_save_corrupt_backup';
export const SAVE_VERSION = 1;
export const AUTOSAVE_INTERVAL = 30;

const polymorphs = ['poly_death_knight', 'poly_dark_elf', 'poly_archmage'];

function record(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function number(value, min = 0, max = Number.MAX_SAFE_INTEGER) {
  return Number.isFinite(value) && value >= min && value <= max;
}

function integer(value, min = 0, max = Number.MAX_SAFE_INTEGER) {
  return Number.isSafeInteger(value) && value >= min && value <= max;
}

function invalid() {
  throw new TypeError('無法讀取這份隱藏之谷存檔。');
}

function restorePosition(position) {
  const { x, y } = position ?? {};
  const tile = MAP.getTile(x, y);
  if (!tile) return VILLAGE_SPAWN;
  if (!tile.blocked) return { x, y };
  let closest = VILLAGE_SPAWN;
  let best = 6 ** 2;
  for (let dy = -5; dy <= 5; dy++) {
    for (let dx = -5; dx <= 5; dx++) {
      const distanceSquared = dx * dx + dy * dy;
      const candidate = MAP.getTile(x + dx, y + dy);
      if (distanceSquared < best && candidate && !candidate.blocked && candidate.zone === tile.zone) {
        closest = candidate;
        best = distanceSquared;
      }
    }
  }
  return closest;
}

export function parseSave(raw) {
  const save = typeof raw === 'string' ? JSON.parse(raw) : raw;
  if (!record(save) || save.saveVersion !== SAVE_VERSION || !record(save.player)) invalid();
  const player = save.player;
  if (typeof player.name !== 'string' || !Object.hasOwn(CLASSES, player.classId) ||
      !integer(player.level, 1, MAX_LEVEL) || !integer(player.exp, 0, Math.max(0, EXP_TO_NEXT[player.level] - 1)) ||
      !number(player.hp) || !number(player.mp) || !integer(player.adena) || !integer(player.lawful, 0, 32767) ||
      !integer(player.freeStatPoints, 0, 5) || !record(player.stats) || !record(player.equipment) ||
      !STAT_KEYS.every(key => integer(player.stats[key], 1, 100)) ||
      !Array.isArray(player.inventory) || player.inventory.length > MAX_INVENTORY_SLOTS ||
      !Array.isArray(player.hotbar) || player.hotbar.length !== 8) invalid();

  const seen = new Set();
  let nextUid = 1;
  function entry(value, slot) {
    if (!record(value) || !Object.hasOwn(ITEMS, value.itemId)) invalid();
    const item = ITEMS[value.itemId];
    const qty = value.qty ?? 1;
    const enchant = value.enchant ?? 0;
    if (item.category === 'currency' || !integer(qty, 1, item.stackable ? MAX_STACK : 1) ||
        !integer(enchant, 0, item.slot ? 9 : 0) ||
        (slot && (slot !== item.slot || (item.allowedClasses.length && !item.allowedClasses.includes(player.classId))))) invalid();
    let { uid } = value;
    if (uid === undefined && slot) {
      uid = 'equipped_' + slot;
    }
    if (typeof uid !== 'string' || !uid || uid.length > 80 || seen.has(uid)) invalid();
    seen.add(uid);
    const uidIndex = /^inv_(\d+)$/u.exec(uid);
    if (uidIndex && integer(Number(uidIndex[1]), 1, 1e9)) nextUid = Math.max(nextUid, Number(uidIndex[1]) + 1);
    return item.stackable ? { itemId: item.id, qty, uid } : { itemId: item.id, qty, uid, enchant };
  }

  const inventory = player.inventory.map(item => item === null ? null : entry(item));
  const equipment = Object.fromEntries(EQUIPMENT_SLOTS.map(slot => [
    slot, player.equipment[slot] == null ? null : entry(player.equipment[slot], slot),
  ]));
  if (ITEMS[equipment.weapon?.itemId]?.twoHanded && equipment.shield) invalid();
  const hotbar = player.hotbar.map(id => {
    if (id == null || id === '') return '';
    if (typeof id !== 'string' || (!Object.hasOwn(SKILLS, id) && !Object.hasOwn(ITEMS, id))) invalid();
    return id;
  });
  const position = restorePosition(player.position);
  if (player.buffs !== undefined && (!Array.isArray(player.buffs) || player.buffs.length > Object.keys(BUFFS).length)) invalid();
  const buffs = (player.buffs ?? []).map(buff => {
    if (!record(buff) || !Object.hasOwn(BUFFS, buff.id) || !number(buff.time, Number.EPSILON, 300)) invalid();
    return { id: buff.id, time: buff.time, tick: number(buff.tick, 0, 2) ? buff.tick : 2,
      source: typeof buff.source === 'string' ? buff.source.slice(0, 80) : null };
  });
  const statsLog = {};
  for (const key of ['playTimeSec', 'monstersKilled', 'bossKilled', 'maxEnchantReached', 'itemsBroken', 'adenaEarned', 'deaths']) {
    const value = save.statsLog?.[key];
    if (number(value)) statsLog[key] = value;
  }
  statsLog.killsById = Object.fromEntries(Object.keys(MONSTERS)
    .filter(id => integer(save.statsLog?.killsById?.[id], 1))
    .map(id => [id, save.statsLog.killsById[id]]));
  if (number(save.statsLog?.victoryAt)) statsLog.victoryAt = save.statsLog.victoryAt;
  else if (inventory.some(item => item?.itemId === 'item_guardian_emblem')) statsLog.victoryAt = statsLog.playTimeSec ?? 0;
  return {
    saveVersion: SAVE_VERSION, savedAt: number(save.savedAt) ? save.savedAt : 0, statsLog,
    player: {
      name: player.name, classId: player.classId, level: player.level, exp: player.exp,
      hp: player.hp, mp: player.mp, adena: player.adena, lawful: player.lawful,
      freeStatPoints: player.freeStatPoints, stats: Object.fromEntries(STAT_KEYS.map(key => [key, player.stats[key]])),
      position: { x: position.x, y: position.y }, equipment, inventory, hotbar, buffs,
      nextUid: integer(player.nextUid, 1, 1e9) ? Math.max(nextUid, player.nextUid) : nextUid,
      growthHp: integer(player.growthHp, 0, 2000) ? player.growthHp : undefined,
      growthMp: integer(player.growthMp, 0, 2000) ? player.growthMp : undefined,
      polymorphSprite: polymorphs.includes(player.polymorphSprite) ? player.polymorphSprite : undefined,
    },
  };
}

export class SaveManager {
  elapsed = 0;
  savedAt = 0;
  lastError = null;

  constructor(bus, storage) {
    this.bus = bus;
    this.storage = storage;
  }

  getStorage() { return this.storage === undefined ? globalThis.localStorage : this.storage; }

  snapshot(player) {
    return { saveVersion: SAVE_VERSION, savedAt: Date.now(), player: player.serialize(), statsLog: { ...player.statsLog } };
  }

  save(player) {
    if (!player) return false;
    try {
      return this.write(this.snapshot(player));
    } catch {
      return this.writeFailure();
    }
  }

  write(save) {
    const storage = this.getStorage();
    if (!storage) return this.writeFailure();
    storage.setItem(SAVE_KEY, JSON.stringify(save));
    this.elapsed = 0;
    this.savedAt = save.savedAt;
    this.lastError = null;
    this.bus?.emit('save:updated', { savedAt: this.savedAt, ok: true });
    return true;
  }

  writeFailure() {
    this.lastError = 'storage';
    this.bus?.emit('save:updated', { savedAt: this.savedAt, ok: false });
    return false;
  }

  load() {
    this.lastError = null;
    let raw;
    try {
      raw = this.getStorage()?.getItem(SAVE_KEY);
    } catch {
      this.lastError = 'storage';
      return null;
    }
    if (raw == null) return null;
    try {
      const save = parseSave(raw);
      this.savedAt = save.savedAt;
      return save;
    } catch {
      this.lastError = 'corrupt';
      try {
        const storage = this.getStorage();
        storage.setItem(CORRUPT_BACKUP_KEY, raw);
        storage.removeItem(SAVE_KEY);
      } catch {
        // Keep the original slot if the backup cannot be written.
      }
      this.bus?.emit('log:push', { type: 'danger', text: '無法讀取原有存檔，請建立新角色。' });
      return null;
    }
  }

  update(dt, player) {
    this.elapsed += dt;
    if (this.elapsed < AUTOSAVE_INTERVAL || !player) return;
    this.elapsed = 0;
    this.save(player);
  }

  exportJSON(player) {
    const save = player ? this.snapshot(player) : this.load();
    return save ? JSON.stringify(save, null, 2) : null;
  }

  importJSON(raw) {
    const save = parseSave(raw);
    save.savedAt = Date.now();
    try {
      return this.write(save) ? save : null;
    } catch {
      this.writeFailure();
      return null;
    }
  }

  reset() {
    try {
      const storage = this.getStorage();
      if (!storage) return false;
      storage.removeItem(SAVE_KEY);
      this.elapsed = 0;
      this.savedAt = 0;
      this.lastError = null;
      this.bus?.emit('save:updated', { savedAt: 0, ok: true });
      return true;
    } catch {
      return this.writeFailure();
    }
  }
}

export default SaveManager;
