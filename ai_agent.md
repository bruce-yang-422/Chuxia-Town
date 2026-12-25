# 初霞鎮（Chuxia Town）AI Agent 總控與架構契約

> **文件定位**：本文件置於倉庫根目錄，為 **Claude / Codex / Antigravity** 三方協作開發的最高準則。玩法與城鎮改造以 [初霞鎮企劃](docs/隱藏之谷城鎮改造企劃.md) 為準。所有 Agent 在修改或新增程式碼前，必須先閱讀本文件，並與既有三份規格書對齊：
> * [code_artifact.md](code_artifact.md) — 核心玩法、數值公式與資料表
> * [圖片素材規劃.md](圖片素材規劃.md) — 正式索引中的 213 個 PNG、27 個 SVG 與交付規格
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
| **Codex** | 核心演算法、系統、資料與 PNG 點陣美術 | `js/core/IsoMath.js`、`Pathfinding.js`、`Camera.js`、`SaveManager.js`、`AudioSynth.js`、`MusicSynth.js`、`js/data/*`、`js/entities/*`、`js/systems/*` 與 `assets/**/*.png`，包含裝備、道具與掉落物的 PNG | `css/*`、`js/ui/*`、`assets/**/*.svg` |
| **Antigravity** | SVG 向量美術、索引整合與瀏覽器 QA | `assets/icons/**/*.svg`、`assets/drops/*.svg`、`assets/vfx/*.svg`、`assets/ui/*.svg`、`assets/manifest.json`、`docs/QA_REPORT.md` | `js/*`、`css/*`、`assets/**/*.png` |

素材替換包含使用者要求的上線整合時，交付可一併更新 `assets/manifest.json` 及必要的圖集載入介面，例如 `AssetManager.draw` 的 `frame`。跨層的輸入、渲染或文件變更仍依需求及所有權協作。

---

## 3. 地圖關鍵座標補完與創角初始物資

### 3.1 初霞鎮座標

- 160×160 網格，X、Y 為 −48～111。初霞鎮安全區 X、Y 為 18～47，四門各寬 4 格。演武場安全區 X 為 25～42，Y 為 48～63，只有五個演武草人可供練習。野怪生成與尋路須距兩區至少 7 格。
- 靈泉井 (32, 32)，玩家出生與歸宗位置 (32, 33)。所有 NPC 座標以 `npcs.js` 為準。
- 北門外幽冥洞口 (26, 6)，陣法落點 (30, 10)，蝕靈蟾 (27, 8)。幽冥骨將在 (2, 4)，禁飛範圍 X 為 −5～8，Y 為 −3～11。
- 房舍依街道配置東南或西南入口，鏡像時同步交換足跡長寬。傳送陣可通行，背景地形保留為不可通行。
- NPC 站位與預設朝向由 `npcs.js` 定義。互動時人物彼此轉向，結束後 NPC 回到預設朝向。

### 3.2 外門弟子的初始物資

道號預設「初霞散修」。新角色 ID 為 `novice`，已裝精鐵短劍與外門布袍。起始物資另有厚背柴刀、白蠟長槍、木柄短戟、桑木弓、柳葉飛刀、破邪箭 ×200、靈光符 ×10、回春丹 ×20、聚靈丹 ×3、疾風丹 ×2、歸宗符 ×3 和 300 靈石。舊檔保留原身分和裝備。

創角的 `gender` 為 `male` 或 `female`，用於選擇外門弟子的頭像與場上圖集。兩種外觀共用同一套身分數值。讀取缺少這個欄位的存檔時，依既有身分沿用原造型。

---

## 4. `EventBus` 完整事件契約

所有邏輯層（Codex）與 UI 層（Claude）統一透過 `EventBus.emit(eventName, payload)` / `EventBus.on(eventName, handler)` 通訊：

