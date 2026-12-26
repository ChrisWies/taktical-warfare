# 08_SPEC_UI_THEME_AND_ICONS.md — TAKTIK-UI-DESIGN, 62 CHIP-ICONS, GALERIE, SCOPE & OVERLAYS
# TACTICAL WARFARE v1.7-phase4 (b4391ac) IST / v1.8 Zero-Loss Spec
# Status: AUTORITATIV (Konsolidiert aus d18567e v1.4 + Upload 08 v1.5 + Phase-4 Live-Code b4391ac)
# Tags: [IMPLEMENTED v1.6/v1.7-P2..P4] · [PLANNED P5/P7]
# OWNS_FILES: src/ui/theme.css, src/ui/hudVisuals.js, public/icons/chips-sprite.svg, src/ui/chipEditor.js, src/ui/combatHud.js, src/ui/minimap.js, src/ui/unitGalleryModal.js, src/ui/workshopView.js, src/ui/settingsModal.js, src/ui/fieldManualModal.js, src/ui/tooltipManager.js, src/ui/mvpPodium.js, src/ui/dispatchCard.js, index.html
# EXPORTS_SOT: COLORBLIND_CSS_OVERRIDES, CHIP_ICON_PATHS, getChipIconSvg, computeRadarHeadingAngle
# INVARIANTS: 62 eindeutige SVG-Chip-Icons (inkl. Vektormotive) | Phase-4 bold/uppercase Typografie | Epilepsy <=0.10s / <=1Hz | Einheitliche Escape-Kette
# TESTS: tests/uiEditors.test.js, tests/chipEditorBattleplan.test.js, tests/visualRadarAudioFixes.test.js, tests/tacticalBatchFixes.test.js, tests/phase4VisualFeedback.test.js

## 1. DESIGN SYSTEM (`src/ui/theme.css`) & TEAM-FARBEN (OPTION A SYNC, `[IMPLEMENTED v1.6/P4]`)
- `CORE_TOKENS`: `--bg=#0d1117`; `--bg-overlay=rgba(13,17,23,0.88)`; `--bg-deep=#090c10`; `--panel=#161b22`; `--panel-alpha=rgba(22,27,34,0.92)`; `--panel-elevated=#1c222b`; `--border=#30363d`; `--border-bright=#484f58`; `--text=#e6edf3`; `--text-strong=#f0f6fc`; `--muted=#8b949e`.
- `ACCENT_TOKENS`: `--cyan=#00d8ff`; `--cyan-soft=rgba(0,216,255,0.14)`; `--cyan-glow=rgba(0,216,255,0.32)`; `--blue-tech=#2979ff`; `--mark=#ffd600`; `--mark-soft=rgba(255,214,0,0.14)`; `--neutral=#ff9100`.
- `CHIP_FAMILY_TOKENS`: `--chip-sensor=#00d8ff` | `--chip-aktion=#00e676` | `--chip-bedingung=#ffc400` | `--chip-funk=#d500f9` | `--chip-fehler=#ff1744`.
- `TEAM_UI_&_3D_SYNC (OPTION A)`:
  - `TEAM_BLUE` (Eigene): UI-Akzent `#2979FF` / Cyan-Visier `#00E5FF` <-> 3D-Bot Armee-Dunkelblau (`#1A3A63` / Torso `#132C4E` / Highlight `#2B5B94`).
  - `TEAM_RED` (Gegner 1): UI-Akzent `#FF3D00` <-> 3D-Bot Karmesinrot (`#C9242B` / Highlight `#D93036` auf Stahl `#26384F`).
  - `TEAM_GOLD` (3. Partei / `2v2v2`): UI-Akzent `#FFD600` <-> 3D-Bot Amber-Gold (`#B45309` / `#D97706`).
  - `NEUTRAL_HOSTILE`: UI-Akzent `#FF9100` <-> 3D-Bot Rost-Orange (`#C2410C` / `#EA580C`).
- **`COLORBLIND_CSS_OVERRIDES` (`html[data-colorblind=...]`, exakte CSS-Variablen):**
  - `STANDARD`: `--cb-blue=#2979ff; --cb-red=#ff3d00; --cb-gold=#ffd600; --cb-green=#00e676; --cb-neutral=#ff9100`.
  - `DEUTERANOPIA`: `--cb-blue=#0072b2; --cb-red=#e69f00; --cb-gold=#cc79a7; --cb-green=#33bbee; --cb-neutral=#ccbb44`.
  - `PROTANOPIA`: `--cb-blue=#0072b2; --cb-red=#f0e442; --cb-gold=#56b4e9; --cb-green=#009e73; --cb-neutral=#e69f00`.
  - `TRITANOPIA`: `--cb-blue=#009e73; --cb-red=#d55e00; --cb-gold=#cc79a7; --cb-green=#56b4e9; --cb-neutral=#ff3d00`.
- **`TYPOGRAPHY_&_CONTRAST` (`[IMPLEMENTED v1.7-P4]`)**: `--hud-scale=1` (`0.85..1.20` via `settingsModal`); `--font-mono=ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace`; `--font-sans=system-ui,-apple-system,'Segoe UI',Roboto,sans-serif`; **Phase-4 Upgrade**: fette, technisch/futuristische Großbuchstaben-Labels (`font-weight: 700/800`, `letter-spacing: 0.06em`, `text-transform: uppercase`) auf HUD, Status-Labels & Buttons gegen helle Arenen *(baut auf `v1.5` `font-weight: 600` auf)*.
- **`PRIMITIVES`**: `.tw-panel` (`::before`/`::after` Corner-Brackets in Cyan/Blue-Tech); `.tw-btn-primary`; `.tw-stat-bar` (`> i` segmentierte Balken); `.tw-badge` (`.is-info`, `.is-ok`, `.is-warn`, `.is-danger`, `.is-radio`, `.is-mark`); `.tw-tab-bar`; `.tw-overclock-banner` (`.is-active`); `.tw-ace-reserve-box`; Custom Scrollbar (`6px`, hover `--cyan`).

