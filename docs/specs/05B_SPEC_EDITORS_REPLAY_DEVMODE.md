# 05B_SPEC_EDITORS_REPLAY_DEVMODE.md — EDITOREN, TEST-PANEL, FILM-REPLAY & DEVMODE
# TACTICAL WARFARE v1.7-phase4 (b4391ac) IST / v1.8 Zero-Loss Spec
# Status: AUTORITATIV (Teil B des verlustfreien Splits von 05_SPEC_UI_EDITORS_REPLAY.md; Teil A -> 05A)
# Tags: [IMPLEMENTED v1.6] · [DEFERRED P6/P8]
# OWNS_FILES: src/tools/editor.js, src/tools/arenaTestPanel.js, src/tools/devMode.js, src/gameplay/replayRecorder.js
# EXPORTS_SOT: createArenaTestPanel, computeRadarMetrics, HIGHLIGHT_PINS, REPLAY_SPEEDS, applyFloodFill, applyLineRoadBrush, rotateGrid90, stampPrefab, hasVehicleWidePath, countIndependentWalkablePaths, validateSectorFairness, validateArenaMap
# INVARIANTS: 2D-BFS-TÜV vor jedem Speichern | Voll-Arena <=200x200 | Replay max 10 Ringpuffer (0.25s) | DevMode scrollbar
# TESTS: tests/uiEditors.test.js, tests/testModeAndArenaPanel.test.js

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

## 8. DEVMODE (`src/tools/devMode.js`, `F2`, `[IMPLEMENTED v1.6]`)
- Einklappbare, scrollbare linke Sidebar-Accordion (`max-height + overflow-y: auto`, `tw_v1_devmode` localStorage), Suche, Live-Bot-Monitor, FPS-/Raycast-Zähler, Cheats (`Ctrl+Alt+C` god/infAmmo, `Ctrl+Alt+X` instant exit, `noclip`, `T` top-down), Arena-Modus-Schalter, JSON-Export, `Reload sounds`, `TEST_STARTING_SCRAP`-Gating über `testerMode` (`[IMPLEMENTED v1.7-P1]`).

## 9. `v1.9-p1` PRE-P5-WELLE PAKET 1 ADDENDUM (`[IMPLEMENTED v1.9-p1]`)
- **Testmodus (`Strg + E`) — `[FELD LEEREN (ALLE BOTS)]` (`#tw-atest-clear-field`)**:
  - `wreckSystem.clearWrecks()` (leert `wrecks` + `towLinks`, gibt Anzahl zurück).
  - `weaponsSystem.clearProjectiles()` (leert `activeProjectiles` + synchronisiert `worldRenderer.setMortarProjectiles`, gibt Anzahl zurück).
  - `clearField()` in `src/main.js` schaltet zuerst sauber in den Drohnen-/Leitstand-Modus (`playerController.setDroneMode(true)`), löscht alle Bots, `botMap`, `crashingDrones`, Wracks und Projektile, ruft `possessionController.clearDefeated(0)` + `setBots(botMap)` + `setSpectatorMode(true, 0)` + `clearDefeated(0)`, setzt `worldRenderer.setSceneEntities({ bots: [], drops: [], wrecks: [], domes: [] })`, erzeugt **keine** neuen Bots und löst keinen `DEFEATED`-Trigger aus.