| 事件名稱 | 發送方 | Payload 格式 | 說明 |
| :--- | :--- | :--- | :--- |
| `game:started` | Claude | `{ isNew: boolean, player }` | 創角、讀取或匯入存檔後進入主畫面。邏輯層隨後重發各項狀態，見 [AGENTS.md](AGENTS.md) 第 2.1 節 |
| `player:vitals` | Codex | `{ hp, maxHp, mp, maxMp, exp, expToNext, level, realm, ac, adena, lawful, x, y }` | 數值變動時觸發（10 Hz 節流） |
| `player:zone` | Codex | `{ zoneId, zoneName, zoneType: 'safe'\|'normal'\|'combat' }` | 跨越區域邊界 |
| `player:buffs` | Codex | `{ buffs: Array<{ id, name, icon, remainingSec, isDebuff }> }` | Buff/Debuff 新增、結束或每秒倒數 |
| `player:died` | Codex | `{ killerName, expLost }` | 觸發死亡灰色濾鏡與復活彈窗 |
| `player:levelup` | Codex | `{ newLevel, freeStatPoints, stageUp }` | 一般升級顯示小字。`stageUp` 時以金光柱提示 |
| `combat:target` | Codex | `{ target: null \| { id, name, level, hp, maxHp, isBoss, enraged, debuffs, chargingSkill: null \| { id, name, x, y, radius, remainingSec, duration } } }` | 懸停或鎖定怪物時更新血條、預警與狂化狀態 |
| `combat:hit` | Codex | `{ targetId, dmg, isCrit, isMiss, source: 'player'\|'monster' }` | 命中結果，另供背景音樂判斷是否進入戰鬥。飄字與打擊音效由邏輯層直接處理 |
| `inventory:update` | Codex | `{ inventory, equipment, adena, totalAc, usedSlots, maxSlots: 30 }` | 背包/裝備異動 |
| `hotbar:update` | Codex | `{ hotbar: string[8] }` | 熱鍵綁定更新 |
| `enchant:mode` | Claude/Codex | `{ active: boolean, scrollUid?: string, targetType?: 'weapon'\|'armor' }` | 進入或退出祭煉選取模式 |
| `enchant:result` | Codex | `{ success: boolean, itemName, oldEnchant, newEnchant, jump?: number }` | 祭煉成功或法寶崩碎的閃屏。崩碎時 `newEnchant` 為 `0`；日誌與音效由邏輯層發送 |
| `npc:open` | Codex | `{ npcId, type: 'healer'\|'shop'\|'monolith'\|'quest'\|'teleport', shopItems?: string[], quest: null \| { id, name, text, state } }` | 走近 NPC 開啟對應視窗。該 NPC 有任務對話時 `type` 一律為 `quest`；`state` 為 `locked`、`available`、`active` 或 `ready` |
| `quest:update` | Codex | `{ quest: null \| { id, name, state: 'active'\|'ready', label, progress, count, targetNpc }, completed: string[] }` | 進行中的任務與完成清單，開局後重發 |
| `log:push` | Codex/Claude | `{ type: 'info'\|'loot'\|'exp'\|'enchantOk'\|'danger'\|'boss', text: string }` | 寫入左下角系統訊息框 |
| `sound:play` | Codex/Claude | `{ soundId: string }` | 通知 `AudioSynth.js` 播放合成音效 |
| `victory:triggered` | Codex | `{ statsLog }` | 首次拾取內門薦令時觸發通關結算 |
| `save:updated` | Codex | `{ savedAt: number, ok: boolean }` | 更新存檔時間顯示，失敗時提示匯出備份 |
| `music:change` | Codex | `{ id, title, subtitle, enabled, volume, manualTrackId }` | 背景音樂換曲，供系統選單顯示目前曲目 |

---

## 5. 核心資料 Schema（`js/data/*.js` 統一欄位命名）

### 5.1 裝備與道具 (`items.js`)
```js
// 兵器 / 護具
{
  id: 'eq_wpn_long_sword',
  name: '青鋼長劍',
  category: 'weapon', // 'weapon' | 'armor'
  slot: 'weapon',     // 'weapon' | 'shield' | 'helm' | 'armor' | 'cloak' | 'gloves' | 'boots'
  twoHanded: false,
  allowedClasses: [], // 固定為空陣列，所有裝備都不限職業
  weaponType: 'sword',        // 兵器專用：'sword' | 'blade' | 'spear' | 'halberd' | 'bow' | 'hidden' | 'staff'
  dmgType: 'melee',           // 兵器專用，由大類決定
  dmgMin: 6, dmgMax: 12,      // 兵器專用
  acMod: 0,                   // 護具專用（負值代表護體變好，例 -3）
  safeEnchant: 6,             // 法器 6、護具 4
  bonus: { hit: 1, crit: 0, str: 0, dex: 0, int: 0, hp: 0, mp: 0, hpRegen: 0, mpRegen: 0, moveSpeedPct: 0, mpDrain: 0 },
  price: 1200,
  sellPrice: 480,             // 未設則預設 Math.floor(price * 0.4)
  rare: false,
  icon: 'assets/icons/weapons/eq_wpn_long_sword.png'
}
```