## 2. SVG-ICON-SYSTEM (`public/icons/chips-sprite.svg` + `src/ui/chipEditor.js`, Zero-Loss inkl. 62 Motive aus `d18567e`)
- `IMPLEMENTATION_NOTE`: Kein separates `chipIcons.js`-Modul; `CHIP_ICON_PATHS` & `getChipIconSvg(chipId,{size=18,className='tw-icon'})` liegen direkt in `src/ui/chipEditor.js` (synchronisiert mit `public/icons/chips-sprite.svg`).
- `DROP_IN_OVERRIDE`: Optionales `public/icons/<id>.svg` via `assetLoader.js`.
- `CATEGORY_&_UTILITY_SYMBOLS` (`7`, `fill="currentColor"`, `24x24`): `sensor` | `aktion` | `bedingung` | `funk` | `fehler` | `overclock` | `ace`.
- `SQUAD_EMBLEM_SYMBOLS` (`8`, `fill="currentColor"`, `24x24`): `blitz` | `totenkopf` | `zahnrad` | `schild` | `maulwurf` | `adler` | `stern` | `fadenkreuz`.
- **`CHIP_ICON_SPEC`: `62` eindeutige Symbole (`viewBox="0 0 24 24"`, `fill="none"`, `stroke="currentColor"`, `stroke-width="1.8"`, `round` caps/joins):**
- `FAMILIE_SENSOR` (`15`, `#00D8FF`):
| ID | Vektor-Motiv | ID | Vektor-Motiv | ID | Vektor-Motiv |
|---|---|---|---|---|---|
| `S_RADAR` | Doppelkreis + Sweep-Zeiger | `S_COVER` | Deckungsblock + Kopfkreis | `S_ROLE` | Ausweis + Person + Zeilen |
| `S_LOS` | Auge + vertikale Visierlinien | `S_OBJECTIVE` | Flagge + Zielpunkt | `S_CHOKEPOINT` | Zwei Trichterwände + Trennlinie |
| `S_HP` | Monitor + EKG-Linie | `S_ALLY` | Silhouette + Plus | `S_OPTIMAL_RANGE` | Doppelpfeil-Spanne + Zielkreis |
| `S_AMMO` | Zwei Patronen + Pegel | `S_SOUND` | Lautsprecher + 2 Schallwellen | `S_CROWD_COUNT` | Drei Personen-Silhouetten |
| `S_THREAT` | Warndreieck + Ausrufezeichen | `S_DANGER_ZONE` | Gestrichelter Kreis + X + Punkt | `S_SUPPRESSED` | Geschoss-Linien + Einschlag |
- `FAMILIE_AKTION` (`26`, `#00E676`):
| ID | Vektor-Motiv | ID | Vektor-Motiv | ID | Vektor-Motiv |
|---|---|---|---|---|---|
| `A_MOVE` | Zickzack-Pfad + Zielpfeil | `A_GRENADE` | Granatenkörper + Bügel + Riss | `A_BURROW` | Bohrer-Dreieck + Bodenlinie |
| `A_FIRE` | Fadenkreuz + Zentrumspunkt | `A_SHIELD` | Wappenschild + Mittelgrat | `A_PLANT_C4` | C4-Pack + Timer-Uhr + Antennen |
| `A_WAIT` | Sanduhr | `A_HEAL` | Medkit-Box + Kreuz | `A_BURROW_MINE` | Bodenlinie + Spitze + Mine |
| `A_COVER` | Bunker-Bogen + Durchgang | `A_RESUPPLY_ALLY` | Munitionskiste + Abwärtspfeil | `A_SAPPER_DETONATE` | 8-Zacken-Explosion |
| `A_PEEK` | Wand + Pfeil + Kopfkreis | `A_TAUNT` | Megafon + 3 Schallstriche | `A_GROUND_SLAM` | Abwärtspfeil + Schock-Ellipse |
| `A_INTERACT` | Terminal-Kasten + Drehkreuz | `A_PLACE_MINE` | Abwärtspfeil + Bodenmine | `A_RECOVER_CORE` | Hexagon-Kern + Ankerlinie |
| `A_RETREAT` | Rückwärtspfeil + Stopplinie | `A_OVERLOAD` | Strahlenkern (8 Speichen) | `A_TOW_ALLY` | Kreis + Zugpfeil + Block |
| `A_FLANK` | Umgehungsbogen + Pfeil | `A_SMOKE_COVER` | Rauchwolke + Bodenstrich | `A_TOW_OR_ESCORT` | Zwei Blöcke + Koppelbogen |
| `A_MINE` | Flache Mine + Sensorstift | `A_DOME_SHIELD` | Doppelkuppel + Bodenachse | | |
- `FAMILIE_BEDINGUNG` (`15`, `#FFC400`):
| ID | Vektor-Motiv | ID | Vektor-Motiv | ID | Vektor-Motiv |
|---|---|---|---|---|---|
| `C_HP_BELOW` | Herz + Pfeil runter | `C_NO_ENEMY` | Radar-Kreis + Häkchen | `C_IN_COVER` | Deckung + Häkchen |
| `C_HP_ABOVE` | Herz + Pfeil hoch | `C_AMMO_LOW` | Magazin + Füllstand + ! | `C_UNDER_FIRE` | Gegenpfeile + Trefferraute |
| `C_NO_LOS` | Durchgestrichenes Auge | `C_AMMO_EMPTY` | Durchgestrichenes Magazin | `C_SHIELD_ACTIVE` | Schild + Häkchen |
| `C_HAS_LOS` | Auge + Häkchen | `C_TARGET_MARKED` | Zielraute + Kernpunkt | `C_LOW_VISIBILITY` | Nebelstreifen + Sonne |
| `C_ENEMY_NEAR` | Radar-Kreis + Feinddreieck | `C_ALLY_DOWN` | Bodenlinie + Kreuz | `C_UNDERGROUND_NEAR` | Bodenlinie + Seismikwellen |
- `FAMILIE_FUNK` (`6`, `#D500F9`):
| ID | Vektor-Motiv | ID | Vektor-Motiv | ID | Vektor-Motiv |
|---|---|---|---|---|---|
| `F_REPORT` | Funk-Sprechblase + Zeilen | `F_MARK` | Antenne + Funkwellen | `F_DISTRESS_BEACON` | Bake + Strahlen + Puls |
| `F_REQUEST` | Sprechblase + ! | `F_SYNC` | Zwei Sync-Kreispfeile | `F_REQUEST_SUPPLY` | Fallschirm + Kiste |

