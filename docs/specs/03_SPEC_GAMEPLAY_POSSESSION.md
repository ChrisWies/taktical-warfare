# 03_SPEC_GAMEPLAY_POSSESSION.md — KAMPF-LOOP, POSSESSION, TAB-VISIER & SPEZIAL-MECHANIKEN (TACTICAL WARFARE v1.4-final)
# Status: AUTORITATIV | Numeric refs -> 01_SPEC_BALANCE_DATA.md | InputFrame -> 00_SPEC_CORE_ARCHITECTURE.md §8

## 1. CORE COMBAT LOOP & EGO CONTROLS (`playerController.js`)
- **Run-Flow**: `Prep (1–2 Min)` -> `Push / Match` (`Startrand -> Extraktion` oder Elimination/Ziel) -> `MVP-Podium + Coach-Tipps + Scrap/XP + Blackbox/Replay + Dispatch-Card`. Dauer: `~5 Min` (Standard) bis `~60 Min` (`XXL`/Survival).
- **Ego-Steuerung**: PointerLock; `WASD` Bewegung (stufenlos 3D @ 60 FPS), `Shift` Sprint (gesperrt bei `TOW_CABLE`), `Ctrl` Ducken, `Space` Sprung / Alarm-Sprung annehmen, `LMB` Feuern, `RMB` ADS / Laser-Designator, `R` Nachladen, `E` Interagieren/Bergen/Abschleppen, `F` Possession-Uplink.
- **Feedback & Cheats**: Hit-Flash `0.52s`; dynamische Streuung (`spread`); `globalSpeedScale >= 1.0`; Dev-Cheats (`godMode`, `infAmmo`, `noclip`, `Ctrl+Alt+C`, `Ctrl+Alt+X`).
- **Munitions-Regel**: Begrenzte Magazin-/Reserve-Munition (ab P1; `ammoMultiplier` per `.arena.json` überschreibbar). Bei `ammo == 0` automatischer Wechsel auf `EMERGENCY_PISTOL` (`5 DMG`, `2.0s` CD) statt Stillstand -> Nachschub über `AMMO_BOX`, Resupply-Punkt, `Mule-Bot` (`A_RESUPPLY_ALLY`) oder `CARGO_DRONE`.

## 2. WAFFEN-HANDLING, PHYSIK & SYNERGIEN (`weapons.js`)
- **Ballistik**: `Voxel-DDA`-Raycast, Abbruch am ersten Blocker, `WINDOW`-Shatter (1. Treffer -> halbe `SILL`), `3x Ricochet` + Preview + Self-Hit (`bounces >= 1`), `RAILGUN` `piercing=true` (`50%` DMG durch `DOME_SHIELD`).
- **Destruktion**: `LOW_WALL` zerstörbar durch `SHOTGUN`/`MORTAR`/`ROCKET_LAUNCHER`/`FRAG`/`TANK_CANNON`/`OVERLOAD`/`AIRSTRIKE` oder überrennbar durch `juggernaut`/`siege_tank` (-> `FLOOR`). `BREACH_WALL` sprengbar durch `MINE_C4`/`ROCKET_LAUNCHER`/`TANK_CANNON`/`OVERLOAD`/`EARTHQUAKE` (`3m` Bresche + `2s` Staub).
- **Spezial-Waffen**: `MINIGUN` (`1.0s` Spin-Up, `-20%` Move beim Feuern); `FLAMETHROWER` (Kegel/DoT, kontert `BUSH` & `BLIZZARD`, `-20%` bei Regen); `EMP` (`3–5s` Stun, Kettenblitz in `MUD`/Starkregen auf bis `2` Nachbarn in `3.0m`, `DOME_SHIELD`-Implosion, löst `IFF_JAMMING` `4.0s` aus).
- **Artillerie-Laser-Designator**: Visiert ein Spieler im Ego-Modus (`scout`, `spotter_drone`, `ghost`) via `RMB` ein Ziel `2.0s` lang an -> verbündete `heavy_mortar_walker` & `siege_tank` (auch vom Teampartner!) erhalten `+25%` Präzision & `+15m` Reichweite.
- **Black Market Mod Hooks**:
  - `MOD_OVERCHARGED_CAPACITOR`: `+20%` Feuerrate, Überhitzung nach `4.0s` Dauerfeuer für `1.5s`.
  - `MOD_CERAMIC_REACTIVE`: Erster Explosiv-Treffer (`ROCKET`/`MORTAR`/`C4`) `-85% DMG` (`1x`/Match).
  - `MOD_WHISPER_SERVOS`: Halbiert `S_SOUND`-Radius selbst bei schweren Units.
  - `MOD_TURBO_INJECTOR`: `+18%` Speed, `-10%` max. Schild.
  - `MOD_SALVAGE_MAGNET`: Wrack-/Kern-Bergung `1.5s` statt `3.0s`, `+25` statt `+15` Scrap.
  - `MOD_SOLAR_HARVESTER`: Tag (ohne Extremsturm) `+2 HP/s` & `+15%` Funk-Regen; Nacht/`SANDSTORM`/`DENSE_FOG`/`BLIZZARD` -> Thermokern `+1 HP/s` im Stillstand.

