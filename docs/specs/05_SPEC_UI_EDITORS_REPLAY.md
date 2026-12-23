# 05_SPEC_UI_EDITORS_REPLAY.md — UI, EDITOREN, REPLAY, SETTINGS & HILFE (TACTICAL WARFARE v1.4-final)
# Status: AUTORITATIV | Colors/Keybinds -> 01_SPEC_BALANCE_DATA.md §11 | Branding -> 00_SPEC_CORE_ARCHITECTURE.md §1

## 1. DESIGN SYSTEM (`src/ui/theme.css`) & SVG-SPRITES
- **Farben**: Dunkles Schiefer-UI (`--bg: #0D1117`, `--panel: #161B22`, `--border: 1px solid #30363D`).
- **SVG-Sprite (`public/icons/chips-sprite.svg`)**: `fill="currentColor"`, automatisch eingefärbt nach Farbfamilie: `Sensor=#00D8FF` | `Aktion=#00E676` | `Bedingung=#FFC400` | `Funk=#D500F9` | `Fehler=#FF1744` | `Markiert=#FFD600` | `Neutral=#FF9100`.
- **Barrierefreiheit**: `COLORBLIND_PALETTES` (`01` §11.2) + Minimap-Formen (`Kreis`=Allianz, `Dreieck`=Gegner 1, `Raute`=Gegner 2) + `hudScale` (`85%–120%`) + FPS-Zähler (oben rechts, Default `AN`).

## 2. 3-EBENEN-NAVIGATION (`src/ui/ui.js`)
### Ebene 1 — Startbildschirm
- **Hintergrund**: Live-3D-Hangar mit eigenem Squad, Lackierungen, Veteranen-Sternen & 3D-`TROPHY_CABINET` (12 Hologramme).
- **Top-Statusleiste**: `callsign#friendTag` (klickbar -> Rufname editieren), Kommandanten-Rang-Badge, `SQUAD_EMBLEM`, `Scrap`, `Power-Score`, `Bracket`, `Arena-Rating`, Audio-Slider (`master`/`sfx`/`music`/`voiceSynth`, Mute).
- **Exakt `5` Haupt-Buttons**: `EINSATZ STARTEN` | `WERKSTATT & SQUAD` | `ARENA- & SEKTOR-EDITOR` | `LABOR & ANALYSE` | `IMPORT / EXPORT (JSON)`.
- **Onboarding**: Neues Profil zeigt `BOOTCAMP STARTEN (1/10)` + Sekundär-Button `Bootcamp überspringen`.
- **Werkzeug-Ecke (unten rechts)**: Zahnrad (`SETTINGS_MODAL`), **`[?]`** (`FIELD_MANUAL_CODEX`), `[KAMERA / SHOWCASE]` (`HANGAR_PHOTO_MODE`), `Reload sounds`.

### Ebene 2 — Kampf-Zentrale
- **Schritt A (Modus-Kacheln)**: `Solo-Run (Standard)` | `Solo-Run (Groß)` | `Squad vs Squad` | `MASSEN-WARFARE (50v50)` | `Einsatz-Missionen & Wellen (Solo / 2P-Koop)` | `Endlose Belagerung` | `Online-Lobby (Host / Beitreten)` | `Liga` | `Trainings-Generator` (Dropdown Fokus + Größe `40/60/80` + Seed + `Szenario generieren & starten`) | `Custom / Herausforderungen / Mini-Kampagnen`.
- **Schritt B (Pre-Battle-Prep, 3 Spalten)**:
  - *Links*: Arena-Wahl (Kuratiert/Generator/Custom/Wabe), Wetter-Vorschau-Ticker (`3 Min` Vorschau + Regen/Wind/Tageszeit/Jahreszeit/Events), Missions-Badges (`ammoMultiplier`, `startHpScale`, `unitRestrictions`), Gegner-Doktrin (`AI_DOCTRINES`), **`INTEL_BRIEFING`** (`15 Scrap`, `intel_decrypt_beep` -> enthüllt `2` taktische Hinweise über Gegner).
  - *Mitte*: Tiefe Aufstellungszone (`25–30%`, `WING_LEFT`/`WING_RIGHT` im Koop/PvP), Cluster-Platzierung, `clusterLinks`-Pfeile, `formationRotation` vs `initialHeading`, **`Pre-Battle Ghost-Path`** (`6.0s` Vorschau), `4` Schablonen.
  - *Rechts*: Squad-Liste, Power-Score & Bracket-Check, Repair-Bay, **`QUICK_DOCTRINE_LOADOUTS` (`3` Slots**: Tag / Nacht+Sturm / Anti-Panzer+Sabotage, ab Rang 6 `+1`), Lobby-Steuerung (`Lokal` | `Host -> 6-stelliger Raum-Code` | `Client -> Code`), Format (`1v1`|`2v1`|`2v2`|`2v2v2`), Slot-Füllung (`Client`/`KI-Doktrin`/`.squad.json` + **`2` Spectator-Slots**), Karten-Größe (`60`|`100`|`160/200`), `commsSettings`-Matrix.

