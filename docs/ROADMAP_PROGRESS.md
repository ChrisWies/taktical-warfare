# ROADMAP_PROGRESS.md — LEBENDER PHASEN-TRACKER (TACTICAL WARFARE v1.9-p2a -> v1.9-p2b/p3 -> P5+)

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
7. **Folge-Chat-Prompt automatisch generieren (Pflicht am Ende jedes Loops):** Am Ende jeder abgeschlossenen Phase automatisch einen kopierfertigen Startprompt für die nächste `NEXT`-Phase im strukturierten Phasen-Template ausgeben — mit Repo/Basis-Commit/Teststand, Pflichtlektüre, geplanten Phasen-Punkten, dem Einfügeblock `## Meine weiteren Bugfixes & Änderungen für …` (`[HIER OPTIONAL WEITERE BUGFIXES & ÄNDERUNGEN EINFÜGEN]`), der Vorab-Prüfung (ob neue User-Bugfixes/-Änderungen sinnvoll in die aktuelle Phase passen oder auf Folgephasen aufgeteilt und verlustfrei in Specs/Roadmap/Traceability eingetragen werden sollen + kurzes Klärungs-Interview vor dem Kodieren) sowie dem Pflicht-Abschluss (inkl. erneutem Folge-Prompt am Ende).