## 3. HAUPTMENÜ-3-ZONEN-LAYOUT & 3D-LIVE-GALERIE (`[IMPLEMENTED v1.6/P4]`)
- Hangar-Exklusivität (`dispose()` bei Gefechts-Exit).
- Ebene 1 (`.tw-start-hero` `max-height: calc(100vh - 116px)`): Links (`5` Haupt-Buttons + `ARENA-DUELL / TEAM-SKIRMISH [VORSCHAU]` + `[SPIEL BEENDEN]`), Unten mittig (Testmodus-Rahmen, `hex`-Default & `50–200` Cap `[IMPLEMENTED v1.7-P2]`, `startAsSpectator` + **`[LIVE-GALERIE]`**), Rechts (scrollbarer `.tw-contracts-scroll` `TACTICAL_CONTRACTS`-Rahmen, ohne `.slice(0,4)`).
- **`unitGalleryModal.js` (`[IMPLEMENTED v1.7-P4]`)**: Kompaktes **`9x2`-Grid** (`grid-template-columns: repeat(9, minmax(0, 1fr))`) ohne Scrollen für alle **`18` Modelle (`17` Chassis + `CARGO_DRONE`)**, **ohne Podest**, Bots & Drohnen sauber zentriert (Drohnen ohne Lichtkegel), Teamfarben-Umschalter, vollständige **Detailinfos links unten**, `[FEUERN / AKTION TESTEN]` + striktes `dispose()`.

## 4. 3-SPALTEN-CHIP-EDITOR & BATTLEPLAN CHOREOGRAPHER (`src/ui/chipEditor.js`, Zero-Loss)
- **Layout**: 3 Spalten (`Bibliothek | Prioritäten-Stapel | 3D-Inspector & Parameter`) + `.tw-overclock-banner` (`.is-active`) + **Bot-Auswahl-Dropdown** oben.
- **`PRIORITY_ROWS` (`MAX_CHIPS_PER_ROW=6`, `PRIO_5 -> PRIO_1`)**:
  - `PRIO_5`: `Überleben / Notfall` | `PRIO_4`: `Akute Bedrohung / Kampf` | `PRIO_3`: `Mission / Ziel / Schott` | `PRIO_2`: `Support / Nachschub / Bergung` | `PRIO_1`: `Erkundung / Standard`.
  - **Aktionen pro Zeile**: `+` hinzufügen | `↑`/`↓` Prio tauschen | `Leeren` (`data-clear-row`) | **`[?]`-Info-Button** am Zeilenende (Chip-Erklärung + regelbasierte Gesamtbeschreibung rechts daneben).
- **`SONDER_SLOTS` & `PARAM_SCHEMAS` (`CHIP_PARAM_SCHEMAS`)**: `0-Pkt-Umwelt-Reflex` (`#tw-chip-env-reflex`); `[ACE-RESERVE-SLOT]` (`targetKey='ACE'`, aktiv ab `veteranStars>=3`); gelbe `IF`-Badges; ausschließlich **`stepper` & `select` (`0` Freitext-Inputs)**, z. B. `S_RADAR`: `rangeM 10..30m step 10`, `filter=['Feind','Freund','Ziel','Gefahr']`.
- **`CHIP_ERROR_BADGES` (`analyzeChipStack()`, klickbar unten rechts mit Erklär- & Lösungs-Text, Zero-Loss aus `d18567e`):**
| Key | Symbol | CSS-Klasse | Label | Trigger |
|---|---|---|---|---|
| `NEVER_FIRED` | `!` | `tw-err-never` | `Nie gefeuert` | `fires==0 && ticks>20` |
| `ALWAYS_FIRED` | `!!` | `tw-err-always` | `Feuert ständig` | `fires>0 && fires==ticks` |
| `COND_NEVER_TRUE` | `?` | `tw-err-cond` | `Bedingung nie wahr` | Widerspruch (`C_NO_LOS`+`C_HAS_LOS`, `HP_BELOW<=HP_ABOVE`, etc.) |
| `SHADOWED` | `↓` | `tw-err-shadow` | `Von höherer Prio überschattet` | Unbedingte `AKTION`/`FUNK` darüber |
| `UNREACHABLE` | `X` | `tw-err-unreach` | `Unerreichbar` | Ungültiger Chip oder `ACE` ohne 3 Sterne |
- **`3D_INSPECTOR`**: `#tw-chip-hologram-canvas` (`260x145`, live `buildUnitModel()` + `disposeUnitGroup()`, 2D-Fallback headless).
- **`SQUAD BATTLEPLAN CHOREOGRAPHER` (`chipEditor.js` -> `workshopView.js`)**:
  - `IMPLEMENTATION_NOTE`: Kein separates `battleplanEditor.js`; exportiert `createBattleplanChoreographer()`, `battleplanChoreographer`, `BATTLEPLAN_TEMPLATES`, `hasClusterCycle()`, `computeGhostPath6s()`, `TRAP_RADII`.
  - `GRID`: `A1–H8` (`GRID_SIZE=8`), `TETHER`/`TRIGGER`/`FALLBACK` + Zyklenschutz (`hasClusterCycle() -> reason:'CYCLE'`).
  - `TRAP_RADII`: `MINE_PROX=1.0m` | `MINE_GLUE=1.35m` | `SEISMIC_THUMPER=1.85m`.
  - `BATTLEPLAN_TEMPLATES`: `Speerspitze` (`0°/0°/FEUER_FREI/Lead/false`) | `Geist-Flanke` (`90°/45°/FEUER_ERWIDERN/Flanking/false`) | `Feuerschutz` (`0°/0°/SPERRFEUER/Support/false`) | `Pendel-Logistik` (`180°/0°/FEUER_ERWIDERN/Support/true`).
  - Export-Schema `tactical_warfare.battleplan.v1.4` (`*.battleplan.json`); `computeGhostPath6s()` nutzt `findPath2DBFS` gegen `DEFAULT_COVER_TILES` + `0..10s` Timeline.