### Ebene 3 — In-Game-HUD
- **Minimal-HUD (Ego)**: `5` Kernmetriken sofort (`Kills`, `Tode`, `Schaden`, `Trefferquote %`, `Überlebenszeit`), Munitions-/Nachschub-Balken, Possession-Uplink-Balken, Wind-Kompass-Pfeil, Match-Timer & Tageszeit-Uhr, `commandEnergy`, `SURVIVAL_GHOST_PACEMAKER` Pace-Balken, Killcam-Vektor / `TACTICAL_CEASEFIRE`-Banner / `[KI-UEBERNAHME // OFFLINE]`-Badges, Voice-Pack-Funkzeile, Bootcamp `1-Zeilen-Prompt`, Alarm-Sprung `[LEERTASTE]`.
- **`TAB`-Taktik-Visier**: Halbtransparentes Overlay, Maus entsperrt -> Minimap (`TACTICAL_SKETCH_PEN` RMB `6s`, max `20` Pkt, allianzisoliert), `Go-Codes`, Cluster-Stances, Wegpunkte, `Geister-Ping`, `Live-Chip-Override`, `CARGO_DRONE` (+ Wind-Drift-Pfeil & Tiefflug-Toggle), `RECON_SWEEP`-Linie, `[BERGEN / ABSCHLEPPEN]`, Teampartner-Mute, Ceasefire-Button.
- **Drohnen-Leitposten-HUD**: Frei/Follow/Orbit/Top-Down (unter Beachtung der Sensor-Sichtbarkeitsregel).
- **Overlays**: `V` = `QUICK_CHAT` (12 Nachrichten + Auto-Ping) | `F1` = Kontext-Live-Spickzettel (`EGO`/`DRONE`/`TAB_VISOR`/`SPECTATOR`) | `ESC` = Pause + `SETTINGS_MODAL`.

## 3. WERKSTATT & SQUAD UI
- **Roster (`max 25`)**: Versioniert (`v1.0`, `v1.1`, ... neueste oben + Dropdown), Klonen, Stats & Waffen-Upgrades an Version gebunden. `Repair-Bay` (Sofort via Scrap oder `1` Match Pause).
- **Horizontaler Scrap-Shop**: Tabs für Einheiten (`17`), Waffen-Upgrades (`Lv 1–5`), Gadgets (`DOME_SHIELD`, `SENSOR_PYLON`, `REPAIR_NANITES`, `UPLINK_BOOSTER`, `BOOBY_TRAP_WRECK`), Nacht- & Seismik-Ausrüstung (`FLARE_GRENADE`, `ILLUMINATION_MORTAR`, `NIGHT_OPTICS`, `SILENCER_MOD`, `DECOY_BEACON`, `SEISMIC_THUMPER`, `DEPTH_CHARGE_GRENADE`, `MAG_PULSE_SHIELD`), Luftpost-Pakete (`CARGO_DRONE_CATALOG`), Chassis-Spezialisierungen, Leitposten-Upgrades, Kosmetik & Tarn-Skins.
- **`BLACK_MARKET_MODS` (Schmuggel-Tab)**: Erscheint nach jedem Sieg / alle `5` Survival-Wellen (`black_market_deal`) mit `3` zufälligen Prototyp-Mods (max `1`/Bot).
- **`SQUAD_EMBLEM_BUILDER`**: `12` Schildformen x `8` Symbole + `2` Farben -> Live-Vorschau auf Panzer-Turm & Banner.
- **Cluster-Editor (`max 10` + Favoriten)**: Grid `4x4`–`12x12`, Presets (`Keil`, `Linie`, `Schildwall`, `Panzer-Eskorte`), gerichtete `clusterLinks` (`TETHER`/`TRIGGER`/`FALLBACK`, Zirkel-Blocker), `.cluster.json` / `.battleplan.json`.
- **Direktzugang**: Button **`[TESTEN AUF SCHIESSSTAND]`** lädt `30x30` `FIRING_RANGE` in `<0.5s`.

