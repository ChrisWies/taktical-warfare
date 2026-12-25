# 05_SPEC_UI_EDITORS_REPLAY.md — UI, GALERIE, CHIP-EDITOR, HUD, RADAR, EDITOREN & REPLAY (TACTICAL WARFARE v1.6 IST / v1.7 PLAN)
# Status: AUTORITATIV | Tags: [IMPLEMENTED v1.6] · [PLANNED P2/P4/P5/P7] · [DEFERRED P6/P8]
# OWNS_FILES: src/ui/ui.js, src/ui/combatHud.js, src/ui/minimap.js, src/ui/chipEditor.js, src/ui/workshopView.js, src/ui/unitGalleryModal.js, src/ui/settingsModal.js, src/ui/fieldManualModal.js, src/ui/tooltipManager.js, src/ui/mvpPodium.js, src/ui/dispatchCard.js, src/tools/editor.js, src/tools/arenaTestPanel.js, src/gameplay/replayRecorder.js
# EXPORTS_SOT: computeRadarHeadingAngle, createUnitGalleryModal, createArenaTestPanel, computeRadarMetrics, HIGHLIGHT_PINS
# INVARIANTS: combatHud Update gedrosselt (~0.12s / 8.3 Hz) | 1 Tooltip-DOM-Node | PointerLock-Freigabe immer via releasePointerLockProgrammatically() | Epilepsy caps <=0.10s / <=1Hz
# TESTS: tests/uiEditors.test.js, tests/chipEditorBattleplan.test.js, tests/testModeAndArenaPanel.test.js, tests/visualRadarAudioFixes.test.js, tests/tacticalBatchFixes.test.js

*Design-Tokens, 62 SVG-Icons & Modal-`Escape`-Kette -> `08_SPEC_UI_THEME_AND_ICONS.md` | Keybinds & Paletten -> `01C`.*

## 1. DESIGN SYSTEM (`src/ui/theme.css`) & SVG-SPRITES (`[IMPLEMENTED v1.6]`)
- Dark-Slate-UI (`--bg:#0D1117`, `--panel:#161B22`, `--border:1px solid #30363D`), `font-weight: 600` für Kontrast in HUD & `TAB`-Visier; `chips-sprite.svg` (`62` Symbole, `fill="currentColor"`); `COLORBLIND_PALETTES` (`4`), Minimap-Formen (`Kreis`/`Dreieck`/`Raute`), `hudScale` (`0.85..1.20`).

