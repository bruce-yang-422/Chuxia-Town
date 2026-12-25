// 全域單例 Tooltip，以及裝備 / 道具 / 技能的內容產生器。

import { h, fmt, enchantClass } from './dom.js';
import { STAFF_STRIKE, WEAPON_TYPES, weaponEnchantBonus } from '../data/items.js';
import { STAT_LABELS, isEquipment, titled, SLOT_LABELS } from './GameData.js';

const OFFSET = 14;
const MARGIN = 12;

const BONUS_LABELS = {
  hit: ['命中', '%'], crit: ['爆擊', '%'], str: ['力道', ''], dex: ['身法', ''], int: ['神識', ''],
  hp: ['氣血', ''], mp: ['靈力', ''], hpRegen: ['回血', ''], mpRegen: ['回魔', ''],
  moveSpeedPct: ['移速', '%'], mpDrain: ['普攻吸魔', ''], magicResist: ['法術減傷', '%'],
};

const signed = (n) => (n > 0 ? `+${n}` : String(n));

export class TooltipUI {
  #el = document.getElementById('global-tooltip');
  #anchor = null;
  #render = null;
  #x = 0;
  #y = 0;

  /** render 回傳節點陣列；回傳 null 代表目前沒有內容可顯示。 */
  bind(el, render) {
    el.addEventListener('mouseenter', (e) => {
      this.#anchor = el;
      this.#render = render;
      this.#x = e.clientX;
      this.#y = e.clientY;
      this.refresh();
    });
    el.addEventListener('mousemove', (e) => {
      this.#x = e.clientX;
      this.#y = e.clientY;
      this.#place();
    });
    el.addEventListener('mouseleave', () => this.hide());
  }

