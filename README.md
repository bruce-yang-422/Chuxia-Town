<p align="center">
  <img src="assets/ui/ui_logo.png" alt="初霞鎮 Chuxia Town" width="600">
</p>

<h1 align="center">初霞鎮 Chuxia Town</h1>

<p align="center">原創中式修仙 2D 等角單機 ARPG，打開瀏覽器就能玩。</p>

<p align="center">
  <img src="https://img.shields.io/badge/HTML5-Canvas%202D-E34F26?logo=html5&logoColor=white" alt="HTML5 Canvas 2D">
  <img src="https://img.shields.io/badge/JavaScript-ES%20Modules-F7DF1E?logo=javascript&logoColor=black" alt="JavaScript ES Modules">
  <img src="https://img.shields.io/badge/Audio-Web%20Audio%20API-5A5F6B" alt="Web Audio API">
  <img src="https://img.shields.io/badge/dependencies-0-2EA44F" alt="零相依套件">
</p>

<p align="center"><strong>繁體中文</strong> ｜ <a href="README-en.md">English</a></p>

你是雲岫宗剛入門的外門弟子。從初霞鎮出發，試用劍、刀、槍、戟、弓與暗器，在靈藥外野習武、走入妖霧林，最後在幽冥礦墟擊敗幽冥骨將，取得內門薦令。

專案使用原生 HTML、CSS、JavaScript 和 Canvas 2D。透過靜態伺服器即可遊玩。

## 遊戲特色

- 輸入道號後直接以外門弟子開始，起始六種兵器各有攻速、射程及效果。
- 112×112 等角地圖，包含初霞鎮、靈藥外野、妖霧林與幽冥礦墟。
- 五個可選新手任務，涵蓋與 NPC 對話、演武、收集殘頁及蝕靈蟾試煉。
- 藏經閣提供離線問答和下一步建議，可搜尋怪物、道具與問題。
- 煉氣 Lv.1～50，Lv.26 晉升中期，每十級獲得一點屬性。祭煉上限 +9。
- 三種戰鬥黃符可購買與打怪取得，使用時會消耗靈力和符紙。
- 4 倍解析度 PNG、中式房舍與武器道具、小地圖、滑鼠滾輪縮放。
- Web Audio 即時合成背景聲與打擊音效，支援瀏覽器本機存檔及 JSON 匯入／匯出。

## 快速開始

