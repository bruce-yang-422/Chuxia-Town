// 事件 payload 的最新快照。必須最先訂閱，其他 UI 的處理函式才讀得到更新後的值。

export class UiState {
  constructor(bus) {
    this.reset();
    bus.on('player:vitals', (vitals) => Object.assign(this.vitals, vitals));
    bus.on('player:zone', (zone) => { this.zone = zone; });
    bus.on('player:buffs', ({ buffs }) => { this.buffs = buffs; });
    bus.on('player:levelup', ({ freeStatPoints }) => { this.freeStatPoints = freeStatPoints; });
    bus.on('hotbar:update', ({ hotbar }) => { this.hotbar = hotbar; });
    bus.on('save:updated', (save) => { this.save = save; });
    bus.on('inventory:update', (payload) => {
      this.inventory = payload.inventory;
      this.equipment = payload.equipment;
      this.adena = payload.adena;
      this.usedSlots = payload.usedSlots;
      this.maxSlots = payload.maxSlots;
    });
  }

  reset() {
    this.name = '';
    this.classId = '';
    this.gender = '';
    this.freeStatPoints = 0;
    this.vitals = {};
    this.zone = null;
    this.buffs = [];
    this.inventory = [];
    this.equipment = {};
    this.adena = 0;
    this.usedSlots = 0;
    this.maxSlots = 30;
    this.hotbar = [];
    this.save = null;
  }

  /** 必須在發送 game:started 之前呼叫：邏輯層會在該事件中同步重發完整狀態，之後才重置會把它清掉。 */
  begin(player) {
    this.reset();
    this.name = player.name;
    this.classId = player.classId;
    this.gender = player.gender;
    this.freeStatPoints = player.freeStatPoints;
  }

  entry(uid) {
    return this.inventory.find((item) => item?.uid === uid) ?? null;
  }

  countOf(itemId) {
    return this.inventory.reduce((sum, item) => sum + (item?.itemId === itemId ? item.qty : 0), 0);
  }
}
