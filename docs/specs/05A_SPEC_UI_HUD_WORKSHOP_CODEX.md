# 05A_SPEC_UI_HUD_WORKSHOP_CODEX.md — NAVIGATION, GALERIE, HUD, RADAR, WERKSTATT, CHIP-EDITOR, SETTINGS & HILFE
# TACTICAL WARFARE v1.7-phase4 (b4391ac) IST / v1.8 Zero-Loss Spec
# Status: AUTORITATIV (Teil A des verlustfreien Splits von 05_SPEC_UI_EDITORS_REPLAY.md; Teil B -> 05B)
# Tags: [IMPLEMENTED v1.6/v1.7-P1..P4] · [PLANNED P5/P7] · [DEFERRED P8]
# OWNS_FILES: src/ui/ui.js, src/ui/combatHud.js, src/ui/hudVisuals.js, src/ui/aiProfileCard.js, src/ui/minimap.js, src/ui/chipEditor.js, src/ui/workshopView.js, src/ui/unitGalleryModal.js, src/ui/settingsModal.js, src/ui/fieldManualModal.js, src/ui/tooltipManager.js, src/ui/mvpPodium.js, src/ui/dispatchCard.js
# EXPORTS_SOT: computeRadarHeadingAngle, createUnitGalleryModal, getWorkshopPurchaseGate, isTesterModeEnabled, WORKSHOP_BOOTCAMP_REQUIREMENTS
# INVARIANTS: combatHud Update ~0.12s (8.3 Hz) | UI-Listener nutzen dirty-Flags (15–20 Hz, P5) | 1 Tooltip-DOM-Node | PointerLock-Freigabe via releasePointerLockProgrammatically() | Epilepsy <=0.10s / <=1Hz
# TESTS: tests/uiEditors.test.js, tests/chipEditorBattleplan.test.js, tests/testModeAndArenaPanel.test.js, tests/visualRadarAudioFixes.test.js, tests/tacticalBatchFixes.test.js, tests/phase4VisualFeedback.test.js

*Design-Tokens, 62 SVG-Icon-Motive & Modal-`Escape`-Kette -> `08_SPEC_UI_THEME_AND_ICONS.md` | Editoren, Test-Panel, Replay & DevMode -> `05B_SPEC_EDITORS_REPLAY_DEVMODE.md`.*

## 1. DESIGN SYSTEM (`src/ui/theme.css`) & SVG-SPRITES (`[IMPLEMENTED v1.6/P4]`)
- **Farben**: Dunkles Schiefer-UI (`--bg: #0D1117`, `--panel: #161B22`, `--border: 1px solid #30363D`).
- **Typografie**: Phase-4 IST = fette, technisch/futuristische Großbuchstaben-Labels (`font-weight: 700/800`, `letter-spacing: 0.06em`, `text-transform: uppercase`) für starke Lesbarkeit auf hellen Arenen (baut auf v1.5 `font-weight: 600` auf).
- **SVG-Sprite (`public/icons/chips-sprite.svg`)**: `fill="currentColor"`, automatisch eingefärbt nach Farbfamilie: `Sensor=#00D8FF` | `Aktion=#00E676` | `Bedingung=#FFC400` | `Funk=#D500F9` | `Fehler=#FF1744` | `Markiert=#FFD600` | `Neutral=#FF9100`.
- **Barrierefreiheit**: `COLORBLIND_PALETTES` (`01C` §4.2) + Minimap-Formen (`Kreis`=Allianz, `Dreieck`=Gegner 1, `Raute`=Gegner 2) + `hudScale` (`85%–120%`) + FPS-Zähler (oben rechts, Default `AN`).

## 2. 3-EBENEN-NAVIGATION (`src/ui/ui.js`, Zero-Loss)
### 2.1 Ebene 1 — 3-Zonen-Startbildschirm (ausschließlich Live-3D-Hangar, Kampf-Sim via `dispose()` beendet)
- **Hintergrund**: Live-3D-Hangar mit eigenem Squad, Lackierungen, Veteranen-Sternen & 3D-`TROPHY_CABINET` (`12` Hologramme).
- **Top-Statusleiste**: `callsign#friendTag` (klickbar -> Rufname editieren), Kommandanten-Rang-Badge, `SQUAD_EMBLEM`, `Scrap`, `Power-Score`, `Bracket`, `Arena-Rating`, Audio-Slider (`master`/`sfx`/`music`/`voiceSynth`, Mute).
- **Links (Hauptmenü)**: Exakt `5` Haupt-Buttons (`EINSATZ STARTEN` | `WERKSTATT & SQUAD` | `ARENA- & SEKTOR-EDITOR` | `LABOR & ANALYSE` | `IMPORT / EXPORT (JSON)`), **`ARENA-DUELL / TEAM-SKIRMISH [VORSCHAU]`** (reines UI-Mockup `1v1`, `2v2`, `3v3`, `3v2`, `4v1`, `5v1`, Labyrinth vs. Zufalls-Arena, Größe, Umwelt/Events als Ausblick auf P8), sowie **`[SPIEL BEENDEN]`** (speichert Profil atomar -> `window.close()` + sauberer Abschluss-Screen).
- **Unten mittig (Testmodus-Rahmen)**: Direktstart in die Test-Arena (`50–200` Cap `[IMPLEMENTED v1.7-P2]`, Einheiten/Seite, Default `#tw-testmode-layout='hex'` `[IMPLEMENTED v1.7-P2]`, Checkbox `startAsSpectator` für Leitstand-Start), Button **`[LIVE-GALERIE]`**.
- **Rechts (Quests-Rahmen `TACTICAL_CONTRACTS`)**: Scrollbarer Container `.tw-contracts-scroll` (alle offenen Daily-/Weekly-Verträge ohne Hard-Cap / ohne `.slice(0,4)`; eingelöste `c.claimed` ausgeblendet).
- **Onboarding**: Neues Profil zeigt `BOOTCAMP STARTEN (1/10)` + Sekundär-Button `Bootcamp überspringen` (Bootcamp bleibt danach im Menü auswählbar!).
- **Werkzeug-Ecke (unten rechts)**: Zahnrad (`SETTINGS_MODAL`), **`[?]`** (`FIELD_MANUAL_CODEX`), `[KAMERA / SHOWCASE]` (`HANGAR_PHOTO_MODE`), `Reload sounds`.

