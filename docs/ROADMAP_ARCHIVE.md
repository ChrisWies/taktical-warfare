# ROADMAP_ARCHIVE.md — ABGESCHLOSSENE PHASEN-CHECKLISTEN (ZERO-LOSS-ARCHIV)

> 100 % verlustfrei ausgelagerte Detail-Checklisten (`Phase 0` bis `P5a`).
> Aktive Übersicht, offene Phasen & Startprompt -> [`docs/ROADMAP_PROGRESS.md`](ROADMAP_PROGRESS.md).

---
### Phase 0 — Spec-Neubau & Multi-Chat-Gedächtnis (`DONE` · `c8cf593`)
- [x] `docs/specs/SPEC_INDEX.md`, `01A/01B/01C`-Split, `00`/`02`–`08` aktualisiert, `ROADMAP_PROGRESS.md` & `CHANGELOG.md` angelegt
- [x] *(Hinweis: Verlorene Detailtabellen aus `v1.4`/`v1.5` wurden in `v1.8-Spec` wieder vollständig hergestellt.)*

### Phase 1 — Determinismus, Config-Split, Audio-120 & Worker-Parität (`DONE` · `7e17dc4`)
- [x] `src/core/rng.js` (`mulberry32`/`sfc32`), `0` `Math.random()` in `src/gameplay/`
- [x] `FIXED_DT = 1/60` (`src/core/fixedStep.js`, `maxSubSteps = 4`)
- [x] `balanceConfig.js` 5er-Split + 24-LOC-Barrel
- [x] `STARTER_UNLOCKED_UNITS` inkl. `'mortar'`, `TEST_STARTING_SCRAP=9999` & Shop hinter `testerMode`/Bootcamp gekapselt
- [x] `6` v1.5 Audio-Keys in `AUDIO_REGISTRY` (`120` Keys; seit P4 `129`)
- [x] `chipEvaluatorCore.js` + `mapRevision` (echte Worker-Sync-Parität)

### Phase 2 — Bugfix-Welle A: Hex, Radar, Decals, Rauch, Explosionen, `CORE_WALL` & Zusatzfixes (`DONE` · `81735d7`)
- [x] `#1` Hex Testmodus Default (`hex_fortress` / `hex`), `#2` Hex-Radar + zentrierter `70m`-Viewport, `#3` Pause-Klick Jump
- [x] `#6` Boden-Decals waagerecht, `#9` Rauch-Decay (`sinkAfterSec - 2.0s`), `#14` Explosions-Skalierung, `#15` `TILE.WALL`-Decal vs. `CORE_WALL`-Ricochet
- [x] `stopFlowMusicVoices()`, `F11` Audio-Recovery, Testmodus `200×200`-Cap, Re-Entry-Sichtbarkeit, `interceptor_drone`-Flughöhe, `endless_survival` `4.0s`-Wave-Spawn

### Phase 3 — Bewegung, Kollision, Drohnen-Absturz & KI-Fix-Welle B (`DONE` · `81735d7` + Stufe 3)
- [x] `#4` Fahrzeuge drehen vor Fahrt (`22°/45°/0.35x`, `18°` `[SUPERSEDED]`), `#7` Stau-Erkennung nach Separation, `#8` Drohnen-Absturz + AoE
- [x] `#10` Delta-Animation (`>0.08 m/s`), `#11` Echter Kollisionsradius + 8-Punkt-Check, `#12` Mörser-Distanzband, `#13` Home-Aufladen bricht bei Beschuss ab *(Stufe 3: `RETREAT`/Prio-5 bleiben intakt)*
- [x] Standard-Chips im Chip-Editor sichtbar vorausgefüllt; Panzer & Mörser meiden Häuser/Innenräume
- [x] **`[IMPLEMENTED Stufe 3]` Entflechtung `possession.js` ↔ `botManager.js` (`DEBT-POSS`):** `updateAutonomousBots()` aus `src/gameplay/possession.js` entfernt (1534->690 Zeilen); `botManager.js` ist alleiniger KI-/Locomotion-Owner!

