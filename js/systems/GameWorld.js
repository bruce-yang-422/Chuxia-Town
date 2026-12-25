import { MAP, VILLAGE_SPAWN, TOAD_LANDING, TRAINING_DUMMY, isBossArea } from '../data/mapData.js';
import { ITEMS } from '../data/items.js';
import { MAX_LEVEL, realmOf } from '../data/classes.js';
import { SKILLS, skillForClass } from '../data/skills.js';
import { NPCS } from '../data/npcs.js';
import { clamp, distance, randInt } from '../core/IsoMath.js';
import { findPath } from '../core/Pathfinding.js';
import SaveManager, { SaveSlotMismatchError } from '../core/SaveManager.js';
import Camera from '../core/Camera.js';
import AudioSynth from '../core/AudioSynth.js';
import Player, { createGmPlayer, createStatsLog } from '../entities/Player.js';
import Monster from '../entities/Monster.js';
import NPC from '../entities/NPC.js';
import GroundItem from '../entities/GroundItem.js';
import CombatSystem, { physicalReduction } from './CombatSystem.js';
import InventorySystem from './InventorySystem.js';
import EnchantSystem from './EnchantSystem.js';
import Renderer from './Renderer.js';
import { QuestSystem } from './QuestSystem.js';

const POLYMORPHS = { knight: 'poly_death_knight', elf: 'poly_dark_elf', mage: 'poly_archmage' };

// main.js owns input, modal pause, game:started and requestAnimationFrame.
// Supply the EventBus and call start/continueGame, then update with seconds and draw using Renderer.
export class GameWorld {
  player = null;
  activeNpc = null;
  command = null;
  selected = null;
  hovered = null;
  vitalsTimer = 0;
  nextEntityId = 0;

  constructor({ bus, assets, canvas, camera = new Camera(), map = MAP, random = Math.random,
    storage, saveManager } = {}) {
    Object.assign(this, { bus, assets, camera, map, random });
    if (camera) camera.heightAt = map.heightAt;
    this.adventureSave = saveManager ?? new SaveManager(bus, storage);
    this.gmSave = new SaveManager(bus, storage ?? saveManager?.storage, { gm: true });
    this.audio = new AudioSynth(bus);
    this.renderer = canvas ? new Renderer(canvas, { assets, camera, map }) : null;
    this.combat = new CombatSystem(this);
    this.quests = new QuestSystem(this);
    this.inventory = new InventorySystem(this);
    this.enchantSystem = new EnchantSystem(this);
    bus?.on('enchant:mode', mode => { if (!mode.active) this.enchantSystem.selection = null; });
    bus?.on('game:started', () => {
      if (!this.player) return;
      this.announceState();
      const player = this.player;
      if (!player.alive) queueMicrotask(() => {
        if (player === this.player && !player.alive) this.emit('player:died', { killerName: '未知', expLost: 0 });
      });
    });
    this.resetScene();
  }

  resetScene() {
    this.monsters = this.map.spawns.map(spawn => new Monster(spawn));
    this.npcs = Object.values(NPCS).map(npc => new NPC(npc));
    this.drops = [];
    this.projectiles = [];
    this.effects = [];
    this.texts = [];
    this.moveMarker = null;
    this.heldMove = false;
    this.activeNpc = null;
    this.command = null;
    this.selected = null;
    this.hovered = null;
    this.nextEntityId = 0;
    this.zoneSnapshot = null;
    this.regionCapShown = false;
    this.vitalsSnapshot = '';
    this.buffsSnapshot = '';
    this.targetSnapshot = '';
    this.vitalsTimer = 0;
    if (this.renderer) this.renderer.hover = null;
  }

  emit(name, payload) { this.bus?.emit(name, payload); }
  log(type, text) { this.emit('log:push', { type, text }); }
  sound(soundId) { this.emit('sound:play', { soundId }); }
  fail(text) { this.log('danger', text); return false; }
  get saveManager() { return this.player?.isGM ? this.gmSave : this.adventureSave; }
  save() { return this.saveManager.save(this.player); }
  saveNow() { return this.save(); }
  resetSave() { return this.saveManager.reset(); }
  exportSave() { return this.saveManager.exportJSON(this.player); }

  getSaveInfo() {
    const save = this.adventureSave.load();
    if (!save) return { status: this.adventureSave.lastError === 'corrupt' ? 'corrupt' : 'none' };
    const { name, classId, gender, level, position, adena } = save.player;
    const { zoneName } = this.map.getZone(position.x, position.y);
    return { status: 'ok', summary: { name, classId, gender, level, realm: realmOf(level).label, zoneName, adena, savedAt: save.savedAt } };
  }

  newGame({ name, gender } = {}) {
    this.activate(new Player({ name, gender }));
    this.save();
    return this.getPlayer();
  }

  continueGame(data = this.adventureSave.load()) {
    if (!data) return null;
    this.activate(Player.fromSave(data));
    return this.getPlayer();
  }

