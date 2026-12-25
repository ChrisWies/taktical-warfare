# 08_SPEC_UI_THEME_AND_ICONS.md — TAKTIK-UI-DESIGN, 62 CHIP-ICONS, GALERIE, SCOPE & OVERLAYS (TACTICAL WARFARE v1.6 IST / v1.7 PLAN)
# Status: AUTORITATIV (Konsolidiert aus 08 v1.5 Upload + v1.6 UI-Features) | Tags: [IMPLEMENTED v1.6] · [PLANNED P2/P4/P5/P7]
# OWNS_FILES: src/ui/theme.css, public/icons/chips-sprite.svg, src/ui/chipEditor.js, src/ui/combatHud.js, src/ui/minimap.js, src/ui/unitGalleryModal.js, src/ui/workshopView.js, src/ui/settingsModal.js, src/ui/fieldManualModal.js, src/ui/tooltipManager.js, src/ui/mvpPodium.js, src/ui/dispatchCard.js, index.html
# EXPORTS_SOT: COLORBLIND_CSS_OVERRIDES, CHIP_ICON_PATHS, getChipIconSvg, computeRadarHeadingAngle
# INVARIANTS: 62 eindeutige SVG-Chip-Icons | font-weight:600 für HUD/TAB-Lesbarkeit | Epilepsy <=0.10s / <=1Hz | Einheitliche Escape-Kette
# TESTS: tests/uiEditors.test.js, tests/chipEditorBattleplan.test.js, tests/visualRadarAudioFixes.test.js, tests/tacticalBatchFixes.test.js

## 1. DESIGN SYSTEM (`src/ui/theme.css`) & TEAM-FARBEN (`[IMPLEMENTED v1.6]`)
- `CORE_TOKENS`: `--bg=#0d1117`; `--bg-overlay=rgba(13,17,23,0.88)`; `--bg-deep=#090c10`; `--panel=#161b22`; `--panel-alpha=rgba(22,27,34,0.92)`; `--panel-elevated=#1c222b`; `--border=#30363d`; `--border-bright=#484f58`; `--text=#e6edf3`; `--text-strong=#f0f6fc`; `--muted=#8b949e`.
- `ACCENT_TOKENS`: `--cyan=#00d8ff`; `--cyan-soft=rgba(0,216,255,0.14)`; `--cyan-glow=rgba(0,216,255,0.32)`; `--blue-tech=#2979ff`; `--mark=#ffd600`; `--mark-soft=rgba(255,214,0,0.14)`; `--neutral=#ff9100`.
- `CHIP_FAMILY_TOKENS`: `--chip-sensor=#00d8ff` | `--chip-aktion=#00e676` | `--chip-bedingung=#ffc400` | `--chip-funk=#d500f9` | `--chip-fehler=#ff1744`.
- `TEAM_UI_&_3D_SYNC`: `TEAM_BLUE` (`#2979FF`/`#00E5FF` <-> Armee-Dunkelblau) | `TEAM_RED` (`#FF3D00` <-> Karmesinrot `#C9242B`) | `TEAM_GOLD` (`#FFD600` <-> Amber `#B45309`) | `NEUTRAL_HOSTILE` (`#FF9100` <-> Rost `#C2410C`).
- `COLORBLIND_CSS_OVERRIDES`: `STANDARD` | `DEUTERANOPIA` | `PROTANOPIA` | `TRITANOPIA` (`01C` §4.2).
- `TYPOGRAPHY_&_CONTRAST`: `--hud-scale=0.85..1.20`; **`font-weight: 600`** auf HUD-Status, Telemetrie & `TAB`-Visor-Buttons gegen helle Arenen.
- `PRIMITIVES`: `.tw-panel`, `.tw-btn-primary`, `.tw-stat-bar`, `.tw-badge`, `.tw-tab-bar`, `.tw-overclock-banner`, `.tw-ace-reserve-box`, Custom Scrollbar (`6px`).

## 2. SVG-ICON-SYSTEM (`public/icons/chips-sprite.svg` + `src/ui/chipEditor.js`, `[IMPLEMENTED v1.6]`)
- `CHIP_ICON_PATHS` & `getChipIconSvg(chipId, {size=18, className='tw-icon'})` direkt in `chipEditor.js`; Drop-In Override via `public/icons/<id>.svg`.
- `CATEGORY_&_UTILITY_SYMBOLS` (`7`): `sensor`, `aktion`, `bedingung`, `funk`, `fehler`, `overclock`, `ace`.
- `SQUAD_EMBLEM_SYMBOLS` (`8`): `blitz`, `totenkopf`, `zahnrad`, `schild`, `maulwurf`, `adler`, `stern`, `fadenkreuz`.
- `62` Chip-Symbole (`viewBox="0 0 24 24"`, `stroke-width="1.8"`): `15 SENSOR` (`#00D8FF`) | `26 AKTION` (`#00E676`) | `15 BEDINGUNG` (`#FFC400`) | `6 FUNK` (`#D500F9`) — vollständige ID-Liste in `01B` §1.