### Phase 4 — Spinnenbein-IK, Live-Fadenkreuz, Kampf-Feedback & Regressions-Fixes (`DONE` · `92383dd` + `b4391ac`)
- [x] `#5` Artikulierte Mehr-Gelenk-2-Bone-IK (`heavy_mortar_walker` 4 Beine, `leech` 6 Beine; **`mortar` bleibt 2-beinig!**)
- [x] `#16` Live-Ziel-Fadenkreuz + `B1–B5` Kampf-Feedback + `A6` `MUZZLE_FLASH_CONFIG` (`<=0.08s`) + `A7` hohles Panzerrohr + Epilepsie-Cap (`<=0.10s`/`<=1Hz`)
- [x] Fette Großbuchstaben-Typografie (`theme.css`), Live-Galerie (`18` Modelle im `9x2`-Grid ohne Scroll/Podest, Drohnen ohne Lichtkegel)
- [x] `9` neue Audio-Keys (`120 -> 129`), sichtbare drehende 3D-Mörsergranaten mit Rauchspur
- [x] `b4391ac`: `spotter_drone` mit `POINT_DEFENSE_LASER`, `DEFAULT_CHIP_CONFIGS` (`aegis`, `awacs_rover`, `juggernaut`, `siege_tank`), AI-Deadlock-/Groundings-/Drohnen-/Scope-/Season-/HUD-Fixes + `tests/phase4RegressionFixes.test.js`

### v1.8-Spec — Zero-Loss-Spezifikations-Konsolidierung (`DONE` · `3a313a5`, `docs/` only)
- [x] `ZERO_LOSS_SPEC_GOVERNANCE` in `SPEC_INDEX.md`, `00_SPEC_CORE_ARCHITECTURE.md` & `ROADMAP_PROGRESS.md` verankert
- [x] `BACKLOG_TRACEABILITY.md` erstellt (`DELTA v1.5`, `A1–K8`, `R1–R16`, `J7`, `Kritik #1–#20`, `Bugs #1–#16`)
- [x] `05` verlustfrei in `05A` + `05B` gesplittet (`14` Specs unter `docs/specs/`)
- [x] Alle Phase-0-Kürzungen aus Upload `00–08` + `d18567e` wiederhergestellt & mit `b4391ac` abgeglichen
- [x] Automatischer Zero-Loss-Audit (`verify_zero_loss.py`) — Ergebnis im Stufe-1-Bericht

### v1.9-p1 — PRE-P5-Welle Paket 1 (`DONE` · `60f114f`)
- [x] 6 offline `.woff2`-Fonts, `#05080d` deckender Grund unter Badges/HUD, globales `font-weight: 700; text-transform: uppercase;`
- [x] Chip-Editor: Zeilen-Hover-Tooltips, `SENSOR→BEDINGUNG→AKTION/FUNK`-Filter, `analyzeChipStack` `0` Fehler auf 17 Default-Chassis, `getChipErrorSolution`, LIFO `[X]`, `[? CHIP EXPLAIN]`
- [x] Live-Galerie `{ team }`, `hideSearchlightCone`, `hoverHeight: 0`, `Box3`-Auto-Framing, echte `muzzleAnchors[]`, Info-Karte
- [x] PvP `2–6 SPIELER` (9 Modi), Seed `[ZUFALL]`, Bot-Zähler in allen Szenarien, `[FELD LEEREN (ALLE BOTS)]`, `[F1]` Spickzettel, `tests/preP5Paket1.test.js` (`27` Suiten / `130/130 PASS`)

