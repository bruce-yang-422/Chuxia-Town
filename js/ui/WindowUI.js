// 視窗管理器，以及儲物袋 / 裝備 / 屬性 / 技能視窗。

import { h, button, fmt, icon, setText, Slot } from './dom.js';
import { WEAPON_TYPES } from '../data/items.js';
import { CLASS_LABELS, SLOT_LABELS, STAT_LABELS, isBindable, isEquipment } from './GameData.js';
import { itemTooltip, skillTooltip } from './TooltipUI.js';
import { EDGE, FloatingWindow } from './FloatingWindow.js';
import { NpcWindow, ShopWindow, MonolithWindow, QuestNpcWindow } from './NpcWindows.js';

const BASE_Z = 30;
const NPC_WINDOWS = ['npc', 'shop', 'monolith', 'quest-npc'];

const rightDock = (offset) => (w, ht) => ({
  left: window.innerWidth - EDGE - offset - w,
  top: Math.max(EDGE, window.innerHeight - 274 - ht),
});

// ---- 儲物袋 ----

class InventoryWindow extends FloatingWindow {
  #slots = [];
  #selected = null;

  constructor(ui) {
    super(ui, { id: 'inventory', title: '儲物袋', width: 328, position: rightDock(0) });
    this.countEl = h('span', { class: 'num' });
    this.adenaEl = h('span', { class: 'num text-gold' });
    this.hintEl = h('div', { class: 'window-hint' });
    const grid = h('div', { class: 'inventory-grid' });
    for (let i = 0; i < 30; i += 1) {
      const slot = this.#createSlot(i);
      this.#slots.push(slot);
      grid.append(slot.el);
    }
    this.body.append(
      h('div', { class: 'window-toolbar' }, this.countEl, button('整理', () => ui.world.sortInventory())),
      grid,
      h('div', { class: 'window-toolbar' }, h('span', { text: '靈石' }), this.adenaEl),
      this.hintEl,
    );
  }

  #createSlot(index) {
    const { ui } = this;
    const slot = new Slot(ui.assets, { dataset: { drop: `inv:${index}` } });
    const entry = () => ui.state.inventory[index] ?? null;
    slot.el.addEventListener('mousedown', (e) => {
      const item = entry();
      if (item && !ui.enchant.active) ui.drag.arm(e, { kind: 'item', uid: item.uid, id: item.itemId }, slot.iconEl);
    });
    slot.el.addEventListener('click', () => {
      const item = entry();
      if (ui.enchant.active) {
        if (item) ui.enchant.tryTarget({ uid: item.uid }, item);
        return;
      }
      this.#selected = item?.uid ?? null;
      this.#markSelected();
    });
    slot.el.addEventListener('dblclick', () => {
      const item = entry();
      if (!item || ui.enchant.active) return;
      // 只防裝備：剛祭煉完的裝備不該順便穿上，但符籙要能立刻再次使用
      if (ui.enchant.justActed && isEquipment(ui.data.item(item.itemId))) return;
      ui.actions.activate(item);
    });
    slot.el.addEventListener('contextmenu', (e) => {
      const item = entry();
      if (!item) return;
      if (ui.windows.isOpen('shop')) ui.actions.sell(item, e.shiftKey ? item.qty : 1);
      else if (isBindable(ui.data.item(item.itemId))) ui.actions.assignToHotbar(item.itemId);
    });
    ui.tooltip.bind(slot.el, () => entry() && itemTooltip(ui, entry()));
    return slot;
  }

  #markSelected() {
    this.#slots.forEach((slot, i) => {
      const uid = this.ui.state.inventory[i]?.uid;
      slot.el.classList.toggle('selected', Boolean(uid) && uid === this.#selected);
    });
  }

  render() {
    const { state, data } = this.ui;
    setText(this.countEl, `${state.usedSlots} / ${state.maxSlots}`);
    setText(this.adenaEl, fmt(state.adena));
    setText(this.hintEl, this.ui.windows.isOpen('shop')
      ? '右鍵快速出售・Shift+右鍵整疊賣出'
      : '雙擊使用/穿戴・拖曳設熱鍵');
    this.#slots.forEach((slot, i) => {
      const item = state.inventory[i];
      const def = item && data.item(item.itemId);
      slot.set(def && {
        id: item.itemId,
        name: def.name,
        qty: isEquipment(def) ? null : item.qty,
        enchant: item.enchant,
        rare: Boolean(def.rare),
      });
    });
    this.#markSelected();
    this.highlight();
  }

  highlight() {
    const { enchant, state } = this.ui;
    this.#slots.forEach((slot, i) => {
      const item = state.inventory[i];
      const eligible = enchant.active && item && enchant.isEligible(item.itemId, item.enchant);
      slot.el.classList.toggle('enchant-eligible', Boolean(eligible));
      slot.el.classList.toggle('enchant-dim', enchant.active && !eligible);
    });
  }
}

