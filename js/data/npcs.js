import { ITEMS } from './items.js';

const blacksmithItems = Object.values(ITEMS)
  .filter(item => (item.category === 'weapon' || item.category === 'armor') && item.price !== null)
  .map(item => item.id);
const merchantItems = Object.values(ITEMS)
  .filter(item => item.slot === undefined && item.price !== null)
  .map(item => item.id);

export const NPCS = Object.freeze({
  npc_healer: { id: 'npc_healer', type: 'healer', title: '治癒師', name: '艾莉絲', x: 31, y: 30,
    dialogue: '旅人，先歇一會兒。我能替你治療傷口，並指引你下一段旅程。' },
  npc_blacksmith: { id: 'npc_blacksmith', type: 'shop', title: '武器防具商', name: '巴爾特', x: 28, y: 32,
    dialogue: '森林裡的路可不好走。來看看我剛磨好的武器吧。', shopItems: blacksmithItems },
  npc_merchant: { id: 'npc_merchant', type: 'shop', title: '雜貨商', name: '瑪莎', x: 35, y: 32,
    dialogue: '多備幾瓶藥水，回村卷軸也收好，路上小心！', shopItems: merchantItems },
  prop_monolith: { id: 'prop_monolith', type: 'monolith', name: '古老存檔石碑', x: 32, y: 28,
    dialogue: '冰藍符文幽幽亮起，彷彿正等待你的冒險紀錄。' },
});

export function getShopItems(npcId, level) {
  return (NPCS[npcId]?.shopItems ?? []).filter(id => (ITEMS[id].minLevel ?? 1) <= level);
}
