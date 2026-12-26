# 00_SPEC_CORE_ARCHITECTURE.md — KERN-ARCHITEKTUR, DETERMINISMUS, SAVE, BACKUP & AUDIO
# TACTICAL WARFARE v1.8-stage3 IST / v1.8 Zero-Loss Spec
# Status: AUTORITATIV | Tags: [IMPLEMENTED v1.6/v1.7-P1..P4/b4391ac] · [OPEN DEBT] · [PLANNED P5/P7] · [DEFERRED P6/P8] · [SUPERSEDED] · [NON-GOAL]
# OWNS_FILES: src/main.js, src/core/eventBus.js, src/core/state.js, src/core/keybindManager.js, src/core/assetLoader.js, src/core/rng.js, src/core/fixedStep.js, src/gameplay/inputRouter.js, src/storage/saveManager.js, src/storage/backupVault.js, src/audio/audioEngine.js, src/audio/adaptiveSynthScore.js, src/tools/devMode.js
# EXPORTS_SOT: BRANDING, STORAGE_KEYS, PERF_CONFIG, USER_SETTINGS_DEFAULTS, NET_CONFIG, AUDIO_REGISTRY, AUDIO_KEYS, EPILEPSY_SAFETY_CONFIG, MUZZLE_FLASH_CONFIG, COMBAT_FEEDBACK_CONFIG
# INVARIANTS: Module contract (init/update/exportState/importState/dispose) | FLOORS=1 | Zero Magic Numbers | Save schemaVersion="1.4-final" additiv | Epilepsy caps <=0.10s / <=1Hz | Zero-Loss Spec Governance
# TESTS: tests/configIntegrity.test.js, tests/inputRouter.test.js, tests/keybinds.test.js, tests/saveMigration.test.js, tests/phase1DeterminismAndParity.test.js, tests/phase4VisualFeedback.test.js

*Routing & Zero-Loss-Vertrag -> `docs/specs/SPEC_INDEX.md` | Traceability -> `BACKLOG_TRACEABILITY.md` | Daten/Tabellen -> `01A`, `01B`, `01C`.*

## 1. FINAL BRANDING & CONVENTIONS (ADD-ON 16 OVERRIDE, `[IMPLEMENTED v1.6]`)
- `GAME_TITLE="TACTICAL WARFARE"`
- `GAME_SUBTITLE="ROBOTICS COMMAND & FIRST-PERSON UPLINK"`
- `document.title="TACTICAL WARFARE // Tactical Robotics & Command"`
- `START_SCREEN_LOGO="TACTICAL WARFARE"` | `START_SCREEN_SUBLINE="v1.4 // TACTICAL ROBOTICS & COMMAND"` *(Code-IST; Versionslabel in `metaProgressionConfig.js` aktualisierbar)*
- `DISPATCH_CARD_HEADER="TACTICAL WARFARE // EINSATZ-BERICHT"`
- `CHRONICLE_HEADER="TACTICAL WARFARE — GEFECHTSPROTOKOLL"`
- `MODE.MASS_WARFARE="MASSEN-WARFARE (50v50)"` *(einzige erlaubte Bezeichnung mit "Warfare" als Modus-Name; Spieltitel immer `TACTICAL WARFARE`)*
- `INDEXEDDB_NAME="tactical_warfare_db_v1"`
- `LOCALSTORAGE_PREFIX="tw_v1_"` (z. B. `tw_v1_settings`, `tw_v1_last_profile`, `tw_v1_audio`, `tw_v1_devmode`)
- `SCHEMA_VERSION="1.4-final"`
- `BACKUP_FILE="TACTICAL_WARFARE_BACKUP_<YYYY-MM-DD>.twarfare.bak"` (Import-Aliase: `.twarfare.bak`, legacy `.warfare.bak`, `.json`)
- `EXPORT_NAMING`: `<squadName>.squad.json`; `<botName>.bot.json`; `<clusterName>.cluster.json`; `<planName>.battleplan.json`; `<sectorName>.sector.json`; `<arenaName>.arena.json`; `<campaignName>.campaign.json`; `<testName>.test.json`; `TW_REPLAY_<YYYYMMDD_HHMM>.replay.json`; `TW_RANK_<callsign>.rank.json`; `TW_DISPATCH_<YYYYMMDD_HHMM>.png`; `<name>.stats.json`; `<name>.stats.csv`.

## 2. CORE PILLARS & EXPLICIT NON-GOALS
- **Core**: 3D-FPS-Taktik-Arena auf einer Ebene (`floors=1`); Echtzeit; Ego-Kamera + PointerLock; Spieler steuert Squad (Bots, Drohnen, Läufer, Panzer), übernimmt jede eigene Einheit (`Possession`), kommandiert im `TAB`-Visier / Drohnen-Leitposten (`C`/`K`, `3.0–50.0m`), managt Munition/Nachschub, bricht durch. Kein Held-Einzelkämpfer.
- **Explicit Exceptions zur 2D-Ebene (`ELEVATION_EXCEPTIONS`)**: `Spotter-Drone` & `Interceptor-Drone` schweben fix `y=4.0m` (KI; Spieler-Drohne manuell `y=3.0..50.0m`, keine komplexe 3D-Flugphysik); `CARGO_DRONE` fliegt fix `y=6.0m` (Tiefflug `y=2.5m`); `MOLE_SAPPER` nutzt abstrakte Untergrund-Schicht (`A_BURROW`, `y=-1.2m`, Oberfläche zeigt Staubspur). Gebäude `<= 3.5m` (`F6` `[DEFERRED P6]`, Drohnen auf `4.0m` können drüberfliegen).
- **Non-Goals (`[NON-GOAL]` — gestrichen, NICHT bauen)**: `LADDER`; `HOLE`; `SWITCH_STAIRS`; `TELEPORTER`; `ELEVATOR_PAD`; `KEY_DOOR`; `SWARMKING_SPAWN`; `ECHO_CHAMBER`; `SHADOW_ZONE`; `COLLAPSING_BRIDGE`; Etagen-Tabs; Cross-Floor-Audio; 3D-BFS über Etagen; Fog-of-War/Breadcrumbs auf Minimap; Power-Kerne/`RELIC`; `CONVERT_TOKEN`; `BOOTS`/`BACKPACK`-Powerups; `WALL_HP`-Abriss (`TILE.WALL` unzerstörbar, `Infinity`); **`E4` (Blutung / Traumatischer Schock, `Kritik #14`)**; **`F8` (Decken-HP / Löcher in `TILE.CEILING`, `Kritik #15`)**; **`K1` (2-Ebenen-Vertikalität / Senkungen / Rampen, `Kritik #15`)**; **`J2` (12 neue Bot-Attribute, `Kritik #16`)**; Umbau von `mortar` auf 4 Spinnenbeine.
- **Zero-External-Dependency-Start**: Offline-Solo/Lokal startet ohne Internet, ohne Server, ohne Pflicht-Assets (alle Texturen, Modelle, Icons & Sounds prozedural mit optionalem Drop-In-Override).