### 2.2 Interaktive 3D-„LIVE-GALERIE“ (`src/ui/unitGalleryModal.js`, `[IMPLEMENTED v1.7-P4]`)
- **Oben**: Kompaktes **2-Reihen-Grid (`grid-template-columns: repeat(9, minmax(0, 1fr))`)** ohne Scrollen mit echt gerenderten 3D-Vorschaukacheln aller **`18` Modelle (`17` Chassis + `CARGO_DRONE`)** über geteilten Offscreen-WebGLRenderer (`buildUnitModel` + `disposeUnitGroup`). *(Hinweis: `ROADMAP` P4 nannte textlich „17 Kacheln“, Live-Code `unitGalleryModal.js:383` rendert `18` im `9x2`-Grid.)*
- **Mitte**: **Ohne Podest**, Bots & Drohnen sauber zentriert (Drohnen ohne Lichtkegel), freie Orbit-Rotation (Maus ziehen), Zoom (Mausrad), Teamfarben-Umschalter (`TEAM_BLUE` / `TEAM_RED` / `TEAM_GOLD` / `NEUTRAL_HOSTILE`), vollständige **Detailinfos links unten** (`CARGO_DRONE` HP aus Single-Source-of-Truth `CARGO_DRONE_CONFIG.hp = 60`, Stufe 3) und Button **`[FEUERN / AKTION TESTEN]`** (Mündungsfeuer, Rückstoß, `18` gegen `AUDIO_REGISTRY` validierte `soundKeys`, Drohnen-Sichtkegel, AWACS-Radar-Sweep-Ring, Aegis-110°-Schild, Mole-Bohrer, Juggernaut-Minigun) + striktes `dispose()` beim Schließen.

### 2.3 Ebene 2 — Kampf-Zentrale (vollständige 3-Spalten-Pre-Battle-Prep, Zero-Loss)
- **Schritt A (Modus-Kacheln)**: `Solo-Run (Standard)` | `Solo-Run (Groß)` | `Squad vs Squad` | `MASSEN-WARFARE (50v50)` | `Einsatz-Missionen & Wellen (Solo / 2P-Koop)` | `Endlose Belagerung` | `Online-Lobby (Host / Beitreten) [UI-Skelett]` | `Liga` | `Trainings-Generator` (Dropdown Fokus + Größe `40/60/80` + Seed + `Szenario generieren & starten`) | `Custom / Herausforderungen / Mini-Kampagnen`.
- **Schritt B (Pre-Battle-Prep, 3 Spalten)**:
  - *Links*: Arena-Wahl (Kuratiert/Generator/Custom/Wabe), **Wetter-Vorschau-Ticker (`3 Min` Vorschau + Regen/Wind/Tageszeit/Jahreszeit/Events)**, Missions-Badges (`ammoMultiplier`, `startHpScale`, `unitRestrictions`), Gegner-Doktrin (`AI_DOCTRINES`), **`INTEL_BRIEFING`** (`15 Scrap`, `intel_decrypt_beep` -> enthüllt `2` taktische Hinweise über Gegner).
  - *Mitte*: Tiefe Aufstellungszone (`25–30%`, `WING_LEFT`/`WING_RIGHT` im Koop/PvP), Cluster-Platzierung, `clusterLinks`-Pfeile, `formationRotation` vs `initialHeading`, **`Pre-Battle Ghost-Path`** (`6.0s` Vorschau), `4` Schablonen.
  - *Rechts*: Squad-Liste, Power-Score & Bracket-Check, Repair-Bay, **`QUICK_DOCTRINE_LOADOUTS` (`3` Slots: Tag / Nacht+Sturm / Anti-Panzer+Sabotage, ab Rang 6 `+1`)**, Lobby-Steuerung (`Lokal` | `Host -> 6-stelliger Raum-Code` | `Client -> Code`), Format (`1v1`|`2v1`|`2v2`|`2v2v2`), Slot-Füllung (`Client`/`KI-Doktrin`/`.squad.json` + **`2` Spectator-Slots**), Karten-Größe (`60`|`100`|`160/200`), `commsSettings`-Matrix.

### 2.4 Ebene 3 — In-Game-HUD (`src/ui/combatHud.js`, `~8.3 Hz` gedrosselt, Zero-Loss)
- **Minimal-HUD (Ego)**: **`5` Kernmetriken sofort (`Kills`, `Tode`, `Schaden`, `Trefferquote %`, `Überlebenszeit`)**; **Munitions-Box (unten rechts)** strikt linksbündig + roter Fortschrittsbalken (`#FF3D00`) + **Cooldown-Balken** (`#tw-cooldown-bar`); Possession-Uplink-Balken; Wind-Kompass-Pfeil; Match-Timer & Tageszeit-Uhr; `commandEnergy`; **`SURVIVAL_GHOST_PACEMAKER` Pace-Balken**; Killcam-Vektor / `TACTICAL_CEASEFIRE`-Banner / `[KI-UEBERNAHME // OFFLINE]`-Badges; Voice-Pack-Funkzeile; Bootcamp `1-Zeilen-Prompt`; **Alarm-Sprung `[LEERTASTE]`**; Live-Anzeigen **`#tw-test-alive-counter`** (lebende Einheiten im Testmodus) und **`#tw-formation-hud`** (gespeist aus `possessionController.getFormationState(0)`).
- **Kontext-Hinweis**: `E = Pedestal` / `E = Interagieren` nur bei **`< 2.5m`** Abstand.
- **Waffen-Auswahl-Rad**: Taste `B` oder Mittelklick (initial `display:none`; im Testmodus zusätzlich HUD-Button; im Ego wechselt Mausrad direkt durch Waffen).
- **Sniper-Scope-Overlay**: Kreisrundes Zielfernrohr (`#tw-sniper-scope`) + Zoom-Badge **`#tw-sniper-scope-label`** (`ZIELFERNROHR // 3.6x [MAUSRAD: ZOOM]`) bei `RMB` mit `SNIPER_RIFLE`/`RAILGUN`/`BURST_RIFLE` (`feedback.sniperScoped`, `SCOPED_WEAPON_CONFIG`).
- **Toolbar**: Fest gepinnter **`Abbrechen`**-Button (`abortBattle()`, ohne Crash).
- **Drohnen-Leitstand & Pause-Inspection**: `#tw-btn-commander-mode` (`C`/`K`, Icon wechselt Auge/Roboterkopf), `[T] Top-Down`, `Space` Freeze (`simDt=0`) + `inspectedBot`-Info-Card + **`[IMPLEMENTED v1.7-P2]` #3** LMB Pause-Klick-Jump.
- **Echtzeit-Umwelt-Regler (exklusiv Testmodus, auch `F4`)**:
  - *Links*: Uhrzeit-Schieberegler (`00:00–24:00`) + Digital-Anzeige + Zeitfluss-Toggle + Jahreszeit-Buttons (`Sommer`, `Herbst`, `Winter`, `Industrial/Armeeblau`).
  - *Rechts*: Wetter-Buttons (`Klar`, `Leichter Regen`, `Starkregen`, `Nebel`, `Sandsturm`, `Schneesturm`, `Ionensturm`), Windstärke-Regler & Event-Auslöser (`Erdbeben`, `Luftschlag`, `EMP-Welle`, `Leuchtkugel`).
