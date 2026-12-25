// 輸入狀態機：滑鼠懸停 / 點擊 / 長按走位、鍵盤熱鍵、游標切換。

export const MODE = Object.freeze({
  NORMAL: 'MODE_NORMAL',
  MODAL_LOCK: 'MODE_MODAL_LOCK',
  TARGET_ENCHANT: 'MODE_TARGET_ENCHANT',
  DRAG_ITEM: 'MODE_DRAG_ITEM',
});

const HOLD_MOVE_DELAY = 0.2;
const HOLD_MOVE_INTERVAL = 0.1;
const HOTKEY_REPEAT = 0.45;

const CURSOR_BY_KIND = {
  monster: 'attack', npc: 'talk', item: 'pickup', ground: 'default', blocked: 'blocked',
};

const WINDOW_KEYS = {
  KeyI: 'inventory', KeyE: 'equipment', KeyC: 'character', KeyK: 'skills',
};

const isTextField = (el) => el instanceof HTMLTextAreaElement
  || (el instanceof HTMLInputElement && el.type !== 'checkbox');

/** 熱鍵格索引；非熱鍵為 -1。使用 e.code，中文輸入法開啟時仍有效。 */
function hotbarIndexOf(code) {
  const digit = /^(?:Digit|Numpad)([1-8])$/.exec(code);
  if (digit) return Number(digit[1]) - 1;
  const fn = /^F([5-9]|10)$/.exec(code);
  return fn ? Number(fn[1]) - 5 : -1;
}

export class InputHandler {
  #canvas;
  #ui;
  #pointer = { x: 0, y: 0, overCanvas: false };
  #hold = null;      // { elapsed, moved }
  #heldKey = null;   // { code, index, elapsed }
  #dead = false;

