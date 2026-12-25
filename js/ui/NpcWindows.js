// 丹堂醫修、商店與問道碑視窗。

import { h, button, fmt, fmtDuration, fmtTime, icon, setText } from './dom.js';
import { isEquipment, summaryOf, titled, ZONE_LABELS } from './GameData.js';
import { itemTooltip } from './TooltipUI.js';
import { FloatingWindow } from './FloatingWindow.js';
import { LORE, LORE_CATEGORIES } from '../data/lore.js';

const centerLeft = (w, ht) => ({
  left: Math.max(12, (window.innerWidth - w) / 2 - 180),
  top: (window.innerHeight - ht) / 2 - 60,
});

const npcTitle = (def) => [def?.title, def?.name].filter(Boolean).join(' ') || '對話';

/** 頁籤列；回傳 { el, select }。 */
function tabs(labels, onSelect) {
  const buttons = labels.map((label, i) => button(label, () => select(i), { class: 'tab' }));
  const select = (index) => {
    buttons.forEach((b, i) => b.classList.toggle('active', i === index));
    onSelect(index);
  };
  return { el: h('div', { class: 'tabs' }, ...buttons), select };
}

// ---- 丹堂醫修 ----

function guideFor(level) {
  if (level < 15) return '從南門出去，先用演武草人與泥靈練練身手吧。';
  if (level < 35) return '東側的妖霧林很適合現在的你，記得帶足回春丹。';
  return '向賈掌櫃備妥丹藥及法相真身符，前往西北方的幽冥礦墟挑戰幽冥骨將。';
}

export class NpcWindow extends FloatingWindow {
  constructor(ui) {
    super(ui, { id: 'npc', title: '對話', width: 520, position: centerLeft });
    this.lineEl = h('p', { class: 'npc-line' });
    this.stateEl = h('p', { class: 'num' });
    this.poisonEl = h('p', {});
    this.guideEl = h('p', { class: 'npc-guide' });
    this.body.append(this.lineEl, this.stateEl, this.poisonEl,
      button('免費完全治癒（氣血 / 靈力 全滿並解毒）', () => ui.world.healAtNpc(), { class: 'lineage-btn primary wide' }),
      h('hr'), h('div', { class: 'muted', text: '冒險指引' }), this.guideEl);
  }

  setNpc({ npcId }) {
    const def = this.ui.data.npcs.get(npcId);
    setText(this.titleEl, npcTitle(def));
    setText(this.lineEl, def?.dialogue ?? '');
  }

  render() {
    const { vitals: v, buffs } = this.ui.state;
    setText(this.stateEl, `氣血 ${fmt(v.hp)} / ${fmt(v.maxHp)}　靈力 ${fmt(v.mp)} / ${fmt(v.maxMp)}`);
    const poisoned = buffs.some((b) => b.id === 'debuff_poison');
    setText(this.poisonEl, poisoned ? '你中毒了！' : '目前沒有中毒。');
    this.poisonEl.className = poisoned ? 'text-danger' : 'muted';
    setText(this.guideEl, guideFor(v.level));
  }
}

export class QuestNpcWindow extends FloatingWindow {
  constructor(ui) {
    super(ui, { id: 'quest-npc', title: '對話', width: 540, position: centerLeft });
  }

  setNpc(payload) { this.payload = payload; }

