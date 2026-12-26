# ROADMAP_PROGRESS.md — LEBENDER PHASEN-TRACKER (TACTICAL WARFARE v1.9-p2b -> P5a -> v1.9-ui..p3 -> P5b/P5c -> P7)

> **So startest du jeden neuen Chat:**
> *„Lies `docs/ROADMAP_PROGRESS.md` und `docs/specs/SPEC_INDEX.md` und setze die nächste `NEXT`-Phase um.“*

## Pflicht-Protokoll am Ende jeder Phase (inkl. `ZERO_LOSS_SPEC_GOVERNANCE`)
Bevor eine Phase von `NEXT` auf `DONE` gestellt wird:
1. Betroffene Modul-Specs in `docs/specs/` **verlustfrei** gemäß `SPEC_INDEX.md` §2.1 (`ZERO_LOSS_SPEC_GOVERNANCE`) aktualisieren (`[PLANNED Px]` -> `[IMPLEMENTED ...]`; gestrichene/ersetzte Punkte mit `[NON-GOAL]`/`[SUPERSEDED]` dokumentieren, **nichts stillschweigend kürzen!**).
2. `docs/specs/BACKLOG_TRACEABILITY.md` aktualisieren (Status & Hinweis pro ID).
3. Hier in `docs/ROADMAP_PROGRESS.md` alle Aufgaben ehrlich abhaken (`[OPEN DEBT]` falls teilweise offen), Commit-Hash eintragen, nächste Phase auf `NEXT` setzen. Abgeschlossene Detail-Checklisten verlustfrei nach `docs/ROADMAP_ARCHIVE.md` auslagern.
4. Neuen Abschnitt in `docs/CHANGELOG.md` ergänzen (`Added` / `Changed` / `Fixed` / `Removed`); Einträge älter als die laufende Welle verlustfrei nach `docs/CHANGELOG_ARCHIVE.md` auslagern.
5. `docs/BUILD_STATUS.md` aktualisieren (Testanzahl, Build-Status, Feature-Flags, Schulden, Guardrails).
6. Automatisches Zero-Loss-Audit prüfen (0 unerklärte Verluste); in Implementierungsphasen zusätzlich `npm test && npm run build` ausführen und erst nach Freigabe committen/pushen.
7. **ZIP-Hygiene (`HYGIENE-MODULAR`):** In künftigen Code-Phasen im Repo-Root **nur das aktuellste ZIP-Paar** (`TACTICAL_WARFARE_<ver>.zip` & `TACTICAL_WARFARE_SPECS_<ver>.zip`, mit `unzip -tq` geprüft) behalten und veraltete Root-ZIPs entfernen *(Git-Historie bleibt unverändert vollständig!)*.
8. **Folge-Chat-Prompt automatisch generieren (Pflicht am Ende jedes Loops):** Am Ende jeder abgeschlossenen Phase automatisch einen kopierfertigen Startprompt für die nächste `NEXT`-Phase im strukturierten Phasen-Template ausgeben — mit Repo/Basis-Commit/Teststand, Pflichtlektüre, geplanten Phasen-Punkten, dem Einfügeblock `## Meine weiteren Bugfixes & Änderungen für …` (`[HIER OPTIONAL WEITERE BUGFIXES & ÄNDERUNGEN EINFÜGEN]`), der Vorab-Prüfung (ob neue User-Bugfixes/-Änderungen sinnvoll in die aktuelle Phase passen oder auf Folgephasen aufgeteilt und verlustfrei in Specs/Roadmap/Traceability eingetragen werden sollen + kurzes Klärungs-Interview vor dem Kodieren) sowie dem Pflicht-Abschluss (inkl. erneutem Folge-Prompt am Ende).

> **5-Zeilen-Doku-Mini-Schritt (nach grünem `npm test && npm run build`, nur geänderte Dateien anfassen!):**
> 1. `docs/specs/*.md`: nur tatsächlich berührte Modul-Specs (`[PLANNED]` → `[IMPLEMENTED]`, Zero-Loss!)
> 2. `docs/specs/BACKLOG_TRACEABILITY.md`: nur betroffene IDs updaten
> 3. `docs/ROADMAP_PROGRESS.md`: Phase abhaken, Hash eintragen, nächste Phase auf `NEXT`
> 4. `docs/BUILD_STATUS.md` + `docs/CHANGELOG.md`: Testzahl/Build-Stand + 1 knapper Abschnitt
> 5. Zero-Loss-Audit (`0` Verluste) + aktuelles ZIP-Paar (`unzip -tq`, alte Root-ZIPs entfernen) + Folge-Prompt ausgeben

---

## Phasen-Übersicht

