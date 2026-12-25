// 常駐 HUD：目標血條、區域 / Buff、系統訊息、狀態欄、快捷列。

import { h, button, fmt, icon, lawfulColor, setText, Slot } from './dom.js';
import { ZONE_TYPE_LABELS } from './GameData.js';
import { itemTooltip, skillTooltip } from './TooltipUI.js';
import { flash } from './EnchantUI.js';
import { getAvatarId } from '../data/classes.js';

const MAX_LOG_LINES = 80;
const LOG_STICKY_PX = 16;
const LOW_HP_RATIO = 0.25;
const BUFF_WARN_SEC = 15;
const TARGET_LINGER_MS = 500;
const LOG_TYPES = new Set(['info', 'loot', 'exp', 'enchantOk', 'danger', 'boss']);

const $ = (id) => document.getElementById(id);

/** buff.icon 是素材路徑；部分增益沿用道具圖示，不能直接用 buff.id 查。 */
const iconIdOf = ({ id, icon: path }) => /([^/]+)\.\w+$/.exec(path ?? '')?.[1] ?? id;

function bar(kind) {
  const fill = h('div', { class: 'bar-fill' });
  const text = h('span', { class: 'bar-text' });
  const el = h('div', { class: `bar bar-${kind}` }, fill, text);
  return {
    el,
    set(ratio, label) {
      const scale = `scaleX(${Math.max(0, Math.min(1, ratio || 0)).toFixed(4)})`;
      if (fill.style.transform !== scale) fill.style.transform = scale;
      setText(text, label);
    },
  };
}

export class HudUI {
  #ui;
  #hotbarSlots = [];
  #targetTimer = 0;
  #buffKey = '';
  #buffEls = [];

