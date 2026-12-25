// 全螢幕彈窗：標題創角、死亡、通關、操作說明、系統選單與通用確認框。

import { h, button, fmt, fmtDuration, icon } from './dom.js';

const DEFAULT_NAME = '亞丁勇者';
const MAX_NAME = 12;
const DEATH_DELAY_MS = 900;

// 能力條為 1～5 的相對值，對應 code_artifact.md 4.2 的職業定位
const CLASS_CARDS = [
  { id: 'knight', role: '高血高防的前排劍士', bars: { 體力: 5, 攻速: 3, 射程: 1 } },
  { id: 'elf', role: '遠程拉打的風箏射手', bars: { 體力: 3, 攻速: 4, 射程: 5 } },
  { id: 'mage', role: '以火球橫掃怪群的施法者', bars: { 體力: 2, 攻速: 2, 射程: 5 } },
];

const HELP_ROWS = [
  ['左鍵', '移動／攻擊／對話／撿取，按住地面持續移動'],
  ['滾輪', '在遊戲畫面放大或縮小視角'],
  ['1～8（F5～F10）', '使用快捷列，按住可連續喝水'],
  ['Space', '攻擊最近的怪物'],
  ['F', '撿取腳邊物品'],
  ['I・E・C・K', '背包・裝備・屬性・技能'],
  ['M・H', '放大小地圖・操作說明'],
  ['ESC', '取消強化、關閉視窗、開啟系統選單'],
];

export class ModalUI {
  #ui;
  #layer = document.getElementById('modal-layer');
  #stack = []; // { id, el, closable, pauses, onClose, returnFocus }
  #deathTimer = 0;

