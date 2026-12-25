# 隱藏之谷（Hidden Valley）AI Agent 總控與架構契約

> **文件定位**：本文件置於倉庫根目錄，為 **Claude / Codex / Antigravity** 三方協作開發的最高準則。所有 Agent 在修改或新增程式碼前，必須先閱讀本文件，並與既有三份規格書對齊：
> * [code_artifact.md](code_artifact.md) — 核心玩法、數值公式與資料表
> * [圖片素材規劃.md](圖片素材規劃.md) — 正式索引中的 152 個 PNG、27 個 SVG 與交付規格
> * [操作與UI設計規格書.md](操作與UI設計規格書.md) — 輸入狀態機、CSS Tokens 與 HUD/視窗規格

---

## 1. 全域硬性規範與統一修正

1. **零框架純靜態架構**：禁止引入 React / Vue / Vite / Webpack / Tailwind 或任何外部 CDN 函式庫；一律使用 **HTML5 Canvas 2D + CSS3 + Vanilla JS（ES Modules）**。
2. **本機伺服器啟動規定（解決 CORS）**：因使用 ES Modules 與 `fetch('assets/manifest.json')`，**嚴禁直接以 `file://` 雙擊開啟 `index.html`**。開發與 QA 必須透過靜態伺服器執行（例：VS Code Live Server、`python -m http.server 8080` 或 `npx serve .`）。
3. **跨文件熱鍵統一**：快捷列主鍵為 **`1`～`8`**，懷舊輔助鍵統一為 **`F5`～`F10`**（對應熱鍵格 1～6，需呼叫 `e.preventDefault()` 阻擋重新整理），**不綁定 `F11` / `F12`**。
4. **無圖降級原則（Fallback First）**：`AssetManager.js` 在 `assets/manifest.json` 載入失敗或缺圖時，必須靜默退回幾何色塊 / 純 CSS 邊框降級模式，**遊戲必須能在零圖片狀態下完整遊玩**。
5. **效能與時間步長**：主迴圈使用 `requestAnimationFrame`，將 `dt` 限制於 0～0.05 秒，避免切換瀏覽器分頁使遊戲時間一次跳過太多。
6. **主畫布縮放**：預設依 CSS 視窗高度設定在 150%～265%，遊戲畫面滾輪可調整至 100%～325%。`M` 與小地圖放大鈕只調整小地圖面板。鏡頭倍率、PNG 來源像素倍率與畫布 DPR 各自計算。

---

## 2. 三方 Agent 檔案所有權（嚴禁越界修改）

| Agent | 角色定位 | 可修改範圍（白名單） | 禁止直接修改 |
| :--- | :--- | :--- | :--- |
| **Claude** | 架構整合 / UI 與互動主責 | `AGENTS.md`、`index.html`、`css/*`、`js/main.js`、`js/core/EventBus.js`、`js/core/AssetManager.js`、`js/core/InputHandler.js`、`js/ui/*` | `js/data/*`、`js/systems/*`、`js/entities/*`、`assets/**` |
| **Codex** | 核心演算法、系統、資料與 PNG 點陣美術 | `js/core/IsoMath.js`、`Pathfinding.js`、`Camera.js`、`SaveManager.js`、`AudioSynth.js`、`js/data/*`、`js/entities/*`、`js/systems/*` 與 `assets/**/*.png`，包含裝備、道具與掉落物的 PNG | `css/*`、`js/ui/*`、`assets/**/*.svg` |
| **Antigravity** | SVG 向量美術、索引整合與瀏覽器 QA | `assets/icons/**/*.svg`、`assets/drops/*.svg`、`assets/vfx/*.svg`、`assets/ui/*.svg`、`assets/manifest.json`、`docs/QA_REPORT.md` | `js/*`、`css/*`、`assets/**/*.png` |

素材替換包含使用者要求的上線整合時，交付可一併更新 `assets/manifest.json` 及必要的圖集載入介面，例如 `AssetManager.draw` 的 `frame`。跨層的輸入、渲染或文件變更仍依需求及所有權協作。

---

## 3. 地圖關鍵座標補完與創角初始物資

### 3.1 關鍵固定座標（112×112 網格）

* **地圖範圍**：X、Y 皆為 `-24～87`。村莊、NPC、礦坑與 Boss 區沿用原始座標；邊界外延伸的景觀不提供移動或傳送目的地。
* **中央村莊安全區 (`Safe Zone`)**：`X: 24~39, Y: 24~39`
* **四向城門缺口**（可通行）：北 `(32, 24)`、南 `(32, 39)`、西 `(24, 32)`、東 `(39, 32)`（各寬 2 格）
* **水井 / 出生與復活點 (`prop_well`)**：`(32, 32)`，玩家出生/復活站於 `(32, 33)`
* **NPC 站位**：治癒師艾莉絲 `(31, 30)`、武器防具商巴爾特 `(28, 32)`、雜貨商瑪莎 `(35, 32)`、古老石碑 `(32, 28)`
* **礦坑洞口與 Boss 禁飛區**：洞口位於 `(8, 8)`，禁飛矩形 `X: 4~15, Y: 4~15`（瞬間移動卷軸不可飛入此區；且 `Combat Zone` 內禁用瞬卷）