## 3. TECH STACK & BUILD SETUP (`[IMPLEMENTED v1.6]`)
- **Stack**: Vite (`^6.4.6`) + Vanilla ES Modules + Three.js (`^0.188.0`) + Web Audio API + IndexedDB + Web Worker + WebRTC (optional, `DataChannel` + Opus `24kbps`). `26` Node-Test-Suiten (`node --test`).
- **Windows-Portable-Setup**: `Install.bat` (portables Node.js LTS in `.node/`, kein Python/Admin nötig) + `start.bat`.
- **Browser-Anforderung**: PointerLock API, WebGL 2, Web Audio, IndexedDB, Web Workers, optional WebRTC/Canvas2D.
- **Offline-First**: Cloud-Sync (`asyncCloudAdapter.js`, `CLOUD_RANKING_SYNC`) standardmäßig `enabled=false`. WebRTC-Transport (`src/net/*`) ist aktuell **noch nicht** im Repo vorhanden (`[DEFERRED P8]`).

## 4. MANDATORY 60 FPS iGPU PERFORMANCE, SAFETY & DETERMINISM CONTRACT
*(Intel i7 + iGPU, Preset `standard`; `R15` / `R16`)*
1. `STAGGERED_AI`: Bots in `4` Gruppen (max. `25`/Gruppe); pro `0.2s`-Tick nur `1` Gruppe evaluiert (`0.6s` Anti-Oszillations-Hysterese).
2. `RAYCAST_PREFILTER`: Distanz- + Sichtkegel-Check vor jedem `Voxel-DDA`-LOS-Check (`>85%` Ersparnis).
3. `GPU_BATCHING`: `16x16` chunked `InstancedMesh` für Boden/Wände/Decken mit Frustum- & Distanz-Culling (`60m` performance/low / `70m` standard / `75m` high / `95m` ultra); `InstancedMesh` pro Chassis/Tracer/Debris; `standard`-Preset = `Zero Real-Time Shadows` (`MeshLambertMaterial`).
4. `WEB_WORKER`: Ab `workerThreshold=30` Einheiten (`MODE.MASS_WARFARE` 50v50) laufen Chip-Evaluator & `2D-BFS` im separaten Thread (`src/gameplay/aiWorker.js` + geteiltes `src/gameplay/chipEvaluatorCore.js`, volle Sync/Worker-Parität & `mapRevision` `[IMPLEMENTED v1.7-P1]`).
5. `ONE_DRAW_CALL_POOLS`: Wall-Decals (1 Atlas + 1 `InstancedMesh`); `entityGlowPool` (Lampen, Scheinwerfer, `DOME_SHIELD` `SphereGeometry(4,24,16)`); Debris/Window-Shatter (`18–26` Shards, `4–6` kleine Wrackteile); Wetter-/Regen-/Sand-/Schnee-/Tunnelstaub-Partikel; Dynamic Scorch Decals im `textureAtlas`; Muzzle-Flashes, Explosion-Flashes, Rauch, Tracer, Beacons, Blob-Shadows (`worldRenderer.js`).
6. `THROTTLED_SYSTEMS`: Cluster-Centroids, `TETHER`-Distanzen & `TRIGGER`-Flags `1x/s` (`<0.05ms` bei 10 Clustern); Tageszeit-Licht-Interpolation alle `0.5s`; `THREE.FogExp2` (0 Extra-Draw-Calls); `combatHud.js` `0.12s` (~`8.3 Hz`); Replay-Aufnahme kompakt (`0.25s` Keyframe/Delta).
7. `HIERARCHICAL_BFS`: Auf XXL (`160x160`–`200x200`) grobe `16x16`-Sektor-Knoten bei Distanz `>40m`, feine Tile-BFS nur lokal im `25m`-Umkreis.
8. `MEMORY_HYGIENE`: Striktes `dispose()` für Geometrien, Texturen, Materialien, Worker, Listener & Audio-Nodes bei jedem Arena-/Szenen-Wechsel; keine DOM-Manipulation im Render-Loop (`requestAnimationFrame`), Tooltip = `1` wiederverwendetes DOM-Element.
9. **`[IMPLEMENTED v1.7-P4]` `EPILEPSY_SAFETY` (`Kritik #12`, `R16`)**: Optische Blitze/Flashes strikt **`<= 0.10s`** (`EPILEPSY_SAFETY_CONFIG.maxFlashSec=0.1`, `MUZZLE_FLASH_CONFIG.maxDurationSec=0.08`, `hitFlashDurationSec=0.1`); Lampen-Flackern (`maxLampFlickerRadPerSec=4.0` <= 1 Hz), `mine_dog`-LEDs & Fadenkreuz-Pulsieren strikt **`<= 1 Hz`**; Bloom nur `ultra` (opt. `high`).
10. **`[IMPLEMENTED v1.7-P1]` `DETERMINISM`, `CONFIG_SPLIT`, `MAP_REVISION` & `testerMode`-Gate (`Kritik #3, #5, #6`, `R7`)**:
    - **`FIXED_DT = 1/60`** Akkumulator (`src/core/fixedStep.js`, `maxSubSteps = 4`) in `src/main.js` (Simulation entkoppelt von variablem `rAF`-`dt`; Kamera-/Pause-Guard für Drohne & >60Hz).
    - **`src/core/rng.js`**: Seeded PRNG (`mulberry32`/`sfc32`, `createRng`, `simRng`, `simRandom`, `resetSimRng`, `fork`, `shuffle`, Module Contract); **`0x Math.random()` in `src/gameplay/`** (auch `environmentSystem.js` & `main.js` auf `simRng`). Kosmetisches `Math.random()` in `worldRenderer.js`/`audioEngine.js` bleibt erlaubt.
    - **`balanceConfig.js` 5er-Split** mit 100 % unverändertem Barrel-Re-Export: `unitsConfig.js` | `chipsConfig.js` | `worldEnvConfig.js` | `metaProgressionConfig.js` | `uiAudioConfig.js` (+ `weaponsRegistry.js`).
    - **`mapRevision`-Zähler**: Jede Grid-Änderung (`notifyTileChanged`, `notifyLowWallFlattened`, `weapons.js`, `items.js`, `sapperSystem.js`, `environmentSystem.js`) inkrementiert `mapRevision++` -> invalidiert veraltete Worker-Intents & Sektor-Graph.
    - **`testerMode`-Gate**: `TEST_STARTING_SCRAP=9999` (`main.js`, `devMode.js`, `settingsModal.js`) & Shop-Freischaltung (`workshopView.js` `getWorkshopPurchaseGate`) sauber hinter `userSettings.gameplay.testerMode` / `testerUnlockAll` / Bootcamp gekapselt.
