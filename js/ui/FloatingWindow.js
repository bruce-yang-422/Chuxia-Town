// 可拖曳浮動視窗的共用基底。

import { h, button } from './dom.js';

export const EDGE = 12;
const GRAB_MARGIN = 40;
const HEADER_HEIGHT = 28;

export class FloatingWindow {
  /** position(width, height) 回傳首次開啟的 { left, top }。 */
  constructor(ui, { id, title, width, position }) {
    this.ui = ui;
    this.id = id;
    this.position = position;
    this.isOpen = false;
    this.placed = false;
    this.titleEl = h('span', { text: title });
    this.body = h('div', { class: 'window-body' });
    const header = h('header', { class: 'window-header' }, this.titleEl,
      button('×', () => ui.windows.close(id), { class: 'window-close', 'aria-label': '關閉' }));
    this.el = h('section', { id: `win-${id}`, class: 'floating-window lineage-panel', style: `width:${width}px`, hidden: true, 'aria-label': title },
      header, this.body);
    this.el.addEventListener('mousedown', () => ui.windows.focus(id));
    header.addEventListener('mousedown', (e) => this.#startDrag(e));
  }

  /** 子類別覆寫：依目前狀態更新內容。 */
  render() {}

  place() {
    if (!this.placed) {
      const { left, top } = this.position(this.el.offsetWidth, this.el.offsetHeight);
      this.placed = true;
      this.moveTo(left, Math.max(EDGE, top));
    } else {
      this.moveTo(this.el.offsetLeft, this.el.offsetTop);
    }
  }

  /** 標題列至少保留 40px 在畫面內。 */
  moveTo(left, top) {
    const width = this.el.offsetWidth;
    const x = Math.max(GRAB_MARGIN - width, Math.min(left, window.innerWidth - GRAB_MARGIN));
    const y = Math.max(0, Math.min(top, window.innerHeight - HEADER_HEIGHT));
    this.el.style.left = `${Math.round(x)}px`;
    this.el.style.top = `${Math.round(y)}px`;
  }

  #startDrag(e) {
    if (e.button !== 0 || e.target.closest('button')) return;
    e.preventDefault();
    const dx = e.clientX - this.el.offsetLeft;
    const dy = e.clientY - this.el.offsetTop;
    const move = (ev) => this.moveTo(ev.clientX - dx, ev.clientY - dy);
    const stop = () => {
      window.removeEventListener('mousemove', move, true);
      window.removeEventListener('mouseup', stop, true);
      window.removeEventListener('blur', stop);
    };
    window.addEventListener('mousemove', move, true);
    window.addEventListener('mouseup', stop, true);
    window.addEventListener('blur', stop);
  }
}