- **`[IMPLEMENTED v1.7-P4]` #16 Live-Ziel-Fadenkreuz & `B1–B5` Feedback**:
  - Live-Fadenkreuz: **Rot** (pulsierend `<=1 Hz`, `.is-target-in-range`) wenn Gegner in LOS & `<= maxRange`; **Gelb/Orange** (`.is-target-out-of-range` + `#tw-crosshair-range` Distanz) bei `> maxRange`; sonst Weiß.
  - Post-Shot: `B1` Hit-Marker (`Rot=Hit`, `Gelb=>maxRange`, `Blau=Schild`, `Gold=Krit`, `Weiß=Miss`), `B2` Spieler-Treffer-Flash (**`<=0.10s`!**) + Shake + Richtungs-Indikator (`#tw-damage-dir`), `B4` Low-HP `<30%` / Low-Ammo `<25%`.
- **`[PLANNED P5b]` Formations-Radar-Ring, `K8` TAB-1–5 & Kontext-Radial (`Kritik #11`, `src/ui/tacticalRadial.js`)**:
  - Kompakter **Formations-Radar-Ring (`~72×72px`)** für `H+1..4` Formationen (`G6`, Toggle).
  - `K8`: Im `TAB`-Visier Auswahl von Anzahl `1–5` Einheiten + Formation.
  - Kontextsensitives Radial-Menü (`MMB`/`Y` halten `>0.25s`, primärer Weg für Formationen/Flanken/Befehle; `MMB`/`Y` kurz = Smart-Ping inkl. Commander-Fokus; Waffenrad sauber auf `KeyB` — `[SUPERSEDED by P5b]` bzgl. früherer `MMB`-Waffenrad-Belegung) entlastet `DEFAULT_KEYBINDS_TABLE`.
- **`TAB`-Taktik-Visier**: Halbtransparentes Overlay, Maus entsperrt -> Minimap (`TACTICAL_SKETCH_PEN` RMB `6s`, max `20` Pkt, allianzisoliert), `Go-Codes`, Cluster-Stances, Wegpunkte, `Geister-Ping`, `Live-Chip-Override`, `CARGO_DRONE` (+ Wind-Drift-Pfeil & Tiefflug-Toggle), `RECON_SWEEP`-Linie, `[BERGEN / ABSCHLEPPEN]`, Teampartner-Mute, Ceasefire-Button.
- **Drohnen-Leitposten-HUD**: Frei / Follow / Orbit / Top-Down (beachtet Anti-Stealth-Sensor-Sichtbarkeitsregel, `03` §5).
- **Overlays**: `V` = `QUICK_CHAT` (`12` Nachrichten + Auto-Ping) | `F1` = Kontext-Live-Spickzettel (`EGO`/`DRONE`/`TAB_VISOR`/`SPECTATOR`) | `ESC` = Pause + `SETTINGS_MODAL`.
- **Stats-Konsole & `F2` DevMode**: Beide scrollbar (`max-height + overflow-y: auto`).

## 3. RADAR / MINIMAP (`src/ui/minimap.js`)
- **`[IMPLEMENTED v1.6]`**: Colorblind-Formen (`Kreis`/`Dreieck`/`Raute`), `computeRadarHeadingAngle(yaw) = atan2(-Math.cos(rawYaw), -Math.sin(rawYaw))`, Drohnen-Symbol + Sichtkegel, `TACTICAL_SKETCH_PEN` (`RMB`, `6s`, max `20` Pkt, allianzisoliert), `Ghost-Path`, `ClusterLinks`, `ReconSweep`, `CargoDrone`-Winddrift, Hex-Arena-Umriss.
- **Reine taktische Karte (User-Entscheidung Stufe 3)**: `TILE.MUD` und `TILE.ICE` werden im Radar absichtlich auf Bodenfarbe **`#182838`** gerendert (kein Wetter-/Eis-Overlay im Radar).
- **`[IMPLEMENTED v1.7-P2]` #2 Sechseck-Radar & spielerzentrierter Viewport**: Bei Hex-Arenen Clip & Rahmen **sechseckig** statt rund; ab `>70m` Arena-Größe automatisch auf Spieler/Drohne zentriert (`RADAR_VIEW_DIAMETER_M = 70`), echte Grenzen laufen dynamisch ins Bild.
- **`[PLANNED P5b]` `G7` Rundradar-Bot-Statusfarben**: Statusfarben **grün / rot / gelb / blau** für Bot-Zustände, Formen für Colorblind, **`1x/s`-Update**.

