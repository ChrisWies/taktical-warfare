# SPEC_INDEX.md — MASTER-ROUTING, ZERO-LOSS-VERTRAG & ARCHITEKTUR-KOMPASS
# TACTICAL WARFARE v1.9-ui IST / v1.9-plan6 Zero-Loss Spec
# Status: AUTORITATIV | Save Schema: 1.4-final | 14 Spec-Dateien | 58 src/-JS-Dateien | 33 Test-Suiten
# Zweck: Minimaler Einstiegspunkt für jeden neuen Chat — lade pro Aufgabe NUR die hier genannten 1–2 Modul-Specs!

## 1. SCHNELLSTART FÜR NEUE CHATS
1. Lies zuerst **`docs/ROADMAP_PROGRESS.md`** (aktuelle `NEXT`-Phase, offene Schulden & Copy-Paste-Startprompt; erledigte Checklisten liegen in **`docs/ROADMAP_ARCHIVE.md`**).
2. Schlage in der **Routing-Matrix (§3)** die 1–2 relevanten Specs + Code-/Test-Dateien nach.
3. Bei Fragen nach Herkunft/Disposition eines Backlog-, Delta-, Kritik- oder Bug-Punktes lies **`docs/specs/BACKLOG_TRACEABILITY.md`**.
4. Nach Abschluss jeder Phase: **Pflicht-Update** gemäß **Zero-Loss-Vertrag (§2.1)** (`SPEC`-Tags `[PLANNED]` -> `[IMPLEMENTED]`, `BACKLOG_TRACEABILITY.md`, `ROADMAP_PROGRESS.md`, `CHANGELOG.md`, `BUILD_STATUS.md`, automatischer Zero-Loss-Audit, dann nach Freigabe `npm test && npm run build`). **Am Ende jedes Loops automatisch** einen kopierfertigen Startprompt für die nächste `NEXT`-Phase im strukturierten Phasen-Template ausgeben (inkl. Einfügeblock für weitere User-Bugfixes/Änderungen sowie Vorab-Prüfung auf Phasen-Zuordnung/Aufteilung & verlustfreie Spec-Eintragung; Details in `docs/ROADMAP_PROGRESS.md`).