### v1.9-p1b — PRE-P5-Welle Paket 1B: UI, Audio, Galerie, 3D-Modelle & Menü-Überflug (`DONE` · `753ecfb`)
- [x] `#1` `settingsModal.js`: `saveManager.resetProfile(true, token)` (Doppelbestätigung repariert)
- [x] `#2` `ui.js`: Quests-Titel `QUESTS // TACTICAL_CONTRACTS` ohne Zähler-Suffix (`claimedCount` entfernt)
- [x] `#4` `combatHud.js`: `#tw-formation-hud` im Fluss oben in `.tw-hud-bl` über der Bot-Info verankert (mit `position:fixed`-Fallback)
- [x] `#10` `audioEngine.js`: `hasLiveMusicHandle()`, `resumeIfSuspended()` & `preloadSounds()` starten Musiklayer nach Unlock, Placeholder-Token-Race behoben, `stopVoice()` (inkl. `virtualHandle.stop()`) & `stopKey()` exportiert (`129 Keys` bewahrt)
- [x] `#11` `theme.css`: `.tw-start-screen` / `.tw-start-layout` / `.tw-start-hero` / `.tw-start-right-col` / `.tw-start-contracts-panel` / `.tw-start-footer` (`min-height: 0; overflow: hidden; flex-shrink: 0;`) halten `Reload sounds`-Zeile im Viewport
- [x] `#12` `chipEditor.js`: `resetBotChipsToDefaults(bot)` + `[STANDARD]`-Button (`#tw-chip-reset-defaults`) setzt alle Slots auf Chassis-Defaults zurück
- [x] `#13` `chipEditor.js` & `tooltipManager.js`: `data-tip-ignore="true"` auf `#tw-chip-explain-btn` & `[data-prio-info]`, kein natives `title` auf `?`, `tooltipManager.hide()` beim Öffnen
- [x] `#14` `chipEditor.js`: `mountHologramPreview()` mit `Box3`-Auto-Framing (`dist * 0.90`, `pitch = 0.24`), 4-Licht-Rig, `pixelRatio <= 1.5`, `hideSearchlightCone: true` & Echtzeit-`updateUnitAnimation()`
- [x] `#16` `unitBuilders.js` & `worldRenderer.js`: `muzzle_SMG` auf `-0.575`, `scout`-Muzzle `[0.28, 0.765, -0.754]`, `muzzleGeo.translate(0, 0, 0.30)`
- [x] `#17` `unitGalleryModal.js`: 2-Spalten-Layout (`270px minmax(0,1fr)`), links `2×9` Scroll-Strip, rechts große freie 3D-Bühne, `.tw-gallery-meta-card` + Teamfarben + Feuer-Button **unter** dem Canvas *(`9x2` oben + Overlay `[SUPERSEDED]`)*
- [x] `#18` `unitGalleryModal.js` & `main.js`: `pixelRatio <= 1.5`, `ResizeObserver`, zügige Anim/Drag/Zoom (`walkPhase * 8.0`, `0.015/0.012`, `*1.12/0.89`), `syncMuzzleFlashTransform()` nur bei `actionTimer > 0`, `worldRenderer.update(dt)` pausiert bei offener Galerie
- [x] `#20` `unitBuilders.js`: `mortar` `barrelPivot` nach vorn geneigt (`-0.62 rad`, Anker `(0.18, 0.58, 0.08)`, Welt-Muzzle `[0.18, 1.842, -0.495]`, Recoil `baseRotX + recoil * 0.9`)
- [x] `#21` `unitBuilders.js`: `engi` massiver Unterbau/Querachsen/Hüftkragen (`bodyPivot.y = 0.32`), `12` Ketten-Glieder/Seite + Stollenräder; `mole_sapper` `12` Ketten-Glieder/Seite + `trackConfig`; `mule` & `awacs_rover` Differential-Räder + Stollen
- [x] `#22` `unitGalleryModal.js`: Schuss-Sound aller `17` bewaffneten Einheiten nicht-loopend aus `getWeapon(defaultWeapons[0])?.audioKey` (`loop: false`), `CARGO_DRONE` unbewaffnet/stumm (`soundKey: null, hasWeapon: false`), `stopPreviewSound()` bei Wechsel/Schuss/Close
- [x] `#25` `playerController.js`, `main.js`, `ui.js`: `computeMenuFlyoverCameraPose()` umkreist zentriert die letzte gespielte (oder initiale) Arena im Hauptmenü (`abortBattle()` -> `setHangarMode(false)`)
- [x] `#26` `weapons.js`, `worldRenderer.js`, `playerController.js`: Mörser-Projektil trägt `team`; Flugspur-Beacon, Warnkreis & Spieler-Preview nutzen `getTeamColor(...)`
- [x] `tests/preP5Paket1b.test.js` (`28` Suiten / **`139/139 PASS, 0 fail`**) + `npm run build` OK + Zero-Loss-Audit