11. **`[IMPLEMENTED P5a]` `UI_DIRTY_FLAG_THROTTLE` (`Kritik #7`, `src/ui/uiDirtyThrottle.js`, `UI_THROTTLE_CONFIG.targetHz=18`):** UI-Listener am synchronen `eventBus` setzen ausschließlich **`dirty`-Flags** und rendern DOM-Updates gedrosselt auf **`15–20 Hz`** (`18 Hz` in `ui.js` & `combatHud.js`; ~`8.3 Hz` HUD-Cadence bleibt erhalten). Keine synchronen DOM-Reflows aus `combat:shot`/`combat:hit`-Bursts bei `50v50`.
12. **`[DEFERRED P6]` `XXL_SCALING` (`Kritik #7, #8`)**: `4x4m` Spatial Hash Grid (`>300` Einheiten ersetzt $O(N^2)$), A*-Heuristik im Sektor-/Feingrid (`>350x350`), vorallokierter Binary-`Float32Array`-Ringbuffer in `replayRecorder.js` (`0` Bytes GC während `50v50`).

## 5. MODULE INTERFACE CONTRACT (STRICT, `[IMPLEMENTED v1.6]`)
- Jedes Kern-/Gameplay-/Welt-/UI-Modul (inkl. `src/core/rng.js`) exportiert: `init(ctx?)` | `update(dt, ctx)` | `exportState()` | `importState(s)` | `dispose()`.
- **Single Source of Truth**: Alle Konstanten, Preise, HP, Cooldowns, Farben, Keybinds & Audio-Keys kommen ausschließlich live aus `src/config/balanceConfig.js` (Barrel) / Sub-Configs & `src/config/weaponsRegistry.js` (0 Magic Numbers in Logik-Dateien).
- **Isolierte Änderungen**: Ein Feature-Edit betrifft i. d. R. nur `1–3` Module.
- **Fokus-Module gegen Datei-Monolithen (`HYGIENE-MODULAR`, `[IMPLEMENTED P5a]` / `[PLANNED v1.9-gfx1/feel2/P5b/P5c]`):** Neue Subsysteme werden als kleine, isolierte Fokus-Dateien neben bestehenden Großdateien (`>1.8k LOC`) angelegt statt diese weiter aufzublähen:
  - `src/gameplay/botChipExecutors.js` (`[IMPLEMENTED P5a]`: 23 Chip-Laufzeit-Executoren aus `04` §2)
  - `src/ui/uiDirtyThrottle.js` (`[IMPLEMENTED P5a]`: `dirty`-Flag Event-Throttle `18 Hz`)
  - `src/world/weatherParticles.js` (`v1.9-gfx1`: Wetter-Sprites, 1 Draw-Call)
  - `src/world/models/unitAnimations.js` (`v1.9-feel2`/`P5c`: 18-Bot-Schuss-/Todesanimationen, `hitRock`, Headshot-Pop, Overkill-Zerfall)
  - `src/world/explosionEffects.js` (`P5c`: Comic-Mehrphasen-Explosionen + 2-Ebenen-Rauchpilz + 5 Bot-Profile)
  - `src/ui/tacticalRadial.js` (`P5b`: Taktik-Kontext-Radial-Menü auf `MMB`/`Y` halten)
- **Zentrale `CHASSIS_STATS`-Flags (`[PLANNED v1.9-feel1]`):** `bodyClass`, `hitHeight`, `eyeHeight`, `hasHeadHitzone`, `isDrone`, `isHeavyVehicle` & `viewmodelType` zentral in `src/config/unitsConfig.js` pflegen (ersetzt verteilte hardcoded Chassis-Sets wie `isHeavyVeh`, `HEAVY_EXPLOSION_CHASSIS`, `FLYING_DRONE_CHASSIS`).