可以直接在 [GitHub Pages 遊玩初霞鎮](https://bruce-yang-422.github.io/Chuxia-Town/)。

要在本機執行，先用 GitHub CLI 下載專案，再啟動靜態檔案伺服器。以下使用 Python：

```bash
gh repo clone bruce-yang-422/Chuxia-Town
cd Chuxia-Town
python -m http.server 8080
```

接著開啟 <http://localhost:8080/>。

也可以改用 `npx serve .`（依終端機顯示的網址開啟）或 VS Code Live Server。

> [!IMPORTANT]
> 請勿直接雙擊 `index.html`。瀏覽器會阻擋 `file://` 頁面載入 ES Modules，遊戲無法啟動。

## 操作方式

| 按鍵 | 功能 |
| :--- | :--- |
| 滑鼠左鍵 | 移動、攻擊、對話、撿取；按住地面可持續移動 |
| 滑鼠滾輪 | 縮放遊戲畫面（100%～325%） |
| `1`～`8` | 使用快捷列，按住可連續使用 |
| `F5`～`F10` | 對應快捷列第 1～6 格 |
| `Space` | 攻擊最近的怪物 |
| `F` | 撿取附近物品 |
| `I`／`E`／`C`／`K` | 背包／裝備／角色屬性／技能 |
| `M` | 切換小地圖大小 |
| `H` | 操作說明 |
| `Esc` | 取消祭煉、關閉視窗或開啟系統選單 |

在背包中**雙擊**物品可使用或穿戴，**右鍵**可將藥水或卷軸指派到快捷列；商店開啟時，右鍵則是直接賣出。

## 遊玩流程

1. 創立道號後找葉迎舟，可選擇接取「初入山門」。
2. 南門通往演武場與靈藥外野。Lv.15 後適合轉往妖霧林，Lv.35 後可進幽冥礦墟。
3. 找墨懷簡詢問任務、兵器、怪物或道具。丹堂提供免費調息，煉器坊與百寶鋪提供補給。
4. 和紀玄樞對話可在 Lv.15 起傳送至幽冥洞口。完成洞中試煉後，初霞玉佩永久增加氣血 15、靈力 10。
5. 在礦墟擊敗幽冥骨將並撿起內門薦令，即可看到通關結算。新手任務可依自己的步調完成。

### 祭煉機率

| 下一階 | 法器 | 護具 |
| :--- | ---: | ---: |
| 安定值內 | +1～+6，100% | +1～+4，100% |
| 超出安定值 1 階 | 50% | 50% |
| 超出安定值 2 階 | 33% | 33% |
| 超出安定值 3 階 | 20% | 20% |
| 超出安定值 4 階以上 | 已達上限 | 12% |

天工符可在安定值內跳級，過安定值提高成功率。確切機率由確認視窗提示。

## 存檔

存檔由瀏覽器 `localStorage` 管理，鍵仍是 `hv_save_v1`，存檔內容版本為 2。讀取或匯入版本 1 時先保留原文，再換算修為、等級與氣血靈力。舊角色保留原職業、裝備及統計。問道碑可匯入或匯出 JSON。

## 技術架構

UI 層透過 `world` 物件下達指令，邏輯層再以 `EventBus` 回報狀態。UI 只在收到事件時更新 DOM；遊戲畫面、小地圖與快捷列冷卻則由主迴圈驅動。

```mermaid
flowchart TB
    Player([玩家輸入]) --> Input[InputHandler]
    Player --> UI[js/ui<br/>HUD、視窗、彈窗]
    Main[main.js<br/>啟動與主迴圈] -->|update / render| World
    Input -->|指令| World[GameWorld]
    UI -->|指令| World
    Data[(js/data<br/>職業、道具、怪物、地圖)] --> World
    World --> Systems[戰鬥、背包、祭煉]
    World --> Renderer[Renderer] --> Canvas[Canvas 2D]
    Assets[AssetManager<br/>manifest.json] --> Renderer
    Assets --> UI
    World <--> Save[SaveManager<br/>localStorage]
    World -->|事件| Bus{{EventBus}}
    Bus --> UI
    Bus --> Audio[AudioSynth<br/>MusicSynth]
```

輸入狀態機決定滑鼠與鍵盤在當下的作用，避免點擊介面時誤觸角色移動：

```mermaid
stateDiagram-v2
    state "一般操作" as Normal
    state "彈窗鎖定" as Modal
    state "選擇祭煉目標" as Enchant
    state "拖曳物品" as Drag

    [*] --> Modal: 標題畫面
    Modal --> Normal: 進入遊戲、關閉彈窗或復活
    Normal --> Modal: 開啟彈窗或死亡
    Normal --> Enchant: 使用祭煉卷軸
    Enchant --> Normal: 完成或取消
    Enchant --> Modal: 風險確認或死亡
    Normal --> Drag: 拖曳物品或技能
    Drag --> Normal: 放開或取消
```

### 專案結構

```text
Chuxia-Town/
├── index.html              # 遊戲入口
├── css/                    # 樣式重置與介面樣式
├── js/
│   ├── main.js             # 啟動流程與主迴圈
│   ├── core/               # 事件、輸入、素材、鏡頭、尋路、存檔、音訊
│   ├── data/               # 職業、技能、道具、怪物、NPC、地圖
│   ├── entities/           # 玩家、怪物、NPC、掉落物、投射物
│   ├── systems/            # 遊戲世界、戰鬥、背包、祭煉、渲染
│   └── ui/                 # HUD、小地圖、視窗、彈窗、Tooltip
├── assets/
│   ├── manifest.json       # 素材索引（196 個 PNG、27 個 SVG）
│   └── …                   # 地磚、場景、角色、怪物、圖示、特效、UI
├── docs/QA_REPORT.md       # 驗收結果與待測項目
├── AGENTS.md               # UI 與邏輯層的整合介面
├── ai_agent.md             # 協作規範與事件契約
├── code_artifact.md        # 遊戲企劃與數值
├── 圖片素材規劃.md
└── 操作與UI設計規格書.md
```

## 開發與貢獻

修改後重新整理瀏覽器即可看到結果。調整數值時，多半只需要編輯 `js/data/`；新增素材時，請一併登錄到 `assets/manifest.json`。

動手前請先閱讀 [ai_agent.md](ai_agent.md)。它是本專案的最高準則，規範檔案所有權、事件名稱與資料格式，並要求維持零框架、零外部 CDN。

| 文件 | 適合何時閱讀 |
| :--- | :--- |
| [ai_agent.md](ai_agent.md) | 開始任何修改之前 |
| [初霞鎮企劃](docs/隱藏之谷城鎮改造企劃.md) | 玩法規則、城鎮、任務、數值與改造範圍 |
| [AGENTS.md](AGENTS.md) | 串接 UI 與遊戲邏輯 |
| [code_artifact.md](code_artifact.md) | 查詢玩法、公式與完整資料表 |
| [操作與UI設計規格書.md](操作與UI設計規格書.md) | 調整操作、HUD 或視窗 |
| [圖片素材規劃.md](圖片素材規劃.md) | 製作或替換素材 |
| [docs/QA_REPORT.md](docs/QA_REPORT.md) | 了解已驗證與待人工測試的範圍 |

專案目前沒有附上自動化測試腳本，提交變更前請依 [ai_agent.md 的驗收清單](ai_agent.md#8-整合驗收清單definition-of-done)檢查。

遇到問題或有任何建議，歡迎到 [GitHub Issues](https://github.com/bruce-yang-422/Chuxia-Town/issues) 回報。本專案由 [Bruce Yang](https://github.com/bruce-yang-422) 維護。

## 授權

本倉庫尚未提供授權條款。若想使用或散布專案內容，請先與維護者聯絡。
