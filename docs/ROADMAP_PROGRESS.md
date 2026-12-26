# ROADMAP_PROGRESS.md — LEBENDER PHASEN-TRACKER (TACTICAL WARFARE v1.9-ui -> v1.9-plan6 -> v1.9-ui-hf..P5d -> P7)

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

> *Hinweis zu „Empf. Modus“: Der User fährt Code-Phasen mit **Orchestrator + Gemini Neon High (Ultra)**. Die Spalte gibt daher nur die **Mindestempfehlung** an.*

| Phase | Titel | Status | Empf. Modus *(Mindest)* | Specs zum Laden (max. 2–3) | Commit |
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
| **v1.9-plan4** | **Spec-Freeze vor `P5a` (`docs/` only):** `P5A-BATTLEFIELD-FLOW`, `GFX1-COMIC-UNIFY`, `GFX1-PERIMETER-LIFE`, `AUDIO-COMMS-JUICE` (`129 -> 146` Keys inkl. `announcer_headshot`) | **`DONE`** | **Pro / High Reasoning** | `SPEC_INDEX`, `BACKLOG_TRACEABILITY` | `4a4e60e` |
| **P5a** | **Kern-Pacing, KI-Executoren, `DOME_SHIELD` & Kampffeld-Fluss (11 Punkte):** `src/gameplay/botChipExecutors.js` (`23` Chips), `DOME_SHIELD`-Ausbau & Schutz-KI, TTK (`+50%` HP, `CARGO_DRONE=60`), `UPLINK_COOLDOWN_SEC=7.0`, `TAB 0.20x`, `RANGE_KEEPING_BASE`, `uiDirtyThrottle.js` `18 Hz`, `ANTI_AUTOBATTLER_CONFIG`, `P5A-BATTLEFIELD-FLOW` (`32` Suiten / `164/164 PASS`, Hotfix `c79ea75`: `165/165 PASS`) | **`DONE`** *(Archiv: `ROADMAP_ARCHIVE.md`)* | **Pro / High Reasoning** | `00`, `01A`, `03`, `04` | `1328dc2` + `c79ea75` |
| **v1.9-plan5** | **Zero-Loss-Spec-Erweiterung (`docs/` only, nach `c79ea75`):** `STADIUM-GAGS-UI`, `STADIUM-GAGS-AUDIO` (`129 → 152`), `STADIUM-GAGS-WORLD`, `STADIUM-GAGS-BOTS`, `REPLAY-DEBUG-PRO`, `P7-SCRAP-BOSS-SHOW`, `NON-GOAL-PLAN5` | **`DONE`** | **Pro / High Reasoning** | `SPEC_INDEX`, `BACKLOG_TRACEABILITY` | `2e7c159` |
| **v1.9-ui** | **Sci-Fi Glass/Bezel UI-Design-Tokens, Hauptmenü-Redesign, Waben-HUD, Kill-Feed & Gag-UI (11 Punkte, `0` FPS-Verlust):** `hudVisuals.js`, `aiProfileCard.js`, Top-Pill-Statusbar, `#tw-tool-bg-mode`, Waben-Munition, 6 Kontrast-Fadenkreuze, `#tw-kill-feed`, Scope-Distanz, Bonus-MVP-Awards, Gag-Settings (`33` Suiten / `175/175 PASS`) | **`DONE`** *(Archiv: `ROADMAP_ARCHIVE.md`)* | Standard / Flash | `05A`, `08` | `d4562e4` |
| **v1.9-plan6** | **Zero-Loss-Spec-Konsolidierung (`docs/` only, nach `d4562e4`):** **`v1.9-ui-hf`**, **`v1.9-dbg` (`DEBUG-CAPTURE`)**, `v1.9-audio` (`129→130→157→159`), Split **`v1.9-gfx1a`/`v1.9-gfx1b`**, `feel1` 3D-Menü-Plate & Waben-HUD, `feel2` Boot-up/Idle, `v1.9-p3` Bot-Rufzeichen/Namen, `P5b`-Korrekturen (Abstände, EMP-„Störnetz“, Panzer überrollt, Minenhund-Explosion), Split **`P5c`/`P5d`** (`PYRO`/`GRENADIER`, `juggernaut`-Flamer weg, `docs/concepts/`), `176 → 187` Trace-IDs | **`DONE`** *(lokal / vor Commit)* | **Pro / High Reasoning** | `SPEC_INDEX`, `BACKLOG_TRACEABILITY` | *(dieser Commit)* |
| **v1.9-ui-hf** | **Hotfix nach `v1.9-ui` (7 Punkte):** Mörser-Warnring außen→innen (`0.96→0.08`, vorgezogen aus `gfx1`), Scope-HUD (`Ammo`+`Radar` über Vignette), `#tw-env-right`-Überlappung + HUD-Ecken-Check, reine Wabenform `.tw-hud-br`, **`aegis_shield_shatter`** (`129→130`), **`bot_hit`-Throttle** (`60 ms` / max `3` Voices), `F2`-Spickzettel (`Audio-Mixer`→`DevMode`); *Knack-Sound offen → Analyse nach `v1.9-dbg`* | **`NEXT`** | Standard / Flash | `01C`, `02`, `05A`, `08` | — |
| **v1.9-dbg** | **Flugschreiber `DEBUG-CAPTURE` (`src/tools/debugCapture.js`):** baut auf `replayRecorder.js`, `F8` Zyklus + `F9` Marker + `Shift+Mausrad` Radius (`10–80 m`, `#00d8ff`), `10 Hz`/`1 Hz`-Stub/`5 s` Keyframe, **40-Einheiten-Limit + Squad-Priorität**, Entscheidungs-Trace `evaluateCondition` (**Worker-Parität**), `STUCK`- & **`AUDIO`-Events** (Knack-Sound-Analyse!), `180 s` Auto-Stopp, `simTime`, `.twdebug.json.gz`, Vite-Commit-Hash, `debugCaptureLoader.js` *(kein Widerspruch zu `NON-GOAL-PLAN5`)* | `PENDING` | **Pro / High Reasoning** | `01C`, `04`, `05B` | — |
| **v1.9-audio** | **Räumliches Audio, Mixing & Stadion-Audio (`SPATIAL_AUDIO_CONFIG`):** `updateListener`, Hörkreise, `StereoPannerNode` + `lowpass`, Cull *vor* Play, Cap `~20–24`, Explosions-Delay, Ducking, Micro-Pitch, **`+27` Keys (`130 → 157`: `23` Bestand inkl. `mortar_incoming` `1.2 s/<=15 m` + `4` neu `low_ammo_ping`, `tank_crush_crunch`, `mine_dog_fuse_beep`, `emp_web_zap`)**, Garand-Ping, Multi-Kill-Pitch (`4 s`/Akkord), `weapon_ready`, Mörser-Plopp `180–220 Hz`, `crate_break`, Last-Stand, Radio-Bandpass, Portal-Durchsagen, Optionen | `PENDING` | Standard / Flash | `01C`, `08` | — |
| **v1.9-gfx1a** | **Notebook-Kern-Grafik, Wetter, `D1–D4` & Outlines (`ENHANCED` + `GFX1-COMIC-UNIFY` + LOD):** `detailLevel: 0|1`, `weatherParticles.js` (`1` DC), `D1–D4`, Live-Wechsel `setGraphicsOptions()`, Waben-/Technikplan-Wände, Low-HP-Funken/Humpeln/Reset, opt. Visier-Randtropfen, einheitliche Outlines, Mörser-Rauchspur `1.0–1.3s`, `DECAL_SCORCH`, Support-Strahlen, **`Bot-Animations-LOD` (`>45 m`/`>75 m`)** | `PENDING` | **Pro / High Reasoning** | `02`, `07` | — |
| **v1.9-gfx1b** | **Außenmauer, Kulisse, Waben-Anzeigetafel, Staffage & Mauer-Bots (`GFX1-PERIMETER-LIFE` + `GFX1-SCOREBOARD-TEST`):** glatte 6-Seiten-Hex-Mauer + Eck-Bastionen + `perimeterTopType`, Home-Überdachung + Werkbank („10W-40“-Becher, Sommer-Ventilator), Waben-Anzeigetafel (`1` DC, **Event-only**, MVP-Rufzeichen, `DOPPEL!`/`TRIPLE!`/`SCHROTTLAWINE!`, `LETZTER MANN STEHT`, Bot-Cam-Gag, Countdown; **auch im Testmodus fest `WELLE 1`, ohne Wellen keine Wellenanzeige!**), Comic-Megafone, Wand-Graffitis, zerstörbare Staffage, `2–4` Mauer-Bots (Gag-Entkopplung, `REC`-Blitz `shutter_snap`) | `PENDING` | **Pro / High Reasoning** | `02`, `07`, `08` | — |
| **v1.9-feel1** | **Ego-Immersion, 3D-Menü-Plate & 3D-Waben-HUD:** zentrale `CHASSIS_STATS`-Flags, **Sprint-FOV `+4–6°` & Lande-/Stopp-Dip `5–8 cm`**, **Uplink-Übernahme-Sprüche**, **3D-Menü-Plate** (reines CSS, `transform`/`opacity`, kein `backdrop-filter`, `prefers-reduced-motion`), **3D-Waben-HUD** (`0` DC, Helm-Trägheit abschaltbar, Riss-Overlay), 5–6 Viewmodels (Outlines, Kill-Striche, Fahrzeug-Wackelkopf), Panzer-Steuerung, Zerstörbares-Fadenkreuz | `PENDING` | **Pro / High Reasoning** | `01A`, `03`, `05A`, `07`, `08` | — |
| **v1.9-feel2** | **Ego-Tod, 18-Bot-Dynamik, Boot-up & Ballistik-Show:** `FEEL2-EGO-DEATH` (Guardrail `duration===0.8`), `unitAnimations.js` (`0` DC), Comic-3D-Projektile (`2` DC), Ego-Hülsen, Mündungs-Nachqualm, Sieges-Geste, **`1.5 s` Arena-Boot-up-Opening (aus im Testmodus/Schießstand)**, **Bastion-Pause Idle-Wippen**, 3D-Sniper-Laser, Geschoss-Cam (`V`) | `PENDING` | Standard / Flash | `02`, `03`, `05A`, `07`, `08` | — |
| **v1.9-p3** | **Granaten-Items, 62-Chip-Guide, Rufzeichen & Replay-Debugger:** `#27` Granaten-Items (Splitter/Rauch/Leucht; *Bot-Zuordnung übernimmt `GRENADIER` in `P5d`!*), 62-Chip-Explain-Guide, **editierbare Bot-Rufzeichen** (`ROSTNAGEL`/`BOLZEN`/`KIESEL`/`SCHRAUBE`/`ZANGE`) + **Squad-/Config-Benennung**, `REPLAY-DEBUG-PRO` | `PENDING` | Standard / Flash | `01A`, `01B`, `05A`, `05B`, `06` | — |
| **P5b** | **Taktik-Radial, Synergien & Gameplay-Korrekturen (`P5B-COMBAT-FIXES`):** `tacticalRadial.js` (`MMB`/`Y`/`Q`/`B`), `G4–G8`, `K8`, 3D-Waben-Vorschau (`#FF9100`), Spotter-Mörser `-35%`, Squad-Funk-Einzeiler, 3D-Quittung, Override-/FF-/Schild-Gags, **Abstandsprofile (`support_emp` `14–18 m`, `mine_dog` `10–12 m`, `mole_sapper` `8–10 m`, `aegis` bleibt `6.5–10 m`)**, **FF-Seitschritt (`>0.6 s → 2–3 m`)**, **Pflicht-Distanztest (`17` Chassis)**, **EMP-„Störnetz“** (einheitlich **`×2.5 + 4 s`** für Aegis & Dome, alle 7 Ziele), **Panzer überrollt kleine Bots** (`PLATTGEMACHT!`, Spieler `60 %` HP + `2 m`), **Minenhund-Todesexplosion** (`0/1/2/3 → 15/45/60/75 DMG`, `0.8 s` Fuse + 3 Bauch-LEDs) | `PENDING` | **Pro / High Reasoning** | `01A`, `01C`, `03`, `04`, `05A`, `08` | — |
| **P5c** | **Trefferzonen, Comic-Explosionen, Zerfall & Solo-Micro-Hitstop:** `HITZONE_CONFIG` (ohne `arms`/`E4`), Sniper-Headshot-KI, `battleScars`, `HIT_IMPACT_CONFIG`, `explosionEffects.js`, Headshot-Kopf-Pop, Overkill-Zerfall, 2-Stufen-Panzertod, 18-Bot-Todesanim, `A5`/`A8`/`C1`/`C5`, Comic-Callouts + `announcer_headshot`, Nachlade-Signale, Druckwelle `<6 m`, Salut/Panik-Flucht, **`P5C-MICRO-HITSTOP` (`35–45 ms`, nur Solo-Ego + Toggle)** | `PENDING` | **Pro / High Reasoning** | `01A`, `02`, `03`, `04`, `05A`, `07`, `08` | — |
| **P5d** | **Neue Bots `PYRO` & `GRENADIER` (`P5D-PYRO-GRENADIER`, `17→19` Chassis, `20→21` Waffen):** `juggernaut`-`FLAMETHROWER` entfernt (`heavy_assault_flamer` `[SUPERSEDED]`), **`PYRO`** (`170 HP`, Nachbrenner, Hitzeschild, Rücken-Tanks `×1.5` ersetzt `back 1.25×`, tiefes Watscheln-IK, Brandlache `1.5+2.0·f` m / `12 DPS` + `2 s` `6 DPS`, max `4`), **`GRENADIER`** (`140 HP`, `GRENADE_LAUNCHER` 6-Kammer-Trommel, Gurt-Munitionsanzeige, Aufscheuchen `3 s`, aufrechtes IK), `157→159` Keys (`grenade_launcher`, `fire_pool_ignite`), **vollwertig in allen Modi/UIs/Galerie `2×10=20`/Editoren/Codex/Wellen** (`HORDE_BASTION` W4/W5, `ENDLESS_SURVIVAL` W4/W6/W9 Brandtrupp), **19-Chassis-Distanztest** | `PENDING` | **Pro / High Reasoning** | `01A`, `01B`, `02`, `04`, `05A`, `06`, `07` | — |
| **v1.9-gfx2** | **High-End GPU-Grafikpaket (`HIGH` & `ULTRA`):** `HIGH` ShadowMap `1024–2048px`, PBR `256px`, Regen-Spritzringe; **`ULTRA`** `detailLevel: 2`, `IBL/PMREM`, God-Rays, `PCFSoftShadowMap` `2048–4096px`, PBR `512px`, `4–8` gepoolte `SpotLight`s, `1200–2500` Schneeflocken, Outline-Toggle (Default `AUS`), Bloom, Suchscheinwerfer, Last-Stand-Amber | `PENDING` | **Pro / High Reasoning** | `02`, `05A`, `07` | — |
| **Phase 7** *(aktiv nach `P5d` / `v1.9-gfx2`!)* | Bot-Upgrades (`J1/J3–J8`, ohne `J2`, Caps: `Speed <= +15%`, `HP <= +25%`, `Armor <= -35%`, `PS <= +200`/Bot), Werkstatt-UI (`J6`), Save-Migration (`botUpgrades`), **Scrap-Magnetismus (`<2.5 m`) + „Upgrade bereit!“-Blink**, 3-Säulen-Release-Fokus + Missionen `H1`, `H3` (`simDt`), `H5` (Endboss + Wackel-Antenne/Plüschwürfel) + `[OPT-P7]` (`boss_foghorn`) + Option Bootcamp `20–30` | `PENDING` | Standard / Flash | `01A`, `06`, `05A` | — |
| **Phase 6** | **⚠️ Eigene User-Review-Runde vor Start!** Zerstörbare Deckung (`F2–F7`, ohne `F8`), **`F1` (`A_DUCK`/`C_DUCKING`, 62→64 Chips)**, **`F5`**, **`F6`**, atomare `arenaGridMutation`, `4x4m` Spatial Hash Grid, A*-Heuristik, `replayRecorder` `Float32Array`-Ringbuffer | **`DEFERRED`** | Pro / High Reasoning | `01B`, `02`, `04` | — |
| **Phase 8** | **⚠️ Eigene User-Review-Runde vor Start!** WebRTC-Stern-Multiplayer (`1+5`, binäre Deltas, STUN/TURN, Prediction `0.3m`, `H6` Koop-Boss), `K6`, `K7`, `K8`, Editor-Baukasten (`I1–I5`), `K2/K3/K5`, `H2/H4` *(Atmosphäre `D1–D4` → `v1.9-gfx1a/b/gfx2`)* | **`DEFERRED`** | Pro / High (Net) · Flash (Editor/Deko) | `00`, `05B`, `06`, `07` | — |