## 4. WERKSTATT (`workshopView.js`) & 3-SPALTEN-CHIP-EDITOR (`chipEditor.js`)
- **Werkstatt (`[IMPLEMENTED v1.6]`)**:
  - **Roster (`max 25`)**: Versioniert (`v1.0`, `v1.1`, ... neueste oben + Dropdown), Klonen, Stats & Waffen-Upgrades an Version gebunden. `Repair-Bay` (Sofort via Scrap oder `1` Match Pause).
  - **Horizontaler Scrap-Shop (`9 SHOP_TABS`)**: `units` (`17`) | `weapons` (`Lv 1–5`) | `gadgets` (`DOME_SHIELD`, `SENSOR_PYLON`, `REPAIR_NANITES`, `UPLINK_BOOSTER`, `BOOBY_TRAP_WRECK`) | `night` (`FLARE_GRENADE`, `ILLUMINATION_MORTAR`, `NIGHT_OPTICS`, `SILENCER_MOD`, `DECOY_BEACON`, `SEISMIC_THUMPER`, `DEPTH_CHARGE_GRENADE`, `MAG_PULSE_SHIELD`) | `cargo` (`CARGO_DRONE_CATALOG`) | `specs` (`CHASSIS_SPECIALIZATIONS`) | `command` (`COMMAND_UPGRADES`) | `camo` (Kosmetik & Tarn-Skins) | `blackmarket` (`BLACK_MARKET_MODS`, erscheint nach Sieg / alle `5` Survival-Wellen, `black_market_deal`, `3` zufällige Mods, max `1`/Bot).
  - **`SQUAD_EMBLEM_BUILDER`**: `12` Schildformen x `8` Symbole + `2` Farben -> Live-Vorschau auf Panzer-Turm & Banner.
  - **Cluster-Editor (`max 10` + Favoriten)**: Grid `4x4`–`12x12` / Battleplan `A1–H8`, Presets (`Keil`, `Linie`, `Schildwall`, `Panzer-Eskorte`), gerichtete `clusterLinks` (`TETHER`/`TRIGGER`/`FALLBACK`, Zirkel-Blocker), `.cluster.json` / `.battleplan.json`.
  - **Direktzugang**: Button **`[TESTEN AUF SCHIESSSTAND]`** lädt `30x30` `FIRING_RANGE` in `<0.5s`.
  - *Bootcamp-/Tester-Gate (`[IMPLEMENTED v1.7-P1]`):* `WORKSHOP_BOOTCAMP_REQUIREMENTS` (`src/ui/workshopView.js:35-46`): `unitTiers: { Start: 0, T1: 1, T2: 3, 'T2+': 5, T3: 6, 'T3+': 8 }`, `gadget: 3`, `weaponUpgrade: 3`; geprüft via `getWorkshopPurchaseGate()`; frei bei `testerMode` / `testerUnlockAll` / `bootcampSkipped`.
- **`[PLANNED P7]` Bot-Upgrade-Panel (`J6`)**: Attribut-Panel `Lv 1–5` pro Attribut (Kosten, Live-Vorschau z. B. `"+10% HP -> 110 HP"`, Power-Score live, Bracket-Hinweis, harte Caps aus `01A` §7.2, **Respec-Button** `50%` Scrap).
- **3-Spalten-Chip-Editor (`chipEditor.js`, `[IMPLEMENTED v1.6/P3]`)**:
  - **Bot-Auswahl-Dropdown** oben zum direkten Bot-Wechsel ohne Rücksprung.
  - **Spalte 1 — Bibliothek**: Alle `62` Chips (farbcodiert; 1 Icon + Farbe + Kurzname + Klartext-Zeile).
  - **Spalte 2 — Stapel (`Prio 5 -> 1`)**: Drag&Drop + `↑`/`↓` + `Leeren`; gelbe `C_*`-Tags hängen **unter** `A_*`/`F_*`-Karten; **`[ACE-RESERVE-SLOT]`**-Markierung; goldenes **Overclock-Zahnrad**; oben rechts **`0-Punkte-Umwelt-Reflex`** (`AUTO_TACTICAL`|`AGGRESSIVE_LIGHTS`|`STEALTH_DARK`); **`[?]`-Info-Button** am Zeilenende (Chip-Erklärung + regelbasierte Gesamtbeschreibung rechts daneben); **`[IMPLEMENTED v1.7-P3]`**: leere `chipStack`s werden automatisch aus `DEFAULT_CHIP_CONFIGS` befüllt (`ensureBotDefaults()`).
  - **Spalte 3 — Detail-Panel (3 Erklärungs-Ebenen)**: Beschreibung, Parameter (nur **Inline-Stepper/Dropdown, KEIN Freitext**), Kosten, Prio, klickbarer Fehlerfall (`!` gelb nie gefeuert, `!!` rot ständig, `?` grau Bedingung nie wahr, `↓` blauer Pfeil überschattet, `X` rotes `X` unerreichbar — exakte Trigger in `08` §4), Konter, Synergie; `3D-Inspector` (`260x145`).
  - **Harte Grenzen**: Keine Variablen, keine Schleifen, keine Verschachtelung, keine Freitext-Eingabe, keine Echtzeit-Änderung im Kampf (außer temporärem `Live-Chip-Override`).

## 5. VOLLSTÄNDIGES 5-TAB-EINSTELLUNGSMENUE (`src/ui/settingsModal.js`, Zero-Loss)
Erreichbar via Zahnrad (Ebene 1) & `ESC`-Pause; Änderungen triggern `ui_setting_tick`.
1. **Tab 1 — `GRAFIK & ANZEIGE`**: Preset (`Performance` | **`Standard` [iGPU 60 FPS]** | `High` | `Ultra`); **`Arena-Farbtheme`** (`ARMY_BLUE` [Default], `TACTICAL_SLATE`, `DESERT_SAND`, `ARCTIC_ICE`; `v1.5` `INDUSTRIAL`-Referenz in `07` §2.3); Partikel-Dichte (`50%|100%`), Schatten (`Aus|Weich`), Bloom (`An|Aus`), Sichtweite (`60–95m`), FPS-Zähler (`An`); Farbenblind-Profil (`4`), HUD-Skalierung (`85–120%`), ScreenShake (`0–100%`).
2. **Tab 2 — `AUDIO & FUNK`**: `4` Regler (`Master`, `SFX`, `Music` [inkl. `ADAPTIVE_SYNTH_SCORE`], `Voice-Synth`); WebRTC-Voice (`Text-Schnellfunk` | `Push-to-Talk [C]` | `Daueraktiv` | `Stumm`), Mikrofon-Wahl, Eingangs-Lautstärke, Rauschunterdrückung.
3. **Tab 3 — `STEUERUNG & TASTEN`**: Maus-Sensitivität, Y-Achse invertieren, Drohnen-Scroll-Speed, **Notebook-Touchpad-Modus** (`SMART_PING` primär auf `Y`); **`KEYBIND_REMAPPER`** (alle Aktionen + Preset `DEFAULT`/`LEGACY_CMD` + `[AUF STANDARD ZURUECKSETZEN]`).
4. **Tab 4 — `SPIEL & KOMFORT`**: Standard-`Umwelt-Reflex` (`AUTO_TACTICAL`), `Schleudersitz-Uplink` (`An|Aus`), `Killcam-Todesvektor` (`An|Aus`), Standard-Funk-Persönlichkeit (`3`), **`Tooltip-Verzögerung`** (`0ms | 300ms | 700ms | Aus`), **`Profi-Tipps anzeigen`** (`An|Aus`), Toggle **`[TESTER-MODUS: ALLE 17 EINHEITEN & 62 CHIPS SOFORT FREISCHALTEN]`** *(schaltet auch `TEST_STARTING_SCRAP=9999` & überspringt 10 Bootcamp-Stufen)*.
5. **Tab 5 — `PROFIL, CLOUD & BACKUP`**: `callsign` editieren, `#friendTag` kopieren, `SQUAD_EMBLEM_BUILDER` öffnen; Cloud-Rangliste (`Aus` Default) + Endpoint-URL; **`[KOMPLETT-PROFIL SICHERN (.twarfare.bak)]`**, **`[BACKUP WIEDERHERSTELLEN]`**, **`[SPIELSTAND ZURUECKSETZEN]`** (doppelte Sicherheitsabfrage).

