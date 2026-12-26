# BUILD_STATUS.md — TACTICAL WARFARE (IST: `v1.9-p1c` / Basis `746b765` `v1.9-p1b`)

- **Code-Stand (`HEAD` Basis)**: `746b765` (`v1.9-p1b`) + **`v1.9-p1c` (PRE-P5-Welle Paket 1C, `c492f66` auf `main`)** (`package.json`: `1.4.0`, **`54` JS-Dateien in `src/`**, **`6` Offline-`.woff2`-Fonts in `public/fonts/`**).
- **Spec-Stand**: **`v1.9-p1c` (Zero-Loss-Spec-Sync abgeschlossen)** — **`14` verlustfreie Modul-Specs** in `docs/specs/` (inkl. `05A/05B`-Split, `BACKLOG_TRACEABILITY.md`, `ZERO_LOSS_SPEC_GOVERNANCE`), plus `ROADMAP_PROGRESS.md`, `CHANGELOG.md` & `BUILD_STATUS.md`.
- **Nächster Schritt**: **`v1.9-p2a`** (Endloswelle `#3`, Drohnen-LMB `#6` + Pause-Aim, Mörser-Zielgrenzen `#23`, Auto-Reload `#24` inkl. KI/Scout), dann **`v1.9-p2b`** (Home-Zonen, globale Wand-Umwege, `#7 Option A`, `#19 150 Schild-HP`, `#28` Ketten-Projektion & Crowd-Separation), **`v1.9-ui`** (Sci-Fi Glass/Bezel Design-Tokens + Hauptmenü-Redesign im Referenz-Look, `TACTICAL WARFARE`, wählbarer Arena-/Hangar-Hintergrund), **`v1.9-audio`** (`SPATIAL_AUDIO_CONFIG`: Hörkreise Ego/Drohne, `StereoPanner`, Distanz-`lowpass`, SFX-Budget, Ducking), **`v1.9-gfx1`** (Notebook-sicher: `ENHANCED`, `detailLevel: 0|1`, prozedurale Bot-Details/Edge-Wear, Wetter-Sprites, `D1–D4`, Live-Preset-Wechsel), **`v1.9-p3`**, **Phase 5** (Pacing/TTK, `0.20x` Zeitlupe, `FREE_LOOK`, `H+1..4`-Formationen, `HITZONE_CONFIG`), danach **`v1.9-gfx2`** (`HIGH`/`ULTRA`: `detailLevel: 2`, `IBL/PMREM`, God-Rays, PBR-Roughness, echte Schatten, `SpotLight`s auf `ULTRA`, Outline-Toggle Default `AUS` auf `HIGH`/`ULTRA`, Epilepsie-capped Bloom).
- **Test-Suiten (`tests/` = **`29` Dateien**)**: **`145/145 PASS, 0 fail`** (`tests/preP5Paket1c.test.js` als 29. Suite ergänzt; `vite build: OK`, alle 6 `.woff2`-Dateien in `dist/fonts/`).
- **Audio-Registry (`src/config/uiAudioConfig.js`)**: **`129` offizielle Keys** (`114` Kern + `6` v1.5 + `9` Phase-4).
- **Contract**: Alle Laufzeitmodule (inkl. `src/core/rng.js`) exportieren `init(ctx?)`, `update(dt, ctx?)`, `exportState()`, `importState(s)`, `dispose()`.

