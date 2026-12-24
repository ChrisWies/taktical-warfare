# 08_SPEC_UI_THEME_AND_ICONS.md — TAKTIK-UI-DESIGN, 62 CHIP-ICONS & OVERLAYS (TACTICAL WARFARE v1.4-final)
# Status: AUTORITATIV | Source: src/ui/theme.css; public/icons/chips-sprite.svg; src/ui/chipEditor.js; src/ui/combatHud.js; src/ui/workshopView.js; src/ui/mvpPodium.js; src/ui/dispatchCard.js; src/ui/fieldManualModal.js; src/ui/settingsModal.js; src/ui/tooltipManager.js; src/ui/ui.js; src/tools/editor.js; src/gameplay/replayRecorder.js; index.html
# Style: Compact KEY=VALUE | ; lists | | tables | -> transitions | Zero prose filler

## 1. DESIGN SYSTEM (`src/ui/theme.css`)
- `CORE_TOKENS`: `--bg=#0d1117`; `--bg-overlay=rgba(13,17,23,0.88)`; `--bg-deep=#090c10`; `--panel=#161b22`; `--panel-alpha=rgba(22,27,34,0.90)`; `--panel-elevated=#1c222b`; `--border=#30363d`; `--border-bright=#484f58`; `--text=#e6edf3`; `--text-strong=#f0f6fc`; `--muted=#8b949e`
- `ACCENT_TOKENS`: `--cyan=#00d8ff`; `--cyan-soft=rgba(0,216,255,0.14)`; `--cyan-glow=rgba(0,216,255,0.32)`; `--blue-tech=#2979ff`; `--mark=#ffd600`; `--mark-soft=rgba(255,214,0,0.14)`; `--neutral=#ff9100`
- `CHIP_FAMILY_TOKENS`: `--chip-sensor=#00d8ff` | `--chip-aktion=#00e676` | `--chip-bedingung=#ffc400` | `--chip-funk=#d500f9` | `--chip-fehler=#ff1744`
- `COLORBLIND_CSS_OVERRIDES` (`html[data-colorblind=...]`):
  - `STANDARD`: `--cb-blue=#2979ff; --cb-red=#ff3d00; --cb-gold=#ffd600; --cb-green=#00e676; --cb-neutral=#ff9100`
  - `DEUTERANOPIA`: `--cb-blue=#0072b2; --cb-red=#e69f00; --cb-gold=#cc79a7; --cb-green=#33bbee; --cb-neutral=#ccbb44`
  - `PROTANOPIA`: `--cb-blue=#0072b2; --cb-red=#f0e442; --cb-gold=#56b4e9; --cb-green=#009e73; --cb-neutral=#e69f00`
  - `TRITANOPIA`: `--cb-blue=#009e73; --cb-red=#d55e00; --cb-gold=#cc79a7; --cb-green=#56b4e9; --cb-neutral=#ff3d00`
- `TYPOGRAPHY_&_SCALE`: `--hud-scale=1` (bereich `0.85..1.20` via `settingsModal`); `--font-mono=ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace`; `--font-sans=system-ui,-apple-system,'Segoe UI',Roboto,sans-serif`
- `PRIMITIVES`: `.tw-panel` (`::before`/`::after` Corner-Brackets in Cyan/Blue-Tech); `.tw-btn-primary`; `.tw-stat-bar` (`> i` segmentierte Balken); `.tw-badge` (`.is-info`, `.is-ok`, `.is-warn`, `.is-danger`, `.is-radio`, `.is-mark`); `.tw-tab-bar`; `.tw-overclock-banner` (`.is-active`); `.tw-ace-reserve-box`; Custom Scrollbar (`6px`, hover `--cyan`)

## 2. SVG-ICON-SYSTEM (`public/icons/chips-sprite.svg` + `src/ui/chipEditor.js`)
- `IMPLEMENTATION_NOTE`: Kein separates `chipIcons.js`-Modul; `CHIP_ICON_PATHS` & `getChipIconSvg(chipId,{size=18,className='tw-icon'})` liegen direkt in `src/ui/chipEditor.js` (synchronisiert mit `public/icons/chips-sprite.svg`)
- `DROP_IN_OVERRIDE`: Optionales `public/icons/<id>.svg` via `assetLoader.js`
- `CATEGORY_&_UTILITY_SYMBOLS` (`7`, `fill="currentColor"`, `24x24`): `sensor` | `aktion` | `bedingung` | `funk` | `fehler` | `overclock` | `ace`
- `SQUAD_EMBLEM_SYMBOLS` (`8`, `fill="currentColor"`, `24x24`): `blitz` | `totenkopf` | `zahnrad` | `schild` | `maulwurf` | `adler` | `stern` | `fadenkreuz`
- `CHIP_ICON_SPEC`: `62` eindeutige Symbole (`viewBox="0 0 24 24"`, `fill="none"`, `stroke="currentColor"`, `stroke-width="1.8"`, `round` caps/joins)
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