## 6. IN-GAME-HILFESYSTEM (`ADD-ON 17`, Zero-Loss)
- **Smart Hover-Tooltips (`src/ui/tooltipManager.js`)**:
  - Aktiv in Werkstatt, Chip-Editor (`62` Chips + Overclock), Editoren, Online-Lobby, `TAB`-Visier & Einstellungen.
  - **4-Teil-Aufbau (`max-width: 280px`, dunkles Schiefer-UI, `1px` Akzentrand)**: (1) Titel & Kategorie-Badge; (2) `shortDesc` (1 Satz); (3) Kompakt-Werte (`CD`, Range, DMG, Funk); (4) `proTip` (farbig abgesetzt).
  - Perf/Viewport: **`1` wiederverwendetes DOM-Element** (`position: fixed`), automatische Rand-Ausrichtung, pausiert unter `PointerLock`, Delay `0|300|700|-1(aus)ms`.
- **In-Game-Feldhandbuch / Codex (`src/ui/fieldManualModal.js`)**:
  - Aufruf via `[?]`-Button (Ebene 1), Pause-Menü oder **`Shift + F1`** (pausiert Solo automatisch; Sound: `codex_page_flip`).
  - **Live-Suchleiste** (filtert z. B. *„Tunnel“*, *„Nacht“*, *„Scrap“*, *„Abschleppseil“*).
  - **Alle 6 Register-Tabs**: `1) SCHNELLSTART & STEUERUNG` (`quickstart`) | `2) EINHEITEN & KONTER (17)` (`units`) | `3) CHIPS & OVERCLOCK (62)` (`chips`) | `4) WETTER, NACHT & EVENTS` (`weather`) | `5) MODI, RÄNGE & WERKSTATT` (`modes`) | `6) MULTIPLAYER & REPLAY-KINO` (`multiplayer`).

## 7. `v1.9-p1` PRE-P5-WELLE PAKET 1 ADDENDUM (`[IMPLEMENTED v1.9-p1]`)
- **Offline-Fonts & `#05080d`**: Siehe `08_SPEC_UI_THEME_AND_ICONS.md` §7 (`Orbitron`, `Chakra Petch`, `Rajdhani`, `Share Tech Mono` lokal in `public/fonts/` + deckender `#05080d`-Grund unter allen gerahmten Boxen & `.tw-badge.*`).
- **PvP / Multiplayer-Beschriftung (`src/ui/ui.js`)**: Überall eindeutig **`2–6 SPIELER`** (kein `"1v1–5v1"` mehr); `ONLINE_LOBBY_FORMATS` bietet in `renderOnlineLobby` und `openSkirmishPreviewModal` alle **9 Modi**: `1v1`, `2v1`, `2v2`, `3v2`, `3v3`, `4v1`, `5v1`, `2v2v2`, `1v1v1` (`showGold` für `2v2v2` & `1v1v1`).
- **Seed-Feld (`src/ui/ui.js`)**: `#tw-train-seed` klar als **`Karten-Seed (Layout-Nr.):`** (`aria-label="Karten-Seed (Layout-Nr.)"`, `.tw-num`) beschriftet + **`[ZUFALL]`**-Button (`#tw-train-seed-random`, `1000..999999`).
- **Bot-Zähler in allen Szenarien (`src/ui/combatHud.js`, `src/main.js`)**: `#tw-test-alive-counter` (`.tw-alive-counter.tw-num`, `#05080d`) zeigt über `formatScenarioModeTitle(activeSession, isTestMode)` und `computeAliveTeamCounts(allBots)` in **allen** Gefechtsmodi (`ctx.isTestMode || ctx.activeSession || allBots.length > 0`) den dynamischen Modus-Titel + `BLAU`, `ROT`, optional `GOLD` & `NEUTRAL`.
- **Live-Spickzettel `[F1]` (`src/ui/ui.js`)**: `SPICKZETTEL_SECTIONS` / `renderSpickzettelHtml()` ohne altes `F/1-6 Uplink`, ergänzt um **`Q/X/H/G`**, **`F+1..8`**, **`J`** (Bot-Uplink), **`1–6`** (Re-Boot/Slot) und **`MITTELKLICK`** (kurz = Smart-Ping · halten = Radialmenü), konfliktfrei (`#tw-pointer-hint` synchronisiert).
- **Chip-Editor & Live-Galerie**: Siehe `08` §7 (Zeilen-Hover-Tooltips, `SENSOR → BEDINGUNG → AKTION/FUNK`-Filter, `analyzeChipStack` 0 Fehler auf 17 Default-Chassis, `getChipErrorSolution`, LIFO `[X]`, `[? CHIP EXPLAIN]`, Galerie `{ team }`, `hideSearchlightCone`, `hoverHeight: 0`, `Box3`-Auto-Framing, echte `muzzleAnchors[]` inkl. Doppelrohr-Wechsel, erweiterte Info-Karte).
- **Tests**: `tests/preP5Paket1.test.js` (`tests/phase4RegressionFixes.test.js` Seed-Regex auf `Karten-Seed (Layout-Nr.):` aktualisiert).