---

## Fertiger Startprompt für deinen nächsten Implementierungs-Chat (`v1.9-ui-hf`)
```markdown
HOTFIX NACH `v1.9-ui`: MÖRSER-WARNUNG, SCOPE-HUD, ÜBERLAPPUNG, REINE WABEN, `aegis_shield_shatter`, `bot_hit`-THROTTLE & `F2`-LABEL (`v1.9-ui-hf`)

Repo: `ChrisWies/taktical-warfare` (Basis: `main` @ `d4562e4` + `v1.9-plan6` — `175/175 Tests`, `33` Suiten, `58` `src/`-JS-Dateien; Audio-IST: `129` Keys).

## Pflichtlektüre vor dem ersten Edit
1. `docs/specs/SPEC_INDEX.md` (insb. §2, §2.1 `ZERO_LOSS_SPEC_GOVERNANCE`, §3.1 `CODE-MAP` & §4)
2. `docs/ROADMAP_PROGRESS.md` (`v1.9-ui-hf` = `NEXT`; inkl. Pflicht-Protokoll #7 ZIP-Hygiene, #8 Folge-Prompt & 5-Zeilen-Doku-Mini-Schritt)
3. `docs/BUILD_STATUS.md` (inkl. `v1.9-ui`- & `v1.9-p1b/p1c`-Guardrails)
4. Relevante Modul-Specs:
   - `docs/specs/01C_SPEC_WORLD_META_UI_AUDIO.md` (§5 `F2`-Hinweis, §6.7 `v1.9-ui-hf` Audio-Fixes)
   - `docs/specs/02_SPEC_ARENA_WORLD_RENDERER.md` (§11 Mörser-Warnring außen → innen)
   - `docs/specs/05A_SPEC_UI_HUD_WORKSHOP_CODEX.md` (§10 Scope-HUD, `#tw-env-right`, `.tw-hud-br`, `F2`-Fix)
   - `docs/specs/07_SPEC_VISUAL_ART_DIRECTION.md` (§13 `aegis_shield_shatter`)
   - `docs/specs/08_SPEC_UI_THEME_AND_ICONS.md` (§10 reine Wabenform)

