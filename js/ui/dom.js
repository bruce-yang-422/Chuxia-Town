// DOM 小工具與共用格槽元件。文字一律走 textContent，匯入存檔中的名稱不會被當成 HTML。

export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value == null || value === false) continue;
    if (key === 'class') el.className = value;
    else if (key === 'text') el.textContent = value;
    else if (key === 'dataset') Object.assign(el.dataset, value);
    else if (key.startsWith('on')) el.addEventListener(key.slice(2).toLowerCase(), value);
    else el.setAttribute(key, value === true ? '' : value);
  }
  el.append(...children.flat().filter((c) => c != null && c !== false));
  return el;
}

export function button(text, onClick, props = {}) {
  return h('button', { type: 'button', class: 'lineage-btn', text, onClick, ...props });
}

/** 只在內容改變時寫入，避免無謂重排。 */
export function setText(el, text) {
  const value = String(text);
  if (el.textContent !== value) el.textContent = value;
}

export const fmt = (n) => Math.floor(n ?? 0).toLocaleString('en-US');

export function fmtDuration(totalSec) {
  const s = Math.floor(totalSec ?? 0);
  const hours = Math.floor(s / 3600);
  const minutes = Math.floor((s % 3600) / 60);
  return `${hours ? `${hours} 時 ` : ''}${minutes} 分 ${s % 60} 秒`;
}

export function fmtTime(timestamp) {
  if (!timestamp) return '尚未存檔';
  return new Date(timestamp).toLocaleString('zh-TW', { hour12: false });
}

export function lawfulColor(lawful) {
  if (lawful >= 10000) return 'var(--lawful-high)';
  if (lawful >= 1000) return 'var(--lawful-mid)';
  return 'var(--lawful-neutral)';
}

const FALLBACK_COLORS = [
  [/potion_red/, '#8f2424'], [/potion_orange/, '#a85a1c'], [/potion_white/, '#8d929c'],
  [/potion_green|haste|wind_walk/, '#2c7a45'], [/potion_brave|brave|adena|emblem/, '#96701c'],
  [/potion_blue/, '#2450a0'], [/antidote/, '#1f7272'], [/scroll_weapon/, '#94431f'],
  [/scroll_armor/, '#2c578f'], [/poly/, '#553078'], [/scroll/, '#7a683f'],
  [/^debuff/, '#7c2230'], [/^eq_wpn/, '#5a6474'], [/^eq_/, '#4d5a50'], [/^skill_/, '#3d4680'],
];

/** 圖示：有素材用 <img>，否則為色塊加名稱縮寫。 */
export function icon(assets, id, name = '') {
  const src = assets.getSrc('icons', id);
  if (src) return h('img', { class: 'icon', src, alt: name, draggable: 'false' });
  const color = FALLBACK_COLORS.find(([re]) => re.test(id))?.[1] ?? '#4a4f5a';
  return h('span', { class: 'icon icon-fallback', style: `background-color:${color}`, text: name.slice(0, 2) });
}

export function enchantClass(enchant) {
  if (enchant >= 7) return 'enchant-high';
  if (enchant >= 5) return 'enchant-mid';
  return 'enchant-low';
}

/** 固定存在的格槽；只更新內容不重建節點，雙擊與拖曳才不會被重繪打斷。 */
export class Slot {
  #assets;
  #iconId = null;
  #iconEl = null;

  constructor(assets, { placeholder = '', corner = '', ...props } = {}) {
    this.#assets = assets;
    this.qtyEl = h('span', { class: 'slot-qty' });
    this.enchantEl = h('span', { class: 'slot-enchant' });
    this.el = h('div', { ...props, class: `slot ${props.class ?? ''}` },
      placeholder && h('span', { class: 'slot-placeholder', text: placeholder }),
      this.enchantEl, this.qtyEl,
      corner && h('span', { class: 'slot-corner', text: corner }));
  }

  /** item 為 null 代表清空；qty 為 null 代表不顯示數量。 */
  set(item) {
    const { id = null, name = '', qty = null, enchant = 0, rare = false, depleted = false } = item ?? {};
    if (id !== this.#iconId) {
      this.#iconEl?.remove();
      this.#iconEl = id && icon(this.#assets, id, name);
      if (this.#iconEl) this.el.prepend(this.#iconEl);
      this.#iconId = id;
    }
    setText(this.qtyEl, qty ?? '');
    setText(this.enchantEl, enchant > 0 ? `+${enchant}` : '');
    this.enchantEl.className = `slot-enchant ${enchantClass(enchant)}`;
    this.el.classList.toggle('filled', Boolean(id));
    this.el.classList.toggle('rare', rare);
    this.el.classList.toggle('depleted', depleted);
  }

  get iconEl() {
    return this.#iconEl;
  }
}
