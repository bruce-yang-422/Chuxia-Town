// 純 Web Audio API 中古奇幻動態背景音樂與戰鬥配樂合成器（零外部音檔依賴）
// 支援 9 首曲目、lookahead 精準排程、平滑淡入淡出、輕量空間殘響與情境自動切換。

const NOTE_SEMITONES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

function noteToFreq(note) {
  if (!note || note === '-') return null;
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(note);
  if (!m) return null;
  let semi = NOTE_SEMITONES[m[1]];
  if (m[2] === '#') semi += 1;
  else if (m[2] === 'b') semi -= 1;
  const octave = Number(m[3]);
  const midi = (octave + 1) * 12 + semi;
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/**
 * 每個音軌採 16 分音符步進 (step = 1/4 拍)，pattern 字串以空白分隔。
 * '.' 表示延音或休止；音名如 'D4'、'Bb3'、'F#5'；和弦可用 '+' 串接如 'D3+A3+F4'。
 * 額外支援 'N:len' 指定拍長（以 step 數計，預設取聲部預設長度）。
 */
function parsePattern(pattern, defaultLen = 2) {
  const tokens = pattern.trim().split(/\s+/);
  return tokens.map((tok) => {
    if (!tok || tok === '.') return null;
    const [pitchPart, lenPart] = tok.split(':');
    const len = lenPart ? Number(lenPart) : defaultLen;
    const freqs = pitchPart.split('+').map(noteToFreq).filter(Boolean);
    return freqs.length ? { freqs, len } : null;
  });
}

function parseDrums(pattern) {
  return pattern.trim().split(/\s+/).map((tok) => (tok === '.' ? null : tok));
}

export const TRACK_LIST = [
  { id: 'title',   title: '隱藏之谷序曲',         subtitle: '標題畫面' },
  { id: 'village', title: '微風與石井',           subtitle: '中央村莊 (Safe Zone)' },
  { id: 'meadow',  title: '晨露草原',             subtitle: '新手草原' },
  { id: 'forest',  title: '妖魔林間',             subtitle: '妖魔森林' },
  { id: 'mine',    title: '荒礦低語',             subtitle: '礦坑外圍 (Combat Zone)' },
  { id: 'battle',  title: '刀劍交鳴',             subtitle: '野外戰鬥' },
  { id: 'boss',    title: '骸骨警衛的怒吼',       subtitle: 'Boss 決戰' },
  { id: 'victory', title: '守護者凱歌',           subtitle: '通關慶典' },
  { id: 'death',   title: '倒下的輓歌',           subtitle: '陣亡' },
];

const TRACKS = {
  // 1. 標題畫面：D Dorian 黃昏山谷史詩懷舊序曲（78 BPM，64 steps = 4 小節）
  title: {
    bpm: 78,
    loop: true,
    steps: 64,
    gain: 0.72,
    voices: [
      {
        inst: 'pad', vol: 0.22, len: 16,
        steps: parsePattern(
          'D3+A3+F4:16 . . . . . . . . . . . . . . . ' +
          'Bb2+F3+D4:16 . . . . . . . . . . . . . . . ' +
          'C3+G3+E4:16 . . . . . . . . . . . . . . . ' +
          'A2+E3+C#4:16 . . . . . . . . . . . . . . .', 16),
      },
      {
        inst: 'harp', vol: 0.24, len: 3,
        steps: parsePattern(
          'D3 . A3 . F4 . A4 . D4 . A3 . F4 . E4 . ' +
          'Bb2 . F3 . D4 . F4 . Bb3 . F3 . D4 . C4 . ' +
          'C3 . G3 . E4 . G4 . C4 . G3 . E4 . D4 . ' +
          'A2 . E3 . C#4 . E4 . A4 . G4 . E4 . C#4 .', 3),
      },
      {
        inst: 'flute', vol: 0.22, len: 4,
        steps: parsePattern(
          '. . . . A4:6 . . . . . G4:2 . F4:4 . . . ' +
          'D4:6 . . . . . F4:2 . G4:4 . . . A4:4 . . . ' +
          'C5:6 . . . . . Bb4:2 . A4:4 . . . G4:4 . . . ' +
          'E4:8 . . . . . . . A4:6 . . . . . G4:2 .', 4),
      },
      {
        inst: 'bass', vol: 0.26, len: 12,
        steps: parsePattern(
          'D2:14 . . . . . . . . . . . . . . . ' +
          'Bb1:14 . . . . . . . . . . . . . . . ' +
          'C2:14 . . . . . . . . . . . . . . . ' +
          'A1:14 . . . . . . . . . . . . . . .', 14),
      },
    ],
  },

  // 2. 中央村莊：G Major 古樸安心小鎮魯特琴與木笛（90 BPM，64 steps）
  village: {
    bpm: 90,
    loop: true,
    steps: 64,
    gain: 0.72,
    voices: [
      {
        inst: 'harp', vol: 0.24, len: 3,
        steps: parsePattern(
          'G3 . B3 . D4 . G4 . D3 . A3 . D4 . F#4 . ' +
          'E3 . B3 . E4 . G4 . C3 . G3 . C4 . E4 . ' +
          'G3 . B3 . D4 . G4 . D3 . A3 . D4 . F#4 . ' +
          'C3 . G3 . E4 . C4 . D3 . A3 . F#4 . D4 .', 3),
      },
      {
        inst: 'flute', vol: 0.22, len: 4,
        steps: parsePattern(
          'B4:4 . . . D5:2 . B4:2 . A4:6 . . . . . G4:2 . ' +
          'G4:4 . . . B4:2 . A4:2 . G4:6 . . . . . E4:2 . ' +
          'D4:4 . . . G4:2 . B4:2 . A4:4 . . . F#4:4 . . . ' +
          'E4:4 . . . G4:2 . A4:2 . A4:6 . . . . . . .', 4),
      },
      {
        inst: 'bass', vol: 0.24, len: 8,
        steps: parsePattern(
          'G2:7 . . . . . . . F#2:7 . . . . . . . ' +
          'E2:7 . . . . . . . C2:7 . . . . . . . ' +
          'G2:7 . . . . . . . F#2:7 . . . . . . . ' +
          'C2:7 . . . . . . . D2:7 . . . . . . .', 7),
      },
      {
        inst: 'pad', vol: 0.14, len: 16,
        steps: parsePattern(
          'G3+D4:15 . . . . . . . . . . . . . . . ' +
          'E3+B3:15 . . . . . . . . . . . . . . . ' +
          'G3+D4:15 . . . . . . . . . . . . . . . ' +
          'C3+G3:8 . . . . . . . D3+A3:8 . . . . . . .', 15),
      },
    ],
  },

  // 3. 新手草原：A Dorian 輕快冒險原野（104 BPM，64 steps）
  meadow: {
    bpm: 104,
    loop: true,
    steps: 64,
    gain: 0.74,
    voices: [
      {
        inst: 'harp', vol: 0.23, len: 2,
        steps: parsePattern(
          'A3 . E4 . A4 . E4 . G3 . D4 . G4 . D4 . ' +
          'F#3 . D4 . F#4 . D4 . E3 . B3 . E4 . B3 . ' +
          'A3 . E4 . C5 . A4 . G3 . D4 . B4 . G4 . ' +
          'F3 . C4 . A4 . F4 . E3 . B3 . G#4 . E4 .', 2),
      },
      {
        inst: 'flute', vol: 0.23, len: 3,
        steps: parsePattern(
          'A4:4 . . . C5:2 . B4:2 . G4:4 . . . D4:4 . . . ' +
          'F#4:4 . . . A4:2 . G4:2 . E4:6 . . . . . . . ' +
          'A4:4 . . . C5:2 . D5:2 . B4:4 . . . G4:4 . . . ' +
          'A4:4 . . . F4:2 . A4:2 . E4:6 . . . . . . .', 3),
      },
      {
        inst: 'bass', vol: 0.25, len: 6,
        steps: parsePattern(
          'A2:6 . . . . . E2:2 . G2:6 . . . . . D2:2 . ' +
          'F#2:6 . . . . . D2:2 . E2:6 . . . . . B1:2 . ' +
          'A2:6 . . . . . E2:2 . G2:6 . . . . . D2:2 . ' +
          'F2:6 . . . . . C2:2 . E2:6 . . . . . E2:2 .', 6),
      },
      {
        inst: 'drum', vol: 0.16,
        drums: parseDrums(
          'T . . . H . T . T . . . H . . . ' +
          'T . . . H . T . T . H . T . H . ' +
          'T . . . H . T . T . . . H . . . ' +
          'T . . . H . T . T . T . H . . .'),
      },
    ],
  },

  // 4. 妖魔森林：E Aeolian / Phrygian 幽暗神秘部落林間（98 BPM，64 steps）
  forest: {
    bpm: 98,
    loop: true,
    steps: 64,
    gain: 0.74,
    voices: [
      {
        inst: 'pad', vol: 0.2, len: 16,
        steps: parsePattern(
          'E2+B2+G3:15 . . . . . . . . . . . . . . . ' +
          'C2+G2+E3:15 . . . . . . . . . . . . . . . ' +
          'D2+A2+F3:15 . . . . . . . . . . . . . . . ' +
          'B1+F#2+D#3:15 . . . . . . . . . . . . . . .', 15),
      },
      {
        inst: 'harp', vol: 0.22, len: 2,
        steps: parsePattern(
          'E3 . B3 . G3 . F3 . E3 . B3 . G3 . . . ' +
          'C3 . G3 . E3 . D3 . C3 . G3 . E3 . . . ' +
          'D3 . A3 . F3 . E3 . D3 . A3 . F3 . . . ' +
          'B2 . F#3 . D#3 . . . B2 . F#3 . B3 . A3 .', 2),
      },
      {
        inst: 'flute', vol: 0.19, len: 4,
        steps: parsePattern(
          '. . . . B4:4 . . . G4:2 . F4:2 . E4:4 . . . ' +
          '. . . . E4:4 . . . G4:2 . A4:2 . G4:4 . . . ' +
          '. . . . A4:4 . . . F4:2 . E4:2 . D4:4 . . . ' +
          'F#4:6 . . . . . G4:2 . F#4:6 . . . . . . .', 4),
      },
      {
        inst: 'drum', vol: 0.22,
        drums: parseDrums(
          'K . . T . . K . . . T . H . . . ' +
          'K . . T . . K . T . . T . H . . ' +
          'K . . T . . K . . . T . H . . . ' +
          'K . T . K . T . K . T T H . . .'),
      },
    ],
  },

  // 5. 礦坑外圍：C# Minor / Phrygian 陰森荒蕪與亡靈低語（78 BPM，64 steps）
  mine: {
    bpm: 78,
    loop: true,
    steps: 64,
    gain: 0.76,
    voices: [
      {
        inst: 'pad', vol: 0.24, len: 16,
        steps: parsePattern(
          'C#2+G#2+E3:16 . . . . . . . . . . . . . . . ' +
          'D2+A2+F#3:16 . . . . . . . . . . . . . . . ' +
          'A1+E2+C#3:16 . . . . . . . . . . . . . . . ' +
          'G#1+D#2+C3:16 . . . . . . . . . . . . . . .', 16),
      },
      {
        inst: 'organ', vol: 0.16, len: 8,
        steps: parsePattern(
          'C#3+G#3:8 . . . . . . . . . . . E3:4 . . . ' +
          'D3+A3:8 . . . . . . . . . . . C#3:4 . . . ' +
          'A2+E3:8 . . . . . . . . . . . B2:4 . . . ' +
          'G#2+D#3:12 . . . . . . . . . . . . . . .', 8),
      },
      {
        inst: 'harp', vol: 0.19, len: 4,
        steps: parsePattern(
          '. . G#4:4 . . . E4:4 . . . D4:4 . . . C#4:4 . ' +
          '. . A4:4 . . . F#4:4 . . . D4:4 . . . . . ' +
          '. . E4:4 . . . C#4:4 . . . B3:4 . . . A3:4 . ' +
          '. . D#4:4 . . . C4:4 . . . G#3:6 . . . . .', 4),
      },
      {
        inst: 'drum', vol: 0.18,
        drums: parseDrums(
          'B . . . . . . . K . . . . . . . ' +
          '. . . . . . . . K . . . . . . . ' +
          'B . . . . . . . K . . . . . . . ' +
          '. . . . . . . . K . . . K . . .'),
      },
    ],
  },

  // 6. 野外戰鬥：D Minor 疾走緊湊熱血 ARPG 戰鬥曲（138 BPM，64 steps）
  battle: {
    bpm: 138,
    loop: true,
    steps: 64,
    gain: 0.78,
    voices: [
      {
        inst: 'bass', vol: 0.3, len: 2,
        steps: parsePattern(
          'D2 . D2 . D2 . A2 . D2 . D2 . F2 . E2 . ' +
          'Bb1 . Bb1 . Bb1 . F2 . Bb1 . Bb1 . C2 . D2 . ' +
          'C2 . C2 . C2 . G2 . C2 . C2 . E2 . G2 . ' +
          'A1 . A1 . A1 . E2 . A1 . C#2 . E2 . A2 .', 2),
      },
      {
        inst: 'harp', vol: 0.2, len: 2,
        steps: parsePattern(
          'D4 F4 A4 F4 D4 F4 A4 D5 D4 F4 A4 F4 E4 G4 A4 G4 ' +
          'Bb3 D4 F4 D4 Bb3 D4 F4 Bb4 Bb3 D4 F4 D4 C4 E4 G4 E4 ' +
          'C4 E4 G4 E4 C4 E4 G4 C5 C4 E4 G4 E4 D4 F4 A4 F4 ' +
          'A3 C#4 E4 C#4 A3 C#4 E4 A4 A3 C#4 E4 G4 F4 E4 C#4 E4', 1),
      },
      {
        inst: 'brass', vol: 0.24, len: 3,
        steps: parsePattern(
          'D5:3 . . . A4:2 . C5:2 . D5:4 . . . F5:2 . E5:2 . ' +
          'D5:3 . . . Bb4:2 . C5:2 . D5:6 . . . . . C5:2 . ' +
          'C5:3 . . . G4:2 . A4:2 . C5:4 . . . E5:2 . D5:2 . ' +
          'C#5:6 . . . . . A4:2 . E5:6 . . . . . . .', 3),
      },
      {
        inst: 'drum', vol: 0.28,
        drums: parseDrums(
          'K . H . T . H . K . K . T . H . ' +
          'K . H . T . H . K . H . T . T . ' +
          'K . H . T . H . K . K . T . H . ' +
          'K . T . K . T . K T K T T . H .'),
      },
    ],
  },

  // 7. Boss 決戰：E Harmonic Minor / Phrygian 哥德管風琴＋定音鼓史詩決戰（150 BPM，64 steps）
  boss: {
    bpm: 150,
    loop: true,
    steps: 64,
    gain: 0.84,
    voices: [
      {
        inst: 'organ', vol: 0.26, len: 4,
        steps: parsePattern(
          'E3+B3+G4:6 . . . . . E3+B3:2 . F3+C4+A4:6 . . . . . F3+C4:2 . ' +
          'E3+B3+G4:6 . . . . . D3+A3:2 . B2+F#3+D#4:8 . . . . . . . ' +
          'C3+G3+E4:6 . . . . . C3+G3:2 . A2+E3+C4:6 . . . . . A2+E3:2 . ' +
          'B2+F#3+D#4:6 . . . . . C3+G3:2 . B2+F#3+D#4:8 . . . . . . .', 6),
      },
      {
        inst: 'bass', vol: 0.34, len: 2,
        steps: parsePattern(
          'E2 E2 B1 E2 E2 G2 F2 E2 F2 F2 C2 F2 F2 A2 G2 F2 ' +
          'E2 E2 B1 E2 D2 D2 A1 D2 B1 B1 F#1 B1 B1 D#2 F#2 B2 ' +
          'C2 C2 G1 C2 C2 E2 D2 C2 A1 A1 E1 A1 A1 C2 B1 A1 ' +
          'B1 B1 F#1 B1 C2 C2 G1 C2 B1 B1 D#2 F#2 B2 F#2 D#2 B1', 1),
      },
      {
        inst: 'brass', vol: 0.26, len: 3,
        steps: parsePattern(
          'E5:4 . . . G5:2 . F5:2 . E5:4 . . . C5:4 . . . ' +
          'B4:3 . . E5:2 . D#5:3 . . F#5:6 . . . . . . . ' +
          'G5:4 . . . E5:2 . C5:2 . A4:4 . . . C5:2 . B4:2 . ' +
          'B4:4 . . . D#5:2 . F#5:2 . B5:6 . . . . . . .', 3),
      },
      {
        inst: 'drum', vol: 0.32,
        drums: parseDrums(
          'K K H . T . K . K K H . T . T H ' +
          'K K H . T . K . K T K T B . H . ' +
          'K K H . T . K . K K H . T . T H ' +
          'K T K T K T K T B . T T K K T .'),
      },
    ],
  },

  // 8. 通關慶典：D Major 輝煌凱歌（110 BPM，64 steps）
  victory: {
    bpm: 110,
    loop: true,
    steps: 64,
    gain: 0.78,
    voices: [
      {
        inst: 'brass', vol: 0.25, len: 4,
        steps: parsePattern(
          'D5:4 . . . F#5:2 . A5:2 . A5:6 . . . . . G5:2 . ' +
          'F#5:4 . . . G5:2 . A5:2 . B5:6 . . . . . . . ' +
          'A5:4 . . . F#5:2 . D5:2 . G5:4 . . . E5:4 . . . ' +
          'F#5:4 . . . E5:2 . D5:2 . D5:8 . . . . . . .', 4),
      },
      {
        inst: 'harp', vol: 0.22, len: 2,
        steps: parsePattern(
          'D4 F#4 A4 D5 A4 F#4 D4 F#4 A3 E4 A4 C#5 A4 E4 A3 E4 ' +
          'B3 D4 F#4 B4 F#4 D4 B3 D4 G3 B3 D4 G4 D4 B3 G3 B3 ' +
          'D4 F#4 A4 D5 A4 F#4 D4 F#4 G3 B3 D4 G4 A3 C#4 E4 A4 ' +
          'D4 F#4 A4 D5 F#5 D5 A4 F#4 D4 A4 D5 F#5 D5 A4 F#4 D4', 2),
      },
      {
        inst: 'bass', vol: 0.26, len: 8,
        steps: parsePattern(
          'D2:8 . . . . . . . A1:8 . . . . . . . ' +
          'B1:8 . . . . . . . G1:8 . . . . . . . ' +
          'D2:8 . . . . . . . G1:4 . . . A1:4 . . . ' +
          'D2:8 . . . . . . . D2:8 . . . . . . .', 8),
      },
      {
        inst: 'drum', vol: 0.22,
        drums: parseDrums(
          'K . . . T . . . K . K . T . . . ' +
          'K . . . T . . . K . T T B . . . ' +
          'K . . . T . . . K . . . T . . . ' +
          'K . T . K . T . B . . . . . . .'),
      },
    ],
  },

  // 9. 陣亡輓歌：A Minor 緩慢哥德終止式（64 BPM，32 steps，不循環）
  death: {
    bpm: 64,
    loop: false,
    steps: 32,
    gain: 0.72,
    voices: [
      {
        inst: 'organ', vol: 0.24, len: 8,
        steps: parsePattern(
          'A2+E3+C4:8 . . . . . . . G2+D3+B3:8 . . . . . . . ' +
          'F2+C3+A3:8 . . . . . . . E2+B2+E3:12 . . . . . . .', 8),
      },
      {
        inst: 'pad', vol: 0.24, len: 16,
        steps: parsePattern(
          'A2+E3:15 . . . . . . . . . . . . . . . ' +
          'F2+C3:8 . . . . . . . E2+B2:12 . . . . . . .', 12),
      },
      {
        inst: 'harp', vol: 0.18, len: 4,
        steps: parsePattern(
          'E4:4 . . . C4:4 . . . B3:4 . . . G3:4 . . . ' +
          'A3:4 . . . F3:4 . . . E3:8 . . . . . . .', 4),
      },
    ],
  },
};

export class MusicSynth {
  enabled = true;
  muted = false;
  volume = 0.42;
  currentTrackId = null;
  manualTrackId = null; // 試聽指定曲目；null 表示依遊戲狀態自動切換

  // 自動狀態優先級追蹤
  scene = 'title'; // 'title' | 'game'
  zoneId = 'village';
  dead = false;
  victoryUntil = 0;
  battleUntil = 0;
  bossUntil = 0;

  #ctx = null;
  #dest = null;
  #musicGain = null;
  #dryGain = null;
  #reverbIn = null;
  #noiseBuffer = null;

  #active = null; // { id, track, gainNode, step, nextTime, finished }
  #liveNodes = new Set();
  #timer = 0;
  #hidden = Boolean(globalThis.document?.hidden);
  #onVisChange = null;
  #disposed = false;

  constructor({ onTrackChange = null } = {}) {
    this.onTrackChange = onTrackChange;
    if (globalThis.document) {
      this.#onVisChange = () => {
        this.#hidden = globalThis.document.hidden;
        if (this.#hidden) {
          this.stopAll();
        } else {
          this.#updateGainAndPlayback();
        }
      };
      globalThis.document.addEventListener('visibilitychange', this.#onVisChange);
    }
  }

  shouldPlay() {
    return !this.#disposed && this.enabled && !this.muted && !this.#hidden && this.volume > 0.001;
  }

  attach(audioCtx, destination) {
    if (this.#ctx === audioCtx || this.#disposed) return;
    this.#ctx = audioCtx;
    this.#dest = destination;

    this.#musicGain = audioCtx.createGain();
    this.#musicGain.gain.value = this.shouldPlay() ? this.volume : 0;
    this.#musicGain.connect(destination);

    // 輕量雙延遲中古山谷空間殘響匯流排
    this.#dryGain = audioCtx.createGain();
    this.#dryGain.gain.value = 0.85;
    this.#dryGain.connect(this.#musicGain);

    this.#reverbIn = audioCtx.createGain();
    this.#reverbIn.gain.value = 0.24;

    const d1 = audioCtx.createDelay(0.6);
    const d2 = audioCtx.createDelay(0.6);
    d1.delayTime.value = 0.215;
    d2.delayTime.value = 0.335;

    const lp1 = audioCtx.createBiquadFilter();
    lp1.type = 'lowpass';
    lp1.frequency.value = 1500;
    const lp2 = audioCtx.createBiquadFilter();
    lp2.type = 'lowpass';
    lp2.frequency.value = 1250;

    const fb1 = audioCtx.createGain();
    const fb2 = audioCtx.createGain();
    fb1.gain.value = 0.34;
    fb2.gain.value = 0.28;

    this.#reverbIn.connect(d1).connect(lp1).connect(this.#musicGain);
    lp1.connect(fb1).connect(d2);
    this.#reverbIn.connect(d2).connect(lp2).connect(this.#musicGain);
    lp2.connect(fb2).connect(d1);

    if (this.shouldPlay()) {
      this.#ensureScheduler();
      this.syncTrack(true);
    }
  }

  stopAll() {
    if (this.#timer) {
      clearInterval(this.#timer);
      this.#timer = 0;
    }
    if (this.#ctx && this.#musicGain) {
      const now = this.#ctx.currentTime;
      this.#musicGain.gain.cancelScheduledValues(now);
      this.#musicGain.gain.setValueAtTime(0, now);
    }
    for (const node of [...this.#liveNodes]) {
      try { node.stop(0); } catch { /* already stopped */ }
      try { node.disconnect(); } catch { /* noop */ }
    }
    this.#liveNodes.clear();
    if (this.#active) {
      try { this.#active.gainNode.disconnect(); } catch { /* noop */ }
      this.#active = null;
    }
  }

  #updateGainAndPlayback() {
    if (!this.shouldPlay()) {
      this.stopAll();
      return;
    }
    if (!this.#ctx || !this.#musicGain) return;
    const now = this.#ctx.currentTime;
    this.#musicGain.gain.cancelScheduledValues(now);
    this.#musicGain.gain.setValueAtTime(this.volume, now);
    this.#ensureScheduler();
    this.syncTrack(!this.#active);
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    this.#updateGainAndPlayback();
    return this.muted;
  }

  setEnabled(enabled) {
    this.enabled = Boolean(enabled);
    this.#updateGainAndPlayback();
    return this.enabled;
  }

  setVolume(vol) {
    this.volume = Math.max(0, Math.min(1, Number(vol) || 0));
    this.#updateGainAndPlayback();
    return this.volume;
  }

  /** 手動鎖定試聽某首曲目；傳 null 恢復自動動態切換。 */
  setManualTrack(trackId) {
    this.manualTrackId = trackId && Object.hasOwn(TRACKS, trackId) ? trackId : null;
    this.syncTrack(true);
  }

  setScene(scene) {
    this.scene = scene === 'game' ? 'game' : 'title';
    if (this.scene === 'title') {
      this.dead = false;
      this.battleUntil = 0;
      this.bossUntil = 0;
      this.victoryUntil = 0;
    }
    this.syncTrack();
  }

  setZone(zoneId) {
    if (!zoneId) return;
    this.zoneId = zoneId;
    if (zoneId === 'village') {
      // 進入安全區立即淡出戰鬥緊張感
      this.battleUntil = 0;
      this.bossUntil = 0;
    }
    this.syncTrack();
  }

  setDead(dead) {
    this.dead = Boolean(dead);
    if (this.dead) {
      this.battleUntil = 0;
      this.bossUntil = 0;
    }
    this.syncTrack(true);
  }

  triggerVictory(durationSec = 22) {
    this.victoryUntil = performance.now() + durationSec * 1000;
    this.battleUntil = 0;
    this.bossUntil = 0;
    this.syncTrack(true);
  }

  noteCombat({ isBoss = false, holdSec } = {}) {
    if (this.scene !== 'game' || this.dead || this.zoneId === 'village') return;
    const now = performance.now();
    if (isBoss) {
      this.bossUntil = Math.max(this.bossUntil, now + (holdSec ?? 10) * 1000);
    } else {
      this.battleUntil = Math.max(this.battleUntil, now + (holdSec ?? 6.5) * 1000);
    }
    this.syncTrack();
  }

  clearBossCombat() {
    this.bossUntil = 0;
    this.syncTrack();
  }

  resolveDesiredTrack() {
    if (this.manualTrackId) return this.manualTrackId;
    if (this.scene === 'title') return 'title';
    if (this.dead) return 'death';
    const now = performance.now();
    if (now < this.victoryUntil) return 'victory';
    if (now < this.bossUntil) return 'boss';
    if (now < this.battleUntil && this.zoneId !== 'village') return 'battle';
    return Object.hasOwn(TRACKS, this.zoneId) ? this.zoneId : 'village';
  }

  getInfo() {
    const id = this.currentTrackId ?? this.resolveDesiredTrack();
    const meta = TRACK_LIST.find((t) => t.id === id) ?? TRACK_LIST[0];
    return {
      id,
      title: meta.title,
      subtitle: meta.subtitle,
      enabled: this.enabled,
      volume: this.volume,
      manualTrackId: this.manualTrackId,
    };
  }

  syncTrack(forceRestart = false) {
    const desired = this.resolveDesiredTrack();
    if (!this.#ctx || !this.#dryGain || !this.shouldPlay()) {
      this.currentTrackId = desired;
      return;
    }
    if (!forceRestart && this.#active?.id === desired && !this.#active.finished) return;
    if (this.#active?.id === desired && !forceRestart) return;

    const now = this.#ctx.currentTime;
    const fast = desired === 'battle' || desired === 'boss' || desired === 'death';
    const fadeOut = fast ? 0.35 : 0.7;
    const fadeIn = fast ? 0.25 : 0.55;

    if (this.#active) {
      const oldGain = this.#active.gainNode;
      oldGain.gain.cancelScheduledValues(now);
      oldGain.gain.setValueAtTime(Math.max(0.0001, oldGain.gain.value), now);
      oldGain.gain.linearRampToValueAtTime(0, now + fadeOut);
      setTimeout(() => { try { oldGain.disconnect(); } catch { /* noop */ } }, (fadeOut + 0.15) * 1000);
    }

    const track = TRACKS[desired];
    const gainNode = this.#ctx.createGain();
    gainNode.gain.setValueAtTime(0.0001, now);
    gainNode.gain.linearRampToValueAtTime(track.gain, now + fadeIn);
    gainNode.connect(this.#dryGain);
    gainNode.connect(this.#reverbIn);

    this.#active = {
      id: desired,
      track,
      gainNode,
      step: 0,
      nextTime: now + 0.05,
      finished: false,
    };
    this.currentTrackId = desired;
    this.onTrackChange?.(this.getInfo());
    this.#ensureScheduler();
  }

  #ensureScheduler() {
    if (this.#timer || !this.shouldPlay()) return;
    this.#timer = setInterval(() => this.#tick(), 30);
  }

  #trackNode(node) {
    this.#liveNodes.add(node);
    return node;
  }

  #tick() {
    if (!this.shouldPlay() || !this.#ctx || this.#ctx.state !== 'running') {
      if (!this.shouldPlay()) this.stopAll();
      return;
    }
    // 定期檢查 battle/boss/victory 計時是否到期，自動平順退回區域音樂
    const desired = this.resolveDesiredTrack();
    if (this.#active?.id !== desired) this.syncTrack();

    if (!this.#active || this.#active.finished) return;

    const now = this.#ctx.currentTime;
    const lookahead = 0.14;
    const active = this.#active;
    const stepDur = 60 / active.track.bpm / 4;

    if (active.nextTime < now - 0.25) active.nextTime = now + 0.04;

    while (active.nextTime < now + lookahead) {
      this.#scheduleStep(active, active.step, active.nextTime, stepDur);
      active.nextTime += stepDur;
      active.step += 1;
      if (active.step >= active.track.steps) {
        if (active.track.loop) {
          active.step = 0;
        } else {
          active.finished = true;
          break;
        }
      }
    }
  }

  #scheduleStep(active, stepIdx, time, stepDur) {
    const dest = active.gainNode;
    for (const voice of active.track.voices) {
      if (voice.inst === 'drum') {
        const hit = voice.drums[stepIdx % voice.drums.length];
        if (hit) this.#playDrum(dest, hit, time, voice.vol);
        continue;
      }
      const ev = voice.steps[stepIdx % voice.steps.length];
      if (!ev) continue;
      const dur = ev.len * stepDur;
      for (const freq of ev.freqs) {
        this.#playVoice(dest, voice.inst, freq, time, dur, voice.vol / Math.sqrt(ev.freqs.length));
      }
    }
  }

  #playVoice(dest, inst, freq, time, dur, vol) {
    const ctx = this.#ctx;
    const env = ctx.createGain();

    if (inst === 'harp') {
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      osc1.type = 'triangle';
      osc2.type = 'sine';
      osc1.frequency.setValueAtTime(freq, time);
      osc2.frequency.setValueAtTime(freq * 2, time);
      const overGain = ctx.createGain();
      overGain.gain.value = 0.22;

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(Math.min(3400, freq * 5), time);
      filter.frequency.exponentialRampToValueAtTime(Math.max(420, freq * 1.4), time + Math.max(0.18, dur));

      const tail = Math.max(0.28, dur * 1.15);
      env.gain.setValueAtTime(0.0001, time);
      env.gain.linearRampToValueAtTime(vol, time + 0.006);
      env.gain.exponentialRampToValueAtTime(0.0001, time + tail);

      osc1.connect(filter);
      osc2.connect(overGain).connect(filter);
      filter.connect(env).connect(dest);
      this.#trackNode(osc1);
      this.#trackNode(osc2);
      osc1.start(time);
      osc2.start(time);
      osc1.stop(time + tail + 0.02);
      osc2.stop(time + tail + 0.02);
      osc1.onended = () => {
        this.#liveNodes.delete(osc1); this.#liveNodes.delete(osc2);
        osc1.disconnect(); osc2.disconnect(); overGain.disconnect(); filter.disconnect(); env.disconnect();
      };
      return;
    }

    if (inst === 'flute') {
      const osc = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, time);
      lfo.type = 'sine';
      lfo.frequency.value = 5.2;
      lfoGain.gain.value = freq * 0.007;
      lfo.connect(lfoGain).connect(osc.frequency);

      filter.type = 'lowpass';
      filter.frequency.value = 2600;

      const att = Math.min(0.06, dur * 0.25);
      const stop = time + dur + 0.08;
      env.gain.setValueAtTime(0.0001, time);
      env.gain.linearRampToValueAtTime(vol, time + att);
      env.gain.setValueAtTime(vol * 0.88, time + dur * 0.8);
      env.gain.exponentialRampToValueAtTime(0.0001, stop);

      osc.connect(filter).connect(env).connect(dest);
      this.#trackNode(osc);
      this.#trackNode(lfo);
      osc.start(time);
      lfo.start(time);
      osc.stop(stop + 0.02);
      lfo.stop(stop + 0.02);
      osc.onended = () => {
        this.#liveNodes.delete(osc); this.#liveNodes.delete(lfo);
        osc.disconnect(); lfo.disconnect(); lfoGain.disconnect(); filter.disconnect(); env.disconnect();
      };
      return;
    }

    if (inst === 'pad') {
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      osc1.type = 'sawtooth';
      osc2.type = 'triangle';
      osc1.frequency.setValueAtTime(freq, time);
      osc2.frequency.setValueAtTime(freq, time);
      osc1.detune.value = -6;
      osc2.detune.value = 6;

      filter.type = 'lowpass';
      filter.frequency.value = 760;
      filter.Q.value = 0.7;

      const att = Math.min(0.38, dur * 0.35);
      const stop = time + dur + 0.35;
      env.gain.setValueAtTime(0.0001, time);
      env.gain.linearRampToValueAtTime(vol * 0.65, time + att);
      env.gain.setValueAtTime(vol * 0.58, time + dur);
      env.gain.exponentialRampToValueAtTime(0.0001, stop);

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(env).connect(dest);
      this.#trackNode(osc1);
      this.#trackNode(osc2);
      osc1.start(time);
      osc2.start(time);
      osc1.stop(stop + 0.02);
      osc2.stop(stop + 0.02);
      osc1.onended = () => {
        this.#liveNodes.delete(osc1); this.#liveNodes.delete(osc2);
        osc1.disconnect(); osc2.disconnect(); filter.disconnect(); env.disconnect();
      };
      return;
    }

    if (inst === 'organ') {
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      osc1.type = 'sawtooth';
      osc2.type = 'triangle';
      osc1.frequency.setValueAtTime(freq, time);
      osc2.frequency.setValueAtTime(freq * 2, time);

      filter.type = 'lowpass';
      filter.frequency.value = 1450;

      const stop = time + dur + 0.14;
      env.gain.setValueAtTime(0.0001, time);
      env.gain.linearRampToValueAtTime(vol * 0.68, time + 0.025);
      env.gain.setValueAtTime(vol * 0.6, time + dur);
      env.gain.exponentialRampToValueAtTime(0.0001, stop);

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(env).connect(dest);
      this.#trackNode(osc1);
      this.#trackNode(osc2);
      osc1.start(time);
      osc2.start(time);
      osc1.stop(stop + 0.02);
      osc2.stop(stop + 0.02);
      osc1.onended = () => {
        this.#liveNodes.delete(osc1); this.#liveNodes.delete(osc2);
        osc1.disconnect(); osc2.disconnect(); filter.disconnect(); env.disconnect();
      };
      return;
    }

    if (inst === 'brass') {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, time);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(480, time);
      filter.frequency.linearRampToValueAtTime(1950, time + 0.055);
      filter.frequency.exponentialRampToValueAtTime(880, time + Math.max(0.14, dur));
      filter.Q.value = 1.1;

      const stop = time + dur + 0.09;
      env.gain.setValueAtTime(0.0001, time);
      env.gain.linearRampToValueAtTime(vol * 0.72, time + 0.028);
      env.gain.setValueAtTime(vol * 0.58, time + dur * 0.82);
      env.gain.exponentialRampToValueAtTime(0.0001, stop);

      osc.connect(filter).connect(env).connect(dest);
      this.#trackNode(osc);
      osc.start(time);
      osc.stop(stop + 0.02);
      osc.onended = () => { this.#liveNodes.delete(osc); osc.disconnect(); filter.disconnect(); env.disconnect(); };
      return;
    }

    // Default: bass (bowed cello / contrabass)
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);
    filter.type = 'lowpass';
    filter.frequency.value = 420;

    const stop = time + dur + 0.06;
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(vol, time + 0.015);
    env.gain.exponentialRampToValueAtTime(0.0001, stop);

    osc.connect(filter).connect(env).connect(dest);
    this.#trackNode(osc);
    osc.start(time);
    osc.stop(stop + 0.02);
    osc.onended = () => { this.#liveNodes.delete(osc); osc.disconnect(); filter.disconnect(); env.disconnect(); };
  }

  #playDrum(dest, kind, time, vol) {
    const ctx = this.#ctx;
    if (kind === 'K' || kind === 'T') {
      // K: 定音鼓/重戰鼓, T: 部落中鼓
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = 'sine';
      const f0 = kind === 'K' ? 128 : 185;
      const f1 = kind === 'K' ? 46 : 82;
      const dur = kind === 'K' ? 0.22 : 0.14;
      osc.frequency.setValueAtTime(f0, time);
      osc.frequency.exponentialRampToValueAtTime(f1, time + dur);
      env.gain.setValueAtTime(0.0001, time);
      env.gain.linearRampToValueAtTime(vol * (kind === 'K' ? 1.1 : 0.78), time + 0.005);
      env.gain.exponentialRampToValueAtTime(0.0001, time + dur);
      osc.connect(env).connect(dest);
      this.#trackNode(osc);
      osc.start(time);
      osc.stop(time + dur + 0.02);
      osc.onended = () => { this.#liveNodes.delete(osc); osc.disconnect(); env.disconnect(); };
      return;
    }

    if (kind === 'B') {
      // B: 遠方鐘聲 / 銅鑼低鳴
      const osc = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = 'sine';
      osc2.type = 'triangle';
      osc.frequency.setValueAtTime(220, time);
      osc2.frequency.setValueAtTime(220 * 2.756, time);
      const g2 = ctx.createGain();
      g2.gain.value = 0.28;
      env.gain.setValueAtTime(0.0001, time);
      env.gain.linearRampToValueAtTime(vol * 0.65, time + 0.008);
      env.gain.exponentialRampToValueAtTime(0.0001, time + 1.1);
      osc.connect(env);
      osc2.connect(g2).connect(env);
      env.connect(dest);
      this.#trackNode(osc);
      this.#trackNode(osc2);
      osc.start(time);
      osc2.start(time);
      osc.stop(time + 1.15);
      osc2.stop(time + 1.15);
      osc.onended = () => {
        this.#liveNodes.delete(osc); this.#liveNodes.delete(osc2);
        osc.disconnect(); osc2.disconnect(); g2.disconnect(); env.disconnect();
      };
      return;
    }

    // H: 柔和沙鈴 / 刷鈸
    if (!this.#noiseBuffer) {
      this.#noiseBuffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.15), ctx.sampleRate);
      const data = this.#noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    const src = ctx.createBufferSource();
    src.buffer = this.#noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 4800;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(vol * 0.35, time + 0.004);
    env.gain.exponentialRampToValueAtTime(0.0001, time + 0.055);
    src.connect(hp).connect(env).connect(dest);
    this.#trackNode(src);
    src.start(time);
    src.stop(time + 0.065);
    src.onended = () => { this.#liveNodes.delete(src); src.disconnect(); hp.disconnect(); env.disconnect(); };
  }

  dispose() {
    this.#disposed = true;
    this.stopAll();
    if (this.#onVisChange && globalThis.document) {
      globalThis.document.removeEventListener('visibilitychange', this.#onVisChange);
    }
  }
}

export default MusicSynth;