  constructor(ui) {
    this.#ui = ui;
    ui.bus.on('player:died', (payload) => {
      document.documentElement.classList.add('is-dead');
      this.closeAll();
      this.#deathTimer = setTimeout(() => this.#showDeath(payload), DEATH_DELAY_MS);
    });
    ui.bus.on('victory:triggered', ({ statsLog }) => this.#showVictory(statsLog));
  }

  get isOpen() { return this.#stack.length > 0; }

  /** 是否有需要暫停世界的彈窗。 */
  get pausesGame() { return this.#stack.some((m) => m.pauses); }

  open({ id, title, content, className = '', closable = true, pauses = true, onClose = null }) {
    this.close(id);
    this.#ui.tooltip.hide();
    const panel = h('div', { class: `modal-panel lineage-panel ${className}`, role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
      h('h2', { class: 'modal-title', text: title }), ...content);
    this.#push({ id, el: h('div', { class: 'modal-backdrop' }, panel), closable, pauses, onClose });
  }

  #push(modal) {
    modal.returnFocus = document.activeElement;
    this.#stack.push(modal);
    this.#layer.append(modal.el);
    modal.el.querySelector('[data-autofocus]')?.focus();
  }

  close(id) {
    const index = this.#stack.findIndex((m) => m.id === id);
    if (index < 0) return;
    const [modal] = this.#stack.splice(index, 1);
    modal.el.remove();
    if (modal.returnFocus?.isConnected) modal.returnFocus.focus();
    modal.onClose?.();
  }

  /** ESC：只關閉可關閉的最上層。 */
  closeTop() {
    const top = this.#stack.at(-1);
    if (top?.closable) this.close(top.id);
  }

  closeAll() {
    clearTimeout(this.#deathTimer);
    for (const { id } of [...this.#stack]) this.close(id);
  }

  /** 回傳 Promise<{ ok, checked }>；以任何方式關閉都視為取消。 */
  confirm({ id, title, body, okText = '確定', danger = false, checkbox = null }) {
    return new Promise((resolve) => {
      let result = { ok: false, checked: false };
      const box = checkbox && h('input', { type: 'checkbox' });
      const accept = () => {
        result = { ok: true, checked: Boolean(box?.checked) };
        this.close(id);
      };
      this.open({
        id,
        title,
        className: danger ? 'modal-confirm danger' : 'modal-confirm',
        onClose: () => resolve(result),
        content: [
          ...body,
          box && h('label', { class: 'check-row' }, box, h('span', { text: checkbox })),
          h('div', { class: 'button-row center' },
            button(okText, accept, { class: `lineage-btn ${danger ? 'danger' : 'primary'}` }),
            // 預設焦點放在取消，避免連按 Enter 直接爆裝
            button('取消', () => this.close(id), { 'data-autofocus': true })),
        ].filter(Boolean),
      });
    });
  }

  // ---- 標題與創角 ----

  showTitle() {
    this.closeAll();
    document.documentElement.classList.remove('is-dead');
    const info = this.#ui.world.getSaveInfo();
    const logo = this.#ui.assets.getSrc('ui', 'ui_logo');
    const content = h('div', { class: 'title-content' });
    const screen = h('div', { class: 'title-screen' },
      logo
        ? h('img', { class: 'title-logo', src: logo, alt: '隱藏之谷 Hidden Valley' })
        : h('h1', { class: 'title-text' }, '隱藏之谷', h('small', { text: 'HIDDEN VALLEY' })),
      content);
    this.#push({ id: 'title', el: screen, closable: false, pauses: true });

    if (info.status === 'ok') content.replaceChildren(this.#continueCard(info.summary, content));
    else content.replaceChildren(this.#createPanel(info));
  }

  #portrait(classId) {
    const src = this.#ui.assets.getSrc('ui', `ui_portrait_${classId}`);
    const name = this.#ui.data.classes.get(classId)?.name ?? '';
    return h('div', { class: 'portrait' }, src
      ? h('img', { src, alt: name })
      : h('span', { class: `portrait-fallback class-${classId}`, text: name.slice(0, 1) }));
  }

  #continueCard(summary, content) {
    const message = h('p', { class: 'text-danger', role: 'alert' });
    const resume = () => {
      const player = this.#ui.world.continueGame();
      if (player) this.#ui.session.start({ isNew: false, player });
      else message.textContent = '無法讀取這份存檔，請建立新角色。';
    };
    return h('div', { class: 'lineage-panel save-card' },
      h('div', { class: 'save-summary' }, this.#portrait(summary.classId),
        h('div', {},
          h('strong', { class: 'text-gold', text: summary.name }),
          h('div', { text: `${this.#ui.data.classes.get(summary.classId)?.name ?? ''}　Lv.${summary.level}` }),
          h('div', { class: 'muted num', text: `${summary.zoneName}・${fmt(summary.adena)} 天幣` }))),
      message,
      button('繼續冒險', resume, { class: 'lineage-btn primary wide large', 'data-autofocus': true }),
      button('建立新角色', () => {
        content.replaceChildren(this.#createPanel({ status: 'ok' }, () => this.showTitle()));
      }, { class: 'lineage-btn wide' }));
  }

  #createPanel({ status }, onBack = null) {
    let classId = CLASS_CARDS[0].id;
    const cards = CLASS_CARDS.map((card) => this.#classCard(card, () => select(card.id)));
    const select = (id) => {
      classId = id;
      cards.forEach((el) => {
        const on = el.dataset.classId === id;
        el.classList.toggle('active', on);
        el.setAttribute('aria-pressed', String(on));
      });
    };
    select(classId);

    const input = h('input', { type: 'text', maxlength: MAX_NAME, value: DEFAULT_NAME, id: 'char-name', autocomplete: 'off' });
    const submit = async (e) => {
      e.preventDefault();
      const name = input.value.trim() || DEFAULT_NAME;
      if (status === 'ok') {
        const { ok } = await this.confirm({
          id: 'overwrite', title: '覆蓋舊存檔', danger: true, okText: '覆蓋並開始',
          body: [h('p', { text: '建立新角色會覆蓋現有的冒險進度，確定要繼續嗎？' })],
        });
        if (!ok) return;
      }
      this.#ui.session.start({ isNew: true, player: this.#ui.world.newGame({ name, classId }) });
    };

    return h('form', { class: 'lineage-panel create-panel', onSubmit: submit },
      status === 'corrupt' && h('p', { class: 'notice', text: '先前的存檔無法讀取，已保留一份備份。請建立新角色繼續冒險。' }),
      h('div', { class: 'name-row' }, h('label', { for: 'char-name', text: '角色名稱' }), input),
      h('div', { class: 'class-cards' }, ...cards),
      h('div', { class: 'button-row center' },
        h('button', { type: 'submit', class: 'lineage-btn primary large', text: '踏入隱藏之谷' }),
        onBack && button('返回', onBack)));
  }

  #classCard({ id, role, bars }, onSelect) {
    const def = this.#ui.data.classes.get(id);
    return h('button', { type: 'button', class: 'class-card', dataset: { classId: id }, onClick: onSelect },
      this.#portrait(id),
      h('strong', { text: def?.name ?? id }),
      h('span', { class: 'muted', text: role }),
      ...Object.entries(bars).map(([label, value]) => h('span', { class: 'ability' },
        h('span', { text: label }),
        h('span', { class: 'ability-track' }, h('span', { class: 'ability-fill', style: `width:${value * 20}%` })))),
      h('span', { class: 'class-skills' }, ...this.#ui.data.skillsOf(id).map((s) => icon(this.#ui.assets, s.id, s.name))));
  }

  // ---- 死亡 ----

  #showDeath({ killerName, expLost }) {
    this.open({
      id: 'death',
      title: '你已經倒下了',
      className: 'danger modal-death',
      closable: false,
      pauses: false,
      content: [
        killerName && h('p', { text: `擊倒你的是：${killerName}` }),
        expLost > 0 && h('p', { class: 'text-danger num', text: `損失經驗值 ${fmt(expLost)}（當前等級的 5%）` }),
        h('p', { class: 'muted', text: '不會降級，裝備與天幣都還在。' }),
        button('返回中央村莊復活', () => {
          this.close('death');
          document.documentElement.classList.remove('is-dead');
          this.#ui.input.revive();
          this.#ui.world.respawn();
        }, { class: 'lineage-btn primary wide large', 'data-autofocus': true }),
      ].filter(Boolean),
    });
  }

  // ---- 通關 ----

  #showVictory(log) {
    const honors = [
      (log.itemsBroken ?? 0) >= 3 && '鋼鐵心臟衝裝王',
      log.deaths === 0 && '不死戰神',
      log.playTimeSec < 35 * 60 && '速通劍聖',
    ].filter(Boolean);
    const rows = [
      ['通關耗時', fmtDuration(log.playTimeSec)],
      ['等級', `Lv.${this.#ui.state.vitals.level}`],
      ['最高強化', `+${log.maxEnchantReached ?? 0}`],
      ['擊殺怪物', fmt(log.monstersKilled)],
      ['爆裝次數', fmt(log.itemsBroken)],
      ['累積獲得天幣', fmt(log.adenaEarned)],
    ];
    this.open({
      id: 'victory',
      title: '隱藏之谷的守護者',
      className: 'modal-victory',
      content: [
        h('div', { class: 'victory-emblem' }, icon(this.#ui.assets, 'item_guardian_emblem', '徽章')),
        h('div', { class: 'honors' }, ...(honors.length ? honors : ['隱藏之谷勇者']).map((text) => h('span', { text }))),
        ...rows.map(([label, value]) => h('div', { class: 'stat-row' }, h('span', { text: label }), h('span', { class: 'num', text: value }))),
        h('div', { class: 'button-row center' },
          button('繼續探索（挑戰全套 +9）', () => this.close('victory'), { class: 'lineage-btn primary', 'data-autofocus': true }),
          button('返回標題開新職業', () => this.#leave())),
      ],
    });
  }

  #leave() {
    this.#ui.world.saveNow();
    this.#ui.session.toTitle();
  }

  // ---- 說明與系統選單 ----

  showHelp() {
    this.open({
      id: 'help',
      title: '操作說明',
      className: 'modal-help',
      content: [
        ...HELP_ROWS.map(([key, text]) => h('div', { class: 'help-row' }, h('kbd', { text: key }), h('span', { text }))),
        h('hr'),
        h('p', { text: '雙擊武卷或防卷，再點選裝備即可強化。武器 +6、防具 +4 以內必定成功，超過後失敗會讓裝備永久消失。' }),
        h('p', { text: '在商店開啟時，右鍵點背包物品可以直接賣出。' }),
        h('div', { class: 'button-row center' }, button('關閉', () => this.close('help'), { 'data-autofocus': true })),
      ],
    });
  }

  closeHelp() {
    this.close('help');
  }

  showSystemMenu() {
    const { world, settings, bus } = this.#ui;
    const muteLabel = () => `全部靜音：${settings.muted ? '開' : '關'}`;
    const bgmLabel = () => `背景音樂：${settings.musicEnabled ? '開' : '關'}`;
    const mute = button(muteLabel(), () => {
      settings.toggleMuted();
      mute.textContent = muteLabel();
    }, { class: 'lineage-btn wide' });
    const bgmBtn = button(bgmLabel(), () => {
      settings.toggleMusic();
      if (settings.musicEnabled) world.unlockAudio();
      bgmBtn.textContent = bgmLabel();
    }, { class: 'lineage-btn wide' });

    const info = world.getMusicInfo?.() ?? { title: '隱藏之谷序曲', subtitle: '自動切換', manualTrackId: null, tracks: [] };
    const nowPlaying = h('div', { class: 'audio-now-playing', text: `♪ ${info.title}（${info.subtitle}）` });
    const unsubTrack = bus.on('music:change', (next) => {
      nowPlaying.textContent = `♪ ${next.title}（${next.subtitle}）`;
    });

    const sliderRow = (label, value, onInput) => {
      const pct = h('span', { class: 'num muted', text: `${Math.round(value * 100)}%` });
      const range = h('input', {
        type: 'range', min: '0', max: '100', value: String(Math.round(value * 100)),
        class: 'audio-slider',
        onInput: (e) => {
          const v = Number(e.target.value) / 100;
          pct.textContent = `${e.target.value}%`;
          onInput(v);
        },
      });
      return h('label', { class: 'audio-row' }, h('span', { text: label }), range, pct);
    };

    const trackSelect = h('select', {
      class: 'audio-select',
      onChange: (e) => {
        world.setManualTrack?.(e.target.value || null);
        if (settings.musicEnabled && !settings.muted) world.unlockAudio();
      },
    },
      h('option', { value: '', text: '自動切換（依區域與戰鬥）' }),
      ...(info.tracks ?? []).map((t) => h('option', { value: t.id, text: `${t.title} — ${t.subtitle}` })));
    trackSelect.value = info.manualTrackId ?? '';

    const save = button('立即存檔', () => {
      world.saveNow();
      save.textContent = this.#ui.state.save?.ok === false ? '存檔失敗' : '已存檔';
    }, { class: 'lineage-btn wide' });

    this.open({
      id: 'system',
      title: '系統選單',
      className: 'modal-system',
      onClose: () => { if (typeof unsubTrack === 'function') unsubTrack(); },
      content: [
        button('繼續遊戲', () => this.close('system'), { class: 'lineage-btn primary wide', 'data-autofocus': true }),
        save,
        h('div', { class: 'audio-box' },
          nowPlaying,
          bgmBtn,
          sliderRow('音樂音量', settings.musicVolume, (v) => settings.setMusicVolume(v)),
          sliderRow('音效音量', settings.sfxVolume, (v) => settings.setSfxVolume(v)),
          h('label', { class: 'audio-track-row' }, h('span', { class: 'muted', text: '曲目試聽' }), trackSelect),
          mute),
        button('操作說明', () => this.showHelp(), { class: 'lineage-btn wide' }),
        button('存檔並回到標題', () => this.#leave(), { class: 'lineage-btn wide' }),
      ],
    });
  }
}