  render() {
    const { npcId, quest } = this.payload;
    const { ui } = this;
    const def = ui.data.npcs.get(npcId);
    setText(this.titleEl, npcTitle(def));
    const controls = [];
    if (quest?.state === 'available') controls.push(button('接取任務', () => ui.world.acceptQuest(quest.id),
      { class: 'lineage-btn primary' }));
    if (quest?.state === 'ready') controls.push(button('回報並領獎', () => ui.world.completeQuest(quest.id),
      { class: 'lineage-btn primary' }));
    if (def.type === 'teleport' && quest?.state !== 'ready') {
      const ready = ui.state.vitals.level >= 15;
      controls.push(button(ready ? '傳送至幽冥洞口' : 'Lv.15 開啟傳送',
        () => ui.world.useTeleporter(), { class: 'lineage-btn primary', disabled: !ready }));
    }
    this.body.replaceChildren(
      quest ? h('strong', { class: 'text-gold', text: quest.name }) : h('p', { class: 'muted', text: def.title }),
      h('p', { class: 'npc-line', text: quest?.text ?? def.dialogue }), ...controls,
    );
    if (npcId === 'npc_archivist') this.body.append(h('hr'), this.#buildLore());
  }

  #buildLore() {
    const panel = h('div', { class: 'lore-panel', 'aria-label': '藏經閣問答' });
    const result = h('div', { class: 'lore-results' });
    const answer = h('p', { class: 'lore-answer', 'aria-live': 'polite' });
    const category = h('select', { 'aria-label': '問題分類' },
      ...LORE_CATEGORIES.map(label => h('option', { value: label, text: label })));
    const search = h('input', { type: 'search', placeholder: '搜尋問題、妖獸或道具', 'aria-label': '搜尋藏經閣' });
    const display = (question, text) => answer.replaceChildren(h('strong', { text: question }), h('span', { text }));
    const row = page => button(page.question, () => display(page.question, page.answer), { class: 'lineage-btn lore-question' });
    const lookup = () => {
      const term = search.value.trim().toLocaleLowerCase();
      const matches = text => text.toLocaleLowerCase().includes(term);
      const pages = term ? LORE.filter(page => matches([page.question, page.keywords, page.answer].join(' '))) :
        LORE.filter(page => page.category === category.value);
      const found = [...pages];
      if (term) {
        const data = this.ui.data;
        for (const mob of data.monsters.values()) {
          if (!matches(mob.name)) continue;
          const drops = mob.drops.map(drop => data.item(drop.itemId)?.name).filter(Boolean);
          found.push({ question: mob.name, answer: `Lv.${mob.level}・${ZONE_LABELS[mob.zone] ?? mob.zone}。掉落：${[...new Set(drops)].join('、') || '靈石'}。` });
        }
        for (const item of data.items.values()) {
          if (!matches(item.name)) continue;
          found.push({ question: item.name, answer: summaryOf(item) });
        }
      }
      result.replaceChildren(...found.map(row));
      answer.replaceChildren();
      if (!found.length) result.append(h('p', { class: 'muted', text: '找不到相關內容。可以改用分類查詢。' }),
        button('瀏覽分類', () => { search.value = ''; lookup(); category.focus(); }));
    };
    search.addEventListener('input', lookup);
    category.addEventListener('change', () => { search.value = ''; lookup(); });
    panel.append(button('我現在該做什麼？', () => display('墨懷簡的建議', this.ui.world.getAdvice())),
      h('div', { class: 'lore-search' }, search, category), result, answer);
    lookup();
    return panel;
  }
}

// ---- 商店 ----

export class ShopWindow extends FloatingWindow {
  #shopItems = [];
  #tab = 0;
  #buyRows = [];

  constructor(ui) {
    super(ui, { id: 'shop', title: '商店', width: 540, position: centerLeft });
    this.lineEl = h('p', { class: 'npc-line' });
    this.list = h('div', { class: 'shop-list' });
    this.tabs = tabs(['購買商品', '出售儲物袋物品'], (index) => {
      this.#tab = index;
      this.list.scrollTop = 0;
      this.#rebuild();
    });
    this.adenaEl = h('span', { class: 'num text-gold' });
    this.body.append(this.lineEl, this.tabs.el, this.list,
      h('div', { class: 'window-toolbar' }, h('span', { text: '持有靈石' }), this.adenaEl));
  }

  setNpc({ npcId, shopItems }) {
    const def = this.ui.data.npcs.get(npcId);
    setText(this.titleEl, npcTitle(def));
    setText(this.lineEl, def?.dialogue ?? '');
    // 事件只帶目前可買的品項；完整清單才能顯示「Lv.10 解鎖販售」
    this.#shopItems = def?.shopItems ?? shopItems;
    this.tabs.select(0);
  }

