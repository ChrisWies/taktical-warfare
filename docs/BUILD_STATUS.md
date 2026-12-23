# BUILD_STATUS.md — TACTICAL WARFARE (v1.4-final)

- **Stand**: Phase **P1 (3D-Welt, Grafik & Einzelkampf-Kern)** abgeschlossen (Preset `standard`: `MeshLambertMaterial`, `128px`, `shadows=false`, `cullDist=70m`).
- **Build & Tests**: `vite build` (v6.4.6) **PASS** (`4.30s`, `dist/index.html` 14.71 kB, `dist/assets/index-rge96ZFa.js` 753.97 kB / 208.32 kB gzip); `node --test` **32/32 PASS** (`437ms`).
- **Browser-Smoke**: **0 Console Errors / 0 Page Errors**, WebGL2 `AKTIV`, `Bunker-Hof` (`8/9` Chunks, `59` Calls / `8432` Tris), `Semi-Generator` (`12/16` Chunks, `60` Calls / `9348` Tris), `LASER`, `F3 Stats`, `F2 DevMode` OK.
- **Contract**: Alle **19** Laufzeitmodule (10 P0 + 9 P1) exportieren `init(ctx?)`, `update(dt, ctx?)`, `exportState()`, `importState(s)`, `dispose()`.

| Bereich | Datei(en) | Inhalt / Exportierte APIs |
|---|---|---|
| P0 Gerüst | `package.json`, `vite.config.js`, `Install.bat`, `start.bat`, `public/{sounds,icons,models}/` | Vite + ES Modules + Three.js (`^0.188.0`), Drop-In Manifest, portables Node LTS |
| P0 SOT | `src/config/{weaponsRegistry.js,balanceConfig.js}` | **17** Units, **20** Waffen, **62** Chips, **6** Mods, **10** Ränge, **12** Trophäen, **4** Colorblind-Paletten, **114** Audio-Keys (unverändert) |
| P0 Core/Input | `src/core/{eventBus,state,keybindManager,assetLoader}.js`, `src/gameplay/inputRouter.js` | Pub/Sub Bus, 6-Slice Store, Keybind-Presets, Drop-In Loader, 18-Feld-`CommandFrame` (`OFFLINE`/`HOST`/`CLIENT`/`WEGO`) |
| P0 Save/Audio | `src/storage/{saveManager,backupVault}.js`, `src/audio/{adaptiveSynthScore,audioEngine}.js`, `src/tools/devMode.js` | IndexedDB `1.4-final`, `.twarfare.bak`, 114 Synth-Fallbacks + 3-Stufen-Score, `F2`-DevMode (`4 Hz`) |
| P1 Welt | `src/world/{textureAtlas,arenaRegistry,mazeGenerator,worldRenderer}.js` | `4x4` Atlas (`128–512px`, Saison/Camo/Emblem/Scorch/Colorblind), `11` Basis-Tiles, `Bunker-Hof 40x40`, `FIRING_RANGE 30x30`, `semi`-Generator (BFS), `16x16` Chunk-`InstancedMesh`, `entitySolidPool`/`entityGlowPool`, `1-Draw-Call`-Decal/Debris-Pools, Start-Chassis (`scout`/`hunter`/`aegis`/`mule`) |
| P1 Waffen/Items | `src/gameplay/{weapons,items}.js` | `Voxel-DDA` + Distanz/Kegel-Prefilter, `3x Ricochet` (+ Preview + Self-Hit), `DOME_SHIELD`-Kugelschnitt, `Aegis`-`110°`-Kegel, `WINDOW->SILL` (`18–26` Shards), `CRATE` (`CLUB`+Loot), `COLUMN_SPAWN->RESUPPLY`, 7 Basis-Waffen (`CLUB`..`RAILGUN`) + `SHOTGUN` + `EMERGENCY_PISTOL`, 5 Basis-Items |
| P1 Kampf/HUD | `src/gameplay/{possession,playerController}.js`, `src/ui/combatHud.js`, `index.html`, `src/main.js` | 6-Slot-`PossessionController` (`1.5s/2.5s/1.0s/0.5s`, Hit-Cancel, Last-Stand `12m`, Killcam `2.5s`, `0.8s` Eject / `1.0s` Re-Boot, Alarm-Jump), 5 Direktbefehle + Prio-5-Verweigerung, PointerLock-Ego + Top-Down (`T`), Cheats (`Ctrl+Alt+C/X`), HUD + `F3` Stats-Console |

## Test-Suiten (`tests/` — 32 PASS)
- **P0 (20 PASS)**: `configIntegrity.test.js` (6), `inputRouter.test.js` (5), `keybinds.test.js` (4), `saveMigration.test.js` (5).
- **P1 (12 PASS)**: `voxelDdaWeapons.test.js` (5 — Prefilter `>85%`, Voxel-DDA/Tile-Destruktion, 3x Ricochet/Self-Hit, Railgun/Dome/Aegis, Fallback & 5 Items), `arenaGenerator.test.js` (3 — `semi`/BFS, `Bunker-Hof` 11 Tiles, Atlas/Chunks/Dispose), `possessionController.test.js` (4 — 6-Slot/Timing/Hit-Cancel, Death/Eject/Re-Boot, 5 Befehle + Prio-5, 9-Modul-Contract).

## Artefakt & Nächste Phase
- **ZIP**: `TACTICAL_WARFARE_v1.4-p1.zip` (Repo-Root + GitHub Release `v1.4.0-p1`, alle Quellen & Startdateien).
- **P2**: Zerstörbare `BREACH_WALL`, `JAMMER`, `MUD`/`ICE`, KI-Chip-Laufzeit + Web-Worker (`04_SPEC`), weitere Chassis & Gadgets (`DOME_SHIELD`-Deploy, `MINE_*`).