## 5. `IN_GAME_HUD`, SCOPE, RADAR & TEST-REGLER (`combatHud.js`, `minimap.js`, `index.html`)
- **`[IMPLEMENTED v1.6]`**: `UPDATE_RATE` ~`8.3 Hz` gedrosselt; Munitions-Box linksbündig + roter Balken (`#FF3D00`) + Cooldown-Balken (`#tw-cooldown-bar`); Kontext-Hinweis `E = Pedestal` (`<2.5m`); Waffen-Auswahl-Rad (`B`/Mittelklick, initial `display:none`); Sniper-Scope (`#tw-sniper-scope`, `RMB` mit `SNIPER_RIFLE`); gepinnter `Abbrechen`-Button; Drohnen-Pause-Inspection (`inspectedBot` bei `Space`); duale Testmodus-Umwelt-Regler (`F4`); scrollbare Stats-Konsole (`F3`/Backquote, Squad-Strip `◈` Scout / `⌖` Hunter / `⛨` Aegis / `☍` Mule / `▣` Sonst., ASCII-Balken `total=12`) & `F2` DevMode; `RE_BOOT` `#tw-reboot-overlay` (`1.0s`); Radar-Winkel-Fix `atan2(-Math.cos(rawYaw), -Math.sin(rawYaw))` + Drohnen-Symbol & Kegel.
- **`[IMPLEMENTED v1.7-P2]` #2 Hex-Radar & Zentrierung**: Bei Hex-Arenen sechseckige Radar-Maske + Rahmen statt rund; Spieler/Drohne ab `>70m` immer mittig (`RADAR_VIEW_DIAMETER_M=70`).
- **`[IMPLEMENTED v1.7-P4]` #16 Live-Ziel-Fadenkreuz & `B1–B5` Tokens**: Crosshair-Klassen `.is-target-in-range` (rot, Puls `<=1 Hz`), `.is-target-out-of-range` (gelb/orange `#FFC400` + `#tw-crosshair-range` Meter-Anzeige); Hit-Marker (`Rot=Hit`, `Gelb=>maxRange`, `Blau=Schild`, `Gold=Krit`, `Weiß=Miss`), Schaden-Vignette (`<=0.10s`!), Richtungs-Indikator (`#tw-damage-dir`), Low-HP-Rand (`#tw-low-hp-border`, `<30%`), Low-Ammo-Hinweis (`.is-low-ammo`, `<25%`).
- **`[PLANNED P5]`**: **`G7` Rundradar-Bot-Statusfarben** (grün/rot/gelb/blau, Colorblind-Formen, `1x/s`), **Formations-Radar-Ring (`~72×72px`)**, **Kontext-Radial-/Ping-Wheel** (`Kritik #11`), **`K8` TAB-Trupp-Wahl (`1–5` + Formation)**.
- **`[PLANNED P7]` Bot-Upgrade-UI (`J6`)**: Werkstatt-/Editor-Panel (`Lv 1–5`, Live-Vorschau, Cap-Anzeige, Respec `50%`).

