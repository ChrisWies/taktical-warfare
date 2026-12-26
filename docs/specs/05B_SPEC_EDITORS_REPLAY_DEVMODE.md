# 05B_SPEC_EDITORS_REPLAY_DEVMODE.md — EDITOREN, TEST-PANEL, FILM-REPLAY & DEVMODE
# TACTICAL WARFARE v1.9-ui IST / v1.9-plan6 Zero-Loss Spec
# Status: AUTORITATIV (Teil B des verlustfreien Splits von 05_SPEC_UI_EDITORS_REPLAY.md; Teil A -> 05A)
# Tags: [IMPLEMENTED v1.6] · [PLANNED v1.9-dbg / v1.9-p3 / P5d] · [DEFERRED P6/P8] · [NON-GOAL]
# OWNS_FILES: src/tools/editor.js, src/tools/arenaTestPanel.js, src/tools/devMode.js, src/tools/debugCapture.js, src/gameplay/replayRecorder.js
# EXPORTS_SOT: createArenaTestPanel, computeRadarMetrics, HIGHLIGHT_PINS, REPLAY_SPEEDS, applyFloodFill, applyLineRoadBrush, rotateGrid90, stampPrefab, hasVehicleWidePath, countIndependentWalkablePaths, validateSectorFairness, validateArenaMap
# INVARIANTS: 2D-BFS-TÜV vor jedem Speichern | Voll-Arena <=200x200 | Replay max 10 Ringpuffer (0.25s) | DevMode scrollbar | DEBUG-CAPTURE nur Export/KI-Analyse (kein In-Game-Loader)
# TESTS: tests/uiEditors.test.js, tests/testModeAndArenaPanel.test.js, tests/debugCapture.test.js (Testhilfe: tests/helpers/debugCaptureLoader.js)

*UI-Zentrale, HUD, Radar, Werkstatt, Chip-Editor, Settings & Codex -> `05A_SPEC_UI_HUD_WORKSHOP_CODEX.md` | Tokens & `Escape`-Kette -> `08_SPEC_UI_THEME_AND_ICONS.md`.*

## 1. HYBRID-ARCHITEKTUR (`src/tools/editor.js`, `[IMPLEMENTED v1.6]`)
- Kombiniert **`2D-Grid + 3D-Orbit + 3D-Walkthrough`** für alle 4 Editor-Modi (`test`, `sector`, `arena`, `campaign`).
- Pflicht-Prüfbadge: `#tw-ed-tuv-badge` (`2D-BFS MAP-TÜV: OK|FEHLER`).

## 2. TESTARENA-EDITOR (`.test.json`, `20x20`–`40x40`, Zero-Loss)
- Konsequenzfrei (Power-Score-Filter abschaltbar); Tile-/Gegner-/Bot-Palette + `.squad.json`-Import.
- **Alle 3 Modi**:
  1. **`Trockenlauf`**: Unit-Test ohne Gegner.
  2. **`Szenario`**: Integrationstest gegen gesetzte Gegner/Fallen.
  3. **`Live-Debug`**: `0.25x / 0.5x / 1x` Zeitlupe, grüner Blitz am feuernden Chip-Slot, farbcodierte Log-Console.
- Ergebnis-Karte + Replay-Übergabe.

## 3. SEKTOR-EDITOR (`.sector.json`, Geteilte Arena-Hälfte, Zero-Loss)
- Identisches Match-Budget (**`25`** in `60x60`, **`60`** in `100x100`; max **`40%`** unsichtbare Fallen).
- `4`-stufiger Scrap-Tech-Tree (`01C` §1: Start `LOW_WALL`/`HIGH_WALL`/`MINE_PROX`, T1 `BUSH`/`MINE_GLUE`/`ALARM`, T2 `EMBRASURE`/`MINE_ACID`/`TIMING_LASER`, T3 `SWITCH+GATE`/`CHARGE_PAD`/Wetterfeste Minen-Mod).
- Feste neutrale Mittelzone (**„Niemandsland“**, `12–16m`, nicht bebaubar).
- `TILE.JAMMER` max **`2`/Sektor**.
- **Pflicht-Fairness-TÜV (`2D-BFS`, `validateSectorFairness`)**: Blockiert Speichern/Laden ohne min. **`2` begehbare Pfade** (davon min. **`1` fahrzeugbreiter Pfad `>= 3m`**) vom Kommando-Relais zur Mittelzone.