## 4. 3-SPALTEN-CHIP-EDITOR (`src/ui/chipEditor.js`)
- **Spalte 1 — Bibliothek**: Alle `62` Chips (nach Typ farbcodiert; 1 Icon + Farbe + Kurzname + Klartext-Zeile).
- **Spalte 2 — Stapel (`Prio 5 -> 1`)**: Drag&Drop + Pfeile; gelbe `C_*`-Tags hängen **unter** `A_*`/`F_*`-Karten; **`[ACE-RESERVE-SLOT]`**-Markierung für 3-Sterne-Bonus-Punkt; goldenes **Overclock-Zahnrad** bei aktiver Rollen-Synergie; oben rechts **`0-Punkte-Umwelt-Reflex`** (`AUTO_TACTICAL`|`AGGRESSIVE_LIGHTS`|`STEALTH_DARK`).
- **Spalte 3 — Detail-Panel (3 Erklärungs-Ebenen)**: Beschreibung, Parameter (nur **Inline-Stepper/Dropdown, KEIN Freitext**), Kosten, Prio, Fehlerfall (`!` gelb nie gefeuert, `!!` rot ständig, `?` grau Bedingung nie wahr, blauer Pfeil überschattet, rotes `X` unerreichbar), Konter, Synergie.
- **Grenzen**: Keine Variablen, keine Schleifen, keine Verschachtelung, keine Freitext-Eingabe, keine Echtzeit-Änderung im Kampf.

## 5. EDITOREN (`src/tools/editor.js` — HYBRID 2D-GRID + 3D-ORBIT + 3D-WALKTHROUGH)
### 5.1 Testarena-Editor (`.test.json`, `20x20`–`40x40`)
- Konsequenzfrei (Power-Score-Filter abschaltbar); Tile-/Gegner-/Bot-Palette + `.squad.json`-Import.
- **3 Modi**: `Trockenlauf` (Unit-Test ohne Gegner) | `Szenario` (Integrationstest) | `Live-Debug` (`0.25x/0.5x/1x` Zeitlupe, grüner Blitz am feuernden Chip-Slot, farbcodierte Log-Console). Ergebnis-Karte + Replay.

### 5.2 Sektor-Editor (`.sector.json`, Geteilte Arena-Hälfte)
- Identisches Match-Budget (`25` in `60x60`, `60` in `100x100`; max `40%` unsichtbare Fallen); `4`-stufiger Scrap-Tech-Tree (`01` §8); feste neutrale Mittelzone (`12–16m`, nicht bebaubar); `TILE.JAMMER` max `2`/Sektor.
- **Pflicht-Fairness-TÜV (`2D-BFS`)**: Blockiert Speichern/Laden ohne min. **`2` begehbare Pfade** (davon min. **`1` fahrzeugbreiter Pfad `>= 3m`**) vom Kommando-Relais zur Mittelzone.

### 5.3 Voll-Arena-Editor (`.arena.json`, `20x20`–`200x200`, Rechteck oder Bienenwabe)
- **Basis-Werkzeuge**: Basisfüllung (`FLOOR`/`BUSH`-Mix/`MUD`/`ICE`) | `4` Form-Pinsel (`1x1`-Stift, Box-Fill Rahmen/gefüllt, Kreis Radius `2–8m`, Wabe Hex-Stamp) | Symmetrie-Spiegelung (`Aus` | `Achsenspiegelung` | `Punktspiegelung` | `3-Weg-Wabe`).
- **5 XXL-Makro-Werkzeuge** (für `160x160`–`200x200`):
  1. `Line & Road Brush`: Gerade/diagonale Wände oder `4m`-Panzerkorridore (`FLOOR` + opt. `LOW_WALL`-Rand).
  2. `Flood-Fill` (`flood_fill_snap`): Füllt umschlossene Flächen per 1 Klick.
  3. `EDITOR_PREFABS_CATALOG` (drehbar via `R`): `BUNKER_BASTION (12x12)`, `RELAY_COMPLEX (16x16)`, `BRIDGEHEAD_CHOKE (14x10)`, `COVER_CLUSTER (8x8)`.
  4. `Lasso Copy/Paste/Rotate/Symmetry`: Markieren, `90°`-Rotation, `2-/3-Weg`-Symmetrie-Stempel.
  5. `Generate Base & Edit`: Seed-Basis-Generator (`Panzer-Ebene`, `Waben-Festung`, `Sumpf-Korridore`) inkl. `2D-BFS`-TÜV.
