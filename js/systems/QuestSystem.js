import { QUESTS, QUEST_BY_ID } from '../data/quests.js';
import { NPCS } from '../data/npcs.js';

export class QuestSystem {
  constructor(world) { this.world = world; }
  get player() { return this.world.player; }
  get active() { return this.player?.quests.active; }
  get next() { return this.player ? QUESTS[this.player.quests.completed.length] : undefined; }
  get ready() { return Boolean(this.active && this.active.progress >= QUEST_BY_ID[this.active.id].objective.count); }

  snapshot() {
    const completed = [...(this.player?.quests.completed ?? [])];
    const active = this.active;
    if (!active) return { quest: null, completed };
    const def = QUEST_BY_ID[active.id];
    return { completed, quest: { id: def.id, name: def.name, label: this.ready ? '回報給' + NPCS[def.turnIn].name : def.objective.label,
      state: this.ready ? 'ready' : 'active', progress: active.progress, count: def.objective.count, targetNpc: def.turnIn } };
  }

  target() {
    const def = this.next;
    if (!def || this.player.level < def.minLevel) return null;
    if (!this.active) return NPCS[def.giver];
    return this.ready || def.objective.type === 'talk' ? NPCS[def.turnIn] : def.destination;
  }

  notify() { this.world.emit('quest:update', this.snapshot()); }

  marker(npcId) {
    const def = this.next;
    if (!def || this.player.level < def.minLevel) return null;
    if (!this.active) return npcId === def.giver ? 'available' : null;
    return npcId === def.turnIn ? this.ready ? 'ready' : 'active' : null;
  }

  dialogue(npc) {
    const def = this.next;
    if (!def) return null;
    const id = npc.id;
    if (this.active) {
      if (this.ready && id === def.turnIn) return { id: def.id, name: def.name, text: def.dialogue.done, state: 'ready' };
      if (id === def.giver || (id === def.turnIn && npc.type !== 'teleport')) {
        return { id: def.id, name: def.name, text: def.dialogue.active, state: 'active' };
      }
      return null;
    }
    if (id !== def.giver) return null;
    if (this.player.level < def.minLevel) {
      return { id: def.id, name: def.name, text: '修至 Lv.' + def.minLevel + ' 再來找我。', state: 'locked' };
    }
    return { id: def.id, name: def.name, text: def.dialogue.offer, state: 'available' };
  }

  advance() {
    if (!this.active || this.ready) return;
    this.active.progress++;
    this.notify();
    if (this.ready) this.world.log('info', '任務可回報：' + this.next.name + '。');
    this.world.save();
  }

  onTalk(npcId) {
    if (this.active && this.next.objective.type === 'talk' && this.next.turnIn === npcId) this.advance();
  }

  onKill(monsterId) {
    if (!this.active || !this.next.objective.targets?.includes(monsterId)) return;
    this.advance();
  }

  accept(id) {
    const { world, player, next } = this;
    if (this.active || !next || next.id !== id || player.level < next.minLevel || !world.isTalkingTo(next.giver)) return false;
    player.quests.active = { id, progress: 0 };
    world.log('info', '接取任務：' + next.name + '。');
    this.notify();
    world.save();
    world.openNpc(world.activeNpc);
    return true;
  }

  complete(id) {
    const { world, player, next } = this;
    if (!this.ready || next?.id !== id || !world.isTalkingTo(next.turnIn)) return false;
    const { exp, adena, items } = next.rewards;
    const rewards = adena ? [...items, ['item_adena', adena]] : items;
    if (!world.inventory.canAddBatch(rewards)) return world.fail('請先清理儲物袋。');
    player.quests.completed.push(id);
    player.quests.active = null;
    for (const [itemId, qty] of rewards) world.inventory.add(itemId, qty, { notify: false });
    const jade = id === 'q_cave';
    world.inventory.notify({ refresh: jade });
    world.log('loot', '完成任務：' + next.name + '。' + (jade ? '初霞玉佩護持，氣血上限 +15，靈力上限 +10。' : ''));
    if (jade) world.effect('vfx_teleport', NPCS.npc_arraymaster, 0.75);
    this.notify();
    world.giveExperience(exp);
    world.save();
    world.openNpc(world.activeNpc);
    return true;
  }
}