## 4. VOLL-ARENA-EDITOR (`.arena.json`, `20x20`–`200x200`, Rechteck oder Bienenwabe, Zero-Loss)
- **Basis-Werkzeuge**:
  - Basisfüllung (`FLOOR` / `BUSH`-Mix / `MUD` / `ICE`).
  - **`4` Form-Pinsel**: `1x1`-Stift | Box-Fill (Rahmen/gefüllt) | Kreis (Radius `2–8m`) | Wabe (Hex-Stamp).
  - **Symmetrie-Spiegelung (`4` Modi)**: `Aus` | `Achsenspiegelung` | `Punktspiegelung` | **`3-Weg-Wabe`**.
- **Alle 5 XXL-Makro-Werkzeuge** (für `160x160`–`200x200`):
  1. **`Line & Road Brush`** (`applyLineRoadBrush`, `roadWidth=4`, opt. `borderLowWall`): Gerade/diagonale Wände oder `4m`-Panzerkorridore (`FLOOR` + opt. `LOW_WALL`-Rand).
  2. **`Flood-Fill`** (`applyFloodFill`, `flood_fill_snap`): Füllt umschlossene Flächen per 1 Klick.
  3. **`EDITOR_PREFABS_CATALOG`** (`stampPrefab`, drehbar via `R`/`rotateGrid90`): `BUNKER_BASTION (12x12)`, `RELAY_COMPLEX (16x16)`, `BRIDGEHEAD_CHOKE (14x10)`, `COVER_CLUSTER (8x8)` (Tile-Inhalte -> `01C` §5).
  4. **`Lasso Copy/Paste/Rotate/Symmetry`**: Markieren, `90°`-Rotation, `2-/3-Weg`-Symmetrie-Stempel.
  5. **`Generate Base & Edit`**: Seed-Basis-Generator (`Panzer-Ebene`, `Waben-Festung`, `Sumpf-Korridore`) inkl. `2D-BFS`-TÜV.
- **Alle 4 Editor-Tabs**:
  1. *Umwelt & Wetter*: `timeOfDay` (`00:00–24:00`), `timeFlowPreset`, `season`, `weatherPreset` (`Klar`/`Wechselhaft`/`Sturmfront`/`Dauerregen`), `DENSE_FOG`/`SANDSTORM`/`BLIZZARD`/`ION_STORM`, Regen-Timer/-Chance, `windVec` (Richtung/Stärke `0..2`/drehend).
  2. *Match-Regeln & Modifikatoren*: `ammoMultiplier` (`0.5x|1x|3x|Infinity`, global oder pro Klasse), `startHpScale` (`50–200%`), `startAmmoFraction` (`0–100%`), `unitRestrictions` (`noVehicles`, `dronesAndSnipersOnly`, `juggernautBrawl`).
  3. *Luft- & Feld-Ereignisse*: `SUPPLY_DROP`, `AIRSTRIKE_RUN`, `EMP_BOMBING`, `FLARE_DROP`, `ROGUE_REINFORCEMENT` + `4` Boden-Ereignisse (`EARTHQUAKE`, `THERMAL_VENT`, `GROUND_SURGE`, `SINKHOLE_MUD`) mit Intervall/Timer/Zufall/Zone.
  4. *Neutrale Objekte & Spawns*: `AUTO_TURRET`, `ROGUE_TANK`, `EMP_PYLON`, `FORWARD_RELAY`, `NEUTRAL_HARDPOINTS`, `NEUTRAL_SPAWN` (Power-Budget, Trigger, Archetyp-Filter).
