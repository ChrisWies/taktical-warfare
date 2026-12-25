# 00_SPEC_CORE_ARCHITECTURE.md — KERN-ARCHITEKTUR, DETERMINISMUS, SAVE & AUDIO (TACTICAL WARFARE v1.6 IST / v1.7 PLAN)
# Status: AUTORITATIV | Tags: [IMPLEMENTED v1.6/v1.7-P1] · [PLANNED P2..P5/P7] · [DEFERRED P6/P8] · [NON-GOAL]
# OWNS_FILES: src/main.js, src/core/eventBus.js, src/core/state.js, src/core/keybindManager.js, src/core/assetLoader.js, src/core/rng.js, src/core/fixedStep.js, src/gameplay/inputRouter.js, src/storage/saveManager.js, src/storage/backupVault.js, src/audio/audioEngine.js, src/audio/adaptiveSynthScore.js, src/tools/devMode.js
# EXPORTS_SOT: BRANDING, STORAGE_KEYS, PERF_CONFIG, USER_SETTINGS_DEFAULTS, NET_CONFIG, AUDIO_REGISTRY, AUDIO_KEYS
# INVARIANTS: Module contract (init/update/exportState/importState/dispose) | FLOORS=1 | Zero Magic Numbers | Save schemaVersion="1.4-final" additiv | Epilepsy caps <=0.10s / <=1Hz
# TESTS: tests/configIntegrity.test.js, tests/inputRouter.test.js, tests/keybinds.test.js, tests/saveMigration.test.js

*Routing & globales Inventar -> `docs/specs/SPEC_INDEX.md` | Daten/Tabellen -> `01A`, `01B`, `01C`.*

## 1. FINAL BRANDING & CONVENTIONS (`[IMPLEMENTED v1.6]`)
- `GAME_TITLE="TACTICAL WARFARE"` | `GAME_SUBTITLE="ROBOTICS COMMAND & FIRST-PERSON UPLINK"` | `document.title="TACTICAL WARFARE // Tactical Robotics & Command"`
- `START_SCREEN_LOGO="TACTICAL WARFARE"` | `START_SCREEN_SUBLINE="v1.4 // TACTICAL ROBOTICS & COMMAND"` *(Code-IST; Versionslabel in `balanceConfig.js` aktualisierbar)*
- `DISPATCH_CARD_HEADER="TACTICAL WARFARE // EINSATZ-BERICHT"` | `CHRONICLE_HEADER="TACTICAL WARFARE — GEFECHTSPROTOKOLL"` | `MODE.MASS_WARFARE="MASSEN-WARFARE (50v50)"`
- `INDEXEDDB_NAME="tactical_warfare_db_v1"` | `LOCALSTORAGE_PREFIX="tw_v1_"` (`tw_v1_settings`, `tw_v1_last_profile`, `tw_v1_audio`, `tw_v1_devmode`) | `SCHEMA_VERSION="1.4-final"`
- `BACKUP_FILE="TACTICAL_WARFARE_BACKUP_<YYYY-MM-DD>.twarfare.bak"` (Import-Aliase: `.twarfare.bak`, `.warfare.bak`, `.json`)
- `EXPORT_NAMING`: `.squad.json`; `.bot.json`; `.cluster.json`; `.battleplan.json`; `.sector.json`; `.arena.json`; `.campaign.json`; `.test.json`; `TW_REPLAY_<YYYYMMDD_HHMM>.replay.json`; `TW_RANK_<callsign>.rank.json`; `TW_DISPATCH_<YYYYMMDD_HHMM>.png`; `.stats.json`; `.stats.csv`.