## Aktive Feature-Flags & ehrliche technische Schulden (`v1.9-p1c`)
| Bereich | Status im Code (`v1.9-p1c`) | Geplante Bereinigung |
|---|---|---|
| `HITZONE_CONFIG.enabled` | `false` (nicht in `weapons.js` aktiv) | Phase 5 (`E1–E3/E5`, ohne `E4`) |
| `WEAPON_RANGE_CONFIG.applyToBots` | `false` | Phase 5 (Abgleich mit `RANGE_KEEPING_BASE`) |
| `TEST_STARTING_SCRAP` & `workshopView.js` | **✅ Erledigt in Phase 1 (`7e17dc4`)** — hinter `testerMode`/`testerUnlockAll` & Bootcamp-Gate gekapselt | — |
| `STARTER_UNLOCKED_UNITS` | **✅ Erledigt in Phase 1 (`7e17dc4`)** — 5 Starter inkl. `mortar` | — |
| `AUDIO_REGISTRY` vs. `audioEngine.js` | **✅ Erledigt in P1 (`120`) + P4 (`129`) + `v1.9-p1b`** — `129` offizielle Keys, `stopVoice()` (inkl. `virtualHandle`)/`stopKey()`, Music-Unlock- & Token-Race-Fix | — |
| `aiWorker.js` ↔ `botManager.js` | **✅ Erledigt in Phase 1 (`7e17dc4`)** — `chipEvaluatorCore.js` + `mapRevision` (+ Stufe-3-Worker-Parität für `uninitializedBots`) | — |
| `main.js` Loop & `Math.random()` | **✅ Erledigt in Phase 1 (`7e17dc4`)** — `FIXED_DT=1/60` (`maxSubSteps=4`) + `src/core/rng.js` (`0` `Math.random()` in `src/gameplay/`) | — |
| `balanceConfig.js` 5er-Split | **✅ Erledigt in Phase 1 (`7e17dc4`)** — 24-LOC-Barrel + 5 Sub-Configs | — |
| `possession.js` ↔ `botManager.js` (`DEBT-POSS`) | **✅ Erledigt in Stufe 3** — `updateAutonomousBots()` entfernt (`possession.js` 1534->690 Zeilen); `botManager.js` alleiniger KI-/Locomotion-Owner | — |
| `unitGalleryModal.js` (`CARGO_DRONE` HP & Audio + `v1.9-p1`/`p1b`/`p1c`) | **✅ Erledigt in Stufe 3 + `v1.9-p1..p1c`** — `60` HP, `2×9` links + große freie Bühne + Info unten, `17` nicht-loopende Waffen-Sounds (`CARGO_DRONE` stumm/`soundKey:null`), `stopPreviewSound()`, `pixelRatio<=1.5`, `ResizeObserver`, Hintergrund-Pause, `juggernaut` Zwillings-Flash & `ghost` Schulter-Anschlag | — |
| `chipEditor.js` (`v1.9-p1`/`p1b`/`p1c`) | **✅ Erledigt in `v1.9-p1..p1c`** — Zeilen-Hover-Tooltips, `SENSOR→BEDINGUNG→AKTION/FUNK`-Filter, `analyzeChipStack` 0 Fehler auf 17 Default-Chassis, `getChipErrorSolution`, LIFO `[X]`, `[STANDARD]`-Reset, `data-tip-ignore` auf `?`, `Box3`-animierte Preview, `[? CHIP EXPLAIN]` Platzhalter, nur einfügbare Kategorien (kein `ALLE`, max. `1` `AKTION` + `1` `FUNK`) | Vollst. 62-Chip-Guide in `v1.9-p3` |
| `juggernaut` `DEFAULT_CHIP_CONFIGS` | **✅ Erledigt in Stufe 3** — P5 `A_OVERLOAD` (`<15%`, `<=6m`, `1.5s`-Laufzeit-Executor) -> P4 `A_RETREAT` (`<30%`) -> P3 `A_GROUND_SLAM` -> P2 `A_FIRE` -> P1 `A_MOVE` | — |
| `endless_survival` / Drohnen-LMB / Mörser-Aim / Auto-Reload | Offen (User-Tests vor `v1.9-p2a`) | **`v1.9-p2a` (`NEXT`)** |
| Home-Zonen / Engstellen / KI-Dauerfeuer / Ägis-Schild-HP | Offen (User-Tests vor `v1.9-p2b`) | **`v1.9-p2b`** |
| `src/net/*` WebRTC-Transport | **Noch nicht implementiert** (nur UI-Skelett `2–6 SPIELER` mit 9 Modi + `CommandFrame`) | Phase 8 (`DEFERRED`) |
| Große Dateien | `worldRenderer`, `unitBuilders`, `ui`, `chipEditor` | Optional später splitten |