## 6. ACTUAL DIRECTORY TREE (`src/` = 56 JS-Dateien, `tests/` = 32 Dateien, `docs/specs/` = 14 Dateien)
```text
taktical-warfare/
├── index.html                      # document.title = TACTICAL WARFARE // Tactical Robotics & Command
├── package.json / vite.config.js   # Vite ^6.4.6 + Three.js ^0.188.0 + Dev auto-scan public/sounds/ + manifest.json
├── Install.bat / start.bat         # Portable Node LTS (.node/) + Start
├── docs/                           # ROADMAP_PROGRESS.md, CHANGELOG.md, BUILD_STATUS.md
│   └── specs/                      # 14 Zero-Loss Specs: SPEC_INDEX, BACKLOG_TRACEABILITY, 00, 01A/B/C, 02..04, 05A/B, 06..08
├── public/
│   ├── sounds/                     # Optional Drop-In MP3/OGG/WAV (<audioKey>.*) + manifest.json
│   ├── icons/                      # chips-sprite.svg (fill="currentColor") + optional Drop-In *.svg
│   └── models/                     # Optional Drop-In *.glb (override procedural unit meshes)
├── tests/                          # 26 Node-Test-Suiten (node --test)
└── src/
    ├── main.js                     # Bootstrap, AssetLoader, Init-Pipeline, FIXED_DT Render-Loop, Abort, F4, Inspection
    ├── config/
    │   ├── balanceConfig.js        # (24 LOC) SOT-Barrel (100 % abwärtskompatibel)
    │   ├── unitsConfig.js          # PERF, 17 Chassis (spotter_drone+POINT_DEFENSE_LASER), Items, §12 Combat-Configs
    │   ├── chipsConfig.js          # 62 Chips, Overclock, DEFAULT_CHIP_CONFIGS (17 Live-Sync b4391ac)
    │   ├── worldEnvConfig.js       # Sektoren, Wetter, Events, Prefabs
    │   ├── metaProgressionConfig.js# Branding, Save, Ökonomie, Ränge, Trophäen, Contracts, Net
    │   ├── uiAudioConfig.js        # Grafik, Keybinds, 129 AUDIO_REGISTRY Keys, EPILEPSY/MUZZLE/COMBAT_FEEDBACK_CONFIG
    │   └── weaponsRegistry.js      # Alle 14 Kern- + 5 Chassis- + 1 Notfallwaffe + WEAPON_UPGRADE_CONFIG
    ├── core/
    │   ├── state.js                # Zentraler Laufzeit- & Meta-State (6 Slices + Observer + testAllWeapons)
    │   ├── eventBus.js             # Typisierter Pub/Sub-Bus (UI, Audio, Replay, Telemetrie, Net)
    │   ├── keybindManager.js       # Kontext-Keybinds, Touchpad-Modus, Legacy-Preset, Konflikt-Check, Live-F1
    │   ├── assetLoader.js          # Drop-In-Loader: sounds/, icons/, models/ (.glb) + Fallback
    │   ├── rng.js                  # Seeded PRNG (mulberry32/sfc32, simRng, Module Contract)
    │   └── fixedStep.js            # FIXED_DT=1/60 Akkumulator (maxSubSteps=4)
    ├── world/
    │   ├── arenaRegistry.js        # Kuratierte Maps, BOOTCAMP_ARENAS (10), FIRING_RANGE (30x30), CORE_WALL reflectsBallistic
    │   ├── mazeGenerator.js        # generateArena(semi/open/rooms/hex), generateTrainingArena(), Sackgassen-Pass
    │   ├── worldRenderer.js        # 16x16 Chunks, Pools, Low-Poly-Units, Scars, Mortar-Arc, Smoke, Explosions, MVP/Trophy/Photo
    │   ├── textureAtlas.js         # Prozedurale 128–512px Canvas-Texturen, 4 ARENA_THEMES, Skins, Emblem, Scorch, BulletHole
    │   ├── environmentSystem.js    # 24h-Clock, Time-Lapse, 4 Seasons, Extremwetter, windVec, 5 Air-/4 Ground-Events
    │   └── models/
    │       ├── unitBuilders.js     # 18 3D-Modelle, 2-Bone-IK (inkl. #5 Spider-IK), Ketten, A7 Hollow-Barrel, Muzzle-Anchors
    │       └── propBuilders.js     # Dome, Jammer, Relay, Mines, Tow, Hangar (12 Podeste), WeatherParticlePool
    ├── gameplay/
    │   ├── inputRouter.js          # 18-Feld-CommandFrame (OFFLINE 0ms / HOST / CLIENT / WEGO Queue)
    │   ├── playerController.js     # PointerLock, WASD, Continuous 3D, Drohne (3–50m), Scope, F5, Wheel, Live-Aim #16
    │   ├── possession.js           # 6-Slot PossessionController, Uplink, Eject, Killcam, Direct-Cmd & Formation-State [IMPLEMENTED Stufe 3]
    │   ├── weapons.js              # Voxel-DDA, CORE_WALL-Ricochet, LASER 3x, Piercing, Shatter, Dome-Sphere, Mortar-Ballistik
    │   ├── chipEvaluatorCore.js    # Geteilter KI-Kern (Sync/Worker-Parität, schlanke Imports)
    │   ├── botManager.js           # Einziger KI-/Locomotion-Owner (DEBT-POSS [IMPLEMENTED Stufe 3]), 17 Einheiten, Staggered AI, mapRevision, Chips, Cluster, Doktrinen, 1m-Spacing
    │   ├── botChipExecutors.js     # [IMPLEMENTED P5a] 23 Chip-Laufzeit-Executoren (P5A-CHIP-EXEC, simRng, Module Contract)
    │   ├── aiWorker.js             # Web Worker (>=30 Einheiten): Chip-Eval + mapRevision + Hierarchische 2D-BFS
    │   ├── items.js                # Items, Minen, DOME_SHIELD, TIME-Zonen, CARGO_DRONE, Recon-Sweep, Gadgets
    │   ├── wreckSystem.js          # 3-Phasen-Wracks, Cook-Off, Booby-Trap, Bulldozer, Core/Tow
    │   ├── sapperSystem.js         # MOLE_SAPPER Tunnel-Schicht, C4, 4 seismische Konter
    │   ├── commandPost.js          # TAB-Visier, Relais, commandEnergy, Go-Codes, Pings, Ceasefire
    │   ├── modeManager.js          # Modi, Bootcamp, Missionen, Horde, Survival (4s-Wave), test_mode (Hex/200x200)
    │   ├── careerManager.js        # Ränge, Contracts, Schwarzmarkt, Rankings, Stats
    │   ├── spawnUtils.js           # BFS-Maske & kollisionsfreies Spawning (voller Radius, hexVoidMask)
    │   └── replayRecorder.js       # 0.25s Keyframe+Delta, Highlight-Pins, X-Ray, 4-Achsen-Radar, .replay.json
    ├── net/ [DEFERRED P8]          # Noch nicht implementiert (UI-Skelett + CommandFrame vorhanden)
    │   ├── webrtcDuel.js           # Star-Topologie (1 Host + bis 5 Clients + 2 Spectators), WEGO
    │   ├── asyncCloudAdapter.js    # Optionaler REST/Supabase/Firebase-Adapter (default AUS)
    │   ├── commsManager.js         # Allianz-Isolation, Quick-Chat (12), Opus PTT, Post-Match All-Chat
    │   └── leaderboardSync.js      # P2P-Merge (<3KB), Code/JSON, Integrity-Hash, Cloud Top-50
    ├── audio/
    │   ├── audioEngine.js          # 129 offizielle Keys, Drop-In Override, Trim, MG-Cap 4, Threat Crossfade, F11/Einzelmelodie
    │   └── adaptiveSynthScore.js   # 3-Stufen prozeduraler Synth-Score (0 KB)
    ├── storage/
    │   ├── saveManager.js          # IndexedDB (tactical_warfare_db_v1), Migration, JSON Serializers
    │   └── backupVault.js          # 1-Klick .twarfare.bak Export/Import + Checksum
    ├── ui/
    │   ├── theme.css               # Dunkles Schiefer-UI (#0D1117/#161B22), 1px #30363D, Phase-4 bold/uppercase
    │   ├── ui.js                   # 3-Ebenen-Navigation, 3-Zonen-Start, Kampf-Zentrale, Labor, Skirmish-Preview
    │   ├── uiDirtyThrottle.js      # [IMPLEMENTED P5a] 18 Hz dirty-Flag-Coalescing (Kritik #7)
    │   ├── combatHud.js            # Munitionsbalken, Waffenrad, Scope, Hit-Marker B1–B5, Test-Env-Sliders
    │   ├── minimap.js              # 2D-Taktik-Minimap, Hex-Clip #2, 70m-Zentrierung, Sketch-Pen, Formen
    │   ├── chipEditor.js           # 3-Spalten-Chip-Editor, 62 SVG-Icons, Battleplan (A1–H8), [?]-Info, Overclock, Ace
    │   ├── workshopView.js         # 9 Shop-Tabs, Roster, Repair-Bay, SQUAD_EMBLEM_BUILDER, Bootcamp-Gate
    │   ├── unitGalleryModal.js     # 3D-Live-Galerie (18 Modelle, 2-Reihen-Grid 9x2 ohne Scroll/Podest)
    │   ├── settingsModal.js        # 5-Tab-Einstellungen (Grafik+Theme/Audio/Steuerung/Komfort/Profil)
    │   ├── tooltipManager.js       # Smart Hover-Tooltips (1 DOM-Node, PointerLock-Pause)
    │   ├── fieldManualModal.js     # Durchsuchbarer Codex (? / Shift+F1, 6 Register-Tabs)
    │   ├── mvpPodium.js            # 3D-Hangar-MVP-Siegesbildschirm + Coach-Tipps
    │   └── dispatchCard.js         # 1200x675px PNG-Sieges-Postkarte (Canvas2D)
    └── tools/
        ├── devMode.js              # F2 Accordion (scrollbar), FPS/Raycast-Monitor, Bot-Monitor, Cheats, Reload sounds
        ├── editor.js               # Testarena, Sektor (.sector), Voll-Arena (<=200x200 + 5 Makros), Campaign-Pack
        └── arenaTestPanel.js       # Ctrl+E Spawner & Massenschlacht (5v5–100v100)
```
*\*`[IMPLEMENTED Stufe 3]` — Früheres `[OPEN DEBT]` (`b4391ac`):* Die alte P1-KI-Schleife `updateAutonomousBots(dt)` in `src/gameplay/possession.js:879` wurde in Stufe 3 vollständig entfernt und in `src/gameplay/botManager.js` (alleiniger KI- & Locomotion-Owner) überführt (`possession.js` behält ausschließlich 6-Slot-Uplink/Switch/Cancel/Eject/Reboot/Killcam/Alarm-Jump/Direct-Command-State & Formations-State). Optionale spätere Splits: `worldRenderer.js`, `unitBuilders.js`, `ui.js`, `chipEditor.js`.