  enterGm() {
    const save = this.gmSave.load();
    if (save) return { player: this.continueGame(save), isNew: false };
    if (this.gmSave.lastError === 'storage') return null;
    const player = createGmPlayer();
    if (!this.gmSave.save(player)) return null;
    this.activate(player);
    return { player: this.getPlayer(), isNew: true };
  }

  importSave(raw) {
    try {
      const save = this.saveManager.importJSON(raw);
      if (!save) return { ok: false, error: '無法寫入瀏覽器存檔。' };
      this.continueGame(save);
      return { ok: true };
    } catch (error) {
      if (error instanceof SaveSlotMismatchError) {
        return { ok: false, error: '存檔屬於另一種角色，請回標題切換角色後再匯入。' };
      }
      return { ok: false, error: '存檔內容或版本不符，請選擇有效的初霞鎮存檔。' };
    }
  }

  activate(player) {
    this.enchantSystem.cancel();
    this.enchantSystem.skipConfirmation = false;
    this.resetScene();
    this.player = player;
    this.saveManager.elapsed = 0;
    this.camera?.follow(player, 0, true);
    this.announceState();
    return player;
  }

  announceState() {
    this.inventory.notify();
    this.emit('hotbar:update', { hotbar: [...this.player.hotbar] });
    this.emit('save:updated', { savedAt: this.saveManager.savedAt, ok: this.saveManager.lastError !== 'storage' });
    this.publish(true);
    this.quests.notify();
  }

  stop() {
    this.enchantSystem.cancel();
    this.player = null;
    this.resetScene();
    this.audio.setScene('title');
  }

  render(ctx, width, height, density = 1) {
    if (!this.renderer && ctx?.canvas) this.renderer = new Renderer(ctx.canvas, { assets: this.assets, camera: this.camera });
    if (!this.renderer) return;
    if (width !== this.renderer.cssWidth || height !== this.renderer.cssHeight || density !== this.renderer.scale) {
      this.renderer.resize(width, height, density);
    }
    this.renderer.draw(this);
  }

  zoomCamera(delta) { return this.renderer?.zoomBy(delta); }

  getPlayer() {
    const { player } = this;
    if (!player) return null;
    const { weapon, weaponBonusDamage, totalStats, stats, bonuses, freeStatPoints, classId, name, gender } = player;
    const start = (weapon?.dmgMin ?? 1) + weaponBonusDamage;
    const end = (weapon?.dmgMax ?? 3) + weaponBonusDamage;
    const melee = Math.floor(totalStats.str * 0.5);
    const ranged = Math.floor(totalStats.dex * 0.5);
    const statDamage = Math.floor(totalStats[player.weaponStyle.stat] * 0.5);
    const weaponMultiplier = (player.dmgType === 'magic' ? player.magicMultiplier : 1) * (player.weaponStyle.damageFactor ?? 1);
    return { ...player.getVitals(), name, classId, gender, freeStatPoints, stats: { ...stats },
      bonusStats: Object.fromEntries(Object.keys(stats).map(key => [key, totalStats[key] - stats[key]])),
      jadePendant: player.quests.completed.includes('q_cave'),
      weaponType: weapon?.weaponType, dmgType: player.dmgType, attackRange: player.attackRange, attackInterval: player.attackInterval,
      derived: { ac: player.ac, dmgReduction: physicalReduction(player.ac), magicResist: player.magicResist, meleeMin: start + melee,
        meleeMax: end + melee, rangedMin: start + ranged, rangedMax: end + ranged,
        weaponMin: Math.floor((start + statDamage) * weaponMultiplier),
        weaponMax: Math.floor((end + statDamage) * weaponMultiplier), magicMult: player.magicMultiplier,
        hitPct: Math.floor(totalStats[player.weaponStyle.stat] * (player.dmgType === 'magic' ? 0.5 : 0.8)) + bonuses.hit + player.buffBonus('hit'),
        critPct: 6 + bonuses.crit + (player.weaponStyle.crit ?? 0), hpRegen: player.hpRegen, mpRegen: player.mpRegen },
    };
  }

  getStatsLog() {
    const log = this.player?.statsLog ?? createStatsLog();
    return { ...log, killsById: { ...log.killsById } };
  }

  getTerrain(x, y) {
    const tile = this.map.getTile(x, y);
    if (tile?.tileId === 'tile_water_01') return 'water';
    if (!tile || tile.blocked) return 'blocked';
    if (tile.zone.zoneId === 'training') return 'training';
    if (tile.tileId === 'tile_dirt_path') return 'path';
    return { village: 'village', meadow: 'grass', forest: 'forest', mine: 'rock' }[tile.zone.zoneId];
  }

  getMapInfo() {
    const { width, height, minX = 0, minY = 0, village, training } = this.map;
    return { width, height, minX, minY, village, training };
  }

