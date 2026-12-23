# BUILD_STATUS.md — TACTICAL WARFARE (v1.4-final)

- **Stand**: Phase **P2 (Chip-KI, Web Worker & Wetter/Umwelt)** abgeschlossen (aufbauend auf P0 + P1).
- **Build & Tests**: `vite build` (v6.4.6) **PASS**; `node --test` **42/42 PASS** (`648ms`).
- **Browser-Smoke**: **0 Console Errors / 0 Page Errors**, WebGL2 `AKTIV`, `Bunker-Hof` (`8/9` Chunks, `59` Calls / `8432` Tris), `Semi-Generator` (`12/16` Chunks, `60` Calls / `9348` Tris), `LASER`, `F3 Stats`, `F2 DevMode` OK.
- **Contract**: Alle **24** Laufzeitmodule (10 P0 + 9 P1 + 5 P2) exportieren `init(ctx?)`, `update(dt, ctx?)`, `exportState()`, `importState(s)`, `dispose()`.

| Bereich | Datei(en) | Inhalt / Exportierte APIs |
|---|---|---|
| P0 Gerüst | `package.json`, `vite.config.js`, `Install.bat`, `start.bat`, `public/{sounds,icons,models}/` | Vite + ES Modules + Three.js (`^0.188.0`), Drop-In Manifest, portables Node LTS |
| P0 SOT | `src/config/{weaponsRegistry.js,balanceConfig.js}` | **17** Units, **20** Waffen, **62** Chips, **6** Mods, **10** Ränge, **12** Trophäen, **4** Colorblind-Paletten, **114** Audio-Keys (unverändert) |
| P0 Core/Input | `src/core/{eventBus,state,keybindManager,assetLoader}.js`, `src/gameplay/inputRouter.js` | Pub/Sub Bus, 6-Slice Store, Keybind-Presets, Drop-In Loader, 18-Feld-`CommandFrame` (`OFFLINE`/`HOST`/`CLIENT`/`WEGO`) |
| P0 Save/Audio | `src/storage/{saveManager,backupVault}.js`, `src/audio/{adaptiveSynthScore,audioEngine}.js`, `src/tools/devMode.js` | IndexedDB `1.4-final`, `.twarfare.bak`, 114 Synth-Fallbacks + 3-Stufen-Score, `F2`-DevMode (`4 Hz`) |
| P1 Welt | `src/world/{textureAtlas,arenaRegistry,mazeGenerator,worldRenderer}.js` | `4x4` Atlas (`128–512px`, Saison/Camo/Emblem/Scorch/Colorblind), `11` Basis-Tiles + P2 (`BREACH_WALL`, `JAMMER`, `MUD`, `ICE`), `Bunker-Hof 40x40`, `FIRING_RANGE 30x30`, `semi`/Hex-Generator |
| P1 Waffen/Items | `src/gameplay/{weapons,items}.js` | `Voxel-DDA` + Prefilter, `3x Ricochet`, `DOME_SHIELD`-Deploy & Kugelschnitt, `CARGO_DRONE`, `RECON_SWEEP`, `MINES`, `BREACH_WALL`/`JAMMER`-Destruktion, 20 Waffen-Definitionen |
| P1 Kampf/HUD | `src/gameplay/{possession,playerController}.js`, `src/ui/combatHud.js`, `index.html`, `src/main.js` | 6-Slot-`PossessionController`, 5 Direktbefehle + Prio-5-Verweigerung, Ego + Top-Down (`T`), HUD + `F3` Stats-Console |
| P2 Chip-KI & Worker | `src/gameplay/{botManager,aiWorker}.js` | 62-Chip-Evaluator (`Prio 5->1`, `Prio 4.5` Override, `0.6s` Hysterese, Overclock, `[ACE-RESERVE-SLOT]`, `0-Punkte-Umwelt-Reflex`), Web Worker ab `30` Einheiten + Sync-Fallback, hierarchische `2D-BFS` (`16x16`-Sektoren bis `200x200` + Hex), Multi-Cluster (`TETHER`/`TRIGGER`/`FALLBACK`, Go-Codes), `AI_DOCTRINES` & `NEUTRAL_HOSTILE` |
| P2 Sapper & Wracks | `src/gameplay/{sapperSystem,wreckSystem}.js` | `MOLE_SAPPER` (`A_BURROW`, `A_PLANT_C4`, `MAG_PULSE_SHIELD`, 4 seismische Konter), 3-Phasen-Wracks (`COOK_OFF`/`BURNING`/`SUNK`), `BOOBY_TRAP_WRECK`, Bulldozer (`WRECK_CLEAR`), 3-Wege-`CORE_RECOVERY` & `TOW_CABLE` |
| P2 Umwelt & Visier | `src/world/environmentSystem.js`, `src/gameplay/commandPost.js` | 24h-Clock + Time-Lapse, 4 Jahreszeiten, Extremwetter (`DENSE_FOG`/`SANDSTORM`/`BLIZZARD`/`ION_STORM`), `windVec`, 5 Air- & 4 Ground-Events, Brandkrater, `TAB`-Taktik-Visier, `commandEnergy`, Relais, `SMART_PING`, `TACTICAL_SKETCH_PEN`, `TACTICAL_CEASEFIRE` |

## Test-Suiten (`tests/` — 42 PASS)
- **P0 (20 PASS)**: `configIntegrity.test.js` (6), `inputRouter.test.js` (5), `keybinds.test.js` (4), `saveMigration.test.js` (5).
- **P1 (12 PASS)**: `voxelDdaWeapons.test.js` (5), `arenaGenerator.test.js` (3), `possessionController.test.js` (4).
- **P2 (10 PASS)**: `chipsAiWorker.test.js` (3 — 62-Chip-Evaluator, 200x200+Hex 2D-BFS, Staggered/Cluster/Doktrinen), `sapperWreckGadgets.test.js` (3 — Sapper/4 Konter, 3-Phasen-Wracks/Tow, Breach/Jammer/Dome/Cargo/Recon), `environmentSystem.test.js` (2 — Clock/Saisons/Wetter/windVec, 5 Air/4 Ground Events), `commandPost.test.js` (2 — TAB-Visier/Ceasefire/Relais, 5-Modul-Contract).

## Artefakt & Nächste Phase
- **ZIP**: `TACTICAL_WARFARE_v1.4-p2.zip` (Repo-Root auf `main`, alle Quellen & Startdateien).
- **P3**: Kampagne, Trainingsarena-Synthese, Black-Market-Ökonomie, Veteranen-System & UI-Editoren (`05_SPEC`).