## 2. 3-EBENEN-NAVIGATION (`src/ui/ui.js`, `[IMPLEMENTED v1.6]`)
- **Ebene 1 — 3-Zonen-Startmenü (ausschließlich 3D-Hangar, Kampf-Sim via `dispose()` beendet)**:
  - Top-Bar: `callsign#friendTag`, Rang, `SQUAD_EMBLEM`, `Scrap`, `Power-Score`, `Bracket`, `Arena-Rating`, Audio-Slider.
  - **Links**: `5` Haupt-Buttons (`EINSATZ STARTEN` | `WERKSTATT & SQUAD` | `ARENA- & SEKTOR-EDITOR` | `LABOR & ANALYSE` | `IMPORT / EXPORT (JSON)`), **`ARENA-DUELL / TEAM-SKIRMISH [VORSCHAU]`** (reines UI-Mockup `1v1..5v1`, Labyrinth/Zufall, Größe, Events als Ausblick), **`[SPIEL BEENDEN]`** (speichert Profil -> `window.close()` + Abschluss-Screen).
  - **Unten mittig (Testmodus-Rahmen)**: Testmodus-Start (Größe `50–400`, Einheiten/Seite, Layout, Checkbox `startAsSpectator` — **`[IMPLEMENTED v1.7-P2]` #1**: Default `#tw-testmode-layout` auf `'hex'` setzen!), Button **`[LIVE-GALERIE]`**.
  - **Rechts (Quests-Rahmen `TACTICAL_CONTRACTS`)**: Scrollbar (`.tw-contracts-scroll`, alle offenen Verträge ohne `.slice(0,4)`; eingelöste `c.claimed` ausgeblendet).
  - Onboarding: `BOOTCAMP STARTEN (1/10)` + `Bootcamp überspringen` (Bootcamp bleibt danach auswählbar!).
- **Live-3D-Galerie (`src/ui/unitGalleryModal.js`)**: Oben horizontal scrollbare Leiste mit **18** echt gerenderten 3D-Vorschaukacheln (`17` Chassis + `CARGO_DRONE`, geteilter Offscreen-WebGLRenderer); Mitte beleuchtetes Podest mit Orbit-Drehen, Zoom, Teamfarben-Umschalter & Button **`[FEUERN / AKTION TESTEN]`** (Mündungsfeuer, Rückstoß, Audio, Drohnen-Kegel, AWACS-Sweep, Aegis-Schild, Mole-Bohrer, Minigun) + `dispose()`.
- **Ebene 2 — Kampf-Zentrale**: Modus-Kacheln (`solo_std`, `solo_large`, `squad_vs_squad`, `MASSEN-WARFARE`, `Einsatz-Missionen`, `Endlose Belagerung`, `Online-Lobby [UI-Skelett]`, `Liga`, `Trainings-Generator`, `Custom/Campaign`) + 3-Spalten-Pre-Battle-Prep (Arena/Wetter/Doktrin/`INTEL_BRIEFING`, Aufstellungszone/`clusterLinks`/`Ghost-Path`, Squad/Loadouts/Lobby-Mockup).
- **Ebene 3 — In-Game-HUD (`src/ui/combatHud.js`, `~8.3 Hz` gedrosselt)**:
  - **Munitions-Box (unten rechts)**: Linksbündig + roter Fortschrittsbalken (`#FF3D00`); **Cooldown-Balken** (`#tw-cooldown-bar`).
  - **Kontext-Hinweis**: `E = Pedestal` nur bei **`< 2.5m`** Abstand.
  - **Waffen-Auswahl-Rad**: `B` oder Mittelklick (initial `display:none`, im Testmodus zusätzlich HUD-Button).
  - **Sniper-Scope-Overlay**: Kreisrundes Zielfernrohr bei `RMB` mit `SNIPER_RIFLE` (`feedback.sniperScoped`).
  - **Toolbar**: Fest gepinnter **`Abbrechen`**-Button (`abortBattle()`, ohne Crash).
  - **Drohnen-Leitstand & Pause-Inspection**: `#tw-btn-commander-mode` (`C`/`K`), `[T] Top-Down`, `Space` Freeze + `inspectedBot`-Info-Card im Pausemodus.
  - **Echtzeit-Umwelt-Regler (nur Testmodus, auch `F4`)**: Links Uhrzeit `00:00–24:00` + Zeitfluss + Jahreszeit; Rechts Wetter-Buttons + Windstärke + Event-Auslöser (`Erdbeben`, `Luftschlag`, `EMP-Welle`, `Leuchtkugel`).
  - **Stats-Konsole & `F2` DevMode**: Beide scrollbar (`max-height + overflow-y: auto`).
- **`[PLANNED P4]` #16 Live-Ziel-Fadenkreuz & `B1–B5` Feedback**:
  - Live-Fadenkreuz: **Rot** (pulsierend `<=1 Hz`) wenn Gegner in LOS & `<= maxRange`; **Gelb/Orange** (`AUSSER REICHWEITE` + Distanz) bei `> maxRange`; sonst Weiß.
  - Post-Shot: `B1` Hit-Marker (Rot/Gelb/Blau/Gold/Weiß), `B2` Spieler-Treffer-Flash (`<=0.10s`) + Shake + Richtungs-Indikator, `B4` Low-HP `<30%` / Low-Ammo `<25%`.
- **`[PLANNED P5]` Kontext-Radial-/Ping-System (Kritik #11)**: Kompaktes Radial-Menü reduziert die gefühlte Tasten-Überladung.

## 3. RADAR / MINIMAP (`src/ui/minimap.js`)
- **`[IMPLEMENTED v1.6]`**: Colorblind-Formen (`Kreis`/`Dreieck`/`Raute`), `computeRadarHeadingAngle(yaw) = atan2(-cos(yaw), -sin(yaw))`, Drohnen-Symbol + Sichtkegel, `TACTICAL_SKETCH_PEN` (`RMB`, `6s`, max `20` Pkt, allianzisoliert), `Ghost-Path`, `ClusterLinks`, `ReconSweep`, `CargoDrone`-Winddrift, Hex-Arena-Umriss.
- **`[IMPLEMENTED v1.7-P2]` #2 Sechseck-Radar + spielerzentrierter Viewport**:
  - Bei Hex-Arenen Clip & Rahmen **sechseckig** statt rund (`roundRadar` nur noch optional für Nicht-Hex).
  - Auf großen Arenen **immer auf Spieler / aktive Drohne zentriert** (fester Ausschnitt z. B. `70m` Durchmesser), sodass der Spieler mittig steht und die echten Arena-Grenzen dynamisch ins Bild laufen.

## 4. WERKSTATT (`workshopView.js`) & 3-SPALTEN-CHIP-EDITOR (`chipEditor.js`)
- **`[IMPLEMENTED v1.6]`** Werkstatt: Roster (`max 25`, versioniert), Repair-Bay, 9 Shop-Tabs (Waffen Lv 1–5, Gadgets, Nacht/Seismik, Luftpost, Spezialisierungen, Leitposten, Kosmetik, `BLACK_MARKET_MODS`), `SQUAD_EMBLEM_BUILDER`, Cluster-Editor, `[TESTEN AUF SCHIESSSTAND]`.
  - *Bootcamp-/Tester-Gate (`[IMPLEMENTED v1.7-P1]`):* Einheiten (`Start:0`, `T1:1`, `T2:3`, `T2+:5`, `T3:6`, `T3+:8`), Gadgets (`3`) & Waffen-Upgrades (`3`) werden über `getWorkshopPurchaseGate()` geprüft und sind bei `testerMode` / `testerUnlockAll` / `bootcampSkipped` frei.
- **`[PLANNED P7]` Bot-Upgrade-Panel (`J6`)**: Attribut-Panel Lv `1–5` (Kosten, Live-Vorschau, Power-Score/Bracket, Respec `50%`, harte Caps aus `01A` §7).
- **`[IMPLEMENTED v1.6]`** 3-Spalten-Chip-Editor: **Bot-Auswahl-Dropdown** oben; `62` Chips; Stapel `Prio 5 -> 1` + **`[?]`-Info-Button** am Zeilenende (Chip-Erklärung + regelbasierte Gesamtbeschreibung des Bot-Verhaltens rechts daneben); `[ACE-RESERVE-SLOT]`; Overclock-Zahnrad; `0-Pkt-Umwelt-Reflex`; **klickbarer Validation-Error** unten rechts (`!`, `!!`, `?`, `↓`, `X`); `3D-Inspector` (`260x145`); Battleplan Choreographer (`A1–H8`, `4` Schablonen, `Ghost-Path`).

## 5. EDITOREN (`editor.js`), `arenaTestPanel.js` (`Ctrl+E`), REPLAY & MODALS
- **Editoren (`[IMPLEMENTED v1.6]`)**: `test` (`20–40`), `sector` (`.sector.json`, Budget, `2D-BFS`-TÜV), `arena` (`20–200`, 5 XXL-Makros, Prefabs, Umwelt/Regeln/Events), `campaign` (`3–5` Stufen). **`[DEFERRED P8]` `I1–I5`**: Gebäude-Klötzchen-Baukasten, Eigenschaften-Panel, 8+ Prefabs, 45°-3D-Picking, Undo/Redo.
- **Test-Panel (`src/tools/arenaTestPanel.js`, `Ctrl+E`, `[IMPLEMENTED v1.6]`)**: Eigene/Gegner-Spawns (`random`/`home`/Koordinate/`Alle je 1x`/`Entfernen`), **Massenschlacht (`5v5–100v100`)**.
- **Replay (`src/gameplay/replayRecorder.js`)**: **`[IMPLEMENTED v1.6]`** `0.25s` Keyframes (max `10` Replays), `Play/Pause`, `0.25x–4x`, Highlight-Pins (`RED`/`YELLOW`/`ORANGE`/`BLUE`), X-Ray-Inspector, 4-Achsen-Radar (`computeRadarMetrics`). **`[DEFERRED P6]` (Kritik #7)**: `Float32Array`-Ringbuffer (0 Bytes GC bei 50v50), JSON erst beim Export materialisieren.
- **Settings (`settingsModal.js`, 5 Tabs)**: Grafik (inkl. **`Arena-Farbtheme`**: `ARMY_BLUE`, `TACTICAL_SLATE`, `DESERT_SAND`, `ARCTIC_ICE`), Audio/Funk, Steuerung/Keybind-Remapper, Spiel/Komfort (`testerMode`), Profil/Cloud/Backup.
- **Hilfe (`fieldManualModal.js`, `Shift+F1`, 6 Tabs)** & **Smart-Tooltips (`tooltipManager.js`, `1` DOM-Node)** & **DevMode (`devMode.js`, `F2`, scrollbar)**.