  render() {
    setText(this.adenaEl, fmt(this.ui.state.adena));
    if (this.#tab === 1) this.#rebuild();
    else this.#refreshBuyable();
  }

  #rebuild() {
    if (this.#tab === 0) {
      this.#buyRows = this.#shopItems.map((id) => this.ui.data.item(id)).filter(Boolean).map((def) => this.#buyRow(def));
      this.list.replaceChildren(...this.#buyRows.map((row) => row.el));
      this.#refreshBuyable();
      return;
    }
    const rows = this.ui.state.inventory.filter(Boolean).map((entry) => this.#sellRow(entry));
    this.list.replaceChildren(...(rows.length ? rows : [h('p', { class: 'muted empty', text: '儲物袋裡沒有物品。' })]));
  }

  #row(def, title, note, noteClass, tooltipEntry, actions) {
    const iconEl = icon(this.ui.assets, def.id, def.name);
    const info = h('div', { class: 'shop-info' }, h('div', { text: title }), h('div', { class: noteClass, text: note }));
    const main = h('div', { class: 'shop-main' }, iconEl, info);
    this.ui.tooltip.bind(main, () => itemTooltip(this.ui, tooltipEntry));
    return h('div', { class: 'shop-row' }, main, ...actions);
  }

  #buyRow(def) {
    const { ui } = this;
    const note = summaryOf(def);
    const buttons = (isEquipment(def) ? [1] : [1, 10, 50]).map((qty) => ({
      qty,
      el: button(isEquipment(def) ? '購買' : `×${qty}`, () => ui.world.buy(def.id, qty)),
    }));
    const lock = h('span', { class: 'muted', text: `🔒 Lv.${def.minLevel} 解鎖販售` });
    const el = this.#row(def, def.name, note, 'muted', { itemId: def.id },
      [h('span', { class: 'num shop-price', text: fmt(def.price) }), lock, ...buttons.map((b) => b.el)]);
    return { el, def, buttons, lock };
  }

  #refreshBuyable() {
    const { adena, vitals } = this.ui.state;
    for (const { def, buttons, lock } of this.#buyRows) {
      const locked = (vitals.level ?? 1) < (def.minLevel ?? 1);
      lock.hidden = !locked;
      for (const { qty, el } of buttons) {
        el.hidden = locked;
        el.disabled = adena < def.price * qty;
      }
    }
  }

  #sellRow(entry) {
    const { ui } = this;
    const def = ui.data.item(entry.itemId);
    const price = ui.world.getSellPrice(entry.uid);
    const stack = !isEquipment(def) && entry.qty > 1;
    const actions = price > 0
      ? [
        h('span', { class: 'num shop-price', text: fmt(price) }),
        button(stack ? '×1' : '賣出', () => ui.actions.sell(entry, 1)),
        stack && button('全部', () => ui.actions.sell(entry, entry.qty)),
      ].filter(Boolean)
      : [h('span', { class: 'muted', text: '無法出售' })];
    return this.#row(def, `${titled(def.name, entry.enchant)}${stack ? ` ×${entry.qty}` : ''}`, summaryOf(def), 'muted', entry, actions);
  }
}

// ---- 問道碑 ----

export class MonolithWindow extends FloatingWindow {
  #tab = 0;

