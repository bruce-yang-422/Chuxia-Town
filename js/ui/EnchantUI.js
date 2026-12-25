// MODE_TARGET_ENCHANT 的選取狀態、提示橫幅、過安定值確認與結果閃屏。

import { h } from './dom.js';
import { enchantTargetOf, titled, MAX_ENCHANT } from './GameData.js';

const DBLCLICK_GUARD_MS = 500;

export class EnchantUI {
  #ui;
  #banner = document.getElementById('enchant-banner');
  #skipConfirm = false;
  #lastActionAt = -Infinity;

  active = false;
  scrollUid = null;
  targetType = null;

  constructor(ui) {
    this.#ui = ui;
    // 狀態只由事件改變，UI 或邏輯層都能結束模式
    ui.bus.on('enchant:mode', (mode) => this.#apply(mode));
    ui.bus.on('player:died', () => this.cancel());
    ui.bus.on('npc:open', () => this.cancel());
    ui.bus.on('game:started', () => this.cancel());
    ui.bus.on('enchant:result', ({ success }) => flash(success ? 'gold' : 'blue'));
  }

  start(scrollUid) {
    const targetType = enchantTargetOf(this.#ui.state.entry(scrollUid)?.itemId);
    if (!targetType) return;
    this.#ui.windows.close('shop'); // 主動使用符籙視為離開商店
    this.#ui.bus.emit('enchant:mode', { active: true, scrollUid, targetType });
  }

  cancel() {
    if (this.active) this.#ui.bus.emit('enchant:mode', { active: false });
  }

  isEligible(itemId, enchant) {
    return this.#ui.data.item(itemId)?.category === this.targetType && (enchant ?? 0) < MAX_ENCHANT;
  }

  /** 剛點選過祭煉目標：用來忽略緊接而來的雙擊，避免順便穿脫裝備。 */
  get justActed() {
    return performance.now() - this.#lastActionAt < DBLCLICK_GUARD_MS;
  }

  /** target：{ uid } 或 { slot }；item：{ itemId, enchant } */
  async tryTarget(target, item) {
    if (!this.active || !item) return;
    this.#lastActionAt = performance.now();
    const def = this.#ui.data.item(item.itemId);
    const enchant = item.enchant ?? 0;
    if (!this.isEligible(item.itemId, enchant)) {
      const text = def?.category === this.targetType
        ? `${def.name} 已達祭煉上限 +${MAX_ENCHANT}。`
        : '這個符籙無法用在該物品上。';
      this.#ui.bus.emit('log:push', { type: 'danger', text });
      return;
    }

    const { scrollUid } = this;
    if (enchant >= def.safeEnchant && !this.#skipConfirm) {
      const { ok, checked } = await this.#confirmRisk(scrollUid, target, def, enchant);
      // 等待期間模式可能已被中斷，或換成另一張符籙
      if (!ok || !this.active || this.scrollUid !== scrollUid) {
        this.cancel();
        return;
      }
      this.#skipConfirm = checked;
    }
    this.cancel();
    this.#ui.world.enchant(scrollUid, target);
  }

  #confirmRisk(scrollUid, target, def, enchant) {
    const scroll = this.#ui.data.item(this.#ui.state.entry(scrollUid).itemId);
    const chance = Math.round(this.#ui.world.getEnchantChance(scrollUid, target) * 100);
    return this.#ui.modal.confirm({
      id: 'enchant',
      title: '高風險祭煉',
      danger: true,
      body: [
        h('p', { text: `確定要對 [${titled(def.name, enchant)}] 使用 [${scroll.name}] 嗎？` }),
        h('p', { class: 'enchant-chance', text: `成功機率：${chance}%` }),
        h('p', { class: 'text-danger', text: '⚠ 祭煉失敗時，此裝備將會永久消失！' }),
      ],
      checkbox: '本次遊玩不再顯示高風險確認框',
      okText: '進行祭煉',
    });
  }

  #apply({ active, scrollUid = null, targetType = null }) {
    const wasActive = this.active;
    this.active = active;
    this.scrollUid = active ? scrollUid : null;
    this.targetType = active ? targetType : null;
    this.#banner.hidden = !active;
    if (active) {
      const label = targetType === 'weapon' ? '武器' : '防具';
      this.#banner.textContent = `✨ 祭煉模式：請點選儲物袋或已穿戴的「${label}」進行祭煉（右鍵或 ESC 取消）`;
      this.#ui.windows.open('inventory');
      this.#ui.windows.open('equipment');
    } else if (wasActive) {
      this.#ui.modal.close('enchant');
    }
    this.#ui.windows.refreshEnchantHighlight();
  }
}

/** 全螢幕瞬閃：gold（祭煉成功 / 升級）、blue（法寶崩碎）。 */
export function flash(color) {
  const el = document.getElementById('screen-flash');
  el.className = '';
  void el.offsetWidth; // 重新觸發動畫
  el.className = `flash-${color}`;
}