## Verifizierte Regressions-Guardrails
- **Fehlende Imports in `main.js`:** Nach größeren Edits immer Node-Import-Smoke + `vite build` fahren (`b081585`).
- **`DEFEATED`-Lockout nach Match-Ende / `clearField()`:** `loadArenaById` muss `possessionController.resetSlots()` rufen; Test-Respawn von `TEAM_BLUE` braucht `clearDefeated(0)`; `clearField()` schaltet zuerst `setDroneMode(true)` und ruft `clearDefeated(0)` + `setSpectatorMode(true, 0)`.
- **Spawns in/hinter Wänden oder Hex-Void:** Immer `spawnUtils` (`computeReachableMask` + `isSpawnSpotClear` mit vollem `CHASSIS_STATS[id].radius`).
- **Boden-/Wand-Decals:** `solidPool.decals` braucht `bulletHoleTexture` (`alphaTest > 0`) & `#ffffff` Tint; `spawnDecal` immer mit 1 Objekt aufrufen; Normalwände erhalten Einschusslöcher, nur `TILE.CORE_WALL` reflektiert (`skipDecal:true`).
- **Hit-Flash-Farbrückfall:** `updateUnitAnimation` muss `mats.vestHex` / `mats.highlightHex` / `mats.visorHex` wiederherstellen.
- **PointerLock-Pause-Fehltrigger:** Programmatisches Schließen immer via `playerController.releasePointerLockProgrammatically()`.
- **50x50-Generator-Bounds:** `arenaGenerator.test.js` prüft `3..5` Blöcke & `10..15` `LOW_WALL` für `size=50` (Groß-Arenen erst ab `width >= 90`; Testmodus-Cap `200×200`).
- **Zero-Loss-Regel (`SPEC_INDEX.md` §2.1):** Nie wieder IDs/Tabellen/Semantiken bei Spec-Updates weglassen!
- **Alle User-Bugs `#1`–`#16`:** Vollständig zugeordnet in `docs/specs/BACKLOG_TRACEABILITY.md` (alle `#1`–`#16` `[IMPLEMENTED v1.7-P2..P4]` / `Bug #4` & `#13` zusätzlich Stufe 3).
- **`v1.9-p1b` Guardrails (`tests/preP5Paket1b.test.js`):** `settingsModal.js` ruft `resetProfile(true, token)`; `audioEngine` Header `129 Keys` + `virtualHandle.stop()` entfernt Voice aus Bucket; `unitGalleryModal.js` darf keine loopenden Audio-Keys für bewaffnete Einheiten verwenden (`CARGO_DRONE` `soundKey: null`) & enthält keine veralteten Token aus `stage3AuditFixes.test.js:421` / `preP5Paket1.test.js:274-277`; `worldRenderer.setHangarMode(...)` bleibt als API bestehen (auch wenn `abortBattle()` `setHangarMode(false)` ruft); `mortar` bleibt 2-beinig mit forward-tilt (`rotation.x < 0`) & `z < 0` Muzzle; `engi` & `mole_sapper` je `12` Ketten-Glieder/Seite + `trackConfig`.
- **`v1.9-p1c` Guardrails (`tests/preP5Paket1c.test.js`):** `siege_tank` (`18`), `engi` (`12`), `mole_sapper` (`12`) je `2` `tw_track_housing` (`isRoundedTrackHousing: true`), `r - cleatHalfThick <= housingRadius`, Halbkreis-Tangenten `rotX > 0` (hinten) / `> Math.PI` (vorne); `mole_sapper` hat `tw_mole_drill_flange` bündig an `tw_mole_drill_cone` (`muzzle_mole_sapper` `[0, 0.40, -1.11]`); `juggernaut` registriert `muzzle_juggernaut_L` **vor** `muzzle_juggernaut_R` (`minigunBarrelPivot` `+Z`, `minigunBarrelPivotLeft` `-Z`, `MINIGUN` `12/16/1` unverändert); `ghost` hebt Lauf waagerecht auf `y > 1.15m` (`±1.08 rad`) und senkt wieder ab; `impactWarnSec = 1.2s` mit äußerem Teamfarb-Ring + innerem `#ff1744`-Ring (`< 0.84 * baseR`, `<= 1 Hz`); Chip-Editor ohne `ALLE` / max. `1` `AKTION` + `1` `FUNK` / `0` Tabs wenn voll; Hauptmenü ohne `LIVE-3D-HANGAR · TROPHY_CABINET`, `LIVE-ARENA-ÜBERFLUG // EINSATZBEREIT`, `[Strg+E · F4 Umwelt]` & `>v1.5<`.

## Artefakte
- **Aktuelles Projekt-ZIP (Repo-Root):** `TACTICAL_WARFARE_v1.9-p1c.zip` (vollständiges Projekt inkl. `public/fonts/*.woff2` & aktualisierter Zero-Loss-Specs, ohne `.git/`, `node_modules/`, `dist/`, ältere `*.zip`).
- **Aktuelles Spec-Backup-ZIP (Repo-Root):** `TACTICAL_WARFARE_SPECS_v1.9-p1c.zip` (enthält alle `14` Zero-Loss-Specs unter `docs/specs/` + `docs/ROADMAP_PROGRESS.md`, `docs/BUILD_STATUS.md`, `docs/CHANGELOG.md`).
- **Vorherige Archive (Repo-Root):** `TACTICAL_WARFARE_v1.9-p1b.zip`, `TACTICAL_WARFARE_SPECS_v1.9-p1b.zip`, `TACTICAL_WARFARE_v1.9-p1.zip`, `TACTICAL_WARFARE_SPECS_v1.9-p1.zip`, `TACTICAL_WARFARE_v1.8-stage3.zip`, `TACTICAL_WARFARE_SPECS_v1.8-stage3.zip`, `TACTICAL_WARFARE_SPECS_v1.8-zero-loss.zip`, `TACTICAL_WARFARE_v1.7-phase4.zip`, `TACTICAL_WARFARE_v1.6-mortar-ballistics.zip`.
- **Specs & Dokumentation:** `docs/specs/` (**`14` Dateien**, Einstieg: `docs/specs/SPEC_INDEX.md`, Traceability: `docs/specs/BACKLOG_TRACEABILITY.md`), `docs/ROADMAP_PROGRESS.md`, `docs/CHANGELOG.md`.