## 6. MODALS, EDITOREN, REPLAY, POINTERLOCK & `Escape`-KETTE (Zero-Loss)
- Editoren (`editor.js`): `test`, `sector`, `arena` (`20–200`), `campaign`; `2D-BFS MAP-TÜV` (`hasVehicleWidePath >=3m`, `countIndependentWalkablePaths`, `validateSectorFairness`, `validateArenaMap`, `#tw-ed-tuv-badge`).
- Replay & X-Ray (`replayRecorder.js`, `ui.js`): `0.25s` Ringpuffer (`max 10`), `REPLAY_SPEEDS=[0.25,0.5,1,2,4]`, **Frame-Step `-1f / +1f`**, Highlight-Pins (`RED=#ff5252`, `YELLOW=#ffd600`, `ORANGE=#ff9100`, `BLUE=#00d8ff`), `#tw-xray-card` (`.is-xray`), `COOP_REPLAY_REVIEW` (`REPLAY_LASER_PING`).
- `WORKSHOP_SHOP` (`workshopView.js`, `9 SHOP_TABS`): `units` | `weapons` | `gadgets` | `night` | `cargo` | `specs` | `command` | `camo` | `blackmarket` + `SQUAD_EMBLEM_BUILDER`.
- `POST_MATCH_MVP` (`mvpPodium.js`): `MVP_TITLES`: `KRIEGSHELD` (`#ffd600`) | `RETTER DES TAGES` (`#00e676`) | `EISERNER KERN` (`#00d8ff`) + `generateCoachTips` (`2` Karten).
- `VICTORY_DISPATCH_CARD` (`dispatchCard.js`): `1200x675px` PNG (`TW_DISPATCH_<YYYYMMDD_HHMM>.png`).
- `FIELD_MANUAL_CODEX` (`fieldManualModal.js`, `Shift+F1`/`[?]`, `6 CODEX_TABS`): `quickstart` | `units` | `chips` | `weather` | `modes` | `multiplayer`.
- `SETTINGS_MODAL` (`settingsModal.js`, `5 TABS`): `graphics` (inkl. `Arena-Farbtheme`) | `audio` | `controls` | `gameplay` | `profile`.
- `SMART_TOOLTIPS` (`tooltipManager.js`): `1` DOM-Node `#tw-smart-tooltip` (`max-width:280px`), Delay `0|300|700|-1(aus)ms`, pausiert bei PointerLock.
- **PointerLock & `Escape`-Kette (`playerController.js`, `main.js`)**: **`hasBlockingModalOpen()`** + **`releasePointerLockProgrammatically()`** geben die Maus bei offenen Modalen frei, ohne den Pause-Dialog auszulösen; manuelles `Escape` im Gefecht öffnet direkt das Pause-Menü.
- **Einheitliche `Escape`-Priorität**: Post-Match -> Codex -> Settings -> Test-Panel -> Live-Galerie -> `TAB`-Visier -> QuickChat -> Stats-Console -> Ebene 2 -> Startscreen -> Ebene 3 Pause.

## 7. `v1.9-p1` PRE-P5-WELLE PAKET 1 ADDENDUM (`[IMPLEMENTED v1.9-p1]`)
- **Offline Sci-Fi-Schriften (`public/fonts/*.woff2`, 100 % offline, Umlaute `ÄÖÜäöüß`, `0` externe Font-URLs)**:
  - `Orbitron` (700/800, `orbitron-latin.woff2`): Titel, Hauptmenü-Header, Wellen-/Sieg-Banner, Modaltitel (`>=18px`).
  - `Chakra Petch` (700, `chakra-petch-700-latin.woff2` + `latin-ext`): Standard-UI, Buttons, Karten, Tooltips, Codex, Einstellungen, Dialoge (`11–16px`).
  - `Rajdhani` (700, `rajdhani-700-latin.woff2` + `latin-ext`): Dichte HUD-Boxen, Chip-Editor-Zeilen, Live-Galerie-Daten, Tabellen, Keybinds.
  - `Share Tech Mono` (400-Fontdatei, synthetisch bold 700, `tabular-nums`, `share-tech-mono-latin.woff2`): Zahlen/Zähler (FPS, Munition, Timer, HP, Koordinaten).
  - Global `font-weight: 700; text-transform: uppercase;` in `src/ui/theme.css`; reine JSON-/Backup-/Code-/URL-/Datei-Felder geschützt (`text-transform: none`); doppelte Inline-Font-Regeln aus `index.html` bereinigt.
- **Deckender schwarzer Grund (`--surface-opaque-black: #05080d`)**: Alle `.tw-badge.*` (`.is-info`, `.is-ok`, `.is-warn`, `.is-danger`, `.is-radio`, `.is-mark`) sowie alle gerahmten Top-/HUD-Overlays (`.tw-hud-chip-live`, `.tw-pointer-hint`, `.tw-alert-prompt`, `.tw-toast`, `.tw-progress-wrap`, `.tw-fps-counter`, `.tw-crosshair-range`, `.tw-hud-radio`, `.tw-radar-caption`, `.tw-toolbar`, `.tw-unit-box`, `.tw-sq-card`, `.tw-hud-br`, `.tw-spickzettel`, `.tw-quick-chat`, `.tw-hangar-caption`, `.tw-corner-tools`, `.tw-alive-counter`, `.tw-gallery-meta-card`, Waffenrad, Sniper-Scope-Label, Drohnen-Inspektor, Umwelt-Seitenleisten, Windkompass) liegen auf deckendem `#05080d` (volle Lesbarkeit auf Armeeblau `#4B5F78`).
- **Chip-Editor Upgrades (`src/ui/chipEditor.js`, `src/ui/tooltipManager.js`)**:
  - `describePriorityRowLogic()` -> dynamische `data-tip-*`-Hover-Erklärung auf jeder Prioritätszeile (`WENN ... MIT ... → ...` / `LEER — WIRD ÜBERSPRUNGEN`) inkl. Live-Tooltip-Refresh (`lastTipSignature` in `tooltipManager.js`).
  - Kanonische Reihenfolge & Filter: `CHIP_STAGE_ORDER` (`SENSOR → BEDINGUNG → AKTION/FUNK`), `getRowStageState()`, `canInsertChipIntoRow()`, `getInsertableChipsForRow()`, `isChipCompatibleWithChassis()`; `handleAddChip` erzwingt `enforceOrder: true, enforceChassis: true` (Default `enforceChassis: false` bleibt für Legacy-Test-Kompatibilität erhalten).
  - Erweiterte `analyzeChipStack()`-Prüfungen (zusätzlich zu den 5 Basis-Badges): `INVALID_ORDER` (`ORD`), `ORPHAN_WITHOUT_ACTION` (`∅`), `COMPETING_ACTIONS` (`⚔`), `CHASSIS_INCOMPATIBLE` (`CHS`); `SHADOWED` nun zeilenbasiert (`unconditionalActionRowSeen` + `rowHasGate`/`rowHasAction`), sodass **alle 17 `DEFAULT_CHIP_CONFIGS` exakt `0` Fehler** liefern.
  - Reparierter Error-Lösungs-Matcher `getChipErrorSolution()` gegen alle `CHIP_ERROR_BADGES`-Keys + `BUDGET`.
  - **LIFO-`[X]`-Button (`data-pop-row`, `popLastChipFromPriorityRow`)** ersetzt `Leeren` in der Zeilen-UI (`clearPriorityRow` bleibt exportiert).
  - **Header-Button `[? CHIP EXPLAIN]` (`#tw-chip-explain-btn`)** öffnet Platzhalter-Modal `#tw-chip-explain-modal` für die künftige komplette 62-Chip-Referenz (`isExplainOpen()` / `closeExplain()` in `Escape`-Kette vor `unitGalleryModal`).
