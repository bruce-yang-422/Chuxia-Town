// 跨層事件匯流排。事件名稱與 payload 契約見 ai_agent.md 第 4 節。

const KNOWN_EVENTS = new Set([
  'game:started', 'player:vitals', 'player:zone', 'player:buffs', 'player:died', 'player:levelup',
  'combat:target', 'combat:hit', 'inventory:update', 'hotbar:update', 'enchant:mode', 'enchant:result',
  'npc:open', 'quest:update', 'log:push', 'sound:play', 'victory:triggered', 'save:updated',
  'music:change',
]);

const handlers = new Map();
const warned = new Set();

function checkName(name) {
  if (KNOWN_EVENTS.has(name) || warned.has(name)) return;
  warned.add(name);
  console.warn(`[EventBus] 未列入契約的事件：${name}`);
}

export const EventBus = {
  /** 訂閱事件，回傳取消訂閱函式。 */
  on(name, handler) {
    checkName(name);
    if (!handlers.has(name)) handlers.set(name, new Set());
    handlers.get(name).add(handler);
    return () => EventBus.off(name, handler);
  },

  off(name, handler) {
    handlers.get(name)?.delete(handler);
  },

  /** 依訂閱順序同步派送；單一訂閱者出錯不影響其他訂閱者與主迴圈。 */
  emit(name, payload = {}) {
    checkName(name);
    const set = handlers.get(name);
    if (!set) return;
    for (const handler of [...set]) {
      try {
        handler(payload);
      } catch (err) {
        console.error(`[EventBus] ${name} 處理失敗`, err);
      }
    }
  },
};

export default EventBus;