## 2. CORE PILLARS & EXPLICIT NON-GOALS
- **Core**: 3D-FPS-Taktik-Arena (`floors=1`), Echtzeit, Ego-Kamera + PointerLock, Squad-Command (Bots, Drohnen, Läufer, Panzer), `Possession`, Drohnen-Leitstand (`C`/`K`, `3–50m`), `TAB`-Visier, Munitions-/Nachschub-Logistik.
- **Ausnahmen zur 2D-Ebene (`ELEVATION_EXCEPTIONS`)**: `spotter_drone`/`interceptor_drone` (`y=4.0m` KI, `3.0–50.0m` Spieler-Drohne); `CARGO_DRONE` (`6.0m` / `2.5m` Tiefflug); `MOLE_SAPPER` (`A_BURROW y=-1.2m`).
- **Non-Goals (`[NON-GOAL]` — NICHT bauen)**: `LADDER`; `HOLE`; `SWITCH_STAIRS`; `TELEPORTER`; `ELEVATOR_PAD`; `KEY_DOOR`; `SWARMKING_SPAWN`; `ECHO_CHAMBER`; `SHADOW_ZONE`; `COLLAPSING_BRIDGE`; Etagen-Tabs; Cross-Floor-Audio; 3D-BFS; Minimap-Fog-of-War; `RELIC`; `CONVERT_TOKEN`; `BOOTS`/`BACKPACK`; `WALL_HP`-Abriss (`TILE.WALL=Infinity`); **`E4` (Blutung / Traumatischer Schock)**; **`F8` (Decken-HP / Löcher)**; **`K1` (2-Ebenen-Vertikalität)**; **`J2` (12 neue Bot-Attribute)**.
- **Zero-External-Dependency-Start**: Offline-Solo startet ohne Server/Internet/Pflicht-Assets.

## 3. TECH STACK & BUILD SETUP (`[IMPLEMENTED v1.6]`)
- **Stack**: Vite (`^6.4.6`) + Vanilla ES Modules + Three.js (`^0.188.0`) + Web Audio API + IndexedDB + Web Worker (`node --test` für 22 Test-Suiten; `npm install` nötig falls `node_modules/` fehlt).
- **Windows-Portable**: `Install.bat` + `start.bat`.
- **Offline-First**: Cloud-Sync default `enabled=false`. WebRTC-Transport (`src/net/*`) ist aktuell noch **nicht** im Repo vorhanden (`[DEFERRED P8]`).

