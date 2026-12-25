<p align="center">
  <img src="assets/ui/ui_logo.png" alt="Chuxia Town" width="600">
</p>

<h1 align="center">Chuxia Town</h1>

<p align="center">A single-player isometric ARPG for the browser, inspired by the early days of <em>Lineage</em>.</p>

<p align="center">
  <img src="https://img.shields.io/badge/HTML5-Canvas%202D-E34F26?logo=html5&logoColor=white" alt="HTML5 Canvas 2D">
  <img src="https://img.shields.io/badge/JavaScript-ES%20Modules-F7DF1E?logo=javascript&logoColor=black" alt="JavaScript ES Modules">
  <img src="https://img.shields.io/badge/Audio-Web%20Audio%20API-5A5F6B" alt="Web Audio API">
  <img src="https://img.shields.io/badge/dependencies-0-2EA44F" alt="Zero dependencies">
</p>

<p align="center"><a href="README.md">繁體中文</a> | <strong>English</strong></p>

Enter Chuxia Town as an outer disciple of the Yunxiu Sect. Practice in the Spirit Herb Fields, hunt demons in the Mistwood, and challenge the Netherbone General in the ruined spirit mine. Pick up the Inner Sect Writ to finish the trial.

The game uses native HTML, CSS, JavaScript, Canvas 2D, and Web Audio. A static HTTP server is enough to play.

## Features

- Create an outer disciple with a single name field. Try a sword, blade, spear, halberd, bow, and throwing knife from the start.
- Explore a 112×112 isometric map with Chinese architecture, 13 enemy types, and five optional quests.
- Ask the archives keeper for advice or search offline questions, monsters, and items.
- Reach Qi Refining Lv.50. At Lv.26, enter the middle stage and restore health and spiritual energy.
- Buy or loot three combat talismans. Each cast consumes a talisman and spiritual energy.
- Refine equipment to +9, zoom the camera with the mouse wheel, and bind items to an eight-slot hotbar.
- Save progress locally, export or import JSON, and migrate version 1 saves with the original roles and inventory intact.

The game interface uses Traditional Chinese.

## Getting started