// ---- 裝備 ----

const PAPERDOLL = [null, 'helm', null, 'cloak', 'armor', 'gloves', 'weapon', 'boots', 'shield'];

class EquipmentWindow extends FloatingWindow {
  #slots = new Map();

  constructor(ui) {
    super(ui, { id: 'equipment', title: '裝備', width: 328, position: rightDock(338) });
    const doll = h('div', { class: 'paperdoll' });
    for (const name of PAPERDOLL) {
      if (!name) {
        doll.append(h('span'));
        continue;
      }
      const slot = this.#createSlot(name);
      this.#slots.set(name, slot);
      doll.append(slot.el);
    }
    this.lockHint = h('div', { class: 'window-hint', text: '雙手武器不可持盾', hidden: true });
    this.acEl = h('strong', { class: 'num equip-ac' });
    this.summaryEl = h('div', { class: 'equip-lines num' });
    this.body.append(doll, this.lockHint, h('div', { class: 'equip-summary' }, this.acEl, this.summaryEl));
  }

  #createSlot(name) {
    const { ui } = this;
    const slot = new Slot(ui.assets, { class: 'equip-slot', placeholder: SLOT_LABELS[name] });
    const worn = () => ui.state.equipment[name] ?? null;
    const unequip = () => {
      if (worn() && !ui.enchant.active && !ui.enchant.justActed) ui.world.unequip(name);
    };
    slot.el.addEventListener('click', () => {
      if (ui.enchant.active) ui.enchant.tryTarget({ slot: name }, worn());
    });
    slot.el.addEventListener('dblclick', unequip);
    slot.el.addEventListener('contextmenu', unequip);
    // 不帶 uid：已穿戴的裝備不需要與自己比較，也不能直接賣
    ui.tooltip.bind(slot.el, () => {
      const item = worn();
      return item && itemTooltip(ui, { itemId: item.itemId, enchant: item.enchant });
    });
    return slot;
  }

  render() {
    const { state, data, world } = this.ui;
    for (const [name, slot] of this.#slots) {
      const worn = state.equipment[name];
      const def = worn && data.item(worn.itemId);
      slot.set(def && { id: worn.itemId, name: def.name, enchant: worn.enchant, rare: Boolean(def.rare) });
    }
    const weapon = data.item(state.equipment.weapon?.itemId);
    const locked = Boolean(weapon?.twoHanded);
    this.#slots.get('shield').el.classList.toggle('locked', locked);
    this.lockHint.hidden = !locked;

    const { derived, dmgType, attackRange, attackInterval } = world.getPlayer();
    const damageKind = { ranged: '遠程', melee: '近戰', magic: '法術' }[dmgType];
    setText(this.acEl, `護體 ${derived.ac}`);
    const lines = [
      `${damageKind} ${derived.weaponMin} ~ ${derived.weaponMax}・${attackRange} 格・${attackInterval.toFixed(2)} 秒`,
      `命中 +${derived.hitPct}%　爆擊 ${derived.critPct}%`,
      `物理減傷 ${derived.dmgReduction}%　法術減傷 ${derived.magicResist}%`,
      `回血 ${derived.hpRegen}　回魔 ${derived.mpRegen} / 3 秒`,
    ];
    this.summaryEl.replaceChildren(...lines.map((text) => h('div', { text })));
    this.highlight();
  }

  highlight() {
    const { enchant, state } = this.ui;
    for (const [name, slot] of this.#slots) {
      const worn = state.equipment[name];
      const eligible = enchant.active && worn && enchant.isEligible(worn.itemId, worn.enchant);
      slot.el.classList.toggle('enchant-eligible', Boolean(eligible));
      slot.el.classList.toggle('enchant-dim', enchant.active && !eligible);
    }
  }
}

// ---- 角色屬性 ----

const LAWFUL_MAX = 32767;
const DERIVED_ROWS = [
  ['近戰傷害', (d) => `${d.meleeMin} ~ ${d.meleeMax}`],
  ['遠程傷害', (d) => `${d.rangedMin} ~ ${d.rangedMax}`],
  ['魔法倍率', (d) => `×${d.magicMult.toFixed(2)}`],
  ['命中補正', (d) => `${d.hitPct}%`],
  ['爆擊率', (d) => `${d.critPct}%`],
  ['防禦力 護體', (d) => d.ac],
  ['物理減傷', (d) => `${d.dmgReduction}%`],
  ['法術減傷', (d) => `${d.magicResist}%`],
  ['自然回血 / 3 秒', (d) => d.hpRegen],
  ['自然回魔 / 3 秒', (d) => d.mpRegen],
];