## 4. MANDATORY 60 FPS iGPU PERFORMANCE, SAFETY & DETERMINISM CONTRACT
1. `STAGGERED_AI`: `4` Gruppen (max `25`/Gruppe), `0.2s`-Tick, `0.6s` Hysterese.
2. `RAYCAST_PREFILTER`: Distanz- + Sichtkegel-Vorfilter vor `Voxel-DDA` (`>85%` Ersparnis).
3. `GPU_BATCHING`: `16x16` Chunked `InstancedMesh`, Frustum-/Distanz-Culling (`60/70/75/95m`), `standard` = `Zero Real-Time Shadows` (`MeshLambertMaterial`).
4. `WEB_WORKER`: Ab `workerThreshold=30` (`aiWorker.js` + `chipEvaluatorCore.js`, volle Sync/Worker-Parität & `mapRevision` `[IMPLEMENTED v1.7-P1]`).
5. `ONE_DRAW_CALL_POOLS`: Decals, Debris, Smoke, Tracers, Muzzle-Flashes, Explosion-Flashes, Blob-Shadows, Beacons, Domes (`worldRenderer.js`).
6. `THROTTLED_SYSTEMS`: Cluster `1x/s`; Sky-Lerp `0.5s`; `combatHud` `0.12s` (~8.3 Hz); Replay `0.25s`.
7. `HIERARCHICAL_BFS`: `16x16` Sektor-Graph ab `>=160x160` (`>40m` Distanz).
8. `MEMORY_HYGIENE`: Striktes `dispose()` bei Szenen-/Arena-Wechsel; `1` Tooltip-DOM-Element.
9. **`[PLANNED P4]` `EPILEPSY_SAFETY` (Kritik #12)**: Optische Blitze/Flashes strikt **`<= 0.10s`**; Lampen-Flackern / Fadenkreuz-Pulsieren strikt **`<= 1 Hz`**; Bloom nur `ultra` (opt. `high`).
10. **`[IMPLEMENTED v1.7-P1]` `DETERMINISM`, `CONFIG_SPLIT` & `MAP_REVISION` (Kritik #3, #5, #6)**:
    - **`FIXED_DT = 1/60`** Akkumulator (`src/core/fixedStep.js`, `maxSubSteps = 4`) in `src/main.js` (Simulation entkoppelt von variablem `rAF`-`dt`; Kamera-/Pause-Guard für Drohne & >60Hz).
    - **`src/core/rng.js`**: Seeded PRNG (`mulberry32`/`sfc32`, `createRng`, `simRng`, `simRandom`, `resetSimRng`, Module Contract); **0x `Math.random()` in `src/gameplay/`** (auch `environmentSystem.js` & `main.js` auf `simRng`). Kosmetisches `Math.random()` in `worldRenderer.js`/`audioEngine.js` bleibt erlaubt.
    - **`balanceConfig.js` 5er-Split** mit 100 % unverändertem Barrel-Re-Export: `unitsConfig.js` | `chipsConfig.js` | `worldEnvConfig.js` | `metaProgressionConfig.js` | `uiAudioConfig.js` (+ `weaponsRegistry.js`).
    - **`mapRevision`-Zähler**: Jede Grid-Änderung (`notifyTileChanged`, `notifyLowWallFlattened`, `weapons.js`, `items.js`, `sapperSystem.js`, `environmentSystem.js`) inkrementiert `mapRevision++` -> invalidiert veraltete Worker-Intents & Sektor-Graph.
    - **`testerMode`-Gate**: `TEST_STARTING_SCRAP=9999` (`main.js`, `devMode.js`, `settingsModal.js`) & Shop-Freischaltung (`workshopView.js` `getWorkshopPurchaseGate`) sauber hinter `userSettings.gameplay.testerMode` / Bootcamp gekapselt.
11. **`[DEFERRED P6]` `XXL_SCALING` (Kritik #7, #8)**: `4x4m` Spatial Hash Grid (`>300` Einheiten), A*-Heuristik im Sektor-/Feingrid (`>350x350`), vorallokierter `Float32Array`-Ringbuffer in `replayRecorder.js` (0 Bytes GC während 50v50).

## 5. MODULE INTERFACE CONTRACT (STRICT, `[IMPLEMENTED v1.6]`)
- Alle Laufzeitmodule exportieren `init(ctx?)` | `update(dt, ctx)` | `exportState()` | `importState(s)` | `dispose()`.
- Alle Konstanten ausschließlich aus `src/config/balanceConfig.js` & `src/config/weaponsRegistry.js` (nach P1 über Sub-Configs mit identischem Barrel).

## 6. ACTUAL DIRECTORY TREE (`src/` = 54 JS-Dateien, ~39.9k LOC)
```text
taktical-warfare/
├── index.html                    # Canvas, Combat-HUD, Crosshair, Scope, Shell
├── package.json / vite.config.js # Vite 6.4.6 + Three.js 0.188.0 + Audio-Manifest
├── Install.bat / start.bat       # Windows-Portable Setup
├── docs/                         # ROADMAP_PROGRESS.md, CHANGELOG.md, BUILD_STATUS.md
│   └── specs/                    # SPEC_INDEX.md, 00, 01A, 01B, 01C, 02..08
├── public/
│   ├── icons/chips-sprite.svg    # 62 Chip-Symbole + 7 Kat + 8 Emblem
│   ├── models/                   # Optional Drop-In *.glb
│   └── sounds/                   # Optional Drop-In Audio + manifest.json
├── tests/                        # 23 Node-Test-Suiten (node --test, 99/99 PASS)
└── src/
    ├── main.js                   # (1192 LOC) Bootstrap, Loop, Abort, F4, Inspection
    ├── config/
    │   ├── balanceConfig.js      # (24 LOC)   SOT-Barrel (100 % abwärtskompatibel)
    │   ├── unitsConfig.js        # (848 LOC)  PERF, 17 Chassis, Items, §12 Combat-Configs
    │   ├── chipsConfig.js        # (298 LOC)  62 Chips, Overclock, DEFAULT_CHIP_CONFIGS
    │   ├── worldEnvConfig.js     # (178 LOC)  Sektoren, Wetter, Events, Prefabs
    │   ├── metaProgressionConfig.js # (369 LOC) Branding, Save, Ökonomie, Ränge, Net
    │   ├── uiAudioConfig.js      # (472 LOC)  Grafik, Keybinds, 120 AUDIO_REGISTRY Keys
    │   └── weaponsRegistry.js    # (740 LOC)  20 Waffen + WEAPON_UPGRADE_CONFIG
    ├── core/
    │   ├── eventBus.js           # (178 LOC)  Pub/Sub Bus
    │   ├── state.js              # (399 LOC)  6-Slice Store + testAllWeapons
    │   ├── keybindManager.js     # (384 LOC)  Kontext-Keybinds, Presets, Konflikt-Check
    │   ├── assetLoader.js        # (179 LOC)  Drop-In Loader (sounds/icons/models)
    │   ├── rng.js                # (211 LOC)  Seeded PRNG (mulberry32/sfc32)
    │   └── fixedStep.js          # (61 LOC)   FIXED_DT=1/60 Akkumulator (maxSubSteps=4)
    ├── world/
    │   ├── arenaRegistry.js      # (725 LOC)  17+ TILE.*, kuratierte Maps, Hex bunker_hof
    │   ├── mazeGenerator.js      # (731 LOC)  semi/open/rooms/hex (<=400x400), Sackgassen-Pass
    │   ├── textureAtlas.js       # (1273 LOC) 4x4 Atlas, ARENA_THEMES (4), Decals, Scars
    │   ├── environmentSystem.js  # (868 LOC)  24h-Clock, Wetter, Wind, 5 Air/4 Ground Events
    │   ├── worldRenderer.js      # (3196 LOC) 16x16 Chunks, Pools, Mortar-Arc, Smoke, Explosions
    │   └── models/
    │       ├── unitBuilders.js   # (3071 LOC) 18 3D-Modelle, 2-Bone-IK, Ketten, Muzzle-Anchors
    │       └── propBuilders.js   # (954 LOC)  Dome, Jammer, Relay, Mines, Tow, Hangar, WeatherPool
    ├── gameplay/
    │   ├── inputRouter.js        # (480 LOC)  18-Feld-CommandFrame (OFFLINE/HOST/CLIENT/WEGO)
    │   ├── playerController.js   # (1308 LOC) PointerLock, Drohne (3–50m), Scope, F5, Wheel
    │   ├── possession.js         # (1196 LOC) 6-Slot-Uplink, Direct-Cmds, Home-Recharge, P1-AI*
    │   ├── weapons.js            # (1542 LOC) Voxel-DDA, Ricochet, Mortar-Ballistik, Muzzle-Origins
    │   ├── chipEvaluatorCore.js  # (550 LOC)  Shared Core (Sync/Worker-Parität, schlanke Imports)
    │   ├── botManager.js         # (891 LOC)  Staggered AI, mapRevision, Cluster, Doktrinen, 1m-Spacing
    │   ├── aiWorker.js           # (364 LOC)  Web Worker (>=30), mapRevision + Hierarchische 2D-BFS
    │   ├── items.js              # (588 LOC)  Items, Minen, DOME_SHIELD, CARGO_DRONE, Recon
    │   ├── wreckSystem.js        # (269 LOC)  3-Phasen-Wracks, Core-Recovery, Tow-Cable
    │   ├── sapperSystem.js       # (356 LOC)  MOLE_SAPPER Tunnel, C4, 4 seismische Konter
    │   ├── commandPost.js        # (377 LOC)  TAB-Visier, Energie, Go-Codes, Pings, Ceasefire
    │   ├── modeManager.js        # (745 LOC)  Modi, Bootcamp, Missionen, Horde, test_mode
    │   ├── careerManager.js      # (624 LOC)  Ränge, Contracts, Schwarzmarkt, Rankings, Stats
    │   ├── spawnUtils.js         # (192 LOC)  BFS-Maske & kollisionsfreies Spawning
    │   └── replayRecorder.js     # (505 LOC)  0.25s Keyframes, X-Ray, 4-Achsen-Radar
    ├── net/ [DEFERRED P8]        # Noch nicht implementiert (nur UI-Skelett + CommandFrame!)
    │   └── webrtcDuel.js / commsManager.js / leaderboardSync.js / asyncCloudAdapter.js
    ├── audio/
    │   ├── audioEngine.js        # (1034 LOC) 120 offizielle AUDIO_REGISTRY Keys, Trim, MG-Cap 4
    │   └── adaptiveSynthScore.js # (215 LOC)  3-Stufen prozeduraler Synth-Score
    ├── storage/
    │   ├── saveManager.js        # (464 LOC)  IndexedDB tactical_warfare_db_v1, Migration
    │   └── backupVault.js        # (288 LOC)  .twarfare.bak Export/Import + Checksum
    ├── ui/
    │   ├── theme.css             # Dark-Slate Tokens, Colorblind-Overrides, Contrast
    │   ├── ui.js                 # (2795 LOC) 3-Zonen-Startmenü, Ebene 2, Labor, Skirmish-Preview
    │   ├── combatHud.js          # (1046 LOC) Munitionsbalken, Waffenrad, Scope, Env-Sliders
    │   ├── minimap.js            # (570 LOC)  2D-Radar, Heading-Fix, Drohne, Sketch-Pen
    │   ├── chipEditor.js         # (2614 LOC) 3-Spalten-Editor, 62 SVG-Icons, Battleplan, [?]-Info
    │   ├── workshopView.js       # (635 LOC)  9 Shop-Tabs, Emblem-Builder, Roster
    │   ├── unitGalleryModal.js   # (510 LOC)  3D-Live-Galerie (18 Kacheln, Orbit, Feuern-Test)
    │   ├── settingsModal.js      # (568 LOC)  5-Tab-Settings inkl. Arena-Farbtheme
    │   ├── fieldManualModal.js   # (232 LOC)  6-Tab-Codex (Shift+F1)
    │   ├── tooltipManager.js     # (193 LOC)  1-DOM-Node Smart-Tooltip
    │   ├── mvpPodium.js          # (249 LOC)  3D-MVP-Podium + Coach-Tipps
    │   └── dispatchCard.js       # (210 LOC)  1200x675px PNG-Sieges-Postkarte
    └── tools/
        ├── devMode.js            # (287 LOC)  F2 Accordion (scrollbar), Cheats, Reload sounds
        ├── editor.js             # (885 LOC)  Test/Sektor/Arena/Campaign + 2D-BFS-TÜV
        └── arenaTestPanel.js     # (577 LOC)  Ctrl+E Spawner & Massenschlacht (5v5–100v100)
```
*\*Hinweis Code-Schuld:* `possession.js` enthält noch `updateAutonomousBots()` (alte P1-KI-Schleife neben `botManager.js`) -> **`[PLANNED P3]`** sauber entflechten (`botManager` = KI/Bewegung, `possession` = Slot-Uplink/Direct-Command-Dispatch). Zudem `[SUGGESTED LATER]` interne Splits für `worldRenderer.js` (3196), `unitBuilders.js` (3071), `ui.js` (2795), `chipEditor.js` (2614).

## 7. `state.js` & `eventBus.js` ARCHITECTURE (`[IMPLEMENTED v1.6]`)
- `state.js`: 6 Slices (`app`, `match` [inkl. `testAllWeapons`], `entities`, `command`, `meta`, `net`). `eventBus.js`: Sync Pub/Sub (`audio:*`, `combat:*`, `possession:*`, `command:*`, `env:*`, `sapper:*`, `meta:*`, `net:*`, `ui:tooltip`). `combatHud.js` drosselt DOM-Writes bereits auf `0.12s` (~8.3 Hz).

## 8. `inputRouter.js` — `CommandFrame` & `[DEFERRED P8]` NET CONTRACT
- 18-Feld-`CommandFrame` (`tick`, `slotId`, `moveVec`, `viewYawPitch`, `sprint`, `crouch`, `jump`, `fire`, `ads`, `reload`, `interact`, `ability`, `weaponSlot`, `possessionTargetId`, `squadCmd`, `tabOrder`, `quickChatId`, `smartPing`).
- **`[IMPLEMENTED v1.6]`**: `OFFLINE` (0ms) + Queue-Strukturen für `HOST`/`CLIENT`/`WEGO`.
- **`[DEFERRED P8]` WebRTC-Stern (Kritik #1, #2, #4)**: Strikte Grenze `1` Host + max `5` Clients (nur `WEGO` skaliert darüber hinaus); binäre Delta-Kompression (`ArrayBuffer`/`DataView`); Client-Side Prediction für eigene Einheit (lokale Bewegung + Tracer, sanfte Reconciliation ab `>0.3m` Abweichung); `NET_CONFIG.iceServers` (STUN + optional TURN-Fallback); `mapRevision`-Event-Sync für zerstörbare Deckung/Boss-Phasen.

## 9. `keybindManager.js` (`[IMPLEMENTED v1.6]`)
- Kontext-Scopes (`GLOBAL`/`EGO`/`DRONE`/`TAB_VISOR`/`REBOOT`/`SPECTATOR`/`EDITOR`); Presets `DEFAULT` (`POSSESSION_UPLINK=KeyJ`, `CMD_FLANK_*=KeyF+Digit1..4`) & `LEGACY_CMD`; `touchpadMode`; Konflikt-Check; dynamisches `F1`-Overlay. `[PLANNED P5]`: `FREE_LOOK=AltLeft` (`EGO`).

## 10. INDEXEDDB SCHEMA (`tactical_warfare_db_v1`, `schemaVersion: "1.4-final"`)
- Stores: `profile` (`main`), `replays` (`10`), `battleLogs` (`100`), `statsRuns` (`100`/Bot), `customMaps`.
- Additiv erweiterbare Felder (Migration-Chain `1.4 -> 1.4-addon1..15 -> 1.4-final`, abwärtskompatibel):
  - `squadState.unlockedUnits`: `[IMPLEMENTED v1.7-P1]` `['scout','hunter','aegis','mule','mortar']` (5 Starter).
  - `[PLANNED P5]` `roster[].battleScars` (max 3).
  - `[PLANNED P7]` `squadState.botUpgrades` (`{ [botId]: { hp, speed, armor, ... } }`, Boss ausgeschlossen).
  - `[DEFERRED P6]` `runState.actProgress`.

## 11. BACKUP VAULT (`backupVault.js`, `[IMPLEMENTED v1.6]`)
- 1-Klick-Export/Restore aller IndexedDB-Stores als `TACTICAL_WARFARE_BACKUP_YYYY-MM-DD.twarfare.bak` (gzip/plain JSON + Checksum, Migration-Hook, doppelte Reset-Bestätigung).

## 12. AUDIO ENGINE (`audioEngine.js` & `adaptiveSynthScore.js`)
- **`[IMPLEMENTED v1.7-P1]`**: Alle **`120`** Keys offiziell in `AUDIO_REGISTRY` (`src/config/uiAudioConfig.js`, re-exportiert über `balanceConfig.js`), inkl. der 6 v1.5 Keys (`bot_explode`, `cmd_wait`, `cmd_follow`, `cmd_guard`, `cmd_flank`, `cmd_retreat`). `PAKET_B_AUDIO_ENTRIES` & `LOCAL_AUDIO_*` aus `audioEngine.js` entfernt; `tests/configIntegrity.test.js` auf `120` aktualisiert. Vollständige Liste -> `01C_SPEC_WORLD_META_UI_AUDIO.md` §6.
- Drop-In-Kette: `specific file -> category file -> procedural Web Audio synth`; Auto-Trim (`0.02`), `mg`-Cap `4`, Threat-Crossfade (`3.0s`), 4 Slider + `N` Mute, `ADAPTIVE_SYNTH_SCORE` (3 Stufen, 0 KB).

## 13. ASSET DROP-IN LOADER (`assetLoader.js`, `[IMPLEMENTED v1.6]`)
- `public/icons/*.svg` (überschreibt `chips-sprite.svg`), `public/models/<chassisId>.glb` (überschreibt prozedurales Mesh), `public/sounds/<key>.*` + `manifest.json`.

## 14. AKTIVE PHASEN-ROADMAP (`P0`–`P8`)
*Verbindlicher Live-Tracker, Gemini-Modell-Empfehlungen & Startprompts -> **`docs/ROADMAP_PROGRESS.md`**.*
- `P0` Specs/Index/Changelog (`DONE`, `c8cf593`) -> `P1` Determinismus/Config-Split/Audio-120/Worker-Parität (`DONE`, `7e17dc4`) -> `P2` Bugfix-Welle A (`NEXT`) (#1,#2,#3,#6,#9,#14,#15) -> `P3` Bewegung/KI-Fix-Welle B (#4,#7,#8,#10,#11,#12,#13 + Possession-Split) -> `P4` Spinnenbein-IK (#5) + Live-Fadenkreuz (#16) + `B1–B5`/`A6`/`A7` -> `P5` TTK/Pacing, Uplink-CD, `TAB 0.20x`, `FREE_LOOK`, `HITZONE`, `battleScars`, `G1–G8`/`K4` -> `P7` Bot-Upgrades (`J1/J3–J8`, harte Caps) & 3-Säulen-Fokus -> `[DEFERRED P6]` Destructible Cover `F1–F7` & XXL-Skalierung -> `[DEFERRED P8]` WebRTC-Multiplayer, Editor `I1–I5`, Atmosphäre `D1–D4`.
