# ROADMAP_PROGRESS.md — LEBENDER PHASEN-TRACKER (TACTICAL WARFARE v1.7-P4 -> v1.8 Zero-Loss Spec -> P5+)

> **So startest du jeden neuen Chat:**
> *„Lies `docs/ROADMAP_PROGRESS.md` und `docs/specs/SPEC_INDEX.md` und setze die nächste `NEXT`-Phase um.“*

## Pflicht-Protokoll am Ende jeder Phase (inkl. `ZERO_LOSS_SPEC_GOVERNANCE`)
Bevor eine Phase von `NEXT` auf `DONE` gestellt wird:
1. Betroffene Modul-Specs in `docs/specs/` **verlustfrei** gemäß `SPEC_INDEX.md` §2.1 (`ZERO_LOSS_SPEC_GOVERNANCE`) aktualisieren (`[PLANNED Px]` -> `[IMPLEMENTED ...]`; gestrichene/ersetzte Punkte mit `[NON-GOAL]`/`[SUPERSEDED]` dokumentieren, **nichts stillschweigend kürzen!**).
2. `docs/specs/BACKLOG_TRACEABILITY.md` aktualisieren (Status & Hinweis pro ID).
3. Hier in `docs/ROADMAP_PROGRESS.md` alle Aufgaben ehrlich abhaken (`[OPEN DEBT]` falls teilweise offen), Commit-Hash eintragen, nächste Phase auf `NEXT` setzen.
4. Neuen Abschnitt in `docs/CHANGELOG.md` ergänzen (`Added` / `Changed` / `Fixed` / `Removed`).
5. `docs/BUILD_STATUS.md` aktualisieren (Testanzahl, Build-Status, Feature-Flags, Schulden, Guardrails).
6. Automatisches Zero-Loss-Audit prüfen (0 unerklärte Verluste); in Implementierungsphasen zusätzlich `npm test && npm run build` ausführen und erst nach Freigabe committen/pushen.

---

## Phasen-Übersicht