攻擊距離、間隔與兵器特性定義在同檔的 `WEAPON_TYPES`，不寫在單件兵器上。外門弟子手持法杖時改用 `STAFF_STRIKE`，徒手則用 `UNARMED`。丹藥與符籙的欄位見 [AGENTS.md](AGENTS.md) 第 3 節。

### 5.2 怪物 (`monsters.js`)
```js
{
  id: 'mob_orc',
  name: '青面妖兵',
  level: 18,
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
  moveSpeed: 2.2,
  drops: [
    { itemId: 'item_talisman_bolt', chance: 0.2, qtyMin: 2, qtyMax: 2 },
    { itemId: 'item_potion_red', chance: 0.35, qtyMin: 1, qtyMax: 1 }
    // 其餘掉落省略
  ]
}
```

選填欄位：`undead`（不死系）、`poisonChance`（中毒機率）、`warning`（首領預警攻擊）、`guaranteedChoice`（必掉其中一件）。

### 5.3 任務與百科 (`quests.js`、`lore.js`)
```js
// 任務：陣列順序就是解鎖順序，同時只進行一個
{
  id: 'q_lost_pages', name: '風散引氣訣',
  giver: 'npc_archivist', turnIn: 'npc_archivist',
  requires: 'q_training', minLevel: 5,
  objective: { type: 'collect', label: '找回引氣訣殘頁', targets: ['mob_slime', 'mob_gremlin'], count: 3 }, // type：'talk' | 'kill' | 'collect'
  destination: { x: 29, y: 51 },   // 小地圖標示點，talk 類型為 null
  rewards: { exp: 60, items: [['eq_arm_leather', 1]] },   // 另有選填的 adena
  dialogue: { offer: '…', active: '…', done: '…' }
}

// 藏經閣問答：keywords 為空白分隔的字串
{ id: 'realm', category: '修煉入門', question: '境界怎麼分？', keywords: '煉氣 築基 …', answer: '…' }
```

---

## 6. 邊界與防呆規則（Edge Cases）

1. **背包滿格（30 格上限）**：
   * 撿取地上物品時，若物品不可堆疊且已滿 30 格，物品**保留在地面**並印出紅字：`儲物袋空間已滿，無法撿取。`（靈石不受格數限制，直接累加）。
   * 任務領獎前檢查整批獎勵所需空間，不足時不發獎也不完成，並提示：`請先清理儲物袋。`
   * 商店購買或卸下裝備 / 裝雙手兵器自動卸盾時，若背包無空位則**阻擋該操作**並提示：`請先清理儲物袋空間。`
2. **存檔容錯**。版本 1 先保留原文再遷移至 2，等級按修為與已可領的屬性點門檻換算。原位置可通行時保留。損毀存檔交由 `hv_save_corrupt_backup` 保存。
3. **演武草人**。Lv.15 起提供的擊殺修為為零，`Space` 略過草人。進行草人任務時仍計入擊殺。
4. **祭煉中斷安全**：進入 `MODE_TARGET_ENCHANT` 時若角色死亡、開啟商店或按 `ESC` / 右鍵，必須立即清空選取狀態並還原所有裝備格亮度。
5. **符籙施放失敗**：沒有有效目標、超出射程、視線受阻、靈力不足或任一方在安全區時，不消耗符籙，也不進入冷卻。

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
| `sfx_teleport` | `sine` + `noise` | 440Hz → 1320Hz 上升靈音，疊加氣流掃頻 | `450ms` | `300ms` |
| `sfx_death` | `sawtooth` (lowpass) | 220Hz → 110Hz 緩慢低鳴 | `750ms` | `1000ms` |

背景音樂由 `MusicSynth.js` 合成，依標題、區域、戰鬥、首領、通關與死亡狀態自動換曲，也可由系統選單指定曲目。音樂與音效的音量分開設定。

---

## 8. 整合驗收清單（Definition of Done）

- 透過本機靜態伺服器開啟 `index.html`，確認 Console 無錯誤，正式索引引用的路徑皆可載入。
- 檢查 213 個 PNG 和 27 個 SVG 的實際路徑、尺寸、透明通道與格線。縮放後檢查圖磚接縫、角色錨點、道具辨識和掉落方向。
- 檢查 4K／HiDPI、滾輪縮放後的命中定位、小地圖導航、舊存檔位置與 HUD 事件隔離。
- 驗證無圖降級、六種兵器、黃符、五個任務及可略過任務的通關流程。已有結果及仍需人工測試的項目見 [QA 報告](docs/QA_REPORT.md)。
