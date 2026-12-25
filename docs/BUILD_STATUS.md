# BUILD_STATUS.md — TACTICAL WARFARE (IST: `v1.7-phase4` — Phase 0–4 DONE)

- **Code-Stand**: `v1.7-phase4` (`package.json`: `1.4.0` — `54` JS-Dateien in `src/`, konsolidiert aus `TACTICAL_WARFARE_v1.7-phase3.zip` + Phase 4 + Juggernaut-/AWACS-/Aegis-KI-Fix).
- **Spec-Stand**: **Phase 0–4 abgeschlossen** — `12` konsolidierte Modul-Specs in `docs/specs/`, plus `ROADMAP_PROGRESS.md` & `CHANGELOG.md`.
- **Nächste Phase**: **Phase 5** (`Pacing, TTK, Steuerung, Trefferzonen, KI-Polish & Formationen`, empfohlen: Standard / Flash) — siehe `docs/ROADMAP_PROGRESS.md`.
- **Test-Suiten (`tests/` = 24 Dateien)**: **`103/103 PASS, 0 fail`** (`node --test`), `vite build`: **OK**.
- **Contract**: Alle Laufzeitmodule (inkl. `src/core/rng.js`) exportieren `init(ctx?)`, `update(dt, ctx?)`, `exportState()`, `importState(s)`, `dispose()`.

## Aktive Feature-Flags & technische Schulden (Ehrlichkeits-Check)
| Bereich | Status im Code (`7e17dc4`) | Geplante Bereinigung |
|---|---|---|
| `HITZONE_CONFIG.enabled` | `false` (nicht in `weapons.js` aktiv) | Phase 5 (`E1–E3/E5`, ohne `E4`) |
| `WEAPON_RANGE_CONFIG.applyToBots` | `false` | Phase 5 (Abgleich mit `RANGE_KEEPING_BASE`) |
| `TEST_STARTING_SCRAP` & `workshopView.js` | **✅ Erledigt in Phase 1 (`7e17dc4`)** — hinter `testerMode`/`testerUnlockAll` & Bootcamp-Gate gekapselt | — |
| `STARTER_UNLOCKED_UNITS` | **✅ Erledigt in Phase 1 (`7e17dc4`)** — 5 Starter inkl. `mortar` | — |
| `AUDIO_REGISTRY` vs. `audioEngine.js` | **✅ Erledigt in Phase 1 (`7e17dc4`)** — 120 offizielle Keys, `PAKET_B_AUDIO_ENTRIES` entfernt | — |
| `aiWorker.js` ↔ `botManager.js` | **✅ Erledigt in Phase 1 (`7e17dc4`)** — `chipEvaluatorCore.js` + `mapRevision` + schlanke Worker-Imports | — |
| `main.js` Loop & `Math.random()` | **✅ Erledigt in Phase 1 (`7e17dc4`)** — `FIXED_DT=1/60` (`maxSubSteps=4`) + `src/core/rng.js` (`0` `Math.random()` in `src/gameplay/`) | — |
| `balanceConfig.js` 5er-Split | **✅ Erledigt in Phase 1 (`7e17dc4`)** — 24-LOC-Barrel + 5 Sub-Configs (100 % Export-Parität) | — |
| `possession.js` ↔ `botManager.js` | Doppelte KI (`updateAutonomousBots` noch in `possession.js`) | Phase 3 (entflechten) |
| `src/net/*` WebRTC-Transport | **Noch nicht implementiert** (nur UI-Skelett + `CommandFrame`) | Phase 8 (`DEFERRED`) |
| Große verbleibende Dateien | `worldRenderer` `3196`, `unitBuilders` `3071`, `ui` `2795`, `chipEditor` `2614` LOC | Optional später splitten |

## Verifizierte Regressions-Guardrails & offene Bug-Fix-Items
- **Fehlende Imports in `main.js`:** Nach größeren Edits immer Node-Import-Smoke + `vite build` fahren (`b081585`).
- **`DEFEATED`-Lockout nach Match-Ende:** `loadArenaById` muss `possessionController.resetSlots()` rufen; Test-Respawn von `TEAM_BLUE` braucht `clearDefeated(0)`.
- **Spawns in/hinter Wänden oder Hex-Void:** Immer `spawnUtils` (`computeReachableMask` + `isSpawnSpotClear` mit vollem `CHASSIS_STATS[id].radius`).
- **Schwarze Block-Decals / senkrechte Boden-Decals:** `solidPool.decals` braucht `bulletHoleTexture` (`alphaTest > 0`) & `#ffffff` Tint; Bug **#6** (`spawnDecal` 3-Arg-Aufruf in `worldRenderer.js:2294,2306`) wird in **Phase 2** gefixt.
- **Hit-Flash-Farbrückfall:** `updateUnitAnimation` muss `mats.vestHex` / `mats.highlightHex` / `mats.visorHex` wiederherstellen.
- **PointerLock-Pause-Fehltrigger:** Programmatisches Schließen immer via `playerController.releasePointerLockProgrammatically()`.
- **50x50-Generator-Bounds:** `arenaGenerator.test.js` prüft `3..5` Blöcke & `10..15` `LOW_WALL` für `size=50` (Groß-Arenen erst ab `width >= 90`).
- **Offene User-Bugs `#1`–`#16`:** Vollständig zugeordnet in `docs/ROADMAP_PROGRESS.md` (Phase 2: `#1,#2,#3,#6,#9,#14,#15` · Phase 3: `#4,#7,#8,#10,#11,#12,#13` · Phase 4: `#5,#16`).

## Artefakte
- **Letztes Build-ZIP (Repo-Root):** `TACTICAL_WARFARE_v1.7-phase1.zip` (inkl. aller 12 aktuellen `docs/specs/*.md`, `ROADMAP_PROGRESS.md`, `CHANGELOG.md`, `BUILD_STATUS.md`).
- **Specs & Dokumentation:** `docs/specs/` (12 Dateien, Einstieg: `docs/specs/SPEC_INDEX.md`), `docs/ROADMAP_PROGRESS.md`, `docs/CHANGELOG.md`.