  getRadar() {
    const player = this.player;
    const target = this.quests.target();
    const [dx, dy] = { se: [1, 0], sw: [0, 1], ne: [0, -1], nw: [-1, 0] }[player?.direction ?? 'se'];
    return {
      player: player && { x: player.x + 0.5, y: player.y + 0.5, dx, dy },
      questTarget: target ? { x: target.x + 0.5, y: target.y + 0.5 } : null,
      npcs: this.npcs.map(npc => ({ x: npc.x + 0.5, y: npc.y + 0.5 })),
      monsters: this.monsters.filter(monster => monster.alive)
        .map(monster => ({ x: monster.x + 0.5, y: monster.y + 0.5, isBoss: monster.isBoss, isTraining: monster.monsterId === TRAINING_DUMMY })),
    };
  }

  hitsAt(sx, sy) {
    const hits = { monster: null, npc: null, item: null, tile: null };
    if (!this.player || !this.renderer) return hits;
    const hit = this.renderer.hitTest(sx, sy, this);
    if (!hit) return hits;
    if (hit.target) hits[hit.kind === 'drop' ? 'item' : hit.kind] = { id: hit.target.id };
    const point = this.renderer.pointerToGrid(sx, sy);
    if (this.map.getTile(point.x, point.y)) hits.tile = { ...point, walkable: this.map.isWalkable(point.x, point.y) };
    return hits;
  }

  setHover(hover) {
    if (!this.renderer || !this.player) return;
    const lookup = { monster: this.monsters, npc: this.npcs, item: this.drops };
    const target = lookup[hover?.kind]?.find(entity => entity.id === hover.id);
    this.renderer.setHover(hover && { ...hover, kind: hover.kind === 'item' ? 'drop' : hover.kind, target }, this);
    this.publishTarget();
  }

  get target() {
    if (this.hovered?.alive) return this.hovered;
    return this.selected?.alive ? this.selected : null;
  }

  setHovered(target) { this.hovered = target instanceof Monster && target.alive ? target : null; }
  inspect(target) {
    if (typeof target === 'string') target = this.monsters.find(monster => monster.id === target);
    if (!(target instanceof Monster) || !target.alive) return false;
    this.stopCommand();
    this.selected = target;
    return true;
  }

  canMonsterFightAt(monster, point) {
    if (!this.map.isBossArea) return true;
    return Boolean(monster.isBoss || monster.owner) === this.map.isBossArea(Math.round(point.x), Math.round(point.y));
  }

  isMonsterWalkable(x, y, monster) {
    if (monster && !this.canMonsterFightAt(monster, { x, y })) return false;
    return this.map.isWalkable(x, y) && (this.map.isWildEncounterTile?.(x, y) ??
      this.map.getZone(x, y).zoneType !== 'safe');
  }

  pathTo(entity, target, radius = 0, { monster = false, accepts } = {}) {
    const walkable = (x, y) => monster ? this.isMonsterWalkable(x, y, entity) : this.map.isWalkable(x, y);
    return findPath(entity.navigationStart, target, walkable, { radius, accepts,
      maxNodes: monster ? 600 : this.map.width * this.map.height });
  }

  nearbyWalkable(center, radius, monster) {
    const cells = [];
    const cx = Math.round(center.x);
    const cy = Math.round(center.y);
    for (let y = cy - radius; y <= cy + radius; y++) {
      for (let x = cx - radius; x <= cx + radius; x++) {
        if (distance({ x, y }, center) > radius + 0.001 || !this.map.isWalkable(x, y)) continue;
        if (!monster || this.isMonsterWalkable(x, y, monster)) cells.push({ x, y });
      }
    }
    return cells;
  }

  hasLineOfSight(from, to) {
    let x = Math.round(from.x);
    let y = Math.round(from.y);
    const endX = Math.round(to.x);
    const endY = Math.round(to.y);
    const nx = Math.abs(endX - x);
    const ny = Math.abs(endY - y);
    const sx = Math.sign(endX - x);
    const sy = Math.sign(endY - y);
    let ix = 0;
    let iy = 0;
    while (ix < nx || iy < ny) {
      const edge = (1 + ix * 2) * ny - (1 + iy * 2) * nx;
      if (edge === 0) {
        if (!this.map.isWalkable(x + sx, y) || !this.map.isWalkable(x, y + sy)) return false;
        x += sx;
        y += sy;
        ix++;
        iy++;
      } else if (edge < 0) {
        x += sx;
        ix++;
      } else {
        y += sy;
        iy++;
      }
      if ((x !== endX || y !== endY) && !this.map.isWalkable(x, y)) return false;
    }
    return true;
  }

  moveTo(x, y, { nearest = true, marker = true } = {}) {
    if (!this.player?.alive || this.player.stunned || !Number.isFinite(x) || !Number.isFinite(y)) return false;
    const point = { x: Math.round(x), y: Math.round(y) };
    let goal = point;
    let path = this.pathTo(this.player, goal);
    if (path === null && nearest) {
      point.x = clamp(point.x, this.map.minX ?? 0, this.map.maxX ?? this.map.width - 1);
      point.y = clamp(point.y, this.map.minY ?? 0, this.map.maxY ?? this.map.height - 1);
      const alternatives = this.nearbyWalkable(point, 8)
        .sort((a, b) => distance(a, point) - distance(b, point) || distance(a, this.player) - distance(b, this.player));
      for (const candidate of alternatives.slice(0, 10)) {
        path = this.pathTo(this.player, candidate);
        if (path !== null) {
          goal = candidate;
          break;
        }
      }
    }
    if (path === null) return false;
    this.closeNpc();
    this.command = null;
    this.selected = null;
    this.heldMove = false;
    this.player.setPath(path);
    if (marker) this.moveMarker = { ...goal, age: 0, duration: 0.55 };
    return true;
  }