## 8. `v1.9-p1b` PRE-P5-WELLE PAKET 1B ADDENDUM (`[IMPLEMENTED v1.9-p1b]`)
- **Profil-Reset (`src/ui/settingsModal.js`, `#1`)**: `SPIELSTAND ZURUECKSETZEN` ruft nun `saveManager.resetProfile?.(true, token)` auf (Doppelbestätigung erfüllt).
- **Startscreen & Footer (`src/ui/ui.js`, `src/ui/theme.css`, `#2`, `#11`, `#25`)**: Quests-Titel lautet **`QUESTS // TACTICAL_CONTRACTS`** ohne Zähler-Suffix (`claimedCount` entfernt); Start-Badge lautet **`LIVE-ARENA-ÜBERFLUG // EINSATZBEREIT`**; `.tw-start-screen`/`.tw-start-layout` nutzen `min-height: 0; overflow: hidden;` und `.tw-start-footer` `flex-shrink: 0;`, damit `Reload sounds` im Viewport bleibt.
- **Formations-HUD (`src/ui/combatHud.js`, `#4`)**: `#tw-formation-hud` wird als erstes Kind im Fluss oben in `.tw-hud-bl` (`position: relative; width: 100%; margin-bottom: 2px;`) über der Bot-Info verankert (`position: fixed; left: 12px; bottom: 240px;` als Fallback ohne `.tw-hud-bl`).
- **Chip-Editor (`src/ui/chipEditor.js`, `src/ui/tooltipManager.js`, `#12`, `#13`, `#14`)**:
  - `[STANDARD]`-Button (`#tw-chip-reset-defaults`) ruft `resetBotChipsToDefaults(bot)` auf (Chassis-Defaults ohne `sensors`).
  - `tooltipManager.extractTooltipData()` ignoriert `[data-tip-ignore]`; `#tw-chip-explain-btn` und `[data-prio-info]` tragen `data-tip-ignore="true"` (`[data-prio-info]` ohne natives `title`, nutzt `aria-label` + `tooltipManager.hide()`).
  - `mountHologramPreview()` nutzt `Box3`-Auto-Framing (`computeUnitBoundingFraming`, `dist * 0.90`, `pitch = 0.24`), 4-Licht-Rig, `pixelRatio <= 1.5`, `hideSearchlightCone: true` und Echtzeit-`updateUnitAnimation()`.
- **Live-Galerie (`src/ui/unitGalleryModal.js`, `src/main.js`, `#17`, `#18`, `#22`)**:
  - 2-Spalten-Layout (`#tw-gallery-body`: `270px minmax(0,1fr)`): links **`2×9`-Scroll-Strip** (`#tw-gallery-strip`), rechts große freie 3D-Bühne, **`.tw-gallery-meta-card` + Teamfarben + Feuer-Button darunter** (`#tw-gallery-footer`) — *früheres `9x2`-Grid oben + überlagertes Meta-Overlay in §2.2 = `[SUPERSEDED by v1.9-p1b]`*.
  - `pixelRatio <= 1.5`, `ResizeObserver`, zügige Animation/Steuerung (`walkPhase: animTime * 8.0`, Drag `0.015/0.012`, Zoom `*1.12/0.89`), `syncMuzzleFlashTransform()` nur bei `actionTimer > 0`; `main.js` pausiert `worldRenderer.update(dt)` solange `uiManager.isUnitGalleryOpen?.()` wahr ist.
  - Alle `17` bewaffneten Einheiten spielen einmalig ihren nicht-loopenden Waffen-Sound (`getWeapon(defaultWeapons[0])?.audioKey`, `loop: false`); unbewaffnete `CARGO_DRONE` hat `hasWeapon: false, soundKey: null` (Button deaktiviert `KEINE WAFFE (VERSORGUNG)`); `stopPreviewSound()` stoppt aktive Stimmen bei Wechsel/Feuern/Close.
- **Tests**: `tests/preP5Paket1b.test.js` (28. Test-Suite, `139/139 PASS`).

## 9. `v1.9-p1c` PRE-P5-WELLE PAKET 1C ADDENDUM (`[IMPLEMENTED v1.9-p1c]`)
- **Hauptmenü-Bereinigung (`src/ui/ui.js`, `src/ui/theme.css`)**:
  - `LIVE-3D-HANGAR · TROPHY_CABINET` (`.tw-hangar-caption`), `LIVE-ARENA-ÜBERFLUG // EINSATZBEREIT`, `[Strg+E · F4 Umwelt]`-Badge im Testmodus-Panel und das veraltete `v1.5`-Badge am Logo wurden entfernt *(`[SUPERSEDED by v1.9-p1c]`)*; `.tw-hangar-stage-tag` erscheint nur noch im aktiven `hangarPhotoMode` (`KAMERA / SHOWCASE AKTIV` + `FOTO (PNG)`).
  - Funktionaler `#tw-menu-testmode`-Starter, `[LIVE-GALERIE]`-Button, `Arena-Duell / Team-Skirmish [VORSCHAU]`, `[KAMERA / SHOWCASE]` und `Reload sounds` (rechtsbündiger Footer, inline Status-Badge nur nach Reload) bleiben vollständig erhalten.
- **Chip-Editor (`src/ui/chipEditor.js`)**:
  - `CHIP_CATEGORY_ORDER` (`['SENSOR', 'BEDINGUNG', 'AKTION', 'FUNK']`); der Button **`ALLE`** wurde entfernt *(`[SUPERSEDED by v1.9-p1c]`)*, Default `categoryFilter = 'SENSOR'`, `importState()` ignoriert `'ALL'`.
  - `getRowStageState()` und `canInsertChipIntoRow()` erzwingen max. `1` `AKTION` **und** max. `1` `FUNK` pro Prioritätszeile (`competing_funk`), plus `6/6`-Limit und `ACE`-Limit (`1` Haupt-Chip).
  - `getInsertableCategoriesForRow()` blendet bei gewählter Prioritätszeile **nur** Kategorien mit `>= 1` einfügbarem Chip ein (`filteredLib` zeigt keine bereits gesetzten Chips); ist kein Chip mehr einfügbar, werden **keine Kategorie-Tabs** angezeigt, bis mit `[X]` wieder gelöscht wird.
- **Live-Galerie (`src/ui/unitGalleryModal.js`)**:
  - `juggernaut` Zwillings-Minigun-Vorschau (`actionTimer = 0.56`, alternierender `muzzleBarrelIdx` zwischen links/rechts alle `~0.12s`, ohne 28-Hz-Strobe).
  - `ghost` Sniper Schulter-Anschlag-Sequenz (`ghostAimTimer = 0.95`, `sniperAiming` vor Schuss; Sound/Blitz/Rückstoß erst bei `<= 0.63`, danach weiches Absenken).