  constructor(ui) {
    this.#ui = ui;
    this.#buildTarget();
    this.#buildZone();
    this.#buildLog();
    this.#buildStatus();
    this.#buildHotbar();

    const { bus } = ui;
    bus.on('player:vitals', () => this.#renderVitals());
    bus.on('player:zone', (zone) => this.#renderZone(zone));
    bus.on('player:buffs', ({ buffs }) => this.#renderBuffs(buffs));
    bus.on('player:levelup', ({ stageUp }) => { if (stageUp) flash('gold'); });
    bus.on('quest:update', ({ quest }) => this.#renderQuest(quest));
    bus.on('combat:target', ({ target }) => this.#renderTarget(target));
    bus.on('log:push', (entry) => this.#pushLog(entry));
    bus.on('hotbar:update', () => this.#renderHotbar());
    bus.on('inventory:update', () => this.#renderHotbar());
    bus.on('save:updated', ({ ok }) => {
      if (!ok) bus.emit('log:push', { type: 'danger', text: '存檔失敗，請至問道碑匯出存檔備份。' });
    });
  }

  /** 於發送 game:started 之前呼叫，清掉上一位角色的畫面。 */
  begin() {
    this.#logList.replaceChildren();
    this.#renderQuest(null);
    $('target-frame').classList.remove('visible');
    const { classId, name, gender } = this.#ui.state;
    const src = this.#ui.assets.getSrc('ui', `ui_portrait_${getAvatarId(classId, gender)}`);
    const label = this.#ui.data.classes.get(classId)?.name ?? '';
    this.#portrait.replaceChildren(
      src ? h('img', { src, alt: label }) : h('span', { class: `portrait-fallback class-${classId}`, text: label.slice(0, 1) }),
      this.#polyBadge,
    );
    setText(this.#nameEl, name);
  }

  #renderQuest(quest) {
    const tracker = $('quest-tracker');
    tracker.hidden = !quest;
    tracker.replaceChildren();
    if (quest) tracker.append(h('strong', { text: quest.name }),
      h('div', { class: 'quest-objective', text: quest.label }),
      h('span', { class: 'text-gold', text: quest.state === 'ready' ? '可回報' : `${quest.progress} / ${quest.count}` }));
  }

  // ---- 目標血條 ----

  #buildTarget() {
    this.#targetName = h('div', { class: 'target-name' });
    this.#targetBar = bar('hp');
    this.#targetDebuffs = h('div', { class: 'target-debuffs' });
    this.#targetCharge = h('div', { class: 'target-charge', hidden: true });
    $('target-frame').append(this.#targetName, this.#targetBar.el, this.#targetDebuffs, this.#targetCharge);
  }

  #targetName;
  #targetBar;
  #targetDebuffs;
  #targetCharge;
  #targetDebuffKey = '';

  #renderTarget(target) {
    const frame = $('target-frame');
    if (!target) {
      this.#targetTimer ||= setTimeout(() => {
        this.#targetTimer = 0;
        frame.classList.remove('visible');
      }, TARGET_LINGER_MS);
      return;
    }
    clearTimeout(this.#targetTimer);
    this.#targetTimer = 0;
    frame.classList.add('visible');
    frame.classList.toggle('boss', Boolean(target.isBoss));
    frame.classList.toggle('enraged', Boolean(target.enraged));
    setText(this.#targetName, `${target.isBoss ? '★ ' : ''}Lv.${target.level} ${target.name}${target.enraged ? '・狂化' : ''}`);
    this.#targetBar.set(target.hp / target.maxHp, `${fmt(Math.max(0, target.hp))} / ${fmt(target.maxHp)}`);
    this.#targetCharge.hidden = !target.chargingSkill;
    if (target.chargingSkill) {
      setText(this.#targetCharge, `⚠ ${target.chargingSkill.name}蓄力中！`);
      this.#targetCharge.classList.toggle('single', target.chargingSkill.id === 'boss_strike');
    }

    const { debuffs } = target;
    const key = debuffs.map((d) => d.id).join();
    if (key !== this.#targetDebuffKey) {
      this.#targetDebuffKey = key;
      this.#targetDebuffs.replaceChildren(...debuffs.map((d) => icon(this.#ui.assets, d.id, d.name)));
    }
  }

  // ---- 區域與 Buff ----

  #zoneName;
  #zoneType;
  #zoneBox;
  #buffRow;

  #buildZone() {
    this.#zoneName = h('div', { class: 'zone-name' });
    this.#zoneType = h('div', { class: 'zone-type' });
    this.#zoneBox = h('div', { class: 'zone-box lineage-panel' }, this.#zoneName, this.#zoneType);
    this.#buffRow = h('div', { class: 'buff-row' });
    $('zone-hud').append(this.#zoneBox, this.#buffRow);
  }

  #renderZone({ zoneName, zoneType }) {
    setText(this.#zoneName, zoneName);
    setText(this.#zoneType, ZONE_TYPE_LABELS[zoneType] ?? zoneType);
    this.#zoneBox.dataset.type = zoneType;
    this.#zoneBox.classList.remove('zone-flash');
    void this.#zoneBox.offsetWidth;
    this.#zoneBox.classList.add('zone-flash');
  }

  #renderBuffs(buffs) {
    const key = buffs.map((b) => b.id).join();
    if (key !== this.#buffKey) {
      this.#buffKey = key;
      this.#buffEls = buffs.map((buff) => {
        const time = h('span', { class: 'buff-time' });
        const el = h('div', { class: `buff ${buff.isDebuff ? 'debuff' : ''}` }, icon(this.#ui.assets, iconIdOf(buff), buff.name), time);
        this.#ui.tooltip.bind(el, () => {
          const current = this.#ui.state.buffs.find((b) => b.id === buff.id);
          return current && [
            h('div', { class: 'tt-title', text: current.name }),
            h('div', { class: 'tt-line muted', text: `剩餘 ${Math.ceil(current.remainingSec)} 秒` }),
          ];
        });
        return { el, time };
      });
      this.#buffRow.replaceChildren(...this.#buffEls.map(({ el }) => el));
      this.#polyBadge.hidden = !buffs.some((b) => b.id === 'buff_polymorph');
      this.#portrait.classList.toggle('polymorphed', !this.#polyBadge.hidden);
    }
    buffs.forEach((buff, i) => {
      setText(this.#buffEls[i].time, `${Math.ceil(buff.remainingSec)}s`);
      this.#buffEls[i].el.classList.toggle('expiring', buff.remainingSec < BUFF_WARN_SEC);
    });
    this.#ui.tooltip.refresh();
  }

  // ---- 系統訊息 ----

  #logList;

  #buildLog() {
    this.#logList = h('div', { class: 'log-list' });
    const toggle = button('▲', () => {
      const expanded = $('system-log').classList.toggle('expanded');
      toggle.textContent = expanded ? '▼' : '▲';
      this.#logList.scrollTop = this.#logList.scrollHeight;
    }, { class: 'lineage-btn log-toggle', 'aria-label': '展開或收合系統訊息' });
    $('system-log').append(this.#logList, toggle);
  }

  #pushLog({ type, text }) {
    const list = this.#logList;
    const sticky = list.scrollHeight - list.scrollTop - list.clientHeight <= LOG_STICKY_PX;
    list.append(h('div', { class: `log-line log-${LOG_TYPES.has(type) ? type : 'info'}`, text }));
    while (list.childElementCount > MAX_LOG_LINES) list.firstElementChild.remove();
    if (sticky) list.scrollTop = list.scrollHeight;
  }

  // ---- 狀態欄 ----

  #portrait;
  #polyBadge;
  #nameEl;
  #levelEl;
  #bars;
  #acEl;
  #adenaEl;
  #posEl;

  #buildStatus() {
    this.#polyBadge = h('span', { class: 'poly-badge', hidden: true }, icon(this.#ui.assets, 'buff_polymorph', '變'));
    this.#portrait = h('div', { class: 'portrait' });
    this.#nameEl = h('span', { class: 'status-name' });
    this.#levelEl = h('span', { class: 'status-level num' });
    this.#bars = { hp: bar('hp'), mp: bar('mp'), exp: bar('exp') };
    this.#acEl = h('span', { class: 'num' });
    this.#adenaEl = h('span', { class: 'num status-adena' });
    this.#posEl = h('span', { class: 'num' });
    const { hp, mp, exp } = this.#bars;
    $('status-panel').append(
      this.#portrait,
      h('div', { class: 'status-main' },
        h('div', { class: 'status-head' }, this.#nameEl, this.#levelEl),
        hp.el, mp.el, exp.el),
      h('div', { class: 'status-foot' },
        this.#acEl,
        h('span', { class: 'status-money' }, icon(this.#ui.assets, 'item_adena', '靈石'), this.#adenaEl),
        this.#posEl),
    );
  }

  #renderVitals() {
    const v = this.#ui.state.vitals;
    this.#bars.hp.set(v.hp / v.maxHp, `氣血 ${fmt(v.hp)} / ${fmt(v.maxHp)}`);
    this.#bars.mp.set(v.mp / v.maxMp, `靈力 ${fmt(v.mp)} / ${fmt(v.maxMp)}`);
    const maxed = !v.expToNext;
    const ratio = maxed ? 1 : v.exp / v.expToNext;
    this.#bars.exp.set(ratio, maxed ? '已達此地上限' : `修為 ${(ratio * 100).toFixed(1)}%`);
    setText(this.#levelEl, `${v.realm} Lv.${v.level}`);
    setText(this.#acEl, `護體 ${v.ac}`);
    setText(this.#adenaEl, fmt(v.adena));
    setText(this.#posEl, `(${Math.floor(v.x)}, ${Math.floor(v.y)})`);
    this.#nameEl.style.color = lawfulColor(v.lawful);
    document.documentElement.classList.toggle('low-hp', v.hp > 0 && v.hp / v.maxHp < LOW_HP_RATIO);
  }

  // ---- 快捷列 ----

  #buildHotbar() {
    const { state, data, actions, tooltip, drag, world } = this.#ui;
    for (let i = 0; i < 8; i += 1) {
      const slot = new Slot(this.#ui.assets, {
        class: 'hotbar-slot', corner: String(i + 1), dataset: { drop: `hotbar:${i}` },
      });
      const mask = h('div', { class: 'cd-mask' });
      const text = h('span', { class: 'cd-text' });
      slot.el.append(mask, text);
      slot.el.addEventListener('mousedown', (e) => drag.arm(e, { kind: 'hotbar', index: i }, slot.iconEl));
      slot.el.addEventListener('click', () => actions.triggerHotbar(i));
      slot.el.addEventListener('contextmenu', () => { if (state.hotbar[i]) world.setHotbar(i, null); });
      tooltip.bind(slot.el, () => {
        const id = state.hotbar[i];
        const skill = data.skill(id, state.classId);
        if (skill) return skillTooltip(this.#ui, skill);
        return data.item(id) ? itemTooltip(this.#ui, { itemId: id }) : null;
      });
      this.#hotbarSlots.push({ slot, mask, text });
      $('hotbar').append(slot.el);
    }
  }

  #renderHotbar() {
    const { state, data } = this.#ui;
    this.#hotbarSlots.forEach(({ slot }, i) => {
      const id = state.hotbar[i];
      const def = data.bindable(id);
      const qty = data.item(id) ? state.countOf(id) : null;
      slot.set(def && { id, name: def.name, qty, depleted: qty === 0 });
    });
    this.#ui.tooltip.refresh();
  }

  /** 由主迴圈以 10 Hz 呼叫。 */
  updateCooldowns() {
    const { state, world } = this.#ui;
    this.#hotbarSlots.forEach(({ mask, text }, i) => {
      const id = state.hotbar[i];
      const { remaining = 0, total = 0 } = (id && world.getCooldown(id)) || {};
      const cooling = remaining > 0 && total > 0;
      const scale = `scaleY(${cooling ? Math.min(1, remaining / total).toFixed(3) : 0})`;
      if (mask.style.transform !== scale) mask.style.transform = scale;
      setText(text, cooling ? remaining.toFixed(1) : '');
    });
  }
}