- **Live-Galerie (`src/ui/unitGalleryModal.js`)**: Teamfarben-Fix (`{ team }` + `NEUTRAL_HOSTILE` `#ff9100`), `{ hideSearchlightCone: true }`, `hoverHeight: 0`, `computeUnitBoundingFraming()` (ohne Lichtkegel), Kamera-Auto-Reset (`DEFAULT_ORBIT_YAW/PITCH`) beim Bot-Wechsel, Live-Animation (`isMoving: true`, `actualSpeed`, Turm-Schwenk), `getUnitMuzzleTransform()` über echte `userData.muzzleAnchors[]` (`-Z`, Mörser `+Y`, Doppelrohr-Wechsel bei `siege_tank` & `interceptor_drone`), erweiterte Info-Karte (`.tw-gallery-meta-card`) mit HP, Tempo, Sichtweite/Radar, Panzerung, allen Standardwaffen, `shortDesc` & `proTip`.
- **Tests**: `tests/preP5Paket1.test.js` (27. Test-Suite, `130/130 PASS`).

## 8. `v1.9-p1b` LAYOUT-, FOOTER- & TOOLTIP-ADDENDUM (`[IMPLEMENTED v1.9-p1b]`)
- **Startscreen Viewport-Sicherung (`src/ui/theme.css`, `#11`)**: `.tw-start-screen` (`min-height: 0; overflow: hidden; gap: 8px; padding: 10px 18px 12px;`), `.tw-start-layout` (`flex: 1 1 auto; min-height: 0; overflow: hidden;`), `.tw-start-hero` (`max-height: 100%; min-height: 0;`), `.tw-start-right-col` (`min-height: 0; max-height: 100%;`), `.tw-start-contracts-panel` (`max-height: 100%;`), `.tw-start-footer` (`flex-shrink: 0;`).
- **Live-Galerie 2-Spalten-Layout (`src/ui/unitGalleryModal.js`, `#17`, `#18`)**: `#tw-gallery-body` (`grid-template-columns: 270px minmax(0,1fr)`), `#tw-gallery-strip` (`repeat(2, minmax(0,1fr))`, scrollbar), freie 3D-Bühne rechts, `#tw-gallery-footer` darunter mit `.tw-gallery-meta-card` (`position: static; max-width: none;`) + Teamfarben + Feuer-Button *(`9x2` oben + überlagertes Overlay `[SUPERSEDED by v1.9-p1b]`)*.
- **Chip-Editor & Tooltips (`#12`, `#13`, `#14`)**: `[STANDARD]`-Button (`#tw-chip-reset-defaults`), `[data-tip-ignore]` unterdrückt Hover-Tooltips auf `#tw-chip-explain-btn` und `[data-prio-info]`.

## 9. `v1.9-p1c` CHIP-EDITOR-FILTER & HAUPTMENÜ-BEREINIGUNG (`[IMPLEMENTED v1.9-p1c]`)
- **Chip-Editor-Kategorien (`src/ui/chipEditor.js`)**: `CHIP_CATEGORY_ORDER = ['SENSOR', 'BEDINGUNG', 'AKTION', 'FUNK']`; der frühere **`ALLE`**-Tab ist entfernt *(`[SUPERSEDED by v1.9-p1c]`)*, Default `categoryFilter = 'SENSOR'`. `.tw-tab-bar` wird nur gerendert, wenn `getInsertableCategoriesForRow()` mindestens `1` Kategorie mit noch einfügbarem Chip liefert (bei `AKTION`+`FUNK` belegt, `6/6`-Zeile oder vollem `ACE`-Hauptslot: keine Tabs bis `[X]` löscht).
- **Hauptmenü & Start-Footer (`src/ui/ui.js`, `src/ui/theme.css`)**: `LIVE-3D-HANGAR · TROPHY_CABINET` (`.tw-hangar-caption`), `LIVE-ARENA-ÜBERFLUG // EINSATZBEREIT`, `[Strg+E · F4 Umwelt]` und `v1.5`-Logo-Badge entfernt *(`[SUPERSEDED by v1.9-p1c]`)*; `.tw-start-footer` nutzt `justify-content: flex-end;` (`flex-shrink: 0;`) mit `.tw-corner-tools { margin-left: auto; }` und zeigt `soundsReloadNote` nur nach aktivem Sound-Reload als inline `.tw-badge.is-ok`.