- **Tests**: `tests/preP5Paket1c.test.js` (29. Test-Suite, `145/145 PASS`).

## 10. `v1.9-ui` HAUPTMENÜ-REDESIGN, HINTERGRUND-WAHL & OUTLINE-TOGGLE (`[IMPLEMENTED v1.9-ui] · [PLANNED v1.9-feel2 / P5c / v1.9-gfx2]`)
- **Hauptmenü (`[IMPLEMENTED v1.9-ui]`, `src/ui/ui.js`, `src/ui/theme.css`)**: Umstellung auf das globale Sci-Fi-Glass/Bezel-Design-System (`08_SPEC` §10) bei Erhalt von Branding **`TACTICAL WARFARE`**, `#tw-menu-testmode`-Starter, `[LIVE-GALERIE]`, `Arena-Duell [VORSCHAU]` und Quests-Panel.
- **Hauptmenü-Hintergrund wählbar (`[IMPLEMENTED v1.9-ui]`)**: Nutzer kann zwischen **Live-Arena-Überflug** (Default) und **3D-Hangar** (`setHangarMode(true/false)`) umschalten (Settings Tab 1 / kompakter Menü-Umschalter).
- **Grafik-Einstellungen (`settingsModal.js` Tab 1)**:
  - **`[PLANNED v1.9-gfx1]`** Neues Preset **`ENHANCED`** (`PERFORMANCE` / `LOW` / `STANDARD` / `ENHANCED` / `HIGH` / `ULTRA`).
  - **`[PLANNED v1.9-gfx2]`** Optionaler **Comic-Outlines-Toggle** (`graphics.outlines`: Default `AN` auf `STANDARD`/`ENHANCED`, Default **`AUS`** auf `HIGH`/`ULTRA` für realistischen Gritty-PBR-Look wie im Referenz-Screenshot, jederzeit frei umschaltbar!).
- **HUD Treffer- & Low-HP-Polish (`[PLANNED P5c]`, `combatHud.js`, `theme.css`)**:
  - Größerer/klarerer `#tw-damage-dir`-Richtungsbogen (`~220px` Radius) + dezentes seitliches Aufleuchten des Bildschirmrands passend zur Trefferrichtung (`<=0.85 s` Ausfaden, Flash-Anteil `<=0.10 s`; Winkelsign `worldAngle - yaw` im Live-Test gegenprüfen!).
  - Optional dezente statische Scanline-/Störstreifen-Textur am Rand bei `< 15 % HP` (kein schnelles Flackern, Ego-only).
  - *Doku-Fix (`[IMPLEMENTED v1.9-ui]`):* Veralteter Kommentar `0.52s` in `combatHud.js` auf real `<=0.10s` korrigiert.