## 7. `state.js` & `eventBus.js` ARCHITECTURE (`[IMPLEMENTED v1.6/v1.7-P4]`)
- **`state.js`**: Single runtime store divided into 6 slices:
  - `app` (screen/level/modal/pause);
  - `match` (mode, phase, seed, timer, overdrive, ceasefire, winner, teams, `testAllWeapons`);
  - `entities` (Map/TypedArrays for bots, wrecks, projectiles, hazards, domes, neutralObjects, drops);
  - `command` (`commandEnergy`, relays, clusterLinks, goCodes, activeOverrides);
  - `meta` (mirrors persisted IndexedDB profile/squad/inventory);
  - `net` (`netMode`, `localSlot`, `peers`, `spectators`, `disconnectFlags`).
  - Read-only selectors + controlled mutators emit slice events; `state.exportSnapshot()` feeds `saveManager.js` & `replayRecorder.js`.
- **`eventBus.js`**: Lightweight synchronous pub/sub (`on(evt, fn)`, `once`, `off`, `emit(evt, payload)`). **Vollständige Core-Event-Liste (Zero-Loss):**
  - `audio:play` | `audio:musicThreat`
  - `combat:shot` | `combat:hit` | `combat:miss` *(B5)* | `combat:kill` | `combat:ricochet` | `combat:cookoff` | `combat:scorch` | `player:hit` *(B5)*
  - `possession:start` | `possession:cancel` | `possession:switch` | `possession:eject` | `possession:reboot`
  - `command:goCode` | `command:stance` | `command:override` | `command:ghostPing` | `command:smartPing` | `command:sketch` | `command:quickChat`
  - `env:phaseChange` | `env:weatherChange` | `env:airEvent` | `env:groundEvent`
  - `sapper:burrow` | `sapper:forcedSurface` | `sapper:c4Plant` | `sapper:c4Defuse`
  - `meta:scrapChange` | `meta:xpGain` | `meta:rankUp` | `meta:contractDone` | `meta:trophyUnlocked`
  - `net:peerDisconnect` | `net:peerReconnect` | `net:ceasefire`
  - `ui:tooltip`
  - *Hinweis `Kritik #7` (`[PLANNED P5a]`):* UI-Subscriber nutzen `dirty`-Flags statt direkter DOM-Mutationen in synchronen Burst-Events.

## 8. `inputRouter.js` — `CommandFrame` DECOUPLING (AB P0 VERBINDLICH)
- UI/Tastatur/Maus/`TAB`-Visier manipulieren **NIEMALS** direkt Positionen, HP oder Munition.
- `inputRouter.js` erzeugt pro Fixed-Step einen standardisierten **18-Feld-`CommandFrame`**:
```json
{
  "tick": 0,
  "slotId": 0,
  "moveVec": [0, 0],
  "viewYawPitch": [0, 0],
  "sprint": false,
  "crouch": false,
  "jump": false,
  "fire": false,
  "ads": false,
  "reload": false,
  "interact": false,
  "ability": null,
  "weaponSlot": 0,
  "possessionTargetId": null,
  "squadCmd": null,
  "tabOrder": null,
  "quickChatId": null,
  "smartPing": null
}
```
- `netMode="OFFLINE"` (`[IMPLEMENTED v1.6]`): Direkt-Durchreichung an lokale Simulation (`0ms` Latenz, `0` Netzwerk-Code geladen).
- `netMode="HOST"` (`[DEFERRED P8]` Transport): Sammelt lokale + empfangene Client-`CommandFrame`s (`20–30 Hz`) für `slotId 0..5` -> autoritative Simulation.
- `netMode="CLIENT"` (`[DEFERRED P8]` Transport): Sendet nur eigenen `CommandFrame` (`slotId`) per WebRTC `DataChannel`; rendert interpolierte Welt-Deltas (`50ms` Puffer + lokale Tracer-Vorhersage + Client-Side Prediction mit sanfter Reconciliation ab **`>0.3m`** Abweichung, `Kritik #2`).
- `netMode="WEGO"` (`[DEFERRED P8]` Transport, Determinismus `[IMPLEMENTED v1.7-P1]`): Sperrt Echtzeit-Frames in `45s` Planungsphase; sammelt `tabOrder`-Batch -> seed-synchronisierte `30s` Ausführung.
- **`[DEFERRED P8]` WebRTC-Stern Guardrails (`Kritik #1, #2, #4`)**: Striktes Limit `1` Host + max `5` Clients (nur `WEGO` skaliert darüber hinaus); binäre Delta-Kompression (`ArrayBuffer`/`DataView`); `NET_CONFIG.iceServers` (STUN + optional TURN-Fallback); `mapRevision`-Event-Sync für zerstörbare Deckung/Boss-Phasen.

