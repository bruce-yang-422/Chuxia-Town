// 全螢幕彈窗：標題創角、死亡、通關、操作說明、系統選單與通用確認框。

import { h, button, fmt, fmtDuration, icon } from './dom.js';
import { CHARACTER_GENDERS, getAvatarId, MAX_LEVEL } from '../data/classes.js';
import { MAX_ENCHANT } from '../data/items.js';

const DEFAULT_NAME = '初霞散修';
const MAX_NAME = 12;
const DEATH_DELAY_MS = 900;

const HELP_ROWS = [
  ['左鍵', '移動／攻擊／對話／撿取，按住地面持續移動'],
  ['滾輪', '在遊戲畫面放大或縮小視角'],
  ['1～8（F5～F10）', '使用快捷列，按住可連續服丹'],
  ['Space', '攻擊最近的怪物'],
  ['F', '撿取腳邊物品'],
  ['I・E・C・K', '儲物袋・裝備・屬性・技能'],
  ['M・H', '放大小地圖・操作說明'],
  ['ESC', '取消祭煉、關閉視窗、開啟系統選單'],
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
            // 預設焦點放在取消，避免連按 Enter 直接法寶崩碎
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
    const content = h('div', {});
    const screen = h('div', { class: 'title-screen' },
      logo
        ? h('img', { class: 'title-logo', src: logo, alt: '初霞鎮 Chuxia Town' })
        : h('h1', { class: 'title-text' }, '初霞鎮', h('small', { text: 'CHUXIA TOWN' })),
      h('div', { class: 'title-content' }, content, this.#gmEntry()));
    this.#push({ id: 'title', el: screen, closable: false, pauses: true });

    if (info.status === 'ok') content.replaceChildren(this.#continueCard(info.summary, content));
    else content.replaceChildren(this.#createPanel(info));
  }

  #gmEntry() {
    const message = h('p', { class: 'notice', role: 'alert', hidden: true });
    const enter = () => {
      const session = this.#ui.world.enterGm();
      if (session) this.#ui.session.start(session);
      else {
        message.textContent = '無法使用 GM 角色的瀏覽器存檔。';
        message.hidden = false;
      }
    };
    return h('div', {},
      button(`進入 GM 角色・Lv.${MAX_LEVEL}・全套 +${MAX_ENCHANT}`, enter, { class: 'lineage-btn wide' }),
      message);
  }

  #portrait(classId, gender, decorative = false) {
    const src = this.#ui.assets.getSrc('ui', `ui_portrait_${getAvatarId(classId, gender)}`);
    const name = this.#ui.data.classes.get(classId)?.name ?? '';
    return h('div', { class: 'portrait', 'aria-hidden': decorative ? 'true' : null }, src
      ? h('img', { src, alt: decorative ? '' : name })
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
      h('div', { class: 'save-summary' }, this.#portrait(summary.classId, summary.gender),
        h('div', {},
          h('strong', { class: 'text-gold', text: summary.name }),
          h('div', { text: `${this.#ui.data.classes.get(summary.classId)?.name ?? ''}　${summary.realm} Lv.${summary.level}` }),
          h('div', { class: 'muted num', text: `${summary.zoneName}・${fmt(summary.adena)} 靈石` }))),
      message,
      button('繼續冒險', resume, { class: 'lineage-btn primary wide large', 'data-autofocus': true }),
      button('建立新角色', () => {
        content.replaceChildren(this.#createPanel({ status: 'ok' }, () => this.showTitle()));
      }, { class: 'lineage-btn wide' }));
  }

  #createPanel({ status }, onBack = null) {
    const input = h('input', { type: 'text', maxlength: MAX_NAME, value: DEFAULT_NAME, id: 'char-name', autocomplete: 'off' });
    const genderOptions = Object.entries(CHARACTER_GENDERS).map(([gender, label]) =>
      h('label', { class: 'gender-option' },
        h('input', { type: 'radio', name: 'gender', value: gender, checked: gender === 'male' }),
        this.#portrait('novice', gender, true), h('span', { text: label })));
    const submit = async (e) => {
      e.preventDefault();
      const name = input.value.trim() || DEFAULT_NAME;
      const gender = new FormData(e.currentTarget).get('gender');
      if (status === 'ok') {
        const { ok } = await this.confirm({
          id: 'overwrite', title: '覆蓋舊存檔', danger: true, okText: '覆蓋並開始',
          body: [h('p', { text: '建立新角色會覆蓋現有的冒險進度，確定要繼續嗎？' })],
        });
        if (!ok) return;
      }
      this.#ui.session.start({ isNew: true, player: this.#ui.world.newGame({ name, gender }) });
    };

    return h('form', { class: 'lineage-panel create-panel', onSubmit: submit },
      status === 'corrupt' && h('p', { class: 'notice', text: '先前的存檔無法讀取，已保留一份備份。請建立新角色繼續冒險。' }),
      h('div', { class: 'name-row' }, h('label', { for: 'char-name', text: '道號' }), input),
      h('fieldset', { class: 'gender-picker' },
        h('legend', { text: '性別' }), h('div', { class: 'gender-options' }, genderOptions)),
      h('p', { class: 'novice-note', text: '外門弟子，先試試各種兵器，離鎮後再拜師。' }),
      h('div', { class: 'button-row center' },
        h('button', { type: 'submit', class: 'lineage-btn primary large', text: '踏入初霞鎮' }),
        onBack && button('返回', onBack)));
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
        expLost > 0 && h('p', { class: 'text-danger num', text: `損失修為值 ${fmt(expLost)}（當前等級的 5%）` }),
        h('p', { class: 'muted', text: '不會降級，裝備與靈石都還在。' }),
        button('返回初霞鎮復活', () => {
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
      (log.itemsBroken ?? 0) >= 3 && '百煉不退',
      log.deaths === 0 && '無傷踏關',
      log.playTimeSec < 35 * 60 && '疾行入門',
    ].filter(Boolean);
    const rows = [
      ['通關耗時', fmtDuration(log.playTimeSec)],
      ['等級', `Lv.${this.#ui.state.vitals.level}`],
      ['最高祭煉', `+${log.maxEnchantReached ?? 0}`],
      ['擊殺怪物', fmt(log.monstersKilled)],
      ['法寶崩碎次數', fmt(log.itemsBroken)],
      ['累積獲得靈石', fmt(log.adenaEarned)],
    ];
    this.open({
      id: 'victory',
      title: '雲岫宗內門之路',
      className: 'modal-victory',
      content: [
        h('div', { class: 'victory-emblem' }, icon(this.#ui.assets, 'item_guardian_emblem', '薦令')),
        h('div', { class: 'honors' }, ...(honors.length ? honors : ['初霞試煉已成']).map((text) => h('span', { text }))),
        ...rows.map(([label, value]) => h('div', { class: 'stat-row' }, h('span', { text: label }), h('span', { class: 'num', text: value }))),
        h('div', { class: 'button-row center' },
          button('繼續探索（挑戰全套 +9）', () => this.close('victory'), { class: 'lineage-btn primary', 'data-autofocus': true }),
          button('返回標題', () => this.#leave())),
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
        h('p', { text: '雙擊煉器符或鍛寶符，再點選法器或護具。法器 +6、護具 +4 以內必定成功，超過安定值失敗時法寶崩碎。' }),
        h('p', { text: '找葉迎舟接取新手任務。左上角顯示進度，小地圖金圈指出目標。' }),
        h('p', { text: '在商店開啟時，右鍵點儲物袋物品可以直接賣出。' }),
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

    const info = world.getMusicInfo?.() ?? { title: '雲岫初霞', subtitle: '自動切換', manualTrackId: null, tracks: [] };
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