## 3. 6-SLOT `PossessionController` (`src/gameplay/possession.js`)
- **API**: `getActive(slot)` | `switchTo(botId, slot)` | `update(dt)` | `onBotDeath(bot)` | `command(type, params)` | `exportState()` | `importState(s)`.
- **Slots & Besitz-Schutz**: `playerSlots[0..5]` (`TEAM_BLUE`: `0,1`; `TEAM_RED`: `2,3`; `TEAM_GOLD`: `4,5`). Jede Einheit trägt `team` + `ownerSlot`. Uplink **ausschließlich** in eigene `ownerSlot`-Einheiten (funktioniert bei Bots, Drohnen, Panzern & bemannten `NEUTRAL_HARDPOINTS`).
- **Uplink-Timing**: Basis `1.5s`; unter Feuer (Treffer in letzten `2.0s`) `2.5s`; `FORWARD_RELAY` gehalten `1.0s`; `UPLINK_BOOSTER` aktiv `0.5s` (`10s`); sichtbar als HUD-Balken.
- **Voraussetzung**: Ziel in `LOS` ODER `<20m` Funkreichweite (`spotter_drone` `40m`, `awacs_rover` `35m`, `FORWARD_RELAY` unbegrenzt).
- **Abbruch**: Jeder Treffer (`DMG > 0`) auf die **aktive** Einheit während des Uplinks bricht sofort ab.
- **Tod -> Last-Stand -> Eject / Re-Boot**:
  1. **Last-Stand**: Sterbende aktive Einheit sendet automatisch `F_MARK` auf alle Feinde in `12m` Radius.
  2. **`KILLCAM_SNAPSHOT` (Toggle, Default AN)**: Roter Todesvektor-Strahl (`2.5s`) zeichnet exakte Schusslinie vom Angreifer zum eigenen Wrack.
  3. **Wenn `emergencyEject=true` (Default)**: `EMERGENCY_EJECT` (`eject_whoosh`) katapultiert Kamera steil hoch und rast in **`0.8s`** nahtlos in den nächsten lebenden eigenen Bot.
  4. **Wenn `emergencyEject=false` oder Auswahl**: `1.0s` Re-Boot-Overlay (graues Flackern, `"Re-Boot ... Bot X/Y"`), per `1..6` oder Klick freie Ziel-Wahl (nur `1` Einheit übrig -> sofortige Niederlage).
- **Alarm-Sprung (`autoPossessionAlert`)**: Löst ein Start-/Notfall-Trigger (`C_UNDER_FIRE`/`C_HP_BELOW`/`F_DISTRESS_BEACON`) aus, bietet HUD `[LEERTASTE] Uplink in Cluster X` zum Sofort-Uplink.

## 4. BEFEHLS-HIERARCHIE & 5 DIREKTBEFEHLE
- **Strikte Vorrang-Kette**:
  `Prio-5-Notfall-Chips (HP kritisch / Ammo leer / Overload)` > `Spieler-Direktbefehle (5)` > `Leitposten-Stance (VORSTOSS / SICHERN / HALTEN)` > `Standard-Chips (Prio 4..1)` *(+ `Live-Chip-Override` als Prio `4.5` zwischen Prio 5 und Direktbefehl)*.