## Bereits geplante Punkte für `v1.9-ui-hf` (7 Punkte, Notebook-sicher)
1. **Mörser-Warnring außen → innen (vorgezogen aus `v1.9-gfx1`):** `worldRenderer.js ~2320–2337` — roter Einschlag-Ring schrumpft in den letzten `impactWarnSec = 1.2s` von **`0.96 * baseR` auf `0.08 * baseR`** *(statt `0.34 -> 0.62`)*. Äußerer Ring in Teamfarbe bleibt dauerhaft stehen.
2. **Zielfernrohr-HUD:** `combatHud.js ~330–350` (`z-index: 22`, Box-Shadow 9999px mit 94 % Schwarz) — **Munition (unten rechts) und Radar (oben) liegen im Scope über der Vignette** und sind voll lesbar.
3. **HUD-Überlappung:** `#tw-env-right` (`combatHud.js:511-516`, `top:226px;right:12px`) überlagert den Munitionsblock → verschieben; **Kollisionsprüfung der HUD-Ecken** sicherstellen (keine Überlappungen).
4. **Reine Wabenform:** `.tw-hud-br` (`theme.css:3230-3235`) — rechteckigen Rahmen (Border + `--chamfer-md`-Clip) entfernen, nur noch reine Waben.
5. **Aegis-Schildbruch-Sound (`129 → 130`):** Neuer Key **`aegis_shield_shatter`** in `src/config/uiAudioConfig.js` + `audioEngine.js` (Energie-Zerbersten: absteigendes Sirren + Kristall-Klirren + kurzer Tiefton-Puff, **räumlich mit `x/z`**); ersetzt `shield_hit` + `window_break` in `weapons.js ~1155–1160`.
6. **`bot_hit`-Drosselung:** `weapons.js:699` + `worldRenderer.js:1258` — höchstens **1× pro `60 ms`**, höchstens **`3` gleichzeitige Voices**.
7. **`F2`-Spickzettel-Fix:** `ui.js:108, 660` — Beschriftung „Audio-Mixer“ → **„DevMode“** (passend zu `devMode.js:213` & `uiAudioConfig.js:127`).

## Offener Befund (NICHT in `v1.9-ui-hf` analysieren!)
- **Knack-Sound:** User hört schnelles Knacken `2–4×/s`, solange Mörser im Spiel sind (auch mit nur 2 eigenen Bots + 1 Mörser). **Nicht jetzt analysieren** — folgt als Analyse nach **`v1.9-dbg`** per `DEBUG-CAPTURE` (`AUDIO`-Events).

## Hinweis zu bereits eingeplanten Folgepaketen (nicht vorziehen)
- `v1.9-dbg`: `DEBUG-CAPTURE` (`src/tools/debugCapture.js`, `F8/F9`, `Shift+Mausrad`, `40`-Einheiten-Cap, Worker-Parität, `AUDIO`-Events).
- `v1.9-audio`: `SPATIAL_AUDIO_CONFIG`, `130 → 157` Keys, Garand-Ping, Multi-Kill-Pitch, `weapon_ready`, Mörser-Plopp `180–220 Hz`, `mortar_incoming` (`1.2 s / <=15 m`).
- `v1.9-gfx1a` / `v1.9-gfx1b` / `v1.9-feel1` / `v1.9-feel2` / `v1.9-p3` / `P5b` / `P5c` / `P5d` (`PYRO` & `GRENADIER`, `157→159`) / `v1.9-gfx2` / `Phase 7` (+ Review-Gates vor `Phase 6` & `Phase 8`).

