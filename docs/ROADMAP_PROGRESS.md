# ROADMAP_PROGRESS.md — LEBENDER PHASEN-TRACKER (TACTICAL WARFARE v1.6 -> v1.7)

> **So startest du jeden neuen Chat:**
> *„Lies `docs/ROADMAP_PROGRESS.md` und `docs/specs/SPEC_INDEX.md` und setze die nächste `NEXT`-Phase um.“*

## Pflicht-Protokoll am Ende jeder Phase
Bevor eine Phase von `NEXT` auf `DONE` gestellt wird:
1. Betroffene Modul-Specs in `docs/specs/` aktualisieren (`[PLANNED Px]` -> `[IMPLEMENTED]`).
2. Hier in `docs/ROADMAP_PROGRESS.md` alle Aufgaben abhaken, Commit-Hash eintragen, nächste Phase auf `NEXT` setzen.
3. Neuen Abschnitt in `docs/CHANGELOG.md` ergänzen (`Added` / `Changed` / `Fixed` / `Removed`).
4. `docs/BUILD_STATUS.md` aktualisieren (Testanzahl, Build-Status, Feature-Flags, Guardrails).
5. `npm test && npm run build` (nach `npm install`, falls `node_modules/` fehlt) ausführen und committen.

---

## Phasen-Übersicht

