# BUILD_STATUS.md — TACTICAL WARFARE (v1.4-final)

- **Stand**: Phase **P4 + Grafik/Drohnen/Testmodus-Update** abgeschlossen (aufbauend auf P0–P4).
- **Build & Tests**: `vite build` (v6.4.6) **PASS**; `node --test` **87/87 PASS** (`~2.3s`).
- **Browser-Smoke**: **0 Console Errors / 0 Page Errors** (Headless Chrome + WebGL2/SwiftShader), Ebene 1 (`5` Haupt-Buttons + Testmodus + scrollbare `TACTICAL_CONTRACTS`), Ebene 2 (`10` Modus-Kacheln + 3-Spalten-Pre-Battle-Prep + Drohnen-Startoption), Werkstatt + 3-Spalten-Chip-Editor (`62` Chips), 5-Tab-Settings (`5` Tabs), 6-Tab-Codex (`6` Tabs), 4 Editoren (`Test`/`Sektor`/`Arena`/`Campaign`), Ebene 3 Combat HUD + Leitstand/Drohne (`C` / `Space` Freeze) + `[T]` Top-Down + `TAB`-Visier + `[Strg+E]` Test-Panel OK.
- **Contract**: Alle Laufzeitmodule exportieren `init(ctx?)`, `update(dt, ctx?)`, `exportState()`, `importState(s)`, `dispose()`.

| Bereich | Datei(en) | Inhalt / Exportierte APIs |
|---|---|---|
| P0 Gerüst | `package.json`, `vite.config.js`, `Install.bat`, `start.bat`, `public/{sounds,icons,models}/` | Vite + ES Modules + Three.js (`^0.188.0`), Drop-In Manifest, portables Node LTS |
| P0 SOT | `src/config/{weaponsRegistry.js,balanceConfig.js}` | **17** Units, **20** Waffen, **62** Chips, **6** Mods, **10** Ränge, **12** Trophäen, **4** Colorblind-Paletten, **114** Audio-Keys |
| P0 Core/Input | `src/core/{eventBus,state,keybindManager,assetLoader}.js`, `src/gameplay/inputRouter.js` | Pub/Sub Bus, 6-Slice Store, Keybind-Presets, Drop-In Loader, 18-Feld-`CommandFrame` (`OFFLINE`/`HOST`/`CLIENT`/`WEGO`) |
| P0 Save/Audio | `src/storage/{saveManager,backupVault}.js`, `src/audio/{adaptiveSynthScore,audioEngine}.js`, `src/tools/devMode.js` | IndexedDB `1.4-final`, `.twarfare.bak`, 114 Synth-Fallbacks + 3-Stufen-Score, `F2`-DevMode (`4 Hz`) |
| P1 Welt | `src/world/{textureAtlas,arenaRegistry,mazeGenerator,worldRenderer}.js`, `src/world/models/unitBuilders.js` | `4x4` Atlas, neutrale Armor-Textur + prozedurale Einschusslöcher, Dunkelblau (`TEAM_BLUE`) vs. Stahlblau + rote Weste (`TEAM_RED`), `Bunker-Hof 40x40` (4-Tile-Türen), `semi`/Hex-Generator (`<=400x400`, Sackgassen-frei) |
| P1 Waffen/Items | `src/gameplay/{weapons,items}.js` | `Voxel-DDA` + Prefilter, `3x Ricochet`, `DOME_SHIELD`-Deploy & Kugelschnitt, `CARGO_DRONE`, `RECON_SWEEP`, `MINES`, `BREACH_WALL`/`JAMMER`-Destruktion |
| P1 Kampf/HUD | `src/gameplay/{possession,playerController,spawnUtils}.js`, `src/ui/combatHud.js`, `index.html`, `src/main.js` | 6-Slot-`PossessionController` (`resetSlots`, `setSpectatorMode`), FPS + Commander-Drohne (`C`, LMB-Flug, max `10m`, `Space` Freeze) + `[T]` Top-Down, BFS/Radius-Spawning (`spawnUtils`) |
| P2 Chip-KI & Worker | `src/gameplay/{botManager,aiWorker}.js` | 62-Chip-Evaluator (`Prio 5->1`, `Prio 4.5` Override, `0.6s` Hysterese), Web Worker ab `30` Einheiten + Sync-Fallback, hierarchische `2D-BFS` |
| P2 Sapper & Wracks | `src/gameplay/{sapperSystem,wreckSystem}.js` | `MOLE_SAPPER`, 3-Phasen-Wracks, `CORE_RECOVERY` & `TOW_CABLE` |
| P2 Umwelt & Visier | `src/world/environmentSystem.js`, `src/gameplay/commandPost.js` | 24h-Clock, 4 Jahreszeiten, Extremwetter, `TAB`-Taktik-Visier, `SMART_PING`, `TACTICAL_CEASEFIRE` |
| P3/P4 UI & Tools | `src/ui/{theme.css,ui.js,minimap.js,chipEditor.js,workshopView.js,settingsModal.js,fieldManualModal.js}`, `src/tools/{editor,arenaTestPanel}.js` | Dark-Slate-UI, scrollbare Quests (eingelöste ausgeblendet), universeller Modal-PointerUnlock + `Escape`-Kette, `[Strg+E]` Arena-Test-Panel inkl. Massenschlacht (`5v5`–`100v100`) |