| Phase | Titel | Status | Empf. Gemini-Modus | Specs zum Laden (max. 2–3) | Commit |
|---|---|---|---|---|---|
| **Phase 0** | Spec-Konsolidierung (`v1.6` IST + `v1.7` Plan), `01A/01B/01C`-Split, `SPEC_INDEX`, `ROADMAP_PROGRESS`, `CHANGELOG`, `BUILD_STATUS` | **`DONE`** *(Archiv: `ROADMAP_ARCHIVE.md`)* | Pro / High | — | `c8cf593` |
| **Phase 1** | Determinismus (`rng.js`, `FIXED_DT=1/60`), `balanceConfig.js` 5er-Split, Audio-`120`, Worker-Parität + `mapRevision`, `testerMode`-Gate | **`DONE`** | **Pro / High Reasoning** | `00`, `01C`, `04` | `7e17dc4` |
| **Phase 2** | Bugfix-Welle A: Hex Testmodus (#1), Hex-Radar (#2), Pause-Klick Jump (#3), Decals (#6), Rauch (#9), Explosion-Scale (#14), `CORE_WALL` (#15) + Zusatzfixes | **`DONE`** | Standard / Flash | `02`, `05A` | `81735d7` |
| **Phase 3** | Bewegung & KI-Fix-Welle B: Fahrzeuge drehen (#4: `22°/45°/0.35x`, `18°` `[SUPERSEDED]`), Stau (#7), Drohnen-Absturz (#8), Delta-Anim (#10), Radius (#11), Mörser-Band (#12), Home-Abbruch (#13) *(`DEBT-POSS` in Stufe 3 gelöst)* | **`DONE`** | **Pro / High Reasoning** | `03`, `04` | `81735d7` |
| **Phase 4** | Spinnenbein-IK (#5: `heavy_mortar_walker`, `leech`; `mortar` 2-beinig), Live-Fadenkreuz (#16), `B1–B5`, `A6`/`A7`, Epilepsie-Cap, Live-Galerie, Audio-`129` + `b4391ac`-Fixes | **`DONE`** | Standard / Flash | `07`, `08` | `92383dd` + `b4391ac` |
| **v1.8-Spec** | Zero-Loss-Spec-Konsolidierung (`docs/` only), `05 -> 05A/05B`-Split, `BACKLOG_TRACEABILITY.md`, `ZERO_LOSS_SPEC_GOVERNANCE`, `b4391ac`-Sync | **`DONE`** | **Pro / High Reasoning** | `SPEC_INDEX`, `BACKLOG_TRACEABILITY` | `3a313a5` |
| **Stufe 3** | Code-Fixes, `DEBT-POSS`-Entflechtung (`botManager.js` alleiniger KI-Owner), `tests/stage3AuditFixes.test.js` (`26` Suiten / `124/124 PASS`) & Zero-Loss-Spec-Sync | **`DONE`** | **Pro / High Reasoning** | `00`, `01B`, `01C`, `02`, `03`, `04`, `05A`, `06` | `3f327ab` |
| **v1.9-p1** | PRE-P5-Welle Paket 1: 6 offline `.woff2`-Fonts, `#05080d` Badges/HUD, Chip-Editor-Validierung/Tooltips, Live-Galerie, PvP `2–6`, Seed `[ZUFALL]`, `[FELD LEEREN]`, `[F1]` (`27` Suiten / `130/130 PASS`) | **`DONE`** | Standard / Flash | `05A`, `05B`, `06`, `07`, `08` | `60f114f` |
| **v1.9-p1b** | PRE-P5-Welle Paket 1B: 16 UI-/Audio-/Chip-Editor-/Galerie-/3D-/Mörser-/Überflug-Fixes (`28` Suiten / `139/139 PASS`) | **`DONE`** | Standard / Flash | `01C`, `02`, `05A`, `07`, `08` | `753ecfb` |
| **v1.9-p1c** | PRE-P5-Welle Paket 1C: 6 Optik-/3D-/UI-Fixes (abgerundete Ketten, `mole_sapper`-Flansch, `juggernaut`-Zwillings-Minigun, `ghost`-Schulter, `1.2s`-Warnkreis, Chip-Editor/Hauptmenü) (`29` Suiten / `145/145 PASS`) | **`DONE`** | Standard / Flash | `01A`, `02`, `03`, `05A`, `07`, `08` | `c492f66` |
| **v1.9-p2a** | PRE-P5-Welle Paket 2A: Endloswelle (`#3`), Drohnen-LMB-Sprung (`#6`), Mörser-Arena-Clamp (`#23`), Auto-Reload Spieler & KI (`#24`) (`30` Suiten / `149/149 PASS`) | **`DONE`** | Standard / Flash | `01A`, `03`, `06` | `0709695` |
| **v1.9-p2b** | PRE-P5-Welle Paket 2B: Home-Zones (`#8/#9/#15`), Engstellen/Stuck (`#5`), KI-Dauerfeuer Option A (`#7`), Ägis `150` Schild-HP (`#19`), Ketten-Separation (`#28`), `ENGAGEMENT_RANGE_CONFIG` (`#29`) (`31` Suiten / `156/156 PASS`) | **`DONE`** | **Pro / High Reasoning** | `01A`, `03`, `04`, `07` | `5350570` |
| **v1.9-plan3** | Zero-Loss-Spec-Konsolidierung (`docs/` only): Phase-5-Split **`P5a`/`P5b`/`P5c`**, `botChipExecutors.js`, `MMB`/`Y`/`Q`/`B`-Entwirrung + `tacticalRadial.js`, `FEEL2-EGO-DEATH`, `HITZONE_CONFIG` ohne `arms`, Comic-Explosionen/Zerfall, Fokus-Module, `ROADMAP_ARCHIVE.md`/`CHANGELOG_ARCHIVE.md`, ZIP-Hygiene | **`DONE`** | **Pro / High Reasoning** | `SPEC_INDEX`, `BACKLOG_TRACEABILITY` | `5339902` |
| **v1.9-plan4** | **Spec-Freeze vor `P5a` (`docs/` only):** `P5A-BATTLEFIELD-FLOW` (Rauch-`LOS`, `2–3` Fenster/Gebäude + `allowBreakableSightline`, `TILE.MED_PAD` vs `TILE.RESUPPLY`, KI-Item-Aufsammeln), `GFX1-COMIC-UNIFY` (einheitliche Outlines inkl. Projektile/Viewmodels/Props/Rauch-Rim), `GFX1-PERIMETER-LIFE` (glatte Hex-Mauer, `perimeterTopType`, Home-Überdachung + Werkbank, wabenförmige Anzeigetafel, zerstörbare Staffage, `2–4` Mauer-Bots, Suchscheinwerfer), `AUDIO-COMMS-JUICE` (`129 -> 146` Keys inkl. `announcer_headshot`) | **`DONE`** *(dieser Commit)* | **Pro / High Reasoning** | `SPEC_INDEX`, `BACKLOG_TRACEABILITY` | *(gepusht)* |
| **P5a** | **Kern-Pacing, KI-Executoren, `DOME_SHIELD` & Kampffeld-Fluss (vorgezogen, 11 Punkte):** `src/gameplay/botChipExecutors.js` (`04` §2 + `sapperSystem`/`wreckSystem`/`itemsSystem`-Verdrahtung), `DOME_SHIELD`-Ausbau & Schutz-KI (`<50% HP`/`<=15m`/`<=4` Bots), TTK (`+40–60%` HP), `UPLINK_COOLDOWN_SEC=6..8s`, `TAB` **`0.20x` Zeitlupe**, `RANGE_KEEPING_BASE`-Rest (`±1.5m`, `rangeOverride:true`, `WEAPON_RANGE_CONFIG.applyToBots`, `K4`, `G9`), `Kritik #7` (`dirty`-Flags `15–20 Hz`), `Kritik #10` (Anti-Autobattler), **`P5A-BATTLEFIELD-FLOW`** (`A_SMOKE_COVER` `LOS`-Block, `2–3` Fenster/Gebäude + `allowBreakableSightline`, `TILE.MED_PAD` vs `TILE.RESUPPLY`, opportunistisches KI-Item-/`MED_PAD`-Aufsammeln) | **`NEXT`** | **Pro / High Reasoning** | `00`, `01A`, `03`, `04` | — |
| **v1.9-ui** | **Sci-Fi Glass/Bezel UI-Design-Tokens, Hauptmenü-Redesign, Waben-HUD & Kill-Feed (7 Punkte, `0` FPS-Verlust):** abgeschrägte dunkle Glas-Panels, Stahl-Bezel, Top-Pill-Statusbar, 5 matte Stahl-Buttons + glühender CTA (`TACTICAL WARFARE`), wählbarer Hintergrund (`Arena-Überflug` / `3D-Hangar`), Waben-Munitions-HUD, `2.5–3×` Kontrast-Fadenkreuz (6 SVGs) + Hitmarker, Waben-Formations-HUD (`64–72px`), **Taktik-Kill-Feed (`#tw-kill-feed`, max `4` Zeilen, `4.5s` Fade)** | `PENDING` | Standard / Flash | `05A`, `08` | — |
| **v1.9-audio** | **Räumliches Audio & Mixing (`SPATIAL_AUDIO_CONFIG`, Notebook-sicher):** `updateListener`, Hörkreise Ego/Drohne, `StereoPannerNode` + Distanz-`lowpass`, Cull *vor* Play/Decode, SFX-Cap `~20–24`, Explosions-Delay (`<=0.22 s`), Ducking, Micro-Pitch, Schritt-Cooldown + **`+17` Keys (`129 → 146`, `synth`-Fallback, inkl. `squad_callout_*`, `announcer_headshot`, `mortar_incoming`, `bullet_near_miss`, `prop_*`)** + `crate_break`-Holz-Upgrade + Last-Stand-Layer | `PENDING` | Standard / Flash | `01C` | — |
| **v1.9-gfx1** | **Notebook-sicheres Grafik-, Bot-, Wetter-, Deko-, Comic-Outline- & Mauer-Upgrade (`ENHANCED` + `D1–D4` + `GFX1-COMIC-UNIFY` + `GFX1-PERIMETER-LIFE`):** `detailLevel: 0|1`, Wetter-Sprites (`weatherParticles.js`, 1 DC), `D1–D4`, Live-Wechsel in `setGraphicsOptions()`, Mörser-Warnring außen→innen (`0.96->0.08`), Waben-/Technikplan-Wände, Low-HP-Funken/Humpeln/Reset, opt. Visier-Randtropfen, **einheitliche Outlines (Props/Drops/Wracks/Rauch-Rim/Warnring)**, **glatte 6-Seiten-Hex-Mauer + Eck-Bastionen + `perimeterTopType`**, **Home-Zone-Überdachung + Werkbank**, **wabenförmige Anzeigetafel**, **zerstörbare Staffage-Props**, **`2–4` Außenmauer-Bots**, Mörser-Rauchspur `1.0–1.3s`, `DECAL_SCORCH`-Krater, Support-Strahlen | `PENDING` | **Pro / High Reasoning** | `02`, `05A`, `07`, `08` | — |
| **v1.9-feel1** | **Ego-Immersion, Cockpit 1 & zentrale `CHASSIS_STATS`-Flags:** `bodyClass`, `hitHeight`, `eyeHeight`, `hasHeadHitzone`, `isDrone`, `isHeavyVehicle`, `viewmodelType` in `unitsConfig.js`, 5–6 modulare 3D-Viewmodels (**inkl. `EdgesGeometry(20°)` + `BackSide`-Outlines!**) + Servo-Trägheit (`3–5°`) & Gang-Bobbing, Panzer-Steuerung (`W/S`/`A/D`/Turm + `#FFB300`/`#00E676`), Zerstörbares-Fadenkreuz | `PENDING` | **Pro / High Reasoning** | `01A`, `03`, `07` | — |
| **v1.9-feel2** | **Ego-Immersion, 18-Bot-Dynamik & Ballistik-Show 2:** **`FEEL2-EGO-DEATH`** (synchroner Kamera-Sturz nach Gewichtsklasse + `#tw-death-visor` Riss/Ölspritzer + Hex-Waben-Iris → roter Punkt → Bezier-Uplink `0.45–0.65s`, **Guardrail `duration===0.8`**), 3rd-Person-Schuss-Dynamik aller 18 Einheiten in **`src/world/models/unitAnimations.js`** (`0` DC), **Comic-3D-Projektile (`2` DC, `BackSide`-Outline `1.15–1.18`)** + Ego-Hülsen (`<=20`), **Mündungs-Nachqualm** (`1.0–1.5s`), **Sieges-Geste**, 3D-Sniper-Volumen-Laser (`InstancedMesh`), opt. Geschoss-Kamera (`V`, Abbruch bei `player:hit`) | `PENDING` | Standard / Flash | `02`, `03`, `05A`, `07`, `08` | — |
| **v1.9-p3** | **PRE-P5-Welle Paket 3 (Granaten & Chip-Guide):** `#27` Granaten-Erweiterung (Bot-Zuordnung vorher mit User), vollständiger 62-Chip-Explain-Guide *(erbt `v1.9-ui`-Look!)* | `PENDING` | Standard / Flash | `01A`, `01B`, `05A` | — |
| **P5b** | **Taktik-Komfort, Kontext-Radial, Synergien & `MMB`/`Y`/`Q`/`B`-Entwirrung:** **`src/ui/tacticalRadial.js`** (`MMB`/`Y` halten `>0.25s`, `MMB`/`Y` kurz `<=0.25s` = Smart-Ping + Commander-Fokus, `KeyB` = Waffenrad, `KeyQ` = `CMD_WAIT`), `G4` `FREE_LOOK` (`AltLeft`), `G8`, `G5/G6` (`H+1..4`/`F+1..4`) + 3D-Waben-Boden-Vorschau (`#FF9100`), `G7`, `K8`, **Spotter-Mörser-Synergie (`-35%` Streuung)**, **Squad-Funk-Einzeiler (`1.8s` + `squad_callout_*`)**, **3D-Befehls-Quittung** | `PENDING` | Standard / Flash | `01C`, `03`, `04`, `05A`, `08` | — |
| **P5c** | **Trefferzonen, Sniper-Headshot-KI, Comic-Explosionen & Treffer-Feedback:** `HITZONE_CONFIG` (`relY`/`hitHeight` + Dot-Product, **ohne `arms`**), KI-Zielhöhe (`aimHeightRatio`) & Sniper-Headshot-KI, `battleScars`, `HIT_IMPACT_CONFIG` (`massByChassis`-Reuse), **`src/world/explosionEffects.js`** (3D-Comic-Stern + `BackSide`-Outline `1–2` DC, 2-Ebenen-Rauchpilz, 5 Bot-Profile, 2-farbiger Comic-Zacken-Mündungsblitz), **Headshot-Kopf-Pop**, **Overkill-Zerfall** (`MAX_DISMEMBER_BOTS = 6`), **2-Stufen-Panzertod**, 18-Bot-Todesanim (`lastHitDir`), `A5`/`A8`/`C1`/`C5`, Ego-Glitch, **Comic-Treffer-Callouts + `announcer_headshot`**, **Nachlade-/Deploy-Signale schwerer Gegner**, **Naheinschlag-Druckwelle `<6m`** | `PENDING` | **Pro / High Reasoning** | `01A`, `02`, `03`, `04`, `05A`, `07`, `08` | — |
| **v1.9-gfx2** | **High-End GPU-Grafikpaket (`HIGH` & `ULTRA`):** `HIGH` ShadowMap `1024–2048px`, PBR `256px`, Regen-Spritzringe; **`ULTRA`** `detailLevel: 2`, `IBL/PMREM`, God-Rays, `PCFSoftShadowMap` `2048–4096px`, PBR `512px`, `4–8` gepoolte `SpotLight`s, `1200–2500` Schneeflocken, Outline-Toggle (Default `AUS` auf `HIGH`/`ULTRA`), Epilepsie-capped Bloom, Nass-Glanz/Frost-Tint, **schwenkende Suchscheinwerfer (`EVENING`/`NIGHT`, `<=0.3 Hz`)**, **Last-Stand-Alarm-Amber (`<=0.5 Hz`)**, ohne Hardware-Sperre | `PENDING` | **Pro / High Reasoning** | `02`, `05A`, `07` | — |
| **Phase 7** *(aktiv nach P5c!)* | Bot-Upgrades (`J1/J3–J8`, ohne `J2`, harte Caps: `Speed <= +15%`, `HP <= +25%`, `Armor <= -35%`, `PS <= +200`/Bot), Werkstatt-UI (`J6`), Save-Migration (`botUpgrades`), 3-Säulen-Release-Fokus + Missionen `H1`, `H3` (Torzyklus in `simDt`!), `H5` (Endboss ohne Chip-Logik) + Option Bootcamp `20–30` Level | `PENDING` | Standard / Flash | `01A`, `06`, `05A` | — |
| **Phase 6** | Zerstörbare Deckung (`F2–F7`, ohne `F8`), **`F1` (`A_DUCK`/`C_DUCKING`, 62→64 Chips)**, **`F5` Apparaturen-VFX**, **`F6` Gebäude `<=3.5m`**, atomare `arenaGridMutation`, `4x4m` Spatial Hash Grid, A*-Heuristik, `replayRecorder` `Float32Array`-Ringbuffer | **`DEFERRED`** | Pro / High Reasoning | `01B`, `02`, `04` | — |
| **Phase 8** | WebRTC-Stern-Multiplayer (`1+5`, binäre Deltas, STUN/TURN, Client-Side Prediction `0.3m`, `H6` Koop-Boss), **`K6` `NEUTRAL_HOSTILE` voll**, **`K7` `BUILDING_CONFIG`/`BUILDING_PREFAB_CONFIG`**, **`K8` Turm-Tür**, Editor-Baukasten (`I1–I5`), Kampffeld-Atmosphäre (`D1–D4` `[MOVED -> v1.9-gfx1/gfx2]`, `K2/K3/K5`), `H2/H4` | **`DEFERRED`** | Pro / High (Net) · Flash (Editor/Deko) | `00`, `05B`, `06`, `07` | — |

---

## Fertiger Startprompt für deinen nächsten Implementierungs-Chat (`P5a`)
```markdown
PHASE 5A — KERN-PACING, CHIP-LAUFZEIT-EXECUTOREN, `DOME_SHIELD` & KAMPFFELD-FLUSS (`P5a`)

Repo: `ChrisWies/taktical-warfare` (Basis: `main`, Code `5350570` + `v1.9-plan4` Spec-Freeze, `156/156 Tests`, `31` Suiten).

## Pflichtlektüre vor dem ersten Edit
1. `docs/specs/SPEC_INDEX.md` (insb. §2, §2.1 `ZERO_LOSS_SPEC_GOVERNANCE`, §3.1 `CODE-MAP` & §4 `docs/`-Übersicht)
2. `docs/ROADMAP_PROGRESS.md` (`P5a` = `NEXT`; inkl. Pflicht-Protokoll #7 ZIP-Hygiene, #8 Folge-Prompt & 5-Zeilen-Doku-Mini-Schritt)
3. `docs/BUILD_STATUS.md` (inkl. Regressions-Guardrails & `voxelDdaWeapons.test.js:100`/`:121`!)
4. Relevante Modul-Specs:
   - `docs/specs/00_SPEC_CORE_ARCHITECTURE.md` (§4 item 11, §5 `HYGIENE-MODULAR`, §7)
   - `docs/specs/01A_SPEC_UNITS_WEAPONS_COMBAT.md` (§4.1, §7.1, §7.5 `DOME_SHIELD`)
   - `docs/specs/02_SPEC_ARENA_WORLD_RENDERER.md` (§6.1 `TILE.MED_PAD` vs `TILE.RESUPPLY`, §8 Fenster/Gebäude)
   - `docs/specs/03_SPEC_GAMEPLAY_POSSESSION.md` (§2 `P5A-BATTLEFIELD-FLOW`, §3 `UPLINK_COOLDOWN_SEC`/Anti-Autobattler, §5 `TAB 0.20x`)
   - `docs/specs/04_SPEC_CHIPS_AI_WORKER.md` (§2 `botChipExecutors.js`, §5 `RANGE_KEEPING_BASE`/`K4`/`G9`/Rauch-`LOS`/Item-Pickup, §7 `DOME_SHIELD`-AI, §8 Anti-Autobattler)

## Bereits geplante Punkte für `P5a` (11 Punkte — Spec-Freeze `v1.9-plan4`)
1. **Fehlende Chip-Laufzeit-Executoren (`P5A-CHIP-EXEC`, `src/gameplay/botChipExecutors.js`):** Neues Fokus-Modul außerhalb des `botManager`-Monolithen! `main.js` übergibt `sapperSystem` & `wreckSystem` neben `itemsSystem` an `botManager.update()`. Verdrahte die bereits existierende Fachlogik für: `A_COVER`, `A_PEEK` (`PEEK_CONFIG`), `A_INTERACT`, `A_FLANK`-Finish, `A_MINE`, `A_GRENADE`, `A_TAUNT`, `A_SMOKE_COVER`, `A_PLACE_MINE`, `A_TOW_OR_ESCORT`, `A_DOME_SHIELD`, `A_BURROW`/`A_PLANT_C4`/`A_BURROW_MINE`/`A_SAPPER_DETONATE`, `A_GROUND_SLAM`, `A_RECOVER_CORE`, `A_TOW_ALLY`, `F_REPORT`, `F_REQUEST`, `F_SYNC`, `F_DISTRESS_BEACON`, `F_REQUEST_SUPPLY`.
2. **`DOME_SHIELD`-Ausbau & Schutz-KI (`01A` §7.5, `04` §7):** Einweg-Energieglocke (von innen nach außen schießen erlaubt), Regen-Störung `<=1 Hz` + planbare Energie-/Streu-Kosten, Farbstufen-/Ring-Status; KI-Schutz-Rückzug für beschädigte eigene Bots (`<50% HP`, `<=15m`, max `4` Bots/Glocke).
3. **TTK-Uplift (`01A` §7.1, `03` §3):** Basis-HP `+40–60%` (+ Deckungsschutz sauber prüfen, `CARGO_DRONE`/Test-Balance beachten).
4. **Post-Switch Uplink-Cooldown (`03` §3, `Kritik #9`):** `UPLINK_COOLDOWN_SEC = 6..8s` nach manuellem Possession-Wechsel (ausgenommen `EMERGENCY_EJECT` & `test_mode`).
5. **`TAB`-Taktik-Visier Solo-Zeitlupe (`03` §5):** Solo-Modus von `0.0x` Hard-Freeze auf **`0.20x` Zeitlupe** umstellen (Multiplayer/Online bleibt Echtzeit).
6. **`RANGE_KEEPING_BASE`-Rest, `WEAPON_RANGE_CONFIG.applyToBots`, `K4` & `G9` (`04` §5):** Aufbauend auf `[IMPLEMENTED v1.9-p2b]` `ENGAGEMENT_RANGE_CONFIG` (`#29`): Ring `[minRange+margin, maxRange-margin]` mit `±1.5m` Hysterese-Totband, `rangeOverride: true` Flag (`S_OPTIMAL_RANGE` strikt unberührt), `WEAPON_RANGE_CONFIG.applyToBots` sauber prüfen/abstimmen, `K4` Search & Secure (`C_NO_ENEMY`), `G9` Tür-Engpass-Spezial-Audit.
7. **`Kritik #7` `UI_DIRTY_FLAG_THROTTLE` (`00` §4):** UI-Subscriber in Burst-Events über `dirty`-Flags auf `15–20 Hz` drosseln statt direkter synchroner DOM-Mutationen.
8. **`Kritik #10` Anti-Autobattler-Balance (`03` §3, `04` §8):** Basis-KI verlässlich (inkl. neuer Chip-Executoren), manuelles Possession-Spiel (Fokusfeuer, C4, Flanke, rechtzeitiger Rückzug) bleibt spürbar überlegen.
9. **Rauch-`LOS`-Block, `2–3` Fenster/Gebäude & `allowBreakableSightline` (`P5A-BATTLEFIELD-FLOW`):** `A_SMOKE_COVER`/Rauchwolken blockieren für `6–8s` aktiv die KI-`LOS`; `mazeGenerator.js` setzt `2–3` intakte `TILE.WINDOW` pro Gebäude (`3–4` groß); KI schießt via **`allowBreakableSightline`** direkt durch `TILE.WINDOW` (**GUARDRAIL: `tests/voxelDdaWeapons.test.js:100` `checkLineOfSight` über `TILE.WINDOW === false` bleibt 100 % unverändert!**); `TILE.CRATE` bleibt Spieler-Ziel (kein KI-Ziel, zerspringt aber im Kreuzfeuer/Splash mit `crate_break`); `window_break`/`crate_break` emittieren `(x, z)` mit; `buildMine()` Default-Contours auf `allowContours`.
10. **Getrennte Boden-Pads (`TILE.MED_PAD` vs. `TILE.RESUPPLY`):** `TILE.RESUPPLY` bleibt reines Munitions-Pad (`+50%` Ammo alle `4.0s`, **GUARDRAIL: `tests/voxelDdaWeapons.test.js:121` unverändert!**), Textur in `textureAtlas.js` = Gold-Amber-Patrone/Projektil *(ersetzt grünes `+`-Kreuz `[SUPERSEDED by P5a]`)*. Neues **`TILE.MED_PAD`**: grünes `+`-Kreuz im smaragdgrünen Rahmen, heilt `+20%` HP alle `4.0s` (nur wenn `>3.0s` nicht beschossen!), `1–2` symmetrisch pro Arena.
11. **Opportunistisches KI-Item-/`MED_PAD`-Aufsammeln (`botManager.js`):** Sieht ein KI-Bot einen offenen Drop (`MEDKIT`/`AMMO_CRATE`) oder nahes `TILE.MED_PAD` in direkter `LOS` (`<=14m`), läuft er kurz hin bei (a) HP `<75%` bzw. Munition `<65%` **oder** (b) freier Bewegung (`!isFiring`) und Nutzen (`hp < maxHp` / `ammo < 100%`). *Blockiert bei Prio-5-Notfallrückzug unter Beschuss oder manuellem `HALTEN`/`WAIT`.*

## Hinweis zu bereits eingeplanten Folgepaketen (nicht vorziehen, nur für Zuordnung)
- `v1.9-ui`: Sci-Fi Glass/Bezel UI-Tokens, Hauptmenü-Redesign (`TACTICAL WARFARE`), Waben-Munitions-/Formations-HUD, `2.5–3×` Kontrast-Fadenkreuz & Hitmarker, **`#tw-kill-feed` (`4` Zeilen, `4.5s`)**.
- `v1.9-audio`: `SPATIAL_AUDIO_CONFIG` + **`+17` Keys (`129 → 146`)** inkl. `squad_callout_*`, **`announcer_headshot`**, `mortar_incoming`, `bullet_near_miss`, `prop_*` + `crate_break`-Holz-Synth + Last-Stand-Layer.
- `v1.9-gfx1`: `ENHANCED`, `detailLevel: 0|1`, `src/world/weatherParticles.js` (1 DC), `D1–D4`, Live-Wechsel in `setGraphicsOptions()`, Mörser-Warnring außen→innen (`0.96->0.08`), Waben-/Technikplan-Wände, Low-HP-Funken/Humpeln/Reset, **`GFX1-COMIC-UNIFY`** (Outlines für Props/Drops/Wracks/Rauch-Rim/Warnring, Mörser-Rauchspur `1.0–1.3s`, `DECAL_SCORCH`-Krater, Support-Strahlen), **`GFX1-PERIMETER-LIFE`** (glatte 6-Seiten-Hex-Mauer, Eck-Bastionen, `perimeterTopType`, **Home-Zone-Überdachung + Werkbank**, **wabenförmige Anzeigetafel**, zerstörbare Staffage-Props, `2–4` Außenmauer-Bots).
- `v1.9-feel1`: Zentrale `CHASSIS_STATS`-Flags, 5–6 Viewmodels (**inkl. Outlines!**) + Servo-Trägheit, Panzer-Steuerung, Zerstörbares-Fadenkreuz.
- `v1.9-feel2`: **`FEEL2-EGO-DEATH`** (Hex-Waben-Iris, **Guardrail `possession.onBotDeath().duration === 0.8`!**), 18-Bot-Schuss-Dynamik (`unitAnimations.js`), **Comic-3D-Projektile (`2` DC, `scale 1.15–1.18`)**, Mündungs-Nachqualm, Sieges-Geste, 3D-Sniper-Laser, Geschoss-Cam (`V`).
- `v1.9-p3`: `#27` Granaten-Erweiterung + vollständiger 62-Chip-Explain-Guide.
- `P5b`: `src/ui/tacticalRadial.js` (`MMB`/`Y` halten `>0.25s`), `MMB`/`Y` kurz `<=0.25s` = Smart-Ping + Commander-Fokus, `KeyB` = Waffenrad, `KeyQ` = `CMD_WAIT`, `G4–G8`, `K8`, **Spotter-Mörser `-35%`**, **Squad-Funk-Einzeiler**, **3D-Befehls-Quittung**.
- `P5c`: `HITZONE_CONFIG` (ohne `arms`), Sniper-Headshot-KI, `battleScars`, `HIT_IMPACT_CONFIG`, `src/world/explosionEffects.js` (Comic-Stern + Rauchpilz + 2-farbiger Mündungsblitz), Headshot-Kopf-Pop, Overkill-Zerfall (`MAX_DISMEMBER_BOTS = 6`), 2-Stufen-Panzertod, 18-Bot-Todesanim, `A5`/`A8`/`C1`/`C5`, Ego-Glitch, **Comic-Treffer-Callouts + `announcer_headshot`**, Nachlade-Signale, Naheinschlag-Druckwelle `<6m`.
- `v1.9-gfx2`: `HIGH`/`ULTRA` (`detailLevel: 2`, `IBL/PMREM`, God-Rays, Schatten, `SpotLight`s, Outline-Toggle, Bloom, **schwenkende Suchscheinwerfer `<=0.3 Hz`**, Last-Stand-Amber `<=0.5 Hz`).

## Meine weiteren Bugfixes & Änderungen für `P5a`
[HIER OPTIONAL WEITERE BUGFIXES & ÄNDERUNGEN EINFÜGEN]

Prüfe vor Code-Generierung/Kompilierung, ob alle Punkte (inkl. meiner ergänzten Bugfixes/Änderungen) sinnvoll in `P5a` passen oder teilweise auf Folgephasen aufgeteilt werden sollten, und wie sie verlustfrei in den Specs (`docs/specs/*.md`, `docs/ROADMAP_PROGRESS.md`, `docs/specs/BACKLOG_TRACEABILITY.md`) eingetragen werden. Führe bei Fragen, Widersprüchen oder Unklarheiten erst ein kurzes Klärungs-Interview durch, bevor du kodierst, und führe die Änderungen danach sauber aus.

## Pflicht-Abschluss
- Regressionstests ergänzen (bestehende `156/156` Guardrails inkl. `v1.9-p2b` & `voxelDdaWeapons.test.js:100`/`:121` beachten!) + `npm test` und `npm run build` komplett grün verifizieren.
- **Zero-Loss-Spec-Sync** (5-Zeilen-Mini-Schritt aus `ROADMAP_PROGRESS.md`, Zero-Loss-Audit mit `0` Verlusten).
- **ZIP-Hygiene:** Nur das neue Projekt- & Spec-ZIP-Paar im Repo-Root behalten (`TACTICAL_WARFARE_p5a.zip` & `TACTICAL_WARFARE_SPECS_p5a.zip`, mit `unzip -tq` prüfen; ältere Root-ZIPs entfernen).
- Erst lokal committen, Ergebnisse melden und **auf mein OK warten, bevor du auf GitHub (`git push`) pushst!** Danach die direkten GitHub-Links zu den neuen ZIPs (Programm & Spec) anzeigen.
- **Pflicht-Folge-Prompt (`ROADMAP_PROGRESS.md` #8):** Am Ende automatisch einen fertigen Copy-Paste-Prompt für die nächste `NEXT`-Phase (`v1.9-ui`) im selben Stil ausgeben (inkl. Einfügeblock für weitere Bugfixes/Änderungen & Vorab-Prüfung auf Phasen-Zuordnung/Spec-Eintragung).
```

---

## Detail-Checklisten — Archiv & Offene Phasen

> **Abgeschlossene Detail-Checklisten (`Phase 0` bis `v1.9-p2b`):** siehe [`docs/ROADMAP_ARCHIVE.md`](ROADMAP_ARCHIVE.md) (100 % Zero-Loss ausgelagert).

### P5a — Kern-Pacing, Chip-Laufzeit-Executoren, `DOME_SHIELD` & Kampffeld-Fluss (`NEXT` — 11 Punkte)
- [x] **`[IMPLEMENTED Stufe 3]`** `DEBT-POSS`: `possession.js:879 updateAutonomousBots()` sauber in `botManager.js` entflochten
- [x] **`[IMPLEMENTED v1.9-p2b]`** `#29` `ENGAGEMENT_RANGE_CONFIG`-Kern (`G1/G2`-Kern vorgezogen, ersetzt `nearestEnemyDist > 3.5` in `chipEvaluatorCore.js`)
- [ ] **`P5A-CHIP-EXEC` (`src/gameplay/botChipExecutors.js`):** Fehlende Chip-Laufzeit-Executoren (`04` §2: `A_COVER`, `A_PEEK`, `A_INTERACT`, `A_FLANK`-Finish, `A_MINE`, `A_GRENADE`, `A_TAUNT`, `A_SMOKE_COVER`, `A_PLACE_MINE`, `A_TOW_OR_ESCORT`, `A_DOME_SHIELD`, `A_BURROW`/`A_PLANT_C4`/`A_BURROW_MINE`/`A_SAPPER_DETONATE`, `A_GROUND_SLAM`, `A_RECOVER_CORE`, `A_TOW_ALLY`, `F_REPORT`, `F_REQUEST`, `F_SYNC`, `F_DISTRESS_BEACON`, `F_REQUEST_SUPPLY`); `main.js` übergibt `sapperSystem` & `wreckSystem` neben `itemsSystem` an `botManager.update()`
- [ ] **`DOME_SHIELD`-Ausbau & Schutz-KI:** Einweg (von innen schießen erlaubt), Regen-Störung `<=1 Hz` + planbare Energie-/Streu-Kosten, Farbstufen-/Ring-Status, KI-Schutz-Rückzug (`<50% HP`/`<=15m`/`<=4` Bots/Glocke)
- [ ] TTK-Uplift (`+40–60%` Basis-HP + Deckungsschutz) & `UPLINK_COOLDOWN_SEC=6..8s` (ohne `EMERGENCY_EJECT` & `test_mode`)
- [ ] `TAB`-Visier im Solo-Modus auf **`0.20x` Zeitlupe** umstellen (Multiplayer bleibt Echtzeit)
- [ ] `G1/G2` `RANGE_KEEPING_BASE`-Rest (`±1.5m` Hysterese, `rangeOverride:true`-Flag, `S_OPTIMAL_RANGE` unberührt) + `WEAPON_RANGE_CONFIG.applyToBots` prüfen + `K4` Search & Secure (`C_NO_ENEMY`) + `G9` Tür-Engpass-Spezial-Audit
- [ ] `Kritik #7` `UI_DIRTY_FLAG_THROTTLE` (`dirty`-Flags `15–20 Hz` für `eventBus`-UI-Listener) & `Kritik #10` Anti-Autobattler-Balance
- [ ] **`P5A-BATTLEFIELD-FLOW` (`v1.9-plan4`):** `A_SMOKE_COVER` blockt KI-`LOS` (`6–8s`); `2–3` intakte `TILE.WINDOW`/Gebäude (`3–4` groß); KI schießt per `allowBreakableSightline` durch `WINDOW` (**Guardrail `voxelDdaWeapons.test.js:100`**); `TILE.CRATE` nur Spieler/Kreuzfeuer (kein KI-Ziel); `window_break`/`crate_break` mit `(x, z)`; `buildMine()` Default `allowContours`
- [ ] **Pad-Split (`TILE.MED_PAD` vs. `TILE.RESUPPLY`):** `TILE.RESUPPLY` = reines Munitions-Pad (`+50%` Ammo, Gold-Amber-Patrone, **Guardrail `voxelDdaWeapons.test.js:121`**); neues **`TILE.MED_PAD`** = Heil-Pad (`+20%` HP alle `4.0s`, `>3.0s` ohne Beschuss, grünes `+`-Kreuz, `1–2` symmetrisch pro Arena)
- [ ] **Opportunistisches KI-Item-/`MED_PAD`-Aufsammeln:** `<=14m` direkte `LOS`, `<75% HP`/`<65% Ammo` oder `!isFiring` + Nutzen (blockiert bei Prio-5-Notfallrückzug oder `HALTEN`/`WAIT`)

### v1.9-ui — Sci-Fi Glass/Bezel UI-Design-Tokens, Hauptmenü-Redesign, Waben-HUD & Kill-Feed (`PENDING` nach `P5a` — 7 Punkte)
- [ ] Globale Design-Tokens in `src/ui/theme.css` (`0` FPS-Verlust): abgeschrägte dunkle Glas-Panels (`clip-path`/SVG, `backdrop-filter: blur(8px)`), feine `1px`-Stahl-Bezel & Eck-Details, glühender Primär-CTA (`#38bdf8`)
- [ ] Hauptmenü im Referenz-Stil (`08_SPEC` §10, Branding bleibt **`TACTICAL WARFARE`**): Top-Pill-Statusbar (`SCRAP` gold, `POWER-SCORE` blau, `BRACKET`, `RATING`), 5 matte Stahl-Buttons mit Linien-Icons + Untertiteln, schlanke Fußleiste; `#tw-menu-testmode`, `[LIVE-GALERIE]`, `Arena-Duell [VORSCHAU]` & Quests erhalten
- [ ] **Hauptmenü-Hintergrund wählbar:** Live-Arena-Überflug (Default) ↔ 3D-Hangar (`worldRenderer.setHangarMode(true/false)`)
- [ ] **Waben-Munitions-HUD (`v1.9-plan2`, rechts unten):** 3er-Hex-Cluster (Haupt-Wabe Magazin + 6-Segment-Hex-Rand + Reload-Sweep; obere Neben-Wabe Reserve; seitliche/untere Neben-Wabe Waffe & Slots `1–3`)
- [ ] **Kontrast-Fadenkreuz & Hitmarker (`v1.9-plan2`, kein blasses Weiß/Cyan!):** `2.5–3×` größer (`36–44px`), `3px` Balkenstärke + `2px` `#05080d`-Außenkontur, 6 SVG-Presets (`#39FF14`/`#FF1744`/`#FF6D00`/`#FFD600`, Panzer `#FFB300`+`#00E676`), Hitmarker (`<=0.10s`: `#FFD600`/`#2979FF`/`#FF6D00`/`#FF1744` Doppel-X)
- [ ] **Waben-Formations-HUD (`v1.9-plan2`):** `#tw-formation-hud` als `64–72px` Bienenwabe mit Spieler zentral + allen Bot-Markern in **Sechseck-/Wabenform** (keine runden Punkte)
- [ ] **Kompakter Taktik-Kill-Feed (`#tw-kill-feed`, `v1.9-plan4`):** Oben rechts, max `4` Zeilen, `4.5s` Fade, Comic-Badges (`HEADSHOT`/`OVERKILL`), gedrosselt via `UI_DIRTY_FLAG_THROTTLE`

### v1.9-audio — Räumliches Audio & Mixing (`SPATIAL_AUDIO_CONFIG`, `PENDING` nach `v1.9-ui`)
- [ ] `SPATIAL_AUDIO_CONFIG` (`src/config/uiAudioConfig.js`) + `audioEngine.updateListener({ x, y, z, yaw, mode })`
- [ ] Hörkreise & Drohnen-Mix: Fremd-Schritte `0–14 m` (max `3`, Drohne aus), Motoren/Drohnen `0–22 m` (max `2`, Drohne aus außer `cargo_drone_hum`), Schüsse `0–45 m` (Drohne `~45–60 %`), Explosionen `0–95+ m` (max `4`, Drohne `~70 %`), Funk/UI `100 %`
- [ ] `StereoPannerNode` + Distanz-`lowpass` (`18 kHz -> 3.5 kHz -> 650–900 Hz`), Cull *vor* Play/Decode, globales SFX-Cap (`~20–24`), Explosions-Delay (`<=0.22 s`), kurzes Ducking (`-6 dB`/`~0.4 s`), Micro-Pitch (`±5 %`), Schritt-Cooldown (`~0.35–0.5 s`); optional später Wand-Dämpfung (`LOS`)
- [ ] **`+17` neue Keys (`129 → 146`, alle mit `synth`-Fallback, überschreibbar per `.wav`/`.mp3`, `< 1 Hz`):** `low_hp_vent`, `low_hp_pulse`, `low_hp_servo_glitch`, `hit_armor_heavy`, `hit_explosion_muffle`, `squad_callout_fire`, `squad_callout_warn`, `squad_callout_support`, `squad_callout_kill`, **`announcer_headshot`**, `mortar_incoming`, `bullet_near_miss`, `prop_metal_clang`, `prop_glass_lamp`, `prop_steam_hiss`, `prop_ceramic_shatter`, `prop_barrel_boom` + **`crate_break` 2-Schicht-Holz-Synth** + **Last-Stand-Musik-Layer (`<=2` Bots/Team)**

### v1.9-gfx1 — Notebook-sicheres Grafik-, Bot-, Wetter-, Comic-Outline- & Mauer-Upgrade (`PENDING` nach `v1.9-audio`)
- [ ] Neuer `ENHANCED`-Preset in `GRAPHICS_PRESETS` + zentraler `detailLevel: 0 | 1` (`unitBuilders.js`/`propBuilders.js`): `0` = aktueller Notebook-Stand (`STANDARD` `60 FPS`), `1` = Übergangs-Kragen/Fasen an 90°-Stößen + größere Rest-`BoxGeometry` angefast (`bevelSegments: 1` bleibt!)
- [ ] Prozedurale Bot-Detail-Basis (zusätzliche Panzerplatten/Kragen/Edge-Wear-Texturen; `.glb`-Drop-In-Pfad `public/models/<id>.glb` bleibt offen!)
- [ ] Kostenlose `STANDARD`-Politur (`textureAtlas.js`): schärfere Blechstöße/Nieten/Schmutzverlauf, gebackene Sockel-/Kontaktschatten (1 Draw-Call), abgestimmtes Fill-Light
- [ ] **Wetter-Sprites statt Boxen (`src/world/weatherParticles.js`, 1 Draw-Call)**: weiche Billboard-Schneeflocken (`BLIZZARD`/`WINTER` + `sin`-Taumeln), weiche Nebelschwaden (`DENSE_FOG`), Staub-Sprites (`SANDSTORM`), runde Funken (`ION_STORM`), feinere Regenstriche (`RAIN_LIGHT`/`RAIN_HEAVY`)
- [ ] **`D1–D4` vorgezogen aus Phase 8**: `D3` (Bodenpfeile, Warnschilder, Sektor-Nummern, Gefahrenstreifen, hängende Wandkabel, Rohre, Wandlampen-Gehäuse), `D2` (Comic-Wandlampen an/aus/sanftes Flackern **`<=1 Hz`** + additive Fake-Lichtkegel & Boden-Glow auf `STANDARD`/`ENHANCED`/`HIGH`), `D1` (Ketten-/Ölspuren-Ringbuffer max `200` Decals), `D4`-Basis (sparsame Dampf-/Staubschwaden)
- [ ] **Live-Preset-Wechsel (`setGraphicsOptions()`):** `weatherPool`-Rebuild, `renderer.toneMapping`, `unitBuilders.init({ preset })` & `propBuilders.init({ preset })` (`detailLevel`) live einhängen (`antialias` bleibt WebGL-Kontext-Flag / Reload-Ausnahme)
- [ ] **`v1.9-plan2`-Zusätze:** Mörser-Warnring außen → innen (`0.96 -> 0.08 * baseR`, `v1.9-p1c` `0.34 -> 0.62` `[SUPERSEDED]`), Waben-/Technikplan-Wandtexturen (`textureAtlas.js`, `0` Extra-DC), Low-HP-Funken/Rauch/Ölspur statt Klötzen (`size: 0.55`) + Bot-Humpeln (`<30% HP`) + **sofortiger Heilungs-Reset (`>=30% HP`)**, optionale 2D-Visier-Randtropfen/Frost (abschaltbar, `0` Bot-Rüstungs-Last)
- [ ] **`GFX1-COMIC-UNIFY` (`v1.9-plan4`):** Chunk-gebatchte `BackSide`-Outlines für `crate`/`breachWall`/`column`/`pedestal`/`gate`/`switchBox` (ohne `wall`-Gitter!), 1-DC-Outlines für `solidPool.drops`/`wrecks`, Fresnel-Ink-Rim im `solidPool.smoke`-Shader (`0` Extra-DC), `#05080d`-Rand für Warnringe/Parabel, längere Mörser-Rauchspur (`1.0–1.3s`), dauerhafte `DECAL_SCORCH`-Krater, Support-Strahlen (`engi` grün / `mule` gold-amber)
- [ ] **`GFX1-PERIMETER-LIFE` (`v1.9-plan4`):** **glatte 6-Seiten-Hex-Außenmauer** (`getHexVerticesWorld()`, Grid unverändert!) + `6` Eck-Bastionen (`4` Rechteck) + Stützpfeiler/Betonsockel/Wehrgang/Sektor-Codes + **`perimeterTopType`** (Stacheldraht/Laserzaun/Panzer-Zinnen), **Home-Zone-Überdachung** (im Drohnen-/TopDown-Modus ausgeblendet) + **Werkbank-Kulisse** (Schweißfunken `<=1 Hz`), **wabenförmige Live-Arena-Anzeigetafel** (`1` DC, nicht rechteckig!), **zerstörbare Staffage-Props** (Lampen, Dampfrohre, Schaltkästen, Blech-/Gefahrengut-Fässer, Kübel/Sandsäcke, 0 Pathfinding-Risiko), **`2–4` Außenmauer-Deko-Bots** (Zuschauer, Wehrgang-Patrouille mit Duck-Gag, `REC`-Drohne)

### v1.9-feel1 — Ego-Immersion, Cockpit 1 & zentrale `CHASSIS_STATS`-Flags (`PENDING` nach `v1.9-gfx1`)
- [ ] **Zentrale `CHASSIS_STATS`-Flags (`src/config/unitsConfig.js`):** `bodyClass`, `hitHeight`, `eyeHeight`, `hasHeadHitzone`, `isDrone`, `isHeavyVehicle` & `viewmodelType` (ersetzt verteilte hardcoded Chassis-Sets)
- [ ] Bot-spezifische Ego-Augenhöhen (`CHASSIS_STATS[id].eyeHeight` in `01A` §7.5: `mine_dog`/`leech`/`mole_sapper` `~1.05m` bis `juggernaut`/`heavy_mortar_walker` `~2.20m`, Drohnen `flightAltitude`)
- [ ] 5–6 modulare 3D-Viewmodels an der Ego-Kamera (**inkl. `EdgesGeometry(20°)` + `BackSide`-Comic-Outlines!**) + gedämpfte **Servo-Trägheit (`3–5°` Sway/Lag)** & Gang-Bobbing
- [ ] Panzer-Steuerung (`siege_tank`, `light_apc`, `heavy_mortar_walker`): `W/S` Gas, `A/D` Wanne (`bodyYaw`), Maus = Zielrichtung, Turm (`turretYaw`) zieht mit `CHASSIS_TURN_RATES` weich nach + Doppel-Fadenkreuz (**Amber `#FFB300`** Maus vs. **Smaragd `#00E676`** Rohr)
- [ ] Zerstörbares-Fadenkreuz: `computeCrosshairTarget()` prüft zusätzlich `TILE.WINDOW`, zerstörbare `LOW_WALL`/`BREACH_WALL` & Kisten via `raycastWorld()` (`#FF6D00` in Reichweite / `#FFD600` außer Reichweite)

### v1.9-feel2 — Ego-Immersion, 18-Bot-Dynamik & Ballistik-Show 2 (`PENDING` nach `v1.9-feel1`)
- [ ] **`FEEL2-EGO-DEATH` (Ego-Tod-Sequenz, `03` §3, `05A` §10, `08` §10):** Synchroner Kamera-Sturz nach Gewichtsklasse (`playerController.js`, ab `P5c` inkl. `lastHitDir`) + statisches SVG **`#tw-death-visor`** (Glasriss + dezente dunkle Öl-/Rußspritzer, `<=0.08s` Impuls, kein Stroboskop!) + Hex-Waben-Iris (`--hex-open: 1 -> 0`) + zentraler roter `SIGNAL LOST`-Punkt → Cut → Uplink-Bezier-Kameraflog (`0.45–0.65s`, FOV `75°→90°→75°`, `SYNCING CHASSIS`) bzw. Re-Boot-UI *(einfacher `0.45s`-Riss + `+2.5m`-Aufsteigen `[SUPERSEDED by v1.9-feel2 Ego-Tod]`; **Guardrail `possession.onBotDeath().duration === 0.8` in `tests/possessionController.test.js:97–98` bewahren!**)*
- [ ] **3rd-Person-Schuss-Dynamik aller 18 Einheiten** (`0` Extra-DC, reine Pivot-Transforms im Fokus-Modul **`src/world/models/unitAnimations.js`** inkl. `CARGO_DRONE`, `07_SPEC` §12) + **Sieges-Geste** überlebender Bots bei `VICTORY`
- [ ] **Comic-3D-Projektile (`InstancedMesh`-Paar, `2` DC, `BackSide`-Outline `scale 1.15–1.18`)** für `MORTAR`/`HEAVY_MORTAR`/`TANK_CANNON`/`ROCKET_LAUNCHER` (später Granaten/`A5`, ersetzt plain `glowPool.beacons`-Boxen `[SUPERSEDED by v1.9-feel2]`) + Ego-only Patronenhülsen (`<=20`, `0.8s`) + **Mündungs-Nachqualm** (`1.0–1.5s`, orange Lauf-Glühen `juggernaut`)
- [ ] Tageszeitabhängiger **3D-Sniper-Volumen-Laser** (`InstancedMesh`, Durchmesser `~0.022–0.035m`, `MAX_SNIPER_LASERS=16`, kein `1px`-Line, Tag `~0.18–0.22` / Dämmerung `~0.42` / Nacht `~0.68–0.78`)
- [ ] Optionale **Geschoss-Kamera** (`V` nach Mörser-/Granat-Abschuss, `1.2m` hinter Projektil bis `0.25s` nach Einschlag, **Sofort-Abbruch** bei `player:hit` oder Loslassen)

### v1.9-p3 — PRE-P5-Welle Paket 3: Granaten & Chip-Guide (`PENDING` nach `v1.9-feel2`)
- [ ] `#27` Granaten-Erweiterung (Bot-Zuordnung vorher mit User abstimmen)
- [ ] Vollständiger 62-Chip-Explain-Guide für `#tw-chip-explain-modal` + Rest-Feinschliff *(erbt `v1.9-ui`-Look!)*

### P5b — Taktik-Komfort, Kontext-Radial, Synergien & `MMB`/`Y`/`Q`/`B`-Entwirrung (`PENDING` nach `v1.9-p3`)
- [ ] **`P5B-RADIAL-MMB` (`src/ui/tacticalRadial.js`):** **`MMB`/`KeyY` halten (`>0.25s`)** = primäres Taktik-Kontext-Radial-Menü (Formationen, Flanken, Direktbefehle); **`MMB`/`KeyY` kurz (`<=0.25s`)** = Smart-Ping + automatische **Commander-Fokus-Markierung** (`bot.markedTimer = 12–15s`, nahe KI `<=30m` fokussiert); **`KeyB`** = Waffenrad; **`KeyQ`** = konfliktfreies `CMD_WAIT` *(`MMB -> Waffenrad` / `KeyQ -> Commander-Fokus` `[SUPERSEDED by P5b]`)*
- [ ] `G4` `FREE_LOOK` auf `AltLeft` (`cameraYaw` vs `bodyYaw`) (`Kritik #11`)
- [ ] `G8` Go-Code (`8.0s` Einmal-Impuls) vs. persistente Direktbefehle; `G5/G6` Formation-Lock & Formationen als Profi-Shortcut auf **`H+1..4`** *(konfliktfrei zu `F+1..4` Flanke!)*: Halbrund-/Kreis-/Linie-/Keil-Squads (Toggle) + Formations-Radar-Ring (`~72×72px`)
- [ ] **3D-Waben-Boden-Formationsvorschau** (`#FF9100`, inkl. belegter Slots, Wand-Snap, sofort weg beim Loslassen von `F`/`H`)
- [ ] `G7` Rundradar-Bot-Statusfarben (grün/rot/gelb/blau, Colorblind-Formen, `1x/s`-Update)
- [ ] `K8` `TAB`-Visier Trupp-Auswahl (`1–5` Einheiten + Formation)
- [ ] **Artillerie-Leitstrahl / Spotter-Synergie (`v1.9-plan4`):** Durch Spieler/`spotter_drone`/`awacs_rover` (`F_MARK`) markierte Ziele geben eigenen Mörsern **`-35%` Streuung** + blinkenden Ziel-Ring; **Squad-Funk-Einzeiler** (`1.8s` + `squad_callout_*`); **3D-Befehls-Quittung** (`cmd_*` + gestrichelter Ping-Impuls)

### P5c — Trefferzonen, Sniper-Headshot-KI, Comic-Explosionen & Treffer-Feedback (`PENDING` nach `P5b`)
- [ ] **`HITZONE_CONFIG` (`E1/E2/E3/E5`, ohne `E4`):** `enabled=true`, gelöst über relative Trefferhöhe `relY = (hitPoint.y - baseY) / hitHeight` (`CHASSIS_STATS.hitHeight` statt `1.75m`) + 2D-Dot-Product (`back 1.25x`), **kein Multi-Collider-Mesh!** `head > 0.78` (`1.5x`, `+0.5s Stun`), `torso 0.34..0.78` (`1.0x`), `legs < 0.34` (`0.75x`, `-30% Slow 3s`); **`arms 0.6x` `[SUPERSEDED by P5c]`** *(mit `torso` zusammengelegt)*; Fahrzeuge/Drohnen: kein Humanoid-Headshot-Stun (`back 1.25x` + opt. Antriebs-Slow `relY < 0.30`); `battleScars` max `3` bei `dmg >= 20`
- [ ] **KI-Zielhöhe (`aimHeightRatio`) & Sniper-Headshot-KI (`04` §7):** Standard-KI `relY ≈ 0.52` (CoM + natürliche Streuung); `ghost`/`SNIPER_RIFLE`/`RAILGUN` zielt auf `relY ≈ 0.86` bei stationären/markierten (`F_MARK`) Zielen mit `sniperAimPrep` + 3D-Laser-Telegraphing, senkt bei `speed > 2.5 m/s` auf `relY ≈ 0.65` + leichter Jitter (Anti-Aimbot)
- [ ] **`HIT_IMPACT_CONFIG` (`01A` §7.4, `05A` §10):** `hitRock`-Federung (`4–7°` schwer, `0` Kollisions-Risiko), kaliber-/masseabhängiger Pushback (`<=1.0 m/s`, SMG/MG `0 m`, Wand-Clamp, **wiederverwendet `CROWD_SEPARATION_CONFIG.massByChassis`**), Heavy-Hit-Stagger (`dmg>=18–20%` oder schwere Waffe, `staggerImmuneSec 2.0–2.5 s`: `fireCd +0.35–0.55 s`, `reloadTimer +0.30–0.45 s` ohne Reset auf `0`, opt. Suppression-`+spread`), Ego-Kamera-Kick (`1–2°`), größerer `#tw-damage-dir`-Bogen (`~220 px`) + Richtungs-Randglow + `<15% HP` statische Scanline (+ `combatHud.js:686`-Kommentar `0.52s -> 0.10s`)
- [ ] **`P5C-COMIC-VFX` (`src/world/explosionEffects.js`):** Gezackter **3D-Comic-Stern + schwarze `BackSide`-Outline** im `InstancedMesh` (`1–2` DC, ersetzt uniforme Kugeln `[SUPERSEDED by P5c]`), 3 Phasen (`<=0.10s` Peak-Cap, **2-Ebenen-Rauchpilz** aus `solidPool.smoke`), **5 differenzierte Bot-Profile**, **2-farbiger Comic-Zacken-Mündungsblitz**, **Naheinschlag-Druckwelle `<6m`** (`hit_explosion_muffle` + Kameraruck)
- [ ] **Headshot-Kopf-Explosion (`unitAnimations.js`):** Bei tödlichem Headshot auf `hasHeadHitzone: true` → `headPivot.visible = false` + kleiner Comic-Pop + dunkler Hals-Funke/Öl-Puff; **Pflicht-Reset `headPivot.visible = true` bei Respawn/Wiederverwendung**
- [ ] **Overkill-Zerfall (`unitAnimations.js`):** Tödlicher Treffer durch `TANK_CANNON`/`ROCKET_LAUNCHER`/`MINE_C4`/`A_OVERLOAD` → direkter Comic-Burst + kurze Trennung der Pivot-Teile (**`MAX_DISMEMBER_BOTS = 6`**, 1× Boden-Bounce, Ausblenden/Schrumpfen `0.7–1.2s`, Overflow-Fallback `solidPool.debris`)
- [ ] **2-Stufen-Panzertod (`light_apc`, `siege_tank`, `awacs_rover`):** Normal-Kill = Wannen-Ruck + Turm verkantet + `0.45s` Stichflamme -> Burst; schwerer Anti-Tank-Kill = sofortiger Durchschlag-Blitz + nach `0.15s` **fliegt beim `siege_tank` der Turm/Lukendeckel `2–3m` rotierend hoch** + Rauchpilz
- [ ] Richtungsabhängige Kopftreffer- & gewichtsklassierte **Todesanimationen aller 18 Bots** (`lastHitDir`, `juggernaut`/`heavy_mortar_walker` langsam kniend + `0.25s` verharrend), **Ego-Defekt-Glitch** (`<25% HP`, sofortiger Heilungs-Reset `>=30% HP`), `A5` (3 Granat-Typen), `A8` (Einschlag-Blitz `<=0.10s`), `C1` (Turm-Pitch/Motor-Vorlauf), `C5` (Sim→Renderer-Vertrag), **Comic-Treffer-Callouts** (`HEADSHOT!`/`ARMOR!`/`SHIELD BREAK!`/`OVERKILL!`, max `8` 2D, abschaltbar) + **`announcer_headshot`**, **lesbare Nachlade-/Deploy-Signale schwerer Gegner**

### v1.9-gfx2 — High-End GPU-Grafikpaket (`HIGH` & `ULTRA`, `PENDING` nach `P5c`)
- [ ] **`HIGH`**: Echte Kamera-nahe ShadowMap (`1024–2048px`), PBR Normal/Roughness `256px`, Regen-Spritzringe + nasse Glanzflächen (`roughness` reduziert), Wetter-Pools `600–800`, stärkere `D4`-Partikel, **schwenkende Suchscheinwerfer** (`EVENING`/`NIGHT`, `2–4` Eck-Bastionen, `<=0.3 Hz`, additiver Lichtkegel + Boden-Lichtkreis)
- [ ] **`ULTRA`**: `detailLevel: 2` (`bevelSegments: 2`, Zylinder `12–16` Segmente, Hydraulik/Schulter-Pods/`engi`-Dreiecksketten), **`IBL/PMREM` (`RoomEnvironment`)**, **additive God-Rays + Hallennebel**, kühl/warme Farb-Dramaturgie, `PCFSoftShadowMap` (`2048–4096px`), `512px` PBR Normal/Roughness/AO, **gepoolte echte `SpotLight`s (`4–8` nächste Nacht-Wandlampen + schwenkende Suchscheinwerfer mit Staub im Kegel)**, `1200–2500` Schneeflocken (Tiefenstaffelung), Pfützen-Spiegelung (`RAIN_HEAVY`), dichte `D4`-Volumenschwaden, `ION_STORM`-Lichtbögen, **optionaler Comic-Outline-Toggle** (Default `AN` auf `STANDARD`/`ENHANCED`, Default **`AUS`** auf `HIGH`/`ULTRA`), `EffectComposer` + dezentes **Epilepsie-capped Bloom** (`<=0.10s`/`<=1 Hz`) + ACES Tone Mapping + leichtes SSAO; **ohne Hardware-Sperre** (optionaler UI-Hinweis `starke GPU empfohlen`, live umschaltbar via `setGraphicsOptions()`); **`v1.9-plan2`**: nasser PBR-Glanz & leichter Frost-Tint; **`v1.9-plan4`**: **Last-Stand-Alarm-Amber (`<=2` Bots/Team, `<=0.5 Hz`)**

### Phase 7 — Bot-Upgrades & 3-Säulen-Release-Feinschliff (`PENDING` nach `P5c` / `v1.9-gfx2`)
- [ ] `BOT_UPGRADE_CONFIG` (`J1/J3–J8`, **ohne `J2`**) — 10 Attribute aus `01A` §7.2 mit harten Caps (`Speed <= +15%`, `HP <= +25%`, `Armor <= -35%`, `PS <= +200`/Bot, Boss ausgeschlossen, `50%` Respec, Attribut-Caching)
- [ ] Werkstatt-Attribut-Panel (`J6`), Power-Score/Bracket-Integration & Save-Migration (`botUpgrades`)
- [ ] 3-Säulen-Release-Fokus schärfen (Bootcamp, Solo/Squad, Survival) + Missions-Elemente `H1`, `H3` (Torzyklus `20s/50s` in `simDt`!), `H5` (Endboss ohne Chip-Logik)
- [ ] **Zusatz (Option `OPT-BC20`)**: Bootcamp auf `20–30` langsam ansteigende Level erweitern

### Phase 6 — Zerstörbare Deckung, `F1/F5/F6` & Groß-Skalierung (`DEFERRED`)
- `COVER_HP_CONFIG` (`F2–F7`, **ohne `F8`**), `F1` (`A_DUCK`/`C_DUCKING`, Katalog `62 -> 64`), `F5` Apparaturen-VFX, `F6` Gebäude `<=3.5m`, atomare `arenaGridMutation` (`mapRevision++` + BFS/Worker/Chunk-Sync), `4x4m` Spatial Hash Grid (`>300` Units), A*-Heuristik (`>350x350`), `replayRecorder` `Float32Array`-Ringbuffer.

### Phase 8 — WebRTC-Multiplayer, Editor-Baukasten, `K6/K7/K8` & Atmosphäre (`DEFERRED`)
- `src/net/webrtcDuel.js` (`1+5` Stern, binäre Deltas, STUN+TURN, Client-Side Prediction `0.3m`, `mapRevision`-Events, `H6` Koop-Boss), **`K6` `NEUTRAL_HOSTILE` voll**, **`K7` `BUILDING_CONFIG`/`BUILDING_PREFAB_CONFIG`**, **`K8` Turm-Tür**, `I1–I5` Gebäude-Baukasten-Editor, `D1–D4` Atmosphäre *(vorgezogen -> `v1.9-gfx1` / `v1.9-gfx2`)*, `K2/K3/K5`, `H2/H4`.

---

## Explizit gestrichene Punkte (`[NON-GOAL]`)
- `E4` Blutung / Traumatischer Schock (`Kritik #14`)
- `F8` Decken-HP / Decken-Löcher (`Kritik #15`)
- `K1` 2-Ebenen-Vertikalität (`FLOORS > 1`, `Kritik #15`)
- `J2` 12 neue Bot-Attribute (`Kritik #16`)
- Umbau von `mortar` auf 4 Spinnenbeine (User-Entscheidung: bleibt 2-beinig)
- `HITZONE_CONFIG` `arms = 0.6x` (`[SUPERSEDED by P5c]` — mit `torso` zusammengelegt)

---

## Optionale Doku-Hygiene (`docs/` only, jederzeit einschiebbar)
- [ ] **`HYGIENE-01D` — Optionaler Split `01C → 01C + 01D` (Zero-Loss nach Muster `05A/05B`):** `01C_SPEC_WORLD_META_UI_AUDIO.md` (`178` Zeilen, Misch-Container) splitten in `01C` (Umwelt/Ökonomie/Meta/Trophäen/Ränge) + `01D_SPEC_AUDIO_AND_KEYBINDS.md` (`129` Audio-Keys & Keybinds), inkl. Aktualisierung aller Verweise in `SPEC_INDEX.md` & Tests + Zero-Loss-Audit (`0` Verluste).
- [x] **`HYGIENE-MODULAR` (Doku-Teil):** `docs/ROADMAP_ARCHIVE.md` & `docs/CHANGELOG_ARCHIVE.md` (100 % Zero-Loss ausgelagert), ZIP-Hygiene-Regel & Fokus-Modul-Schnitt (`botChipExecutors.js`, `weatherParticles.js`, `unitAnimations.js`, `explosionEffects.js`, `tacticalRadial.js`) + zentrale `CHASSIS_STATS`-Flags in den Specs verankert.
- [x] **`HYGIENE-CODEMAP`:** Funktions-Anker für die 5 größten Dateien (`worldRenderer.js`, `unitBuilders.js`, `ui.js`, `chipEditor.js`, `botManager.js`) in `docs/specs/SPEC_INDEX.md` §3.1 hinterlegt.
- [x] **`HYGIENE-CHECKLIST`:** Kompakte 5-Zeilen-Doku-Checkliste (separater Mini-Schritt nach `npm test && npm run build`) oben unter `Pflicht-Protokoll` verankert.

---

## Handbuch-Bauplan (`MANUAL-HTML` — Trigger: **„erstelle Handbuch“**)
> **Sobald der User in einem Chat *„erstelle Handbuch“* sagt, genau so vorgehen (kein 70-Seiten-Monolith in einem Prompt!):**
1. **Single-Source-of-Truth-Generator (`scripts/buildManual.mjs` + npm-Script `"build:manual"`):**
   - Liest **live** aus `src/config/*.js` (nie Zahlen von Hand abtippen!): alle **18 Einheiten/Chassis**, **20 Waffen**, **62 Chips**, **17 `DEFAULT_CHIP_CONFIGS`** (Standard-Boards), **Keybinds**, **Spielmodi**, **Grafikstufen** (`GRAPHICS_PRESETS`) und **Umwelt-/Wetter-Configs**.
   - Baut daraus **1 eigenständige Offline-HTML-Datei**: `docs/manual/TACTICAL_WARFARE_HANDBUCH.html` — mit festem **Inhaltsverzeichnis** (Sidebar + Sprungmarken), **Volltextsuche**, **Filter** (Chip-Kategorie / Einheit), Dark-Mode im Spiel-Stil und **Druck-/PDF-CSS** (`Strg+P` → PDF für Tester).
   - **Synergie mit `v1.9-p3`:** Nutzt dieselbe 62-Chip-Explain-Datenquelle wie `#tw-chip-explain-modal` (null Doppelarbeit!).
2. **Prosa-Kapitel häppchenweise in `docs/manual/chapters/01..08.md` pflegen** *(kontingentschonend — erst Kapitel `01` als Tester-Quickstart, Rest pro Bedarf in 1–2 Kapiteln pro Lauf)*:
   - `01_schnellstart_steuerung.md` — Schnellstart, `WASD`, `TAB`, Drohne, Testmodus *(sofort als Mini-Tester-Handbuch nutzbar!)*
   - `02_spielmodi_missionen.md` — Bootcamp, Solo/Squad, Missionen, Survival, PvP/WEGO
   - `03_einheiten_guide.md` — Rolle, Stärken, Konter *(Stats auto-generiert)*
   - `04_waffen_deckung_umwelt.md` — Ballistik, Ricochet, Deckung, Tageszeit, Wetter *(Tabellen auto-generiert)*
   - `05_chips_standard_builds.md` — 62 Chips, Fehler-Symbole (`!`/`!!`/`?`/`↓`/`X`), 17 Standard-Boards *(auto-generiert)*
   - `06_taktik_formationen.md` — Formationen, Befehle, Team-Synergien, Anti-Autobattler-Tipps
   - `07_werkstatt_editor_grafik.md` — Werkstatt, Progression, Editoren, Grafikstufen (`PERFORMANCE`→`ULTRA`)
   - `08_tester_faq_troubleshooting.md` — Bekannte Grenzen, Bug-Report-Tipps, Performance-Tipps
3. **Verifizierung:** `npm run build:manual` fehlerfrei + HTML-Link-/Anker-Check; danach Tester-Link/Datei bereitstellen (mit Hinweis auf `Strg+P` PDF-Export).
