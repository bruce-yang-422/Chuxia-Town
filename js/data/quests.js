import { TOAD_SPAWN } from './mapData.js';

const quest = (id, name, giver, turnIn, requires, minLevel, objective, destination, rewards, dialogue) =>
  Object.freeze({ id, name, giver, turnIn, requires, minLevel, objective, destination, rewards, dialogue });

export const QUESTS = Object.freeze([
  quest('q_first_steps', '初入山門', 'npc_guide', 'npc_trainer', null, 1,
    { type: 'talk', label: '出南門，找到演武教習石敢山', count: 1 }, null,
    { exp: 20, items: [['item_potion_red', 5]] },
    { offer: '過了山門，便是同門。從南門出去，到演武場找石敢山。', active: '石教習在南門外的演武場等你。', done: '既是葉執事引薦的弟子，便從最基本的招式開始。' }),
  quest('q_training', '草人試劍', 'npc_trainer', 'npc_trainer', 'q_first_steps', 1,
    { type: 'kill', label: '擊倒演武草人', targets: ['mob_scarecrow'], count: 5 }, { x: 32, y: 57 },
    { exp: 40, adena: 100, items: [['eq_hlm_leather', 1], ['item_talisman_bolt', 20]] },
    { offer: '草人不會還手，正好看清自己的破綻。打倒五個再來見我！', active: '把五個演武草人打倒，再來回報。', done: '拳腳穩了些。戴上獸皮冠，再到藏經閣看看。' }),
  quest('q_lost_pages', '風散引氣訣', 'npc_archivist', 'npc_archivist', 'q_training', 5,
    { type: 'collect', label: '找回引氣訣殘頁', targets: ['mob_slime', 'mob_gremlin'], count: 3 }, { x: 25, y: 72 },
    { exp: 80, items: [['eq_arm_leather', 1]] },
    { offer: '替我到靈藥外野找回三張《引氣訣》殘頁。泥靈與山魈多半撿走了。', active: '泥靈與山魈身上都能找到殘頁。', done: '殘頁上留著一股妖氣。看來牠們盯上的不只是這本書。' }),
  quest('q_spying_eye', '林間妖瞳', 'npc_archivist', 'npc_archivist', 'q_lost_pages', 8,
    { type: 'kill', label: '擊倒窺靈妖瞳', targets: ['mob_floating_eye'], count: 3 }, { x: 30, y: 82 },
    { exp: 135, items: [['eq_bot_leather', 1], ['item_potion_red', 10]] },
    { offer: '妖物恐怕正藉殘頁窺視護山大陣。擊倒三隻窺靈妖瞳。', active: '小心妖瞳的遠程術法，備好回春丹。', done: '妖瞳已散。杜小禾說北門外的靈草一夜枯了，你去問問。' }),
  quest('q_cave', '洞中噬石聲', 'npc_herbalist', 'npc_arraymaster', 'q_spying_eye', 15,
    { type: 'collect', label: '擊敗蝕靈蟾，奪回陣樞石', targets: ['mob_spirit_toad'], count: 1 }, TOAD_SPAWN,
    { exp: 270, adena: 500, items: [['item_scroll_armor', 1]] },
    { offer: '北邊的靈草一夜全枯了。請找紀玄樞傳送到幽冥洞口，查明洞中噬石聲。', active: '陣樞石正遭蝕靈蟾啃食。擊敗牠後，把陣樞石帶回給紀玄樞。', done: '陣樞歸位，護山大陣復明。戴上初霞玉佩，往東去妖霧林吧。' }),
]);

export const QUEST_BY_ID = Object.freeze(Object.fromEntries(QUESTS.map(def => [def.id, def])));