- **Map-TÜV (`validateArenaMap`, `hasVehicleWidePath`, `countIndependentWalkablePaths`)**: Automatische `2D-BFS`-Prüfung aller Aufstellungszonen + min. `1` fahrzeugbreiter Pfad (`>=3m`) vor dem Speichern.
- **`[DEFERRED P8]` Gebäude-Baukasten-Erweiterungen (`I1–I5`, `K7`)**:
  - `I1`: Neues Editor-Tab für **Gebäude/Items bauen (Klötzchen-Baukasten)**.
  - `I2`: **Eigenschaften-Panel** (`BUILDING_CONFIG`: zerstörbar / Einsturz / Fenster / Farbe).
  - `I3`: **Prefab-Bibliothek `4 -> 8+`** (`BUILDING_PREFAB_CONFIG`).
  - `I4`: **`45°`-Kamera + Zoom + Drehen**, Live-Zeichnen (`3D-Picking`).
  - `I5`: Farben/Deko (`textureAtlas`), **Undo/Redo**.

## 5. CAMPAIGN-PACK-BUILDER (`.campaign.json`, Zero-Loss)
- Verknüpft **`3–5` eigene/bestehende `.arena.json`-Szenarien** zu einer Mini-Kampagne mit Wetter-/Tageszeit-Skript, `INTEL_BRIEFING`-Text, Gegner-Doktrin, opt. Scrap-Transfer und Abschluss-Belohnung (`+150..400 Scrap` + Medaille). Export als `.campaign.json` oder komprimierter Code.

## 6. ARENA-TEST-PANEL (`src/tools/arenaTestPanel.js`, `Ctrl + E`, `[IMPLEMENTED v1.6]`)
- **Eigene Einheiten (`TEAM_BLUE`)**: Dropdown (inkl. `random`), Anzahl `1–50`, `Zufällig`, `Home-Punkt`, `+ Bei mir`, `+ Auf (X,Z)`, `Alle je 1x`, `Alle eigenen entfernen`.
- **Gegner (`TEAM_RED`)**: Gleiche Spawn-Optionen + `Gegner-Home`.
- **MASSENSCHLACHT**: `5v5`–`100v100` (`random`/`home`, Checkbox `Feld vorher leeren` Default AN).
- **`[PLANNED P5d]` Vollwertige Einbindung neuer Bots (`pyro`, `grenadier`):** Beide neuen Chassis sind vollwertige Einträge im Test-Panel (Dropdown `TEAM_BLUE`/`TEAM_RED`, `random`-Pool, `Alle je 1x` -> `19` Chassis, `MASSENSCHLACHT`), in allen Editoren (Testarena-/Sektor-/Voll-Arena-/Campaign-Paletten) und in sämtlichen Gefechtsmodi.

## 7. FILM-REPLAY-PLAYER & `COOP_REPLAY_REVIEW` (`src/gameplay/replayRecorder.js`, Zero-Loss)
- **Aufzeichnung (`[IMPLEMENTED v1.6]`)**: Kompakter `0.25s`-Keyframe + Delta-Ringpuffer (letzte `10` Gefechte): Weltzustand, Einheiten, Projektile, Rauch, Luft-Überflüge, Brandkrater, `LOW_WALL`/`BREACH_WALL`/`GATE`, aktive Chips. Export `TW_REPLAY_<YYYYMMDD_HHMM>.replay.json`.
- **Steuerung**: Scrubbing-Zeitleiste, `Play/Pause`, `REPLAY_SPEEDS = [0.25, 0.5, 1, 2, 4]`, **Frame-Step `-1f / +1f`**.
- **Alle 4 klickbaren Highlight-Pins (`HIGHLIGHT_PINS`)**:
  - **`Rot` (`#ff5252`)**: Erstkontakt / Verlust.
  - **`Gelb` (`#ffd600`)**: Go-Code / Alarm-Sprung.
  - **`Orange` (`#ff9100`)**: Bresche / Overload / Luftschlag / Tank-Kill.
  - **`Blau` (`#00d8ff`)**: Wetterwechsel / `FORWARD_RELAY` / `SUPPLY_DROP`.