### 3.2 創角初始物資（Lv.1）

| 職業 | 初始穿戴 | 背包初始物品 | 初始天幣 |
| :--- | :--- | :--- | :---: |
| **騎士 (`knight`)** | 短劍 `+0`、布衣 `+0` | 紅色藥水 ×20、加速藥水 ×2、指定傳送卷軸 ×3 | `500` |
| **妖精 (`elf`)** | 短弓 `+0`、布衣 `+0` | 紅色藥水 ×20、加速藥水 ×2、銀箭 ×200、指定傳送卷軸 ×3 | `500` |
| **法師 (`mage`)** | 木杖 `+0`、布衣 `+0` | 紅色藥水 ×15、藍色藥水 ×10、指定傳送卷軸 ×3 | `500` |

---

## 4. `EventBus` 完整事件契約

所有邏輯層（Codex）與 UI 層（Claude）統一透過 `EventBus.emit(eventName, payload)` / `EventBus.on(eventName, handler)` 通訊：

| 事件名稱 | 發送方 | Payload 格式 | 說明 |
| :--- | :--- | :--- | :--- |
| `game:started` | Claude | `{ isNew: boolean, player }` | 創角或讀取存檔後進入主畫面 |
| `player:vitals` | Codex | `{ hp, maxHp, mp, maxMp, exp, expToNext, level, ac, adena, lawful, x, y }` | 數值變動時觸發（10 Hz 節流） |
| `player:zone` | Codex | `{ zoneId, zoneName, zoneType: 'safe'\|'normal'\|'combat' }` | 跨越區域邊界 |
| `player:buffs` | Codex | `{ buffs: Array<{ id, name, icon, remainingSec, isDebuff }> }` | Buff/Debuff 新增、結束或每秒倒數 |
| `player:died` | Codex | `{ killerName, expLost }` | 觸發死亡灰色濾鏡與復活彈窗 |
| `player:levelup` | Codex | `{ newLevel, freeStatPoints }` | 升級金光柱與提示 |
| `combat:target` | Codex | `{ target: null \| { id, name, level, hp, maxHp, isBoss, debuffs, chargingSkill } }` | 懸停或鎖定怪物目標血條 |
| `combat:hit` | Codex | `{ targetId, dmg, isCrit, isMiss, source: 'player'\|'monster' }` | 驅動飄字與打擊音效 |
| `inventory:update` | Codex | `{ inventory, equipment, adena, totalAc, usedSlots, maxSlots: 30 }` | 背包/裝備異動 |
| `hotbar:update` | Codex | `{ hotbar: string[8] }` | 熱鍵綁定更新 |
| `enchant:mode` | Claude/Codex | `{ active: boolean, scrollUid?: string, targetType?: 'weapon'\|'armor' }` | 進入或退出強化選取模式 |
| `enchant:result` | Codex | `{ success: boolean, itemName, oldEnchant, newEnchant, jump?: number }` | 強化成功/爆裝動畫、閃屏與日誌 |
| `npc:open` | Codex | `{ npcId, type: 'healer'\|'shop'\|'monolith', shopItems?: string[] }` | 走近 NPC 開啟對應視窗 |
| `log:push` | Codex/Claude | `{ type: 'info'\|'loot'\|'exp'\|'enchantOk'\|'danger'\|'boss', text: string }` | 寫入左下角系統訊息框 |
| `sound:play` | Codex/Claude | `{ soundId: string }` | 通知 `AudioSynth.js` 播放合成音效 |
| `victory:triggered` | Codex | `{ statsLog }` | 拾取守護者徽章首次觸發通關結算 |
| `save:updated` | Codex | `{ savedAt: number, ok: boolean }` | 更新存檔時間顯示 |

---

## 5. 核心資料 Schema（`js/data/*.js` 統一欄位命名）

### 5.1 裝備與道具 (`items.js`)
```js
// 武器 / 防具
{
  id: 'eq_wpn_long_sword',
  name: '長劍',
  category: 'weapon', // 'weapon' | 'armor'
  slot: 'weapon',     // 'weapon' | 'shield' | 'helm' | 'armor' | 'cloak' | 'gloves' | 'boots'
  twoHanded: false,
  allowedClasses: ['knight'], // 空陣列或包含全部代表全職業
  dmgMin: 6, dmgMax: 12,      // 武器專用
  acMod: 0,                   // 防具專用（負值代表防禦變好，例 -3）
  safeEnchant: 6,             // 武器 6、防具 4
  bonus: { hit: 1, crit: 0, str: 0, dex: 0, int: 0, hp: 0, mp: 0, hpRegen: 0, mpRegen: 0, moveSpeedPct: 0, mpDrain: 0 },
  price: 1200,
  sellPrice: 480,             // 未設則預設 Math.floor(price * 0.4)
  rare: false,
  icon: 'assets/icons/weapons/eq_wpn_long_sword.png'
}
```

