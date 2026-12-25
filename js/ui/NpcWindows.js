// 治癒師、商店與古老存檔石碑視窗。

import { h, button, fmt, fmtDuration, fmtTime, icon, setText } from './dom.js';
import { canUse, classLimitText, isEquipment, summaryOf, titled, ZONE_LABELS } from './GameData.js';
import { itemTooltip } from './TooltipUI.js';
import { FloatingWindow } from './FloatingWindow.js';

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

// ---- 治癒師 ----

function guideFor(level) {
  if (level < 5) return '從南門出去，先用稻草人與史萊姆練練身手吧。';
  if (level < 10) return '東側的妖魔森林很適合現在的你，記得帶足紅色藥水。';
  return '向雜貨商買張變身卷軸，前往西北方的礦坑挑戰巨型骷髏警衛吧！';
}

export class NpcWindow extends FloatingWindow {
  constructor(ui) {
    super(ui, { id: 'npc', title: '對話', width: 420, position: centerLeft });
    this.lineEl = h('p', { class: 'npc-line' });
    this.stateEl = h('p', { class: 'num' });
    this.poisonEl = h('p', {});
    this.guideEl = h('p', { class: 'npc-guide' });
    this.body.append(this.lineEl, this.stateEl, this.poisonEl,
      button('免費完全治癒（HP / MP 全滿並解毒）', () => ui.world.healAtNpc(), { class: 'lineage-btn primary wide' }),
      h('hr'), h('div', { class: 'muted', text: '冒險指引' }), this.guideEl);
  }

  setNpc({ npcId }) {
    const def = this.ui.data.npcs.get(npcId);
    setText(this.titleEl, npcTitle(def));
    setText(this.lineEl, def?.dialogue ?? '');
  }

  render() {
    const { vitals: v, buffs } = this.ui.state;
    setText(this.stateEl, `HP ${fmt(v.hp)} / ${fmt(v.maxHp)}　MP ${fmt(v.mp)} / ${fmt(v.maxMp)}`);
    const poisoned = buffs.some((b) => b.id === 'debuff_poison');
    setText(this.poisonEl, poisoned ? '你中毒了！' : '目前沒有中毒。');
    this.poisonEl.className = poisoned ? 'text-danger' : 'muted';
    setText(this.guideEl, guideFor(v.level));
  }
}

// ---- 商店 ----

export class ShopWindow extends FloatingWindow {
  #shopItems = [];
  #tab = 0;
  #buyRows = [];

  constructor(ui) {
    super(ui, { id: 'shop', title: '商店', width: 420, position: centerLeft });
    this.lineEl = h('p', { class: 'npc-line' });
    this.list = h('div', { class: 'shop-list' });
    this.tabs = tabs(['購買商品', '出售背包物品'], (index) => {
      this.#tab = index;
      this.list.scrollTop = 0;
      this.#rebuild();
    });
    this.adenaEl = h('span', { class: 'num text-gold' });
    this.body.append(this.lineEl, this.tabs.el, this.list,
      h('div', { class: 'window-toolbar' }, h('span', { text: '持有天幣' }), this.adenaEl));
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
    this.list.replaceChildren(...(rows.length ? rows : [h('p', { class: 'muted empty', text: '背包裡沒有物品。' })]));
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
    const usable = canUse(def, ui.state.classId);
    const note = usable ? summaryOf(def) : `${summaryOf(def)}　限定：${classLimitText(def)}`;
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

// ---- 古老石碑 ----

export class MonolithWindow extends FloatingWindow {
  #tab = 0;

  constructor(ui) {
    super(ui, { id: 'monolith', title: '古老存檔石碑', width: 460, position: centerLeft });
    this.lineEl = h('p', { class: 'npc-line' });
    this.content = h('div', { class: 'monolith-content' });
    this.tabs = tabs(['存檔管理', '冒險戰績', '隱藏之谷圖鑑'], (index) => {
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
      ['最高強化紀錄', `+${log.maxEnchantReached ?? 0}`],
      ['累積爆裝次數', fmt(log.itemsBroken)],
      ['累積獲得天幣', fmt(log.adenaEarned)],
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