- **Verweigerungs-Feedback**: Übersteuert ein Prio-5-Notfall einen manuellen Befehl -> kurzes HUD-/Funk-Feedback am Bot (`"Befehl blockiert: Munition leer / Rückzug!"`).
- **Die 5 Direktbefehle** (Default-Tasten / Legacy -> `01` §11.3; auch im `TAB`-Visier; auf 3 reduzierbar per Option ohne Code-Änderung):
  1. `Warte hier` (`Q` / Legacy `Q`): Bleibt `10s` oder bis Rückwechsel, Sensoren aktiv.
  2. `Folge mir` (`X` / Legacy `E`): Folgt in `5m` Abstand permanent.
  3. `Decke mich` (`H` / Legacy `R`): Sucht Deckung, feuert auf dein Ziel bis tot/Rückwechsel.
  4. `Flanke L/R` (`J+1/2` / Legacy `F+1/2`): Umgeht Ziel seitlich bis tot/Rückwechsel.
  5. `Rückzug` (`G` / Legacy `G`): Zieht sich zur letzten sicheren Deckung zurück.

## 5. KOMMANDOLEITPOSTEN & `TAB`-TAKTIK-VISIER
- **Kommando-Relais**: Unbeweglich am Startrand (`HP=600`; Upgrade `900`; `2v2`/`2v2v2`/`HORDE_BASTION` Team-Relais `900`; `2v1` Solo-Seite `1200`).
  - Störung (`<50% HP` oder `EMP`/`Leech`): **`1.5s` Befehls-Latenz** + HUD-Flackern. `<25% HP`: `IFF_JAMMING` (`4.0s`). Zerstörung: keine aktiven Leitposten-Eingriffe mehr (Cluster laufen autonom weiter).
- **Funk-Energie (`commandEnergy`)**: Max `100` (`130` Upgrade); Regen `8/s` (`10/s` Team `2v2`/`2v2v2`, `16/s` mit `FORWARD_RELAY`, `+10%` `SOLAR_TRICKLE`, `+30%` `FINAL_PUSH_OVERDRIVE`; Kosten `+25%` bei `ION_STORM`).
- **Drohnen-Sensor-Sichtbarkeitsregel (Anti-Stealth)**: Freie Drohnenkamera rendert gegnerische Einheiten, Minen & Fallen **nur**, wenn mindestens `1` eigene Einheit / `spotter_drone` / `awacs_rover` / `SENSOR_PYLON` `LOS` oder Sensor-Kontakt (`S_RADAR`/`S_SOUND`/`ALARM`) hat.
- **Interaktives `TAB`-Taktik-Visier**: Halten von `TAB` in Ego blendet halbtransparentes Taktik-Overlay über Live-Bild ein & entsperrt Mauszeiger (**0s Uplink-Wartezeit**). Direkt-Aktionen:
  1. **`Go-Codes` (`15E`, Tasten `1/2/3`)**: `GO_A`/`GO_B`/`GO_C` oder globaler **Commander-Override ("Alle Züge Go!")**. (`8.0s` Anti-Deadlock-Timeout bei zerstörtem/blockiertem Partner -> `"GO-TIMEOUT -> Solo-Vorstoß"`).
  2. **Cluster-Stance (`10E`)**: `VORSTOSS` | `SICHERN` | `HALTEN`.
  3. **Korridor / Wegpunkt (`20E`)**: `LINKS`/`MITTE`/`RECHTS` oder freier Zwischen-Wegpunkt per Minimap-Klick.
  4. **Direkt-Possession**: Klick auf verbündeten Bot startet Uplink.
  5. **`Geister-Ping` (`25E`)**: Falsches `S_SOUND`-/Radar-Signal für `6.0s` auf gegnerische KI.
  6. **`Live-Chip-Override` (`30E`)**: Injiziert für `12.0s` temporär `A_TAUNT`/`A_FLANK`/`A_COVER`/`A_SMOKE_COVER`/`F_SYNC` auf **Prio `4.5`** (verändert gespeicherte `.bot.json` nicht; Audio: `chip_stamp`).
  7. **`CARGO_DRONE`-Luftpost (`45E`)**: Abruf gekaufter Pakete (`01` §4); Zielkreis zeigt **`windVec`-Abdrift-Pfeil**; Toggle **`LOW_ALTITUDE_DROP`** (`y=2.5m`, Drift `<1m`, abschießbar).
  8. **`RECON_SWEEP` (`60E`)**: Klick-Ziehen einer Scan-Linie -> `recon_jet_flyby`, `25m` Korridor in `3.0s`, deckt alle nicht-eingegrabenen Feinde `5.0s` auf Minimap auf (Gegner hört Überflug).
  9. **`TACTICAL_SKETCH_PEN`**: Rechtsklick-Halten auf Minimap zeichnet freie Pfeile/Kreise (max `20` Pkt/Strich, `6.0s`, `minimap_sketch_tick`, strikt allianzisoliert).
  10. **Team-Verwaltung**: Einzel-Mute für Teampartner + `[BERGEN / ABSCHLEPPEN]` 1-Klick-Zuweisung + Ceasefire-Button.