### 5.2 怪物 (`monsters.js`)
```js
{
  id: 'mob_orc',
  name: '妖魔',
  level: 6,
  isBoss: false,
  zone: 'forest',
  hp: 125, ac: 5,
  dmgMin: 12, dmgMax: 18,
  dmgType: 'melee', // 'melee' | 'ranged' | 'magic'
  aggro: 'passive', // 'none' | 'passive' | 'active'
  attackRange: 1.5,
  attackInterval: 1.2,
  exp: 95, lawful: 120,
  adenaMin: 35, adenaMax: 65,
  respawnSec: 12,
  drops: [
    { itemId: 'item_potion_red', chance: 0.35, qtyMin: 1, qtyMax: 1 }
  ]
}
```

---

## 6. 邊界與防呆規則（Edge Cases）

1. **背包滿格（30 格上限）**：
   * 撿取地上物品時，若物品不可堆疊且已滿 30 格，物品**保留在地面**並印出紅字：`背包空間已滿，無法撿取。`（天幣不受格數限制，直接累加）。
   * 商店購買或卸下裝備 / 裝雙手武器自動卸盾時，若背包無空位則**阻擋該操作**並提示：`請先清理背包空間。`
2. **存檔容錯**：維持 `saveVersion === 1`，舊座標仍可通行時直接保留。原格受阻時優先找附近同區可通行格，找不到或超出地圖才回水井。存檔毀損或版本不符時，嘗試備份原始字串至 `hv_save_corrupt_backup` 並提示建立新角色。
3. **稻草人升級限制**：玩家 `level >= 5` 後攻擊 `mob_scarecrow` 仍可命中但 `exp = 0`，系統提示：`稻草人已經無法提供更多經驗值了，前往妖魔森林吧！`
4. **強化中斷安全**：進入 `MODE_TARGET_ENCHANT` 時若角色死亡、開啟商店或按 `ESC` / 右鍵，必須立即清空選取狀態並還原所有裝備格亮度。

---

## 7. `AudioSynth.js` 合成音效與節流規格

所有音效透過 Web Audio API 即時產生，且必須於**使用者首次點擊頁面時** `audioCtx.resume()` 解鎖音效。

| `soundId` | 波形 (`OscillatorType`) | 頻率/包絡線特徵 | 時長 | 節流冷卻 (`throttleMs`) |
| :--- | :--- | :--- | :---: | :---: |
| `sfx_swing` | `noise` + bandpass | 800Hz → 300Hz 快速掃頻 | `80ms` | `80ms` |
| `sfx_hit` | `triangle` | 180Hz → 60Hz 低沉敲擊 | `90ms` | `60ms`（防 AOE 破音） |
| `sfx_arrow` | `sawtooth` (極短) | 1200Hz → 400Hz 弦震 | `70ms` | `60ms` |
| `sfx_fireball` | `noise` + lowpass | 350Hz → 80Hz 轟鳴爆燃 | `280ms` | `120ms` |
| `sfx_potion` | `sine` | 320Hz → 580Hz → 460Hz 咕嚕雙音 | `140ms` | `150ms` |
| `sfx_pickup` | `sine` | 880Hz → 1175Hz 清脆雙音 | `110ms` | `60ms` |
| `sfx_drop_rare` | `triangle` | 1046Hz → 1318Hz → 1568Hz 三連叮噹 | `320ms` | `200ms` |
| `sfx_levelup` | `square` (低音量) | C5-E5-G5-C6 復古號角琶音 | `600ms` | `500ms` |
| `sfx_enchant_ok` | `sine` + `triangle` | 987Hz → 1480Hz 閃耀叮聲 | `350ms` | `200ms` |
| `sfx_enchant_fail` | `sawtooth` + `noise` | 620Hz → 95Hz 金屬/玻璃碎裂 | `450ms` | `300ms` |
| `sfx_death` | `sawtooth` (lowpass) | 220Hz → 110Hz 緩慢低鳴 | `750ms` | `1000ms` |

---

## 8. 整合驗收清單（Definition of Done）

- 透過本機靜態伺服器開啟 `index.html`，確認 Console 無錯誤，正式索引引用的路徑皆可載入。
- 檢查 152 個 PNG 和 27 個 SVG 的實際路徑、尺寸、透明通道與格線。縮放後檢查圖磚接縫、角色錨點、道具辨識和掉落方向。
- 檢查 4K／HiDPI、滾輪縮放後的命中定位、小地圖導航、舊存檔位置與 HUD 事件隔離。
- 驗證無圖降級與三職業通關流程。已有結果及仍需人工測試的項目見 [QA 報告](docs/QA_REPORT.md)。