### v1.9-p1c — PRE-P5-Welle Paket 1C: Optik-, 3D- & UI-Nachschliff (`DONE` · `v1.9-p1c` lokal)
- [x] (1) Abgerundete Kettengehäuse (vorne/hinten rund statt rechteckig, `createRoundedTrackHousingGeometry`) + sauber tangential um die Rundung laufende, bündige Kettenglieder für **alle** Kettenfahrzeuge (`siege_tank` `18`, `engi` `12`, `mole_sapper` `12`; `engi`-Kettenglieder bündig ohne Luftspalt)
- [x] (2) `mole_sapper`-Bohrkegel (Nase) bündig ans Chassis angeschlossen (Buchse + Verbindungsflansch `tw_mole_drill_flange` + überlappender Antriebsring + `muzzle_mole_sapper` `[0, 0.40, -1.11]`)
- [x] (3) `juggernaut` Zwillings-Minigun: linke Minigun ebenfalls drehbar (`leftBarrelPivot`, `minigunBarrelPivotLeft`) + zweiter `muzzleAnchor` (`muzzle_juggernaut_L` vor `muzzle_juggernaut_R`, Vorschau & Spiel, gegenläufige Rotation, DPS unverändert `12/16/1`)
- [x] (4) Sniper (`ghost`): Gewehr vor dem Schuss weich an die Schulter anlegen (`±1.08 rad`, Mündung `~1.15m`, Lauf waagerecht) und danach wieder absenken (`botManager.js`, `playerController.js`, `weapons.js`, `unitGalleryModal.js`)
- [x] (5) Mörser-Warnkreis kombiniert: äußerer Ring dauerhaft in **Teamfarbe** + innerer pulsierender (`<=1Hz`) **roter** (`#ff1744`) Einschlag-Ring während der letzten `impactWarnSec = 1.2s` *(früher `0.5s` `[SUPERSEDED]`)* im bestehenden `glowPool.eventMarkers`-Pool
- [x] (6) Chip-Editor: bei gewählter Prioritätszeile nur noch Kategorien mit einfügbaren Chips (`CHIP_CATEGORY_ORDER`, max. `1` `AKTION` + `1` `FUNK`; leer -> keine Kategorie bis `[X]` löscht) + **`Alle`-Button entfernt**; Hauptmenü: Kasten `LIVE-3D-HANGAR · TROPHY_CABINET`, Status-Badge `LIVE-ARENA-ÜBERFLUG // EINSATZBEREIT`, `[Strg+E · F4 Umwelt]` & `v1.5`-Badge entfernt
- [x] `tests/preP5Paket1c.test.js` (`29` Suiten / **`145/145 PASS, 0 fail`**) + `npm run build` OK + Zero-Loss-Audit

### v1.9-p2a — PRE-P5-Welle Paket 2A: Gameplay-Kernfixes (`DONE` · `0709695`)
- [x] `#3` Endloswelle (`endless_survival`) repariert: `waveIntermissionSec: 0` + eigener Branch ohne Durchfall zu `VICTORY`, `MODE_WAVE_CLEARED` & `MODE_EXTRACT_PROMPT` + `#tw-extract-push-modal` (`EXTRACT` -> `MODE_MATCH_ENDED`/`VICTORY`, `PUSH` -> weiter); Geschwister-Fix `horde_bastion` `INTERMISSION`-Guard gegen sofortige `W2..W5 -> VICTORY`-Kaskade
- [x] `#6` Drohnen-LMB-Direktsprung im normalen Spielmodus (laufend & pausiert, alle Modi): `!isTest`/`!isPaused`-Gates in `main.js` entfernt, `pickDroneAimedOwnBot()` (Direkttreffer vor Winkelkegel, Boden + eigene Drohnen), `getCameraRay()`/`getPointerRay()`, `setDroneMode(false, { targetBotId })` setzt `fire` zurück & setzt Kampf fort
- [x] `#23` Spieler-Mörser-Zielbegrenzung: `isPointInsidePlayableArena`, `getMortarSurfaceY`, `clampMortarTargetToArena` (rect/hex inkl. `hexVoidMask`, 22-Schritt-Binärsuche, Hausdächer `CEILING_Y = 3.0` treffbar, Unterseiten-Blockade erhalten, kein Zielen über Außenwand / in die Luft) in `weapons.js` + `playerController.js`
- [x] `#24` Auto-Reload bei leerem Magazin + vorhandener Reserve für **Spieler und alle KI-Bots (inkl. `scout`)**: `maybeAutoReload()` + `burstRemaining`-Clamp in `weapons.js`, proaktives `startReload()` in `botManager.js`, `'weapon_reload_start'` nur für Spieler-Bot; manuelles `[R]` & `EMERGENCY_PISTOL`-Fallback (`0/0`) bleiben erhalten
- [x] `tests/preP5Paket2a.test.js` (`30` Suiten / **`149/149 PASS, 0 fail`**) + `npm run build` OK + Zero-Loss-Audit