## Meine weiteren Bugfixes & Änderungen für `v1.9-ui-hf`
[HIER OPTIONAL WEITERE BUGFIXES & ÄNDERUNGEN EINFÜGEN]

Prüfe vor Code-Generierung/Kompilierung, ob alle Punkte (inkl. meiner ergänzten Bugfixes/Änderungen) sinnvoll in `v1.9-ui-hf` passen oder teilweise auf Folgephasen aufgeteilt werden sollten, und wie sie verlustfrei in den Specs (`docs/specs/*.md`, `docs/ROADMAP_PROGRESS.md`, `docs/specs/BACKLOG_TRACEABILITY.md`) eingetragen werden. Führe bei Fragen, Widersprüchen oder Unklarheiten erst ein kurzes Klärungs-Interview durch, bevor du kodierst, und führe die Änderungen danach sauber aus.

## Pflicht-Abschluss
- Regressionstests für alle 7 Punkte ergänzen (**Hinweis:** `tests/configIntegrity.test.js:47-48`, `tests/stage3AuditFixes.test.js`, `tests/preP5Paket1b.test.js` & `tests/v19UiRedesign.test.js:440` prüfen bisher `129 Keys` / `audioEngine`-Header `129 Keys` → gezielt und ehrlich auf **`130`** aktualisieren!) + `npm test` und `npm run build` komplett grün verifizieren.
- **Zero-Loss-Spec-Sync** (5-Zeilen-Mini-Schritt aus `ROADMAP_PROGRESS.md`, Zero-Loss-Audit mit `0` Verlusten; `UI-HF-v19` → `[IMPLEMENTED]`).
- **ZIP-Hygiene:** Nur das neue Projekt- & Spec-ZIP-Paar im Repo-Root behalten (`TACTICAL_WARFARE_v1.9-ui-hf.zip` & `TACTICAL_WARFARE_SPECS_v1.9-ui-hf.zip` inkl. `docs/concepts/`, mit `unzip -tq` prüfen; ältere Root-ZIPs entfernen).
- Erst lokal committen, Ergebnisse melden und **auf mein OK warten, bevor du auf GitHub (`git push`) pushst!** Danach die direkten GitHub-Links zu den neuen ZIPs (Programm & Spec) anzeigen.
- **Pflicht-Folge-Prompt (`ROADMAP_PROGRESS.md` #8):** Am Ende automatisch einen fertigen Copy-Paste-Prompt für die nächste `NEXT`-Phase (**`v1.9-dbg`**) im selben Stil ausgeben (inkl. Einfügeblock für weitere Bugfixes/Änderungen & Vorab-Prüfung auf Phasen-Zuordnung/Spec-Eintragung).
```

---

## Detail-Checklisten — Archiv & Offene Phasen

> **Abgeschlossene Detail-Checklisten (`Phase 0` bis `v1.9-ui`):** siehe [`docs/ROADMAP_ARCHIVE.md`](ROADMAP_ARCHIVE.md) (100 % Zero-Loss ausgelagert).

### v1.9-ui-hf — Hotfix nach `v1.9-ui` (`UI-HF-v19`, `NEXT`)
- [ ] Mörser-Warnring außen → innen (`0.96 -> 0.08 * baseR` in `impactWarnSec = 1.2s`, äußerer Teamfarb-Ring bleibt; `worldRenderer.js ~2320–2337`, vorgezogen aus `v1.9-gfx1`)
- [ ] Zielfernrohr-HUD (`combatHud.js ~330–350`): Munition (unten rechts) und Radar (oben) liegen über Scope-Vignette (`z-index: 22`)
- [ ] `#tw-env-right`-Überlappung beheben (`combatHud.js:511-516`) + Kollisionsprüfung der HUD-Ecken
- [ ] Reine Wabenform (`.tw-hud-br`, `theme.css:3230-3235`): rechteckigen Rahmen (Border + `--chamfer-md`) entfernen
- [ ] Neuer Audio-Key **`aegis_shield_shatter`** (`129 → 130`, räumlich mit `x/z`, ersetzt `shield_hit` + `window_break` in `weapons.js ~1155–1160`)
- [ ] `bot_hit`-Drosselung (`weapons.js:699` + `worldRenderer.js:1258`): max. `1× / 60 ms`, max. `3` gleichzeitige Voices
- [ ] `F2`-Spickzettel-Fix (`ui.js:108, 660`: „Audio-Mixer“ → „DevMode“)
- [ ] *Offener Befund (NICHT jetzt analysieren):* Knack-Sound `2–4×/s` bei Mörsern → Folge-Analyse nach `v1.9-dbg` per `DEBUG-CAPTURE` (`AUDIO`-Events)

### v1.9-dbg — Flugschreiber `DEBUG-CAPTURE` (`05B` §10, `PENDING` nach `v1.9-ui-hf`)
- [ ] `src/tools/debugCapture.js` (Contract `init/update/exportState/importState/dispose`), baut auf `replayRecorder.js` auf, **nur KI-Analyse (kein Lade-/Abspiel-UI im Spiel, kein Widerspruch zu `NON-GOAL-PLAN5`)**
- [ ] `F8` Zyklus (1× Zielmodus Drohne + Restore vorheriger Bot, 2× START, 3× STOPP + `[SPEICHERN]`/`[VERWERFEN]` + Freitext, `Esc` bricht Zielmodus ab) & `F9` Marker (`Enter`/`Esc`, **Steuerung während Tippen gesperrt**); `DEFAULT_KEYBINDS_TABLE` kollisionsfrei; nicht in Hauptmenü/Editor/Replay
- [ ] Bodenprojizierter Cyan-Kreis (`#00d8ff`, wandert mit Kamera mit, Standard `30 m`, `10–80 m`, Schritt `2 m`, HUD `Ø 60 m`); Mausrad = Drohnenhöhe, **`Shift + Mausrad` = Radius** (vor `droneMode`-Zweig, nur bei aktivem Capture)
- [ ] HUD `● DEBUG REC 00:42 · 7 Einheiten im Kreis · Marker 2 · 40/63 detailliert` (rot pulsierend `<=1 Hz`)
- [ ] Start-Snapshot über `exportState()` (Arena/Hash, Modus, Wetter/Tageszeit, `rng`-Seed + `getState()`, alle Einheiten/Chips/Status, Wracks/Props/Drops/Domes/Projektile)
- [ ] Frames im Kreis `10 Hz` (`0.1 m` gerundet), außerhalb `1 Hz`-Stub, Keyframe alle `5 s`, **Limit `40` detaillierte Einheiten (Spieler-Squad immer priorisiert)**
- [ ] Entscheidungs-Trace (`1 Hz` + `CHIP_SWITCH`): Wahrnehmung + Detail-`evaluateCondition` `{ result, value, threshold }` mit **Worker-Parität (`aiWorker.js`)**
- [ ] Events (`SHOT`/`HIT`/`DAMAGE`/`DEATH`/`CHIP_SWITCH`/`TARGET_CHANGE`/`PATH_FAIL`/`STUCK` an `botManager.js ~1447`/`OVERRIDE`/`SPAWN`/`DESPAWN` + **`AUDIO`-Events** mit `key/x/z/perSec`) + Konsole (max `200`)
- [ ] Auto-Stopp `180 s`, `<2 MB` gezippt, `simTime`, vorallokierte Puffer, Blob-Download `TW_DEBUG_<YYYYMMDD_HHMMSS>.twdebug.json.gz` (Fallback `.twdebug.json`), Vite `define` Commit-Hash (`'dev'` Fallback), `formatVersion: 1`
- [ ] `DEBUG_CAPTURE_CONFIG` (`uiAudioConfig.js` via `balanceConfig.js`), `tests/helpers/debugCaptureLoader.js` + `tests/debugCapture.test.js`

### v1.9-audio — Räumliches Audio, Mixing & Stadion-Audio (`SPATIAL_AUDIO_CONFIG`, `PENDING` nach `v1.9-dbg`)
- [ ] `SPATIAL_AUDIO_CONFIG` (`src/config/uiAudioConfig.js`) + `audioEngine.updateListener({ x, y, z, yaw, mode })`
- [ ] Hörkreise & Drohnen-Mix: Fremd-Schritte `0–14 m` (max `3`, Drohne aus), Motoren/Drohnen `0–22 m` (max `2`, Drohne aus außer `cargo_drone_hum`), Schüsse `0–45 m` (Drohne `~45–60 %`), Explosionen `0–95+ m` (max `4`, Drohne `~70 %`), Funk/UI `100 %`
- [ ] `StereoPannerNode` + Distanz-`lowpass` (`18 kHz -> 3.5 kHz -> 650–900 Hz`), Cull *vor* Play/Decode, globales SFX-Cap (`~20–24`), Explosions-Delay (`<=0.22 s`), kurzes Ducking (`-6 dB`/`~0.4 s`), Micro-Pitch (`±5 %`), Schritt-Cooldown (`~0.35–0.5 s`); optional später Wand-Dämpfung (`LOS`)
- [ ] **`+27` neue Keys (`130 → 157`, `synth`-Fallback, `<1 Hz`):** `23` Bestand (`low_hp_vent`, `low_hp_pulse`, `low_hp_servo_glitch`, `hit_armor_heavy`, `hit_explosion_muffle`, `squad_callout_fire`, `squad_callout_warn`, `squad_callout_support`, `squad_callout_kill`, `announcer_headshot`, `mortar_incoming` *[präzisiert: `1.2 s / <=15 m`]*, `bullet_near_miss`, `prop_metal_clang`, `prop_glass_lamp`, `prop_steam_hiss`, `prop_ceramic_shatter`, `prop_barrel_boom`, `stadium_pa_chime`, `scope_zoom_tick`, `vehicle_reverse_beep`, `intermission_vinyl_scratch`, `home_heal_ding`, `bot_panic_siren`) + **`4` neu (`v1.9-plan6`):** **`low_ammo_ping`**, **`tank_crush_crunch`**, **`mine_dog_fuse_beep`**, **`emp_web_zap`** + `crate_break` 2-Schicht-Holz-Synth + Last-Stand-Musik-Layer
- [ ] **`AUDIO-PLAN6`:** **Low-Ammo-Akustik („Garand-Ping“)** (`<25 %` progressiv heller Klick, letzter Schuss „PLING!“), **Multi-Kill-Pitch** (`4 s`, ab 4. Kill Akkord), **`weapon_ready`** einbinden prüfen, **Mörser-Abschuss `180–220 Hz` („Plopp“)** statt `140→42 Hz`
- [ ] **`STADIUM-GAGS-AUDIO` (`v1.9-plan5`):** Radio-Bandpass (`~1.8 kHz`) + Funk-Knacken auf `voiceSynth`, Portal-Stil Stadion-Durchsagen (`stadium_pa_chime`, `18–25 s` CD), `gagReverseBeep`, `gagElevatorMusic` (`STAGE_INTERMISSION_LOUNGE` + Vinyl-Scratch), `gagHomeQuietZone` (`lowpass` + `home_heal_ding`)

### v1.9-gfx1a — Notebook-Kern-Grafik, Wetter, `D1–D4`, Comic-Outlines & LOD (`PENDING` nach `v1.9-audio`)
- [ ] Neuer `ENHANCED`-Preset in `GRAPHICS_PRESETS` + zentraler `detailLevel: 0 | 1` (`unitBuilders.js`/`propBuilders.js`, `bevelSegments: 1` bleibt!) + prozedurale Bot-Detail-Basis
- [ ] Kostenlose `STANDARD`-Politur (`textureAtlas.js`): Blechstöße/Nieten/Schmutzverlauf, gebackene Sockel-/Kontaktschatten (`1` DC), abgestimmtes Fill-Light
- [ ] **Wetter-Sprites (`src/world/weatherParticles.js`, `1` DC)**: Schneeflocken (`BLIZZARD`/`WINTER` + `sin`), `DENSE_FOG`, `SANDSTORM`, `ION_STORM`, feinere Regenstriche
- [ ] **`D1–D4` vorgezogen aus Phase 8**: `D3` (Bodenpfeile, Schilder, Sektor-Nummern, Gefahrenstreifen, Wandkabel, Rohre, Gehäuse), `D2` (Comic-Wandlampen `<=1 Hz` + Fake-Lichtkegel), `D1` (Ringbuffer max `200` Decals), `D4`-Basis
- [ ] **Live-Preset-Wechsel (`setGraphicsOptions()`):** `weatherPool`-Rebuild, `renderer.toneMapping`, `unitBuilders.init`/`propBuilders.init` (`detailLevel`) live einhängen
- [ ] Waben-/Technikplan-Wandtexturen (`0` Extra-DC), Low-HP-Funken/Rauch/Ölspur + Bot-Humpeln + **sofortiger Heilungs-Reset (`>=30% HP`)**, optionale 2D-Visier-Randtropfen/Frost
- [ ] **`GFX1-COMIC-UNIFY`:** Chunk-gebatchte `BackSide`-Outlines (`crate`/`breachWall`/`column`/`pedestal`/`gate`/`switchBox`, ohne `wall`-Gitter!), `drops`/`wrecks`, Fresnel-Ink-Rim im `smoke`-Shader, `#05080d`-Rand Warnringe/Parabel, längere Mörser-Rauchspur (`1.0–1.3s`), `DECAL_SCORCH`, Support-Strahlen (`engi`/`mule`)
- [ ] **Notebook-FPS-Booster `Bot-Animations-LOD`:** `>45 m` (`performance`/`low`/`standard`) bzw. `>75 m` (`high`; aus auf `ultra`)

### v1.9-gfx1b — Außenmauer, Kulisse, Waben-Anzeigetafel, Staffage & Mauer-Bots (`PENDING` nach `v1.9-gfx1a`)
- [ ] **`GFX1-PERIMETER-LIFE`:** glatte 6-Seiten-Hex-Außenmauer (`getHexVerticesWorld()`, Grid unverändert!) + `6` Eck-Bastionen (`4` Rechteck) + Stützpfeiler/Betonsockel/Wehrgang/Sektor-Codes + `perimeterTopType` (Stacheldraht/Laserzaun/Panzer-Zinnen)
- [ ] **Home-Zone-Überdachung** (im Drohnen-/TopDown-Modus ausgeblendet) + **Werkbank-Kulisse** (Schweißfunken `<=1 Hz`, „10W-40“-Becher + Sommer-Ventilator)
- [ ] **`GFX1-SCOREBOARD-TEST` — Wabenförmige Live-Arena-Anzeigetafel (`1` DC, Event-only):** `BLAU X : Y ROT`, `WELLE N`, Kurz-Flash `HEADSHOT!`/`TANK DOWN!`, **MVP-Rufzeichen nach jeder Welle**, **Multi-Kill-Text (`DOPPEL!`/`TRIPLE!`/`SCHROTTLAWINE!`)**, **`LETZTER MANN STEHT`**, **Bot-Cam-Gag** (winkender Bot, unter `stadiumGagsEnabled`), **Wellen-Countdown**; **Gags/Gimmicks/Tafel auch im Testmodus** (Detailstufe per Preset, An/Aus via Gag-Settings, fest **`WELLE 1`**; **Modi ohne Wellen ohne Wellenanzeige**)
- [ ] **Vibrierende Comic-Megafone** (`2–4`), **dezente Wand-Graffitis** (`0` DC), **zerstörbare Staffage-Props** (`0` Pathfinding-Risiko), **`2–4` Außenmauer-Deko-Bots** (Gag-Entkopplung via `stadiumGagsEnabled`, Zuschauer-Upgrade, Wehrgang-Patrouille, `REC`-Drohne Foto-Blitz `<=0.08 s` + `shutter_snap`)

### v1.9-feel1 — Ego-Immersion, 3D-Menü-Plate & 3D-Waben-HUD (`PENDING` nach `v1.9-gfx1b`)
- [ ] **Zentrale `CHASSIS_STATS`-Flags (`unitsConfig.js`):** `bodyClass`, `hitHeight`, `eyeHeight`, `hasHeadHitzone`, `isDrone`, `isHeavyVehicle`, `viewmodelType` + bot-spezifische `eyeHeight`
- [ ] **Sprint-FOV `+4–6°` & Lande-/Stopp-Dip `5–8 cm`** (je nach `CHASSIS_STATS.bodyClass`) + **Uplink-Übernahme-Sprüche** im `SYNCING CHASSIS`-Header (`1 s`, unter `stadiumGagsEnabled`)
- [ ] **`FEEL1-PLATE-HUD3D` — 3D-Menü-Plate (reines CSS, Startmenü + Titel-Menüs):** mehrschichtiger Box-Shadow `4–6 px`, Bevel-Highlight oben/links, Neigung `2–3°` + Maus-Parallax `±3°`, Button sinkt `2 px`, Untermenüs stapeln (Hauptmenü tritt zurück/abgedunkelt), **nur `transform`/`opacity`, kein `backdrop-filter`, `prefers-reduced-motion` = keine Neigung**
- [ ] **`FEEL1-PLATE-HUD3D` — 3D-Waben-HUD (DOM/SVG, `0` DC):** Bevel-Gradient + Innenrand-Glow, Visier-Krümmung `±4°`, volle Zellen erhaben / leere eingesunken+matt, schwebende Zahlen, Nachlade-Lichtbogen, **Helm-Trägheit `1–2 px` (abschaltbar)**, statisches Riss-Overlay bei wenig HP
- [ ] 5–6 modulare 3D-Viewmodels (inkl. Outlines, Servo-Trägheit `3–5°`, Gang-Bobbing, Kreide-Kill-Striche & Fahrzeug-Wackelkopf-Roboter) + Panzer-Steuerung (`#FFB300`/`#00E676`) + Zerstörbares-Fadenkreuz

### v1.9-feel2 — Ego-Tod, 18-Bot-Dynamik, Boot-up & Ballistik-Show (`PENDING` nach `v1.9-feel1`)
- [ ] **`FEEL2-EGO-DEATH`:** Kamera-Sturz + `#tw-death-visor` + Hex-Waben-Iris → roter Punkt → Uplink-Bezier (**Guardrail `possession.onBotDeath().duration === 0.8`**!)
- [ ] **3rd-Person-Schuss-Dynamik aller 18 Einheiten** (`src/world/models/unitAnimations.js`, `0` DC) + Sieges-Geste
- [ ] **Comic-3D-Projektile (`2` DC, `BackSide`-Outline `1.15–1.18`)** + Ego-Hülsen (`<=20`) + Mündungs-Nachqualm (`1.0–1.5s`)
- [ ] **`FEEL2-BOOTUP-IDLE`:** **Arena-Boot-up-Opening `1.5 s`** (Visiere nacheinander, Servo, Horn; **aus im Testmodus/Schießstand**) + **Bastion-Pause Idle-Wippen zur Fahrstuhlmusik**
- [ ] Tageszeitabhängiger **3D-Sniper-Volumen-Laser** (`MAX_SNIPER_LASERS=16`) + optionale **Geschoss-Kamera** (`V`, Abbruch bei `player:hit`)

### v1.9-p3 — Granaten-Items, 62-Chip-Guide, Rufzeichen & Replay-Debugger (`PENDING` nach `v1.9-feel2`)
- [ ] `#27` Granaten-Items (Splitter/Rauch/Leucht; *Bot-Zuordnung übernimmt `GRENADIER` in `P5d`!*)
- [ ] Vollständiger 62-Chip-Explain-Guide für `#tw-chip-explain-modal`
- [ ] **`P3-CALLSIGNS-NAMES`:** **Editierbare Bot-Rufzeichen** (Vorschläge `ROSTNAGEL`, `BOLZEN`, `KIESEL`, `SCHRAUBE`, `ZANGE`; Killfeed/Bonus-MVP/Memory-Core) + **Benennung von Squads & Einheiten-/Chip-Konfigurationen** (KI-Steckbrief Export/Import)
- [ ] **`REPLAY-DEBUG-PRO` (`05B` §7):** Sichtkegel-/Reichweiten-/Ziellinien-Toggle im Röntgen-Inspektor + violetter Override-Pin

### P5b — Taktik-Radial, Synergien & Gameplay-Korrekturen (`PENDING` nach `v1.9-p3`)
- [ ] **`P5B-RADIAL-MMB` (`src/ui/tacticalRadial.js`):** `MMB`/`KeyY` halten (`>0.25s`) = Radial, kurz (`<=0.25s`) = Smart-Ping + Fokus; `KeyB` = Waffenrad; `KeyQ` = `CMD_WAIT`
- [ ] `G4` `FREE_LOOK` (`AltLeft`), `G8`, `G5/G6` (`H+1..4` / `F+1..4`) + 3D-Waben-Vorschau (`#FF9100`), `G7`, `K8`
- [ ] Spotter-Mörser-Synergie (`-35%` Streuung), Squad-Funk-Einzeiler (`1.8s`), 3D-Befehls-Quittung, `STADIUM-GAGS-BOTS` (Override-/FF-/Schild-Gags)
- [ ] **`P5B-COMBAT-FIXES` — Abstandsprofile & FF:** `leech` → **`support_emp` (`14–18 m`)**, `mine_dog` → **`10–12 m`**, `mole_sapper` → **`8–10 m`**, `aegis` bleibt `6.5–10 m`; FF-Blockade `>0.6 s` → **Seitschritt `2–3 m`**; **Pflicht-Laufzeittest über alle `17` Chassis** (wird in `P5d` auf `19` erweitert!)
- [ ] **`P5B-COMBAT-FIXES` — EMP-„Störnetz“ (`leech`):** Ladeschuss, Mag `4`, `1` Schuss/`2.0 s`, blaues Netz-Decal + Bögen (`<=1 Hz`) + `⚡ GESTÖRT`; „nur ein Schuss“-Bug prüfen; **7 Ziel-Effekte:** Aegis/Dome **`×2.5 + 4 s` deaktiviert**, Drohnen `3 s` Stun/Sinken, Fahrzeuge `-50 %` Tempo + Turm `2.5 s` blockiert (kein Stun), normale Bots `1.5 s` Stun (2. in `6 s` halb, danach `3 s` immun), Minen/Geschütze `8 s` aus, Spieler-Bot HUD-Störung + `1.0 s` Waffensperre, Regen/Matsch Kette auf `2` Ziele
- [ ] **`P5B-COMBAT-FIXES` — Panzer überrollt kleine Bots (`siege_tank`/`light_apc`, `>=0.6 m/s`, `r <= 0.5`):** KI sofort zerstört (`PLATTGEMACHT!`, `tank_crush_crunch`); **Spieler-Bot `60 %` max. HP + `2 m` Knockback**; eigene nur bei FF; Bots weichen `<4 m` via `S_DANGER_ZONE` aus
- [ ] **`P5B-COMBAT-FIXES` — Minenhund-Todesexplosion:** Restminen `0/1/2/3 → 15/45/60/75 DMG`, Radius `1.5/3.0/3.5/4.0 m` (Falloff bis `35 %`), abgeschossen `0.8 s` Zündverzögerung + blinkende `3` Bauch-LEDs (`<=1 Hz`) + `mine_dog_fuse_beep`, überrollt sofort (Unterboden `×1.5` + Ketten `-40 %` Tempo `3 s`), Kettenreaktion max `1` weiterer Minenhund

### P5c — Trefferzonen, Comic-Explosionen, Zerfall & Solo-Micro-Hitstop (`PENDING` nach `P5b`)
- [ ] **`HITZONE_CONFIG` (`E1/E2/E3/E5`, ohne `E4`/`arms`):** `relY`/`hitHeight` + Dot-Product, `battleScars` max `3` bei `dmg >= 20`
- [ ] **KI-Zielhöhe & Sniper-Headshot-KI**, **`HIT_IMPACT_CONFIG`**, **`P5C-COMIC-VFX` (`explosionEffects.js`)**, **Headshot-Kopf-Pop**, **Overkill-Zerfall (`MAX_DISMEMBER_BOTS = 6`)**, **2-Stufen-Panzertod**, 18-Bot-Todesanim (`lastHitDir`), Ego-Defekt-Glitch, `A5`/`A8`/`C1`/`C5`, Comic-Callouts + `announcer_headshot`, Nachlade-Signale, Druckwelle `<6 m`, Salut/Panik-Flucht
- [ ] **`P5C-MICRO-HITSTOP`:** **Solo-Micro-Hitstop `35–45 ms`** (Sniper-Headshot-Kill, Panzerabwehr, C4/Overload; **nur Solo-Ego**, Toggle in den Settings)

### P5d — Neue Bots `PYRO` & `GRENADIER` (`P5D-PYRO-GRENADIER`, `PENDING` nach `P5c`)
- [ ] **`juggernaut`:** `FLAMETHROWER` als Zweitwaffe entfernen (nur noch `MINIGUN`); `heavy_assault_flamer` `[SUPERSEDED by v1.9-plan6]`
- [ ] **`PYRO` (`170 HP`, Tempo `1.05`, Radius `0.55`, Sicht `14 m`, T2 `350` Scrap, Kosten `100`):** `FLAMETHROWER` + Pistole (`6.5–8 m`), Nachbrenner-Sprint (`2 s +60 %`, `12 s` CD), Hitzeschild vorne (`-20 %`), Rücken-Tanks `×1.5` (**ersetzt** `back 1.25×`!), tiefes Watscheln-IK (`docs/concepts/pyro_turnaround.png`), **Brandlache** (`r = 1.5 + 2.0·f`, `4 + 6·f s`, Regen `-40 %`, `12 DPS` + `2 s` `6 DPS`, max `4`, trifft alle außer Drohnen/eingegrabenem Maulwurf, `S_DANGER_ZONE`), Todesexplosion `40 DMG / 3 m` (min `50 %`)
- [ ] **`GRENADIER` (`140 HP`, Tempo `0.95`, Radius `0.5`, Sicht `20 m`, T1 `200` Scrap, Kosten `90`):** neue Waffe **`GRENADE_LAUNCHER`** (`35 DMG`, `2.5 m`, `5/18/24 m`, Mag `6`, Reload `2.2 s`, RoF `0.7`, Flug `0.6–1.0 s`, kleiner Warnring nach innen, zerstört `LOW_WALL`/Kisten) + Pistole, `A_GRENADE`, `A_SMOKE_COVER`, **Aufscheuchen (`3 s` aufgedeckt)**, aufrechtes IK (`docs/concepts/grenadier_turnaround.png`, `60°` Trommel, Gurt-Munitionsanzeige, seitliches Ausklappen)
- [ ] **Audio `157 → 159`:** `grenade_launcher`, `fire_pool_ignite` *(optional später `fire_pool_loop`)*
- [ ] **Vollintegration in allen Modi/UIs:** `3D-Live-Galerie` **`2×10 = 20`**, Chip-Editor **`19` Defaults/Dropdown/3D-Inspektor**, Werkstatt/Shop **`19`**, `arenaTestPanel` (`Alle je 1x` / Massenschlacht), `FIRING_RANGE`, `solo_std`/`solo_large`/`squad_vs_squad`/`mass_warfare`/`horde_bastion`/`endless_survival`/`training`/`test_mode`/`testarena`, KI-Steckbrief, Codex Tab 2, Hall-of-Fame/Stats, Handbuch-Generator
- [ ] **Wellen & „Brandtrupp“:** `ENDLESS_SURVIVAL` W4 (`grenadier`), W6 (`pyro`), W9 (`2× grenadier + pyro + aegis`); `HORDE_BASTION` W4 (`grenadier`), W5 (`pyro` + `grenadier`)
- [ ] **Pflicht-Distanztest über alle `19` Chassis**

### v1.9-gfx2 — High-End GPU-Grafikpaket (`HIGH` & `ULTRA`, `PENDING` nach `P5d`)
- [ ] **`HIGH`**: Echte Kamera-nahe ShadowMap (`1024–2048px`), PBR Normal/Roughness `256px`, Regen-Spritzringe + nasse Glanzflächen (`roughness` reduziert), Wetter-Pools `600–800`, stärkere `D4`-Partikel, **schwenkende Suchscheinwerfer** (`EVENING`/`NIGHT`, `2–4` Eck-Bastionen, `<=0.3 Hz`, additiver Lichtkegel + Boden-Lichtkreis)
- [ ] **`ULTRA`**: `detailLevel: 2` (`bevelSegments: 2`, Zylinder `12–16` Segmente, Hydraulik/Schulter-Pods/`engi`-Dreiecksketten), **`IBL/PMREM` (`RoomEnvironment`)**, **additive God-Rays + Hallennebel**, kühl/warme Farb-Dramaturgie, `PCFSoftShadowMap` (`2048–4096px`), `512px` PBR Normal/Roughness/AO, **gepoolte echte `SpotLight`s (`4–8` nächste Nacht-Wandlampen + schwenkende Suchscheinwerfer mit Staub im Kegel)**, `1200–2500` Schneeflocken (Tiefenstaffelung), Pfützen-Spiegelung (`RAIN_HEAVY`), dichte `D4`-Volumenschwaden, `ION_STORM`-Lichtbögen, **optionaler Comic-Outline-Toggle** (Default `AN` auf `STANDARD`/`ENHANCED`, Default **`AUS`** auf `HIGH`/`ULTRA`), `EffectComposer` + dezentes **Epilepsie-capped Bloom** (`<=0.10s`/`<=1 Hz`) + ACES Tone Mapping + leichtes SSAO; **ohne Hardware-Sperre** (optionaler UI-Hinweis `starke GPU empfohlen`, live umschaltbar via `setGraphicsOptions()`); **`v1.9-plan2`**: nasser PBR-Glanz & leichter Frost-Tint; **`v1.9-plan4`**: **Last-Stand-Alarm-Amber (`<=2` Bots/Team, `<=0.5 Hz`)**

### Phase 7 — Bot-Upgrades & 3-Säulen-Release-Feinschliff (`PENDING` nach `P5d` / `v1.9-gfx2`)
- [ ] `BOT_UPGRADE_CONFIG` (`J1/J3–J8`, **ohne `J2`**) — 10 Attribute aus `01A` §7.2 mit harten Caps (`Speed <= +15%`, `HP <= +25%`, `Armor <= -35%`, `PS <= +200`/Bot, Boss ausgeschlossen, `50%` Respec, Attribut-Caching)
- [ ] Werkstatt-Attribut-Panel (`J6`), Power-Score/Bracket-Integration & Save-Migration (`botUpgrades`)
- [ ] **Scrap-Magnetismus (`<2.5 m`) + „Upgrade bereit!“-HUD-Blink** (`v1.9-plan5`, `P7-SCRAP-BOSS-SHOW`)
- [ ] 3-Säulen-Release-Fokus schärfen (Bootcamp, Solo/Squad, Survival) + Missionen `H1`, `H3` (Torzyklus `20s/50s` in `simDt`!), `H5` (Endboss ohne Chip-Logik + **Wackel-Antenne/Metall-Plüschwürfel**)
- [ ] **`[OPT-P7]` (optionaler Ausbau, `v1.9-plan5`):** Kampagnen-Tor-Inszenierung (`H3`: Warnleuchten `<=1 Hz`, Dampf-Zischen `prop_steam_hiss`, Hydraulik-Aufschieben) & Endboss-Inszenierung (`H5`: tiefes Nebelhorn `boss_foghorn`, Kamera-Tilt/Shake, 2-Phasen-Bein-Kühlung → Knie-Phase → Reaktorkern)
- [ ] **Zusatz (Option `OPT-BC20`)**: Bootcamp auf `20–30` langsam ansteigende Level erweitern

### Phase 6 — Zerstörbare Deckung, `F1/F5/F6` & Groß-Skalierung (`DEFERRED` — **eigene User-Review-Runde vor Start!**)
- `COVER_HP_CONFIG` (`F2–F7`, **ohne `F8`**), `F1` (`A_DUCK`/`C_DUCKING`, Katalog `62 -> 64`), `F5` Apparaturen-VFX, `F6` Gebäude `<=3.5m`, atomare `arenaGridMutation` (`mapRevision++` + BFS/Worker/Chunk-Sync), `4x4m` Spatial Hash Grid (`>300` Units), A*-Heuristik (`>350x350`), `replayRecorder` `Float32Array`-Ringbuffer.

### Phase 8 — WebRTC-Multiplayer, Editor-Baukasten, `K6/K7/K8` (`DEFERRED` — **eigene User-Review-Runde vor Start!**)
- `src/net/webrtcDuel.js` (`1+5` Stern, binäre Deltas, STUN+TURN, Client-Side Prediction `0.3m`, `mapRevision`-Events, `H6` Koop-Boss), **`K6` `NEUTRAL_HOSTILE` voll**, **`K7` `BUILDING_CONFIG`/`BUILDING_PREFAB_CONFIG`**, **`K8` Turm-Tür**, `I1–I5` Gebäude-Baukasten-Editor, `D1–D4` Atmosphäre *(vorgezogen -> `v1.9-gfx1a` / `v1.9-gfx1b` / `v1.9-gfx2`)*, `K2/K3/K5`, `H2/H4`.

---

## Explizit gestrichene Punkte (`[NON-GOAL]`)
- `E4` Blutung / Traumatischer Schock (`Kritik #14`)
- `F8` Decken-HP / Decken-Löcher (`Kritik #15`)
- `K1` 2-Ebenen-Vertikalität (`FLOORS > 1`, `Kritik #15`)
- `J2` 12 neue Bot-Attribute (`Kritik #16`)
- Umbau von `mortar` auf 4 Spinnenbeine (User-Entscheidung: bleibt 2-beinig)
- `HITZONE_CONFIG` `arms = 0.6x` (`[SUPERSEDED by P5c]` — mit `torso` zusammengelegt)
- Schere-Stein-Papier bei Wegblockade (`NON-GOAL-PLAN5` — konterkariert `v1.9-p2b` Anti-Stuck `#5`)
- Replay „Was-wäre-wenn“-Takeover (`NON-GOAL-PLAN5` — zu hoher deterministischer Voll-Snapshot-Aufwand)
- WebGPU- / Rust-WASM- / Godot-Engine-Umbau vor Release (`NON-GOAL-PLAN5` — hohes Risiko/Aufwand ohne Vor-Release-Mehrwert)
- **`NON-GOAL-PLAN6` (Interview `v1.9-plan6`):** Automatische Zusammenfassung am Dateianfang von `.twdebug.json`, separates `docs/DEBUG_CAPTURE_FORMAT.md`, Bot-Rufzeichen in Debug-Capture-Dateien

---

## Optionale Doku-Hygiene (`docs/` only, jederzeit einschiebbar)
- [ ] **`HYGIENE-01D` — Optionaler Split `01C → 01C + 01D` (Zero-Loss nach Muster `05A/05B`):** `01C_SPEC_WORLD_META_UI_AUDIO.md` (`178` Zeilen, Misch-Container) splitten in `01C` (Umwelt/Ökonomie/Meta/Trophäen/Ränge) + `01D_SPEC_AUDIO_AND_KEYBINDS.md` (`129 → 159` Audio-Keys & Keybinds), inkl. Aktualisierung aller Verweise in `SPEC_INDEX.md` & Tests + Zero-Loss-Audit (`0` Verluste).
- [x] **`HYGIENE-MODULAR` (Doku-Teil):** `docs/ROADMAP_ARCHIVE.md` & `docs/CHANGELOG_ARCHIVE.md` (100 % Zero-Loss ausgelagert), ZIP-Hygiene-Regel & Fokus-Modul-Schnitt (`botChipExecutors.js`, `weatherParticles.js`, `unitAnimations.js`, `explosionEffects.js`, `tacticalRadial.js`, `debugCapture.js`) + zentrale `CHASSIS_STATS`-Flags in den Specs verankert.
- [x] **`HYGIENE-CODEMAP`:** Funktions-Anker für die 5 größten Dateien (`worldRenderer.js`, `unitBuilders.js`, `ui.js`, `chipEditor.js`, `botManager.js`) in `docs/specs/SPEC_INDEX.md` §3.1 hinterlegt.
- [x] **`HYGIENE-CHECKLIST`:** Kompakte 5-Zeilen-Doku-Checkliste (separater Mini-Schritt nach `npm test && npm run build`) oben unter `Pflicht-Protokoll` verankert.

---

## Handbuch-Bauplan (`MANUAL-HTML` — Trigger: **„erstelle Handbuch“**)
> **Sobald der User in einem Chat *„erstelle Handbuch“* sagt, genau so vorgehen (kein 70-Seiten-Monolith in einem Prompt!):**
1. **Single-Source-of-Truth-Generator (`scripts/buildManual.mjs` + npm-Script `"build:manual"`):**
   - Liest **live** aus `src/config/*.js` (nie Zahlen von Hand abtippen!): alle **18 Einheiten/Chassis** *(ab `P5d`: **20**)*, **20 Waffen** *(ab `P5d`: **21**)*, **62 Chips**, **17 `DEFAULT_CHIP_CONFIGS`** *(ab `P5d`: **19** Standard-Boards)*, **Keybinds**, **Spielmodi**, **Grafikstufen** (`GRAPHICS_PRESETS`) und **Umwelt-/Wetter-Configs**.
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