- **`SMART_PING` (`Y` / Mittelklick; Touchpad=`Y`)**: Kontext-3D-Marker mit Distanz (`smart_ping_chirp`): Rot = Gegner (`"Ziel auf Xm!"`), Blau = Boden/Deckung (`"Hierhin vorrücken!"`), Gelb = Wrack/Kiste (`"Speicherkern / Luftpost sichern!"`).

## 6. 3-WEGE-BERGUNG, ABSCHLEPPSEIL, WRACK-TAKTIKEN & HACKING
- **3-Wege-`CORE_RECOVERY` & `TOW_CABLE`** (`engi`/`mule` für Kern; `light_apc`/`siege_tank`/`mule` für `TOW_CABLE` auf `5m`):
  1. **Weg 1 — KI-Automatik**: Chips `A_RECOVER_CORE` / `A_TOW_ALLY` (`25m` Scan ohne Nahkampfgefahr, ggf. vorher `SMOKE`, `3.0s` laden / einklinken).
  2. **Weg 2 — `TAB`-1-Klick**: Rechtsklick / gelber `SMART_PING` auf Wrack/Lahmgelegten -> `[BERGEN / ABSCHLEPPEN]` weist nächsten freien Supporter zu.
  3. **Weg 3 — Ego `[E]`**: Auf `5m` `[E] SPEICHERKERN BERGEN (3.0s)` bzw. `[E] MAGNET-ABSCHLEPPSEIL EINKLINKEN` (`tow_cable_latch`). Zugphysik: **`-25%` Speed, kein Sprint**. Kern gesichert bei Überleben, `EXTRACTION` oder Abgabe an eigenem `FORWARD_RELAY`/Kommando-Relais.
- **Wrack-Ausschlachten (`A_INTERACT` `3.0s`, `1.5s` Magnet)**: `+50% Ammo & +25% HP` (`6m`) ODER `+15 Scrap` (`+25` Magnet). Auslösung einer `BOOBY_TRAP_WRECK` verursacht `120 DMG`!
- **`WRECK_CLEAR` (Bulldozer)**: `siege_tank` & `juggernaut` schieben schwere Wracks vorwärts physisch aus `3m`-Engpässen.
- **Hacking & Missionen**:
  - `VIRUS_INJECTION`: `scout`/`engi` hackt feindl. `AUTO_TURRET`/`EMP_PYLON` (`3.5s`, `turret_hack_chirp`) -> dauerhafter Teamwechsel; neutrales `AUTO_TURRET` `2.0s`.
  - `Leech`-Sabotage: Dockt an `AUTO_TURRET`/Relais -> `8.0s` Störung/Übernahme.
  - `NEUTRAL_HARDPOINT`: `4.0s` Capture, im Ego bemannbar.
  - `VIP_UNIT`: Befreiung `2.0s`, folgt Retter via `Q` (Warte) / `E` (Folge).
  - `Juggernaut-Overload` (`A_OVERLOAD`): Auch manuell auslösbar (`1.5s` `overload_alarm` -> `120 DMG`, `6m`, Bot -> `Repair-Bay`).