## 2. GLOBALE INVARIANTEN (HART — NICHT BRECHEN)
- `FLOORS=1`: Keine 2-Ebenen-/Etagen-Umbauten (`K1`/`F8` = `[NON-GOAL]`). Ausnahmen nur Drohnen (`y=3.0..50.0m` Player / `4.0m` AI, `CARGO_DRONE=6.0m/2.5m`) & `mole_sapper` (`A_BURROW y=-1.2m`). Gebäude `<= 3.5m` (`F6` `[DEFERRED P6]`).
- `SINGLE_SOURCE_OF_TRUTH`: Keine Magic Numbers außerhalb `src/config/*.js` (`[IMPLEMENTED v1.7-P1]` 5er-Split: `unitsConfig.js`, `chipsConfig.js`, `worldEnvConfig.js`, `metaProgressionConfig.js`, `uiAudioConfig.js` + `weaponsRegistry.js` mit unverändertem Barrel `balanceConfig.js`; `[IMPLEMENTED v1.9-p2b]` ergänzt `HOME_ZONE_CONFIG`, `AI_AUTOFIRE_CONFIG`, `CROWD_SEPARATION_CONFIG`, `ENGAGEMENT_RANGE_CONFIG` & erweitertes `AEGIS_SHIELD_CONFIG`; `[IMPLEMENTED P5a]` ergänzt `UPLINK_COOLDOWN_SEC`, `TAB_VISOR_CONFIG`, `COVER_PROTECTION_CONFIG`, `MED_PAD_CONFIG`, `AI_PICKUP_CONFIG`, `UI_THROTTLE_CONFIG`, `ANTI_AUTOBATTLER_CONFIG`; `[PLANNED v1.9-dbg]` `DEBUG_CAPTURE_CONFIG` in `uiAudioConfig.js` + Re-Export).
- `EXPLICIT_CONFIG_NAMES (K7)`: `BUILDING_CONFIG` (`[DEFERRED P6/P8]`), `BUILDING_PREFAB_CONFIG` (`[DEFERRED P8]`, `I3`), `MORTAR_PROJECTILE_VISUAL` (`[PLANNED P5c]`, `A5`), `MUZZLE_FLASH_CONFIG` (`[IMPLEMENTED v1.7-P4]`, `A6`), `COVER_HP_CONFIG` (`[DEFERRED P6]`, `F2`), `BOT_UPGRADE_CONFIG` (`[PLANNED P7]`, `J1/J3–J8`).
- `MODULAR_FOCUS_FILES (HYGIENE-MODULAR)`: Neue Subsysteme als schlanke Fokus-Module anlegen (`botChipExecutors.js` `[IMPLEMENTED P5a]`, `uiDirtyThrottle.js` `[IMPLEMENTED P5a]`, `debugCapture.js` `v1.9-dbg`, `weatherParticles.js` `v1.9-gfx1a`, `unitAnimations.js` `v1.9-feel2`/`P5c`, `explosionEffects.js` `P5c`, `tacticalRadial.js` `P5b`) + zentrale `CHASSIS_STATS`-Flags (`bodyClass`, `hitHeight`, `eyeHeight`, `hasHeadHitzone`, `isDrone`, `isHeavyVehicle`, `viewmodelType` in `v1.9-feel1`).
- `60_FPS_iGPU`: Preset `standard` = `MeshLambertMaterial`, `128px` Atlas, `shadows=false`, `bloom=false`, `16x16` Chunked `InstancedMesh`, 1-Draw-Call-Pools (Decals, Debris, Smoke, Tracers, Muzzle, Explosion, Blob-Shadows).
- `CATALOG_COUNTS`: `17` Chassis IST (`+CARGO_DRONE` = `18` 3D-Modelle; Ziel **`19` / `20`** in `[PLANNED P5d]`: `+pyro`, `+grenadier`) | `20` Waffen IST (`14` Kern + `5` Chassis + `1` Fallback; Ziel **`21`** in `[PLANNED P5d]`: `+GRENADE_LAUNCHER`) | `62` Chips (`15S/26A/15C/6F`; wächst erst mit `F1` `A_DUCK`/`C_DUCKING` `[DEFERRED P6]` auf `64`) | `6` Black-Market-Mods | `10` Ränge | `12` Trophäen | `4` Colorblind-Paletten | **`129` offizielle `AUDIO_REGISTRY`-Keys IST** (`[IMPLEMENTED v1.7-P4]`: `114` Kern + `6` v1.5 + `9` Phase-4; Ziele: **`130`** `[PLANNED v1.9-ui-hf]` → **`157`** `[PLANNED v1.9-audio]` → **`159`** `[PLANNED P5d]`; `boss_foghorn` `[OPT-P7]` separat).
- `PAD_SPLIT (P5a)` (`[IMPLEMENTED P5a]`): `TILE.RESUPPLY` = reines **Munitions-Pad** (`+50%` Ammo, Gold-Amber-Patrone) | `TILE.MED_PAD` (`24`) = separates **Heil-Pad** (`+20%` HP alle `4.0s` nach `>3.0s` ohne Treffer, grünes `+`-Kreuz).
- `EPILEPSY_SAFETY` (`[IMPLEMENTED v1.7-P4]`): `EPILEPSY_SAFETY_CONFIG` (`maxFlashSec=0.10s`, `maxPulseHz=1.0`, `maxLampFlickerRadPerSec=4.0`, `maxLedBlinkHz=1.0`); `MUZZLE_FLASH_CONFIG` (`default 0.06s`, `max 0.08s`, `cap 0.10s`); Bloom nur `ultra` (opt. `high`).
- `WALL_DECAL_VS_RICOCHET` (`[IMPLEMENTED v1.7-P2]` #15): Normale/Außenwände (`TILE.WALL`, `LOW_WALL`, `HIGH_WALL`, `CRATE`, Boden, Decke) = **Einschussloch, kein Standard-Abpraller** (`LASER` behält `3x` Ricochet); **nur** `TILE.CORE_WALL` / `reflectsBallistic:true` = `1x` ballistischer Abpraller (`skipDecal:true`).
- `LEG_DESIGN` (`[IMPLEMENTED v1.7-P4]` #5): Beinanzahl aller Chassis bleibt unverändert (`mortar` bleibt **2-beinig**!); `heavy_mortar_walker` (4 Beine) & `leech` (6 Beine) nutzen artikulierte Mehr-Gelenk-2-Bone-IK.
- `KEYBINDS` (`v1.6` + `v1.9-dbg` + `P5b` konfliktfrei): `POSSESSION_UPLINK=KeyJ` | `CMD_WAIT=KeyQ` | `CMD_FLANK_*=KeyF+Digit1..4` | `CMD_FORMATIONS=KeyH+Digit1..4` (`[PLANNED P5b]`, Profi-Shortcut) | `MMB/KeyY kurz (<=0.25s)=Smart-Ping + Commander-Fokus` | `MMB/KeyY halten (>0.25s)=Kontext-Radial-Menü` (`[PLANNED P5b]`, Primärweg!) | `WEAPON_WHEEL=KeyB` | `INTERACT=KeyE` | `RELOAD=KeyR` | `FREE_LOOK=AltLeft` (`[PLANNED P5b]`, `G4`) | **`F8/F9=DEBUG-CAPTURE` (`[PLANNED v1.9-dbg]`)**.
- `TAB_VISOR_SOLO`: IST = **`0.20x` Zeitlupe** `[IMPLEMENTED P5a]` *(historisch `0.0x` Hard-Freeze `[SUPERSEDED by P5a]`)*.
- `TEST_MODE_CAP`: Max. Arena-Größe im Testmodus = **`200x200`** (`[IMPLEMENTED v1.7-P2]`; v1.5 hatte historisch `400x400`), Default-Layout = **`hex` / `hex_fortress`**.
- `ARENA_THEME_DEFAULT`: Live-Code-IST = `ARMY_BLUE` (`#4B5F78`); `INDUSTRIAL` (`#8C96A6`) + dunklere Struktur-Hexes aus Upload `07 v1.5` als `OPTION_A_V1_5_REFERENCE` verlustfrei in `07` §2.3 archiviert.
- `REJECTED_NON_GOALS`: `E4` (Blutung/Schock), `F8` (Decken-HP/Löcher), `K1` (2-Ebenen), `J2` (12 neue Bot-Attribute), Umbau von `mortar` auf 4 Spinnenbeine, `NON-GOAL-PLAN5`, `NON-GOAL-PLAN6`.

### 2.1 `ZERO_LOSS_SPEC_GOVERNANCE` — ZERO-LOSS KOMPRIMIERUNGS- & DOKUMENTATIONS-VERTRAG (HART)
*Verbindlich für ALLE zukünftigen Chats, Agenten & Phasen-Updates — verhindert wiederholte Verluste wie in Phase 0:*
1. **Regel 1 — Zero Semantic Deletion:** Komprimierung darf **ausschließlich** Füllprosa, Wiederholungen und Deko-Wörter straffen. **NIEMALS** dürfen IDs, Formeln, Zahlenwerte, Grenzwerte, JSON-Schemata, Tabellenzeilen, Trophäen-Bedingungen, Missions-Abläufe, Chip-Semantiken, Editor-Werkzeuge, Audio-Keys, Keybinds, Risiko-Passagen, Kritikpunkte oder Backlog-Anforderungen stillschweigend entfernt oder auf Wildcards (`combat:*`) eingedampft werden.
2. **Regel 2 — Splitten statt Kürzen:** Überschreitet eine Modul-Spec ~25–30 KB oder droht sie unübersichtlich zu werden, wird sie verlustfrei in Sub-Specs gesplittet (bewährtes Muster: `01 -> 01A/01B/01C`, `05 -> 05A/05B`), **niemals** verlustbehaftet zusammengefasst.
3. **Regel 3 — Explizite Disposition:** Kein Element darf spurlos verschwinden. Gestrichene oder ersetzte Punkte bleiben **sichtbar** in der jeweiligen Modul-Spec und in `docs/specs/BACKLOG_TRACEABILITY.md` mit `[NON-GOAL]` oder `[SUPERSEDED by ...]` samt kurzer Begründung.
4. **Regel 4 — Automatisches Zero-Loss-Audit:** Nach jedem größeren Spec-Update erfolgt ein skriptgestützter Abgleich aller Bezeichner (`TILE.*`, `S_*/A_*/C_*/F_*`, `MOD_*`, `T_*`, `*_CONFIG`), der `AUDIO_KEYS` (`129`), aller IndexedDB-Root-Keys (`31`), der 62 Icon-Motive und aller Traceability-IDs (`DELTA v1.5`, `A1–K8`, `R1–R16`, `Kritik #1–#20`, `Bugs #1–#16`). Ziel: **`0` unerklärte Verluste**.
5. **Regel 5 — Ehrliche Status-Tags (Code-IST zuerst):** `[IMPLEMENTED]` darf **nur** gesetzt werden, wenn der Zustand im aktuellen Code wirklich existiert. Verbleibende Schulden oder Teil-Umsetzungen werden ehrlich als `[OPEN DEBT]` markiert (z. B. historisch `possession.js:879 updateAutonomousBots()`, in Stufe 3 aufgelöst).

## 3. TASK-TO-SPEC ROUTING-MATRIX (MAX. 1–2 SPECS PRO AUFGABE LADEN)
| Aufgabentyp | Pflicht-Spec(s) | Primäre `src/` Dateien | Relevante `tests/` |
|---|---|---|---|
| **Balance, Chassis (`pyro`/`grenadier` `P5d`), Waffen, Items, Upgrades (`J1–J8`)** | `01A_SPEC_UNITS_WEAPONS_COMBAT.md` | `src/config/balanceConfig.js`, `src/config/unitsConfig.js`, `src/config/weaponsRegistry.js` | `configIntegrity.test.js`, `phase4VisualFeedback.test.js` |
| **Waffen-Logik, Ballistik, EMP/Überrollen/Minenhund (`P5b`), Mörser, Decals** | `01A` + `03_SPEC_GAMEPLAY_POSSESSION.md` | `src/gameplay/weapons.js`, `src/gameplay/items.js` | `voxelDdaWeapons.test.js`, `muzzleOrigins.test.js`, `phase4RegressionFixes.test.js` |
| **Chips (62/`F1`), `DEFAULT_CHIP_CONFIGS`, KI-Worker, Pathfinding, Cluster** | `01B_SPEC_CHIPS_AI_DATA.md` + `04_SPEC_CHIPS_AI_WORKER.md` | `src/gameplay/chipEvaluatorCore.js`, `src/gameplay/botManager.js`, `src/gameplay/aiWorker.js` | `chipsAiWorker.test.js`, `arenaFramingAndBotAi.test.js`, `phase1DeterminismAndParity.test.js` |
| **3D-Welt, Renderer, Pools, Explosionen, Rauch, Hex-Arena, Tiles, Events** | `02_SPEC_ARENA_WORLD_RENDERER.md` | `src/world/worldRenderer.js`, `src/world/arenaRegistry.js`, `src/world/mazeGenerator.js`, `src/gameplay/spawnUtils.js` | `arenaGenerator.test.js`, `propBuilders.test.js`, `tacticalBatchFixes.test.js` |
| **3D-Bot-Modelle (+`docs/concepts/`), IK-Beine, Ketten, Teamfarben, Props** | `07_SPEC_VISUAL_ART_DIRECTION.md` | `src/world/models/unitBuilders.js`, `src/world/models/propBuilders.js`, `src/world/textureAtlas.js`, `docs/concepts/` | `unitBuilders.test.js`, `propBuilders.test.js`, `visualRadarAudioFixes.test.js` |
| **Umwelt, 24h-Clock, Wetter, Wind, Events, Trophäen, Audio-`129→159`** | `01C_SPEC_WORLD_META_UI_AUDIO.md` + `02` (§9) | `src/world/environmentSystem.js`, `src/audio/audioEngine.js` | `environmentSystem.test.js`, `configIntegrity.test.js` |
| **Ego-Steuerung, Drohne, Possession, Befehle, `TAB`-Visier, Bergung, Sapper** | `03_SPEC_GAMEPLAY_POSSESSION.md` | `src/gameplay/playerController.js`, `src/gameplay/possession.js`, `src/gameplay/commandPost.js` | `possessionController.test.js`, `commandPost.test.js`, `keybinds.test.js` |
| **HUD, Fadenkreuz, Hex-/Rundradar (`G7`), Live-Galerie, Chip-Editor, Werkstatt, Settings, Codex** | `05A_SPEC_UI_HUD_WORKSHOP_CODEX.md` + `08_SPEC_UI_THEME_AND_ICONS.md` | `src/ui/ui.js`, `src/ui/combatHud.js`, `src/ui/hudVisuals.js`, `src/ui/aiProfileCard.js`, `src/ui/minimap.js`, `src/ui/unitGalleryModal.js`, `src/ui/chipEditor.js`, `src/ui/workshopView.js`, `src/ui/settingsModal.js` | `uiEditors.test.js`, `chipEditorBattleplan.test.js`, `visualRadarAudioFixes.test.js`, `phase4VisualFeedback.test.js`, `v19UiRedesign.test.js` |
| **Editoren (`I1–I5`), Test-Panel, Replay, DevMode, `DEBUG-CAPTURE` (`v1.9-dbg`)** | `05B_SPEC_EDITORS_REPLAY_DEVMODE.md` | `src/tools/editor.js`, `src/tools/arenaTestPanel.js`, `src/tools/devMode.js`, `src/tools/debugCapture.js`, `src/gameplay/replayRecorder.js` | `uiEditors.test.js`, `testModeAndArenaPanel.test.js`, `debugCapture.test.js` |
| **Spielmodi, Bootcamp, 7 Missionen (`H1–H6`), Horde/Survival, Karriere, Rankings, WebRTC** | `06_SPEC_MODES_MULTIPLAYER_META.md` + `01C` | `src/gameplay/modeManager.js`, `src/gameplay/careerManager.js`, `src/main.js` | `p4ModesCareer.test.js`, `testModeAndArenaPanel.test.js` |
| **Architektur, Determinismus, `eventBus`, `CommandFrame`, IndexedDB-31, Backup, Audio** | `00_SPEC_CORE_ARCHITECTURE.md` + `01C` (§6) | `src/main.js`, `src/core/*`, `src/storage/*`, `src/audio/*`, `src/gameplay/inputRouter.js` | `inputRouter.test.js`, `saveMigration.test.js`, `configIntegrity.test.js` |
| **Sapper, Wracks, Abschleppseil, Gadgets** | `03` (§6–7) + `01A` (§5–6) | `src/gameplay/sapperSystem.js`, `src/gameplay/wreckSystem.js`, `src/gameplay/items.js` | `sapperWreckGadgets.test.js` |
| **Traceability / Konfliktprüfung (`DELTA v1.5`, `A1–K8`, `Kritik #1–#20`, `Bugs #1–#16`)** | `BACKLOG_TRACEABILITY.md` | — | Audit-Skript (`verify_zero_loss.py` / Node-Audit) |

### 3.1 `CODE-MAP` — FUNKTIONS-ANKER GROSSER DATEIEN *(keine brüchigen Zeilennummern!)*
*Orientierung vor dem Lesen/Bearbeiten (`rg` nach diesen Funktionsnamen spart Such-Tokens):*
| Datei (ca. LOC) | Zentrale Einstiegsfunktionen (`export` / Factory-intern) |
|---|---|
| `src/world/worldRenderer.js` (`~3.3k`) | `createWorldRenderer`, `rebuildChunk`, `loadArena`, `markTileDirty`, `rebuildDirtyChunks`, `spawnDecal`, `spawnSmoke`, `spawnExplosionFlash`, `setSceneEntities`, `clearBotVisuals`, `setHangarMode`, `setGraphicsOptions`, `update`, `dispose` |
| `src/world/models/unitBuilders.js` (`~3.5k`) | `createChamferedBoxGeometry`, `createRoundedTrackHousingGeometry`, `createUnitMaterials`, `buildUnitModel`, `applyVeteranVisuals`, `updateTankTrackCleats`, `updateUnitAnimation`, `computeBotMuzzleOrigin`, `disposeUnitGroup` |
| `src/ui/ui.js` (`~3.1k`) | `createUiManager`, `renderSpickzettelHtml`, `renderTopBar`, `renderLevel1`, `renderBattleHub`, `renderPreBattlePrep`, `renderOnlineLobby`, `renderLeagueView`, `renderLabPanel`, `setScreen`, `mountVisorMinimap`, `renderTabVisor`, `openBattlePause`, `openSkirmishPreviewModal` |
| `src/ui/hudVisuals.js` (`~0.3k`) | `CROSSHAIR_PRESET_IDS`, `resolveCrosshairPresetId`, `renderCrosshairSvg`, `renderHitMarkerSvg`, `renderHexAmmoClusterSvg`, `renderHexFormationSvg`, `renderKillFeedRowHtml` *(neu `v1.9-ui`)* |
| `src/ui/aiProfileCard.js` (`~0.2k`) | `computeAggressionFromChips`, `inferPreferredEnvironment`, `isAiProfilePayload`, `buildAiProfileCard`, `renderAiProfileCardHtml` *(neu `v1.9-ui`)* |
| `src/ui/chipEditor.js` (`~3.2k`) | `createChipEditor`, `getChipParamDefs`, `getChipErrorSolution`, `getRowEntries`, `getRowStageState`, `getInsertableChipsForRow`, `getInsertableCategoriesForRow`, `clearPriorityRow`, `resetBotChipsToDefaults`, `computeGhostPath6s`, `createBattleplanChoreographer` |
| `src/gameplay/botManager.js` (`~2.4k`) | `createBotManager`, `init`, `update`, `buildSensorContext`, `applyEvaluatedIntent`, `evaluateClusters`, `evaluateGroupSync`, `evaluateGroupWorker`, `notifyTileChanged`, `getEffectiveRadius`, `resolveCircleWallCollision`, `getBotMass`, `isCorridorTight`, `getUnitYieldPriority`, `enforceUnitSpacing`, `findCorridorYieldSpot`, `hasDirectWalkableLine`, `collectNearbyBlockedCells`, `navigateToGoal`, `stepAutonomousMove`, `getTeamHomeZone`, `pickDeepHomeSlot`, `computeHomeSafety`, `updateAegisShieldRecharge`, `rechargeBotAtHome`, `resetHomeRechargeState` |
| `src/gameplay/chipEvaluatorCore.js` (`~0.7k`) | `evaluateUnitChips`, `resolveWeaponEffectiveRanges`, `resolveEngagementRange`, `resolveActionGoal`, `computeLeadTargetPos`, `evaluateUnitFullIntent` |
| `src/gameplay/botChipExecutors.js` (`~0.7k`) | `EXECUTOR_CHIP_IDS` (`23`), `createBotChipExecutors`, `execute`, `init`, `update`, `exportState`, `importState`, `dispose` *(neu `P5a`)* |
| `src/ui/uiDirtyThrottle.js` (`~0.1k`) | `createUiDirtyThrottle` (`18 Hz` `dirty`-Flag-Coalescing), `markDirty`, `isDirty`, `flush`, `getStats`, `reset` *(neu `P5a`)* |
| `src/config/unitsConfig.js` (`~1.0k`) | `CHASSIS_STATS` (`+50%` HP `P5a`), `AEGIS_SHIELD_CONFIG`, `DOME_SHIELD_CONFIG`, `HOME_ZONE_CONFIG`, `AI_AUTOFIRE_CONFIG`, `CROWD_SEPARATION_CONFIG`, `ENGAGEMENT_RANGE_CONFIG`, `UPLINK_COOLDOWN_SEC`, `TAB_VISOR_CONFIG`, `COVER_PROTECTION_CONFIG`, `MED_PAD_CONFIG`, `AI_PICKUP_CONFIG`, `UI_THROTTLE_CONFIG`, `ANTI_AUTOBATTLER_CONFIG` |

## 4. DATEI-INVENTAR (`docs/`)
### `docs/specs/` (14 autoritative Zero-Loss Modul-Specs)
*(Historische Delta-Dateien `DIFF_SPEC` / `DIFF_SPEC_AI` wurden in `c8cf593` in `00–08` konsolidiert; alle darin enthaltenen Werte sind verlustfrei hier erhalten.)*
| Datei | Inhalt | Rolle |
|---|---|---|
| `SPEC_INDEX.md` | Routing-Matrix, globale Invarianten, **`ZERO_LOSS_SPEC_GOVERNANCE`**, Tag-Legende | Einstieg |
| `BACKLOG_TRACEABILITY.md` | 1:1-Matrix für `DELTA v1.5`, `A1–K8`, `R1–R16`, `J7` (10), `Kritik #1–#20`, `Bugs #1–#16`, `v1.9-plan1..6` (**`187` IDs**) | Nachverfolgung |
| `00_SPEC_CORE_ARCHITECTURE.md` | Branding, Non-Goals, iGPU-Vertrag, `dirty`-Flags (`uiDirtyThrottle.js`), `HYGIENE-MODULAR`, `eventBus` (35+), `CommandFrame` (18), IndexedDB (31), Backup, Audio (129), P0–P8 | Architektur |
| `01A_SPEC_UNITS_WEAPONS_COMBAT.md` | `PERF_CONFIG`, `17` Chassis IST (Ziel `19` `P5d`: `pyro`/`grenadier`), `20` Waffen IST (Ziel `21`: `GRENADE_LAUNCHER`), §7.7 `P5b/P5c/P5d`, Items/Mods/Specs, `J1` 10-Attribut-Tabelle + Caps, `K7` | Daten A |
| `01B_SPEC_CHIPS_AI_DATA.md` | `62` Chips (`15S/26A/15C/6F`, +`F1` `64`), `OVERCLOCK_SYNERGIES`, `DEFAULT_CHIP_CONFIGS` (`17` IST / `19` `P5d`), Doktrinen/Cluster, `rangeOverride`, `#27` Granaten-Note | Daten B |
| `01C_SPEC_WORLD_META_UI_AUDIO.md` | Ökonomie/Leitposten, Umwelt/Wetter/Events (voll), `12` Trophäen, Ränge/Contracts/Net, Grafik/Colorblind, Keybinds (`v1.6`+`v1.9-dbg`+`P5b`), Prefabs, Voice-Packs, **`129` Audio-Keys IST** *(→ `130` `ui-hf` → `157` `audio` → `159` `P5d`)* | Daten C |
| `02_SPEC_ARENA_WORLD_RENDERER.md` | Three.js, `16x16` Chunks, Pools, Atlas (`TILE.MED_PAD`/`RESUPPLY`), `C5`, Tile-/Missions-Matrix, `F5/F6`, `D1–D4`, Hex/`200x200`-Cap, Mörser-Ring (`v1.9-ui-hf`), `gfx1a`/`gfx1b` (Anzeigetafel-Extras & Testmodus `WELLE 1`), EMP-Netz, Brandlache | Welt/3D |
| `03_SPEC_GAMEPLAY_POSSESSION.md` | Ego/Drohne (`3–50m`, `v1.9-dbg` Hooks), `A5`/`A8`/`K3`, 6-Slot-Possession (`UPLINK_COOLDOWN_SEC=7.0s`), Sprint-FOV/Dip/Sprüche (`feel1`), Boot-up/Idle (`feel2`), Ego-Tod-Hex-Iris, Hitstop (`P5c`), Anti-Autobattler, Befehle, `TAB` (`0.20x`), Sapper | Gameplay |
| `04_SPEC_CHIPS_AI_WORKER.md` | Chip-Evaluator (`v1.9-dbg` Detail-Parität!), 62-Chip-Semantik + `P5a` Executoren, `aiWorker` + `mapRevision`, Abstandsprofile (`P5b` + FF-Seitschritt + Pflicht-Test `17/19`), „Brandtrupp“ (`P5d`), `AI_TAKEOVER_FALLBACK` | KI/Worker |
| `05A_SPEC_UI_HUD_WORKSHOP_CODEX.md` | 3-Ebenen-Navigation, Pre-Battle-Prep, Live-Galerie (`18`→`20` `P5d`), HUD (`v1.9-ui-hf`, `feel1` 3D-Plate/Waben-HUD), Rufzeichen/Squad-Namen (`v1.9-p3`), Werkstatt/Chip-Editor/Codex (`19` Bots), Settings | UI A |
| `05B_SPEC_EDITORS_REPLAY_DEVMODE.md` | Test-/Sektor-/Voll-Arena-/Campaign-Editoren (`I1–I5`), `arenaTestPanel` (`Ctrl+E`), Film-Replay + **`REPLAY-DEBUG-PRO` (`v1.9-p3`)**, `DevMode` (`F2`), **§10 `DEBUG-CAPTURE` (`v1.9-dbg`)** | UI B / Tools |
| `06_SPEC_MODES_MULTIPLAYER_META.md` | 11+ Modi, Bootcamp M1–M10, 7 Missionen (`H1–H6`), Horde W1–W5 (`P5d` W4/W5), Survival (`P5d` W4/W6/W9), 50v50/WEGO, WebRTC, Karriere, MVP/Coach/Dispatch, Rufzeichen/Namen (`v1.9-p3`), JSON | Modi/Meta |
| `07_SPEC_VISUAL_ART_DIRECTION.md` | Hard-Surface Comic-Outline, Option A + `OPTION_A_V1_5_REFERENCE`, `PIVOT_TREE`, 2-Bone-IK, `18`→`20` Blueprints (`pyro`/`grenadier` `P5d` + `docs/concepts/`), Props, `TRIANGLE_BUDGET`, `unitAnimations.js`/`explosionEffects.js`, `gfx1a`/`gfx1b` | Art/3D |
| `08_SPEC_UI_THEME_AND_ICONS.md` | `theme.css` Tokens, Colorblind, Typografie, **62 SVG-Icon-Motive**, Galerie, `CHIP_ERROR_BADGES`, HUD (`ui-hf`, `dbg`, `feel1` 3D-Menü-Plate & 3D-Waben-HUD), `#tw-death-visor`, `tacticalRadial.js`, `Escape`-Kette | UI-Theme |

### `docs/` (Multi-Chat-Gedächtnis & Konzeptgrafiken)
- `docs/ROADMAP_PROGRESS.md` — Aktiver Phasen-Tracker (**`v1.9-ui-hf` = `NEXT`**, `v1.9-dbg`, `v1.9-audio`, `v1.9-gfx1a`, `v1.9-gfx1b`, `v1.9-feel1`, `v1.9-feel2`, `v1.9-p3`, `P5b`, `P5c`, `P5d`, `v1.9-gfx2`, `P7`, `P6`/`P8` mit Review-Gates), Startprompt (`v1.9-ui-hf`), Zero-Loss-Gate & ZIP-Hygiene.
- `docs/ROADMAP_ARCHIVE.md` — 100 % verlustfrei ausgelagerte Detail-Checklisten (`Phase 0` bis `v1.9-ui`).
- `docs/CHANGELOG.md` — Aktuelles Änderungsprotokoll (`v1.9-p1` -> `v1.9-plan6`).
- `docs/CHANGELOG_ARCHIVE.md` — 100 % verlustfrei ausgelagerte ältere Einträge (vor `v1.9-p1`: `v1.4-final` -> `v1.8-stage3`).
- `docs/BUILD_STATUS.md` — Aktueller Technik-/Test-/Flag-Stand (`v1.9-ui` @ `d4562e4`, Spec `v1.9-plan6`), ehrliche Schulden & Regressions-Guardrails.
- `docs/concepts/` — Turnaround-Konzeptgrafiken für `P5d`: `pyro_turnaround.png` & `grenadier_turnaround.png`.

## 5. STATUS-TAG-LEGENDE
- **`[IMPLEMENTED v1.6]`** — Live im Code vor Phase 1 (verifizierter Bestand).
- **`[IMPLEMENTED v1.7-P1]`** — In Phase 1 (`7e17dc4`) umgesetzt.
- **`[IMPLEMENTED v1.7-P2]`** — In Phase 2 (`81735d7` konsolidiert) umgesetzt.
- **`[IMPLEMENTED v1.7-P3]`** — In Phase 3 (`81735d7` konsolidiert) umgesetzt.
- **`[IMPLEMENTED v1.7-P4]`** — In Phase 4 (`92383dd`) umgesetzt.
- **`[IMPLEMENTED b4391ac]`** — Im Regressions-Fix-Commit `b4391ac` umgesetzt.
- **`[IMPLEMENTED Stufe 3]`** — In Stufe 3 (`v1.8-stage3`) umgesetzt.
- **`[IMPLEMENTED v1.9-p1]`** — In PRE-P5-Welle Paket 1 (`v1.9-p1`, `60f114f`) umgesetzt.
- **`[IMPLEMENTED v1.9-p1b]`** — In PRE-P5-Welle Paket 1B (`v1.9-p1b`) umgesetzt.
- **`[IMPLEMENTED v1.9-p1c]`** — In PRE-P5-Welle Paket 1C (`v1.9-p1c`) umgesetzt.
- **`[IMPLEMENTED v1.9-p2a]`** — In PRE-P5-Welle Paket 2A (`v1.9-p2a`, `0709695`) umgesetzt.
- **`[IMPLEMENTED v1.9-p2b]`** — In PRE-P5-Welle Paket 2B (`v1.9-p2b`, `5350570`) umgesetzt.
- **`[IMPLEMENTED P5a]`** — In Phase 5A (`P5a`, `1328dc2` + Hotfix `c79ea75`) umgesetzt.
- **`[IMPLEMENTED v1.9-ui]`** — In `v1.9-ui` (`d4562e4`: Glass/Bezel Tokens, Hauptmenü-Redesign, Waben-HUD, Kontrast-Fadenkreuz, `#tw-kill-feed`, Scope-Distanz, Bonus-MVP-Awards, KI-Steckbrief & Gag-Settings) umgesetzt.
- **`[OPEN DEBT]`** — Teilweise oder früher als erledigt markiert, aber im Code nachweislich noch offen (z. B. historisch `possession.js:879 updateAutonomousBots()`, in Stufe 3 aufgelöst).
- **`[PLANNED v1.9-ui-hf]` / `[PLANNED v1.9-dbg]` / `[PLANNED v1.9-audio]` / `[PLANNED v1.9-gfx1a]` / `[PLANNED v1.9-gfx1b]` / `[PLANNED v1.9-feel1]` / `[PLANNED v1.9-feel2]` / `[PLANNED v1.9-p3]` / `[PLANNED P5b]` / `[PLANNED P5c]` / `[PLANNED P5d]` / `[PLANNED v1.9-gfx2]` / `[PLANNED P7]`** — Beschlossen, wird phasenweise umgesetzt (`docs/ROADMAP_PROGRESS.md`).
- **`[DEFERRED P6]` / `[DEFERRED P8]`** — Bewusst zurückgestellt (eigene User-Review-Runde vor Start!).
- **`[SUPERSEDED by ...]`** — Bewusst durch eine neuere Entscheidung/Regel ersetzt; Ursprung bleibt dokumentiert.
- **`[NON-GOAL]`** — Explizit gestrichen, NICHT implementieren.