- **Röntgen-Inspektor (Pause-Modus, `#tw-xray-card`)**: Wireframe-Overlay; Klick auf Einheit zeigt live HP, Panzerung, Munition, Ziel, Stance & exakt gefeuerten Chip.
- **4-Achsen-Radar**: `computeRadarMetrics` (exakte Formeln -> `06` §8).
- **`[DEFERRED P8]` Synchronisiertes Team-Replay-Kino (`COOP_REPLAY_REVIEW`)**: Host klickt `[TEAM-NACHBESPRECHUNG STARTEN]` -> Allianz lädt identische `.replay.json` -> Live-Sync (`<50 Bytes` WebRTC DataChannel) für Scrub/Pause/Speed/Röntgen-Inspektor. Optional `[ALLE SPIELER EINLADEN]` für All-Hands-Debriefing. Im Pause-Modus projiziert Mausklick farbigen **3D-Laserpointer (`REPLAY_LASER_PING`)** für alle synchronisierten Teilnehmer.
- **`[DEFERRED P6]` GC-freier Ringbuffer (`Kritik #7`)**: Vorallokierter `Float32Array`-Ringbuffer (`0 Bytes` GC bei `50v50`), JSON erst beim Export materialisieren.
- **`[PLANNED v1.9-p3]` `REPLAY-DEBUG-PRO` (`v1.9-plan5`):**
  - **Sichtkegel-, Waffenreichweiten- & Ziellinien-Toggle** im Röntgen-Inspektor (`#tw-xray-card`, Pause-Modus für den angeklickten Bot).
  - **Violetter `Override`-Pin** in `HIGHLIGHT_PINS` auf der Zeitleiste bei jedem manuellen Live-Chip-Override (`replayRecorder.js`).
- **`[NON-GOAL]` Replay „Was-wäre-wenn“-Takeover (`v1.9-plan5`):** Bewusst gestrichen — erfordert vollständige deterministische State-Snapshots aller Laufzeitmodule (unverhältnismäßig hoher Aufwand & Fehleranfälligkeit).
- **Hinweis `DEBUG-CAPTURE` (`[PLANNED v1.9-dbg]`, siehe §10):** Die reine Flugschreiber-Aufzeichnung (`F8`/`F9`) für KI-Analyse steht in **keinem Widerspruch zu `NON-GOAL-PLAN5`** (keine Lade-UI, kein deterministischer Fortlauf im Spiel). Der „Was-wäre-wenn“-Takeover bleibt gestrichen.

## 8. DEVMODE (`src/tools/devMode.js`, `F2`, `[IMPLEMENTED v1.6]`)
- Einklappbare, scrollbare linke Sidebar-Accordion (`max-height + overflow-y: auto`, `tw_v1_devmode` localStorage), Suche, Live-Bot-Monitor, FPS-/Raycast-Zähler, Cheats (`Ctrl+Alt+C` god/infAmmo, `Ctrl+Alt+X` instant exit, `noclip`, `T` top-down), Arena-Modus-Schalter, JSON-Export, `Reload sounds`, `TEST_STARTING_SCRAP`-Gating über `testerMode` (`[IMPLEMENTED v1.7-P1]`).

## 9. `v1.9-p1` PRE-P5-WELLE PAKET 1 ADDENDUM (`[IMPLEMENTED v1.9-p1]`)
- **Testmodus (`Strg + E`) — `[FELD LEEREN (ALLE BOTS)]` (`#tw-atest-clear-field`)**:
  - `wreckSystem.clearWrecks()` (leert `wrecks` + `towLinks`, gibt Anzahl zurück).
  - `weaponsSystem.clearProjectiles()` (leert `activeProjectiles` + synchronisiert `worldRenderer.setMortarProjectiles`, gibt Anzahl zurück).
  - `clearField()` in `src/main.js` schaltet zuerst sauber in den Drohnen-/Leitstand-Modus (`playerController.setDroneMode(true)`), löscht alle Bots, `botMap`, `crashingDrones`, Wracks und Projektile, ruft `possessionController.clearDefeated(0)` + `setBots(botMap)` + `setSpectatorMode(true, 0)` + `clearDefeated(0)`, setzt `worldRenderer.setSceneEntities({ bots: [], drops: [], wrecks: [], domes: [] })`, erzeugt **keine** neuen Bots und löst keinen `DEFEATED`-Trigger aus.