  constructor(canvas, ui) {
    this.#canvas = canvas;
    this.#ui = ui;

    // window 監聽一律使用 capture：UI 容器會 stopPropagation，冒泡階段收不到
    window.addEventListener('mousemove', (e) => this.#onMouseMove(e), true);
    window.addEventListener('mouseup', (e) => { if (e.button === 0) this.#releaseHold(); }, true);
    window.addEventListener('contextmenu', (e) => this.#onContextMenu(e), true);
    window.addEventListener('keydown', (e) => this.#onKeyDown(e), true);
    window.addEventListener('keyup', (e) => {
      if (this.#heldKey?.code === e.code) this.#heldKey = null;
    }, true);
    window.addEventListener('blur', () => this.releaseAll());
    document.documentElement.addEventListener('mouseleave', () => { this.#pointer.overCanvas = false; });
    canvas.addEventListener('mousedown', (e) => this.#onCanvasMouseDown(e));
    canvas.addEventListener('wheel', (e) => {
      if (this.mode !== MODE.NORMAL || e.ctrlKey || e.deltaY === 0) return;
      e.preventDefault();
      const multiplier = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 120 : 1;
      ui.world.zoomCamera(e.deltaY * multiplier);
    }, { passive: false });

    ui.bus.on('player:died', () => { this.#dead = true; this.releaseAll(); });
    ui.bus.on('game:started', () => { this.#dead = false; });
  }

  get mode() {
    const { modal, enchant, drag } = this.#ui;
    if (this.#dead || modal.isOpen || !this.#ui.isRunning()) return MODE.MODAL_LOCK;
    if (enchant.active) return MODE.TARGET_ENCHANT;
    if (drag.active) return MODE.DRAG_ITEM;
    return MODE.NORMAL;
  }

  /** 復活後解除鎖定。 */
  revive() {
    this.#dead = false;
  }

  releaseAll() {
    this.#releaseHold();
    this.#heldKey = null;
    this.#ui.drag.cancel();
  }

  /** 每幀呼叫：鏡頭移動時滑鼠靜止也要更新懸停目標。 */
  update(dt) {
    const mode = this.mode;
    this.#updateHover(mode);
    if (mode !== MODE.NORMAL) this.#releaseHold();
    this.#updateHoldMove(dt);

    if (mode === MODE.MODAL_LOCK) this.#heldKey = null;
    const key = this.#heldKey;
    if (key) {
      key.elapsed += dt;
      if (key.elapsed >= HOTKEY_REPEAT) {
        key.elapsed -= HOTKEY_REPEAT;
        this.#ui.actions.triggerHotbar(key.index);
      }
    }
  }

  // ---- 滑鼠 ----

  #resolveHover() {
    const { x, y } = this.#pointer;
    const hits = this.#ui.world.hitsAt(x, y);
    if (hits.monster) return { kind: 'monster', id: hits.monster.id };
    if (hits.npc) return { kind: 'npc', id: hits.npc.id };
    if (hits.item) return { kind: 'item', id: hits.item.id };
    if (!hits.tile) return { kind: 'blocked' };
    return { kind: hits.tile.walkable ? 'ground' : 'blocked', x: hits.tile.x, y: hits.tile.y };
  }

  #updateHover(mode) {
    const active = this.#pointer.overCanvas && mode === MODE.NORMAL;
    const hover = active ? this.#resolveHover() : null;
    if (this.#ui.isRunning()) this.#ui.world.setHover(hover);
    const cursor = CURSOR_BY_KIND[hover?.kind] ?? 'default';
    if (this.#canvas.dataset.cursor !== cursor) this.#canvas.dataset.cursor = cursor;
  }

  #onMouseMove(e) {
    this.#pointer.x = e.clientX;
    this.#pointer.y = e.clientY;
    this.#pointer.overCanvas = e.target === this.#canvas;
  }

  #onCanvasMouseDown(e) {
    this.#onMouseMove(e);
    if (this.mode !== MODE.NORMAL) return;
    const { world } = this.#ui;
    const hover = this.#resolveHover();

    if (e.button === 2) {
      if (hover.kind === 'monster') world.inspect(hover.id);
      return;
    }
    if (e.button !== 0) return;

    switch (hover.kind) {
      case 'monster': world.attack(hover.id); break;
      case 'npc': world.interact(hover.id); break;
      case 'item': world.pickup(hover.id); break;
      case 'ground': world.moveTo(hover.x, hover.y); break;
      default: break;
    }
    if (hover.kind === 'ground' || hover.kind === 'blocked') {
      this.#hold = { elapsed: HOLD_MOVE_INTERVAL - HOLD_MOVE_DELAY, moved: false };
    }
  }

  #updateHoldMove(dt) {
    const hold = this.#hold;
    if (!hold) return;
    hold.elapsed += dt;
    if (hold.elapsed < HOLD_MOVE_INTERVAL) return;
    hold.elapsed = 0;
    hold.moved = true;
    this.#ui.world.moveToward(this.#pointer.x, this.#pointer.y);
  }

  #releaseHold() {
    if (this.#hold?.moved) this.#ui.world.stopMove();
    this.#hold = null;
  }

  #onContextMenu(e) {
    if (isTextField(e.target)) return;
    e.preventDefault();
    if (this.#ui.enchant.active) {
      e.stopPropagation(); // 右鍵只取消強化，不可同時觸發格子的右鍵功能
      this.#ui.enchant.cancel();
    }
  }

  // ---- 鍵盤 ----

  #onKeyDown(e) {
    const hotbarIndex = hotbarIndexOf(e.code);
    const plain = !e.ctrlKey && !e.altKey && !e.metaKey;
    if (plain && this.#ui.isRunning() && /^F\d+$/.test(e.code) && hotbarIndex >= 0) e.preventDefault();

    if (isTextField(document.activeElement)) {
      if (e.code === 'Escape' && !e.isComposing) document.activeElement.blur();
      return;
    }
    if (!plain) return;

    if (e.code === 'Escape') {
      e.preventDefault();
      if (!e.repeat) this.#onEscape();
      return;
    }

    const mode = this.mode;
    if (mode === MODE.MODAL_LOCK) {
      if (e.code === 'KeyH' && !e.repeat) this.#ui.modal.closeHelp();
      return;
    }

    if (hotbarIndex >= 0) {
      if (e.repeat) return;
      this.#heldKey = { code: e.code, index: hotbarIndex, elapsed: 0 };
      this.#ui.actions.triggerHotbar(hotbarIndex);
      return;
    }

    if (e.code === 'Space') e.preventDefault(); // 避免觸發仍有焦點的按鈕
    if (e.repeat) return;

    if (WINDOW_KEYS[e.code]) {
      this.#ui.windows.toggle(WINDOW_KEYS[e.code]);
    } else if (e.code === 'KeyM') {
      this.#ui.minimap.toggleSize();
    } else if (e.code === 'KeyH') {
      this.#ui.modal.showHelp();
    } else if (mode === MODE.NORMAL && e.code === 'KeyF') {
      this.#ui.world.pickupNearest();
    } else if (mode === MODE.NORMAL && e.code === 'Space') {
      this.#ui.world.targetNearest();
    }
  }

  #onEscape() {
    const { enchant, modal, windows, drag } = this.#ui;
    if (!this.#ui.isRunning()) { modal.closeTop(); return; }
    if (drag.active) { drag.cancel(); return; }
    if (enchant.active) { enchant.cancel(); return; }
    if (modal.isOpen) { modal.closeTop(); return; }
    if (this.#dead) return;
    if (windows.closeTop()) return;
    modal.showSystemMenu();
  }
}