  moveToward(x, y) {
    if (!this.renderer) return false;
    const tile = this.renderer.pointerToGrid(x, y);
    const wasHeld = this.heldMove;
    const moved = this.moveTo(tile.x, tile.y, { marker: false });
    this.heldMove = wasHeld || moved;
    return moved;
  }

  stopMove() {
    if (this.heldMove) this.player?.setPath([]);
    this.heldMove = false;
  }

  stopCommand() {
    this.command = null;
    this.player?.stop();
  }

  attack(target) {
    if (typeof target === 'string') target = this.monsters.find(monster => monster.id === target);
    if (!this.player?.alive || this.player.stunned || !target?.alive || !this.monsters.includes(target)) return false;
    this.closeNpc();
    this.selected = target;
    this.command = { type: 'attack', target, timer: 0 };
    return true;
  }

  targetNearest() {
    if (!this.player?.alive) return false;
    const inView = target => this.renderer ? this.renderer.inView(this.renderer.toScreen(target), 25) :
      distance(this.player, target) <= 12;
    const candidates = this.monsters.filter(target => this.combat.canFight(target) && inView(target) &&
      (this.player.level < 15 || target.monsterId !== TRAINING_DUMMY));
    candidates.sort((a, b) => distance(a, this.player) - distance(b, this.player));
    return candidates.length ? this.attack(candidates[0]) : false;
  }

  interact(npc) {
    if (typeof npc === 'string') npc = this.npcs.find(entity => entity.id === npc);
    if (!this.player?.alive || this.player.stunned || !this.npcs.includes(npc)) return false;
    this.closeNpc();
    this.selected = null;
    this.command = { type: 'npc', target: npc, timer: 0 };
    return true;
  }

  pickup(drop) {
    if (typeof drop === 'string') drop = this.drops.find(item => item.id === drop);
    if (!this.player?.alive || this.player.stunned || !this.drops.includes(drop)) return false;
    this.closeNpc();
    this.selected = null;
    this.command = { type: 'pickup', target: drop, timer: 0 };
    return true;
  }

  pickupNearest() {
    if (!this.player?.alive || this.player.stunned) return false;
    const candidates = this.drops.filter(drop => distance(drop, this.player) <= drop.interactionRange);
    candidates.sort((a, b) => distance(a, this.player) - distance(b, this.player));
    return candidates.length ? this.collectDrop(candidates[0]) : false;
  }

  collectDrop(drop) {
    const { player } = this;
    if (!player.alive || player.stunned || !this.drops.includes(drop) ||
        distance(drop, player) > drop.interactionRange) return false;
    if (!this.inventory.add(drop.itemId, drop.qty, { notify: false })) return this.fail('儲物袋空間已滿，無法撿取。');
    this.drops.splice(this.drops.indexOf(drop), 1);
    const firstVictory = drop.itemId === 'item_guardian_emblem' && player.statsLog.victoryAt === null;
    if (firstVictory) player.statsLog.victoryAt = player.statsLog.playTimeSec;
    this.inventory.notify();
    this.log('loot', '獲得 ' + drop.name + ' ×' + drop.qty + '。');
    this.sound('sfx_pickup');
    if (firstVictory) {
      this.save();
      this.emit('victory:triggered', { statsLog: this.getStatsLog() });
    }
    return true;
  }

  openNpc(npc) {
    if (!this.player.alive || distance(npc, this.player) > npc.interactionRange) return false;
    this.enchantSystem.cancel();
    this.closeNpc();
    this.activeNpc = npc;
    this.player.face(npc);
    if (!npc.stationaryProp) npc.face(this.player);
    this.quests.onTalk(npc.id);
    const quest = this.quests.dialogue(npc);
    const payload = { npcId: npc.id, type: quest ? 'quest' : npc.type, quest };
    if (npc.type === 'shop') payload.shopItems = [...npc.data.shopItems];
    this.emit('npc:open', payload);
    return true;
  }