### v1.9-p2b — PRE-P5-Welle Paket 2B: Home-Zone, KI, Kampf-Logik & Abstandshaltung (`DONE` · `v1.9-p2b lokal`)
- [x] `#8` Home-Regen-Reset & Anti-Jo-Jo-Hysterese (`botManager.js`, `possession.js`, `HOME_ZONE_CONFIG`): ungestört auf **`>=95% HP` & `>=80% Ammo`** aufladen (ersetzt `80%`-Exit `[SUPERSEDED]`), `resetHomeRechargeState()` löscht `isRechargingAtHome` + `RETREAT` + veraltetes `A_RETREAT`-Intent sauber, erst bei erneutem Unterschreiten der echten Regel-Schwelle zurückziehen
- [x] `#9` / `#15` Symmetrische große Blau- & Rot-Home-Zonen ("Spielfeld", `main.js`, `mazeGenerator.js`, `arenaRegistry.js`, `spawnUtils.js`, `worldRenderer.js`, `minimap.js`, `botManager.js`): Spieler-Regeneration & Munitionsauffüllung, `pickDeepHomeSlot()` gegen Stau am Rand; **kein `b.homePos`-Spawnpunkt-Regen** für Missions-/Patrouillen-/Wellen-Gegner (nur echte `arena.startZone` / aktive `arena.enemyHomeZone`!), **`computeHomeSafety()` (`hitRecently <= 3.0s`) blockiert `rechargeBotAtHome()` selbst** (`0 HP/s` unter Beschuss für KI & Spieler!)
- [x] `#5` Engstellen-Ausweichmanöver (`getUnitYieldPriority`, `findCorridorYieldSpot` — z. B. Ägis mit Schild vs. Scout in schmalem Gang) + **globale Stuck-/Umweg-Erkennung an Wänden für alle Bots & alle Aktionen** (`navigateToGoal`, `blockedCells` in `aiWorker.js:directBFS`, 3-Stufen-Fenster `0.55s` inkl. `siege_tank` in Home-Zone & Rückweg)
- [x] `#7` KI-Dauerfeuer (MG/SMG-Magazinleerung bei freier Sicht) — **Option A beschlossen** (`AI_AUTOFIRE_CONFIG`: KI-MG/SMG/MINIGUN/COAX_MG/FLAMETHROWER/AUTO_CANNON feuern Magazin im Dauerfeuer leer mit moderater KI-Streuung `spread`, damit `60-HP`-Scouts nicht sofort in `0,4s` fallen)
- [x] `#19` Ägis-Schild-Haltbarkeit — **`150` Schild-HP beschlossen** (`AEGIS_SHIELD_CONFIG`, EMP `3x`, `RAILGUN`-Split, bricht sichtbar mit 16 Funken/`shield_hit`/`window_break`, `aegisGlowMesh`/`aegisRimMeshes` versteckt, normale IQ-Chips überspringen `A_SHIELD` sofort auch innerhalb `0.6s`-Hysterese, lädt nach `10s` Feld / `2s` Home `2.5x` wieder auf)
- [x] `#28` Ketten-/Rad-Projektion & Crowd-Separation (`CROWD_SEPARATION_CONFIG`): signierte `forwardSpeed` / `dot(deltaPos, forward)` (rückwärts beim Wegdrücken = Ketten rückwärts, seitlich = still), Speed-Cap (`<=1.15×` Chassis-Speed), `dt`-skalierter `push` (statt fix `0.28 m/Tick`), massengewichtetes Ausweichen (`pushTotal = Math.min(pushLimit, overlap) * wA/wB`) + tangentialer Rechts-Ausweichfluss (`0.45`) & Vorfahrtsregel
- [x] **`#29` Kampf-Abstands-Haltung / `ENGAGEMENT_RANGE_CONFIG` (`G1/G2`-Kern vorgezogen aus P5, `chipEvaluatorCore.js:resolveEngagementRange`):** ersetzt hartcodiertes `nearestEnemyDist > 3.5` durch rollenabhängige Stopp-/Nachrück-Abstände inkl. `hasLos && hasClearFireLine` & `+2.5m` Hysterese (`ghost` `min(0.90*max,34m)`, Standard `0.82*max`, `aegis` `7–10m`, `juggernaut` `9–12m`/`7–8m` Flamer, Panzer `14–20m`, Drohnen `14–20m`, Nahkämpfer `3.5–5.5m`; respektiert `A_FLANK`/`A_RETREAT`/`A_COVER`/`S_OPTIMAL_RANGE`/`S_OBJECTIVE`/Spielerbefehle, Worker-Sync-Parität via `holdingEngagementRange`)
- [x] `tests/preP5Paket2b.test.js` (`31` Suiten / **`156/156 PASS, 0 fail`**) + `npm run build` OK + Zero-Loss-Audit