## 10. `v1.9-ui` SCI-FI GLASS/BEZEL DESIGN-SYSTEM & HAUPTMENÜ-REDESIGN (`[IMPLEMENTED v1.9-ui]`)
- **Zielbild (Referenz-Screenshot, CSS/HTML/SVG — `0` FPS-Verlust auf Intel iGPU!)**: Abkehr von schlichtem flachem Schwarz + Text hin zu **abgeschrägten Sci-Fi-Glas-Panels** (`clip-path` / SVG-Rahmen mit abgeschnittenen Ecken, `backdrop-filter: blur(8px)`, feine `1px`-Stahl-Bezel & Eck-Nieten/Laschen), die **als globale Design-Tokens in `src/ui/theme.css`** definiert werden — damit alle späteren UIs (`v1.9-p3` Chip-Explain, Phase 5 HUD/Radial/Radar, Phase 7 Werkstatt) automatisch den Look erben!
- **Branding bleibt `TACTICAL WARFARE`** (kein Umbenennen auf `DURCHBRUCH`; leuchtender Cyan-Weiß-Titel + technischer Untertitel).
- **Hauptmenü-Elemente (`v1.9-ui`, erster Schritt des Gesamt-Redesigns)**:
  - **Obere Statusleiste**: Dunkles halbtransparentes Glas mit kompakten **Pill-Badges** (`SCRAP` gold, `POWER-SCORE` blau, `BRACKET`, `RATING`, links Zielkreuz-Icon, rechts Audio-Toggle + kleines Versions-Tag).
  - **Linkes Kommandopanel**: 5 matte Stahl-Aktionskarten mit klaren Linien-Icons + Untertitel; Primär-CTA (`EINSATZ STARTEN`) mit blauem Innen-Glow & `#38bdf8`-Akzentrahmen; darunter kompakte Sekundär-Pill (`Bootcamp überspringen` falls neu).
  - **Schlanke untere Fußleiste**: Kompakte Key-Hinweise & Werkzeug-Buttons (inkl. `Reload sounds`, Settings, Codex `[?]`, `[KAMERA / SHOWCASE]`).
  - **Wahlweiser Hintergrund**: Umschaltbar zwischen **Live-Arena-Überflug** (Default wie seit `v1.9-p1b`) und **3D-Hangar** (`worldRenderer.setHangarMode(true/false)` existiert bereits!).
  - **Fokus-Regel**: Bestehende Funktionalität (`#tw-menu-testmode`-Starter, `[LIVE-GALERIE]`, `Arena-Duell [VORSCHAU]`, Quests-Container) bleibt 100 % erhalten und wird nur optisch im neuen System gerahmt.