## 9. `keybindManager.js` (`[IMPLEMENTED v1.6]`)
- Lädt/speichert Belegungen in `userSettings.controls.keybinds` (und spiegelt `tw_v1_settings`).
- Kontext-Scopes: `GLOBAL` | `EGO` | `DRONE` | `TAB_VISOR` | `REBOOT` | `SPECTATOR` | `EDITOR`.
- Presets: `DEFAULT` (konfliktfrei v1.6, siehe `01C` §5: `POSSESSION_UPLINK=KeyJ`, `CMD_FLANK_*=KeyF+Digit1..4`, `WEAPON_WHEEL=KeyB`, `CMD_WAIT=KeyQ`; `[PLANNED P5b]`: `CMD_FORMATIONS=KeyH+Digit1..4`, `FREE_LOOK=AltLeft`, `MMB/KeyY kurz=Smart-Ping+Commander-Fokus`, `MMB/KeyY halten=Taktik-Kontext-Radial`) | `LEGACY_CMD` (`Q/E/R/F/G`-Kommandos aus Master §11).
- `touchpadMode=true`: Setzt `SMART_PING` primär auf `Y` statt Mittelklick.
- Konflikt-Checker beim Umbelegen innerhalb desselben Kontexts; `[AUF STANDARD ZURUECKSETZEN]`; `F1`-Live-Overlay liest aktive Bindings dynamisch aus `keybindManager.getLabel(actionId)`.

## 10. INDEXEDDB SCHEMA (`tactical_warfare_db_v1`, `schemaVersion: "1.4-final"`)
Object Stores: `profile` (singleton `main`), `replays` (Ringpuffer max. `10`), `battleLogs` (Ringpuffer max. `100`), `statsRuns` (letzte `100`/Bot-Instanz), `customMaps` (`.arena.json`/`.sector.json`/`.test.json`/`.campaign.json`).

**Vollständiger Root-Payload (31 Top-Level-Keys: `schemaVersion` + 30 Daten-Blöcke, Zero-Loss):**
```json
{
  "schemaVersion": "1.4-final",
  "commanderIdentity": { "callsign": "Commander", "friendTag": "#0000", "profileId": "uuid-v4", "createdAt": 0 },
  "commanderProfile": { "xp": 0, "rankId": 1, "totalMatches": 0, "totalWins": 0, "bestSurvivalWave": 0, "bestSurvivalWaveCoop": 0 },
  "userSettings": {
    "graphics": { "preset": "standard", "particleDensity": 1.0, "shadows": false, "bloom": false, "cullDist": 70, "fpsCounter": true, "colorblind": "STANDARD", "hudScale": 1.0, "screenShake": 1.0 },
    "audio": { "master": 0.8, "sfx": 0.85, "music": 0.6, "voiceSynth": 0.75, "adaptiveScore": true, "muted": false, "voiceMode": "TEXT_SCHNELLFUNK", "micDeviceId": "", "micGain": 1.0, "noiseSuppression": true },
    "controls": { "mouseSens": 1.0, "invertY": false, "droneScrollSpeed": 1.0, "touchpadMode": false, "keybindPreset": "DEFAULT", "keybinds": {} },
    "gameplay": { "defaultEnvReflex": "AUTO_TACTICAL", "emergencyEject": true, "killcamEnabled": true, "defaultVoicePack": "MILITAERISCH_KUEHL", "testerMode": false, "tooltipDelayMs": 300, "showProTips": true },
    "cloud": { "enabled": false, "endpointUrl": "", "lastSyncAt": 0 }
  },
  "possessionState": { "activeBotId": "", "uplinkTimer": 0, "rebootTimer": 0, "commandQueue": [] },
  "squadState": {
    "roster": [], "activeSquadIds": [], "repairBay": [], "scrap": 0, "arenaRating": 1000,
    "unlockedUnits": ["scout", "hunter", "aegis", "mule", "mortar"], "unlockedChips": [], "unlockedGadgets": [],
    "chassisSpecializations": {}, "juggernautUpgrades": { "armor": false, "overload": false },
    "commandUpgrades": { "relayArmor": false, "energyBuffer": false, "archiveSlots": 0 },
    "unlockedCosmetics": [], "unlockedSkins": [], "unlockedThemes": [],
    "overclockLicenses": [], "veteranRoster": [], "hallOfFame": [],
    "doctrineLoadouts": [{}, {}, {}], "squadEmblem": { "shapeId": 0, "iconId": 0, "primaryColor": "#2979FF", "accentColor": "#FFD600" },
    "supplyLoadouts": {}
  },
  "blackMarketStock": { "offers": [], "ownedMods": [], "refreshAfterMatch": false },
  "activeContracts": { "daily": [], "weekly": [], "lastDailyDate": "", "lastWeeklyDate": "", "lastRerollDate": "", "unlockedSkins": [] },
  "clusterState": { "activeClusterId": "", "clusters": [], "clusterLinks": [], "anchor": [0, 0], "rotation": 0, "battleplans": [] },
  "sectorState": { "unlockedSectorItems": ["LOW_WALL", "HIGH_WALL", "MINE_PROX"], "savedSectors": [] },
  "runState": { "mode": "solo_std", "arenaId": "semi_default", "seed": 0, "resupplyPoints": [], "weatherConfig": {} },
  "onboardingState": { "bootcampCompleted": [false,false,false,false,false,false,false,false,false,false], "bootcampSkipped": false, "lastTrainingFocus": "BALANCED_SKIRMISH", "trainingDailyBonusDate": "" },
  "missionState": { "completedMissions": {}, "missionRanks": {}, "capturedBlueprints": [], "hordeBestWave": 0, "hordeBestWaveCoop": 0 },
  "challengeProgress": {},
  "customArenas": [],
  "customCampaigns": [],
  "campaignProgress": {},
  "environmentPresets": [],
  "savedPrefabs": [],
  "savedReplays": [],
  "battleLogChronicle": [],
  "unitRosterStats": [],
  "unlockedTrophies": [],
  "leaderboards": { "arena": [], "duel1v1": [], "alliance2v2": [], "hex2v2v2": [], "survivalSolo": [], "survivalCoop": [], "missions": {} },
  "rivalsList": [],
  "seasonArchive": [],
  "onlineState": { "netMode": "OFFLINE", "lastRoomCode": "", "challengeInbox": [], "onlineElo": 1000 },
  "commsSettings": { "mode": "TEXT_SCHNELLFUNK", "isolation": "NUR_EIGENE_ALLIANZ", "mutedPeers": [] },
  "statsState": { "lastRuns": [], "perBotInstance": {}, "perBotType": {}, "telemetry": {} },
  "versionState": { "botVersions": {} },
  "devOverride": {}
}
```
*(Verifiziert: exakt `31` Top-Level-Keys = `schemaVersion` + `30` Daten-Blöcke, 1:1 aus Upload `00` §10 erhalten; `unlockedUnits` auf die 5 P1-Starter inkl. `mortar` aktualisiert.)*
- **Migration Chain**: `migrateSave(data)` erkennt `1.4` -> `1.4-addon1..15` -> `1.4-final` (fehlende Felder mit Defaults füllen; Alt-Saves mit `arenaRating>1000` oder `scrap>0` setzen `bootcampSkipped=true`; 6-Stufen-`bootcampCompleted` auf 10-Stufen erweitern; Alt-DB-Namen beim Import akzeptieren).
- **Additive geplante Erweiterungen (`R14`)**:
  - `[PLANNED P5c]`: `squadState.roster[].battleScars` (max `3` Scars/Bot bei `dmg >= 20`).
  - `[PLANNED P7]`: `squadState.botUpgrades` (`{ [botId]: { hp, speed, armor, precision, critDmg, reload, sight, radio, chipSlots, uplink } }`, Boss ausgeschlossen).
  - `[DEFERRED P6]`: `runState.actProgress` (Akt 1→2 Übergang `H4`).