  getAdvice() {
    const { player } = this;
    if (!player) return '踏入初霞鎮後，先找葉迎舟說幾句話。';
    if (player.hp < player.maxHp * 0.45) return '氣血偏低，先服回春丹或回丹堂找蘇問芷。';
    if (isBossArea(player.x, player.y)) return '紅圈是骨鎚碎地，橙圈是斷骨重擊。先走出預警圈，骨將氣血低於三成時會狂化。';
    const task = this.getQuest().quest;
    if (task) return task.name + '：' + task.label + '（' + task.progress + ' / ' + task.count + '）。';
    if (player.dmgType === 'ranged' && player.weaponStyle.usesArrow && !this.inventory.quantity('item_arrow_silver')) {
      return '破邪箭用完了，向賈掌櫃補充，或改用暗器和近戰兵器。';
    }
    if (player.weapon?.weaponType === 'staff' && player.classId !== 'mage') {
      return '尚未學會御使法杖。試試你帶著的劍、槍或弓，打起來會順手些。';
    }
    if (this.quests.next && player.level >= this.quests.next.minLevel) {
      return '找' + NPCS[this.quests.next.giver].name + '接取「' + this.quests.next.name + '」。';
    }
    if (player.level < 15) return '從南門探索靈藥外野，換上找到的護具，再去挑戰窺靈妖瞳。';
    if (player.level < 35) return '從東門進妖霧林。多備幾顆回春丹，並挑一件趁手兵器祭煉。';
    return '備妥歸宗符，向西北方的幽冥礦墟前進。看到幽冥骨將腳下紅圈時，記得先退開。';
  }

  getQuest() { return this.quests.snapshot(); }
  getQuestMarker(npcId) { return this.quests.marker(npcId); }
  acceptQuest(id) { return this.quests.accept(id); }
  completeQuest(id) { return this.quests.complete(id); }

  isTalkingTo(npcId) {
    return Boolean(this.player?.alive && this.activeNpc?.id === npcId &&
      distance(this.activeNpc, this.player) <= this.activeNpc.interactionRange);
  }

  useTeleporter() {
    if (!this.isTalkingTo('npc_arraymaster') || this.quests.dialogue(this.activeNpc)?.state === 'ready') return false;
    if (this.player.level < 15) return this.fail('煉氣 Lv.15 起可以啟動幽冥洞口的傳送陣。');
    if (!this.map.isWalkable(TOAD_LANDING.x, TOAD_LANDING.y)) return false;
    this.closeNpc();
    this.stopCommand();
    this.setHover(null);
    this.selected = null;
    this.player.teleport(TOAD_LANDING.x, TOAD_LANDING.y);
    this.camera.follow(this.player, 0, true);
    this.effect('vfx_teleport', this.player, 0.55);
    this.sound('sfx_teleport');
    this.log('info', '陣法送你抵達幽冥洞口。');
    this.publish(true);
    this.save();
    return true;
  }

  closeNpc() {
    if (this.activeNpc) this.activeNpc.direction = this.activeNpc.data.direction;
    this.activeNpc = null;
  }

  healAtNpc() {
    if (!this.player?.alive || this.activeNpc?.type !== 'healer') return false;
    this.player.removeBuff('debuff_poison');
    this.player.removeBuff('debuff_slow');
    this.restore(this.player.maxHp, this.player.maxMp);
    this.effect('vfx_heal', this.player, 0.55, { follow: true });
    this.sound('sfx_potion');
    return true;
  }

  updateCommand(dt) {
    const { player, command } = this;
    if (!command || !player.alive || player.stunned) return;
    const { type, target } = command;
    if ((type === 'attack' && (!target.alive || target.invulnerable)) ||
        (type === 'pickup' && !this.drops.includes(target))) {
      this.stopCommand();
      return;
    }
    const attack = type === 'attack';
    const range = attack ? player.attackRange : target.interactionRange;
    const accepts = attack ? point => this.hasLineOfSight(point, target) &&
      this.combat.canFightFrom(point, target) : undefined;
    const combatAllowed = !attack || this.combat.canFight(target);
    if (combatAllowed && distance(player, target) <= range && (!accepts || accepts(player))) {
      if (attack) {
        player.stop();
        this.combat.attack(target);
      } else {
        this.stopCommand();
        if (type === 'npc') this.openNpc(target);
        else this.collectDrop(target);
      }
      return;
    }
    command.timer -= dt;
    if (command.timer > 0) return;
    command.timer = attack ? 0.25 : 0.4;
    const goal = Math.max(1, range - 0.05);
    const path = this.pathTo(player, target, goal, { accepts });
    if (path === null) {
      this.stopCommand();
      this.fail('無法抵達目標。');
    } else {
      player.setPath(path);
    }
  }

  useHotbar(index) {
    const id = this.player?.hotbar[index];
    return id ? this.useItem(id) : false;
  }