- **Kontrast-Guardrail (`[IMPLEMENTED v1.9-ui]`, kein blasses Weiß/Cyan auf hellen Flächen!):** Alle Fadenkreuze, Hitmarker & Waben-HUD-Akzente nutzen satte Signalfarben + **`2px` tiefschwarze Außenkontur (`#05080d`)** (volle Lesbarkeit auf Schnee, Sand, Beton & Nacht).
- **Waben-Munitions-HUD (`[IMPLEMENTED v1.9-ui]`, rechts unten):** 3er-Hex-Cluster (Haupt-Wabe = Magazin-Zahl + 6-Segment-Hex-Rand + umlaufender Reload-Sweep; obere Neben-Wabe = Gesamt-Reserve; seitliche/untere Neben-Wabe = aktive Waffe & Slots `1–3`).
- **Dickeres, `2.5–3×` größeres Bot-/Waffen-Fadenkreuz & Hitmarker (`[IMPLEMENTED v1.9-ui]`):** `36–44 px`, Balkenstärke `3px` + `2px` `#05080d` Außenkontur; 6 SVG-Presets (Sturm-Kreuz, Shotgun-Kreis, Sniper-Chevron, Mörser-Skala, Panzer-Doppelkreuz Amber `#FFB300` + Smaragd `#00E676`, Drohnen-Klammer); Farben: Neutral **Neongrün `#39FF14`** (opt. **Amber `#FFB300`**), Feind in Reichweite **Signal-Rot `#FF1744`**, Zerstörbares **Leucht-Orange `#FF6D00`**, außer Reichweite **Goldgelb `#FFD600`**; Hitmarker (`<=0.10s`, `3px` + Schwarzrand): **Goldgelb `#FFD600`** Normal/Rüstung, **Tief-Kobalt `#2979FF`** Schild, **Orange `#FF6D00`** Krit/Kopfschuss, **Karmesinrot `#FF1744` Doppel-X** Kill.
- **Waben-Formations-HUD (`[IMPLEMENTED v1.9-ui]`):** `#tw-formation-hud` als `64–72 px` Bienenwabe mit Spieler zentral + allen Bot-Markern ebenfalls in **Sechseck-/Wabenform** (keine runden Punkte).
- **Optionale 2D-Visier-Randtropfen / Frost (`[PLANNED v1.9-gfx1]`):** Abschaltbare dezente Tropfen/Eiskristalle am äußeren Visier-Rand bei Regen/Schnee (`0` Bot-Rüstungs-Last).
- **Statisches Ego-Tod-Visier (`#tw-death-visor`, `[PLANNED v1.9-feel2]`, `0` Extra-DC):** Glasriss + dezente dunkle Öl-/Rußspritzer am Rand + **CSS/SVG-Hex-Waben-Iris (`--hex-open: 1 -> 0`)** + zentraler roter `SIGNAL LOST`-Punkt (`03` §3, epilepsie-sicher ohne Stroboskop!).
- **Kontext-Radial-Menü (`src/ui/tacticalRadial.js`, `[PLANNED P5b]`):** Sci-Fi-Glass-Sechseck-Ring auf `MMB`/`Y` halten (`>0.25s`) im `v1.9-ui`-Design-System (`#05080d`-Kontrast, `#38bdf8`/`#FF9100`-Akzente).
- **Epilepsie-sicherer Ego-Defekt-Glitch (`[PLANNED P5c]`, `<25% HP`):** Alle `3–6s` kurzer (`<=0.08s`), ruhiger lokaler HUD-/Visier-Glitch (Scanline/Rand-Funke), **sofortiger Reset nach Heilung (`>=30% HP`)**.
- **Taktik-Kill-Feed (`#tw-kill-feed`, `[IMPLEMENTED v1.9-ui]`):** Oben rechts im Glass/Bezel-Design (`max 4 Zeilen`, `4.5s` Fade, `#05080d`-Grund, Team-/Event-Kontrastfarben).
- **Squad-Funk-Einzeiler (`[PLANNED P5b]`) & Comic-Treffer-Callouts (`[PLANNED P5c]`):** Kompakte `1.8s`-Funkzeile + `0.5s`-Comic-Badges (`HEADSHOT!`/`ARMOR!`/`SHIELD BREAK!`/`OVERKILL!`, dicke `#05080d`-Kontur, abschaltbar in Settings).
- **Wabenförmige Live-Arena-Anzeigetafel (`[PLANNED v1.9-gfx1b]`):** **Sechseck-/Waben-Rahmen (NICHT rechteckig!)** passend zur Hex-Arena und zum Waben-HUD, dunkler `#05080d`-Grund mit klaren `BLAU : ROT`-Zählern & kurzem Event-Flash (`HEADSHOT!` / `TANK DOWN!`). **`v1.9-plan6` (`GFX1-SCOREBOARD-TEST`):** MVP-Rufzeichen nach Welle, Multi-Kill-Text (`DOPPEL!`/`TRIPLE!`/`SCHROTTLAWINE!`), `LETZTER MANN STEHT`, Bot-Cam-Gag (winkender Bot unter `stadiumGagsEnabled`), Wellen-Countdown in Pause; **auch im Testmodus aktiv** (Detailstufe gemäß Preset, An/Aus via Gag-Settings, fest **`WELLE 1`**; **in wellenlosen Modi keine Wellenanzeige**, nur Score/Kills/Status).
- **Scope-Distanz, Bonus-MVP-Badges, KI-Steckbrief & Gag-Settings (`[IMPLEMENTED v1.9-ui]`, `v1.9-plan5`):** Digitale Entfernungsanzeige (`m`) im Sniper-Scope-HUD; `1–2` witzige Bonus-MVP-Badges im Glass/Bezel-Stil unter den 3 Haupt-MVP-Karten; KI-Steckbrief-Visitenkarte beim `.squad.json`/`.bot.json`-Import; Settings-Block mit `1` Hauptschalter (`gameplay.stadiumGagsEnabled`, Default `AN`, entkoppelt vom Grafik-Preset!) + `3` Einzel-Audio-Toggles (`audio.gagReverseBeep`, `audio.gagElevatorMusic`, `audio.gagHomeQuietZone`, Default `AN`).
- **Portal-Stil Stadion-Durchsagen-Ticker (`[PLANNED v1.9-audio]`, `v1.9-plan5`):** Kompakter Glass/Bezel-Einzeiler (`18–25 s` Cooldown, nur Highlights, `stadium_pa_chime`, abschaltbar über `gameplay.stadiumGagsEnabled`).
- **`[PLANNED v1.9-ui-hf]` HUD-Hotfix (`v1.9-plan6`):**
  - **Zielfernrohr-HUD:** **Munition (unten rechts) & Radar (oben) liegen über der Scope-Vignette** (`z-index > 22`) und sind voll lesbar.
  - **Wetter-Modifikator-Panel (`#tw-env-right`):** verschieben, keine Überlappung mit `.tw-hud-br` (Kollisionsprüfung der HUD-Ecken).
  - **Reine Wabenform (`.tw-hud-br`):** rechteckigen Rahmen (Border + `--chamfer-md`-Clip) entfernen → **nur noch Waben** (Rest aus `v1.9-ui`).
  - **`F2`-Beschriftung:** Spickzettel & Start-Footer (`ui.js:108,660`) → `DevMode` statt „Audio-Mixer“.
- **`[PLANNED v1.9-dbg]` `DEBUG-CAPTURE` HUD-Badge (`05B` §10):** `● DEBUG REC 00:42 · 7 Einheiten im Kreis · Marker 2` (rot pulsierend **`<= 1 Hz`**) + Detail-Limit-Anzeige (`40/63 detailliert`) + Kreis-HUD-Label (`Ø 60 m`) + `F9`-Einzeilen-Notizeingabe.
- **`[PLANNED v1.9-feel1]` 3D-Menü-Plate (nur CSS, Startmenü + alle Titel-Menüs, `v1.9-plan6`):**
  - mehrschichtiger Box-Shadow als Kante von **`4–6 px`**, Bevel-Highlight oben/links
  - Neigung **`2–3°`** + Maus-Parallax **`±3°`**
  - Button sinkt beim Drücken **`2 px`** ein
  - Untermenü-Platten stapeln sich (Hauptmenü tritt zurück und wird abgedunkelt)
  - nur **`transform`/`opacity`**, **kein `backdrop-filter`**; bei **`prefers-reduced-motion` keine Neigung**
- **`[PLANNED v1.9-feel1]` 3D-Waben-HUD (DOM/SVG, `0` DC, `v1.9-plan6`):**
  - Bevel-Gradient + Glow am Innenrand
  - Visier-Krümmung **`±4°`** zur Bildmitte
  - volle Zellen erhaben, leere eingesunken und matt; Zahlen schweben (Schatten-Offset)
  - Nachladen als Lichtbogen am Rand
  - Helm-Trägheit **`1–2 px`** (abschaltbar)
  - statisches Riss-Overlay bei wenig HP