class CharacterWindow extends FloatingWindow {
  constructor(ui) {
    super(ui, { id: 'character', title: '角色屬性', width: 348, position: () => ({ left: 20, top: 20 }) });
    this.headEl = h('div', { class: 'char-head' });
    this.lawfulEl = h('span', { class: 'num' });
    this.lawfulFill = h('div', { class: 'bar-fill' });
    this.blessEl = h('div', { class: 'bless-tag', text: '天道庇佑：護體 -1' });
    this.jadeEl = h('div', { class: 'bless-tag', text: '初霞玉佩　氣血 +15／靈力 +10' });
    this.pointsEl = h('div', { class: 'free-points' });

    this.statRows = Object.entries(STAT_LABELS).map(([key, label]) => {
      const value = h('span', { class: 'num' });
      const bonus = h('span', { class: 'num better' });
      const plus = button('+', () => this.#allocate(key), { class: 'lineage-btn stat-plus', 'aria-label': `${label} +1` });
      return { key, value, bonus, plus, el: h('div', { class: 'stat-row' }, h('span', { text: label }), h('span', {}, value, bonus), plus) };
    });
    this.derivedRows = DERIVED_ROWS.map(([label, read]) => {
      const value = h('span', { class: 'num' });
      return { read, value, el: h('div', { class: 'stat-row' }, h('span', { text: label }), value) };
    });
    this.body.append(
      this.headEl,
      h('div', { class: 'stat-row' }, h('span', { text: '功德' }), this.lawfulEl),
      h('div', { class: 'bar bar-lawful' }, this.lawfulFill),
      this.blessEl, this.jadeEl, h('hr'),
      this.pointsEl, ...this.statRows.map((row) => row.el), h('hr'),
      ...this.derivedRows.map((row) => row.el),
    );
  }

  #allocate(stat) {
    const { ui } = this;
    ui.world.allocateStat(stat);
    ui.state.freeStatPoints = ui.world.getPlayer().freeStatPoints;
    ui.minimap.refreshStatDot();
    ui.windows.refresh('character', 'equipment');
  }

  render() {
    const player = this.ui.world.getPlayer();
    setText(this.headEl, `${player.name}　${CLASS_LABELS[player.classId]}　${player.realm} Lv.${player.level}`);
    setText(this.lawfulEl, `${fmt(player.lawful)} / ${fmt(LAWFUL_MAX)}`);
    this.lawfulFill.style.transform = `scaleX(${Math.min(1, player.lawful / LAWFUL_MAX)})`;
    this.jadeEl.hidden = !player.jadePendant;
    this.blessEl.hidden = player.lawful < 10000;
    const points = player.freeStatPoints;
    setText(this.pointsEl, `剩餘屬性點：${points}`);
    this.pointsEl.classList.toggle('text-gold', points > 0);
    for (const { key, value, bonus, plus } of this.statRows) {
      const extra = player.bonusStats[key] ?? 0;
      setText(value, player.stats[key] + extra);
      setText(bonus, extra ? ` (+${extra})` : '');
      plus.hidden = points <= 0;
    }
    for (const { read, value } of this.derivedRows) setText(value, read(player.derived));
  }
}

// ---- 技能 ----

class SkillsWindow extends FloatingWindow {
  #key = '';

  constructor(ui) {
    super(ui, { id: 'skills', title: '技能', width: 386, position: () => ({ left: 384, top: 20 }) });
    this.list = h('div', { class: 'skill-list' });
    this.body.append(this.list, h('div', { class: 'window-hint', text: '點擊施放・右鍵指派熱鍵・可拖曳至快捷列' }));
  }