## Test-Suiten (`tests/` — 87 PASS)
- **P0–P4 & Grafik/Fixes:** `configIntegrity` (6), `inputRouter` (5), `keybinds` (4), `saveMigration` (5), `voxelDdaWeapons` (5), `arenaGenerator` (3), `possessionController` (4), `chipsAiWorker` (3), `sapperWreckGadgets` (3), `environmentSystem` (2), `commandPost` (2), `uiEditors` (4), `unitBuilders` (5), `propBuilders` (4), `chipEditorBattleplan` (4), `prompt6And7` (4), `p4ModesCareer` (6), `arenaFramingAndBotAi` (4), `visualRadarAudioFixes` (4), `testModeAndArenaPanel` (3), `tacticalBatchFixes` (8).

## Fehler- & Regressions-Log (Guardrails für künftige Änderungen)
- **Fehlende Imports in `main.js`:** Nach größeren Edits immer Node-Import-Smoke (`await import('./src/main.js')`) + `vite build` ausführen (`b081585`).
- **`DEFEATED`-Lockout nach Match-Ende:** `loadArenaById` muss `possessionController.resetSlots()` aufrufen; Test-Respawn von `TEAM_BLUE` muss `clearDefeated(0)` rufen.
- **Spawns in/hinter Wänden oder Hex-Void:** Niemals rohe Grid-Koordinaten spawnen — immer `spawnUtils` (`computeReachableMask` + `isSpawnSpotClear` mit `CHASSIS_STATS[id].radius`) verwenden.
- **Schwarze Block-Decals:** `solidPool.decals` braucht `bulletHoleTexture` (`alphaTest > 0`) und `#ffffff` Instanzfarbe (nicht `#1a1a1a`).
- **Hit-Flash-Farbrückfall:** `updateUnitAnimation` muss `mats.vestHex` / `mats.highlightHex` / `mats.visorHex` wiederherstellen, nie hardcoded `ARMOR_HIGHLIGHT_HEX`.
- **PointerLock-Pause-Fehltrigger:** Programmatisches Schließen des PointerLocks (Modals, TAB, Test-Panel, Reboot, Victory/Defeat) muss zwingend über `playerController.releasePointerLockProgrammatically()` laufen, damit Option 5.B (`onUserPointerUnlock`) nicht fälschlich feuert.
- **50x50-Generator-Bounds:** `arenaGenerator.test.js` prüft für `size=50` exakt `3..5` Blöcke und `10..15` `LOW_WALL`; Groß-Arenen-Skalierung erst ab `width >= 90`.

## Artefakt
- **Spiel-ZIP (ohne `docs/`):** `TACTICAL_WARFARE_v1.4-final.zip` (Repo-Root auf `main`, alle Laufzeit-Quellen, Tests & Startdateien).
- **Specs:** `docs/specs/` auf GitHub (inkl. `DIFF_SPEC_TEAMFARBEN_DROHNE_MASSENSCHLACHT_FIXES.md`).