> **5-Zeilen-Doku-Mini-Schritt (nach grünem `npm test && npm run build`, nur geänderte Dateien anfassen!):**
> 1. `docs/specs/*.md`: nur tatsächlich berührte Modul-Specs (`[PLANNED]` → `[IMPLEMENTED]`, Zero-Loss!)
> 2. `docs/specs/BACKLOG_TRACEABILITY.md`: nur betroffene IDs updaten
> 3. `docs/ROADMAP_PROGRESS.md`: Phase abhaken, Hash eintragen, nächste Phase auf `NEXT`
> 4. `docs/BUILD_STATUS.md` + `docs/CHANGELOG.md`: Testzahl/Build-Stand + 1 knapper Abschnitt
> 5. Zero-Loss-Audit (`0` Verluste) + ZIPs (`unzip -tq`) + Folge-Prompt ausgeben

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
| **v1.9-p1** | **PRE-P5-Welle Paket 1 (UI, Fonts, Chip-Editor, Galerie & Test-UX)**: 6 offline `.woff2`-Fonts + global fett/GROSSBUCHSTABEN (`theme.css`), `#05080d` deckender Grund unter Badges/HUD, Chip-Editor (Zeilen-Hover-Tooltips, `SENSOR→BEDINGUNG→AKTION/FUNK`-Filter, `analyzeChipStack` 0 Fehler auf 17 Default-Chassis, `getChipErrorSolution`, LIFO `[X]`, `[? CHIP EXPLAIN]`), Live-Galerie (`{ team }`-Fix, `hideSearchlightCone`, `hoverHeight:0`, `Box3`-Auto-Framing, Live-Anim, echte `muzzleAnchors[]`, Info-Karte), PvP `2–6 SPIELER` (9 Modi), Seed `[ZUFALL]`, Bot-Zähler in allen Szenarien, Testmodus `[FELD LEEREN (ALLE BOTS)]`, `[F1]` Spickzettel, `tests/preP5Paket1.test.js` (`27` Suiten / `130/130 PASS`) | **`DONE`** | Standard / Flash | `05A`, `05B`, `06`, `07`, `08` | `60f114f` |
| **v1.9-p1b** | **PRE-P5-Welle Paket 1B (UI, Audio, Chip-Editor, Live-Galerie, 3D-Modelle, Mörser-Teamfarbe & Menü-Überflug — 16 Punkte)**: Reset-Profil-Fix (`#1`), Quests-Titel ohne Zähler (`#2`), Formations-HUD über Bot-Info (`#4`), Menü-Audio-Start/Race-Fix + `stopVoice`/`stopKey` (`#10`), Footer im Viewport (`#11`), Chip-Editor `[STANDARD]` (`#12`), `?`-Info ohne Hover-Tooltip (`#13`), Chip-Preview `Box3` + Live-Anim (`#14`), `muzzle_SMG`/Mündungsfeuer vorn (`#16`), Live-Galerie `2×9` links + große Bühne + Info unten (`#17`), Galerie-Perf & Hintergrund-Pause (`#18`), `mortar` nach vorn (`#20`), `engi` Unterbau + Ketten + `mole_sapper` Ketten + `mule`/`awacs_rover` Differential-Räder (`#21`), Galerie-Schuss-Sound einmalig / `CARGO_DRONE` stumm (`#22`), zentrierter Arena-Überflug im Hauptmenü (`#25`), Mörser-Zielkreis/Flugspur in Teamfarbe (`#26`), `tests/preP5Paket1b.test.js` (`28` Suiten / `139/139 PASS`) | **`DONE`** | Standard / Flash | `01C`, `02`, `05A`, `07`, `08` | `753ecfb` |
| **v1.9-p1c** | **PRE-P5-Welle Paket 1C (Optik-, 3D- & UI-Nachschliff — 6 Punkte)**: (1) abgerundete Kettengehäuse + bündige Kettenglieder für alle Kettenfahrzeuge (`siege_tank`, `engi`, `mole_sapper`), (2) `mole_sapper`-Bohrkegel bündig ans Chassis (Verbindungsflansch), (3) `juggernaut` Zwillings-Minigun (links drehbar + 2. `muzzleAnchor`, DPS unverändert), (4) Sniper (`ghost`) Schulter-Anschlag vor Schuss, (5) Mörser-Warnkreis kombiniert (`1.2s`, Teamfarbe außen + pulsierendes Einschlag-Rot innen `<=1Hz`), (6) Chip-Editor nur einfügbare Kategorien (max. `1` `AKTION` + `1` `FUNK`) + `Alle`-Button entfernen + Hauptmenü `LIVE-3D-HANGAR`-Kasten/`LIVE-ARENA-ÜBERFLUG`-/`[Strg+E · F4 Umwelt]`-/`v1.5`-Badge entfernen, `tests/preP5Paket1c.test.js` (`29` Suiten / `145/145 PASS`) | **`DONE`** | Standard / Flash | `01A`, `02`, `03`, `05A`, `07`, `08` | `c492f66` |
| **v1.9-p2a** | **PRE-P5-Welle Paket 2A (Gameplay-Kernfixes — 4 Punkte)**: Endloswelle (`#3`, Welle-1-Sieg-Bug + `horde_bastion` `INTERMISSION`-Guard + Welle-5 Extract/Push-Dialog), Drohnen-LMB-Direktsprung in allen Modi (`#6`, laufend & pausiert + `pickDroneAimedOwnBot`-Trefferkegel), Mörser-Zielbegrenzung innerhalb Arena/Hausdächer (`#23`), Auto-Reload bei leerem Magazin + Reserve bei Erhalt von manuellem `[R]` (`#24`, für Spieler **und alle KI-Bots inkl. `scout`**), `tests/preP5Paket2a.test.js` (`30` Suiten / `149/149 PASS`) | **`DONE`** | Standard / Flash | `01A`, `03`, `06` | `0709695` |
| **v1.9-p2b** | **PRE-P5-Welle Paket 2B (Home-Zone, KI, Kampf-Logik, Ketten-Separation & Abstandshaltung — 7 Punkte)**: Home-Regen-Reset & Hysterese (`#8`, `>=95–100% HP`/`>=80% Ammo` statt `80%`), symmetrische große Blau+Rot Home-Zonen ohne **`b.homePos`-Spawnpunkt-Regen** + **`hitRecently <= 3.0s` blockiert `rechargeBotAtHome()` selbst** (`#9`/`#15`), Engstellen-Ausweichmanöver Ägis/Scout (`#5`) + **globale Stuck-/Umweg-Erkennung an Wänden für alle Bots & alle Aktionen** (inkl. `siege_tank` in Home-Zone & Rückweg), KI-Dauerfeuer/MG-Magazinleerung (`#7` — **Option A beschlossen**: sofort mit moderater KI-Streuung), Ägis-Schild-Haltbarkeit/HP (`#19` — **`150` Schild-HP beschlossen**), **Ketten-/Rad-Projektion & Crowd-Separation (`#28` — vorwärts/rückwärts per `dot(deltaPos, forward)`, Deckelung `<=1.15×`, `dt`-skalierter Push, massengewichtet + tangentialer Rechts-Fluss + Vorfahrt)**, **`#29` Kampf-Abstands-Haltung / `ENGAGEMENT_RANGE_CONFIG`** (`G1/G2`-Kern vorgezogen aus P5, ersetzt `nearestEnemyDist > 3.5` in `chipEvaluatorCore.js:417,424`) | **`NEXT`** | **Pro / High Reasoning** | `01A`, `03`, `04`, `07` | — |
| **v1.9-ui** | **Sci-Fi Glass/Bezel UI-Design-Tokens, Hauptmenü-Redesign & Waben-HUD (`0` FPS-Verlust)**: abgeschrägte dunkle Glas-Panels (`clip-path`/SVG, `backdrop-filter`), Stahl-Bezel, Top-Pill-Statusbar (`SCRAP`/`POWER-SCORE`/`BRACKET`/`RATING`), 5 matte Stahl-Buttons + glühender Primär-CTA, schlanke Fußleiste; Branding bleibt **`TACTICAL WARFARE`**; Hauptmenü-Hintergrund **wählbar Arena-Überflug (Default) / 3D-Hangar** (`setHangarMode`); **Zusatz `v1.9-plan2`**: Waben-Munitions-HUD (3er-Hex-Cluster), `2.5–3×` größeres/dickeres (`3px`+`2px` `#05080d`) Bot-Fadenkreuz (6 SVGs, Kontrastfarben statt Weiß/Cyan) + Hitmarker, Waben-Formations-HUD (`64–72px`, Sechseck-Bot-Marker) | `PENDING` | Standard / Flash | `05A`, `08` | — |
| **v1.9-audio** | **Räumliches Audio & Mixing (`SPATIAL_AUDIO_CONFIG`, Notebook-sicher)**: `updateListener({ x, y, z, yaw, mode })`, Hörkreise (Schritte `0–14 m` max `3`, Motoren/Drohnen `0–22 m` max `2`, Schüsse `0–45 m`, Explosionen `0–95+ m` max `4`), Drohnen-Mix (Schritte/Motoren aus, Schüsse `~45–60 %`, Explosionen `~70 %`), `StereoPannerNode` + Distanz-`lowpass` (`18 kHz -> 3.5 kHz -> 650–900 Hz`), Cull *vor* Play/Decode, globales SFX-Cap `~20–24`, Explosions-Delay (`<=0.22 s`), kurzes Ducking, Micro-Pitch & Schritt-Cooldown; **`+5` neue Keys (`129 → 134`, `synth`-Fallback, Ego-only `< 1 Hz`)**: `low_hp_vent`, `low_hp_pulse`, `low_hp_servo_glitch`, `hit_armor_heavy`, `hit_explosion_muffle` | `PENDING` | Standard / Flash | `01C` | — |
| **v1.9-gfx1** | **Notebook-sicheres Grafik-, Bot-, Wetter- & Deko-Upgrade (`ENHANCED` + `D1–D4` vorgezogen)**: Neuer `ENHANCED`-Preset + `detailLevel: 0|1` (Übergangs-Kragen/Fasen an 90°-Stößen, große Rest-`BoxGeometry` angefast, `bevelSegments: 1`), prozedurale Bot-Detail-Basis (Platten/Kragen/Edge-Wear-Texturen, `.glb`-Pfad offen), `STANDARD` bleibt 60-FPS-Notebook-Basis + kostenlose Textur-/Sockel-Kontaktschatten/Fill-Light, **Wetter-Sprites (1 Draw-Call)** statt Boxen, **`D1–D4` vorgezogen** (Bodenpfeile, Warnschilder, Sektor-Nummern, Gefahrenstreifen, hängende Wandkabel, Rohre, Comic-Wandlampen `<=1 Hz` + Fake-Lichtkegel, Ketten-/Ölspuren `<=200`, leichte Dampf-/Staubschwaden), Live-Umschaltung in `setGraphicsOptions()`; **Zusatz `v1.9-plan2`**: Mörser-Warnring außen→innen (`0.96->0.08`), Waben-/Technikplan-Wandtexturen, Low-HP-Funken/Rauch/Ölspur statt Klötzen + Bot-Humpeln (`<30% HP`) + **sofortiger Heilungs-Reset (`>=30% HP`)**, opt. 2D-Visier-Randtropfen | `PENDING` | Standard / Flash | `02`, `05A`, `07` | — |
| **v1.9-feel1** | **Ego-Immersion & Cockpit 1 (`v1.9-plan2`)**: Bot-spezifische Ego-Augenhöhen (`CHASSIS_STATS.eyeHeight`), 5–6 modulare 3D-Viewmodels (inkl. Panzer-Turmluke/Kettenecken, Mörser, Zwillings-Minigun) + Servo-Trägheit (`3–5°`) & Gang-Bobbing, Panzer-Steuerung (`W/S` Gas, `A/D` Wanne, Maus Turm + Amber/Smaragd Doppel-Fadenkreuz), Zerstörbares-Fadenkreuz (`WINDOW`/`LOW_WALL`/`BREACH_WALL`/Kisten) | `PENDING` | **Pro / High Reasoning** | `01A`, `03`, `07` | — |
| **v1.9-feel2** | **Ego-Immersion, 18-Bot-Dynamik & Ballistik-Show 2 (`v1.9-plan2`)**: Tod-Visier-Riss (`0.45s`) + Aufsteigen (`+2.5m`) + Uplink-Bezier-Kameraflog (`<=0.75s`), **3rd-Person-Schuss-Dynamik aller 18 Einheiten** (`0` DC, inkl. `CARGO_DRONE`), sichtbares 3D-Panzer-/Raketen-Projektil + Ego-Patronenhülsen (`<=20`), tageszeitabhängiger 3D-Sniper-Volumen-Laser (`InstancedMesh`, kein 1px-Line), opt. Geschoss-Kamera (`V`, Abbruch bei `player:hit`) | `PENDING` | Standard / Flash | `02`, `03`, `07` | — |
| **v1.9-p3** | **PRE-P5-Welle Paket 3 (Granaten & Chip-Guide)**: Granaten-Erweiterung (`#27`, nach Bot-Zuordnung mit User), vollständiger 62-Chip-Explain-Guide + Rest-Feinschliff *(erbt `v1.9-ui`-Look!)* | `PENDING` | Standard / Flash | `01A`, `01B`, `05A` | — |
| **Phase 5** | Pacing/TTK (`+40–60%` HP), **`HIT_IMPACT_CONFIG`** (`hitRock`, Pushback `<=1.0 m/s`, Heavy-Hit-Stagger `2.0–2.5 s` Immunität, Kamera-Kick `1–2°`, opt. Suppression), größerer `#tw-damage-dir`-Bogen + Richtungs-Randglow + `<15% HP` Scanline, Uplink-CD (`6–8s`), `TAB` **`0.20x` Zeitlupe**, `FREE_LOOK` (`AltLeft`), Kontext-Radial/Ping, `G8` Go-Code vs. Persistenz, `G5/G6` Formationen (**`H+1..4`** — konfliktfrei zu `F+1..4` Flanke!) + Formations-Radar-Ring (`~72×72px`), `G7` Rundradar-Statusfarben, `HITZONE_CONFIG` (ohne `E4`), `battleScars`, `G1/G2` (`rangeOverride:true`) + `K4`, `A5` (3 Granat-Typen), `A8` (Einschlag-Blitz `<=0.10s`), `C1` (Turm-Pitch/Motor-Vorlauf), `C5`, `K8` (`TAB` 1–5 + `G9` Tür-Audit), `Kritik #7` (`dirty`-Flags) & `#10` (Anti-Autobattler); **Zusatz `v1.9-plan2`**: Commander-Fokus-Markierung (`MMB kurz`/`Q`, KI `<30m`), 3D-Waben-Boden-Vorschau (`#FF9100`, weg beim Loslassen), richtungsabhängige 18-Bot-Kopftreffer-/Todesanimationen (`lastHitDir`, schwere Mechs langsam kniend + `0.25s` verharrend), Ego-Defekt-Glitch (`<25% HP`, Heilungs-Reset), `DOME_SHIELD`-Ausbau (Einweg, Regen `<=1 Hz`, KI-Rückzug `<=4`, Status) | `PENDING` | Standard / Flash | `01A`, `03`, `04`, `05A`, `08` | — |
| **v1.9-gfx2** | **High-End GPU-Grafikpaket (`HIGH` & `ULTRA`)**: `HIGH` Kamera-nahe ShadowMap (`1024–2048px`), PBR Normal/Roughness `256px`, Regen-Spritzringe + nasse Glanzflächen, Wetter `600–800`; **`ULTRA`** `detailLevel: 2` (`bevelSegments: 2`, Zylinder `12–16` Segmente, Hydraulik/Schulter-Pods/`engi`-Dreiecksketten), **`IBL/PMREM` (`RoomEnvironment`)**, **additive God-Rays + Hallennebel**, kühl/warme Farb-Dramaturgie, `PCFSoftShadowMap` (`2048–4096px`), `512px` PBR Normal/Roughness/AO, **gepoolte echte `SpotLight`s (`4–8` nächste Nacht-Wandlampen)**, `1200–2500` Schneeflocken (Tiefenstaffelung), Pfützen-Spiegelung, dichte `D4`-Schwaden, `ION_STORM`-Lichtbögen, **Outline-Toggle** (Default `AN` auf `STANDARD`/`ENHANCED`, Default **`AUS`** auf `HIGH`/`ULTRA`), `EffectComposer` + dezentes **Epilepsie-capped Bloom** + ACES Tone Mapping + leichtes SSAO, **ohne Hardware-Sperre**; **Zusatz `v1.9-plan2`**: nasser PBR-Glanz & leichter Frost-Tint auf Bot-Rüstungen bei Regen/Schnee | `PENDING` | **Pro / High Reasoning** | `02`, `05A`, `07` | — |
| **Phase 7** *(aktiv nach P5!)* | Bot-Upgrades (`J1/J3–J8`, ohne `J2`, harte Caps: `Speed <= +15%`, `HP <= +25%`, `Armor <= -35%`, `PS <= +200`/Bot), Werkstatt-UI (`J6`), Save-Migration (`botUpgrades`), 3-Säulen-Release-Fokus + Missionen `H1`, `H3` (Torzyklus in `simDt`!), `H5` (Endboss ohne Chip-Logik) + Option Bootcamp `20–30` Level | `PENDING` | Standard / Flash | `01A`, `06`, `05A` | — |
| **Phase 6** | Zerstörbare Deckung (`F2–F7`, ohne `F8`), **`F1` (`A_DUCK`/`C_DUCKING`, 62→64 Chips)**, **`F5` Apparaturen-VFX**, **`F6` Gebäude `<=3.5m`**, atomare `arenaGridMutation`, `4x4m` Spatial Hash Grid, A*-Heuristik, `replayRecorder` `Float32Array`-Ringbuffer | **`DEFERRED`** | Pro / High Reasoning | `01B`, `02`, `04` | — |
| **Phase 8** | WebRTC-Stern-Multiplayer (`1+5`, binäre Deltas, STUN/TURN, Client-Side Prediction `0.3m`, `H6` Koop-Boss), **`K6` `NEUTRAL_HOSTILE` voll**, **`K7` `BUILDING_CONFIG`/`BUILDING_PREFAB_CONFIG`**, **`K8` Turm-Tür**, Editor-Baukasten (`I1–I5`), Kampffeld-Atmosphäre (`D1–D4` `[MOVED -> v1.9-gfx1/gfx2]`, `K2/K3/K5`), `H2/H4` | **`DEFERRED`** | Pro / High (Net) · Flash (Editor/Deko) | `00`, `05B`, `06`, `07` | — |