  useItem(reference, { polymorph } = {}) {
    const { player, inventory } = this;
    if (!player?.alive || player.stunned || typeof reference !== 'string') return false;
    if (Object.hasOwn(SKILLS, reference)) return this.combat.cast(reference);
    const entry = inventory.find(reference) ?? player.inventory.find(item => item?.itemId === reference);
    if (!entry) {
      const item = Object.hasOwn(ITEMS, reference) ? ITEMS[reference] : null;
      return item ? this.fail(item.name + ' 已經用完了。') : false;
    }
    const item = ITEMS[entry.itemId];
    if (item.slot) return inventory.equip(entry.uid);
    if (item.targetType) return this.enchantSystem.begin(entry.uid);
    if (item.category !== 'potion' && item.category !== 'scroll') return false;
    if (item.allowedClasses && !item.allowedClasses.includes(player.classId)) return this.fail('你的職業無法使用這件物品。');
    const cooldownKey = item.hp ? 'healthPotion' : item.cooldownGroup ?? item.id;
    if (player.cooldowns.has(cooldownKey)) return false;
    if (item.spell) {
      const target = this.selected?.alive ? this.selected : this.target;
      if (!this.combat.useTalisman(item, target)) return false;
      player.cooldowns.set(cooldownKey, item.cooldown);
      if (item.cooldownGroup) player.attackTalismanDuration = item.cooldown;
      inventory.remove(entry.uid, 1);
      return true;
    }
    let destination;
    if (item.teleport === 'random') {
      if (this.map.getZone(player.x, player.y).zoneType === 'combat') {
        return this.fail('妖獸禁地無法使用縮地符。');
      }
      const candidates = this.map.cells.filter(cell => !cell.blocked && !isBossArea(cell.x, cell.y) &&
        !this.monsters.some(monster => monster.alive && Math.round(monster.x) === cell.x && Math.round(monster.y) === cell.y));
      if (!candidates.length) return this.fail('找不到可傳送的位置。');
      destination = candidates[randInt(0, candidates.length - 1, this.random)];
    } else if (item.teleport === 'return') {
      destination = VILLAGE_SPAWN;
    }
    inventory.remove(entry.uid, 1, false);
    if (item.cooldown) player.cooldowns.set(cooldownKey, item.cooldown);
    if (item.hp || item.mp) this.restore(item.hp ? randInt(...item.hp, this.random) : 0, item.mp ?? 0);
    if (item.removeBuff) player.removeBuff(item.removeBuff);
    if (item.buff) player.addBuff(item.buff);
    if (item.buff === 'buff_polymorph') {
      player.polymorphSprite = polymorph === POLYMORPHS[player.classId] ? polymorph : POLYMORPHS.knight;
      this.effect('vfx_polymorph', player, 0.65, { follow: true });
    }
    if (item.category === 'potion') this.sound('sfx_potion');
    if (destination) {
      this.closeNpc();
      this.stopCommand();
      this.selected = null;
      this.hovered = null;
      player.teleport(destination.x, destination.y);
      this.camera?.follow(player, 0, true);
      this.effect('vfx_teleport', player, 0.55);
    }
    inventory.notify();
    return true;
  }

  getCooldown(id) {
    const item = Object.hasOwn(ITEMS, id) ? ITEMS[id] : null;
    const key = item?.hp ? 'healthPotion' : item?.cooldownGroup ?? id;
    const remaining = this.player?.cooldowns.get(key) ?? 0;
    const total = item?.cooldownGroup && remaining ? this.player.attackTalismanDuration :
      skillForClass(id, this.player?.classId)?.cooldownSec ?? item?.cooldown ?? 0;
    return { remaining, total };
  }

  equip(uid) { return this.player ? this.inventory.equip(uid) : false; }
  unequip(slot) { return this.player ? this.inventory.unequip(slot) : false; }
  sortInventory() { if (this.player) this.inventory.sort(); }
  moveInventory(uid, index) {
    if (!this.player || typeof uid !== 'string') return false;
    return this.inventory.swap(this.player.inventory.findIndex(entry => entry?.uid === uid), index);
  }
  setHotbar(index, id) { return this.player ? this.inventory.setHotbar(index, id ?? '') : false; }
  swapHotbar(first, second) { return this.player ? this.inventory.swapHotbar(first, second) : false; }
  castSkill(id) { return this.combat.cast(id, this.selected?.alive ? this.selected : this.target); }
  getEnchantChance(scrollUid, target) {
    if (!this.player) return 0;
    return this.enchantSystem.preview(target?.uid ?? target?.slot, scrollUid)?.chance ?? 0;
  }
  enchant(scrollUid, target) {
    if (!this.player) return false;
    const result = this.enchantSystem.apply(target?.uid ?? target?.slot, { confirmed: true, scrollUid });
    return result ?? this.fail('這個符籙無法用在該物品上。');
  }
  buy(itemId, qty = 1) {
    return this.activeNpc?.type === 'shop' ? this.inventory.buy(this.activeNpc.id, itemId, qty) :
      this.fail('請先與商店商人交談。');
  }
  sell(uid, qty = 1) {
    return this.activeNpc?.type === 'shop' ? this.inventory.sell(this.activeNpc.id, uid, qty, { confirmed: true }) :
      this.fail('請先與商店商人交談。');
  }
  getSellPrice(uid) { return this.player ? this.inventory.sellPrice(uid) : 0; }
  unlockAudio() { return this.audio.unlock(); }
  setMuted(muted) { return this.audio.setMuted(muted); }
  setMusicEnabled(enabled) { return this.audio.setMusicEnabled(enabled); }
  setMusicVolume(vol) { return this.audio.setMusicVolume(vol); }
  setSfxVolume(vol) { return this.audio.setSfxVolume(vol); }
  setManualTrack(trackId) { return this.audio.setManualTrack(trackId); }
  getMusicInfo() { return this.audio.getMusicInfo(); }