You can [play Chuxia Town on GitHub Pages](https://bruce-yang-422.github.io/Chuxia-Town/).

To run the game locally, clone the repository with the GitHub CLI and start a static file server such as Python's built-in HTTP server:

```bash
gh repo clone bruce-yang-422/Chuxia-Town
cd Chuxia-Town
python -m http.server 8080
```

Then open <http://localhost:8080/>.

You can also use VS Code Live Server, or run `npx serve .` and open the URL it prints.

> [!IMPORTANT]
> Don't open `index.html` directly. Browsers block ES modules on `file://` pages, so the game won't start.

## Controls

| Input | Action |
| :--- | :--- |
| Left click | Move, attack, talk, or pick up; hold on the ground to keep moving |
| Mouse wheel | Zoom the game view (100%–325%) |
| `1`–`8` | Use a hotbar slot; hold to repeat |
| `F5`–`F10` | Use hotbar slots 1–6 |
| `Space` | Attack the nearest monster |
| `F` | Pick up a nearby item |
| `I` / `E` / `C` / `K` | Inventory / Equipment / Character / Skills |
| `M` | Toggle the minimap size |
| `H` | Show help |
| `Esc` | Cancel enchanting, close a window, or open the system menu |

In the inventory, **double-click** an item to use or equip it, or **right-click** a potion or scroll to assign it to the hotbar. While a shop is open, right-clicking sells the item instead.

## Gameplay

1. Create a name and speak to Steward Ye to take the first quest.
2. Practice outside the south gate. Around Lv.15, explore the Mistwood. Around Lv.35, move on to the ruined spirit mine.
3. Visit the archives keeper for advice, the alchemy hall to heal, and the forge or treasure shop for supplies.
4. At Lv.15, the geomancer can send you to the cave entrance. Finishing the trial earns a permanent pendant that adds 15 health and 10 spiritual energy.
5. Defeat the Netherbone General and collect the Inner Sect Writ to view the results. The five tutorial quests are optional.

### Refining odds

Weapons are guaranteed through +6 and armor through +4. Beyond the safe limit, the rates are 50%, 33%, 20%, then 12% for remaining tiers, up to +9. Heavenly refinement talismans improve the odds. The in-game confirmation shows the exact chance.

## Saving

The game keeps the `hv_save_v1` browser storage key and writes version 2 records. It backs up a version 1 record before converting its experience curve and restoring the original role, equipment, and statistics. Use the Inquiry Stele to export or import progress.

## Architecture

The UI sends commands to a `world` object, and the game logic reports state changes back through an `EventBus`. The DOM updates only in response to events, while the main loop drives the game view, minimap, and hotbar cooldowns.

```mermaid
flowchart TB
    Player([Player input]) --> Input[InputHandler]
    Player --> UI[js/ui<br/>HUD, windows, modals]
    Main[main.js<br/>Startup and main loop] -->|update / render| World
    Input -->|commands| World[GameWorld]
    UI -->|commands| World
    Data[(js/data<br/>Classes, items, monsters, map)] --> World
    World --> Systems[Combat, inventory, enchanting]
    World --> Renderer[Renderer] --> Canvas[Canvas 2D]
    Assets[AssetManager<br/>manifest.json] --> Renderer
    Assets --> UI
    World <--> Save[SaveManager<br/>localStorage]
    World -->|events| Bus{{EventBus}}
    Bus --> UI
    Bus --> Audio[AudioSynth<br/>MusicSynth]
```

An input state machine decides what the mouse and keyboard do at any moment, so interacting with the UI never moves your character by accident:

```mermaid
stateDiagram-v2
    state "Normal" as Normal
    state "Modal lock" as Modal
    state "Choosing an enchant target" as Enchant
    state "Dragging an item" as Drag

    [*] --> Modal: Title screen
    Modal --> Normal: Start, close modal, or respawn
    Normal --> Modal: Open modal or die
    Normal --> Enchant: Use an enchant scroll
    Enchant --> Normal: Finish or cancel
    Enchant --> Modal: Risk confirmation or death
    Normal --> Drag: Drag an item or skill
    Drag --> Normal: Drop or cancel
```

### Project layout

```text
Chuxia-Town/
├── index.html              # Entry point
├── css/                    # Reset and UI styles
├── js/
│   ├── main.js             # Startup and main loop
│   ├── core/               # Events, input, assets, camera, pathfinding, saves, audio
│   ├── data/               # Classes, skills, items, monsters, NPCs, map
│   ├── entities/           # Player, monsters, NPCs, ground items, projectiles
│   ├── systems/            # Game world, combat, inventory, enchanting, rendering
│   └── ui/                 # HUD, minimap, windows, modals, tooltips
├── assets/
│   ├── manifest.json       # Asset index (196 PNGs, 27 SVGs)
│   └── …                   # Tiles, props, characters, monsters, icons, VFX, UI
├── docs/QA_REPORT.md       # Test results and open checks
├── AGENTS.md               # Interface between the UI and game logic
├── ai_agent.md             # Collaboration rules and event contract
├── code_artifact.md        # Game design and balance data
├── 圖片素材規劃.md           # Art asset specification
└── 操作與UI設計規格書.md     # Controls and UI specification
```

## Development and contributing

Refresh the browser to see your changes. Most balance tweaks only touch `js/data/`. Register any new art in `assets/manifest.json`.

Read [ai_agent.md](ai_agent.md) before changing anything. It is the project's authoritative guide to file ownership, event names, and data schemas, and it rules out frameworks and external CDNs. The project documents are written in Traditional Chinese.

| Document | Read it when you want to |
| :--- | :--- |
| [ai_agent.md](ai_agent.md) | Make any change |
| [Chuxia Town design](docs/隱藏之谷城鎮改造企劃.md) | Rules, town layout, quests, and progression |
| [AGENTS.md](AGENTS.md) | Connect the UI to the game logic |
| [code_artifact.md](code_artifact.md) | Look up mechanics, formulas, and full data tables |
| [操作與UI設計規格書.md](操作與UI設計規格書.md) | Change the controls, HUD, or windows |
| [圖片素材規劃.md](圖片素材規劃.md) | Create or replace art |
| [docs/QA_REPORT.md](docs/QA_REPORT.md) | See what has been tested and what still needs a manual pass |

The repository doesn't include automated test scripts yet, so work through the [acceptance checklist in ai_agent.md](ai_agent.md#8-整合驗收清單definition-of-done) before submitting changes.

Found a bug or have a suggestion? Open a [GitHub issue](https://github.com/bruce-yang-422/Chuxia-Town/issues). Chuxia Town is maintained by [Bruce Yang](https://github.com/bruce-yang-422).

## License

This repository doesn't include a license yet. Contact the maintainer before using or redistributing its contents.