  /** 資料更新後重畫；錨點已離開畫面則關閉。 */
  refresh() {
    if (!this.#anchor) return;
    const visible = this.#anchor.isConnected && this.#anchor.offsetParent;
    const content = visible ? this.#render() : null;
    this.#el.hidden = !content;
    if (!content) return;
    this.#el.replaceChildren(...content.filter(Boolean));
    this.#place();
  }

  hide() {
    this.#anchor = null;
    this.#el.hidden = true;
  }

  #place() {
    if (this.#el.hidden) return;
    const { offsetWidth: w, offsetHeight: ht } = this.#el;
    let left = this.#x + OFFSET;
    let top = this.#y + OFFSET;
    if (left + w > window.innerWidth - MARGIN) left = this.#x - OFFSET - w;
    if (top + ht > window.innerHeight - MARGIN) top = this.#y - OFFSET - ht;
    // 兩側都放不下時以螢幕邊界為準
    left = Math.max(MARGIN, Math.min(left, window.innerWidth - MARGIN - w));
    top = Math.max(MARGIN, Math.min(top, window.innerHeight - MARGIN - ht));
    this.#el.style.left = `${left}px`;
    this.#el.style.top = `${top}px`;
  }
}

const line = (text, cls = '') => h('div', { class: `tt-line ${cls}`, text });
const section = (...children) => h('div', { class: 'tt-section' }, ...children);

/** 可比較的數值；護體 取負號，讓所有項目都是越大越好。 */
function comparableStats(def, enchant) {
  const stats = {};
  if (def.category === 'weapon') {
    const damage = weaponEnchantBonus(enchant);
    stats['最小傷'] = def.dmgMin + damage;
    stats['最大傷'] = def.dmgMax + damage;
  } else {
    stats['防禦'] = -def.acMod + enchant;
  }
  for (const [key, [label]] of Object.entries(BONUS_LABELS)) stats[label] = def.bonus?.[key] ?? 0;
  return stats;
}

function compareSection(ui, def, enchant) {
  const worn = ui.state.equipment[def.slot];
  if (!worn) return section(line(`${SLOT_LABELS[def.slot]}目前未裝備`, 'muted'));
  const wornDef = ui.data.item(worn.itemId);
  const wornStats = comparableStats(wornDef, worn.enchant);
  const diffs = Object.entries(comparableStats(def, enchant))
    .map(([label, value]) => [label, value - (wornStats[label] ?? 0)])
    .filter(([, diff]) => diff !== 0);
  return section(
    line(`與目前裝備比較（${titled(wornDef.name, worn.enchant)}）：`, 'muted'),
    ...(diffs.length
      ? diffs.map(([label, diff]) => line(`${label} ${signed(diff)} ${diff > 0 ? '▲' : '▼'}`, diff > 0 ? 'better' : 'worse'))
      : [line('數值相同')]),
  );
}

function equipmentSections(ui, def, enchant) {
  const weapon = def.category === 'weapon';
  const damage = weapon ? weaponEnchantBonus(enchant) : 0;
  const kind = weapon ? `武器（${def.twoHanded ? '雙手' : '單手'}）` : `防具（${SLOT_LABELS[def.slot]}）`;
  const suffix = enchant > 0 ? ` (+${enchant} 祭煉)` : '';
  const over = enchant - def.safeEnchant;
  const safeNote = over > 0 ? '（⚠ 已超過安定值）' : over === 0 ? '（⚠ 再祭煉有法寶崩碎風險）' : '';
  const bonuses = Object.entries(BONUS_LABELS)
    .filter(([key]) => def.bonus?.[key])
    .map(([key, [label, unit]]) => `${label} ${signed(def.bonus[key])}${unit}`);
  return [
    line(kind, 'muted'),
    weapon && weaponDetails(ui, def),
    section(
      line(weapon ? `攻擊力：${def.dmgMin + damage} ~ ${def.dmgMax + damage}${suffix}` : `防禦力：護體 ${def.acMod - enchant}${suffix}`),
      line(`安定值：+${def.safeEnchant}${safeNote}`, over >= 0 ? 'warn' : ''),
      bonuses.length > 0 && line(`特殊屬性：${bonuses.join('、')}`),
    ),
  ];
}

/**
 * entry：{ itemId, qty?, enchant?, uid? }；有 uid 代表在儲物袋內，會附上比較與收購價。
 */
export function itemTooltip(ui, entry) {
  const def = ui.data.item(entry.itemId);
  if (!def) return null;
  const enchant = entry.enchant ?? 0;
  const color = enchant >= 5 ? enchantClass(enchant) : def.rare ? 'rare' : '';
  const nodes = [h('div', { class: `tt-title ${color}`, text: titled(def.name, enchant) })];

  if (isEquipment(def)) {
    nodes.push(...equipmentSections(ui, def, enchant));
    if (entry.uid) nodes.push(compareSection(ui, def, enchant));
  } else {
    nodes.push(section(line(def.desc ?? ''), def.spell &&
      line(`射程 ${def.range} 格　冷卻 ${def.cooldown} 秒`, 'muted')));
  }
  if (entry.uid) {
    const price = ui.world.getSellPrice(entry.uid);
    nodes.push(section(line(price > 0 ? `商店收購價：${fmt(price)} 靈石` : '無法出售', 'muted')));
  }
  return nodes;
}

function weaponDetails(ui, def) {
  const staffStrike = def.weaponType === 'staff' && ui.state.classId !== 'mage';
  const style = staffStrike ? STAFF_STRIKE : WEAPON_TYPES[def.weaponType];
  return section(line(`${style.name}・${style.range} 格・${style.interval} 秒／次・${STAT_LABELS[style.stat]}`, 'muted'),
    staffStrike && line('尚未學會御使法器，法杖目前只能近戰敲擊。', 'warn'));
}

export function skillTooltip(ui, skill) {
  const locked = (ui.state.vitals.level ?? 1) < skill.unlockLevel;
  return [
    h('div', { class: 'tt-title', text: skill.name }),
    line(`靈力 ${skill.mpCost}　冷卻 ${skill.cooldownSec} 秒`, 'muted'),
    section(line(skill.desc)),
    skill.weaponTypes && line('需要手持' + skill.weaponTypes.map(kind => WEAPON_TYPES[kind].name).join('或'), 'muted'),
    locked && line(`Lv.${skill.unlockLevel} 解鎖`, 'worse'),
  ];
}
