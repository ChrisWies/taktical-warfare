# BUILD_STATUS.md — TACTICAL WARFARE (IST: `b4391ac` / `v1.8-spec-consolidation`)

- **Code-Stand (`HEAD`)**: `b4391ac` (`v1.7-phase4` + AI-/Groundings-/Drohnen-/Scope-/HUD-Regressions-Fixes; `package.json`: `1.4.0`, **`54` JS-Dateien in `src/`**).
- **Spec-Stand**: **`v1.8-spec-consolidation` (`DONE`, gepusht)** — **`14` verlustfreie Modul-Specs** in `docs/specs/` (inkl. `05A/05B`-Split, `BACKLOG_TRACEABILITY.md`, `ZERO_LOSS_SPEC_GOVERNANCE`), plus `ROADMAP_PROGRESS.md`, `CHANGELOG.md` & `BUILD_STATUS.md`.
- **Nächster Schritt**: **Stufe 2** (isoliertes Pre-Phase-0-Source-ZIP vs. `b4391ac` Code-Audit im frischen Chat) -> danach **Stufe 3 / Phase 5**.
- **Test-Suiten (`tests/` = **`25` Dateien**)**: **In Stufe 1 bewusst NICHT neu ausgeführt / nichts kompiliert** (User-Vorgabe). Letzter dokumentierter Stand vor `b4391ac` war `103/103 PASS, 0 fail` (`vite build: OK`); `b4391ac` ergänzte `tests/phase4RegressionFixes.test.js` als 25. Suite.
- **Audio-Registry (`src/config/uiAudioConfig.js`)**: **`129` offizielle Keys** (`114` Kern + `6` v1.5 + `9` Phase-4).
- **Contract**: Alle Laufzeitmodule (inkl. `src/core/rng.js`) exportieren `init(ctx?)`, `update(dt, ctx?)`, `exportState()`, `importState(s)`, `dispose()`.

## Aktive Feature-Flags & ehrliche technische Schulden (`b4391ac`)
| Bereich | Status im Code (`b4391ac`) | Geplante Bereinigung |
|---|---|---|
| `HITZONE_CONFIG.enabled` | `false` (nicht in `weapons.js` aktiv) | Phase 5 (`E1–E3/E5`, ohne `E4`) |
| `WEAPON_RANGE_CONFIG.applyToBots` | `false` | Phase 5 (Abgleich mit `RANGE_KEEPING_BASE`) |
| `TEST_STARTING_SCRAP` & `workshopView.js` | **✅ Erledigt in Phase 1 (`7e17dc4`)** — hinter `testerMode`/`testerUnlockAll` & Bootcamp-Gate gekapselt | — |
| `STARTER_UNLOCKED_UNITS` | **✅ Erledigt in Phase 1 (`7e17dc4`)** — 5 Starter inkl. `mortar` | — |
| `AUDIO_REGISTRY` vs. `audioEngine.js` | **✅ Erledigt in P1 (`120`) + P4 (`129`)** — `129` offizielle Keys in `uiAudioConfig.js` | — |
| `aiWorker.js` ↔ `botManager.js` | **✅ Erledigt in Phase 1 (`7e17dc4`)** — `chipEvaluatorCore.js` + `mapRevision` | — |
| `main.js` Loop & `Math.random()` | **✅ Erledigt in Phase 1 (`7e17dc4`)** — `FIXED_DT=1/60` (`maxSubSteps=4`) + `src/core/rng.js` (`0` `Math.random()` in `src/gameplay/`) | — |
| `balanceConfig.js` 5er-Split | **✅ Erledigt in Phase 1 (`7e17dc4`)** — 24-LOC-Barrel + 5 Sub-Configs | — |
| **`possession.js` ↔ `botManager.js`** | **`[OPEN DEBT]`** — **`updateAutonomousBots(dt)` existiert noch in `src/gameplay/possession.js:879` (Aufruf `:1444`)!** | Stufe 3 / Phase 5 (final entflechten) |
| `spotter_drone` / `unitGalleryModal` Dummy-HP | `spotter_drone` trägt seit `b4391ac` `POINT_DEFENSE_LASER`; `unitGalleryModal.js:33` zeigt `CARGO_DRONE` HP `180` statt `60` | Stufe-2-Code-Audit prüfen |
| `juggernaut` `DEFAULT_CHIP_CONFIGS` | Prio 5 `A_OVERLOAD` (`<20%`) liegt vor Prio 2 `A_RETREAT` (`<18%`) | Stufe-2-Audit / Phase 5 prüfen |
| `src/net/*` WebRTC-Transport | **Noch nicht implementiert** (nur UI-Skelett + `CommandFrame`) | Phase 8 (`DEFERRED`) |
| Große Dateien | `worldRenderer`, `unitBuilders`, `ui`, `chipEditor` | Optional später splitten |

## Verifizierte Regressions-Guardrails
- **Fehlende Imports in `main.js`:** Nach größeren Edits immer Node-Import-Smoke + `vite build` fahren (`b081585`).
- **`DEFEATED`-Lockout nach Match-Ende:** `loadArenaById` muss `possessionController.resetSlots()` rufen; Test-Respawn von `TEAM_BLUE` braucht `clearDefeated(0)`.
- **Spawns in/hinter Wänden oder Hex-Void:** Immer `spawnUtils` (`computeReachableMask` + `isSpawnSpotClear` mit vollem `CHASSIS_STATS[id].radius`).
- **Boden-/Wand-Decals:** `solidPool.decals` braucht `bulletHoleTexture` (`alphaTest > 0`) & `#ffffff` Tint; `spawnDecal` immer mit 1 Objekt aufrufen; Normalwände erhalten Einschusslöcher, nur `TILE.CORE_WALL` reflektiert (`skipDecal:true`).
- **Hit-Flash-Farbrückfall:** `updateUnitAnimation` muss `mats.vestHex` / `mats.highlightHex` / `mats.visorHex` wiederherstellen.
- **PointerLock-Pause-Fehltrigger:** Programmatisches Schließen immer via `playerController.releasePointerLockProgrammatically()`.
- **50x50-Generator-Bounds:** `arenaGenerator.test.js` prüft `3..5` Blöcke & `10..15` `LOW_WALL` für `size=50` (Groß-Arenen erst ab `width >= 90`; Testmodus-Cap `200×200`).
- **Zero-Loss-Regel (`SPEC_INDEX.md` §2.1):** Nie wieder IDs/Tabellen/Semantiken bei Spec-Updates weglassen!
- **Alle User-Bugs `#1`–`#16`:** Vollständig zugeordnet in `docs/specs/BACKLOG_TRACEABILITY.md` (alle `#1`–`#16` `[IMPLEMENTED v1.7-P2..P4]`).

## Artefakte
- **Spec-Backup-ZIP (Repo-Root):** `TACTICAL_WARFARE_SPECS_v1.8-zero-loss.zip` (enthält alle `14` Zero-Loss-Specs unter `docs/specs/` + `docs/ROADMAP_PROGRESS.md`, `docs/BUILD_STATUS.md`, `docs/CHANGELOG.md`).
- **Letztes Build-ZIP (Repo-Root):** `TACTICAL_WARFARE_v1.7-phase4.zip` *(daneben älteres `TACTICAL_WARFARE_v1.6-mortar-ballistics.zip` im Repo-Root).*
- **Specs & Dokumentation:** `docs/specs/` (**`14` Dateien**, Einstieg: `docs/specs/SPEC_INDEX.md`, Traceability: `docs/specs/BACKLOG_TRACEABILITY.md`), `docs/ROADMAP_PROGRESS.md`, `docs/CHANGELOG.md`.