## 11. 1-CLICK FULL BACKUP VAULT (`backupVault.js`, `[IMPLEMENTED v1.6]`)
- Exportiert alle `IndexedDB`-Stores (Profil, Rang, XP, Scrap, Roster, Squads, Chip-Builds, Veteranen, Hall of Fame, Trophäen, Gefechtsprotokoll, Leistungsregister, Custom `.arena.json`/`.sector.json`/`.campaign.json`/`.test.json`, Replays, Einstellungen, Keybinds) + `schemaVersion: "1.4-final"` + SHA-256/FNV1a-Integritäts-Prüfsumme.
- Format: komprimiertes JSON (`CompressionStream('gzip')` / Fallback plain JSON) als `TACTICAL_WARFARE_BACKUP_YYYY-MM-DD.twarfare.bak` -> triggert `backup_complete_chime`.
- Restore: prüft Dateiendung (`.twarfare.bak`, `.warfare.bak`, `.json`), `schemaVersion` & Prüfsumme -> migriert bei Bedarf -> atomares `IDBTransaction`-Overwrite.
- Profil-Reset in Einstellungen Tab 5 erfordert doppelte Sicherheitsabfrage.

## 12. AUDIO ENGINE (`audioEngine.js` & `adaptiveSynthScore.js`)
- **Total Keys**: **`129` eindeutige offizielle `AUDIO_REGISTRY`-Keys** (`src/config/uiAudioConfig.js`, re-exportiert über `balanceConfig.js`):
  - `114` Kern-Keys (Master A.5 `54` + Add-on 2 `1` [`overload_alarm`] + Add-ons 3v2–17 `59`; frühere Zählungen `107`/`108` enthielten 6 nicht mitgezählte Bestands-/Add-on-Keys).
  - `+ 6` v1.5 Keys (`[IMPLEMENTED v1.7-P1]`): `bot_explode`, `cmd_wait`, `cmd_follow`, `cmd_guard`, `cmd_flank`, `cmd_retreat` (`PAKET_B_AUDIO_ENTRIES` & `LOCAL_AUDIO_*` aus `audioEngine.js` entfernt).
  - `+ 9` Phase-4 Keys (`[IMPLEMENTED v1.7-P4]`): `menu_main`, `menu_workshop`, `menu_chip_editor`, `menu_gallery`, `menu_codex`, `menu_settings`, `weapon_reload_start`, `weapon_reload_done`, `weapon_ready`.
  - Vollständige Master-Tabelle -> `01C_SPEC_WORLD_META_UI_AUDIO.md` §6.
- **Drop-In-System (`public/sounds/`)**: Formate `MP3/OGG/WAV`; Dateiname = Key (z. B. `combat_music.mp3`, `possession_uplink.wav`); Dev-Server Auto-Scan via `vite.config.js`; Produktions-Build via `public/sounds/manifest.json` (`{key: {file, start, duration, volume, loop}}`).
- **Fallback-Kette**: `specific file -> generic category file -> procedural Web Audio synth` (Spiel startet IMMER ohne Fehler).
- **Preload & Reload**: Preload aller `public/sounds/`-Dateien mit Loading-Bar vor Spielstart; Button `Reload sounds` im Startmenü & `F2` DevMode.
- **Audio v2.1 Regeln**: Auto-Trim Leading Silence (`abs > 0.02`); `mg`-Voice-Cap `max=4` (fade oldest); Bunker-Reverb-Bus; Threat-Level-Crossfade (`0.0..1.0`, `3.0s` smooth decay, `ambient_music` <-> `combat_music`); `4` Volume-Slider (`master`, `sfx`, `music`, `voiceSynth`) + `N` = Mute.
- **Einzelmelodie & F11-Recovery (`[IMPLEMENTED v1.7-P2]`)**: `stopFlowMusicVoices()` beendet `victory`/`defeat_death`/`level_start` beim Musik-Kontextwechsel; `resize`/`fullscreenchange`/`visibilitychange` setzen `AudioContext` fort & synchronisieren `syncMusicLayers()`.
- **`ADAPTIVE_SYNTH_SCORE` (0 KB, separat schaltbar)**: 3 prozedurale Stufen:
  - `STAGE_1_RECON`: Ruhiger Bass-Drone (Aufklärung / kein Kontakt).
  - `STAGE_2_CONTACT`: Treibende Percussion + Puls (Feindkontakt / Alarm).
  - `STAGE_3_OVERDRIVE`: Dramatische Synth-Akkorde (`FINAL_PUSH_OVERDRIVE`, Boss-/Wellen-Finale).

## 13. ASSET DROP-IN LOADER (`assetLoader.js`, `[IMPLEMENTED v1.6]`)
- **Icons (`public/icons/`)**: Standard = `chips-sprite.svg` (`fill="currentColor"`, eingefärbt nach Farbfamilie). Einzelne `public/icons/<id>.svg` überschreiben automatisch das Sprite-Symbol.
- **3D-Modelle (`public/models/`)**: Standard = modulare Low-Poly-Geometrien aus `worldRenderer.js` / `unitBuilders.js`. Optionale `<chassisId>.glb` überschreiben beim Laden nahtlos das prozedurale Mesh (mit Team-Emissive-Tint & Skalierungs-Normalisierung).
- **Sounds (`public/sounds/`)**: siehe §12.