## 10. `DEBUG-CAPTURE` („FLUGSCHREIBER“ — `src/tools/debugCapture.js`, `[PLANNED v1.9-dbg]`)
*Trace-ID: **`DEBUG-CAPTURE`** (neben `REPLAY-DEBUG-PRO`, Status `[PLANNED v1.9-dbg]`). **Kein Widerspruch zu `NON-GOAL-PLAN5`:** keine Lade-UI, kein deterministischer Fortlauf im Spiel; der „Was-wäre-wenn“-Takeover bleibt gestrichen.*

- **Leitprinzip (verbindlich):** Der Kern ist die **Aufzeichnung** („Flugschreiber“): was jede Einheit im Kreis getan hat und warum (Wahrnehmung + geprüfte Chip-Bedingungen mit Werten). Der Start-Snapshot liefert nur den Kontext (wer, welche Chips, welche Arena) und erlaubt der KI optional eine Nachstellung im automatisierten Test. Die Aufzeichnung selbst ist exakt; eine nachgestellte Simulation darf durch Zufall/FPS-Timing abweichen.
- **Zweck:** Fehler gezielt im Spiel aufzeichnen und die Datei per Drag & Drop an den KI-Chat geben. Die KI erkennt daraus, **was** die Bots taten und **warum**, ohne das Repo zu durchsuchen. **Nur für die KI-Analyse, kein Lade- oder Abspiel-Feature im Spiel.**
- **Modul & Basis:** `src/tools/debugCapture.js`, Contract `init/update/exportState/importState/dispose`, baut auf `src/gameplay/replayRecorder.js` auf (keine zweite Replay-Pipeline).
- **Tasten (`DEFAULT_KEYBINDS_TABLE`, Kollisionsfreiheit getestet):**
  - **`F8`** = Zyklus (`F8` im IST frei; belegt sind `F1` Hilfe, `F2` DevMode, `F3` Stats, `F4`/`F5` nur Testmodus, `Strg+E` Testpanel).
  - **`F9`** = Fehler-Marker (`F9` im IST frei).
- **Verfügbarkeit:** Im Testmodus **und** im normalen Spiel. **Nicht** im Hauptmenü, Editor oder Replay-Player.
- **Ablauf `F8`:**
  - 1× = Zielmodus: automatisch Drohnen-/Commander-Überflug per `playerController.setDroneMode(true)`; ein vorher besessener Bot wird nach dem Stopp wiederhergestellt.
  - 2× = Aufnahme START.
  - 3× = STOPP + Dialog `[SPEICHERN]` / `[VERWERFEN]` + Freitext „Was ist falsch?“.
  - `Esc` bricht den Zielmodus ab.
- **Kreis:** Bodenprojizierter Ring in Cyan **`#00d8ff`** unter dem Kamera-Fokus, **wandert mit der Kamera mit, auch während der Aufnahme**. Radius Standard **`30 m`**, Bereich **`10–80 m`**, Schritt **`2 m`**. HUD-Label **`Ø 60 m`**.
- **Steuerung:** **Mausrad = Drohnenhöhe** (unverändertes `handleWheel` in `playerController.js`), **`Shift + Mausrad` = Kreisradius**. Shift wird **vor** dem `droneMode`-Zweig abgefangen und gilt **nur bei aktivem Capture** (Shift ist in `playerController` sonst unbelegt).
- **HUD während der Aufnahme:** `● DEBUG REC 00:42 · 7 Einheiten im Kreis · Marker 2` (rot pulsierend, **`<= 1 Hz`**) + **Detail-Limit-Anzeige**, z. B. **`40/63 detailliert`**.
- **`F9` Marker:** Zeitstempel + optionale einzeilige Notiz (`Enter` bestätigt, `Esc` = ohne Notiz). Das Spiel läuft weiter. **Während des Tippens ist die Spielsteuerung gesperrt.**
- **Start-Snapshot (einmalig, ganzes Feld über vorhandene `exportState()` der Module):**
  - Arena-ID/Layout-Hash, Modus, Wetter/Tageszeit, `rng`-Seed + RNG-State (`rng.getState` / `exportState` vorhanden), Match-Zeit.
  - Alle Einheiten: ID, Team, Chassis, Name, komplettes Chip-Programm, Position, Rotation, HP, Panzerung, Munition, Energie, Stance, aktiver Chip, Ziel.
  - Wracks, Props/Deckung, Drops, Domes, Projektile.