### P5a — Kern-Pacing, Chip-Laufzeit-Executoren, `DOME_SHIELD` & Kampffeld-Fluss (`DONE` · `P5a` lokal)
- [x] **`P5A-CHIP-EXEC` (`src/gameplay/botChipExecutors.js`):** Fokus-Modul außerhalb `botManager.js`, `main.js` übergibt `sapperSystem` & `wreckSystem` neben `itemsSystem` an `botManager.update()`. Verdrahtet deterministisch (`simRng`, `0` `Math.random`) `23` Chips (`EXECUTOR_CHIP_IDS`): `A_COVER`, `A_PEEK`, `A_INTERACT`, `A_FLANK`, `A_MINE`, `A_GRENADE`, `A_TAUNT`, `A_SMOKE_COVER`, `A_PLACE_MINE`, `A_TOW_OR_ESCORT`, `A_DOME_SHIELD`, `A_BURROW`, `A_PLANT_C4`, `A_BURROW_MINE`, `A_SAPPER_DETONATE`, `A_GROUND_SLAM` (ohne Doppel-DMG), `A_RECOVER_CORE`, `A_TOW_ALLY`, `F_REPORT`, `F_REQUEST`, `F_SYNC`, `F_DISTRESS_BEACON`, `F_REQUEST_SUPPLY` (`CORE_EVENTS.COMMAND_QUICK_CHAT`).
- [x] **`DOME_SHIELD`-Ausbau & Schutz-KI (`01A` §7.5, `04` §7):** `durationSec=8.0` (`6.0` in `RAIN_HEAVY`/`ION_STORM`), `hp=300`, `coreHp=50`, `oneWayAlliedOut=true`, `+50%` Energie-/HP-Drain bei Regen, `<=0.85 Hz` Puls, Farbstufen-/Ring-Status (`updateDomeShieldVisual`); KI-Schutz-Rückzug (`findProtectiveDomeTarget`: `<50% HP`, `<=15m`, max `4` Bots/Glocke, sauberer `_retreatDomeId`-Reset).
- [x] **TTK-Uplift (`01A` §7.1, `03` §3):** uniform `+50%` Basis-HP auf allen `17` Kampf-Chassis (`CARGO_DRONE_CONFIG.hp = 60` unverändert), `COVER_PROTECTION_CONFIG` (`lowWallDamageMult: 0.72`) inkl. `playerController.js` `bot.isCrouching = isCrouching`.
- [x] **Post-Switch `UPLINK_COOLDOWN_SEC = 7.0` (`03` §3, `Kritik #9`):** Nach manuellem Wechsel inkl. Drohnen-LMB-Sprung (ausgenommen `EMERGENCY_EJECT`, `REBOOT`, initialer Spawn, `test_mode`), in `exportState`/`importState` & HUD (`UPLINK CD: Xs`).
- [x] **`TAB`-Taktik-Visier Solo-Zeitlupe (`03` §5):** `commandPost.getSimulationTimeScale(netMode)` (`0.20x` Solo, `1.0x` Online/Multiplayer, `0.0x` Ceasefire).
- [x] **`RANGE_KEEPING_BASE`-Rest, `WEAPON_RANGE_CONFIG.applyToBots=true`, `K4` & `G9` (`04` §5):** `deadbandHalfM: 1.5`, `ringMin/ringMax`, `rangeOverride: true` (`S_OPTIMAL_RANGE` unberührt), `K4` `C_NO_ENEMY` -> `nearestWreckPos ?? nearestLootPos ?? objectivePos`, `G9` `isDoorwayCell` + `aiDoorwayYieldSec: 1.2`.
- [x] **`Kritik #7` `UI_DIRTY_FLAG_THROTTLE` (`src/ui/uiDirtyThrottle.js`, `00` §4):** `18 Hz` (`targetHz: 18`) `dirty`-Flag-Coalescing in `ui.js` & `combatHud.js`.
- [x] **`Kritik #10` Anti-Autobattler-Balance (`ANTI_AUTOBATTLER_CONFIG`):** `playerDamageMult: 1.0`, `allyAiDamageMult: 0.85`, `enemyAiDamageMult: 0.55`, `aiDoorwayYieldSec: 1.2`.
- [x] **`P5A-BATTLEFIELD-FLOW`:** Rauch-`LOS`-Block (`SMOKE_CONFIG.losBlockDurationSec=7.0`, Nahbereich `<=1.5m` frei); `2–3` (`3–4` groß) intakte `TILE.WINDOW`/Gebäude via Sub-RNG `winRng`; `allowBreakableSightline: true` (**Guardrail `voxelDdaWeapons.test.js:100` unberührt**); `window_break`/`crate_break` mit `(x, z)`; `buildMine()` Default `showContours = true`.
- [x] **Pad-Split (`TILE.MED_PAD` vs. `TILE.RESUPPLY`):** `TILE.RESUPPLY` = reines Munitions-Pad (`+50%` Ammo, Slot `11` = Gold-Amber-Patrone, **Guardrail `voxelDdaWeapons.test.js:121` unberührt**); neues **`TILE.MED_PAD=24`** (`getMedPadTexture()`, alle `16` `ATLAS_SLOTS` bewahrt, `buckets.medPad`, `#00e676`, `+20%` HP alle `4.0s` nach `>3.0s` unbeschossen, `1–2` symmetrisch via `medRng` & `bunker_courtyard`).
- [x] **Opportunistisches KI-Item-/`MED_PAD`-Aufsammeln (`findOpportunisticPickupTarget`):** `<=14m` direkte `LOS` (Rauch blockt), `<75% HP`/`<65% Ammo` oder `!isFiring` + Nutzen, blockiert bei Prio-5/`WAIT`/`HALTEN`.
- [x] `tests/phase5aCorePacingAndFlow.test.js` (`32` Suiten / **`164/164 PASS, 0 fail`**) + `npm run build` OK + Zero-Loss-Audit + ZIP-Hygiene (`TACTICAL_WARFARE_p5a.zip` & `TACTICAL_WARFARE_SPECS_p5a.zip`).