---

## Fertiger Startprompt für deinen nächsten Implementierungs-Chat (`v1.9-p2b`)
```markdown
PRE-P5-WELLE — PAKET 2B / HOME-ZONES, KI, KAMPF-LOGIK & KETTEN-SEPARATION (`v1.9-p2b`)

Repo: `ChrisWies/taktical-warfare` (Basis: `main @ 0709695` / `v1.9-p2a` + `v1.9-plan2` Specs, 149/149 Tests, 30 Suiten).

## Pflichtlektüre vor dem ersten Edit
1. `docs/specs/SPEC_INDEX.md` (insb. §2, §2.1 `ZERO_LOSS_SPEC_GOVERNANCE` & §3.1 `CODE-MAP`)
2. `docs/ROADMAP_PROGRESS.md` (`v1.9-p2b` = `NEXT`; inkl. Pflicht-Protokoll #7 + 5-Zeilen-Doku-Mini-Schritt)
3. `docs/BUILD_STATUS.md` (inkl. Regressions-Guardrails)
4. Relevante Modul-Specs: `docs/specs/01A_SPEC_UNITS_WEAPONS_COMBAT.md`, `docs/specs/03_SPEC_GAMEPLAY_POSSESSION.md`, `docs/specs/04_SPEC_CHIPS_AI_WORKER.md`, `docs/specs/07_SPEC_VISUAL_ART_DIRECTION.md`

## Bereits geplante Punkte für Paket 2B (`v1.9-p2b` — 7 Punkte)
1. **`#8` Home-Regen-Reset & Anti-Jo-Jo-Hysterese (`botManager.js:1437–1489`, `possession.js:36–52`):** Nach Rückkehr ungestört auf **`>=95–100% HP` & `>=80% Ammo`** aufladen (statt `80%`), `isRechargingAtHome` + `RETREAT` sauber zurücksetzen, sodass der Bot nach 1 Treffer nicht sofort wieder zurückläuft.
2. **`#9` / `#15` Symmetrische große Blau- & Rot-Home-Zonen ("Spielfeld", `main.js:132`, `botManager.js:1224–1225,1431–1435`):** Spieler-Regeneration & Munitionsauffüllung, tiefes Einsortieren gegen Stau am Rand; **kein `b.homePos`-Spawnpunkt-Regen** für Missions-/Patrouillen-/Wellen-Gegner (nur echte `arena.startZone` / `arena.enemyHomeZone`!), und **`hitRecently <= 3.0s` / `abortHomeRecharge` blockiert `rechargeBotAtHome()` selbst** (`0 HP/s` unter Beschuss!).
3. **`#5` Engstellen-Ausweichmanöver & globale Wand-Umweg-/Stuck-Erkennung:** Ausweichmanöver (z. B. Ägis mit Schild vs. Scout in schmalem Gang) + **globale Stuck-/Umweg-Erkennung an Wänden für alle Bots & alle Aktionen** (inkl. `siege_tank` in Home-Zone nach Regeneration sowie Rückweg zum Homefield).
4. **`#7` KI-Dauerfeuer / MG-Magazinleerung (Option A beschlossen):** KI-MG/SMG feuern Magazin bei freier Sicht im Dauerfeuer leer mit moderater KI-Streuung (`spread`), damit `60-HP`-Scouts nicht sofort in `0,4s` fallen.
5. **`#19` Ägis-Schild-Haltbarkeit (`150` Schild-HP beschlossen):** Bricht sichtbar mit Funken/Sound, normale IQ-Chips übernehmen, lädt nach `10s` ohne Schildtreffer bzw. beschleunigt in Home-Zone wieder auf.
6. **`#28` Ketten-/Rad-Projektion & Crowd-Separation:** `dot(deltaPos, forward)` (rückwärts beim Wegdrücken = Ketten rückwärts, seitlich = still), Speed-Cap (`<=1.15×` Chassis-Speed), `dt`-skalierter `push` (statt fix `0.28 m/Tick`), massengewichtetes Ausweichen + tangentialer Rechts-Ausweichfluss & Vorfahrtsregel.
7. **`#29` Kampf-Abstands-Haltung / `ENGAGEMENT_RANGE_CONFIG` (`G1/G2`-Kern vorgezogen aus P5, `chipEvaluatorCore.js:417,424`):** Ersetzt hartcodiertes `nearestEnemyDist > 3.5` durch rollenabhängige Stopp-/Nachrück-Abstände inkl. `hasLos && hasClearFireLine` & `+2.5m` Hysterese (`ghost` `min(0.90*max,34m)`, Standard `0.82*max`, `aegis` `7–10m`, `juggernaut` `9–12m`/`7–8m` Flamer, Panzer `14–20m`, Drohnen `14–20m`, Nahkämpfer `3.5–5.5m`; respektiert `A_FLANK`/`A_RETREAT`/`A_COVER`/`S_OPTIMAL_RANGE`/Spielerbefehle).