- **Frames (nur im Kreis, `10 Hz`):** Je Einheit Position (auf `0.1 m` gerundet), Rotation, HP, Munition, Zustand, aktiver Chip, Ziel-ID, nächster Wegpunkt. Einheiten außerhalb: nur Positions-Stub mit **`1 Hz`**. Alle **`5 s`** ein voller Keyframe der Einheiten im Kreis.
- **Detail-Limit:** **Höchstens `40` Einheiten ausführlich** (nächste zur Kreismitte; das **Spieler-Squad ist immer dabei**). Alle anderen erhalten nur den `1 Hz`-Stub.
- **Entscheidungs-Trace (Kernstück, nur im Kreis):** Je Einheit **`1×/s`** sowie bei jedem `CHIP_SWITCH`.
  - Wahrnehmung: sichtbare Gegner/Verbündete mit Distanz + Sichtlinie frei/blockiert, aktuelles Ziel + Distanz, Deckung in der Nähe.
  - Ausgewertete Chip-Bedingungen: Chip-ID, Bedingung, Messwert, Schwellwert, Ergebnis.
  - **Technik:** `evaluateCondition` (`chipEvaluatorCore.js:124`) liefert im IST nur einen Bool. Neu entsteht eine Detail-Variante `{ result, value, threshold }` mit **voller Parität zwischen Hauptprogramm und `aiWorker.js`** (`MASS_WARFARE`). Mitgeschrieben wird nur für Einheiten im Kreis (außerhalb Zero-Cost). **Paritätstest Pflicht.**
