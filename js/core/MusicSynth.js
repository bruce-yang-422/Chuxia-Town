// 純 Web Audio API 中式修仙動態背景音樂與戰鬥配樂合成器（初霞鎮專用，零外部音檔依賴）
// 內建 8 種國風民樂合成音色（古箏、琵琶、竹笛、洞簫、二胡、古琴、雲海 Pad、戰號）與 5 種傳統打擊樂，
// 支援 9 首五聲調式配樂、lookahead 精準排程、平滑淡入淡出、輕量山谷空間殘響與即時靜音中止。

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
 * '.' 表示延音或休止；音名如 'D4'、'F#5'；和弦可用 '+' 串接如 'D3+A3'；'N:len' 指定拍長。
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
  { id: 'title',   title: '雲岫初霞',   subtitle: '標題畫面' },
  { id: 'village', title: '初霞坊市',   subtitle: '初霞鎮 (護山安全區)' },
  { id: 'meadow',  title: '靈藥清風',   subtitle: '靈藥外野' },
  { id: 'forest',  title: '妖霧深林',   subtitle: '妖霧林' },
  { id: 'mine',    title: '幽冥鬼礦',   subtitle: '幽冥礦墟 (妖獸禁地)' },
  { id: 'battle',  title: '劍起風雲',   subtitle: '野外戰鬥' },
  { id: 'boss',    title: '幽冥骨將',   subtitle: '幽冥骨將決戰' },
  { id: 'victory', title: '內門薦令',   subtitle: '破關慶典' },
  { id: 'death',   title: '道消身殞',   subtitle: '身殞重傷' },
];

