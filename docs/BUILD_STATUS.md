# BUILD_STATUS.md — TACTICAL WARFARE (IST: `v1.6-mortar-ballistics` + Phase 0 Specs)

- **Code-Stand**: Commit `d18567e` (`v1.6-mortar-ballistics`, `package.json`: `1.4.0` — `46` JS-Dateien in `src/`, **~39.245 LOC**).
- **Spec-Stand**: **Phase 0 abgeschlossen** — `12` konsolidierte Modul-Specs in `docs/specs/` (`SPEC_INDEX.md`, `00`, `01A`, `01B`, `01C`, `02`–`08`), plus `ROADMAP_PROGRESS.md` & `CHANGELOG.md`.
- **Nächste Phase**: **Phase 1** (`Determinismus, Config-Split, Audio-120 & Worker-Parität`, empfohlen: Pro / High) — siehe `docs/ROADMAP_PROGRESS.md`.
- **Test-Suiten (`tests/` = 22 Dateien)**: In einer frischen Umgebung ohne `node_modules/` erst `npm install` ausführen, damit die 13 `three`-abhängigen Suiten laufen (ohne `node_modules/`: 35/48 Subtests PASS, 13 `ERR_MODULE_NOT_FOUND: three`).
- **Contract**: Alle Laufzeitmodule exportieren `init(ctx?)`, `update(dt, ctx?)`, `exportState()`, `importState(s)`, `dispose()`.

## Aktive Feature-Flags & bekannte `v1.6`-Schulden (Ehrlichkeits-Check)
| Bereich | Status im Code (`d18567e`) | Geplante Bereinigung |
|---|---|---|
| `HITZONE_CONFIG.enabled` | `false` (nicht in `weapons.js` aktiv) | Phase 5 (`E1–E3/E5`, ohne `E4`) |
| `WEAPON_RANGE_CONFIG.applyToBots` | `false` | Phase 5 (Abgleich mit `RANGE_KEEPING_BASE`) |
| `TEST_STARTING_SCRAP` | `9999` (`// TODO: TEST_OVERRIDE`) + offener Shop in `workshopView.js` | Phase 1 (hinter `testerMode` kapseln) |
| `STARTER_UNLOCKED_UNITS` | `['scout','hunter','aegis','mule']` (4) vs. `STARTER_BOTS` (5 inkl. `mortar`) | Phase 1 (angleichen) |
| `AUDIO_REGISTRY` vs. `audioEngine.js` | `114` Registry + `6` v1.5 Keys (`PAKET_B_AUDIO_ENTRIES`) | Phase 1 (`120` Keys vereinen + Test updaten) |
| `aiWorker.js` ↔ `botManager.js` | Worker-Pfad überspringt `resolveActionGoal`/Lead/Env-Reflex/Overclock/`holdFire`; kein `mapRevision` | Phase 1 (`chipEvaluatorCore.js` + `mapRevision`) |
| `main.js` Loop & `Math.random()` | Variabler `rAF`-`dt` statt `FIXED_DT=1/60`; `Math.random()` in `src/gameplay/` | Phase 1 (`rng.js` + Akkumulator) |
| `possession.js` ↔ `botManager.js` | Doppelte KI (`updateAutonomousBots` noch in `possession.js`) | Phase 3 (entflechten) |
| `src/net/*` WebRTC-Transport | **Noch nicht implementiert** (nur UI-Skelett + `CommandFrame`) | Phase 8 (`DEFERRED`) |
| `balanceConfig.js` / Große Dateien | `balanceConfig` `2144`, `worldRenderer` `3196`, `unitBuilders` `3071`, `ui` `2795`, `chipEditor` `2614` LOC | `balanceConfig` 5er-Split in Phase 1 |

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
- **Letztes Build-ZIP (Repo-Root):** `TACTICAL_WARFARE_v1.6-mortar-ballistics.zip` (`d18567e`).
- **Specs & Dokumentation:** `docs/specs/` (12 Dateien, Einstieg: `docs/specs/SPEC_INDEX.md`), `docs/ROADMAP_PROGRESS.md`, `docs/CHANGELOG.md`.