## 3. 3-SPALTEN-CHIP-EDITOR (`src/ui/chipEditor.js`)
- `LAYOUT`: 3 Spalten (`Bibliothek | Prioritäten-Stapel | 3D-Inspector & Parameter`) + `.tw-overclock-banner` (`.is-active` bei aktiver `OVERCLOCK_SYNERGIES`)
- `PRIORITY_ROWS` (`MAX_CHIPS_PER_ROW=6`, `PRIO_5 -> PRIO_1`):
  - `PRIO_5`: `Überleben / Notfall`
  - `PRIO_4`: `Akute Bedrohung / Kampf`
  - `PRIO_3`: `Mission / Ziel / Schott`
  - `PRIO_2`: `Support / Nachschub / Bergung`
  - `PRIO_1`: `Erkundung / Standard`
  - Aktionen pro Zeile: `+` hinzufügen, `↑`/`↓` Prio tauschen, `Leeren` (`data-clear-row`)
- `SONDER_SLOTS`: `0-Pkt-Umwelt-Reflex` (`ENV_REFLEX_MODES` Dropdown `#tw-chip-env-reflex`); `[ACE-RESERVE-SLOT]` (`targetKey='ACE'`, aktiv ab `veteranStars>=3`); gelbe `IF`-Badges für angehängte Bedingungen
- `PARAM_SCHEMAS` (`CHIP_PARAM_SCHEMAS`): ausschließlich `stepper` & `select` (0 Freitext-Inputs, z.B. `S_RADAR`: `rangeM 10..30m step 10`, `filter=['Feind','Freund','Ziel','Gefahr']`)
- `CHIP_ERROR_BADGES` (`analyzeChipStack()`):
| Key | Symbol | CSS-Klasse | Label | Trigger |
|---|---|---|---|---|
| `NEVER_FIRED` | `!` | `tw-err-never` | `Nie gefeuert` | `fires==0 && ticks>20` |
| `ALWAYS_FIRED` | `!!` | `tw-err-always` | `Feuert ständig` | `fires>0 && fires==ticks` |
| `COND_NEVER_TRUE` | `?` | `tw-err-cond` | `Bedingung nie wahr` | Widerspruch (`C_NO_LOS`+`C_HAS_LOS`, `HP_BELOW<=HP_ABOVE`, etc.) |
| `SHADOWED` | `↓` | `tw-err-shadow` | `Von höherer Prio überschattet` | Unbedingte `AKTION`/`FUNK` darüber |
| `UNREACHABLE` | `X` | `tw-err-unreach` | `Unerreichbar` | Ungültiger Chip oder `ACE` ohne 3 Sterne |
- `3D_INSPECTOR`: `#tw-chip-hologram-canvas` (`260x145`, live `buildUnitModel()` + `disposeUnitGroup()`, 2D-Fallback headless)

## 4. SQUAD BATTLEPLAN CHOREOGRAPHER (`src/ui/chipEditor.js`)
- `IMPLEMENTATION_NOTE`: Kein separates `battleplanEditor.js`; `createBattleplanChoreographer()`, `battleplanChoreographer`, `BATTLEPLAN_TEMPLATES`, `hasClusterCycle()`, `computeGhostPath6s()`, `TRAP_RADII` werden aus `src/ui/chipEditor.js` exportiert und in `workshopView.js` eingebettet
- `GRID`: `A1–H8` (`GRID_SIZE=8`), `TETHER`/`TRIGGER`/`FALLBACK`-Linkpfeile + Zyklenschutz (`hasClusterCycle() -> reason:'CYCLE'`)
- `TRAP_RADII`: `MINE_PROX=1.0m` | `MINE_GLUE=1.35m` | `SEISMIC_THUMPER=1.85m`
- `BATTLEPLAN_TEMPLATES`:
| Template | `formationRotation` | `initialHeading` | `roe` | `role` | `pendulumMode` |
|---|---|---|---|---|---|
| `Speerspitze` | `0°` | `0°` | `FEUER_FREI` | `Lead` | `false` |
| `Geist-Flanke` | `90°` | `45°` | `FEUER_ERWIDERN` | `Flanking` | `false` |
| `Feuerschutz` | `0°` | `0°` | `SPERRFEUER` | `Support` | `false` |
| `Pendel-Logistik` | `180°` | `0°` | `FEUER_ERWIDERN` | `Support` | `true` |
- `GHOST_PATH_&_TIMELINE`: `computeGhostPath6s()` (2D-BFS `findPath2DBFS` gegen `DEFAULT_COVER_TILES`) + `0..10s` Timeline; Export-Schema `tactical_warfare.battleplan.v1.4` (`*.battleplan.json`)

## 5. EDITOREN, REPLAY X-RAY & IN-GAME-HUD
- `EDITOREN` (`src/tools/editor.js`):
  - `4 MODI`: `test` (`5.1 Testarena .test.json`) | `sector` (`5.2 Sektor .sector.json`, Budget `25/60`, max `40%` Fallen, max `2 JAMMER`) | `arena` (`5.3 Voll-Arena .arena.json`, `20x20–200x200`) | `campaign` (`5.4 Campaign-Pack .campaign.json`)
  - `2D-BFS MAP-TÜV`: `hasVehicleWidePath (>=3m)` + `countIndependentWalkablePaths` + `validateSectorFairness` + `validateArenaMap`; Badge `#tw-ed-tuv-badge` (`2D-BFS MAP-TÜV: OK|FEHLER`)
  - `XXL-MAKROS`: `applyFloodFill`; `applyLineRoadBrush` (`roadWidth=4`, optional `borderLowWall`); `rotateGrid90`; `stampPrefab`