  constructor(ui) {
    super(ui, { id: 'monolith', title: '問道碑', width: 580, position: centerLeft });
    this.lineEl = h('p', { class: 'npc-line' });
    this.content = h('div', { class: 'monolith-content' });
    this.tabs = tabs(['存檔管理', '冒險戰績', '初霞鎮圖鑑'], (index) => {
      this.#tab = index;
      this.content.replaceChildren(...[this.#saveTab, this.#statsTab, this.#bestiaryTab][index].call(this));
    });
    this.body.append(this.lineEl, this.tabs.el, this.content);
  }

  setNpc({ npcId }) {
    setText(this.lineEl, this.ui.data.npcs.get(npcId)?.dialogue ?? '');
    this.tabs.select(0);
  }

  render() {
    // 只更新存檔時間，不重建整頁，避免清掉貼到一半的匯入內容
    if (this.#tab === 0) setText(this.savedEl, this.#savedText());
  }

  #savedText() {
    const { save } = this.ui.state;
    if (save && !save.ok) return '上次存檔失敗';
    return `上次存檔：${fmtTime(save?.savedAt)}`;
  }

  #saveTab() {
    const { ui } = this;
    this.savedEl = h('p', { class: 'num', text: this.#savedText() });
    const message = h('p', { class: 'text-danger', role: 'alert' });
    const textarea = h('textarea', { rows: 3, placeholder: '在此貼上存檔 JSON，或使用下方選擇檔案', 'aria-label': '存檔 JSON' });
    const importText = async (text) => {
      if (!text.trim()) {
        message.textContent = '請先貼上存檔內容或選擇檔案。';
        return;
      }
      const { ok } = await ui.modal.confirm({
        id: 'import', title: '匯入存檔', danger: true, okText: '覆蓋並載入',
        body: [h('p', { text: '匯入後會覆蓋目前的進度，確定要繼續嗎？' })],
      });
      if (!ok) return;
      const result = ui.world.importSave(text);
      if (result.ok) ui.session.start({ isNew: false, player: ui.world.getPlayer() });
      else message.textContent = `匯入失敗：${result.error ?? '存檔格式不正確'}`;
    };
    const file = h('input', {
      type: 'file', accept: '.json,application/json', hidden: true,
      onChange: async () => {
        if (file.files[0]) await importText(await file.files[0].text());
        file.value = '';
      },
    });
    return [
      this.savedEl,
      h('div', { class: 'button-row' },
        button('立即存檔', () => ui.world.saveNow(), { class: 'lineage-btn primary' }),
        button('匯出存檔 JSON', () => this.#download())),
      h('hr'), textarea, message, file,
      h('div', { class: 'button-row' },
        button('匯入貼上的內容', () => importText(textarea.value)),
        button('選擇存檔檔案…', () => file.click())),
      h('hr'),
      button('清除並重置進度', () => this.#reset(), { class: 'lineage-btn danger' }),
    ];
  }

  #download() {
    const url = URL.createObjectURL(new Blob([this.ui.world.exportSave()], { type: 'application/json' }));
    h('a', { href: url, download: `hidden-valley-lv${this.ui.state.vitals.level}.json` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async #reset() {
    const { ok } = await this.ui.modal.confirm({
      id: 'reset', title: '重置進度', danger: true, okText: '永久刪除',
      body: [h('p', { class: 'text-danger', text: '角色、裝備與戰績都會永久刪除，無法復原。' })],
    });
    if (!ok) return;
    this.ui.world.resetSave();
    this.ui.session.toTitle();
  }

  #statsTab() {
    const log = this.ui.world.getStatsLog();
    return [
      ['總遊玩時長', fmtDuration(log.playTimeSec)],
      ['總擊殺怪物', fmt(log.monstersKilled)],
      ['Boss 擊殺次數', fmt(log.bossKilled)],
      ['最高祭煉紀錄', `+${log.maxEnchantReached ?? 0}`],
      ['累積法寶崩碎次數', fmt(log.itemsBroken)],
      ['累積獲得靈石', fmt(log.adenaEarned)],
    ].map(([label, value]) => h('div', { class: 'stat-row' }, h('span', { text: label }), h('span', { class: 'num', text: value })));
  }

  #bestiaryTab() {
    const kills = this.ui.world.getStatsLog().killsById ?? {};
    const aggro = { none: '不反擊', passive: '被動', active: '主動' };
    return [...this.ui.data.monsters.values()].sort((a, b) => a.level - b.level).map((mob) => {
      const known = (kills[mob.id] ?? 0) > 0;
      const drops = known
        ? [...new Set((mob.drops ?? []).map((d) => this.ui.data.item(d.itemId)?.name).filter(Boolean))].join('、') || '無'
        : '???';
      return h('div', { class: `bestiary-row ${mob.isBoss ? 'boss' : ''}` },
        h('div', { class: 'stat-row' },
          h('strong', { text: `Lv.${mob.level} ${mob.name}` }),
          h('span', { class: 'muted', text: `${ZONE_LABELS[mob.zone] ?? mob.zone}・${aggro[mob.aggro]}・擊殺 ${fmt(kills[mob.id])}` })),
        h('div', { class: 'muted', text: `掉落：${drops}` }));
    });
  }
}