  allocateStat(id) {
    if (!this.player?.allocateStat(id)) return false;
    this.inventory.notify();
    return true;
  }

  restore(hp = 0, mp = 0) {
    this.showRestore(this.player.heal(hp, mp));
  }

  showRestore(restored) {
    if (!restored) return;
    const { hp, mp } = restored;
    if (hp > 0) this.floatText(this.player, '+' + hp, '#44ff66');
    if (mp > 0) this.floatText(this.player, '+' + mp, '#4da6ff');
  }

  showHit(target, result, source, { skill = false, poison = false } = {}) {
    this.emit('combat:hit', { targetId: target.id, ...result, source });
    if (!poison) this.audio.noteCombat({ isBoss: Boolean(target.isBoss) });
    const { dmg, isCrit, isMiss } = result;
    const color = isMiss ? '#aaaaaa' : poison ? '#c266ff' :
      source === 'monster' ? '#ff4444' : isCrit || skill ? '#ffd700' : '#ffffff';
    this.floatText(target, isMiss ? 'MISS' : String(dmg), color, isCrit || skill);
    if (!isMiss && !poison) this.sound('sfx_hit');
  }

  effect(assetId, entity, duration, { follow = false, loop = false } = {}) {
    this.effects.push({ assetId, x: entity.x, y: entity.y, entity: follow ? entity : null, age: 0, duration, loop });
  }

  floatText(entity, text, color, large = false) {
    this.texts.push({ x: entity.x, y: entity.y, offset: Math.random() * 20 - 10, text, color, large,
      age: 0, duration: 0.85, height: entity.isBoss ? 96 : 48 });
  }

  playerDied(killerName) {
    const expLost = this.player.die();
    this.stopCommand();
    this.enchantSystem.cancel();
    this.closeNpc();
    this.selected = null;
    this.hovered = null;
    this.sound('sfx_death');
    this.log('danger', '你已經倒下了，損失 ' + expLost + ' 點修為。');
    this.emit('player:died', { killerName, expLost });
    this.save();
  }

  respawn() {
    if (!this.player?.respawn()) return false;
    this.camera?.follow(this.player, 0, true);
    this.effect('vfx_teleport', this.player, 0.55);
    this.audio.setDead(false);
    this.save();
    return true;
  }

  giveExperience(amount) {
    const { player } = this;
    const wasCapped = player.level >= MAX_LEVEL;
    if (!wasCapped && amount > 0) this.log('exp', '獲得 ' + amount + ' 點修為。');
    const levels = player.gainExperience(amount);
    for (const level of levels) {
      this.emit('player:levelup', level);
      if (level.stageUp) {
        this.effect('vfx_level_up', player, 0.8, { follow: true });
        this.sound('sfx_levelup');
        this.log('exp', '晉升' + realmOf(level.newLevel).label + '，氣血與靈力已補滿。');
      } else {
        this.floatText(player, 'Lv.' + level.newLevel, '#d7d998');
      }
    }
    if (levels.length) {
      if (player.level === MAX_LEVEL) this.log('info', '已習得凝元擊與破陣波。按 K 開啟技能面板。');
      this.quests.notify();
      this.save();
    }
    if (player.level >= MAX_LEVEL && !this.regionCapShown) {
      this.regionCapShown = true;
      this.log('info', '初霞鎮靈氣稀薄，已無法再助你精進。');
    }
    return levels;
  }

  killMonster(monster) {
    monster.die();
    if (this.command?.target === monster) this.stopCommand();
    const { player, random } = this;
    const { data } = monster;
    player.statsLog.monstersKilled++;
    const kills = player.statsLog.killsById;
    kills[data.id] = (kills[data.id] ?? 0) + 1;
    if (data.isBoss) {
      player.statsLog.bossKilled++;
      this.audio.clearBossCombat();
      this.dismissSummons(monster);
    }
    if (monster.owner) return;
    player.lawful = clamp(player.lawful + data.lawful, 0, 32767);
    if (data.id === TRAINING_DUMMY && player.level >= 15) {
      this.log('info', '演武草人已經無法提供修為，請前往妖霧林。');
    } else {
      this.giveExperience(data.exp);
    }
    this.quests.onKill(data.id);
    const drops = data.drops
      .filter(drop => drop.chance === 1 || random() < drop.chance)
      .map(drop => [drop.itemId, randInt(drop.qtyMin, drop.qtyMax, random)]);
    drops.unshift(['item_adena', randInt(data.adenaMin, data.adenaMax, random)]);
    if (data.guaranteedChoice) drops.push([data.guaranteedChoice[randInt(0, data.guaranteedChoice.length - 1, random)], 1]);
    const origin = { x: Math.round(monster.x), y: Math.round(monster.y) };
    const spots = this.nearbyWalkable(origin, 1).filter(spot => {
      const zone = this.map.getZone(spot.x, spot.y);
      return data.id === TRAINING_DUMMY ? zone.zoneId === 'training' : zone.zoneType !== 'safe';
    });
    for (let i = 0; i < drops.length; i++) {
      const [itemId, qty] = drops[i];
      const spot = spots.length ? spots[i % spots.length] : origin;
      const x = spot.x + ((i * 11) % 13 - 6) * 0.025;
      const y = spot.y + ((i * 7) % 13 - 6) * 0.025;
      this.drops.push(new GroundItem({ id: 'loot_' + this.nextEntityId++, itemId, qty, x, y }));
    }
    if (drops.some(([itemId]) => ITEMS[itemId].rare)) this.sound('sfx_drop_rare');
  }

