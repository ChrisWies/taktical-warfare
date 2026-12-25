# BUILD_STATUS.md — TACTICAL WARFARE (IST: `v1.9-p1` / Basis `3f327ab` `v1.8-stage3`)

- **Code-Stand (`HEAD` Basis)**: `3f327ab` (`v1.8-stage3`) + **`v1.9-p1` (PRE-P5-Welle Paket 1, lokal committed, Push wartet auf OK)** (`package.json`: `1.4.0`, **`54` JS-Dateien in `src/`**, **`6` Offline-`.woff2`-Fonts in `public/fonts/`**).
- **Spec-Stand**: **`v1.9-p1` (Zero-Loss-Spec-Sync abgeschlossen)** — **`14` verlustfreie Modul-Specs** in `docs/specs/` (inkl. `05A/05B`-Split, `BACKLOG_TRACEABILITY.md`, `ZERO_LOSS_SPEC_GOVERNANCE`), plus `ROADMAP_PROGRESS.md`, `CHANGELOG.md` & `BUILD_STATUS.md`.
- **Nächster Schritt**: **Pre-P5 Pakete 2–4**, danach **Phase 5** (Pacing/TTK, `0.20x` Zeitlupe, `FREE_LOOK`, `H+1..4`-Formationen, `HITZONE_CONFIG`).
- **Test-Suiten (`tests/` = **`27` Dateien**)**: **`130/130 PASS, 0 fail`** (`tests/preP5Paket1.test.js` als 27. Suite ergänzt; `vite build: OK`, alle 6 `.woff2`-Dateien in `dist/fonts/`).
- **Audio-Registry (`src/config/uiAudioConfig.js`)**: **`129` offizielle Keys** (`114` Kern + `6` v1.5 + `9` Phase-4).
- **Contract**: Alle Laufzeitmodule (inkl. `src/core/rng.js`) exportieren `init(ctx?)`, `update(dt, ctx?)`, `exportState()`, `importState(s)`, `dispose()`.

## Aktive Feature-Flags & ehrliche technische Schulden (`v1.9-p1`)
| Bereich | Status im Code (`v1.9-p1`) | Geplante Bereinigung |
|---|---|---|
| `HITZONE_CONFIG.enabled` | `false` (nicht in `weapons.js` aktiv) | Phase 5 (`E1–E3/E5`, ohne `E4`) |
| `WEAPON_RANGE_CONFIG.applyToBots` | `false` | Phase 5 (Abgleich mit `RANGE_KEEPING_BASE`) |
| `TEST_STARTING_SCRAP` & `workshopView.js` | **✅ Erledigt in Phase 1 (`7e17dc4`)** — hinter `testerMode`/`testerUnlockAll` & Bootcamp-Gate gekapselt | — |
| `STARTER_UNLOCKED_UNITS` | **✅ Erledigt in Phase 1 (`7e17dc4`)** — 5 Starter inkl. `mortar` | — |
| `AUDIO_REGISTRY` vs. `audioEngine.js` | **✅ Erledigt in P1 (`120`) + P4 (`129`)** — `129` offizielle Keys in `uiAudioConfig.js` (Header in Stufe 3 aktualisiert) | — |
| `aiWorker.js` ↔ `botManager.js` | **✅ Erledigt in Phase 1 (`7e17dc4`)** — `chipEvaluatorCore.js` + `mapRevision` (+ Stufe-3-Worker-Parität für `uninitializedBots`) | — |
| `main.js` Loop & `Math.random()` | **✅ Erledigt in Phase 1 (`7e17dc4`)** — `FIXED_DT=1/60` (`maxSubSteps=4`) + `src/core/rng.js` (`0` `Math.random()` in `src/gameplay/`) | — |
| `balanceConfig.js` 5er-Split | **✅ Erledigt in Phase 1 (`7e17dc4`)** — 24-LOC-Barrel + 5 Sub-Configs | — |
| `possession.js` ↔ `botManager.js` (`DEBT-POSS`) | **✅ Erledigt in Stufe 3** — `updateAutonomousBots()` entfernt (`possession.js` 1534->690 Zeilen); `botManager.js` alleiniger KI-/Locomotion-Owner | — |
| `unitGalleryModal.js` (`CARGO_DRONE` HP & Audio + `v1.9-p1` Overhaul) | **✅ Erledigt in Stufe 3 + `v1.9-p1`** — `60` HP, `18` valide `soundKeys`, `{ team }`-Fix, `hideSearchlightCone`, `hoverHeight:0`, `Box3`-Auto-Framing, echte `muzzleAnchors[]` inkl. Doppelrohr-Wechsel, erweiterte Info-Karte | — |
| `chipEditor.js` (`v1.9-p1` Paket 1) | **✅ Erledigt in `v1.9-p1`** — Zeilen-Hover-Tooltips, `SENSOR→BEDINGUNG→AKTION/FUNK`-Filter, `analyzeChipStack` 0 Fehler auf 17 Default-Chassis, `getChipErrorSolution`, LIFO `[X]`, `[? CHIP EXPLAIN]` Platzhalter | Vollst. 62-Chip-Guide später |
| `juggernaut` `DEFAULT_CHIP_CONFIGS` | **✅ Erledigt in Stufe 3** — P5 `A_OVERLOAD` (`<15%`, `<=6m`, `1.5s`-Laufzeit-Executor) -> P4 `A_RETREAT` (`<30%`) -> P3 `A_GROUND_SLAM` -> P2 `A_FIRE` -> P1 `A_MOVE` | — |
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

## Artefakte
- **Aktuelles Projekt-ZIP (Repo-Root):** `TACTICAL_WARFARE_v1.9-p1.zip` (vollständiges Projekt inkl. `public/fonts/*.woff2` & aktualisierter Zero-Loss-Specs, ohne `.git/`, `node_modules/`, `dist/`, ältere `*.zip`).
- **Aktuelles Spec-Backup-ZIP (Repo-Root):** `TACTICAL_WARFARE_SPECS_v1.9-p1.zip` (enthält alle `14` Zero-Loss-Specs unter `docs/specs/` + `docs/ROADMAP_PROGRESS.md`, `docs/BUILD_STATUS.md`, `docs/CHANGELOG.md`).
- **Vorherige Archive (Repo-Root):** `TACTICAL_WARFARE_v1.8-stage3.zip`, `TACTICAL_WARFARE_SPECS_v1.8-stage3.zip`, `TACTICAL_WARFARE_SPECS_v1.8-zero-loss.zip`, `TACTICAL_WARFARE_v1.7-phase4.zip`, `TACTICAL_WARFARE_v1.6-mortar-ballistics.zip`.
- **Specs & Dokumentation:** `docs/specs/` (**`14` Dateien**, Einstieg: `docs/specs/SPEC_INDEX.md`, Traceability: `docs/specs/BACKLOG_TRACEABILITY.md`), `docs/ROADMAP_PROGRESS.md`, `docs/CHANGELOG.md`.
