// 右下角雷達小地圖、點擊導航與功能按鈕列。

import { h, button } from './dom.js';

const TERRAIN_COLORS = {
  village: '#6e6a63', training: '#826c4c', grass: '#4e6e3a', forest: '#2e452c', rock: '#3b3d42',
  path: '#7c684c', water: '#17324a', blocked: '#26302a',
};

export class MinimapUI {
  #ui;
  #panel = document.getElementById('minimap-panel');
  #canvas = h('canvas', { class: 'minimap-canvas', title: '點擊前往' });
  #terrain = null;
  #map = null;
  #statButton;
  #muteButton;

  constructor(ui) {
    this.#ui = ui;
    this.#canvas.addEventListener('click', (e) => this.#navigate(e));

    const win = (label, id, title) => button(label, () => ui.windows.toggle(id), { title });
    this.#statButton = win('屬', 'character', '角色屬性 (C)');
    this.#muteButton = button('♪', () => ui.settings.toggleMuted(), { title: '音效開關' });
    this.#panel.append(
      h('div', { class: 'minimap-wrap' }, this.#canvas,
        button('⤢', () => this.toggleSize(), { class: 'lineage-btn minimap-zoom', title: '切換大小 (M)' })),
      h('div', { class: 'minimap-buttons' },
        win('包', 'inventory', '儲物袋 (I)'),
        win('裝', 'equipment', '裝備 (E)'),
        this.#statButton,
        win('技', 'skills', '技能 (K)'),
        this.#muteButton,
        button('助', () => ui.modal.showHelp(), { title: '操作說明 (H)' })),
    );

    ui.bus.on('game:started', () => {
      this.#bakeTerrain();
      this.refreshStatDot();
    });
    ui.bus.on('player:levelup', () => this.refreshStatDot());
    this.resize();
  }

  toggleSize() {
    this.#panel.classList.toggle('large');
    this.resize();
  }

  /** 讓點陣尺寸等於實際顯示尺寸。 */
  resize() {
    const size = this.#canvas.clientWidth;
    if (size > 0 && this.#canvas.width !== size) {
      this.#canvas.width = size;
      this.#canvas.height = size;
    }
  }

  refreshStatDot() {
    this.#statButton.classList.toggle('has-points', this.#ui.state.freeStatPoints > 0);
  }

  setMuted(muted) {
    this.#muteButton.classList.toggle('muted', muted);
  }

  #bakeTerrain() {
    this.#map = this.#ui.world.getMapInfo();
    const { width, height, minX, minY } = this.#map;
    this.#terrain = h('canvas', { width, height });
    const ctx = this.#terrain.getContext('2d');
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        ctx.fillStyle = TERRAIN_COLORS[this.#ui.world.getTerrain(x + minX, y + minY)] ?? TERRAIN_COLORS.blocked;
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }

  #navigate(e) {
    if (!this.#map) return;
    const rect = this.#canvas.getBoundingClientRect();
    const { width, height, minX, minY } = this.#map;
    const toGrid = (offset, length, count) => Math.max(0, Math.min(count - 1, Math.floor(offset / length * count)));
    this.#ui.world.moveTo(minX + toGrid(e.clientX - rect.left, rect.width, width),
      minY + toGrid(e.clientY - rect.top, rect.height, height));
  }

  draw(now) {
    if (!this.#terrain) return;
    this.resize();
    const ctx = this.#canvas.getContext('2d');
    const size = this.#canvas.width;
    const { width, height, minX, minY, village, training } = this.#map;
    const kx = size / width;
    const ky = size / height;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.#terrain, 0, 0, size, size);
    ctx.lineWidth = 1;
    const outline = (bounds, color) => {
      if (!bounds) return;
      ctx.strokeStyle = color;
      ctx.strokeRect((bounds.minX - minX) * kx + 0.5, (bounds.minY - minY) * ky + 0.5,
        (bounds.maxX - bounds.minX + 1) * kx - 1, (bounds.maxY - bounds.minY + 1) * ky - 1);
    };
    outline(village, '#4da6ff');
    outline(training, '#e8c77d');

    const dot = (x, y, radius, color) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc((x - minX) * kx, (y - minY) * ky, radius, 0, Math.PI * 2);
      ctx.fill();
    };
    const { player, npcs, monsters, questTarget } = this.#ui.world.getRadar();
    if (!player) return;
    for (const npc of npcs) dot(npc.x, npc.y, 2, '#ffd700');
    for (const mob of monsters) {
      if (mob.isBoss) dot(mob.x, mob.y, 4 + Math.sin(now / 200) * 1.2, '#e040fb');
      else dot(mob.x, mob.y, 1.5, mob.isTraining ? '#ead393' : '#ff4d4d');
    }
    if (questTarget) {
      ctx.strokeStyle = '#ffe299';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc((questTarget.x - minX) * kx, (questTarget.y - minY) * ky, 5, 0, Math.PI * 2);
      ctx.stroke();
    }
    const len = Math.hypot(player.dx, player.dy) || 1;
    dot(player.x, player.y, 3, '#39ff14');
    dot(player.x + (player.dx / len) * (5 / kx), player.y + (player.dy / len) * (5 / ky), 1.3, '#d8ffd0');
  }
}