- **Editor-Tabs**:
  - *Umwelt & Wetter*: `timeOfDay` (`00:00–24:00`), `timeFlowPreset`, `season`, `weatherPreset` (`Klar`/`Wechselhaft`/`Sturmfront`/`Dauerregen`), `DENSE_FOG`/`SANDSTORM`/`BLIZZARD`/`ION_STORM`, Regen-Timer/-Chance, `windVec` (Richtung/Stärke `0..2`/drehend).
  - *Match-Regeln & Modifikatoren*: `ammoMultiplier` (`0.5x|1x|3x|Infinity`, global oder pro Klasse), `startHpScale` (`50–200%`), `startAmmoFraction` (`0–100%`), `unitRestrictions` (`noVehicles`, `dronesAndSnipersOnly`, `juggernautBrawl`).
  - *Luft- & Feld-Ereignisse*: `SUPPLY_DROP`, `AIRSTRIKE_RUN`, `EMP_BOMBING`, `FLARE_DROP`, `ROGUE_REINFORCEMENT` + `4` Boden-Ereignisse (`EARTHQUAKE`, `THERMAL_VENT`, `GROUND_SURGE`, `SINKHOLE_MUD`) mit Intervall/Timer/Zufall/Zone.
  - *Neutrale Objekte & Spawns*: `AUTO_TURRET`, `ROGUE_TANK`, `EMP_PYLON`, `FORWARD_RELAY`, `NEUTRAL_HARDPOINTS`, `NEUTRAL_SPAWN` (Power-Budget, Trigger, Archetyp-Filter).
- **Map-TÜV**: Automatische `2D-BFS`-Prüfung aller Aufstellungszonen + min. `1` fahrzeugbreiter Pfad (`>=3m`) vor dem Speichern.

### 5.4 Campaign-Pack-Builder (`.campaign.json`)
- Verknüpft **`3–5` eigene/bestehende `.arena.json`-Szenarien** zu einer Mini-Kampagne mit Wetter-/Tageszeit-Skript, `INTEL_BRIEFING`-Text, Gegner-Doktrin, opt. Scrap-Transfer und Abschluss-Belohnung (`+150..400 Scrap` + Medaille). Export als `.campaign.json` oder komprimierter Code.

## 6. FILM-REPLAY-PLAYER & `COOP_REPLAY_REVIEW` (`replayRecorder.js`)
- **Aufzeichnung**: Kompakter `0.25s`-Keyframe + Delta-Ringpuffer (letzte `10` Gefechte): Weltzustand, Einheiten, Projektile, Rauch, Luft-Überflüge, Brandkrater, `LOW_WALL`/`BREACH_WALL`/`GATE`, aktive Chips. Export `TW_REPLAY_<YYYYMMDD_HHMM>.replay.json`.
- **Steuerung**: Scrubbing-Zeitleiste, `Play/Pause`, `0.25x / 0.5x / 1x / 2x / 4x`.
- **Klickbare Highlight-Pins**: `Rot` (Erstkontakt/Verlust) | `Gelb` (Go-Code/Alarm-Sprung) | `Orange` (Bresche/Overload/Luftschlag/Tank-Kill) | `Blau` (Wetterwechsel/`FORWARD_RELAY`/`SUPPLY_DROP`).
- **Röntgen-Inspektor (Pause-Modus)**: Klick auf Einheit zeigt live HP, Munition, Ziel, Stance & exakt gefeuerten Chip.
- **Synchronisiertes Team-Replay-Kino (`COOP_REPLAY_REVIEW`)**: Host klickt `[TEAM-NACHBESPRECHUNG STARTEN]` -> Allianz lädt identische `.replay.json` -> Live-Sync (`<50 Bytes` WebRTC DataChannel) für Scrub/Pause/Speed/Röntgen-Inspektor. Optional `[ALLE SPIELER EINLADEN]` für All-Hands-Debriefing. Jeder Teilnehmer projiziert im Pause-Modus per Klick farbigen **3D-Laserpointer (`REPLAY_LASER_PING`)**.