- **Events (nur im Kreis):** `SHOT`, `HIT`, `DAMAGE`, `DEATH`, `CHIP_SWITCH` (`from`/`to`/`reason`), `TARGET_CHANGE`, `PATH_FAIL`, `STUCK` (an den vorhandenen Stuck-Detector `botManager.js ~1447` anbinden), `OVERRIDE`, `SPAWN`/`DESPAWN`.
- **`AUDIO`-Events:** Key, `x/z` falls vorhanden, Anzahl pro Sekunde (`perSec`). Zweck: u. a. Folge-Analyse des Knack-Sounds nach `v1.9-dbg`.
- **Konsole:** `console.error`/`warn`, `window.onerror`, `unhandledrejection` (Text + Stack, max. **`200`**).
- **Limits & Notebook-Performance:** Auto-Stopp nach **`180 s`** mit Hinweis; Ziel **`< 2 MB`** gezippt; Sampling im `fixedStep`-Takt, vorallokierte Puffer, JSON erst beim Export. **Zeitbasis = `simTime`**, damit Zeitlupe und `TAB`-Visier die Werte nicht verfälschen.
- **Export:** Browser-Blob-Download in den Download-Ordner, **`TW_DEBUG_<YYYYMMDD_HHMMSS>.twdebug.json.gz`** (`CompressionStream`). Fallback unkomprimiert **`.twdebug.json`**. Kein Repo-Upload.
- **Commit-Hash:** Im IST nicht verfügbar -> per Vite `define` beim Build einsetzen (z. B. `git rev-parse --short HEAD`), Fallback `'dev'`.
- **Dateiformat `formatVersion: 1` (UTF-8 JSON, sprechende Schlüssel):**
```json
{ "formatVersion": 1,
  "meta": { "game": "TACTICAL WARFARE", "version": "...", "commit": "<hash>", "createdAt": "ISO-8601",
            "mode": "TEST|MATCH|CAMPAIGN", "arena": "<id>", "seed": 0, "sampleHz": 10, "radiusM": 30,
            "durationS": 0, "userNote": "", "browser": "<userAgent>", "graphicsPreset": "standard" },
  "snapshot": { "simTime": 0, "rngState": "...", "units": [ { "id": "B12", "team": "TEAM_RED", "chassis": "SNIPER",
                "chips": [], "pos": [0,0,0], "rot": 0, "hp": 100, "armor": 0, "ammo": 0, "stance": "...",
                "activeChip": "...", "targetId": null } ], "world": {}, "moduleStates": {} },
  "unitColumns": ["id","x","z","rot","hp","ammo","state","activeChip","targetId","nextWaypoint"],
  "frames": [ { "t": 0.1, "circle": { "x": 0, "z": 0, "r": 30 }, "units": [ ["B12", 12.3, 4.5, 1.57, 88, 6, "ATTACK", "A_SNIPE", "R03", [14.0, 5.0]] ] } ],
  "decisions": [ { "t": 3.0, "unit": "B12",
                   "perception": { "enemies": [ { "id": "R03", "dist": 21.4, "los": false } ], "targetId": "R03", "coverNearby": true },
                   "conditions": [ { "chip": "A_SNIPE", "cond": "enemyInLOS", "value": false, "threshold": true, "result": false } ] } ],
  "events": [
    { "t": 3.4, "type": "CHIP_SWITCH", "unit": "B12", "data": { "from": "...", "to": "...", "reason": "..." } },
    { "t": 3.6, "type": "AUDIO", "data": { "key": "mortar", "x": 12.3, "z": 4.5, "perSec": 2 } }
  ],
  "markers": [ { "t": 12.0, "note": "Bot läuft gegen Wand" } ],
  "console": [ { "t": 8.2, "level": "error", "msg": "...", "stack": "..." } ] }
```
- **Entwickler-Testhilfe (keine Spiel-UI):** `loadDebugCapture(fileOrJson)` in **`tests/helpers/debugCaptureLoader.js`**. Liest `.twdebug.json(.gz)`, baut die Startaufstellung headless über `importState()` nach, prüft Chip-Auswertung und Pfadfindung gegen die aufgezeichnete Lage und erlaubt Regressionstests (Fixtures unter `tests/fixtures/debug/`). Bei abweichender `formatVersion`/Commit: Warnung, unbekannte Felder ignorieren.
- **Config (`src/config/uiAudioConfig.js`, re-exportiert über `src/config/balanceConfig.js` gemäß 5er-Split):** `DEBUG_CAPTURE_CONFIG = { radiusM: 30, radiusMinM: 10, radiusMaxM: 80, radiusStepM: 2, sampleHz: 10, outsideStubHz: 1, keyframeIntervalS: 5, decisionHz: 1, maxDurationS: 180, maxConsoleEntries: 200, maxDetailedUnits: 40 }`.
- **Tests (`tests/debugCapture.test.js`):**
  - Kreisfilter (`10/80`, Mitwandern), `10 Hz`-Sampling, Keyframes alle `5 s`.
  - Entscheidungs-Trace (`1 Hz` + bei `CHIP_SWITCH`; Bedingungen mit Wert/Schwelle/Ergebnis) + Parität Worker/Hauptprogramm.
  - Auto-Stopp `180 s`, `40`er-Limit inkl. Squad-Priorität, `AUDIO`-Zählung.
  - JSON-Schema (`unitColumns`-Länge = Tupel-Länge), Loader-Roundtrip (Positionen/HP/Chips identisch).
  - `F8`/`F9` kollisionsfrei, Mausrad = Höhe / `Shift + Mausrad` = Radius nur bei aktivem Capture.
- **`[NON-GOAL]` (`NON-GOAL-PLAN6`):** Automatische Zusammenfassung am Dateianfang, `docs/DEBUG_CAPTURE_FORMAT.md`, Bot-Rufzeichen in der Debug-Datei.