## 3. HAUPTMENÜ-3-ZONEN-LAYOUT & 3D-LIVE-GALERIE (`[IMPLEMENTED v1.6]`)
- Hangar-Exklusivität (`dispose()` bei Gefechts-Exit).
- Ebene 1 (`.tw-start-hero` `max-height: calc(100vh - 116px)`): Links (`5` Haupt-Buttons + `ARENA-DUELL / TEAM-SKIRMISH [VORSCHAU]` + `[SPIEL BEENDEN]`), Unten mittig (Testmodus-Rahmen + `startAsSpectator` + **`[LIVE-GALERIE]`**), Rechts (scrollbarer `TACTICAL_CONTRACTS`-Rahmen).
- `unitGalleryModal.js`: `18` echt gerenderte 3D-Vorschaukacheln oben, beleuchtetes Podest (Orbit/Zoom/Team-Umschalter/`[FEUERN / AKTION TESTEN]`) + `dispose()`.

## 4. 3-SPALTEN-CHIP-EDITOR & BATTLEPLAN CHOREOGRAPHER (`chipEditor.js`, `[IMPLEMENTED v1.6]`)
- Bot-Auswahl-Dropdown oben; `PRIO_5 -> PRIO_1` (`MAX_CHIPS_PER_ROW=6`) + **`[?]`-Info-Button** pro Zeile (Chip-Erklärung + regelbasierte Gesamtbeschreibung rechts daneben); `[ACE-RESERVE-SLOT]`; `0-Pkt-Umwelt-Reflex`; **klickbare Validation-Errors** (`!`, `!!`, `?`, `↓`, `X`); `#tw-chip-hologram-canvas` (`260x145`); Battleplan (`A1–H8`, `TETHER`/`TRIGGER`/`FALLBACK`, `4` Schablonen, `Ghost-Path`).

## 5. IN-GAME-HUD, SCOPE, RADAR & TEST-REGLER (`combatHud.js`, `minimap.js`, `index.html`)
- **`[IMPLEMENTED v1.6]`**:
  - Munitions-Box linksbündig + roter Balken (`#FF3D00`) + **Cooldown-Balken** (`#tw-cooldown-bar`).
  - Kontext-Hinweis `E = Pedestal` (`< 2.5m`).
  - Waffen-Auswahl-Rad (`B` / Mittelklick, initial `display:none`; HUD-Button im Testmodus).
  - **Sniper-Scope-Overlay** (`#tw-sniper-scope` bei `RMB` mit `SNIPER_RIFLE`, versteckt Standard-Crosshair).
  - **Gepinnter `Abbrechen`-Button** in der Toolbar.
  - **Drohnen-Pause-Inspection-Card** (`inspectedBot` bei `Space`-Freeze).
  - Duale Testmodus-Umwelt-Regler (links Zeit/Jahreszeit, rechts Wetter/Wind/Events; `F4` Env-Edit-Modus).
  - Scrollbare Stats-Konsole & `F2` DevMode.
  - Radar-Winkel-Fix: `atan2(-Math.cos(rawYaw), -Math.sin(rawYaw))` + Drohnen-Symbol & Kegel.
- **`[PLANNED P2]` #2 Hex-Radar & Zentrierung**: Bei Hex-Arenen sechseckige Radar-Maske + Rahmen statt rund; Spieler/Drohne immer mittig (scrollender Viewport mit sichtbaren Arenagrenzen).
- **`[IMPLEMENTED P4]` #16 Live-Ziel-Fadenkreuz & `B1–B5` Tokens**:
  - Crosshair-Klassen: `.is-target-in-range` (rot, Puls `<=1 Hz`), `.is-target-out-of-range` (gelb/orange `#FFC400` + `#tw-crosshair-range` Meter-Anzeige).
  - Hit-Marker (`Rot=Hit`, `Gelb=>maxRange`, `Blau=Schild`, `Gold=Krit`, `Weiß=Miss`), Schaden-Vignette (`<=0.10s`!), Richtungs-Indikator (`#tw-damage-dir`), Low-HP-Rand (`#tw-low-hp-border`, `<30%`), Low-Ammo-Hinweis (`.is-low-ammo`, `<25%`).
- **`[PLANNED P5]` Kontext-Radial-/Ping-Wheel** (Kritik #11).
- **`[PLANNED P7]` Bot-Upgrade-UI (`J6`)**: Werkstatt-/Editor-Panel mit Attribut-Stufen `Lv 1–5`, Live-Vorschau, Cap-Anzeige & Respec-Button.

## 6. MODALS, POINTERLOCK & `Escape`-KETTE (`[IMPLEMENTED v1.6]`)
- Editoren (`editor.js`), Replay X-Ray (`replayRecorder.js`), Werkstatt (`workshopView.js` 9 Tabs), `POST_MATCH_MVP`, `VICTORY_DISPATCH_CARD` (`1200x675px`), `FIELD_MANUAL_CODEX` (`6` Tabs), `SETTINGS_MODAL` (`5` Tabs inkl. `Arena-Farbtheme`), `SMART_TOOLTIPS` (`1` DOM-Node).
- **`Escape`-Priorität**: Post-Match -> Codex -> Settings -> Test-Panel -> Live-Galerie -> TAB-Visier -> QuickChat -> Stats-Console -> Ebene 2 -> Startscreen -> Ebene 3 Pause (`releasePointerLockProgrammatically()` verhindert falschen Pause-Trigger).
