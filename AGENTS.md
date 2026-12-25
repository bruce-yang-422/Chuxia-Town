# AGENTS.md — 隱藏之谷 Agent 入口與整合介面

**最高準則是 [ai_agent.md](ai_agent.md)**（檔案所有權、EventBus 事件、Schema、防呆、音效、驗收）。修改任何檔案前請先讀它，本檔不重複其內容，只補上它沒有定義的部分：**UI 層（Claude）如何呼叫邏輯層（Codex）**。

> 介面已定案。Codex 的資料欄位與 `Renderer` 已依此實作，後續只增補、不改名。

在專案根目錄執行 `python -m http.server 8080`，開啟 `http://localhost:8080/`。目前入口會載入正式素材索引與遊戲世界。已有的驗收結果見 [QA 報告](docs/QA_REPORT.md)。

---

## 1. Codex 需提供的模組匯出

| 檔案 | 匯出 | 形式 |
| :--- | :--- | :--- |
| `js/systems/GameWorld.js` | `createGameWorld({ bus, assets, canvas })` | 回傳第 2 節的 `world` 物件 |
| `js/data/items.js` | `ITEMS` | `{ [id]: def }` 或 `def[]` |
| `js/data/skills.js` | `SKILLS` | 同上 |
| `js/data/classes.js` | `CLASSES` | 同上 |
| `js/data/monsters.js` | `MONSTERS` | 同上 |
| `js/data/npcs.js` | `NPCS` | 同上 |

`main.js` 與 UI 只認得 `createGameWorld` 這個入口，實體、系統、`Camera`、`SaveManager`、`AudioSynth` 的內部結構由 Codex 自由決定。

共用單例可直接匯入：`import { EventBus } from '../core/EventBus.js'`、`import { AssetManager } from '../core/AssetManager.js'`（與傳入的 `bus`、`assets` 是同一個物件）。

## 2. `world` 介面

輸入的 `sx, sy` 為畫布 CSS 像素，`gx, gy` 為可包含負數的網格座標。畫布緩衝以 DPR 1～2 繪製。主畫面點擊先除以鏡頭倍率，再加上攝影機偏移，換算網格；DPR 只影響繪圖解析度。
指令失敗時由邏輯層以 `log:push` 說明原因，不拋例外。

### 2.1 生命週期與存檔
| 方法 | 說明 |
| :--- | :--- |
| `getSaveInfo()` | `{ status: 'none'\|'ok'\|'corrupt', summary?: { name, classId, level, zoneName, adena, savedAt } }`；毀損時須已完成備份 |
| `newGame({ name, classId })` | 建立角色並寫入存檔，回傳玩家快照 |
| `continueGame()` | 讀檔，回傳玩家快照；失敗回傳 `null` |
| `stop()` | 返回標題，清空世界 |
| `update(dt)` | `dt` 單位為秒，已限制 `<= 0.05` |
| `render(ctx, width, height, density = 1)` | 依 CSS 寬高與指定像素密度繪圖。正式入口傳入限制於 1～2 的 DPR |
| `saveNow()` / `resetSave()` | 立即存檔／刪除存檔 |
| `exportSave()` | 回傳 JSON 字串 |
| `importSave(text)` | 驗證、寫入並載入世界，回傳 `{ ok, error? }` |

`main.js` 會在 `newGame` / `continueGame` / `importSave` 成功後發送 `game:started`。**邏輯層收到後必須完整重發一次** `player:vitals`、`player:zone`、`player:buffs`、`inventory:update`、`hotbar:update`；UI 在發送該事件前才重置，更早發出的狀態會遺失。讀到死亡狀態的存檔時，請在 `game:started` 派送結束後（`queueMicrotask`）再發 `player:died`。

開啟說明、系統選單、確認框、通關結算時，`main.js` 會暫停呼叫 `update`。

### 2.2 輸入指令
| 方法 | 說明 |
| :--- | :--- |
| `hitsAt(sx, sy)` | `{ monster: {id}\|null, npc: {id}\|null, item: {id}\|null, tile: {x, y, walkable}\|null }`。依怪物、NPC、掉落物的順序回傳最高優先的命中，並獨立回傳游標下地格 |
| `setHover(hover)` | `{ kind: 'monster'\|'npc'\|'item'\|'ground'\|'blocked', id?, x?, y? }` 或 `null`；據此繪製高亮並發送 `combat:target` |
| `moveTo(gx, gy)` | A\* 尋路並取消追怪；目標不可通行時走到最近可通行格 |
| `moveToward(sx, sy)` | 長按走位，每 100ms 呼叫一次 |
| `stopMove()` | 長按放開 |
| `zoomCamera(delta)` | 改變主畫面鏡頭倍率。負值拉近，正值拉遠，範圍 1～3.25 |
| `attack(monsterId)` / `inspect(monsterId)` | 追擊並普攻／僅鎖定查看 |
| `targetNearest()` | `Space`；Lv.5 起排除稻草人 |
| `interact(npcId)` | 走近後發送 `npc:open`（石碑 ID 為 `prop_monolith`） |
| `pickup(groundItemId)` / `pickupNearest()` | 走近撿取／`F` 鍵撿取 |