## Hinweis zu bereits eingeplanten Folgepaketen (nicht vorziehen, nur für Zuordnung)
- `v1.9-ui`: Sci-Fi Glass/Bezel Design-Tokens + Hauptmenü-Redesign (`TACTICAL WARFARE`, Arena-/Hangar-Hintergrund), Waben-Munitions-HUD (3er-Hex-Cluster), `2.5–3×` größeres/dickeres Kontrast-Fadenkreuz (6 SVGs, `3px`+`2px` `#05080d`) + Hitmarker, Waben-Formations-HUD (`64–72px`, Sechseck-Bot-Marker).
- `v1.9-audio`: `SPATIAL_AUDIO_CONFIG` (Hörkreise Ego/Drohne, `StereoPannerNode`, Distanz-`lowpass`, SFX-Cap `~20–24`, Delay/Ducking) + **`+5` Keys `129 → 134`** (`low_hp_vent`, `low_hp_pulse`, `low_hp_servo_glitch`, `hit_armor_heavy`, `hit_explosion_muffle`, mit `synth`-Fallback).
- `v1.9-gfx1` (Notebook-sicher): `ENHANCED`, `detailLevel: 0|1`, prozedurale Bot-Details/Edge-Wear, Wetter-Sprites, `D1–D4`, Live-Umschaltung in `setGraphicsOptions()`, Mörser-Warnring außen→innen (`0.96->0.08`), Waben-/Technikplan-Wandtexturen, Low-HP-Funken/Rauch/Ölspur statt Klötzen + Bot-Humpeln (`<30% HP`) + **sofortiger Heilungs-Reset (`>=30% HP`)**, opt. 2D-Visier-Randtropfen.
- `v1.9-feel1`: Bot-spezifische Ego-Augenhöhen (`CHASSIS_STATS.eyeHeight`), 5–6 modulare 3D-Viewmodels + Servo-Trägheit (`3–5°`), Panzer-Steuerung (`W/S` Gas, `A/D` Wanne, Maus Turm + Amber `#FFB300`/Smaragd `#00E676` Doppel-Fadenkreuz), Zerstörbares-Fadenkreuz (`WINDOW`/`LOW_WALL`/`BREACH_WALL`/Kisten).
- `v1.9-feel2`: Tod-Visier-Riss (`0.45s`) + Aufsteigen (`+2.5m`) + Uplink-Bezier-Flug (`<=0.75s`), **3rd-Person-Schuss-Dynamik aller 18 Einheiten** (`0` DC), sichtbares 3D-Panzer-/Raketen-Projektil + Ego-Patronenhülsen (`<=20`), tageszeitabhängiger 3D-Sniper-Volumen-Laser (`InstancedMesh`, kein 1px-Line), opt. Geschoss-Kamera (`V`, Abbruch bei `player:hit`).
- `v1.9-p3`: `#27` Granaten-Erweiterung (Bot-Zuordnung vorher mit User abstimmen) + vollständiger 62-Chip-Explain-Guide.
- `Phase 5` (u. a.): TTK-Uplift + **`HIT_IMPACT_CONFIG`** (`hitRock`, Pushback `<=1.0 m/s`, Heavy-Hit-Stagger `2.0–2.5 s` Immunität, Kamera-Kick `1–2°`, `#tw-damage-dir` + Scanline) + **`P5-TACTICAL-FEEL`** (Commander-Fokus `MMB kurz`/`Q`, 3D-Waben-Boden-Vorschau `#FF9100`, richtungsabhängige 18-Bot-Kopftreffer-/Todesanimationen `lastHitDir`, Ego-Defekt-Glitch `<25% HP` + Heilungs-Reset, `DOME_SHIELD`-Ausbau).
- `v1.9-gfx2` (High-End nach P5): `HIGH`/`ULTRA` (`detailLevel: 2`, `IBL/PMREM`, God-Rays, PBR-Roughness, Nass-Glanz/Frost-Tint, echte Schatten, `SpotLight`s `4–8` nur `ULTRA`, **Outline-Toggle** Default `AUS` auf `HIGH`/`ULTRA`, Epilepsie-capped Bloom, ohne Hardware-Sperre).

