// 跨視窗共用的玩家操作：使用物品、指派熱鍵、賣出、觸發熱鍵、拖放。

import { h, fmt } from './dom.js';
import { enchantTargetOf, isBindable, isEquipment, titled } from './GameData.js';

const HOTBAR_SIZE = 8;

export function createActions(ui) {
  const { bus, world, state, data } = ui;
  const warn = (text) => bus.emit('log:push', { type: 'danger', text });

  const actions = {
    /** 儲物袋雙擊。 */
    activate(entry) {
      if (enchantTargetOf(entry.itemId)) ui.enchant.start(entry.uid);
      else if (isEquipment(data.item(entry.itemId))) world.equip(entry.uid);
      else world.useItem(entry.uid);
    },

    /** 指派到第一個空白熱鍵格。 */
    assignToHotbar(id) {
      if (state.hotbar.includes(id)) return;
      const index = Array.from({ length: HOTBAR_SIZE }, (_, i) => state.hotbar[i]).findIndex((v) => !v);
      if (index < 0) warn('快捷列已滿，請先以右鍵清除一格。');
      else world.setHotbar(index, id);
    },

    triggerHotbar(index) {
      const id = state.hotbar[index];
      if (!id) return;
      if (!enchantTargetOf(id)) {
        world.useHotbar(index);
        return;
      }
      const scroll = state.inventory.find((item) => item?.itemId === id);
      if (scroll) ui.enchant.start(scroll.uid);
      else warn(`${data.item(id).name} 已經用完了。`);
    },

    /** 高祭煉或稀有裝備需二次確認。 */
    async sell(entry, qty) {
      const def = data.item(entry.itemId);
      const enchant = entry.enchant ?? 0;
      const price = world.getSellPrice(entry.uid);
      if (price <= 0) {
        warn(`${def.name} 無法出售。`);
        return;
      }
      if (isEquipment(def) && (enchant >= 5 || def.rare)) {
        const { ok } = await ui.modal.confirm({
          id: 'sell',
          title: '確認出售',
          danger: true,
          body: [h('p', { text: `確定要以 ${fmt(price)} 靈石賣出 [${titled(def.name, enchant)}] 嗎？` })],
          okText: '賣出',
        });
        if (!ok) return;
      }
      world.sell(entry.uid, qty);
    },

    drop(payload, target) {
      if (target.type === 'inv') {
        if (payload.kind === 'item') world.moveInventory(payload.uid, target.index);
        return;
      }
      if (payload.kind === 'hotbar') {
        if (payload.index !== target.index) world.swapHotbar(payload.index, target.index);
      } else if (payload.kind === 'skill' || isBindable(data.item(payload.id))) {
        world.setHotbar(target.index, payload.id);
      } else {
        warn('只有丹藥、符籙與技能可以放入快捷列。');
      }
    },
  };
  return actions;
}
