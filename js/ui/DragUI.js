// 拖曳儲物袋物品 / 技能 / 熱鍵。放置目標以 data-drop="hotbar:3" 或 data-drop="inv:12" 標示。

const THRESHOLD = 4;

export class DragUI {
  #ghost = document.getElementById('drag-ghost');
  #onDrop;
  #pending = null;

  constructor(onDrop) {
    this.#onDrop = onDrop;
    window.addEventListener('mousemove', (e) => this.#move(e), true);
    window.addEventListener('mouseup', (e) => this.#up(e), true);
  }

  active = false;

  /** 於 mousedown 呼叫；移動超過門檻才真正開始拖曳。 */
  arm(e, payload, iconEl) {
    if (e.button !== 0 || !iconEl) return;
    this.#pending = { payload, iconEl, x: e.clientX, y: e.clientY };
  }

  cancel() {
    this.#pending = null;
    this.active = false;
    this.#ghost.hidden = true;
    document.documentElement.classList.remove('is-dragging');
  }

  #move(e) {
    const pending = this.#pending;
    if (!pending) return;
    if (!this.active) {
      if (Math.hypot(e.clientX - pending.x, e.clientY - pending.y) < THRESHOLD) return;
      this.active = true;
      this.#ghost.replaceChildren(pending.iconEl.cloneNode(true));
      this.#ghost.hidden = false;
      document.documentElement.classList.add('is-dragging');
    }
    e.preventDefault();
    this.#ghost.style.transform = `translate(${e.clientX - 16}px, ${e.clientY - 16}px)`;
  }

  #up(e) {
    if (e.button !== 0 || !this.#pending) return;
    const { payload } = this.#pending;
    const dragged = this.active;
    this.cancel();
    if (!dragged) return;

    // 吃掉拖曳結束後瀏覽器補發的 click，避免誤觸熱鍵
    const swallow = (event) => { event.stopPropagation(); event.preventDefault(); };
    window.addEventListener('click', swallow, { capture: true, once: true });
    setTimeout(() => window.removeEventListener('click', swallow, true), 0);

    const target = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-drop]');
    if (!target) return;
    const [type, index] = target.dataset.drop.split(':');
    this.#onDrop(payload, { type, index: Number(index) });
  }
}