## 7. 5-TAB-EINSTELLUNGSMENUE (`src/ui/settingsModal.js`)
Erreichbar via Zahnrad (Ebene 1) & `ESC`-Pause; Änderungen triggern `ui_setting_tick`.
1. **Tab 1 — `GRAFIK & ANZEIGE`**: Preset (`Performance` | **`Standard` [iGPU 60 FPS]** | `High` | `Ultra`); Partikel-Dichte (`50%|100%`), Schatten (`Aus|Weich`), Bloom (`An|Aus`), Sichtweite (`60–95m`), FPS-Zähler (`An`); Farbenblind-Profil (`4`), HUD-Skalierung (`85–120%`), ScreenShake (`0–100%`).
2. **Tab 2 — `AUDIO & FUNK`**: `4` Regler (`Master`, `SFX`, `Music` [inkl. `ADAPTIVE_SYNTH_SCORE`], `Voice-Synth`); WebRTC-Voice (`Text-Schnellfunk` | `Push-to-Talk [C]` | `Daueraktiv` | `Stumm`), Mikrofon-Wahl, Eingangs-Lautstärke, Rauschunterdrückung.
3. **Tab 3 — `STEUERUNG & TASTEN`**: Maus-Sensitivität, Y-Achse invertieren, Drohnen-Scroll-Speed, **Notebook-Touchpad-Modus** (`SMART_PING` primär auf `Y`); **`KEYBIND_REMAPPER`** (alle Aktionen + Preset `DEFAULT`/`LEGACY_CMD` + `[AUF STANDARD ZURUECKSETZEN]`).
4. **Tab 4 — `SPIEL & KOMFORT`**: Standard-`Umwelt-Reflex` (`AUTO_TACTICAL`), `Schleudersitz-Uplink` (`An|Aus`), `Killcam-Todesvektor` (`An|Aus`), Standard-Funk-Persönlichkeit (`3`), **`Tooltip-Verzögerung`** (`0ms | 300ms | 700ms | Aus`), **`Profi-Tipps anzeigen`** (`An|Aus`), Toggle **`[TESTER-MODUS: ALLE 17 EINHEITEN & 57+ CHIPS SOFORT FREISCHALTEN]`** *(schaltet alle 17 Einheiten & alle 62 Chips frei, überspringt 10 Bootcamp-Stufen)*.
5. **Tab 5 — `PROFIL, CLOUD & BACKUP`**: `callsign` editieren, `#friendTag` kopieren, `SQUAD_EMBLEM_BUILDER` öffnen; Cloud-Rangliste (`Aus` Default) + Endpoint-URL; **`[KOMPLETT-PROFIL SICHERN (.twarfare.bak)]`**, **`[BACKUP WIEDERHERSTELLEN]`**, **`[SPIELSTAND ZURUECKSETZEN]`** (doppelte Sicherheitsabfrage).

## 8. IN-GAME-HILFESYSTEM (ADD-ON 17) & DEVMODE (`F2`)
- **Smart Hover-Tooltips (`src/ui/tooltipManager.js`)**:
  - Aktiv in Werkstatt, Chip-Editor (`62` Chips + Overclock), Editoren, Online-Lobby, `TAB`-Visier & Einstellungen.
  - Aufbau (`max-width: 280px`, dunkles Schiefer-UI, `1px` Akzentrand): (1) Titel & Kategorie-Badge; (2) `shortDesc` (1 Satz); (3) Kompakt-Werte (`CD`, Range, DMG, Funk); (4) `proTip` (farbig abgesetzt).
  - Perf/Viewport: **`1` wiederverwendetes DOM-Element** (`position: fixed`), automatische Rand-Ausrichtung, pausiert unter `PointerLock`.
- **In-Game-Feldhandbuch / Codex (`src/ui/fieldManualModal.js`)**:
  - Aufruf via `[?]`-Button (Ebene 1), Pause-Menü oder **`Shift + F1`** (pausiert Solo automatisch; Sound: `codex_page_flip`).
  - Live-Suchleiste (filtert z.B. *"Tunnel"*, *"Nacht"*, *"Scrap"*, *"Abschleppseil"*).
  - **6 Register-Tabs**: `1) SCHNELLSTART & STEUERUNG` | `2) EINHEITEN & KONTER (17)` | `3) CHIPS & OVERCLOCK (62)` | `4) WETTER, NACHT & EVENTS` | `5) MODI, RÄNGE & WERKSTATT` | `6) MULTIPLAYER & REPLAY-KINO`.
- **DevMode (`src/tools/devMode.js`, `F2`)**: Einklappbare linke Sidebar-Accordion (`tw_v1_devmode` localStorage), Suche, Live-Bot-Monitor, FPS-/Raycast-Zähler, Cheats (`Ctrl+Alt+C` god/infAmmo, `Ctrl+Alt+X` instant exit, `noclip`, `T` top-down), Arena-Modus-Schalter, JSON-Export, `Reload sounds`.