## Meine weiteren Bugfixes & Änderungen für Paket 2B
[HIER OPTIONAL WEITERE BUGFIXES & ÄNDERUNGEN EINFÜGEN]

Prüfe vor Code-Generierung/Kompilierung, ob alle Punkte (inkl. meiner ergänzten Bugfixes/Änderungen) sinnvoll in `v1.9-p2b` passen oder teilweise auf `v1.9-ui` / `v1.9-audio` / `v1.9-gfx1` / `v1.9-feel1` / `v1.9-feel2` / `v1.9-p3` / Phase 5+ / `v1.9-gfx2` aufgeteilt werden sollten, und wie sie verlustfrei in den Specs (`docs/specs/*.md`, `docs/ROADMAP_PROGRESS.md`, `docs/specs/BACKLOG_TRACEABILITY.md`) eingetragen werden. Führe bei Fragen, Widersprüchen oder Unklarheiten erst ein kurzes Klärungs-Interview durch, bevor du kodierst, und führe die Änderungen danach sauber aus.

## Pflicht-Abschluss
- Regressionstests ergänzen + `npm test` und `npm run build` komplett grün verifizieren.
- **Zero-Loss-Spec-Sync** (5-Zeilen-Mini-Schritt aus `ROADMAP_PROGRESS.md`, Zero-Loss-Audit mit 0 Verlusten).
- Neue Projekt- & Spec-ZIPs im Repo-Root erzeugen (`TACTICAL_WARFARE_v1.9-p2b.zip` & `TACTICAL_WARFARE_SPECS_v1.9-p2b.zip`, mit `unzip -tq` prüfen).
- Erst lokal committen, Ergebnisse melden und **auf mein OK warten, bevor du auf GitHub (`git push`) pushst!** Danach die direkten GitHub-Links zu den neuen ZIPs (Programm & Spec) anzeigen.
- **Pflicht-Folge-Prompt (`ROADMAP_PROGRESS.md` #7):** Am Ende automatisch einen fertigen Copy-Paste-Prompt für die nächste `NEXT`-Phase (`v1.9-ui`) im selben Stil ausgeben (inkl. Einfügeblock für weitere Bugfixes/Änderungen & Vorab-Prüfung auf Phasen-Zuordnung/Spec-Eintragung).
```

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

### v1.9-p2b — PRE-P5-Welle Paket 2B: Home-Zone, KI, Kampf-Logik & Abstandshaltung (`NEXT` — 7 Punkte)
- [ ] `#8` Home-Regen-Reset & Anti-Jo-Jo-Hysterese (`botManager.js:1437–1489`, `possession.js:36–52`): ungestört auf **`>=95–100% HP` & `>=80% Ammo`** aufladen (ersetzt `80%`-Exit `[SUPERSEDED]`), `isRechargingAtHome` + `RETREAT` sauber löschen, erst bei erneutem Unterschreiten der echten Regel-Schwelle zurückziehen
- [ ] `#9` / `#15` Symmetrische große Blau- & Rot-Home-Zonen ("Spielfeld", `main.js:132`, `botManager.js:1224–1225,1431–1435`): Spieler-Regeneration & Munitionsauffüllung, tiefes Einsortieren gegen Stau am Rand; **kein `b.homePos`-Spawnpunkt-Regen** für Missions-/Patrouillen-/Wellen-Gegner (nur echte `arena.startZone` / `arena.enemyHomeZone`!), **`hitRecently <= 3.0s` / `abortHomeRecharge` blockiert `rechargeBotAtHome()` selbst** (`0 HP/s` unter Beschuss!)
- [ ] `#5` Engstellen-Ausweichmanöver (z. B. Ägis mit Schild vs. Scout in schmalem Gang) + **globale Stuck-/Umweg-Erkennung an Wänden für alle Bots & alle Aktionen** (inkl. `siege_tank` in Home-Zone nach Regeneration sowie Rückweg zum Homefield)
- [ ] `#7` KI-Dauerfeuer (MG/SMG-Magazinleerung bei freier Sicht) — **Option A beschlossen** (sofort in `v1.9-p2b`: KI-MG/SMG feuern Magazin im Dauerfeuer leer mit moderater KI-Streuung `spread`, damit `60-HP`-Scouts nicht sofort in `0,4s` fallen)
- [ ] `#19` Ägis-Schild-Haltbarkeit — **`150` Schild-HP beschlossen** (bricht sichtbar mit Funken/Sound, normale IQ-Chips übernehmen, lädt nach `10s` ohne Schildtreffer bzw. beschleunigt in Home-Zone wieder auf)
- [ ] `#28` Ketten-/Rad-Projektion & Crowd-Separation: `dot(deltaPos, forward)` (rückwärts beim Wegdrücken = Ketten rückwärts, seitlich = still), Speed-Cap (`<=1.15×` Chassis-Speed), `dt`-skalierter `push` (statt fix `0.28 m/Tick`), massengewichtetes Ausweichen + tangentialer Rechts-Ausweichfluss & Vorfahrtsregel
- [ ] **`#29` Kampf-Abstands-Haltung / `ENGAGEMENT_RANGE_CONFIG` (`G1/G2`-Kern vorgezogen aus P5, `chipEvaluatorCore.js:417,424`):** ersetzt hartcodiertes `nearestEnemyDist > 3.5` durch rollenabhängige Stopp-/Nachrück-Abstände inkl. `hasLos && hasClearFireLine` & `+2.5m` Hysterese (`04_SPEC` §5: `ghost` `min(0.90*max,34m)`, Standard `0.82*max`, `aegis` `7–10m`, `juggernaut` `9–12m`/`7–8m` Flamer, Panzer `14–20m`, Drohnen `14–20m`, Nahkämpfer `3.5–5.5m`; respektiert `A_FLANK`/`A_RETREAT`/`A_COVER`/`S_OPTIMAL_RANGE`/Spielerbefehle)

### v1.9-ui — Sci-Fi Glass/Bezel UI-Design-Tokens, Hauptmenü-Redesign & Waben-HUD (`PENDING` nach `v1.9-p2b`)
- [ ] Globale Design-Tokens in `src/ui/theme.css` (`0` FPS-Verlust): abgeschrägte dunkle Glas-Panels (`clip-path`/SVG, `backdrop-filter: blur(8px)`), feine `1px`-Stahl-Bezel & Eck-Details, glühender Primär-CTA (`#38bdf8`)
- [ ] Hauptmenü im Referenz-Stil (`08_SPEC` §10, Branding bleibt **`TACTICAL WARFARE`**): Top-Pill-Statusbar (`SCRAP` gold, `POWER-SCORE` blau, `BRACKET`, `RATING`), 5 matte Stahl-Buttons mit Linien-Icons + Untertiteln, schlanke Fußleiste; `#tw-menu-testmode`, `[LIVE-GALERIE]`, `Arena-Duell [VORSCHAU]` & Quests erhalten
- [ ] **Hauptmenü-Hintergrund wählbar:** Live-Arena-Überflug (Default) ↔ 3D-Hangar (`worldRenderer.setHangarMode(true/false)`)
- [ ] **Waben-Munitions-HUD (`v1.9-plan2`, rechts unten):** 3er-Hex-Cluster (Haupt-Wabe Magazin + 6-Segment-Hex-Rand + Reload-Sweep; obere Neben-Wabe Reserve; seitliche/untere Neben-Wabe Waffe & Slots `1–3`)
- [ ] **Kontrast-Fadenkreuz & Hitmarker (`v1.9-plan2`, kein blasses Weiß/Cyan!):** `2.5–3×` größer (`36–44px`), `3px` Balkenstärke + `2px` `#05080d`-Außenkontur, 6 SVG-Presets (`#39FF14`/`#FF1744`/`#FF6D00`/`#FFD600`, Panzer `#FFB300`+`#00E676`), Hitmarker (`<=0.10s`: `#FFD600`/`#2979FF`/`#FF6D00`/`#FF1744` Doppel-X)
- [ ] **Waben-Formations-HUD (`v1.9-plan2`):** `#tw-formation-hud` als `64–72px` Bienenwabe mit Spieler zentral + allen Bot-Markern in **Sechseck-/Wabenform** (keine runden Punkte)

### v1.9-audio — Räumliches Audio & Mixing (`SPATIAL_AUDIO_CONFIG`, `PENDING` nach `v1.9-ui`)
- [ ] `SPATIAL_AUDIO_CONFIG` (`src/config/uiAudioConfig.js`) + `audioEngine.updateListener({ x, y, z, yaw, mode })`
- [ ] Hörkreise & Drohnen-Mix: Fremd-Schritte `0–14 m` (max `3`, Drohne aus), Motoren/Drohnen `0–22 m` (max `2`, Drohne aus außer `cargo_drone_hum`), Schüsse `0–45 m` (Drohne `~45–60 %`), Explosionen `0–95+ m` (max `4`, Drohne `~70 %`), Funk/UI `100 %`
- [ ] `StereoPannerNode` + Distanz-`lowpass` (`18 kHz -> 3.5 kHz -> 650–900 Hz`), Cull *vor* Play/Decode, globales SFX-Cap (`~20–24`), Explosions-Delay (`<=0.22 s`), kurzes Ducking (`-6 dB`/`~0.4 s`), Micro-Pitch (`±5 %`), Schritt-Cooldown (`~0.35–0.5 s`); optional später Wand-Dämpfung (`LOS`)
- [ ] **`+5` neue Keys (`129 → 134`, alle mit `synth`-Fallback, überschreibbar per `.wav`/`.mp3`, Ego-only `< 1 Hz`):** `low_hp_vent`, `low_hp_pulse`, `low_hp_servo_glitch`, `hit_armor_heavy`, `hit_explosion_muffle` (`player_hit` & `shield_hit` ebenfalls nutzbar)

### v1.9-gfx1 — Notebook-sicheres Grafik-, Bot-, Wetter- & Deko-Upgrade (`PENDING` nach `v1.9-audio`)
- [ ] Neuer `ENHANCED`-Preset in `GRAPHICS_PRESETS` + zentraler `detailLevel: 0 | 1` (`unitBuilders.js`/`propBuilders.js`): `0` = aktueller Notebook-Stand (`STANDARD` `60 FPS`), `1` = Übergangs-Kragen/Fasen an 90°-Stößen + größere Rest-`BoxGeometry` angefast (`bevelSegments: 1` bleibt!)
- [ ] Prozedurale Bot-Detail-Basis (zusätzliche Panzerplatten/Kragen/Edge-Wear-Texturen; `.glb`-Drop-In-Pfad `public/models/<id>.glb` bleibt offen!)
- [ ] Kostenlose `STANDARD`-Politur (`textureAtlas.js`): schärfere Blechstöße/Nieten/Schmutzverlauf, gebackene Sockel-/Kontaktschatten (1 Draw-Call), abgestimmtes Fill-Light
- [ ] **Wetter-Sprites statt Boxen (1 Draw-Call)**: weiche Billboard-Schneeflocken (`BLIZZARD`/`WINTER` + `sin`-Taumeln), weiche Nebelschwaden (`DENSE_FOG`), Staub-Sprites (`SANDSTORM`), runde Funken (`ION_STORM`), feinere Regenstriche (`RAIN_LIGHT`/`RAIN_HEAVY`)
- [ ] **`D1–D4` vorgezogen aus Phase 8**: `D3` (Bodenpfeile, Warnschilder, Sektor-Nummern, Gefahrenstreifen, hängende Wandkabel, Rohre, Wandlampen-Gehäuse), `D2` (Comic-Wandlampen an/aus/sanftes Flackern **`<=1 Hz`** + additive Fake-Lichtkegel & Boden-Glow auf `STANDARD`/`ENHANCED`/`HIGH`), `D1` (Ketten-/Ölspuren-Ringbuffer max `200` Decals), `D4`-Basis (sparsame Dampf-/Staubschwaden)
- [ ] **Live-Preset-Wechsel (`setGraphicsOptions()`):** `weatherPool`-Rebuild, `renderer.toneMapping`, `unitBuilders.init({ preset })` & `propBuilders.init({ preset })` (`detailLevel`) live einhängen (`antialias` bleibt WebGL-Kontext-Flag / Reload-Ausnahme)
- [ ] **`v1.9-plan2`-Zusätze:** Mörser-Warnring außen → innen (`0.96 -> 0.08 * baseR`, `v1.9-p1c` `0.34 -> 0.62` `[SUPERSEDED]`), Waben-/Technikplan-Wandtexturen (`textureAtlas.js`, `0` Extra-DC), Low-HP-Funken/Rauch/Ölspur statt Klötzen (`size: 0.55`) + Bot-Humpeln (`<30% HP`) + **sofortiger Heilungs-Reset (`>=30% HP`)**, optionale 2D-Visier-Randtropfen/Frost (abschaltbar, `0` Bot-Rüstungs-Last)

### v1.9-feel1 — Ego-Immersion & Cockpit 1 (`PENDING` nach `v1.9-gfx1`)
- [ ] Bot-spezifische Ego-Augenhöhen (`CHASSIS_STATS[id].eyeHeight` in `01A` §7.5: `mine_dog`/`leech`/`mole_sapper` `~1.05m` bis `juggernaut`/`heavy_mortar_walker` `~2.20m`, Drohnen `flightAltitude`)
- [ ] 5–6 modulare 3D-Viewmodels an der Ego-Kamera (SMG/Rifle, Shotgun/Flamer, Sniper/Rail, Mörser-Rohr, Zwillings-Minigun, Panzer-Turmluke mit Kanonenrohr + vorderen Kettenecken) + gedämpfte **Servo-Trägheit (`3–5°` Sway/Lag)** & Gang-Bobbing
- [ ] Panzer-Steuerung (`siege_tank`, `light_apc`, `heavy_mortar_walker`): `W/S` Gas, `A/D` Wanne (`bodyYaw`), Maus = Zielrichtung, Turm (`turretYaw`) zieht mit `CHASSIS_TURN_RATES` weich nach + Doppel-Fadenkreuz (**Amber `#FFB300`** Maus vs. **Smaragd `#00E676`** Rohr)
- [ ] Zerstörbares-Fadenkreuz: `computeCrosshairTarget()` prüft zusätzlich `TILE.WINDOW`, zerstörbare `LOW_WALL`/`BREACH_WALL` & Kisten via `raycastWorld()` (`#FF6D00` in Reichweite / `#FFD600` außer Reichweite)

### v1.9-feel2 — Ego-Immersion, 18-Bot-Dynamik & Ballistik-Show 2 (`PENDING` nach `v1.9-feel1`)
- [ ] Tod-Visier-Riss (`0.45s` statisches SVG bei Lauf-Bots) + Aufsteigen (`+2.5m`) + Uplink-Bezier-Kameraflog (`0.45–0.75s` gedeckelt, FOV `75°→90°→75°`, `SYNCING CHASSIS`)
- [ ] **3rd-Person-Schuss-Dynamik aller 18 Einheiten** (`0` Extra-DC, reine Pivot-Transforms in `unitBuilders.js` inkl. `CARGO_DRONE`, `07_SPEC` §12)
- [ ] Sichtbares 3D-Panzer-/Raketen-Projektil (`TANK_CANNON`/`ROCKET_LAUNCHER`/`RAILGUN`) + Ego-only Patronenhülsen (`<=20`, `0.8s`, vorgezogener Ego-Teil von `K5`)
- [ ] Tageszeitabhängiger **3D-Sniper-Volumen-Laser** (`InstancedMesh`, Durchmesser `~0.022–0.035m`, `MAX_SNIPER_LASERS=16`, kein `1px`-Line, Tag `~0.18–0.22` / Dämmerung `~0.42` / Nacht `~0.68–0.78`)
- [ ] Optionale **Geschoss-Kamera** (`V` nach Mörser-/Granat-Abschuss, `1.2m` hinter Projektil bis `0.25s` nach Einschlag, **Sofort-Abbruch** bei `player:hit` oder Loslassen)

### v1.9-p3 — PRE-P5-Welle Paket 3: Granaten & Chip-Guide (`PENDING`)
- [ ] `#27` Granaten-Erweiterung (Bot-Zuordnung vorher mit User abstimmen)
- [ ] Vollständiger 62-Chip-Explain-Guide für `#tw-chip-explain-modal` + Rest-Feinschliff *(erbt `v1.9-ui`-Look!)*

### Phase 5 — Pacing, TTK, Steuerung, Trefferzonen & KI-Polish (`PENDING` nach `v1.9-p3`)
- [x] **`[IMPLEMENTED Stufe 3]`** `DEBT-POSS`: `possession.js:879 updateAutonomousBots()` sauber in `botManager.js` entflochten
- [ ] TTK-Uplift (`+40–60%` Basis-HP + Deckungsschutz) & `UPLINK_COOLDOWN_SEC=6..8s` (ohne `EMERGENCY_EJECT` & `test_mode`)
- [ ] **`HIT_IMPACT_CONFIG` (`01A` §7.4, `05A` §10):** `hitRock`-Federung (`4–7°` schwer, `0` Kollisions-Risiko), kaliber-/masseabhängiger Pushback (`<=1.0 m/s`, SMG/MG `0 m`, Wand-Clamp), Heavy-Hit-Stagger (`dmg>=18–20%` oder schwere Waffe, `staggerImmuneSec 2.0–2.5 s`: `fireCd +0.35–0.55 s`, `reloadTimer +0.30–0.45 s` ohne Reset auf `0`, opt. Suppression-`+spread`), Ego-Kamera-Kick (`1–2°`), größerer `#tw-damage-dir`-Bogen (`~220 px`) + Richtungs-Randglow + `<15% HP` statische Scanline (+ `combatHud.js:686`-Kommentar `0.52s -> 0.10s`)
- [ ] `TAB`-Visier im Solo-Modus auf **`0.20x` Zeitlupe** umstellen
- [ ] `G4` `FREE_LOOK` auf `AltLeft` (`cameraYaw` vs `bodyYaw`) + kontextsensitives Ping-/Radial-Menü (`Kritik #11`)
- [ ] `G8` Go-Code (`8.0s` Einmal-Impuls) vs. persistente Direktbefehle; `G5/G6` Formation-Lock & Formationen auf **`H+1..4`** *(konfliktfrei zu `F+1..4` Flanke!)*: Halbrund-/Kreis-/Linie-/Keil-Squads, Toggle + Formations-Radar-Ring (`~72×72px`)
- [ ] `G7` Rundradar-Bot-Statusfarben (grün/rot/gelb/blau, Colorblind-Formen, `1x/s`-Update)
- [ ] `K8` `TAB`-Visier Trupp-Auswahl (`1–5` Einheiten + Formation) & `G9` Tür-Engpass-Spezial-Audit
- [ ] `HITZONE_CONFIG` aktivieren (`enabled=true`, `head 1.5x/+0.5s Stun`, `legs 0.75x/-30% Slow`, `arms 0.6x`, `back 1.25x`; **ohne `E4`!**) + `battleScars` (max `3` bei `dmg >= 20`)
- [ ] `G1/G2` `RANGE_KEEPING_BASE` (`±1.5m` Hysterese, `rangeOverride:true`-Flag, `S_OPTIMAL_RANGE` unberührt) + `K4` Search & Secure (`C_NO_ENEMY`) + `WEAPON_RANGE_CONFIG.applyToBots` prüfen
- [ ] `A5` `MORTAR_PROJECTILE_VISUAL` (3 Granat-Typen: Standard/Schwer/Leucht + Flash `<=0.10s`), `A8` Einschlag-Blitz (`<=0.10s`), `C1` Turm-Pitch/Motor-Vorlauf, `C5` Sim→Renderer-Vertrag
- [ ] `Kritik #7` `dirty`-Flag-Regel (`15–20 Hz`) für `eventBus`-UI-Listener & `Kritik #10` Anti-Autobattler-Balance
- [ ] **`v1.9-plan2` (`P5-TACTICAL-FEEL`):** Commander-Fokus-Markierung (`MMB kurz <=0.25s`/`Q`, Waffenrad `MMB lang`/`B`, nahe KI `<=30m`), 3D-Waben-Boden-Formationsvorschau (`#FF9100`, inkl. belegter Slots, Wand-Snap, sofort weg beim Loslassen von `F`/`H`), richtungsabhängige Kopftreffer- & gewichtsklassierte Todesanimationen aller **18 Bots** (`lastHitDir`, `juggernaut`/`heavy_mortar_walker` langsam kniend + `0.25s` verharrend), Ego-Defekt-Glitch (`<25% HP`, sofortiger Heilungs-Reset `>=30% HP`), `DOME_SHIELD`-Ausbau (Einweg, Regen `<=1 Hz` + planbare Energie-/Streu-Kosten, KI-Schutz-Rückzug `<50% HP`/`<=15m`/`<=4` Bots, Farbstufen-/Ring-Status)

### v1.9-gfx2 — High-End GPU-Grafikpaket (`HIGH` & `ULTRA`, `PENDING` nach Phase 5)
- [ ] **`HIGH`**: Echte Kamera-nahe ShadowMap (`1024–2048px`), PBR Normal/Roughness `256px`, Regen-Spritzringe + nasse Glanzflächen (`roughness` reduziert), Wetter-Pools `600–800`, stärkere `D4`-Partikel
- [ ] **`ULTRA`**: `detailLevel: 2` (`bevelSegments: 2`, Zylinder `12–16` Segmente, Hydraulik/Schulter-Pods/`engi`-Dreiecksketten), **`IBL/PMREM` (`RoomEnvironment`)**, **additive God-Rays + Hallennebel**, kühl/warme Farb-Dramaturgie, `PCFSoftShadowMap` (`2048–4096px`), `512px` PBR Normal/Roughness/AO, **gepoolte echte `SpotLight`s (`4–8` nächste Nacht-Wandlampen zur Kamera)**, `1200–2500` Schneeflocken (Tiefenstaffelung), Pfützen-Spiegelung (`RAIN_HEAVY`), dichte `D4`-Volumenschwaden, `ION_STORM`-Lichtbögen, **optionaler Comic-Outline-Toggle** (Default `AN` auf `STANDARD`/`ENHANCED`, Default **`AUS`** auf `HIGH`/`ULTRA`), `EffectComposer` + dezentes **Epilepsie-capped Bloom** (`<=0.10s`/`<=1 Hz`) + ACES Tone Mapping + leichtes SSAO; **ohne Hardware-Sperre** (optionaler UI-Hinweis `starke GPU empfohlen`, live umschaltbar via `setGraphicsOptions()`); **`v1.9-plan2`**: nasser PBR-Glanz & leichter Frost-Tint auf Bot-Rüstungen bei Regen/Schnee

### Phase 7 — Bot-Upgrades & 3-Säulen-Release-Feinschliff (`PENDING` nach P5)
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

---

## Optionale Doku-Hygiene (`docs/` only, jederzeit einschiebbar)
- [ ] **`HYGIENE-01D` — Optionaler Split `01C → 01C + 01D` (Zero-Loss nach Muster `05A/05B`):** `01C_SPEC_WORLD_META_UI_AUDIO.md` (`178` Zeilen, Misch-Container) splitten in `01C` (Umwelt/Ökonomie/Meta/Trophäen/Ränge) + `01D_SPEC_AUDIO_AND_KEYBINDS.md` (`129` Audio-Keys & Keybinds), inkl. Aktualisierung aller Verweise in `SPEC_INDEX.md` & Tests + Zero-Loss-Audit (`0` Verluste).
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

