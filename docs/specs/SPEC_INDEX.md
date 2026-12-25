# SPEC_INDEX.md — MASTER-ROUTING & ARCHITEKTUR-KOMPASS (TACTICAL WARFARE v1.6 IST / v1.7 PLAN)
# Status: AUTORITATIV | Code IST: v1.7-phase1 (7e17dc4) | Save Schema: 1.4-final
# Zweck: Minimaler Einstiegspunkt für jeden neuen Chat — lade pro Aufgabe NUR die hier genannten 1–2 Modul-Specs!

## 1. SCHNELLSTART FÜR NEUE CHATS
1. Lies zuerst **`docs/ROADMAP_PROGRESS.md`** (aktuelle `NEXT`-Phase + offene Punkte).
2. Schlage in der **Routing-Tabelle (§3)** die 1–2 relevanten Specs + Code-/Test-Dateien nach.
3. Nach Abschluss jeder Phase: **Pflicht-Update** (`SPEC`-Tags `[PLANNED]` -> `[IMPLEMENTED]`, `ROADMAP_PROGRESS.md`, `CHANGELOG.md`, `BUILD_STATUS.md`, `npm test && npm run build`).

## 2. GLOBALE INVARIANTEN (HART — NICHT BRECHEN)
- `FLOORS=1`: Keine 2-Ebenen-/Etagen-Umbauten (`K1`/`F8` = `[NON-GOAL]`). Ausnahmen nur Drohnen (`y=3.0..50.0m` Player / `4.0m` AI, `CARGO_DRONE=6.0m/2.5m`) & `mole_sapper` (`A_BURROW y=-1.2m`).
- `SINGLE_SOURCE_OF_TRUTH`: Keine Magic Numbers außerhalb `src/config/*.js` (`[IMPLEMENTED v1.7-P1]` 5er-Split: `unitsConfig.js`, `chipsConfig.js`, `worldEnvConfig.js`, `metaProgressionConfig.js`, `uiAudioConfig.js` + `weaponsRegistry.js` mit unverändertem Barrel `balanceConfig.js`).
- `60_FPS_iGPU`: Preset `standard` = `MeshLambertMaterial`, `128px` Atlas, `shadows=false`, `bloom=false`, `16x16` Chunked `InstancedMesh`, 1-Draw-Call-Pools (Decals, Debris, Smoke, Tracers, Muzzle, Explosion, Blob-Shadows).
- `CATALOG_COUNTS`: `17` Chassis (`+CARGO_DRONE` = `18` 3D-Modelle) | `20` Waffen (`14` Kern + `5` Chassis + `1` Fallback) | `62` Chips (`15S/26A/15C/6F`) | `6` Black-Market-Mods | `10` Ränge | `12` Trophäen | `4` Colorblind-Paletten | `120` offizielle `AUDIO_REGISTRY` Keys (`[IMPLEMENTED v1.7-P1]`).
- `EPILEPSY_SAFETY` (`[PLANNED P4]`): Optische Blitze strikt `<= 0.10s`; Flackern/Pulsieren `<= 1 Hz`; Bloom nur `ultra` (opt. `high`).
- `WALL_DECAL_VS_RICOCHET` (`[PLANNED P2]` #15): Normale/Außenwände (`TILE.WALL`, `LOW_WALL`, `HIGH_WALL`, `CRATE`, Boden, Decke) = **Einschussloch, kein Standard-Abpraller** (`LASER` behält 3x Ricochet); **nur** `TILE.CORE_WALL` / `reflectsBallistic:true` = 1x ballistischer Abpraller (`skipDecal:true`).
- `LEG_DESIGN` (#5): Beinanzahl aller Chassis bleibt unverändert (`mortar` bleibt 2-beinig!); `[PLANNED P4]` verbessert Gelenk-IK an bestehenden Spinnen-/Walker-Einheiten (`heavy_mortar_walker`, `leech`).
- `KEYBINDS` (v1.6 fix): `POSSESSION_UPLINK=KeyJ` | `CMD_FLANK_*=KeyF+Digit1..4` | `INTERACT=KeyE` | `RELOAD=KeyR` | `[PLANNED P5] FREE_LOOK=AltLeft`.
- `TAB_VISOR_SOLO`: IST = `0.0x` Hard-Freeze | `[PLANNED P5]` = **`0.20x` Zeitlupe**.
- `REJECTED_NON_GOALS`: `E4` (Blutung/Schock), `F8` (Decken-HP/Löcher), `K1` (2-Ebenen), `J2` (12 neue Bot-Attribute).

## 3. TASK-TO-SPEC ROUTING-MATRIX (MAX. 1–2 SPECS PRO AUFGABE LADEN)
| Aufgabentyp | Pflicht-Spec(s) | Primäre `src/` Dateien | Relevante `tests/` |
|---|---|---|---|
| **Balance, Chassis, Waffen, Items, Upgrades (`J1–J8`)** | `01A_SPEC_UNITS_WEAPONS_COMBAT.md` | `src/config/balanceConfig.js`, `src/config/weaponsRegistry.js` | `configIntegrity.test.js` |
| **Waffen-Logik, Ballistik, Mörser, Hit-Zonen, Decals/Ricochet** | `01A` + `03_SPEC_GAMEPLAY_POSSESSION.md` | `src/gameplay/weapons.js`, `src/gameplay/items.js` | `voxelDdaWeapons.test.js`, `muzzleOrigins.test.js` |
| **Chips (62), `DEFAULT_CHIP_CONFIGS`, KI-Worker, Pathfinding** | `01B_SPEC_CHIPS_AI_DATA.md` + `04_SPEC_CHIPS_AI_WORKER.md` | `src/gameplay/botManager.js`, `src/gameplay/aiWorker.js` | `chipsAiWorker.test.js`, `arenaFramingAndBotAi.test.js` |
| **3D-Welt, Renderer, Pools, Explosionen, Rauch, Hex-Arena** | `02_SPEC_ARENA_WORLD_RENDERER.md` | `src/world/worldRenderer.js`, `src/world/arenaRegistry.js`, `src/world/mazeGenerator.js`, `src/gameplay/spawnUtils.js` | `arenaGenerator.test.js`, `propBuilders.test.js`, `tacticalBatchFixes.test.js` |
| **3D-Bot-Modelle, IK-Beine, Ketten, Teamfarben, Props, Texturen** | `07_SPEC_VISUAL_ART_DIRECTION.md` | `src/world/models/unitBuilders.js`, `src/world/models/propBuilders.js`, `src/world/textureAtlas.js` | `unitBuilders.test.js`, `propBuilders.test.js`, `visualRadarAudioFixes.test.js` |
| **Umwelt, 24h-Clock, Wetter, Wind, Air/Ground-Events** | `01C_SPEC_WORLD_META_UI_AUDIO.md` + `02` (§9) | `src/world/environmentSystem.js`, `src/world/worldRenderer.js` | `environmentSystem.test.js` |
| **Ego-Steuerung, Drohne, Possession, Befehle, `TAB`-Visier** | `03_SPEC_GAMEPLAY_POSSESSION.md` | `src/gameplay/playerController.js`, `src/gameplay/possession.js`, `src/gameplay/commandPost.js` | `possessionController.test.js`, `commandPost.test.js`, `keybinds.test.js` |
| **HUD, Fadenkreuz, Hex-Radar, Munitionsbalken, Scope, Test-Env** | `05_SPEC_UI_EDITORS_REPLAY.md` + `08_SPEC_UI_THEME_AND_ICONS.md` | `src/ui/combatHud.js`, `src/ui/minimap.js`, `index.html`, `src/ui/theme.css` | `visualRadarAudioFixes.test.js`, `tacticalBatchFixes.test.js` |
| **Hauptmenü, Live-Galerie, Chip-Editor, Werkstatt, Editoren** | `05` + `08` | `src/ui/ui.js`, `src/ui/unitGalleryModal.js`, `src/ui/chipEditor.js`, `src/ui/workshopView.js`, `src/tools/editor.js`, `src/tools/arenaTestPanel.js` | `uiEditors.test.js`, `chipEditorBattleplan.test.js`, `testModeAndArenaPanel.test.js` |
| **Spielmodi, Bootcamp, Missionen, Karriere, Ranglisten, Testmodus** | `06_SPEC_MODES_MULTIPLAYER_META.md` + `01C` | `src/gameplay/modeManager.js`, `src/gameplay/careerManager.js`, `src/main.js` | `p4ModesCareer.test.js`, `testModeAndArenaPanel.test.js` |
| **Architektur, Determinismus (`rng`/`FIXED_DT`), Save, Audio, WebRTC** | `00_SPEC_CORE_ARCHITECTURE.md` + `01C` (§6) | `src/main.js`, `src/core/*`, `src/storage/*`, `src/audio/*`, `src/gameplay/inputRouter.js` | `inputRouter.test.js`, `saveMigration.test.js`, `configIntegrity.test.js` |
| **Sapper, Wracks, Abschleppseil, Gadgets** | `03` (§6–7) + `01A` (§5–6) | `src/gameplay/sapperSystem.js`, `src/gameplay/wreckSystem.js`, `src/gameplay/items.js` | `sapperWreckGadgets.test.js` |

## 4. DATEI-INVENTAR (`docs/`)
### `docs/specs/` (12 autoritative Modul-Specs)
| Datei | Inhalt | Größe/Rolle |
|---|---|---|
| `SPEC_INDEX.md` | Routing-Matrix, globale Invarianten, Tag-Legende | Einstieg |
| `00_SPEC_CORE_ARCHITECTURE.md` | Branding, Non-Goals, Tech-Stack, iGPU-Vertrag, Determinismus, Save-Schema, Audio-Engine, Module-API | Architektur |
| `01A_SPEC_UNITS_WEAPONS_COMBAT.md` | `PERF_CONFIG`, `17` Chassis, `20` Waffen (v1.6 Felder), §12 Combat-Configs, Items/Minen/Gadgets, Mods, Specs, Wreck-Decay, `[PLANNED]` Balance/Caps | Daten A |
| `01B_SPEC_CHIPS_AI_DATA.md` | `62` Chips (`15S/26A/15C/6F`), `OVERCLOCK_SYNERGIES`, `DEFAULT_CHIP_CONFIGS` (17 Chassis), Doktrinen/Cluster, KI-Parameter | Daten B |
| `01C_SPEC_WORLD_META_UI_AUDIO.md` | Ökonomie/Leitposten, Umwelt/Wetter/Events, Ränge/Trophäen/Contracts/Net, Grafik/Colorblind, Keybinds (v1.6), `114+6` Audio-Keys | Daten C |
| `02_SPEC_ARENA_WORLD_RENDERER.md` | Three.js Renderer, `16x16` Chunks, Pools, Atlas, Hex-Arenen, `Voxel-DDA`, Umwelt-VFX, Decal/Smoke/Explosion/Collision-Specs | Welt/3D |
| `03_SPEC_GAMEPLAY_POSSESSION.md` | Ego/Drohne (`3–50m`), Mörser-Ballistik, Aim-Lock, 6-Slot-Possession, Direktbefehle, `TAB`-Visier, Bergung, Sapper, Ceasefire | Gameplay |
| `04_SPEC_CHIPS_AI_WORKER.md` | Chip-Evaluator, Web Worker (`>=30` Units) + Paritäts-Fix, `2D-BFS`, Cluster-Choreografie, Doktrinen, Stau-/Mörser-KI | KI/Worker |
| `05_SPEC_UI_EDITORS_REPLAY.md` | 3-Ebenen-UI, Live-Galerie, Chip-Editor, HUD, Hex-Radar, Editoren, Replay-Player, Settings, Codex, DevMode | UI/Tools |
| `06_SPEC_MODES_MULTIPLAYER_META.md` | Modi (3-Säulen-Fokus), Bootcamp 10, 7 Missionen, Horde/Survival, 50v50/WEGO, WebRTC (`[DEFERRED P8]`), Karriere/Rankings | Modi/Meta |
| `07_SPEC_VISUAL_ART_DIRECTION.md` | Hard-Surface Comic-Outline, Teamfarben Option A, Beleuchtung, `ARENA_THEMES`, 2-Bone-IK, Panzerketten, 18 Blueprints, VFX-Budget | Art/3D |
| `08_SPEC_UI_THEME_AND_ICONS.md` | `theme.css` Tokens, `62` SVG-Chip-Icons, 3-Zonen-Startmenü, Galerie, Chip-Editor, HUD/Scope/Radar, Modal-/`Escape`-Kette | UI-Theme |

### `docs/` (Multi-Chat-Gedächtnis)
- `docs/ROADMAP_PROGRESS.md` — Phasen-Tracker (`Phase 0..8`), Status, Gemini-Modus, Copy-Paste-Startprompts.
- `docs/CHANGELOG.md` — Chronologisches Änderungsprotokoll (`v1.4-final` -> `v1.5` -> `v1.6` -> `Phase 0+`).
- `docs/BUILD_STATUS.md` — Aktueller Technik-/Test-/Flag-Stand + Regressions-Guardrails.

## 5. STATUS-TAG-LEGENDE
- **`[IMPLEMENTED v1.6]`** — Live im Code vorhanden (Standard für nicht anders markierte Bestands-Abschnitte).
- **`[IMPLEMENTED v1.7-P1]`** — In Phase 1 (`7e17dc4`) umgesetzt.
- **`[PLANNED P2]` .. `[PLANNED P5]` / `[PLANNED P7]`** — Beschlossen, wird phasenweise umgesetzt (siehe `docs/ROADMAP_PROGRESS.md`).
- **`[DEFERRED P6]` / `[DEFERRED P8]`** — Bewusst zurückgestellt (erst nach Abschluss der aktiven Phasen).
- **`[NON-GOAL]`** — Explizit gestrichen, NICHT implementieren.