## 7. `MOLE_SAPPER` UNTERGRUND-PHYSIK & 4 SEISMISCHE KONTER (`sapperSystem.js`)
- **`A_BURROW`**: `1.2s` Eingraben (`mole_dig_rumble`), `18s` CD, max `18m` (`26m` Overclock). Untergräbt `LOW_WALL`, `HIGH_WALL`, `DOME_SHIELD`, `INVULNERABLE_GATE` & Minenfelder; **blockiert** durch tiefe `WATER`/Säure-Gräben & `CORE_WALL`. Oberflächliche Erdbrocken- & Staubspur (`1-Draw-Call`) + seismisches Signal für `S_SOUND`/`SENSOR_PYLON`. Auf `>=160x160` automatisch `LOW_PROFILE` (halbe Entdeckungsdistanz).
- **C4-Haftung (`A_PLANT_C4`)**: `5.0s` Timer, lautes `c4_beep_fast` & rotes Blinken (`180 Struktur-DMG` / `110 Splash`). Entschärfbar durch `engi` in `2.5s` (`A_INTERACT`). **`MAG_PULSE_SHIELD`** (`20s` CD) sprengt C4 `3m` vom Rumpf weg (`mag_pulse_snap`).
- **Seismische Konter**:
  - `SEISMIC_THUMPER` (`15m`, `25.0s`, `thumper_pulse`): Erzwingt sofortiges **`Forced Surface`** + `1.5s STUN`.
  - `DEPTH_CHARGE_GRENADE`: Auf Staubspur geworfen -> `15 DMG` Oberfläche, **`110 seismischer Schaden`** unterirdisch + hochschleudern (`depth_charge_boom`).
  - `A_GROUND_SLAM` (`juggernaut`/`siege_tank`, `12s` CD): `6m` Bodenschlag (`ground_slam_thud`), `45 DMG`, `4m` Knockback, bricht C4-Legen ab.

## 8. MATCH-CLOCK, OVERDRIVE, CEASEFIRE & SCHIESSSTAND
- **`TIMELAPSE_MATCH_CLOCK`**: Timer `10..60 Min` (`ENDLOS` nur Survival). Bei `Voller Tag-Nacht-Bogen` skaliert Zeitraffer exakt bis `06:00` Sonnenaufgang.
- **`FINAL_PUSH_OVERDRIVE` (letzte `90s`)**: `overdrive_siren` -> Relais-Punkte `2x`, `commandEnergy` Regen `+30%`. (`2v2v2`: ab `50%` Matchzeit zahlt zentrales `FORWARD_RELAY` `2x`).
- **Tiebreaker bei `00:00`**: 1) Kontrollpunkte -> 2) Kommando-Relais-HP (`%`) -> 3) Zerstörter Gegner-Power-Score -> `60s Sudden Death` (schrumpfende Mittel-Zone).
- **`TACTICAL_CEASEFIRE` (`P` / `TAB`-Button)**: `2` Kontingente pro **Allianz/Team** (je max `3:00 Min`, Gesamt-Limit **`12:00 Min`/Match**). Host friert Simulation auf `dt = 0` (`0%` CPU/GPU); Banner zeigt Anforderer + Restzeit; Fortsetzung nach Ablauf oder `[BEREIT]` aller Spieler erst nach **`5s`-Countdown**.
- **`FIRING_RANGE` Live-Sandbox (`30x30`, `<0.5s` Ladezeit)**: Spawns per Klick (`Zielscheibe`, `Patrouillen-Bot`, `Gepanzerter Turm`, `Tunnelbohrer-Dummy`), Schalter (`Tag/Nacht`, `Sandsturm/Regen`, `Unendlich Munition / CD-Reset`), Live-Chip-Feuer-Anzeige.
- **Dynamischer `KEYBIND_REMAPPER` & `F1`-Live-Overlay**: Halbtransparente Tasten-Übersicht, passt sich automatisch an `EGO` / `DRONE` / `TAB_VISOR` / `SPECTATOR` an und zeigt stets live umbelegte Tasten (`keybindManager.js`).