- **Kontrast-Guardrail (`[IMPLEMENTED v1.9-ui]`, kein blasses Weiß/Cyan auf hellen Flächen!):** Alle Fadenkreuze, Hitmarker & Waben-HUD-Akzente nutzen satte Signalfarben + **`2px` tiefschwarze Außenkontur (`#05080d`)** (volle Lesbarkeit auf Schnee, Sand, Beton & Nacht).
- **Waben-Munitions-HUD (`[IMPLEMENTED v1.9-ui]`, rechts unten):** 3er-Hex-Cluster (Haupt-Wabe = Magazin-Zahl + 6-Segment-Hex-Rand + umlaufender Reload-Sweep; obere Neben-Wabe = Gesamt-Reserve; seitliche/untere Neben-Wabe = aktive Waffe & Slots `1–3`).
- **Dickeres, `2.5–3×` größeres Bot-/Waffen-Fadenkreuz & Hitmarker (`[IMPLEMENTED v1.9-ui]`):** `36–44 px`, Balkenstärke `3px` + `2px` `#05080d` Außenkontur; 6 SVG-Presets (Sturm-Kreis/Kreuz, Shotgun-Kreis, Sniper-Chevron, Mörser-Skala, Panzer-Doppelkreuz Amber `#FFB300` + Smaragd `#00E676`, Drohnen-Klammer); Farben: Neutral **Neongrün `#39FF14`** (opt. **Amber `#FFB300`**), Feind in Reichweite **Signal-Rot `#FF1744`**, Zerstörbares **Leucht-Orange `#FF6D00`**, außer Reichweite **Goldgelb `#FFD600`**; Hitmarker (`<=0.10s`, `3px` + Schwarzrand): **Goldgelb `#FFD600`** Normal/Rüstung, **Tief-Kobalt `#2979FF`** Schild, **Orange `#FF6D00`** Krit/Kopfschuss, **Karmesinrot `#FF1744` Doppel-X** Kill.
- **Waben-Formations-HUD (`[IMPLEMENTED v1.9-ui]`):** `#tw-formation-hud` als `64–72 px` Bienenwabe mit Spieler zentral + allen Bot-Markern ebenfalls in **Sechseck-/Wabenform** (keine runden Punkte).
- **Optionale 2D-Visier-Randtropfen / Frost (`[PLANNED v1.9-gfx1]`):** Abschaltbare dezente Tropfen/Eiskristalle am äußeren Visier-Rand bei Regen/Schnee (`0` Bot-Rüstungs-Last).
- **Statisches Ego-Tod-Visier (`#tw-death-visor`, `[PLANNED v1.9-feel2]`, `0` Extra-DC):** Glasriss + dezente dunkle Öl-/Rußspritzer am Rand + **CSS/SVG-Hex-Waben-Iris (`--hex-open: 1 -> 0`)** + zentraler roter `SIGNAL LOST`-Punkt (`03` §3, epilepsie-sicher ohne Stroboskop!).
- **Epilepsie-sicherer Ego-Defekt-Glitch (`[PLANNED P5c]`, `<25% HP`):** Alle `3–6s` kurzer (`<=0.08s`), ruhiger lokaler HUD-/Visier-Glitch (Scanline/Rand-Funke), **sofortiger Reset nach Heilung (`>=30% HP`)**.
- **Kompakter Taktik-Kill-Feed (`#tw-kill-feed`, `[IMPLEMENTED v1.9-ui]`):** Oben rechts, max `4` Zeilen, `4.5s` Fade, Comic-Badges (`[SCOUT-2] ⌖ HEADSHOT → [MORTAR-1]`, `[SIEGE-TANK] 💥 OVERKILL → [AEGIS-1]`), gedrosselt via `UI_DIRTY_FLAG_THROTTLE`.
- **Squad-Funk-Einzeiler (`[PLANNED P5b]`):** `1.8s` Mini-Ticker (gedrosselt ohne Spam) + passende `squad_callout_*`-Keys (`fire`/`warn`/`support`/`kill`).
- **Comic-Treffer-Callouts & `announcer_headshot` (`[PLANNED P5c]`):** Nur eigene Spieler-Treffer (abschaltbar in Settings): `HEADSHOT!`, `ARMOR!`, `SHIELD BREAK!`, `OVERKILL!` (`0.5s`, max `8` als 2D-HUD-Overlay, `0` Extra-DC); Spieler-Headshot spielt **`announcer_headshot`**.
- **Lesbare Nachlade-/Deploy-Signale schwerer Gegner (`[PLANNED P5c]`):** Dezenter gelber Welt-Fortschrittsbalken + Dampfstoß/Verschluss-Klacken beim Nachladen von `siege_tank`/`juggernaut` bzw. Eingraben/Aufstehen des `heavy_mortar_walker`.
- **Sniper-Scope Entfernungsanzeige (`[IMPLEMENTED v1.9-ui]`, `v1.9-plan5`):** Digitale Distanz-Zahl in Metern (`m`) im Scope-HUD via `computeCrosshairTarget()`.
- **Gag- & Stadion-Deko-Einstellungen (`[IMPLEMENTED v1.9-ui]`, `v1.9-plan5`, `settingsModal.js`):** **`1` Hauptschalter** `Gags & Stadion-Deko` (`gameplay.stadiumGagsEnabled`, Default `AN`, **entkoppelt vom Grafik-Preset** — bleibt auch auf `PERFORMANCE`/`LOW` nutzbar!) + **`3` Einzel-Audio-Toggles** (`audio.gagReverseBeep`, `audio.gagElevatorMusic`, `audio.gagHomeQuietZone`, alle Default `AN`).
- **Portal-Stil Stadion-Durchsagen-Ticker (`[PLANNED v1.9-audio]`, `v1.9-plan5`):** Kompakter, trockener Einzeiler-Ticker (nur Highlights: Headshot, Tank-Kill, Mauer-Crash, Team-Lead, Squad-Wipe; **`18–25 s` Anti-Spam-Cooldown**, `stadium_pa_chime`, 100 % offline & abschaltbar über `gameplay.stadiumGagsEnabled`).
- **„Upgrade bereit!“-HUD-Blink (`[PLANNED P7]`, `v1.9-plan5`):** Dezentes kurzes Aufleuchten am Waffen-/Upgrade-Hinweis (`<=1 Hz`), sobald genug Scrap für ein verfügbares Upgrade vorliegt.
- **`[PLANNED v1.9-ui-hf]` Testbefunde & Hotfixes nach `v1.9-ui` (`v1.9-plan6`):**
  - **Zielfernrohr-HUD (`combatHud.js ~330–350`):** Scope-Vignette (`z-index: 22`, `box-shadow: 9999px` 94 % Schwarz) verdeckt derzeit alles → **Munition (unten rechts) und Radar (oben) liegen im Scope über der Vignette** und sind voll lesbar.
  - **Wetter-Modifikator-Panel-Überlappung (`#tw-env-right`):** Überlagert rechts den Munitionsblock → verschieben, **keine HUD-Überlappungen mehr** (Kollisionsprüfung der HUD-Ecken).
  - **Reine Wabenform (`.tw-hud-br`, `theme.css`):** Rechteckigen Rahmen (Border + `--chamfer-md`-Clip) um den 3er-Hex-Cluster entfernen → **nur noch reine Waben**.
  - **`F2`-Beschriftung (`ui.js:108,660`):** Spickzettel & Start-Footer auf **`DevMode`** korrigieren (statt „Audio-Mixer“).
- **`[PLANNED v1.9-feel1]` 3D-Menü-Plate & 3D-Waben-HUD (`v1.9-plan6`, Details `08` §10):** Startmenü + alle Titel-Menüs als CSS-3D-Plates (nur `transform`/`opacity`, kein `backdrop-filter`, `prefers-reduced-motion` ohne Neigung); 3D-Waben-HUD (DOM/SVG `0` DC, Helm-Trägheit `1–2 px` abschaltbar, statisches Riss-Overlay bei wenig HP).
- **`[PLANNED v1.9-p3]` Editierbare Bot-Rufzeichen & Squad-/Config-Benennung (`v1.9-plan6`):**
  - Editierbare Bot-Rufzeichen (Vorschläge: **`ROSTNAGEL`**, **`BOLZEN`**, **`KIESEL`**, **`SCHRAUBE`**, **`ZANGE`**; erscheinen in **Killfeed**, **Bonus-MVP** und **Memory-Core**).
  - Benennung von **Squads** und **Einheiten-/Chip-Konfigurationen** (im KI-Steckbrief bei Export/Import). IST: nur das Commander-Rufzeichen ist editierbar (`ui.js ~493`), der Import liest `squadName` (`ui.js ~2422`).
- **`[PLANNED P5d]` Vollwertige Einbindung `pyro` & `grenadier` in allen UIs (`v1.9-plan6`):**
  - **3D-Live-Galerie (`unitGalleryModal.js`):** wächst von `18` (`2×9`) auf **`20` Modelle (`2×10`)** inkl. Waffen-Sound-Test & voller Detail-Karte.
  - **Werkstatt / Scrap-Shop (`workshopView.js`):** `19` Einheiten (`pyro` T2 `350 Scrap`, `grenadier` T1 `200 Scrap`, `testerMode` schaltet beide frei).
  - **Chip-Editor (`chipEditor.js`):** beide im Dropdown, `DEFAULT_CHIP_CONFIGS` (`19`), 3D-Inspector, `analyzeChipStack` `0` Fehler.
  - **Codex / Feldhandbuch (`fieldManualModal.js` Tab 2):** `19` Einheiten inkl. Konter/Rolle.
  - **Settings (`settingsModal.js`):** neue Toggles für Helm-Trägheit (`v1.9-feel1`) & Solo-Micro-Hitstop (`P5c`).