- `REPLAY_&_X_RAY` (`src/gameplay/replayRecorder.js` + `src/ui/ui.js`):
  - `KEYFRAMES`: `0.25s` Ringbuffer (max `10` Replays, `.replay.json`); Speeds `REPLAY_SPEEDS=[0.25, 0.5, 1, 2, 4]`; Frame-Step `-1f/+1f`
  - `HIGHLIGHT_PINS`: `RED=#ff5252` (`Erster Kontakt / Verlust`) | `YELLOW=#ffd600` (`Go-Code Zündung`) | `ORANGE=#ff9100` (`Breach / Tank-Kill`) | `BLUE=#00d8ff` (`Supply Drop`)
  - `X-RAY`: `#tw-xray-card` (`.is-xray` Wireframe-Overlay: HP, Panzerung, Munition, Stance, Ziel, gefeuerter Chip); `COOP_REPLAY_REVIEW` (`<50B` Sync + `REPLAY_LASER_PING`)
- `IN_GAME_HUD` (`src/ui/combatHud.js`, `src/ui/minimap.js`, `index.html`):
  - `UPDATE_RATE`: `~8 Hz` gedrosselt (0 DOM-Thrashing im `rAF`), Crosshair, `0.52s` Hit-Flash, Squad-Strip (`◈` Scout / `⌖` Hunter / `⛨` Aegis / `☍` Mule / `▣` Sonst.), segmentierte ASCII-Balken (`total=12`), Stats-Konsole (`F3`/Backquote)
  - `TAB_VISIER_&_DROHNE`: Tactical Command-Overlay (`TAB`) & Commander-Drohne (`[C]`)
  - `RE_BOOT`: `#tw-reboot-overlay` (`index.html`, `1.0s` Sperre / Banner bei Ausfall)

## 6. SPEZIAL-MODALS & POST-MATCH
- `WORKSHOP_SHOP` (`src/ui/workshopView.js`, `9 SHOP_TABS`): `units` (`Einheiten (17)`) | `weapons` (`Waffen-Upgrades (Lv 1–5)`) | `gadgets` (`Gadgets`) | `night` (`Nacht & Seismik`) | `cargo` (`Luftpost-Pakete`) | `specs` (`Spezialisierungen`) | `command` (`Leitposten`) | `camo` (`Kosmetik & Tarn`) | `blackmarket` (`SCHWARZMARKT`)
- `SQUAD_EMBLEM_BUILDER` (`workshopView.js`): `12` Schildformen x `8` Symbole (`chips-sprite.svg`) x `2` Farben -> Live-SVG-Vorschau
- `POST_MATCH_MVP` (`src/ui/mvpPodium.js`): `MVP_TITLES`: `KRIEGSHELD` (`#ffd600`) | `RETTER DES TAGES` (`#00e676`) | `EISERNER KERN` (`#00d8ff`); Veteranen-Sterne `1..3` + Scars; `2` datengetriebene `POST_MATCH_COACH_TIP`-Karten (`generateCoachTips`); 3D-Podium + 2D-Fallback
- `VICTORY_DISPATCH_CARD` (`src/ui/dispatchCard.js`): `1200x675px` Offscreen-Canvas2D PNG (`TW_DISPATCH_<YYYYMMDD_HHMM>.png`); Header `TACTICAL WARFARE // EINSATZ-BERICHT`, `Callsign#Tag`, Rang-Badge, `SQUAD_EMBLEM`, MVP, Top-3-Stats
- `FIELD_MANUAL_CODEX` (`src/ui/fieldManualModal.js`, `Shift+F1` / `[?]`, `6 CODEX_TABS`): `quickstart` | `units` (`17`) | `chips` (`62`) | `weather` | `modes` | `multiplayer`; durchsuchbar, pausiert Solo automatisch
- `SETTINGS_MODAL` (`src/ui/settingsModal.js`, `5 TABS`): `graphics` (Preset, Colorblind, Partikel, Schatten, HUD-Scale, FPS) | `audio` (WebRTC-Modus) | `controls` (`KEYBIND_REMAPPER`, Touchpad) | `gameplay` (Env-Reflex, Voice-Pack, Tester-Modus) | `profile` (`.twarfare.bak` Export/Import, Reset mit Doppelbestätigung, `SQUAD_EMBLEM_BUILDER`-Button)
- `SMART_TOOLTIPS` (`src/ui/tooltipManager.js`): `1` wiederverwendetes DOM-Element `#tw-smart-tooltip` (`max-width:280px`), Viewport-Randausrichtung, pausiert bei PointerLock, Delay `0|300|700|-1(aus)ms`
