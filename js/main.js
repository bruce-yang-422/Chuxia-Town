// 啟動流程、UI 組裝與主迴圈。邏輯層介面見 AGENTS.md。

import { EventBus } from './core/EventBus.js';
import { AssetManager } from './core/AssetManager.js';
import { InputHandler } from './core/InputHandler.js';
import { ITEMS } from './data/items.js';
import { SKILLS } from './data/skills.js';
import { CLASSES } from './data/classes.js';
import { MONSTERS } from './data/monsters.js';
import { NPCS } from './data/npcs.js';
import { createGameWorld } from './systems/GameWorld.js';
import { GameData } from './ui/GameData.js';
import { UiState } from './ui/UiState.js';
import { TooltipUI } from './ui/TooltipUI.js';
import { DragUI } from './ui/DragUI.js';
import { EnchantUI } from './ui/EnchantUI.js';
import { createActions } from './ui/actions.js';
import { WindowManager } from './ui/WindowUI.js';
import { ModalUI } from './ui/ModalUI.js';
import { HudUI } from './ui/HudUI.js';
import { MinimapUI } from './ui/MinimapUI.js';

const MAX_DT = 0.05;
const RESIZE_THROTTLE_MS = 100;
const COOLDOWN_INTERVAL = 0.1;
const MUTE_KEY = 'hv_ui_muted';
const BGM_ON_KEY = 'hv_ui_bgm_on';
const BGM_VOL_KEY = 'hv_ui_bgm_vol';
const SFX_VOL_KEY = 'hv_ui_sfx_vol';
const UI_LAYERS = ['hud-layer', 'window-layer', 'modal-layer'];
const ISOLATED_EVENTS = ['mousedown', 'mouseup', 'click', 'dblclick', 'wheel', 'contextmenu'];

/** localStorage 可能被瀏覽器停用；音量與靜音偏好存不了也不影響遊玩。 */
function createSettings(ui) {
  let muted = false;
  let musicEnabled = true;
  let musicVolume = 0.42;
  let sfxVolume = 0.85;
  try {
    muted = localStorage.getItem(MUTE_KEY) === '1';
    if (localStorage.getItem(BGM_ON_KEY) !== null) musicEnabled = localStorage.getItem(BGM_ON_KEY) !== '0';
    const savedBgm = Number(localStorage.getItem(BGM_VOL_KEY));
    if (Number.isFinite(savedBgm) && localStorage.getItem(BGM_VOL_KEY) !== null) musicVolume = Math.max(0, Math.min(1, savedBgm));
    const savedSfx = Number(localStorage.getItem(SFX_VOL_KEY));
    if (Number.isFinite(savedSfx) && localStorage.getItem(SFX_VOL_KEY) !== null) sfxVolume = Math.max(0, Math.min(1, savedSfx));
  } catch { /* 使用預設值 */ }
  const savePref = (k, v) => { try { localStorage.setItem(k, String(v)); } catch { /* 僅本次有效 */ } };
  const apply = () => {
    ui.world.setMuted(muted);
    ui.world.setMusicEnabled?.(musicEnabled);
    ui.world.setMusicVolume?.(musicVolume);
    ui.world.setSfxVolume?.(sfxVolume);
    ui.minimap.setMuted(muted);
  };
  return {
    get muted() { return muted; },
    get musicEnabled() { return musicEnabled; },
    get musicVolume() { return musicVolume; },
    get sfxVolume() { return sfxVolume; },
    apply,
    toggleMuted() {
      muted = !muted;
      savePref(MUTE_KEY, muted ? '1' : '0');
      apply();
    },
    toggleMusic() {
      musicEnabled = !musicEnabled;
      savePref(BGM_ON_KEY, musicEnabled ? '1' : '0');
      apply();
    },
    setMusicVolume(vol) {
      musicVolume = Math.max(0, Math.min(1, Number(vol) || 0));
      savePref(BGM_VOL_KEY, musicVolume.toFixed(2));
      ui.world.setMusicVolume?.(musicVolume);
    },
    setSfxVolume(vol) {
      sfxVolume = Math.max(0, Math.min(1, Number(vol) || 0));
      savePref(SFX_VOL_KEY, sfxVolume.toFixed(2));
      ui.world.setSfxVolume?.(sfxVolume);
    },
  };
}