const TRACKS = {
  // 1. 標題畫面《雲岫初霞》：D 徵調式 (D E G A B) · 76 BPM · 雲海仙山、古鐘破曉、古箏洞簫問道
  title: {
    bpm: 76,
    loop: true,
    steps: 64,
    gain: 0.76,
    voices: [
      {
        inst: 'yunpad', vol: 0.22, len: 16,
        steps: parsePattern(
          'D3+A3:16 . . . . . . . . . . . . . . . ' +
          'B2+G3:16 . . . . . . . . . . . . . . . ' +
          'G2+D3:16 . . . . . . . . . . . . . . . ' +
          'A2+E3:16 . . . . . . . . . . . . . . .', 16),
      },
      {
        inst: 'guzheng', vol: 0.25, len: 3,
        steps: parsePattern(
          'D4 . E4 . A4 . B4 . D5 . B4 . A4 . G4 . ' +
          'B3 . D4 . G4 . A4 . B4 . A4 . G4 . E4 . ' +
          'G3 . B3 . D4 . E4 . G4 . E4 . D4 . B3 . ' +
          'A3 . D4 . E4 . A4 . B4 . A4 . E4 . D4 .', 3),
      },
      {
        inst: 'xiao', vol: 0.24, len: 4,
        steps: parsePattern(
          '. . . . A4:6 . . . . . B4:2 . D5:4 . . . ' +
          'B4:6 . . . . . A4:2 . G4:4 . . . E4:4 . . . ' +
          'D4:6 . . . . . E4:2 . G4:4 . . . A4:4 . . . ' +
          'E4:8 . . . . . . . A4:6 . . . . . G4:2 .', 4),
      },
      {
        inst: 'guqin', vol: 0.28, len: 12,
        steps: parsePattern(
          'D2:14 . . . . . . . . . . . . . . . ' +
          'B1:14 . . . . . . . . . . . . . . . ' +
          'G1:14 . . . . . . . . . . . . . . . ' +
          'A1:14 . . . . . . . . . . . . . . .', 14),
      },
      {
        inst: 'drum', vol: 0.2,
        drums: parseDrums(
          'B . . . . . . . . . . . . . . . ' +
          '. . . . . . . . . . . . . . . . ' +
          'B . . . . . . . . . . . . . . . ' +
          '. . . . . . . . . . . . W . . .'),
      },
    ],
  },

  // 2. 初霞鎮《初霞坊市》：G 宮調式 (G A B D E) · 88 BPM · 宗門山腳安寧晨景、古琴流水與竹笛
  village: {
    bpm: 88,
    loop: true,
    steps: 64,
    gain: 0.74,
    voices: [
      {
        inst: 'guzheng', vol: 0.24, len: 3,
        steps: parsePattern(
          'G3 . B3 . D4 . G4 . D3 . A3 . D4 . E4 . ' +
          'E3 . G3 . B3 . E4 . G3 . B3 . D4 . G4 . ' +
          'A3 . D4 . E4 . A4 . G3 . B3 . D4 . E4 . ' +
          'D3 . A3 . E4 . D4 . G3 . B3 . D4 . B3 .', 3),
      },
      {
        inst: 'dizi', vol: 0.22, len: 4,
        steps: parsePattern(
          'D5:4 . . . E5:2 . D5:2 . B4:4 . . . A4:4 . . . ' +
          'G4:4 . . . A4:2 . B4:2 . D5:6 . . . . . E5:2 . ' +
          'E5:4 . . . G5:2 . E5:2 . D5:4 . . . B4:4 . . . ' +
          'A4:4 . . . B4:2 . A4:2 . G4:6 . . . . . . .', 4),
      },
      {
        inst: 'guqin', vol: 0.27, len: 8,
        steps: parsePattern(
          'G2:7 . . . . . . . D2:7 . . . . . . . ' +
          'E2:7 . . . . . . . G2:7 . . . . . . . ' +
          'A2:7 . . . . . . . E2:7 . . . . . . . ' +
          'D2:7 . . . . . . . G2:7 . . . . . . .', 7),
      },
      {
        inst: 'drum', vol: 0.14,
        drums: parseDrums(
          'B . . . W . . . . . W . . . . . ' +
          '. . . . W . . . . . . . W . . . ' +
          '. . . . W . . . . . W . . . . . ' +
          '. . . . W . . . B . . . . . . .'),
      },
    ],
  },

  // 3. 靈藥外野《靈藥清風》：D 徵調式 (D E G A B) · 104 BPM · 輕快採藥練劍、琵琶竹笛與梆子
  meadow: {
    bpm: 104,
    loop: true,
    steps: 64,
    gain: 0.76,
    voices: [
      {
        inst: 'pipa', vol: 0.22, len: 2,
        steps: parsePattern(
          'D4 . A4 . B4 . A4 . G4 . D4 . E4 . G4 . ' +
          'A4 . B4 . D5 . B4 . A4 . G4 . E4 . D4 . ' +
          'G4 . B4 . D5 . B4 . E4 . G4 . B4 . G4 . ' +
          'A4 . E4 . G4 . A4 . D4 . A4 . E4 . D4 .', 2),
      },
      {
        inst: 'dizi', vol: 0.23, len: 3,
        steps: parsePattern(
          'D5:4 . . . E5:2 . D5:2 . B4:4 . . . A4:4 . . . ' +
          'G4:2 . A4:2 . B4:4 . . . A4:6 . . . . . . . ' +
          'B4:4 . . . D5:2 . E5:2 . D5:4 . . . B4:4 . . . ' +
          'A4:2 . G4:2 . E4:4 . . . D4:6 . . . . . . .', 3),
      },
      {
        inst: 'guqin', vol: 0.26, len: 6,
        steps: parsePattern(
          'D2:6 . . . . . A2:2 . G2:6 . . . . . D2:2 . ' +
          'A2:6 . . . . . E2:2 . D2:6 . . . . . A2:2 . ' +
          'G2:6 . . . . . D2:2 . E2:6 . . . . . B2:2 . ' +
          'A2:6 . . . . . E2:2 . D2:6 . . . . . A2:2 .', 6),
      },
      {
        inst: 'drum', vol: 0.18,
        drums: parseDrums(
          'T . . . W . T . T . . . W . . . ' +
          'T . . . W . T . T . W . T . W . ' +
          'T . . . W . T . T . . . W . . . ' +
          'T . . . W . T . T . T . W . . .'),
      },
    ],
  },

  // 4. 妖霧林《妖霧深林》：E 羽調式 (E G A B D) 夾妖異半音 · 96 BPM · 迷霧山林、洞簫古箏與排鼓
  forest: {
    bpm: 96,
    loop: true,
    steps: 64,
    gain: 0.76,
    voices: [
      {
        inst: 'yunpad', vol: 0.2, len: 16,
        steps: parsePattern(
          'E2+B2:15 . . . . . . . . . . . . . . . ' +
          'C2+G2:15 . . . . . . . . . . . . . . . ' +
          'D2+A2:15 . . . . . . . . . . . . . . . ' +
          'B1+F#2:15 . . . . . . . . . . . . . . .', 15),
      },
      {
        inst: 'guzheng', vol: 0.23, len: 2,
        steps: parsePattern(
          'E3 . B3 . G3 . F3 . E3 . B3 . D4 . . . ' +
          'C3 . G3 . E3 . D3 . C3 . G3 . B3 . . . ' +
          'D3 . A3 . G3 . E3 . D3 . A3 . B3 . . . ' +
          'B2 . F#3 . E3 . . . B2 . F#3 . A3 . G3 .', 2),
      },
      {
        inst: 'xiao', vol: 0.23, len: 4,
        steps: parsePattern(
          '. . . . B4:4 . . . A4:2 . G4:2 . E4:4 . . . ' +
          '. . . . G4:4 . . . A4:2 . B4:2 . G4:4 . . . ' +
          '. . . . A4:4 . . . G4:2 . E4:2 . D4:4 . . . ' +
          'F#4:6 . . . . . G4:2 . E4:6 . . . . . . .', 4),
      },
      {
        inst: 'drum', vol: 0.22,
        drums: parseDrums(
          'K . . W . . T . . . W . T . . . ' +
          'K . . W . . T . W . . T . W . . ' +
          'K . . W . . T . . . W . T . . . ' +
          'K . T . K . W . T . T W C . . .'),
      },
    ],
  },

  // 5. 幽冥礦墟《幽冥鬼礦》：A 羽調式＋鬼氣變音 · 74 BPM · 廢棄靈礦、如泣如訴二胡、青銅古鐘與稀疏古箏
  mine: {
    bpm: 74,
    loop: true,
    steps: 64,
    gain: 0.78,
    voices: [
      {
        inst: 'yunpad', vol: 0.22, len: 16,
        steps: parsePattern(
          'A1+E2:16 . . . . . . . . . . . . . . . ' +
          'F1+C2:16 . . . . . . . . . . . . . . . ' +
          'G1+D2:16 . . . . . . . . . . . . . . . ' +
          'E1+B1:16 . . . . . . . . . . . . . . .', 16),
      },
      {
        inst: 'erhu', vol: 0.23, len: 6,
        steps: parsePattern(
          'A4:6 . . . . . G4:2 . E4:6 . . . . . . . ' +
          'F4:6 . . . . . E4:2 . C4:6 . . . . . . . ' +
          'D4:6 . . . . . E4:2 . G4:4 . . . E4:4 . . . ' +
          'D#4:4 . . . E4:8 . . . . . . . . . . .', 6),
      },
      {
        inst: 'guzheng', vol: 0.19, len: 4,
        steps: parsePattern(
          '. . E5:4 . . . C5:4 . . . A4:4 . . . . . ' +
          '. . F5:4 . . . E5:4 . . . C5:4 . . . . . ' +
          '. . D5:4 . . . B4:4 . . . G4:4 . . . . . ' +
          '. . B4:4 . . . G#4:4 . . . E4:6 . . . . .', 4),
      },
      {
        inst: 'drum', vol: 0.2,
        drums: parseDrums(
          'B . . . . . . . K . . . . . . . ' +
          '. . . . . . W . K . . . . . . . ' +
          'B . . . . . . . K . . . . . . . ' +
          '. . . . . . W . K . . . K . . .'),
      },
    ],
  },

  // 6. 野外戰鬥《劍起風雲》：D 羽調式 (D F G A C) · 138 BPM · 十面埋伏急琵琶、大堂鼓武場、凌厲竹笛與二胡
  battle: {
    bpm: 138,
    loop: true,
    steps: 64,
    gain: 0.82,
    voices: [
      {
        inst: 'guqin', vol: 0.3, len: 2,
        steps: parsePattern(
          'D2 . D2 . D2 . A2 . D2 . D2 . F2 . G2 . ' +
          'C2 . C2 . C2 . G2 . C2 . C2 . D2 . F2 . ' +
          'G2 . G2 . G2 . D2 . F2 . F2 . C2 . F2 . ' +
          'A1 . A1 . A1 . E2 . A1 . C2 . D2 . A2 .', 2),
      },
      {
        inst: 'pipa', vol: 0.25, len: 1,
        steps: parsePattern(
          'D4 F4 A4 F4 D4 F4 A4 C5 D4 F4 A4 F4 G4 A4 C5 A4 ' +
          'C4 F4 G4 F4 C4 E4 G4 C5 C4 E4 G4 E4 D4 F4 G4 F4 ' +
          'G3 C4 D4 C4 G3 D4 F4 D4 F3 A3 C4 A3 F3 C4 D4 C4 ' +
          'A3 C4 E4 C4 A3 E4 G4 E4 A3 C4 E4 G4 A4 G4 E4 C4', 1),
      },
      {
        inst: 'dizi', vol: 0.24, len: 3,
        steps: parsePattern(
          'D5:3 . . . A4:2 . C5:2 . D5:4 . . . F5:2 . G5:2 . ' +
          'F5:3 . . . D5:2 . C5:2 . G4:6 . . . . . A4:2 . ' +
          'C5:3 . . . G4:2 . A4:2 . C5:4 . . . D5:2 . C5:2 . ' +
          'A4:6 . . . . . C5:2 . D5:6 . . . . . . .', 3),
      },
      {
        inst: 'drum', vol: 0.3,
        drums: parseDrums(
          'K . W . T . W . K . K . T . C . ' +
          'K . W . T . W . K . W . T . T . ' +
          'K . W . T . W . K . K . T . C . ' +
          'K . T . K . T . K T K T C . W .'),
      },
    ],
  },

  // 7. Boss 決戰《幽冥骨將》：E 羽調式＋戲劇半音 · 150 BPM · 狂急琵琶輪指、哀厲二胡、戰號嗩吶與大堂鼓銅鑼
  boss: {
    bpm: 150,
    loop: true,
    steps: 64,
    gain: 0.86,
    voices: [
      {
        inst: 'pipa', vol: 0.26, len: 1,
        steps: parsePattern(
          'E4 B4 E5 B4 E4 B4 G5 E5 F4 C5 F5 C5 F4 C5 A5 F5 ' +
          'E4 B4 E5 B4 D4 A4 D5 A4 B3 F#4 B4 D#5 B4 F#4 B3 F#4 ' +
          'C4 G4 C5 G4 C4 G4 E5 C5 A3 E4 A4 E4 A3 E4 C5 A4 ' +
          'B3 F#4 B4 F#4 C4 G4 C5 G4 B3 F#4 B4 D#5 F#5 D#5 B4 F#4', 1),
      },
      {
        inst: 'guqin', vol: 0.34, len: 2,
        steps: parsePattern(
          'E2 E2 B1 E2 E2 G2 F2 E2 F2 F2 C2 F2 F2 A2 G2 F2 ' +
          'E2 E2 B1 E2 D2 D2 A1 D2 B1 B1 F#1 B1 B1 D#2 F#2 B2 ' +
          'C2 C2 G1 C2 C2 E2 D2 C2 A1 A1 E1 A1 A1 C2 B1 A1 ' +
          'B1 B1 F#1 B1 C2 C2 G1 C2 B1 B1 D#2 F#2 B2 F#2 D#2 B1', 1),
      },
      {
        inst: 'suona', vol: 0.22, len: 3,
        steps: parsePattern(
          'E5:4 . . . G5:2 . F5:2 . E5:4 . . . B4:4 . . . ' +
          'D5:3 . . . E5:2 . D#5:3 . B4:6 . . . . . . . ' +
          'G5:4 . . . E5:2 . D5:2 . A4:4 . . . C5:2 . B4:2 . ' +
          'B4:4 . . . D#5:2 . F#5:2 . E5:6 . . . . . . .', 3),
      },
      {
        inst: 'erhu', vol: 0.2, len: 8,
        steps: parsePattern(
          'E4:8 . . . . . . . F4:8 . . . . . . . ' +
          'E4:4 . . . D4:4 . . . B3:8 . . . . . . . ' +
          'C4:8 . . . . . . . A3:8 . . . . . . . ' +
          'B3:4 . . . C4:4 . . . B3:8 . . . . . . .', 8),
      },
      {
        inst: 'drum', vol: 0.32,
        drums: parseDrums(
          'K K W . T . K . K K C . T . T W ' +
          'K K W . T . K . K T K T B . C . ' +
          'K K W . T . K . K K C . T . T W ' +
          'K T K T K T K T B . C . K K T .'),
      },
    ],
  },

  // 8. 破關慶典《內門薦令》：D 宮調式 (D E F# A B) · 112 BPM · 凱旋禮樂、華麗古箏滿弦琶音、竹笛與編鐘
  victory: {
    bpm: 112,
    loop: true,
    steps: 64,
    gain: 0.8,
    voices: [
      {
        inst: 'dizi', vol: 0.26, len: 4,
        steps: parsePattern(
          'D5:4 . . . F#5:2 . A5:2 . A5:6 . . . . . B5:2 . ' +
          'A5:4 . . . F#5:2 . E5:2 . D5:6 . . . . . . . ' +
          'B5:4 . . . A5:2 . F#5:2 . E5:4 . . . F#5:4 . . . ' +
          'A5:4 . . . F#5:2 . E5:2 . D5:8 . . . . . . .', 4),
      },
      {
        inst: 'guzheng', vol: 0.25, len: 2,
        steps: parsePattern(
          'D4 E4 F#4 A4 B4 D5 B4 A4 F#4 A4 D5 E5 F#5 E5 D5 A4 ' +
          'B3 D4 E4 F#4 A4 B4 A4 F#4 D4 E4 F#4 A4 F#4 E4 D4 A3 ' +
          'G3 B3 D4 E4 G4 B4 A4 G4 A3 D4 E4 F#4 A4 E4 F#4 A4 ' +
          'D4 F#4 A4 B4 D5 E5 F#5 D5 A4 F#4 E4 D4 D5 A4 F#4 D4', 2),
      },
      {
        inst: 'guqin', vol: 0.27, len: 8,
        steps: parsePattern(
          'D2:8 . . . . . . . A1:8 . . . . . . . ' +
          'B1:8 . . . . . . . D2:8 . . . . . . . ' +
          'G1:8 . . . . . . . A1:8 . . . . . . . ' +
          'D2:8 . . . . . . . D2:8 . . . . . . .', 8),
      },
      {
        inst: 'drum', vol: 0.24,
        drums: parseDrums(
          'B . . . T . W . K . K . T . . . ' +
          'K . . . T . W . K . T T B . C . ' +
          'K . . . T . W . K . . . T . . . ' +
          'K . T . K . T . B . C . . . . .'),
      },
    ],
  },

  // 9. 身殞重傷《道消身殞》：A 羽調式 (A C D E G) · 62 BPM · 單次演奏：古鐘落下，二胡洞簫哀嘆
  death: {
    bpm: 62,
    loop: false,
    steps: 32,
    gain: 0.76,
    voices: [
      {
        inst: 'erhu', vol: 0.24, len: 6,
        steps: parsePattern(
          'E4:6 . . . . . D4:2 . C4:6 . . . . . A3:2 . ' +
          'C4:4 . . . A3:4 . . . E3:8 . . . . . . .', 6),
      },
      {
        inst: 'xiao', vol: 0.22, len: 8,
        steps: parsePattern(
          'A4:8 . . . . . . . G4:8 . . . . . . . ' +
          'E4:8 . . . . . . . A3:8 . . . . . . .', 8),
      },
      {
        inst: 'guqin', vol: 0.26, len: 8,
        steps: parsePattern(
          'A2:8 . . . . . . . G2:8 . . . . . . . ' +
          'E2:8 . . . . . . . A1:8 . . . . . . .', 8),
      },
      {
        inst: 'drum', vol: 0.24,
        drums: parseDrums(
          'B . . . . . . . . . . . . . . . ' +
          'B . . . . . . . . . . . . . . .'),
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

  #active = null; // { id, track, gainNode, nodes, step, nextTime, finished }
  #fading = new Set(); // { gainNode, nodes, timer }
  #timer = 0;
  #paused = Boolean(globalThis.document?.hidden);
  #disposed = false;

  constructor({ onTrackChange = null } = {}) {
    this.onTrackChange = onTrackChange;
  }

  shouldPlay() {
    return !this.#disposed && this.enabled && !this.muted && !this.#paused && this.volume > 0.001;
  }

  setPaused(paused) {
    this.#paused = Boolean(paused);
    this.#updateGainAndPlayback();
  }

  attach(audioCtx, destination) {
    if (this.#ctx === audioCtx || this.#disposed) return;
    this.#ctx = audioCtx;
    this.#dest = destination;

    this.#musicGain = audioCtx.createGain();
    this.#musicGain.gain.value = this.shouldPlay() ? this.volume : 0;
    this.#musicGain.connect(destination);

    // 柔和短反射空間感（32ms / 53ms，不會產生重複回音感）
    this.#dryGain = audioCtx.createGain();
    this.#dryGain.gain.value = 0.92;
    this.#dryGain.connect(this.#musicGain);

    this.#reverbIn = audioCtx.createGain();
    this.#reverbIn.gain.value = 0.1;

    const d1 = audioCtx.createDelay(0.2);
    const d2 = audioCtx.createDelay(0.2);
    d1.delayTime.value = 0.032;
    d2.delayTime.value = 0.053;

    const lp1 = audioCtx.createBiquadFilter();
    lp1.type = 'lowpass';
    lp1.frequency.value = 1150;
    const lp2 = audioCtx.createBiquadFilter();
    lp2.type = 'lowpass';
    lp2.frequency.value = 950;

    const fb1 = audioCtx.createGain();
    const fb2 = audioCtx.createGain();
    fb1.gain.value = 0.16;
    fb2.gain.value = 0.14;

    this.#reverbIn.connect(d1).connect(lp1).connect(this.#musicGain);
    lp1.connect(fb1).connect(d2);
    this.#reverbIn.connect(d2).connect(lp2).connect(this.#musicGain);
    lp2.connect(fb2).connect(d1);

    if (this.shouldPlay() && audioCtx.state === 'running') {
      this.#ensureScheduler();
      this.syncTrack(true);
    }
  }

  #killTrackGroup(group) {
    if (!group) return;
    if (group.timer) clearTimeout(group.timer);
    for (const node of [...group.nodes]) {
      try { node.stop(0); } catch { /* already stopped */ }
      try { node.disconnect(); } catch { /* noop */ }
    }
    group.nodes.clear();
    try { group.gainNode.disconnect(); } catch { /* noop */ }
  }

  #clearFading() {
    for (const old of [...this.#fading]) {
      this.#killTrackGroup(old);
      this.#fading.delete(old);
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
    this.#clearFading();
    if (this.#active) {
      this.#killTrackGroup(this.#active);
      this.#active = null;
    }
  }

  #updateGainAndPlayback() {
    if (!this.shouldPlay()) {
      this.stopAll();
      return;
    }
    if (!this.#ctx || !this.#musicGain) return;
    if (this.#ctx.state !== 'running') return;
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

  triggerVictory(durationSec = 24) {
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
    if (!this.#ctx || !this.#dryGain || !this.shouldPlay() || this.#ctx.state !== 'running') {
      this.currentTrackId = desired;
      return;
    }
    if (!forceRestart && this.#active?.id === desired && !this.#active.finished) return;
    if (this.#active?.id === desired && !forceRestart) return;

    const now = this.#ctx.currentTime;
    const fadeOut = forceRestart ? 0.06 : 0.16;
    const fadeIn = 0.22;

    // 清除任何先前正在淡出的殘留音軌，保證絕不出現雙曲重疊
    this.#clearFading();

    if (this.#active) {
      const prev = this.#active;
      this.#active = null;
      const g = prev.gainNode.gain;
      if (typeof g.cancelAndHoldAtTime === 'function') {
        g.cancelAndHoldAtTime(now);
      } else {
        g.cancelScheduledValues(now);
        g.setValueAtTime(Math.min(prev.track.gain, Math.max(0.0001, g.value)), now);
      }
      g.linearRampToValueAtTime(0, now + fadeOut);
      const fadingEntry = { gainNode: prev.gainNode, nodes: prev.nodes, timer: 0 };
      fadingEntry.timer = setTimeout(() => {
        this.#killTrackGroup(fadingEntry);
        this.#fading.delete(fadingEntry);
      }, (fadeOut + 0.05) * 1000);
      this.#fading.add(fadingEntry);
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
      nodes: new Set(),
      step: 0,
      nextTime: now + 0.06,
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

  #trackNode(bucket, node) {
    bucket.add(node);
    return node;
  }

  #getNoiseBuffer() {
    if (!this.#noiseBuffer) {
      this.#noiseBuffer = this.#ctx.createBuffer(1, Math.floor(this.#ctx.sampleRate * 0.25), this.#ctx.sampleRate);
      const data = this.#noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    return this.#noiseBuffer;
  }

  #tick() {
    if (!this.shouldPlay() || !this.#ctx || this.#ctx.state !== 'running') {
      if (!this.shouldPlay()) this.stopAll();
      return;
    }
    const desired = this.resolveDesiredTrack();
    if (this.#active?.id !== desired) this.syncTrack();

    if (!this.#active || this.#active.finished) return;

    const now = this.#ctx.currentTime;
    const lookahead = 0.12;
    const active = this.#active;
    const stepDur = 60 / active.track.bpm / 4;

    // 絕不把音符排程在過去時間點，避免卡頓後多拍同時擠在一起發聲
    if (active.nextTime < now + 0.01) active.nextTime = now + 0.03;

    let scheduled = 0;
    while (active.nextTime < now + lookahead && scheduled < 2) {
      this.#scheduleStep(active, active.step, active.nextTime, stepDur);
      active.nextTime += stepDur;
      active.step += 1;
      scheduled += 1;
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
    const bucket = active.nodes;
    for (const voice of active.track.voices) {
      if (voice.inst === 'drum') {
        const hit = voice.drums[stepIdx % voice.drums.length];
        if (hit) this.#playDrum(dest, bucket, hit, time, voice.vol);
        continue;
      }
      const ev = voice.steps[stepIdx % voice.steps.length];
      if (!ev) continue;
      const dur = ev.len * stepDur;
      for (const freq of ev.freqs) {
        this.#playVoice(dest, bucket, voice.inst, freq, time, dur, voice.vol / Math.sqrt(ev.freqs.length));
      }
    }
  }

  #playVoice(dest, bucket, inst, freq, time, dur, vol) {
    const ctx = this.#ctx;
    const env = ctx.createGain();

    // 古箏：亮澤撥弦 + 泛音 + 細微弦張力滑音
    if (inst === 'guzheng') {
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const osc3 = ctx.createOscillator();
      const g2 = ctx.createGain();
      const g3 = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      osc1.type = 'triangle';
      osc2.type = 'sine';
      osc3.type = 'sine';
      osc1.frequency.setValueAtTime(freq * 1.012, time);
      osc1.frequency.exponentialRampToValueAtTime(freq, time + 0.022);
      osc2.frequency.setValueAtTime(freq * 2, time);
      osc3.frequency.setValueAtTime(freq * 3, time);
      g2.gain.value = 0.28;
      g3.gain.value = 0.09;

      filter.type = 'lowpass';
      filter.Q.value = 1.4;
      filter.frequency.setValueAtTime(Math.min(4400, freq * 6.5), time);
      filter.frequency.exponentialRampToValueAtTime(Math.max(520, freq * 1.5), time + Math.max(0.24, dur * 1.2));

      const tail = Math.max(0.38, dur * 1.45);
      env.gain.setValueAtTime(0.0001, time);
      env.gain.linearRampToValueAtTime(vol, time + 0.004);
      env.gain.exponentialRampToValueAtTime(0.0001, time + tail);

      osc1.connect(filter);
      osc2.connect(g2).connect(filter);
      osc3.connect(g3).connect(filter);
      filter.connect(env).connect(dest);
      this.#trackNode(bucket, osc1);
      this.#trackNode(bucket, osc2);
      this.#trackNode(bucket, osc3);
      osc1.start(time); osc2.start(time); osc3.start(time);
      osc1.stop(time + tail + 0.02); osc2.stop(time + tail + 0.02); osc3.stop(time + tail + 0.02);
      osc1.onended = () => {
        bucket.delete(osc1); bucket.delete(osc2); bucket.delete(osc3);
        osc1.disconnect(); osc2.disconnect(); osc3.disconnect(); g2.disconnect(); g3.disconnect(); filter.disconnect(); env.disconnect();
      };
      return;
    }

    // 琵琶：清脆顆粒感、快速撥片衝擊、適合戰鬥輪指與掃弦
    if (inst === 'pipa') {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq * 1.018, time);
      osc.frequency.exponentialRampToValueAtTime(freq, time + 0.014);

      filter.type = 'bandpass';
      filter.Q.value = 1.2;
      filter.frequency.setValueAtTime(Math.min(3600, freq * 4.2), time);
      filter.frequency.exponentialRampToValueAtTime(Math.max(600, freq * 1.3), time + 0.14);

      const tail = Math.max(0.14, Math.min(0.32, dur * 1.1));
      env.gain.setValueAtTime(0.0001, time);
      env.gain.linearRampToValueAtTime(vol * 1.15, time + 0.003);
      env.gain.exponentialRampToValueAtTime(0.0001, time + tail);

      osc.connect(filter).connect(env).connect(dest);
      this.#trackNode(bucket, osc);
      osc.start(time);
      osc.stop(time + tail + 0.02);
      osc.onended = () => { bucket.delete(osc); osc.disconnect(); filter.disconnect(); env.disconnect(); };
      return;
    }

    // 竹笛：清亮悠揚、笛膜泛音 + 細微滑音與抖音
    if (inst === 'dizi') {
      const osc = ctx.createOscillator();
      const over = ctx.createOscillator();
      const overG = ctx.createGain();
      const lfo = ctx.createOscillator();
      const lfoG = ctx.createGain();
      const filter = ctx.createBiquadFilter();

      osc.type = 'sine';
      over.type = 'triangle';
      osc.frequency.setValueAtTime(freq * 0.985, time);
      osc.frequency.exponentialRampToValueAtTime(freq, time + 0.035);
      over.frequency.setValueAtTime(freq * 2, time);
      overG.gain.value = 0.15;

      lfo.type = 'sine';
      lfo.frequency.value = 5.6;
      lfoG.gain.setValueAtTime(0.001, time);
      lfoG.gain.linearRampToValueAtTime(freq * 0.0085, time + Math.min(0.18, dur * 0.45));
      lfo.connect(lfoG).connect(osc.frequency);

      filter.type = 'lowpass';
      filter.frequency.value = 3200;

      const att = Math.min(0.045, dur * 0.22);
      const stop = time + dur + 0.07;
      env.gain.setValueAtTime(0.0001, time);
      env.gain.linearRampToValueAtTime(vol, time + att);
      env.gain.setValueAtTime(vol * 0.88, time + dur * 0.82);
      env.gain.exponentialRampToValueAtTime(0.0001, stop);

      osc.connect(filter);
      over.connect(overG).connect(filter);
      filter.connect(env).connect(dest);
      this.#trackNode(bucket, osc); this.#trackNode(bucket, over); this.#trackNode(bucket, lfo);
      osc.start(time); over.start(time); lfo.start(time);
      osc.stop(stop + 0.02); over.stop(stop + 0.02); lfo.stop(stop + 0.02);
      osc.onended = () => {
        bucket.delete(osc); bucket.delete(over); bucket.delete(lfo);
        osc.disconnect(); over.disconnect(); overG.disconnect(); lfo.disconnect(); lfoG.disconnect(); filter.disconnect(); env.disconnect();
      };
      return;
    }

    // 洞簫：溫潤低沉、空靈氣韻
    if (inst === 'xiao') {
      const osc = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lfoG = ctx.createGain();
      const breath = ctx.createBufferSource();
      const bFilt = ctx.createBiquadFilter();
      const bGain = ctx.createGain();
      const filter = ctx.createBiquadFilter();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * 0.99, time);
      osc.frequency.exponentialRampToValueAtTime(freq, time + 0.06);
      lfo.type = 'sine';
      lfo.frequency.value = 4.3;
      lfoG.gain.value = freq * 0.006;
      lfo.connect(lfoG).connect(osc.frequency);

      breath.buffer = this.#getNoiseBuffer();
      breath.loop = true;
      bFilt.type = 'bandpass';
      bFilt.frequency.value = Math.min(1800, freq * 1.8);
      bFilt.Q.value = 3.2;
      bGain.gain.value = 0.07;

      filter.type = 'lowpass';
      filter.frequency.value = 1850;

      const att = Math.min(0.09, dur * 0.3);
      const stop = time + dur + 0.14;
      env.gain.setValueAtTime(0.0001, time);
      env.gain.linearRampToValueAtTime(vol, time + att);
      env.gain.setValueAtTime(vol * 0.84, time + dur * 0.78);
      env.gain.exponentialRampToValueAtTime(0.0001, stop);

      osc.connect(filter);
      breath.connect(bFilt).connect(bGain).connect(filter);
      filter.connect(env).connect(dest);
      this.#trackNode(bucket, osc); this.#trackNode(bucket, lfo); this.#trackNode(bucket, breath);
      osc.start(time); lfo.start(time); breath.start(time);
      osc.stop(stop + 0.02); lfo.stop(stop + 0.02); breath.stop(stop + 0.02);
      osc.onended = () => {
        bucket.delete(osc); bucket.delete(lfo); bucket.delete(breath);
        osc.disconnect(); lfo.disconnect(); lfoG.disconnect(); breath.disconnect(); bFilt.disconnect(); bGain.disconnect(); filter.disconnect(); env.disconnect();
      };
      return;
    }

    // 二胡：弓弦韻味、鼻音共振峰與深情滑音揉弦
    if (inst === 'erhu') {
      const osc = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lfoG = ctx.createGain();
      const formant = ctx.createBiquadFilter();
      const lp = ctx.createBiquadFilter();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq * 0.972, time);
      osc.frequency.exponentialRampToValueAtTime(freq, time + 0.065);

      lfo.type = 'sine';
      lfo.frequency.value = 5.8;
      lfoG.gain.setValueAtTime(0.001, time);
      lfoG.gain.linearRampToValueAtTime(freq * 0.012, time + Math.min(0.24, dur * 0.5));
      lfo.connect(lfoG).connect(osc.frequency);

      formant.type = 'peaking';
      formant.frequency.value = 1150;
      formant.Q.value = 2.4;
      formant.gain.value = 6;

      lp.type = 'lowpass';
      lp.frequency.value = 2100;

      const att = Math.min(0.085, dur * 0.25);
      const stop = time + dur + 0.14;
      env.gain.setValueAtTime(0.0001, time);
      env.gain.linearRampToValueAtTime(vol * 0.72, time + att);
      env.gain.setValueAtTime(vol * 0.65, time + dur * 0.85);
      env.gain.exponentialRampToValueAtTime(0.0001, stop);

      osc.connect(formant).connect(lp).connect(env).connect(dest);
      this.#trackNode(bucket, osc); this.#trackNode(bucket, lfo);
      osc.start(time); lfo.start(time);
      osc.stop(stop + 0.02); lfo.stop(stop + 0.02);
      osc.onended = () => {
        bucket.delete(osc); bucket.delete(lfo);
        osc.disconnect(); lfo.disconnect(); lfoG.disconnect(); formant.disconnect(); lp.disconnect(); env.disconnect();
      };
      return;
    }

    // 雲海靈韻 Pad：仙山溫潤空靈背景鋪底
    if (inst === 'yunpad') {
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      osc1.type = 'triangle';
      osc2.type = 'sine';
      osc1.frequency.setValueAtTime(freq, time);
      osc2.frequency.setValueAtTime(freq * 2, time);
      osc1.detune.value = -5;
      osc2.detune.value = 5;

      filter.type = 'lowpass';
      filter.frequency.value = 680;
      filter.Q.value = 0.6;

      const att = Math.min(0.45, dur * 0.35);
      const stop = time + dur + 0.4;
      env.gain.setValueAtTime(0.0001, time);
      env.gain.linearRampToValueAtTime(vol * 0.72, time + att);
      env.gain.setValueAtTime(vol * 0.64, time + dur);
      env.gain.exponentialRampToValueAtTime(0.0001, stop);

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(env).connect(dest);
      this.#trackNode(bucket, osc1); this.#trackNode(bucket, osc2);
      osc1.start(time); osc2.start(time);
      osc1.stop(stop + 0.02); osc2.stop(stop + 0.02);
      osc1.onended = () => {
        bucket.delete(osc1); bucket.delete(osc2);
        osc1.disconnect(); osc2.disconnect(); filter.disconnect(); env.disconnect();
      };
      return;
    }

    // 戰號／嗩吶（控制溫潤不刺耳，用於 Boss 決戰張力）
    if (inst === 'suona') {
      const osc = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lfoG = ctx.createGain();
      const peak = ctx.createBiquadFilter();
      const lp = ctx.createBiquadFilter();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq * 0.98, time);
      osc.frequency.exponentialRampToValueAtTime(freq, time + 0.03);
      lfo.type = 'sine';
      lfo.frequency.value = 6.2;
      lfoG.gain.value = freq * 0.009;
      lfo.connect(lfoG).connect(osc.frequency);

      peak.type = 'peaking';
      peak.frequency.value = 1400;
      peak.Q.value = 2.0;
      peak.gain.value = 5;

      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(900, time);
      lp.frequency.linearRampToValueAtTime(2400, time + 0.04);
      lp.frequency.exponentialRampToValueAtTime(1400, time + Math.max(0.12, dur));

      const stop = time + dur + 0.08;
      env.gain.setValueAtTime(0.0001, time);
      env.gain.linearRampToValueAtTime(vol * 0.68, time + 0.022);
      env.gain.setValueAtTime(vol * 0.58, time + dur * 0.82);
      env.gain.exponentialRampToValueAtTime(0.0001, stop);

      osc.connect(peak).connect(lp).connect(env).connect(dest);
      this.#trackNode(bucket, osc); this.#trackNode(bucket, lfo);
      osc.start(time); lfo.start(time);
      osc.stop(stop + 0.02); lfo.stop(stop + 0.02);
      osc.onended = () => {
        bucket.delete(osc); bucket.delete(lfo);
        osc.disconnect(); lfo.disconnect(); lfoG.disconnect(); peak.disconnect(); lp.disconnect(); env.disconnect();
      };
      return;
    }

    // 預設：古琴散音低音（沉靜蒼古）
    const osc = ctx.createOscillator();
    const sub = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    osc.type = 'triangle';
    sub.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);
    sub.frequency.setValueAtTime(freq, time);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(1100, freq * 4), time);
    filter.frequency.exponentialRampToValueAtTime(Math.max(240, freq * 1.4), time + Math.max(0.3, dur));

    const stop = time + Math.max(0.32, dur * 1.15);
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(vol, time + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, stop);

    osc.connect(filter);
    sub.connect(filter);
    filter.connect(env).connect(dest);
    this.#trackNode(bucket, osc); this.#trackNode(bucket, sub);
    osc.start(time); sub.start(time);
    osc.stop(stop + 0.02); sub.stop(stop + 0.02);
    osc.onended = () => {
      bucket.delete(osc); bucket.delete(sub);
      osc.disconnect(); sub.disconnect(); filter.disconnect(); env.disconnect();
    };
  }

  #playDrum(dest, bucket, kind, time, vol) {
    const ctx = this.#ctx;

    // K: 大堂戰鼓, T: 排鼓/小堂鼓
    if (kind === 'K' || kind === 'T') {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = 'sine';
      const f0 = kind === 'K' ? 118 : 210;
      const f1 = kind === 'K' ? 46 : 98;
      const dur = kind === 'K' ? 0.25 : 0.13;
      osc.frequency.setValueAtTime(f0, time);
      osc.frequency.exponentialRampToValueAtTime(f1, time + dur);
      env.gain.setValueAtTime(0.0001, time);
      env.gain.linearRampToValueAtTime(vol * (kind === 'K' ? 1.15 : 0.78), time + 0.004);
      env.gain.exponentialRampToValueAtTime(0.0001, time + dur);
      osc.connect(env).connect(dest);
      this.#trackNode(bucket, osc);
      osc.start(time);
      osc.stop(time + dur + 0.02);
      osc.onended = () => { bucket.delete(osc); osc.disconnect(); env.disconnect(); };
      return;
    }

    // W: 中式木魚／梆子（道觀與武場靈魂點綴）
    if (kind === 'W') {
      const osc = ctx.createOscillator();
      const bp = ctx.createBiquadFilter();
      const env = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(980, time);
      osc.frequency.exponentialRampToValueAtTime(760, time + 0.055);
      bp.type = 'bandpass';
      bp.frequency.value = 1120;
      bp.Q.value = 4.5;
      env.gain.setValueAtTime(0.0001, time);
      env.gain.linearRampToValueAtTime(vol * 0.9, time + 0.003);
      env.gain.exponentialRampToValueAtTime(0.0001, time + 0.075);
      osc.connect(bp).connect(env).connect(dest);
      this.#trackNode(bucket, osc);
      osc.start(time);
      osc.stop(time + 0.085);
      osc.onended = () => { bucket.delete(osc); osc.disconnect(); bp.disconnect(); env.disconnect(); };
      return;
    }

    // B: 道觀古鐘／青銅編鐘
    if (kind === 'B') {
      const osc = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const osc3 = ctx.createOscillator();
      const g2 = ctx.createGain();
      const g3 = ctx.createGain();
      const env = ctx.createGain();
      osc.type = 'sine';
      osc2.type = 'sine';
      osc3.type = 'triangle';
      osc.frequency.setValueAtTime(293.66, time); // D4 古鐘基音
      osc2.frequency.setValueAtTime(293.66 * 2.41, time);
      osc3.frequency.setValueAtTime(293.66 * 0.5, time);
      g2.gain.value = 0.24;
      g3.gain.value = 0.35;
      env.gain.setValueAtTime(0.0001, time);
      env.gain.linearRampToValueAtTime(vol * 0.72, time + 0.008);
      env.gain.exponentialRampToValueAtTime(0.0001, time + 1.5);
      osc.connect(env);
      osc2.connect(g2).connect(env);
      osc3.connect(g3).connect(env);
      env.connect(dest);
      this.#trackNode(bucket, osc); this.#trackNode(bucket, osc2); this.#trackNode(bucket, osc3);
      osc.start(time); osc2.start(time); osc3.start(time);
      osc.stop(time + 1.55); osc2.stop(time + 1.55); osc3.stop(time + 1.55);
      osc.onended = () => {
        bucket.delete(osc); bucket.delete(osc2); bucket.delete(osc3);
        osc.disconnect(); osc2.disconnect(); osc3.disconnect(); g2.disconnect(); g3.disconnect(); env.disconnect();
      };
      return;
    }

    // C: 武場銅鈸／小鑼
    const src = ctx.createBufferSource();
    src.buffer = this.#getNoiseBuffer();
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 5400;
    bp.Q.value = 1.6;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(vol * 0.45, time + 0.004);
    env.gain.exponentialRampToValueAtTime(0.0001, time + 0.22);
    src.connect(bp).connect(env).connect(dest);
    this.#trackNode(bucket, src);
    src.start(time);
    src.stop(time + 0.24);
    src.onended = () => { bucket.delete(src); src.disconnect(); bp.disconnect(); env.disconnect(); };
  }

  dispose() {
    this.#disposed = true;
    this.stopAll();
  }
}

export default MusicSynth;
