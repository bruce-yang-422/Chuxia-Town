import { ITEMS } from './items.js';

const blacksmithItems = Object.values(ITEMS)
  .filter(item => (item.category === 'weapon' || item.category === 'armor') && item.price !== null && item.weaponType !== 'staff')
  .map(item => item.id);
const merchantItems = Object.values(ITEMS)
  .filter(item => item.slot === undefined && item.price !== null)
  .map(item => item.id);

function npc(id, type, title, name, x, y, direction, dialogue, extra = {}) {
  return [id, { id, type, title, name, x, y, direction, dialogue, ...extra }];
}

export const NPCS = Object.freeze(Object.fromEntries([
  npc('npc_guide', 'quest', '接引執事', '葉迎舟', 34, 34, 'sw',
    '過了山門，便是同門。先別急著求長生，把鎮上的路認熟再說。'),
  npc('npc_trainer', 'quest', '演武教習', '石敢山', 36, 51, 'sw',
    '草人不會還手，正好看清自己的破綻。打倒五個再來見我！'),
  npc('npc_archivist', 'quest', '藏經閣守閣人', '墨懷簡', 42, 27, 'sw',
    '一陣山風，吹走三頁《引氣訣》。書可再抄，偷看的東西卻得查清楚。'),
  npc('npc_herbalist', 'quest', '採藥弟子', '杜小禾', 28, 30, 'ne',
    '北邊的靈草一夜全枯了。我聽見洞裡……有東西在嚼石頭。'),
  npc('npc_arraymaster', 'teleport', '陣法師', '紀玄樞', 35, 23, 'sw',
    '陣法只管送你去。回來記得捏碎歸宗符，別指望我去撈人。', { walkable: true }),
  npc('npc_healer', 'healer', '丹堂醫修', '蘇問芷', 27, 22, 'se',
    '先坐下調息。傷可以慢慢養，命只有一條。'),
  npc('npc_blacksmith', 'shop', '煉器師', '雷百煉', 27, 39, 'se',
    '好劍不怕火，怕的是主人手抖。來挑一件趁手的。', { shopItems: blacksmithItems }),
  npc('npc_merchant', 'shop', '百寶鋪掌櫃', '賈有餘', 42, 40, 'sw',
    '丹藥多備幾瓶，靈石花了還能賺，人沒了可就虧大啦！', { shopItems: merchantItems }),
  npc('prop_monolith', 'monolith', '', '問道碑', 32, 28, 'se',
    '碑上靈紋流轉，映出你一路走來的足跡。'),
]));

export function getShopItems(npcId, level) {
  return (NPCS[npcId]?.shopItems ?? []).filter(id => (ITEMS[id].minLevel ?? 1) <= level);
}