| Phase | Titel | Status | Empf. Gemini-Modus | Specs zum Laden (max. 2–3) | Commit |
|---|---|---|---|---|---|
| **Phase 0** | Spec-Konsolidierung (`v1.6` IST + `v1.7` Plan), `01A/01B/01C`-Split, `SPEC_INDEX`, `ROADMAP_PROGRESS`, `CHANGELOG`, `BUILD_STATUS` | **`DONE`** *(später in `v1.8` verlustfrei ergänzt)* | Pro / High | — | `c8cf593` |
| **Phase 1** | Determinismus (`rng.js`, `FIXED_DT=1/60`), `balanceConfig.js` 5er-Split, Audio-`120`, Worker-Parität + `mapRevision`, `testerMode`-Gate | **`DONE`** | **Pro / High Reasoning** | `00`, `01C`, `04` | `7e17dc4` |
| **Phase 2** | Bugfix-Welle A: Hex Testmodus (#1), Hex-Radar zentriert (#2), Pause-Klick Jump (#3), Boden-Decals (#6), Rauch-Decay (#9), Explosions-Skalierung (#14), `TILE.WALL`-Decal vs. `CORE_WALL`-Ricochet (#15) + Audio-Einzelmelodie/F11, `200×200`-Cap, Re-Entry, `interceptor_drone`-Flughöhe, `endless_survival`-Wellen | **`DONE`** | Standard / Flash | `02`, `05A` | `81735d7` |
| **Phase 3** | Bewegung & KI-Fix-Welle B: Fahrzeuge drehen erst (#4: `22°/45°/0.35x`, `18°` `[SUPERSEDED]`), Bot-Stau (#7), Drohnen-Absturz + AoE (#8), Bewegung nur bei echtem Delta (#10), echter Kollisionsradius (#11), Mörser-Distanzband (#12), Home-Aufladen bricht bei Beschuss ab (#13), Standard-Chips in Prioritätsfeldern, Panzer/Mörser meiden Häuser *(`DEBT-POSS` in **Stufe 3** final gelöst!)* | **`DONE`** | **Pro / High Reasoning** | `03`, `04` | `81735d7` |
| **Phase 4** | Spinnenbein-IK (#5: `heavy_mortar_walker`, `leech` — `mortar` bleibt 2-beinig!), Live-Ziel-Fadenkreuz (#16), Kampf-Feedback (`B1–B5`), `A6` `MUZZLE_FLASH_CONFIG`, `A7` hohles Panzerrohr, Epilepsie-Cap (`<=0.10s`/`<=1Hz`), fette Großbuchstaben-Typografie, Live-Galerie (`18` Modelle im `9x2`-Grid ohne Podest/Scroll), Audio-`129`, 3D-Mörsergranaten mit Rauchspur + `b4391ac`-Regressions-Fixes | **`DONE`** | Standard / Flash | `07`, `08` | `92383dd` + `b4391ac` |
| **v1.8-Spec** | **Stufe 1 Zero-Loss-Spec-Konsolidierung** (`docs/` only, kein Build): Verlustfreie Zusammenführung aller Alt-Specs (`00–08`, `d18567e`, `DELTA v1.5`, `A1–K8`, `Kritik #1–#20`), `05 -> 05A/05B`-Split, `BACKLOG_TRACEABILITY.md`, `ZERO_LOSS_SPEC_GOVERNANCE`, `b4391ac`-Abgleich (`129` Audio-Keys, `25` Tests, `DEFAULT_CHIP_CONFIGS`, `spotter_drone`), ehrlicher `[OPEN DEBT]`-Status + Backup-ZIP | **`DONE`** | **Pro / High Reasoning** | `SPEC_INDEX`, `BACKLOG_TRACEABILITY` | `3a313a5` |
| **Stufe 3** | **Code-Fixes, `DEBT-POSS`-Entflechtung & Zero-Loss-Spec-Sync**: `MODE_WAVE_SPAWN`-Listener, B2/B5 (`player:hit`/`combat:miss`/`notifyDamaged`), Bug #13 Fix, `heavy_mortar_walker` `resolveMortarDeploy`/`rangeMultiplier=1.9`, `juggernaut` `A_OVERLOAD` + widerspruchsfreie Chips, `unitGalleryModal` (`60` HP, `18` valide Keys), `checkLineOfSight`/`blocksLos`, `crashingDrones` Safety, Hygiene, `botManager.js` alleiniger KI-Owner, `tests/stage3AuditFixes.test.js` (`26` Suiten / `124/124 PASS`), Zero-Loss-Spec-Sync | **`DONE`** | **Pro / High Reasoning** | `00`, `01B`, `01C`, `02`, `03`, `04`, `05A`, `06` | `v1.8-stage3` (`3f327ab`) |
| **v1.9-p1** | **PRE-P5-Welle Paket 1 (UI, Fonts, Chip-Editor, Galerie & Test-UX)**: 6 offline `.woff2`-Fonts + global fett/GROSSBUCHSTABEN (`theme.css`), `#05080d` deckender Grund unter Badges/HUD, Chip-Editor (Zeilen-Hover-Tooltips, `SENSOR→BEDINGUNG→AKTION/FUNK`-Filter, `analyzeChipStack` 0 Fehler auf 17 Default-Chassis, `getChipErrorSolution`, LIFO `[X]`, `[? CHIP EXPLAIN]`), Live-Galerie (`{ team }`-Fix, `hideSearchlightCone`, `hoverHeight:0`, `Box3`-Auto-Framing, Live-Anim, echte `muzzleAnchors[]`, Info-Karte), PvP `2–6 SPIELER` (9 Modi), Seed `[ZUFALL]`, Bot-Zähler in allen Szenarien, Testmodus `[FELD LEEREN (ALLE BOTS)]`, `[F1]` Spickzettel, `tests/preP5Paket1.test.js` (`27` Suiten / `130/130 PASS`) | **`DONE`** | Standard / Flash | `05A`, `05B`, `06`, `07`, `08` | lokal (`v1.9-p1`, Push offen) |
| **Phase 5** | Pacing/TTK (`+40–60%` HP), Uplink-CD (`6–8s`), `TAB` **`0.20x` Zeitlupe**, `FREE_LOOK` (`AltLeft`), Kontext-Radial/Ping, `G8` Go-Code vs. Persistenz, `G5/G6` Formationen (**`H+1..4`** — konfliktfrei zu `F+1..4` Flanke!) + Formations-Radar-Ring (`~72×72px`), `G7` Rundradar-Statusfarben, `HITZONE_CONFIG` (ohne `E4`), `battleScars`, `G1/G2` (`rangeOverride:true`) + `K4`, `A5` (3 Granat-Typen), `A8` (Einschlag-Blitz `<=0.10s`), `C1` (Turm-Pitch/Motor-Vorlauf), `C5`, `K8` (`TAB` 1–5 + `G9` Tür-Audit), `Kritik #7` (`dirty`-Flags) & `#10` (Anti-Autobattler) | **`NEXT`** | Standard / Flash | `01A`, `03`, `04` | — |
| **Phase 7** *(aktiv nach P5!)* | Bot-Upgrades (`J1/J3–J8`, ohne `J2`, harte Caps: `Speed <= +15%`, `HP <= +25%`, `Armor <= -35%`, `PS <= +200`/Bot), Werkstatt-UI (`J6`), Save-Migration (`botUpgrades`), 3-Säulen-Release-Fokus + Missionen `H1`, `H3` (Torzyklus in `simDt`!), `H5` (Endboss ohne Chip-Logik) + Option Bootcamp `20–30` Level | `PENDING` | Standard / Flash | `01A`, `06`, `05A` | — |
| **Phase 6** | Zerstörbare Deckung (`F2–F7`, ohne `F8`), **`F1` (`A_DUCK`/`C_DUCKING`, 62→64 Chips)**, **`F5` Apparaturen-VFX**, **`F6` Gebäude `<=3.5m`**, atomare `arenaGridMutation`, `4x4m` Spatial Hash Grid, A*-Heuristik, `replayRecorder` `Float32Array`-Ringbuffer | **`DEFERRED`** | Pro / High Reasoning | `01B`, `02`, `04` | — |
| **Phase 8** | WebRTC-Stern-Multiplayer (`1+5`, binäre Deltas, STUN/TURN, Client-Side Prediction, `H6` Koop-Boss), **`K6` `NEUTRAL_HOSTILE` voll**, **`K7` `BUILDING_CONFIG`/`BUILDING_PREFAB_CONFIG`**, **`K8` Turm-Tür**, Editor-Baukasten (`I1–I5`), Kampffeld-Atmosphäre (`D1–D4`, `K2/K3/K5`), `H2/H4` | **`DEFERRED`** | Pro / High (Net) · Flash (Editor/Deko) | `00`, `05B`, `06`, `07` | — |

---

## Fertiger Startprompt für deinen nächsten Implementierungs-Chat (Phase 5)
> *„Lies `docs/ROADMAP_PROGRESS.md`, `docs/specs/SPEC_INDEX.md`, `docs/specs/01A_SPEC_UNITS_WEAPONS_COMBAT.md`, `docs/specs/03_SPEC_GAMEPLAY_POSSESSION.md` und `docs/specs/04_SPEC_CHIPS_AI_WORKER.md` und setze **Phase 5** vollständig um (`H+1..4` Formationen konfliktfrei zu `F+1..4` Flanke, `0.20x` Zeitlupe, `FREE_LOOK`, `HITZONE_CONFIG`, `ZERO_LOSS_SPEC_GOVERNANCE`-Update in `docs/`, `npm test`, `npm run build` und Commit nach Freigabe).“*

---

## Detail-Checklisten pro Phase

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

### Phase 5 — Pacing, TTK, Steuerung, Trefferzonen & KI-Polish (`NEXT`)
- [x] **`[IMPLEMENTED Stufe 3]`** `DEBT-POSS`: `possession.js:879 updateAutonomousBots()` sauber in `botManager.js` entflochten
- [ ] TTK-Uplift (`+40–60%` Basis-HP + Deckungsschutz) & `UPLINK_COOLDOWN_SEC=6..8s` (ohne `EMERGENCY_EJECT` & `test_mode`)
- [ ] `TAB`-Visier im Solo-Modus auf **`0.20x` Zeitlupe** umstellen
- [ ] `G4` `FREE_LOOK` auf `AltLeft` (`cameraYaw` vs `bodyYaw`) + kontextsensitives Ping-/Radial-Menü (`Kritik #11`)
- [ ] `G8` Go-Code (`8.0s` Einmal-Impuls) vs. persistente Direktbefehle; `G5/G6` Formation-Lock & Formationen auf **`H+1..4`** *(konfliktfrei zu `F+1..4` Flanke!)*: Halbrund-/Kreis-/Linie-/Keil-Squads, Toggle + Formations-Radar-Ring (`~72×72px`)
- [ ] `G7` Rundradar-Bot-Statusfarben (grün/rot/gelb/blau, Colorblind-Formen, `1x/s`-Update)
- [ ] `K8` `TAB`-Visier Trupp-Auswahl (`1–5` Einheiten + Formation) & `G9` Tür-Engpass-Spezial-Audit
- [ ] `HITZONE_CONFIG` aktivieren (`enabled=true`, `head 1.5x/+0.5s Stun`, `legs 0.75x/-30% Slow`, `arms 0.6x`, `back 1.25x`; **ohne `E4`!**) + `battleScars` (max `3` bei `dmg >= 20`)
- [ ] `G1/G2` `RANGE_KEEPING_BASE` (`±1.5m` Hysterese, `rangeOverride:true`-Flag, `S_OPTIMAL_RANGE` unberührt) + `K4` Search & Secure (`C_NO_ENEMY`) + `WEAPON_RANGE_CONFIG.applyToBots` prüfen
- [ ] `A5` `MORTAR_PROJECTILE_VISUAL` (3 Granat-Typen: Standard/Schwer/Leucht + Flash `<=0.10s`), `A8` Einschlag-Blitz (`<=0.10s`), `C1` Turm-Pitch/Motor-Vorlauf, `C5` Sim→Renderer-Vertrag
- [ ] `Kritik #7` `dirty`-Flag-Regel (`15–20 Hz`) für `eventBus`-UI-Listener & `Kritik #10` Anti-Autobattler-Balance

### Phase 7 — Bot-Upgrades & 3-Säulen-Release-Feinschliff (`PENDING` nach P5)
- [ ] `BOT_UPGRADE_CONFIG` (`J1/J3–J8`, **ohne `J2`**) — 10 Attribute aus `01A` §7.2 mit harten Caps (`Speed <= +15%`, `HP <= +25%`, `Armor <= -35%`, `PS <= +200`/Bot, Boss ausgeschlossen, `50%` Respec, Attribut-Caching)
- [ ] Werkstatt-Attribut-Panel (`J6`), Power-Score/Bracket-Integration & Save-Migration (`botUpgrades`)
- [ ] 3-Säulen-Release-Fokus schärfen (Bootcamp, Solo/Squad, Survival) + Missions-Elemente `H1`, `H3` (Torzyklus `20s/50s` in `simDt`!), `H5` (Endboss ohne Chip-Logik)
- [ ] **Zusatz (Option `OPT-BC20`)**: Bootcamp auf `20–30` langsam ansteigende Level erweitern

### Phase 6 — Zerstörbare Deckung, `F1/F5/F6` & Groß-Skalierung (`DEFERRED`)
- `COVER_HP_CONFIG` (`F2–F7`, **ohne `F8`**), `F1` (`A_DUCK`/`C_DUCKING`, Katalog `62 -> 64`), `F5` Apparaturen-VFX, `F6` Gebäude `<=3.5m`, atomare `arenaGridMutation` (`mapRevision++` + BFS/Worker/Chunk-Sync), `4x4m` Spatial Hash Grid (`>300` Units), A*-Heuristik (`>350x350`), `replayRecorder` `Float32Array`-Ringbuffer.

### Phase 8 — WebRTC-Multiplayer, Editor-Baukasten, `K6/K7/K8` & Atmosphäre (`DEFERRED`)
- `src/net/webrtcDuel.js` (`1+5` Stern, binäre Deltas, STUN+TURN, Client-Side Prediction `0.3m`, `mapRevision`-Events, `H6` Koop-Boss), **`K6` `NEUTRAL_HOSTILE` voll**, **`K7` `BUILDING_CONFIG`/`BUILDING_PREFAB_CONFIG`**, **`K8` Turm-Tür**, `I1–I5` Gebäude-Baukasten-Editor, `D1–D4` Atmosphäre, `K2/K3/K5`, `H2/H4`.

---

## Explizit gestrichene Punkte (`[NON-GOAL]`)
- `E4` Blutung / Traumatischer Schock (`Kritik #14`)
- `F8` Decken-HP / Decken-Löcher (`Kritik #15`)
- `K1` 2-Ebenen-Vertikalität (`FLOORS > 1`, `Kritik #15`)
- `J2` 12 neue Bot-Attribute (`Kritik #16`)
- Umbau von `mortar` auf 4 Spinnenbeine (User-Entscheidung: bleibt 2-beinig)