  summonSkeletons(boss) {
    const spots = this.nearbyWalkable(boss.navigationStart, 2, boss)
      .filter(spot => distance(spot, boss) >= 1 && distance(spot, this.player) > 0.6)
      .sort((a, b) => distance(a, boss) - distance(b, boss));
    for (const spot of spots.slice(0, boss.data.summon.count)) {
      const monster = new Monster({ ...spot, id: 'summon_' + this.nextEntityId++, monsterId: 'mob_skeleton', owner: boss });
      monster.triggered = true;
      this.monsters.push(monster);
    }
    this.log('boss', '[幽冥骨將] 誰敢擅闖幽冥礦墟！醒來吧，我的部下！');
  }

  dismissSummons(boss) {
    for (const monster of this.monsters) {
      if (monster.owner === boss && monster.alive) monster.die();
    }
  }

  publish(force = false) {
    const { player } = this;
    const zone = this.map.getZone(player.x, player.y);
    if (force || this.zoneSnapshot !== zone.zoneId) {
      this.zoneSnapshot = zone.zoneId;
      this.emit('player:zone', { zoneId: zone.zoneId, zoneName: zone.zoneName, zoneType: zone.zoneType });
    }
    const buffs = player.getBuffs();
    const buffSnapshot = JSON.stringify(buffs);
    if (force || buffSnapshot !== this.buffsSnapshot) {
      this.buffsSnapshot = buffSnapshot;
      this.emit('player:buffs', { buffs });
    }
    if (force || this.vitalsTimer >= 0.1) {
      this.vitalsTimer = force ? 0 : this.vitalsTimer % 0.1;
      const vitals = player.getVitals();
      const snapshot = JSON.stringify(vitals);
      if (force || snapshot !== this.vitalsSnapshot) {
        this.vitalsSnapshot = snapshot;
        this.emit('player:vitals', vitals);
      }
    }
    this.publishTarget(force);
  }

  publishTarget(force = false) {
    const target = this.target?.getTarget() ?? null;
    if (target?.chargingSkill) target.chargingSkill.remainingSec = Math.ceil(target.chargingSkill.remainingSec * 10) / 10;
    const snapshot = JSON.stringify(target);
    if (force || snapshot !== this.targetSnapshot) {
      this.targetSnapshot = snapshot;
      this.emit('combat:target', { target });
    }
  }

  update(dt) {
    if (!this.player || !Number.isFinite(dt) || dt <= 0) return;
    dt = Math.min(dt, 0.05);
    const { player } = this;
    this.updateCommand(dt);
    const safe = this.map.getZone(player.x, player.y).zoneType === 'safe';
    this.showRestore(player.update(dt, safe, source => this.combat.damagePlayer(source ?? '中毒',
      { dmg: 6, isCrit: false, isMiss: false }, { poison: true })));
    for (const npc of this.npcs) npc.update(dt);
    let bossEngaged = false;
    for (const monster of this.monsters) {
      monster.update(dt, this);
      if (monster.isBoss && monster.alive && (monster.state === 'CHASE' || monster.state === 'ATTACK')) {
        bossEngaged = true;
      }
    }
    if (bossEngaged) this.audio.noteCombat({ isBoss: true, holdSec: 6 });
    this.monsters = this.monsters.filter(monster => !monster.owner || monster.alive || monster.deadTime < 2);
    for (const projectile of this.projectiles) projectile.update(dt);
    this.projectiles = this.projectiles.filter(projectile => !projectile.done);
    for (const drop of this.drops) drop.update(dt);
    this.drops = this.drops.filter(drop => !drop.expired);
    if (player.alive && !player.stunned) {
      for (const drop of [...this.drops]) {
        if (drop.itemId === 'item_adena' && distance(drop, player) <= 0.85) this.collectDrop(drop);
      }
    }
    for (const group of [this.effects, this.texts]) {
      for (const entry of group) entry.age += dt;
      for (let i = group.length - 1; i >= 0; i--) if (group[i].age >= group[i].duration) group.splice(i, 1);
    }
    if (this.moveMarker && (this.moveMarker.age += dt) >= this.moveMarker.duration) this.moveMarker = null;
    this.camera?.update(dt, player);
    this.saveManager.update(dt, player);
    this.vitalsTimer += dt;
    this.publish();
  }
}

export function createGameWorld(options) {
  return new GameWorld(options);
}

export default GameWorld;