### v1.9-ui — Sci-Fi Glass/Bezel UI-Design-Tokens, Hauptmenü-Redesign, Waben-HUD, Kill-Feed & Gag-UI (`DONE` · lokal)
- [x] Globale Design-Tokens in `src/ui/theme.css` (`0` FPS-Verlust): abgeschrägte dunkle Glas-Panels (`clip-path`/SVG, `backdrop-filter: blur(8px)`), feine `1px`-Stahl-Bezel & Eck-Details, glühender Primär-CTA (`#38bdf8`)
- [x] Hauptmenü im Referenz-Stil (`08_SPEC` §10, Branding bleibt **`TACTICAL WARFARE`**): Top-Pill-Statusbar (`SCRAP` gold, `POWER-SCORE` blau, `BRACKET`, `RATING`), 5 matte Stahl-Buttons mit Linien-Icons + Untertiteln, schlanke Fußleiste; `#tw-menu-testmode`, `[LIVE-GALERIE]`, `Arena-Duell [VORSCHAU]` & Quests erhalten
- [x] **Hauptmenü-Hintergrund wählbar:** Live-Arena-Überflug (Default) ↔ 3D-Hangar (`worldRenderer.setHangarMode(true/false)`)
- [x] **Waben-Munitions-HUD (`v1.9-plan2`, rechts unten):** 3er-Hex-Cluster (Haupt-Wabe Magazin + 6-Segment-Hex-Rand + Reload-Sweep; obere Neben-Wabe Reserve; seitliche/untere Neben-Wabe Waffe & Slots `1–3`)
- [x] **Kontrast-Fadenkreuz & Hitmarker (`v1.9-plan2`, kein blasses Weiß/Cyan!):** `2.5–3×` größer (`36–44px`), `3px` Balkenstärke + `2px` `#05080d`-Außenkontur, 6 SVG-Presets (`#39FF14`/`#FF1744`/`#FF6D00`/`#FFD600`, Panzer `#FFB300`+`#00E676`), Hitmarker (`<=0.10s`: `#FFD600`/`#2979FF`/`#FF6D00`/`#FF1744` Doppel-X)
- [x] **Waben-Formations-HUD (`v1.9-plan2`):** `#tw-formation-hud` als `64–72px` Bienenwabe mit Spieler zentral + allen Bot-Markern in **Sechseck-/Wabenform** (keine runden Punkte)
- [x] **Kompakter Taktik-Kill-Feed (`#tw-kill-feed`, `v1.9-plan4`):** Oben rechts, max `4` Zeilen, `4.5s` Fade, Comic-Badges (`HEADSHOT`/`OVERKILL`), gedrosselt via `UI_DIRTY_FLAG_THROTTLE`
- [x] **Sniper-Scope Entfernungsanzeige (`v1.9-plan5`, `STADIUM-GAGS-UI`):** Digitale Distanz (`m`) im Scope-HUD via `computeCrosshairTarget()`
- [x] **Witzige Bonus-MVP-Awards (`v1.9-plan5`, `mvpPodium.js`):** `1–2` Zusatz-Badges unter den 3 Haupt-Titeln (*Schrottplatz-König*, *Architekt des Chaos*, *Pazifist wider Willen*, *Maulwurf-Schreck*)
- [x] **KI-Steckbrief beim `.squad.json`/`.bot.json`-Import (`v1.9-plan5`, `06` §9):** Erstellername, W/L-Bilanz (falls vorhanden), bevorzugtes Terrain/Wetter, auto-berechneter Aggressions-Wert aus Chip-Verteilung
- [x] **Settings-Gag-Steuerung (`v1.9-plan5`, `settingsModal.js`):** `1` Hauptschalter `Gags & Stadion-Deko` (`gameplay.stadiumGagsEnabled: true`, **entkoppelt vom Grafik-Preset!**) + `3` Einzel-Audio-Toggles (`audio.gagReverseBeep`/`gagElevatorMusic`/`gagHomeQuietZone`, alle Default `AN`)
- [x] `tests/v19UiRedesign.test.js` (`33` Suiten / **`175/175 PASS, 0 fail`**) + `npm run build` OK + Zero-Loss-Audit + ZIP-Hygiene (`TACTICAL_WARFARE_v1.9-ui.zip` & `TACTICAL_WARFARE_SPECS_v1.9-ui.zip`).