### 2.3 角色、物品與商店指令
| 方法 | 說明 |
| :--- | :--- |
| `useItem(uid)` | 使用藥水或非強化類卷軸 |
| `equip(uid)` / `unequip(slot)` | 穿脫裝備 |
| `moveInventory(uid, toIndex)` / `sortInventory()` | 交換背包格／整理 |
| `setHotbar(index, id\|null)` / `swapHotbar(a, b)` / `useHotbar(index)` | `index` 為 0～7；強化卷軸由 UI 攔截，不會進到 `useHotbar` |
| `castSkill(skillId)` | 施放技能 |
| `enchant(scrollUid, target)` | `target` 為 `{ uid }`（背包）或 `{ slot }`（已穿戴）；二次確認已由 UI 完成 |
| `buy(itemId, qty)` / `sell(uid, qty)` | 商店交易；高價裝備的確認已由 UI 完成 |
| `healAtNpc()` | 治癒師補滿 HP／MP，解除中毒與緩速 |
| `activeNpc`（屬性）**（增補）** | 對話中的 NPC；玩家走開後為 `null`，UI 會跟著關閉視窗 |
| `closeNpc()` **（增補）** | UI 關閉 NPC 視窗時呼叫 |
| `allocateStat(stat)` | `'str'\|'dex'\|'int'\|'con'\|'wis'` |
| `respawn()` | 死亡後返回村莊 |
| `unlockAudio()` / `setMuted(muted)` | 轉接 `AudioSynth` |

### 2.4 查詢
| 方法 | 回傳 |
| :--- | :--- |
| `getPlayer()` | 見下方玩家快照 |
| `getCooldown(id)` | `{ remaining, total }`（秒），無冷卻時 `remaining` 為 0 |
| `getSellPrice(uid)` | 單件收購價（含強化加價）；不可賣為 `0` |
| `getEnchantChance(scrollUid, target)` | `0`～`1` |
| `getStatsLog()` | `{ playTimeSec, monstersKilled, bossKilled, maxEnchantReached, itemsBroken, adenaEarned, deaths, victoryAt, killsById: { [monsterId]: n } }`，其中 `victoryAt` 為首次通關時的遊戲秒數或 `null` |
| `getMapInfo()` | `{ width, height, minX, minY, village: { minX, minY, maxX, maxY } }`。小地圖以原點偏移換算座標並繪製安全區 |
| `getTerrain(gx, gy)` | `'village'\|'grass'\|'forest'\|'rock'\|'path'\|'water'\|'blocked'`，供小地圖底圖 |
| `getRadar()` | `{ player: {x, y, dx, dy}\|null, npcs: [{x, y}], monsters: [{x, y, isBoss}] }`。`x, y` 為原世界連續座標，整數加 0.5 為格心，`dx, dy` 為網格朝向 |

小地圖底圖取樣先加上 `minX`／`minY`；從世界座標繪製雷達點與安全區時先減去原點。存檔結構見 [企劃書第 8 節](code_artifact.md#8-核心資料結構範例供程式實作對齊)。

```js
// 玩家快照
{
  name, classId, level, exp, expToNext, hp, maxHp, mp, maxMp, adena, lawful, freeStatPoints, x, y,
  stats:      { str, dex, int, con, wis },   // 不含裝備
  bonusStats: { str, dex, int, con, wis },   // 裝備加成
  derived: { ac, dmgReduction, meleeMin, meleeMax, rangedMin, rangedMax,
             magicMult, hitPct, critPct, hpRegen, mpRegen }
}
```

## 3. 資料欄位補充（`ai_agent.md` 第 5 節未定義者）

* **背包項目**：`{ uid, itemId, qty, enchant? }`。`inventory` 可含 `null` 代表空格。`equipment` 為 `{ [slot]: { itemId, enchant } | null }`。
* **消耗品**：`{ id, name, category: 'potion'|'arrow'|'scroll'|'currency'|'quest', desc, icon, price, sellPrice?, rare?, allowedClasses?, minLevel? }`。`minLevel` 為解鎖販售等級（變身卷軸 `10`）。非賣品的 `price` 為 `null`。
* **裝備 `bonus`**：`crit`、`hit`、`moveSpeedPct` 皆為百分比數值（5% 寫 `5`）。
* **技能**：`{ id, name, classId, unlockLevel, mpCost, cooldownSec, desc }`。
* **職業**：`{ id, name, desc, baseStats, baseHp, baseMp, attackInterval, attackRange }`。
* **怪物 `zone`**：`'grassland' | 'forest' | 'mine'`。
* **NPC**：`{ id, name, title, dialogue }`。

## 4. 誰負責回饋，避免重複

* 遊戲事件的日誌與音效（戰鬥、撿取、強化結果、升級、買賣、死亡）**由邏輯層發送**。UI 收到 `enchant:result`、`player:levelup` 時只做閃屏，不再補日誌或音效。
* 角色特效與 `Camera.shake` 由邏輯層執行；死亡灰階、低血量暗角、閃屏由 CSS 執行。

## 5. `AssetManager` 繪圖用法（供 `Renderer.js`）

兩個方法在缺圖時都回傳 `false` 且不繪製，呼叫端據此改畫幾何色塊：

```js
if (!assets.draw(ctx, 'tiles', 'tile_grass_01', { x, y, time })) drawFallbackTile();
if (!assets.drawSprite(ctx, 'mob_orc', { dir: 'sw', anim: 'walk', time, x, y })) drawFallbackMob();
```

`x, y` 對齊素材的 `pivot`，`time` 為動畫已播放秒數。`draw` 支援 `rotation`、`scale`、`alpha`、`loop` 與零起算的 `frame`。掉落物用 `frame` 固定選取其中一個擺放角度。`drawSprite` 自動鏡像 `sw`／`nw`，缺 `ne` 時採 `se`。`getImage(category, id)` 與 `getDef(category, id)` 缺項時回傳 `null`。

索引的 `w`、`h`、`frameW`、`frameH`、`pivot` 都用邏輯像素。`pixelRatio: 4` 表示 PNG 檔的每邊為邏輯尺寸的四倍，載入器會按比例切出原圖像素。背包、裝備、商店與快捷列以 `icons` 的資產 ID 取圖，因此更換格式沿用原有 ID。