## 14. BUILD PHASES (`P0`–`P8`) & HISTORISCHES P0-ERFOLGSKRITERIUM
*Verbindlicher Live-Tracker, Commit-Hashes, Gemini-Modus & Startprompt -> **`docs/ROADMAP_PROGRESS.md`** (Archiv -> **`docs/ROADMAP_ARCHIVE.md`**).*
- **Aktive Phasen-Linie (`v1.9-plan3`):** `P0–P4` + `v1.8` + `Stufe 3` + `v1.9-p1/p1b/p1c/p2a/p2b` (`5350570`, `DONE`) -> **`P5a` (`NEXT`, vorgezogen!)** (TTK, Uplink-CD, `TAB 0.20x`, Chip-Executoren in `botChipExecutors.js`, `DOME_SHIELD`, `RANGE_KEEPING_BASE`-Rest/`K4`/`G9`, `UI_DIRTY_FLAG_THROTTLE`) -> `v1.9-ui` -> `v1.9-audio` -> `v1.9-gfx1` (`weatherParticles.js`) -> `v1.9-feel1` (zentrale `CHASSIS_STATS`-Flags, Viewmodels, Panzer-Steuerung) -> `v1.9-feel2` (Ego-Tod-Hex-Iris, 18-Bot-Schuss-Dynamik in `unitAnimations.js`, 3D-Projektil/Laser, Geschoss-Cam) -> `v1.9-p3` -> **`P5b`** (Kontext-Radial `tacticalRadial.js`, `MMB`/`Y`/`Q`/`B`, `G4–G8`, `K8`) -> **`P5c`** (Hitzonen ohne `arms` + `hitHeight` + Sniper-Headshot-KI, `battleScars`, `HIT_IMPACT_CONFIG`, Headshot-Kopf-Pop, Overkill-Zerfall, 18-Bot-Todesanim/2-Stufen-Panzertod, Comic-Explosionen/Rauchpilz in `explosionEffects.js`, `A5`/`A8`/`C1`/`C5`, Ego-Glitch) -> `v1.9-gfx2` (`HIGH`/`ULTRA`) -> `P7` (Bot-Upgrades `J1/J3–J8`, 3-Säulen-Fokus, `H1/H3/H5`) -> `[DEFERRED P6]` (`F1–F7`, XXL-Scaling) -> `[DEFERRED P8]` (WebRTC-Stern `1+5`, `I1–I5`, `K2/K3/K5/K6/K7/K8`, `H2/H4/H6`).
- **Historische `v1.4` Meilenstein-Referenz (bewahrt für Vollständigkeit):**
| Urspr. Phase | Fokus | Urspr. Kerninhalte |
|---|---|---|
| **P0** | Fundament & Daten | Vite+ES Modules, `balanceConfig.js`+`weaponsRegistry.js`, `state.js`, `eventBus.js`, `inputRouter.js`, `keybindManager.js`, `saveManager.js`, `audioEngine.js`, `backupVault.js`, `devMode.js` |
| **P1** | 3D-Welt & Einzelkampf-Kern | Three.js, `textureAtlas.js`, `arenaRegistry.js`, `mazeGenerator.js`, Start-Bots, `Voxel-DDA`+Ricochet+Shatter, `playerController.js`, `PossessionController`, 5 Direktbefehle, 7 Basis-Waffen, 5 Basis-Items, HUD+Stats |
| **P2** | Chip-KI, Worker & Umwelt | Chip-Evaluator (`14 -> 62`), `aiWorker.js` (`>=30`), hierarch. `2D-BFS`, `TAB`-Visier, Multi-Cluster, 24h-Clock, 4 Seasons, Extremwetter, `windVec`, 5 Air-/4 Ground-Events, 17 Units inkl. `MOLE_SAPPER`, `CARGO_DRONE`, 3-Phasen-Wracks |
| **P3** | UI-Zentrale & Editoren | 3-Ebenen-Menüs, 5-Tab-Settings, Tooltips, Codex, Chip-Editor, Werkstatt, Emblem-Builder, `30x30` Schießstand, Test-/Sektor-/Voll-Arena-Editor (`<=200x200`), Campaign-Pack-Builder |
| **P4** | Modi, Karriere & Replay | `BOOTCAMP_CAMPAIGN_10`, Trainings-Generator, 7 Missionen, `HORDE_BASTION`, `ENDLESS_SURVIVAL`, `50v50`, Liga, Challenges, Contracts, Schwarzmarkt, 10 Ränge, Veteranen, `HALL_OF_FAME`, Chronicle (`100`), Leistungsregister, 12 Trophäen, Hangar-Foto, Replay+X-Ray, A/B, 4-Achsen-Radar |
| **P5** | WebRTC & Turnier `[DEFERRED P8]` | `CHALLENGE_LINK`, `ASYNC_RAID_LIGA`, `webrtcDuel.js`, `WEGO_WARFARE`, `SPECTATOR_DIRECTOR`, Allianz-Funk, `TACTICAL_CEASEFIRE`, `AI_TAKEOVER_FALLBACK`, `COOP_REPLAY_REVIEW`, `POST_MATCH_ALL_CHAT`, MVP+Coach, Dispatch-Card, 6 Ranglisten + 3-Stufen-Sync, Rivalen, Saisons |
- **P0-Erfolgskriterium (Master §36)**: 3x freiwillig spielen + min. 2/3 positiv: (1) Fühlt sich Wechsel Scout/Hunter/Aegis wie Entscheidung an? (2) Ist Uplink (`1.5s`, Abbruch bei Treffer) fair & spannend? (3) Machen Kommandos Spaß?

## 15. `ZERO_LOSS_SPEC_GOVERNANCE`
*Vollständige Regeln -> `docs/specs/SPEC_INDEX.md` §2.1.* Jede zukünftige Spec-Änderung unterliegt dem **Zero-Semantic-Deletion-Vertrag**: keine stille Kürzung von IDs/Formeln/JSON/Semantik/Tabellen; bei Überlänge splitten (`01A/B/C`, `05A/B`); gestrichene/ersetzte Punkte explizit mit `[NON-GOAL]`/`[SUPERSEDED]` in `BACKLOG_TRACEABILITY.md` führen; Code-IST ehrlich taggen (`[OPEN DEBT]`).