| Phase | Titel | Status | Empf. Gemini-Modus | Specs zum Laden (max. 2–3) | Commit |
|---|---|---|---|---|---|
| **Phase 0** | Spec-Konsolidierung (`v1.6` IST + `v1.7` Plan), `01A/01B/01C`-Split, `SPEC_INDEX`, `ROADMAP_PROGRESS`, `CHANGELOG`, `BUILD_STATUS` | **`DONE`** | Pro / High | — | *(dieser Commit)* |
| **Phase 1** | Determinismus (`rng.js`, `FIXED_DT=1/60`), `balanceConfig.js` 5er-Split, Audio-`120`, Worker-Parität + `mapRevision`, `testerMode`-Gate | **`NEXT`** | **Pro / High Reasoning** | `00`, `01C`, `04` | — |
| **Phase 2** | Bugfix-Welle A: Hex Testmodus (#1), Hex-Radar zentriert (#2), Pause-Klick Jump (#3), Boden-Decals (#6), Rauch-Decay (#9), Explosions-Skalierung (#14), `TILE.WALL`-Decal vs. `CORE_WALL`-Ricochet (#15) | `PENDING` | Standard / Flash | `02`, `05` | — |
| **Phase 3** | Bewegung & KI-Fix-Welle B: Fahrzeuge drehen erst (#4), Bot-Stau (#7), Drohnen-Absturz + AoE (#8), Bewegung nur bei echtem Delta (#10), echter Kollisionsradius (#11), Mörser-Distanzband (#12), Home-Aufladen bricht bei Beschuss ab (#13), `possession.js` ↔ `botManager.js` Entflechtung | `PENDING` | **Pro / High Reasoning** | `03`, `04` | — |
| **Phase 4** | Bestehende Spinnenbein-IK (#5: `heavy_mortar_walker`, `leech` — `mortar` bleibt 2-beinig!), Live-Ziel-Fadenkreuz (#16), Kampf-Feedback (`B1–B5`), `A6` `MUZZLE_FLASH_CONFIG`, `A7` hohles Panzerrohr, Epilepsie-Cap (`<=0.10s` / `<=1Hz`) | `PENDING` | Standard / Flash | `07`, `08` | — |
| **Phase 5** | Pacing/TTK (+40–60% HP), Uplink-CD (6–8s), `TAB` **`0.20x` Zeitlupe**, `FREE_LOOK` (`AltLeft`), Kontext-Radial/Ping, `G8` Go-Code vs. Persistenz, `HITZONE_CONFIG` aktivieren (ohne `E4`), `battleScars`, `RANGE_KEEPING_BASE` + `K4` | `PENDING` | Standard / Flash | `01A`, `03` | — |
| **Phase 7** *(aktiv nach P5!)* | Bot-Upgrades (`J1/J3–J8`, ohne `J2`, harte Caps: Speed `+15%`, HP `+25%`, Armor `-35%`, PS `+200`/Bot), Werkstatt-UI, Save-Migration (`botUpgrades`), 3-Säulen-Release-Fokus + Missionen `H1/H3/H5` | `PENDING` | Standard / Flash | `01A`, `06` | — |
| **Phase 6** | Zerstörbare Deckung (`F1–F7`, ohne `F8`), atomare `arenaGridMutation`, `4x4m` Spatial Hash Grid, A*-Heuristik, `replayRecorder` `Float32Array`-Ringbuffer | **`DEFERRED`** | Pro / High Reasoning | `02`, `04` | — |
| **Phase 8** | WebRTC-Stern-Multiplayer (`1+5`, binäre Deltas, STUN/TURN, Client-Side Prediction, `H6` Koop-Boss), Editor-Baukasten (`I1–I5`), Kampffeld-Atmosphäre (`D1–D4`, `K2/K3/K5`) | **`DEFERRED`** | Pro / High (Net) · Flash (Editor/Deko) | `00`, `05`, `06` | — |

---

## Fertiger Startprompt für deinen nächsten Chat (Phase 1)
> *„Lies `docs/ROADMAP_PROGRESS.md`, `docs/specs/SPEC_INDEX.md`, `docs/specs/00_SPEC_CORE_ARCHITECTURE.md`, `docs/specs/01C_SPEC_WORLD_META_UI_AUDIO.md` und `docs/specs/04_SPEC_CHIPS_AI_WORKER.md` und setze **Phase 1** vollständig um (inkl. `npm install` falls nötig, `npm test`, `npm run build`, Spec-/Changelog-/Roadmap-Update und Commit).“*

---

## Detail-Checklisten pro Phase

### Phase 0 — Spec-Neubau & Multi-Chat-Gedächtnis (`DONE`)
- [x] `docs/specs/SPEC_INDEX.md` erstellt (Routing-Matrix, Invarianten, Tag-Legende)
- [x] `01_SPEC_BALANCE_DATA.md` verlustfrei gesplittet in `01A`, `01B`, `01C` (inkl. `v1.6` Waffenfelder, §12 Configs, `17` `DEFAULT_CHIP_CONFIGS`, `v1.6` Keybinds, `114+6` Audio-Keys)
- [x] `00`, `02`–`08` auf 100 % IST-Stand `v1.6-mortar-ballistics` + markierte `[PLANNED]`/`[DEFERRED]`/`[NON-GOAL]`-Contracts aktualisiert
- [x] Alte Delta-Dateien (`DIFF_SPEC_*`) & monolithische `01_SPEC_BALANCE_DATA.md` entfernt
- [x] `docs/ROADMAP_PROGRESS.md`, `docs/CHANGELOG.md` erstellt; `docs/BUILD_STATUS.md` aktualisiert

### Phase 1 — Determinismus, Config-Split, Audio-120 & Worker-Parität (`NEXT` · Pro / High)
- [ ] `src/core/rng.js` erstellen (`mulberry32`/`sfc32`), alle `Math.random()` in `src/gameplay/` ersetzen (`weapons.js`, `possession.js`, `items.js`, `careerManager.js`, `spawnUtils.js` Default)
- [ ] `FIXED_DT = 1/60` Akkumulator (`maxSubSteps = 4`) in `src/main.js` einbauen
- [ ] `src/config/balanceConfig.js` intern in 5 Sub-Configs splitten (`unitsConfig.js`, `chipsConfig.js`, `worldEnvConfig.js`, `metaProgressionConfig.js`, `uiAudioConfig.js`) mit **100 % rückwärtskompatiblem Barrel-Export**
- [ ] `STARTER_UNLOCKED_UNITS` um `'mortar'` ergänzen (Abgleich mit 5 `STARTER_BOTS`)
- [ ] `TEST_STARTING_SCRAP=9999` & offene `workshopView.js`-Käufe sauber hinter `userSettings.gameplay.testerMode` kapseln
- [ ] Die 6 v1.5-Audio-Keys (`bot_explode`, `cmd_wait`, `cmd_follow`, `cmd_guard`, `cmd_flank`, `cmd_retreat`) in `AUDIO_REGISTRY` übernehmen (**120 Keys**), `PAKET_B_AUDIO_ENTRIES` aus `audioEngine.js` entfernen, `tests/configIntegrity.test.js` (`114 -> 120`) anpassen
- [ ] `aiWorker.js` ↔ `botManager.js`: Worker-Sync-Parität herstellen (`resolveActionGoal`, `applyEnvironmentalReflex`, `computeLeadTargetPos`, `overclockBonus`, `holdFire` in geteiltem `chipEvaluatorCore.js`) + `mapRevision`-Zähler zur Intent-Invalidierung

### Phase 2 — Bugfix-Welle A: Hex, Radar, Decals, Rauch, Explosionen & `CORE_WALL` (`PENDING` · Standard / Flash)
- [ ] **#1** Testmodus Default-Arena sechseckig (`modeManager.js:557` `'hex_fortress'` + `ui.js:2234` `'hex'`)
- [ ] **#2** `minimap.js`: Sechseck-Clip/Rahmen bei Hex-Arenen + spieler-/drohnenzentrierter Viewport (fester Ausschnitt z. B. `70m`), echte Grenzen laufen ins Bild
- [ ] **#3** `main.js`: LMB im Testmodus-Pausemodus bei anvisiertem eigenem `inspectedBot` hebt Pause auf, verlässt Drohne & springt instant rein (`switchTo(..., { instant: true })`)
- [ ] **#6** Boden-Decals plan waagerecht: `spawnDecal`-Signatur in `worldRenderer.js:2294,2306` auf 1 Objekt fixen + Boden-Treffer `(nx=0, ny=1, nz=0)` auf `y=0.018` plan ausrichten & clampen
- [ ] **#9** Rauchwolken an Trümmer-Lebensdauer koppeln (`wreckSmokeEmitters.remainingSec = sinkAfterSec - 2.0s`); Scorch-Rauch zeitlich deckeln
- [ ] **#14** Explosionen & Rauch stufenlos über `sizeFactor = Math.pow(radius/0.55, 1.35)` nach Bot-Größe skalieren
- [ ] **#15** `weapons.js:919-924`: Normale/Außenwände (`TILE.WALL`, `LOW_WALL`, `HIGH_WALL`, `CRATE`, Boden, Decke) = Einschussloch ohne Standard-Abpraller; **nur `TILE.CORE_WALL` / `reflectsBallistic:true`** = `1x` Abpraller (`skipDecal:true`); `LASER` behält `3x` Ricochet

### Phase 3 — Bewegung, Kollision, Drohnen-Absturz & KI-Fix-Welle B (`PENDING` · Pro / High)
- [ ] **#4** Fahrzeuge (`siege_tank`, `light_apc`, `awacs_rover`, `heavy_mortar_walker`) drehen erst auf `moveYaw`, Vorwärtsfahrt erst ab `|Δyaw| <= 18°`
- [ ] **#7** Stau-Erkennung nach Separation (`netProgress < 0.15m / 0.5s`) -> Flanken-Umweg / Neu-BFS mit Kosten auf belegten Nachbarzellen
- [ ] **#8** Drohnen-Absturz (`gravity=14`, Taumeln, Rauchspur) -> Boden-Detonation + AoE (`2.5m` Kern hoher Schaden, `5.5m` leichter Streifschaden)
- [ ] **#10** Ketten, Räder & Beine animieren nur bei echter Delta-Bewegung (`actualSpeed > 0.08 m/s`) bzw. echter Drehung
- [ ] **#11** Echter `CHASSIS_STATS[id].radius` (+ Ketten-/Fuß-Clearance) mit 8-Punkt-Kreis-Check statt `0.26m`-Clamp + Ecken-Entkeilung
- [ ] **#12** Mörser-KI hält Distanzband `[minRange + 2.0m, maxRange - 3.0m]` (bei `< minRange` Rückzug/Seitenschritt falls begehbar, sonst Sekundärwaffe)
- [ ] **#13** Home-Feld-Aufladen bricht bei Beschuss (`<=3.0s`) oder Gegner in `<=18m` LOS sofort ab und kämpft
- [ ] Entflechtung `possession.js` (`updateAutonomousBots`) -> einheitliche KI-/Locomotion-Steuerung in `botManager.js`

### Phase 4 — Spinnenbein-IK, Live-Fadenkreuz & Kampf-Feedback (`PENDING` · Standard / Flash)
- [ ] **#5** Artikulierte Mehr-Gelenk-2-Bone-IK für **bestehende** Spinnen-/Walker-Chassis (`heavy_mortar_walker` 4 Beine, `leech` 6 Beine); **`mortar` bleibt 2-beinig!**
- [ ] **#16** Live-Ziel-Fadenkreuz: Rot (pulsierend `<=1Hz`) bei Gegner in LOS & `<= maxRange`; Gelb/Orange (`AUSSER REICHWEITE` + Distanz) bei `> maxRange`
- [ ] `B1–B5` Kampf-Feedback (Hit-Marker-Farben, Spieler-Treffer-Flash `<=0.10s`, Shake, Richtungs-Indikator, Low-HP `<30%`, Low-Ammo `<25%`)
- [ ] `A6` `MUZZLE_FLASH_CONFIG` (`<=0.08s`, Epilepsie-Cap `<=0.10s`), `A7` hohles Panzerrohr-Innenprofil (`BackSide`), Lampen-Flackern `<=1Hz`

### Phase 5 — Pacing, TTK, Steuerung, Trefferzonen & KI-Polish (`PENDING` · Standard / Flash)
- [ ] TTK-Uplift (`+40–60%` Basis-HP + Deckungsschutz) & `UPLINK_COOLDOWN_SEC=6..8s` (ohne `EMERGENCY_EJECT` & `test_mode`)
- [ ] `TAB`-Visier im Solo-Modus auf **`0.20x` Zeitlupe** umstellen
- [ ] `G4` `FREE_LOOK` auf `AltLeft` (`cameraYaw` vs `bodyYaw`) + kontextsensitives Ping-/Radial-Menü
- [ ] `G8` Go-Code (`8.0s` Einmal-Impuls) vs. persistente Direktbefehle; `G5/G6` Formation-Lock (`H+1..4`)
- [ ] `HITZONE_CONFIG` aktivieren (`enabled=true`, `head 1.5x/+0.5s Stun`, `legs 0.75x/-30% Slow`, `arms 0.6x`, `back 1.25x`; **ohne `E4`!**) + `battleScars` (max 3 bei `dmg >= 20`)
- [ ] `G1/G2` `RANGE_KEEPING_BASE` (`±1.5m` Hysterese, `S_OPTIMAL_RANGE` unberührt) + `K4` Search & Secure (`C_NO_ENEMY`)

### Phase 7 — Bot-Upgrades & 3-Säulen-Release-Feinschliff (`PENDING` nach P5 · Standard / Flash)
- [ ] `BOT_UPGRADE_CONFIG` (`J1/J3–J8`, **ohne `J2`**) mit harten Caps (`Speed <= +15%`, `HP <= +25%`, `Armor <= -35%`, `PS <= +200`/Bot, Boss ausgeschlossen, `50%` Respec)
- [ ] Werkstatt-Attribut-Panel (`J6`), Power-Score/Bracket-Integration & Save-Migration (`botUpgrades`)
- [ ] 3-Säulen-Release-Fokus schärfen (Bootcamp, Solo/Squad, Survival) + Missions-Elemente `H1`, `H3` (Torzyklus in `simDt`!), `H5` (Endboss ohne Chip-Logik)

### Phase 6 — Zerstörbare Deckung & Groß-Skalierung (`DEFERRED` · Pro / High)
- `COVER_HP_CONFIG` (`F1–F7`, **ohne `F8`**), atomare `arenaGridMutation` (`mapRevision++` + BFS/Worker/Chunk-Sync), `4x4m` Spatial Hash Grid (`>300` Units), A*-Heuristik (`>350x350`), `replayRecorder` `Float32Array`-Ringbuffer.

### Phase 8 — WebRTC-Multiplayer, Editor-Baukasten & Atmosphäre (`DEFERRED` · Pro / High + Flash)
- `src/net/webrtcDuel.js` (`1+5` Stern, binäre Deltas, STUN+TURN, Client-Side Prediction `0.3m`, `mapRevision`-Events, `H6` Koop-Boss), `I1–I5` Gebäude-Baukasten-Editor, `D1–D4` Atmosphäre, `K2/K3/K5`, `H2/H4`.

---

## Explizit gestrichene Punkte (`[NON-GOAL]`)
- `E4` Blutung / Traumatischer Schock
- `F8` Decken-HP / Decken-Löcher
- `K1` 2-Ebenen-Vertikalität (`FLOORS > 1`)
- `J2` 12 neue Bot-Attribute
- Umbau von `mortar` auf 4 Spinnenbeine (User-Entscheidung: bleibt 2-beinig)