  render() {
    const { ui } = this;
    const level = ui.state.vitals.level ?? 1;
    const weapon = ui.data.item(ui.state.equipment.weapon?.itemId)?.weaponType;
    const key = `${ui.state.classId}:${level}:${weapon}`;
    if (key === this.#key) return;
    this.#key = key;
    const skills = ui.data.skillsOf(ui.state.classId);
    this.list.replaceChildren(...(skills.length ? skills.map(skill => this.#row(skill, level, weapon)) :
      [h('p', { class: 'muted', text: '尚未習得術法，可在快捷列使用符籙。' })]));
  }

  #row(skill, level, weapon) {
    const { ui } = this;
    const weaponLocked = skill.weaponTypes && !skill.weaponTypes.includes(weapon);
    const locked = level < skill.unlockLevel || weaponLocked;
    const note = level < skill.unlockLevel ? `Lv.${skill.unlockLevel} 解鎖` : weaponLocked
      ? '需要手持' + skill.weaponTypes.map(kind => WEAPON_TYPES[kind].name).join('或')
      : `靈力 ${skill.mpCost}・${skill.cooldownSec}s`;
    const iconEl = icon(ui.assets, skill.id, skill.name);
    const row = h('div', { class: `skill-row ${locked ? 'locked' : ''}` }, iconEl,
      h('div', { class: 'skill-info' },
        h('div', { class: 'skill-name' }, h('span', { text: skill.name }),
          h('span', { class: 'num muted', text: note })),
        h('div', { class: 'muted skill-desc', text: skill.desc })));
    if (!locked) {
      row.addEventListener('mousedown', (e) => ui.drag.arm(e, { kind: 'skill', id: skill.id }, iconEl));
      row.addEventListener('click', () => ui.world.castSkill(skill.id));
      row.addEventListener('contextmenu', () => ui.actions.assignToHotbar(skill.id));
    }
    ui.tooltip.bind(row, () => skillTooltip(ui, skill));
    return row;
  }
}

// ---- 視窗管理器 ----

export class WindowManager {
  #ui;
  #windows = new Map();
  #order = []; // 由下到上

  constructor(ui) {
    this.#ui = ui;
    ui.windows = this;
    const classes = [InventoryWindow, EquipmentWindow, CharacterWindow, SkillsWindow, NpcWindow, ShopWindow, MonolithWindow, QuestNpcWindow];
    const layer = document.getElementById('window-layer');
    for (const WindowClass of classes) {
      const win = new WindowClass(ui);
      this.#windows.set(win.id, win);
      layer.append(win.el);
    }

    const { bus } = ui;
    bus.on('game:started', () => this.closeAll());
    bus.on('player:died', () => this.closeAll());
    bus.on('npc:open', (payload) => this.#openNpc(payload));
    bus.on('inventory:update', () => this.refresh('inventory', 'equipment', 'character', 'shop', 'skills'));
    bus.on('player:vitals', () => {
      // 玩家走開後邏輯層會結束對話，交易不再有效，視窗也要跟著關
      if (!ui.world.activeNpc) NPC_WINDOWS.forEach((id) => this.#hide(id));
      this.refresh('character', 'skills', 'npc');
    });
    bus.on('player:buffs', () => this.refresh('equipment', 'npc'));
    bus.on('save:updated', () => this.refresh('monolith'));
  }

  isOpen(id) {
    return this.#windows.get(id).isOpen;
  }

  refresh(...ids) {
    for (const id of ids) {
      const win = this.#windows.get(id);
      if (win.isOpen) win.render();
    }
    this.#ui.tooltip.refresh();
  }

  refreshEnchantHighlight() {
    this.#windows.get('inventory').highlight();
    this.#windows.get('equipment').highlight();
  }

  open(id) {
    const win = this.#windows.get(id);
    if (!win.isOpen) {
      win.isOpen = true;
      win.el.hidden = false;
      win.render();
      win.place();
      if (id === 'shop') this.refresh('inventory');
    }
    this.focus(id);
  }

  close(id) {
    if (!this.isOpen(id)) return;
    this.#hide(id);
    if (NPC_WINDOWS.includes(id)) this.#ui.world.closeNpc();
  }

  #hide(id) {
    const win = this.#windows.get(id);
    if (!win.isOpen) return;
    win.isOpen = false;
    win.el.hidden = true;
    this.#order = this.#order.filter((v) => v !== id);
    if (id === 'shop') this.refresh('inventory');
    this.#ui.tooltip.refresh();
  }

  toggle(id) {
    if (this.isOpen(id)) this.close(id);
    else this.open(id);
  }

  closeTop() {
    const id = this.#order.at(-1);
    if (!id) return false;
    this.close(id);
    return true;
  }

  closeAll() {
    for (const id of [...this.#order]) this.close(id);
  }

  /** 依順序重新編號，z-index 永遠落在 30～49 之內。 */
  focus(id) {
    if (!this.isOpen(id)) return;
    this.#order = [...this.#order.filter((v) => v !== id), id];
    this.#order.forEach((v, i) => { this.#windows.get(v).el.style.zIndex = BASE_Z + i; });
  }

  /** 視窗縮放後拉回畫面內。 */
  clampAll() {
    for (const id of this.#order) this.#windows.get(id).place();
  }

  #openNpc(payload) {
    const id = { healer: 'npc', shop: 'shop', monolith: 'monolith', quest: 'quest-npc', teleport: 'quest-npc' }[payload.type];
    if (!id) return;
    // 用 #hide 而非 close：後者會把剛開啟的對話一併結束
    NPC_WINDOWS.forEach((other) => this.#hide(other));
    this.#windows.get(id).setNpc(payload);
    if (id === 'shop') this.open('inventory');
    this.open(id);
  }
}