function isolateUiEvents() {
  for (const id of UI_LAYERS) {
    const layer = document.getElementById(id);
    for (const type of ISOLATED_EVENTS) layer.addEventListener(type, (e) => e.stopPropagation());
  }
  // HUD 按鈕點完即失焦，避免之後按 Space / Enter 重複觸發
  for (const id of ['hud-layer', 'window-layer']) {
    document.getElementById(id).addEventListener('click', (e) => e.target.closest('button')?.blur());
  }
}

function createUi(world) {
  const root = document.documentElement;
  let running = false;

  // 建構順序即事件訂閱順序：UiState 必須最先，其他元件才讀得到新值
  const data = new GameData({ items: ITEMS, skills: SKILLS, classes: CLASSES, monsters: MONSTERS, npcs: NPCS });
  const ui = { bus: EventBus, assets: AssetManager, world, data, isRunning: () => running };
  ui.state = new UiState(EventBus);
  ui.tooltip = new TooltipUI();
  ui.actions = createActions(ui);
  ui.drag = new DragUI((payload, target) => ui.actions.drop(payload, target));
  ui.modal = new ModalUI(ui);
  ui.enchant = new EnchantUI(ui);
  ui.windows = new WindowManager(ui);
  ui.hud = new HudUI(ui);
  ui.settings = createSettings(ui);
  ui.minimap = new MinimapUI(ui);

  ui.session = {
    start({ isNew, player }) {
      ui.modal.closeAll();
      root.classList.remove('is-dead', 'low-hp');
      root.classList.add('in-game');
      running = true;
      ui.state.begin(player);
      ui.hud.begin();
      EventBus.emit('game:started', { isNew, player });
      EventBus.emit('log:push', {
        type: 'info',
        text: isNew ? `歡迎來到隱藏之谷，${player.name}。` : `歡迎回來，${player.name}。`,
      });
      if (isNew) {
        EventBus.emit('log:push', { type: 'exp', text: '從南門走出村莊，先找稻草人練習吧。按 H 查看操作說明。' });
      }
    },
    toTitle() {
      running = false;
      root.classList.remove('in-game', 'low-hp');
      ui.enchant.cancel();
      ui.windows.closeAll();
      world.stop();
      ui.modal.showTitle();
    },
  };
  return ui;
}

function startLoop(ui, canvas) {
  const ctx = canvas.getContext('2d');
  const reported = new Set();
  let last = performance.now();
  let cooldownTimer = 0;

  const resize = () => {
    ui.windows.clampAll();
    ui.minimap.resize();
  };
  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    resizeTimer ||= setTimeout(() => {
      resizeTimer = 0;
      resize();
    }, RESIZE_THROTTLE_MS);
  });
  resize();

  const step = (now, dt) => {
    ui.input.update(dt);
    if (!ui.isRunning()) return;
    if (!ui.modal.pausesGame) ui.world.update(dt);
    ui.world.render(ctx, window.innerWidth, window.innerHeight,
      Math.min(2, Math.max(1, window.devicePixelRatio || 1)));
    ui.minimap.draw(now);
    cooldownTimer += dt;
    if (cooldownTimer >= COOLDOWN_INTERVAL) {
      cooldownTimer = 0;
      ui.hud.updateCooldowns();
    }
  };

  const frame = (now) => {
    requestAnimationFrame(frame);
    const dt = Math.min(Math.max(0, now - last) / 1000, MAX_DT);
    last = now;
    try {
      step(now, dt);
    } catch (err) {
      // 同一個錯誤只回報一次，避免每秒 60 筆洗掉 Console
      if (!reported.has(err.message)) {
        reported.add(err.message);
        console.error('[main] 主迴圈錯誤', err);
      }
    }
  };
  requestAnimationFrame(frame);
}

async function boot() {
  const bootScreen = document.getElementById('boot-screen');
  const canvas = document.getElementById('game-canvas');
  try {
    await AssetManager.load();
    const world = createGameWorld({ bus: EventBus, assets: AssetManager, canvas });
    const ui = createUi(world);
    ui.input = new InputHandler(canvas, ui);
    ui.settings.apply();
    isolateUiEvents();
    window.addEventListener('pointerdown', () => world.unlockAudio(), { capture: true, once: true });
    startLoop(ui, canvas);
    ui.modal.showTitle();
    bootScreen.remove();
  } catch (err) {
    console.error('[main] 啟動失敗', err);
    document.getElementById('boot-message').textContent = `遊戲無法啟動：${err.message}`;
  }
}

boot();
