# 03_SPEC_GAMEPLAY_POSSESSION.md — KAMPF-LOOP, DROHNE, BALLISTIK, POSSESSION & TAB-VISIER (TACTICAL WARFARE v1.6 IST / v1.7 PLAN)
# Status: AUTORITATIV | Tags: [IMPLEMENTED v1.6] · [PLANNED P2..P5] · [DEFERRED P6/P8] · [NON-GOAL]
# OWNS_FILES: src/gameplay/playerController.js, src/gameplay/possession.js, src/gameplay/weapons.js, src/gameplay/commandPost.js, src/gameplay/sapperSystem.js, src/gameplay/wreckSystem.js, src/gameplay/items.js
# EXPORTS_SOT: DIRECT_COMMANDS, SLOT_TO_TEAM, DRONE_MIN_Y, DRONE_MAX_Y, DRONE_BORDER_MARGIN
# INVARIANTS: KeyJ=Possession | KeyF+1..4=Flanke | AltLeft=FREE_LOOK [P5] | Mörser=Flugzeit-Projektil (kein Sofort-Schaden!) | TAB Solo=0.20x Zeitlupe [P5] | E4=[NON-GOAL]
# TESTS: tests/possessionController.test.js, tests/commandPost.test.js, tests/voxelDdaWeapons.test.js, tests/muzzleOrigins.test.js, tests/sapperWreckGadgets.test.js, tests/keybinds.test.js

*Numeric refs -> `01A` / `01C` | `CommandFrame` -> `00` §8 | KI/Chips -> `04`.*

## 1. CORE COMBAT LOOP, EGO- & DROHNEN-STEUERUNG (`playerController.js`)
### 1.1 `[IMPLEMENTED v1.6]` Ego-Steuerung & Waffenrad
- PointerLock, `WASD` (stufenlos 3D), `Shift` Sprint (gesperrt bei `TOW_CABLE`), `Ctrl` Ducken, `Space` Sprung / Alarm-Sprung, `LMB` Feuern (`Mörser`: gedrückt halten zeigt 3D-Parabel + Aufprallkreis, Loslassen feuert), `RMB` ADS / Laser-Designator / **Sniper-Scope-Zoom** (`sniperScoped`), `R` Nachladen, `E` Interagieren (Hinweis `<2.5m`), **`J` Possession-Uplink**, `B` / Mittelklick Waffen-Auswahl-Rad, Mausrad Waffenwechsel (Ego) bzw. Flughöhe (Drohne).
- Testmodus: `F4` Env-Edit-Modus (Zeit/Wetter bei pausierter Kampf-Sim), `F5` Alle Waffen umschalten (`testAllWeapons`), `Ctrl+E` Arena-Test-Panel.
- Munitions-Regel: Begrenzte Magazin-/Reserve-Munition; bei `0` automatischer Wechsel auf `EMERGENCY_PISTOL` (`5 DMG`, `2.0s` CD).

### 1.2 `[IMPLEMENTED v1.6]` Drohnen-Leitposten (`C` / `K` / HUD-Toggle)
- **Flughöhe**: **`DRONE_MIN_Y=3.0m` bis `DRONE_MAX_Y=50.0m`** (`ArrowUp`/`ArrowDown` **und** Mausrad halten Höhe fix; `DRONE_BORDER_MARGIN=8.0m`).
- **Kampf**: Drohnen-Schüsse starten auf exakter Flughöhe; Drohnen besitzen eine 3D-Hitbox auf Flughöhe und sind abschießbar.
- **Pause/Inspection**: `Space` friert Simulation ein (`simDt=0`), während Drohne weiter flüssig fliegt (`realDt`). Im Pausemodus erkennt `main.js` verbündete Bots im Fadenkreuz (`inspectedBot`).
- **`[PLANNED P2]` #3 Testmodus Pause-Klick -> Jump**: LMB im Testmodus-Pausemodus bei anvisiertem eigenem `inspectedBot` hebt Pause sofort auf, verlässt Drohnen-Modus und führt `switchTo(bot.id, 0, { instant: true })` aus.

### 1.3 `[PLANNED P3..P5]` Steuerung & Pacing-Erweiterungen
- **`[IMPLEMENTED v1.7-P3]` #4 Fahrzeuge drehen vor Fahrt**: `siege_tank`, `light_apc`, `awacs_rover`, `heavy_mortar_walker` drehen erst auf `moveYaw` (Ketten gegenläufig); Vorwärtsfahrt erst ab **`|Δyaw| <= 18°`** (nimmt übertriebene Hektik raus).
- **`[IMPLEMENTED v1.7-P3]` #8 Drohnen-Absturz + Boden-AoE**: Abgeschossene Drohne (`spotter_drone`, `interceptor_drone`, `cargo_drone`) stürzt mit Schwerkraft (`14 m/s²`), Taumel-Rotation & Rauchfahne ab -> Bodenaufprall-Explosion + AoE (**`2.5m` Kern hoher Schaden**, **`5.5m` leichter Streifschaden**).
- **`[PLANNED P4]` #16 Live-Ziel-Fadenkreuz & `B1–B5`**: Leichtgewichtiger Live-Aim-Check entlang Blickstrahl (`prefilterTargets` + `checkLineOfSight`, 0 extra Draw-Calls):
  - Gegner im Visier & `Distanz <= maxRange` (treffbar): Fadenkreuz **rot / sanft pulsierend (`<= 1 Hz`)**.
  - Gegner im Visier & `Distanz > maxRange`: Fadenkreuz **gelb/orange** (`AUSSER REICHWEITE` + Distanz).
  - Nach Schuss: `B1` Hit-Marker (Rot=Hit, Gelb=>maxRange, Blau=Schild, Gold=Krit, Weiß=Miss) | `B2` Spieler-Treffer-Flash (`<=0.10s`!), Shake, Richtungs-Indikator | `B3` Bot-Hit-Flash/Deflect/Funken | `B4` Low-HP `<30%` / Low-Ammo `<25%` (`B5` Events).
- **`[PLANNED P5]` `FREE_LOOK` (`G4`) & Kontext-Radial**: `AltLeft` trennt `cameraYaw` von `bodyYaw` (`J+1..4` / `F+1..4` nutzt `bodyYaw`); kontextsensitives Ping-/Radial-Menü zur Entlastung von `DEFAULT_KEYBINDS_TABLE` (Kritik #11).

## 2. WAFFEN-HANDLING, BALLISTIK & TREFFERZONEN (`weapons.js`)
- **`[IMPLEMENTED v1.6]`**:
  - **Laufmündungs-Ursprung**: Schüsse & Mündungsfeuer starten exakt aus `getBotMuzzleOrigin(bot)` / `computeBotMuzzleOrigin(bot)` (pro Chassis/Turm/Lauf).
  - **Mörser-Ballistik (kein Doppel-Schaden!)**: `fireMortarShot` (`934b5dc`) hat den Sofort-Schaden **vollständig** durch `activeProjectiles` (Flugzeit `>=minFlightSec`, Schwerkraft `9.8`, `windDriftFactor`, `leadTarget`, `visibleArc`, `impactMarker`, `impactWarnSec=0.5s`, `destroysLowWall`) ersetzt!
  - **Turret Aim-Lock**: `siege_tank`, `light_apc`, `heavy_mortar_walker`, `awacs_rover` drehen Turm per `CHASSIS_TURN_RATES` (`1.35..2.2 rad/s`); Schussfreigabe erst ab `< 0.05 rad` (`enforceAimLock`).
  - **Spezial**: `Voxel-DDA`, `WINDOW`-Shatter, `RAILGUN` Piercing + `shieldPenetration:{dome:0.5, aegis:0.25}`, `LASER` `3x Ricochet` (`selfHitOnBounce`), `EMP` Kettenblitz (`MUD`/Regen `3m`, max `2`), `FLAMETHROWER` Kegel + DoT + Eis-Schmelze, `MINIGUN` `1.0s` Spin-Up, `BURST_RIFLE` 3er-Salve, Artillerie-Laser-Designator (`RMB 2s` -> `+25%` Präzision / `+15m` Range), alle 6 Black-Market-Mod-Hooks (`01A` §6.1).
- **`[PLANNED P2]` #15 Wand-Einschusslöcher vs. `CORE_WALL`-Abpraller**: `TILE.WALL`/`LOW_WALL`/`HIGH_WALL`/`CRATE`/Boden/Decke erhalten **immer** Einschusslöcher (kein Standard-Abpraller); **nur `TILE.CORE_WALL` / `reflectsBallistic:true`** reflektiert Standard-Geschosse `1x` (mit Funken, `skipDecal:true`). `LASER` behält `3x Ricochet`.
- **`[PLANNED P5]` `HITZONE_CONFIG` aktivieren (`E1/E2/E3/E5`, OHNE `E4`)**: `head 1.5x (+0.5s Stun; Sniper/Railgun Kill)`, `torso 1.0x`, `legs 0.75x (-30% Slow 3s)`, `arms 0.6x`, `back 1.25x`; `battleScars` max `3`/Bot bei `dmg >= 20` (Entfernung nur Homebase/`FULL_REPAIR`). `E4` (Blutung/Schock) = **`[NON-GOAL]`**.

## 3. 6-SLOT `PossessionController` (`possession.js`)
- **`[IMPLEMENTED v1.6]`**: `playerSlots[0..5]` (`TEAM_BLUE: 0,1`, `TEAM_RED: 2,3`, `TEAM_GOLD: 4,5`), `resetSlots()`, `clearDefeated(slot)`, `setSpectatorMode()`, Besitz-Schutz (`ownerSlot`).
- **Uplink-Timing**: Basis `1.5s`; unter Feuer (`<=2.0s`) `2.5s`; `FORWARD_RELAY` `1.0s`; `UPLINK_BOOSTER` `0.5s`; Abbruch bei jedem Treffer `DMG>0`. Voraussetzung: `LOS` oder `<20m` Funk (`spotter_drone 40m`, `awacs_rover 35m`, Relay unbegrenzt).
- **Tod -> Last-Stand -> Eject / Re-Boot**: `12m F_MARK`, Killcam-Strahl (`2.5s`), `emergencyEject=true` (`0.8s`) oder `1.0s` Re-Boot (`1..6`), Alarm-Sprung (`Space`).
- **Home-Feld Recharge & Return**: Eigene Einheiten im Home-Feld laden `10%/s` HP & Munition und kehren ab **`>= 80%`** HP & Munition automatisch zurück.
- **`[IMPLEMENTED v1.7-P3]` #13 Home-Aufladen bricht bei Beschuss ab**: Wenn `simTime - lastHitAt <= 3.0s` **oder** Gegner in `<= 18m` mit `LOS` -> Aufladen sofort pausieren & aktiv kämpfen (verhindert passives Erschießen im Home-Feld!).
- **`[IMPLEMENTED v1.7-P3]` Entflechtung `possession.js` ↔ `botManager.js`**: Alte autonome P1-KI-Schleife (`updateAutonomousBots`) aus `possession.js` entfernen/überführen -> `possession.js` verantwortet nur Slot-Uplink, Eject/Reboot & Direct-Command-Dispatch; `botManager.js` führt einheitlich KI & Locomotion.
- **`[PLANNED P5]` Post-Switch Uplink-Cooldown (Kritik #9)**: **`6–8s`** Cooldown nach manuellem Possession-Wechsel (ausgenommen `EMERGENCY_EJECT` & `test_mode`), gegen hektisches Bot-Hopping.

## 4. BEFEHLS-HIERARCHIE & DIREKTBEFEHLE (`[IMPLEMENTED v1.6]`)
- **Vorrang-Kette**: `Prio-5-Notfall` > `Direktbefehle` > `Live-Chip-Override (Prio 4.5)` > `Leitposten-Stance` > `Standard-Chips (Prio 4..1)`.
- **Fadenkreuz-Zielwahl (`max 25m`)**: Ist ein eigener Bot anvisiert, geht der Befehl gezielt **nur an diesen Bot**; sonst ans Squad/Cluster.
- **Tasten (v1.6 fix)**: `Q` Warte | `X` Folge mir (**`140°` Halbkreis-Formation**, Schild-Bots vorn/seitlich) | `H` Schütze mich (**`1.0m` Abstand vor Spieler**) | **`F+1..4`** Flanke (L/R/BL/BR) | `G` Rückzug (Home-Feld).
- **`[PLANNED P5]` `G5/G6/G8` Klärung**:
  - **Go-Code vs. Persistenz (`G8`)**: `goCode` (`8.0s` Timeout) = einmaliger **Trigger-Impuls** für Cluster; Direktbefehle (`Q/X/H/F+1..4/G`) bleiben **persistent** bis überschrieben/gelöscht.
  - **`G5/G6`**: `J/F+1..4` setzt Weltkoordinate (nutzt `bodyYaw` bei `FREE_LOOK`); `H` + `1..4` wählt Formation (Halbkreis/Kreis/Linie/Keil), Auto-Rebuild bei `combat:kill`.

## 5. KOMMANDOLEITPOSTEN & `TAB`-TAKTIK-VISIER (`commandPost.js`)
- Relais `HP=600` (`900` Upgrade/2v2/Bastion, `1200` 2v1); `<50%`/EMP -> `1.5s` Latenz; `<25%` -> `IFF_JAMMING (4s)`.
- `commandEnergy`: Max `100` (`130` Upgrade), Regen `8/s` (`10/s` Team, `16/s` Relay, `+10%` Solar, `+30%` Overdrive; `+25%` Kosten `ION_STORM`).
- **`TAB`-Visier**: **IST v1.6**: Solo Hard-Freeze (`0.0x`). **`[PLANNED P5]`**: Solo **`0.20x` Zeitlupe** (Multiplayer/Online bleibt Echtzeit). Aktionen: `Go-Codes (15E)`, `Stance (10E)`, `Waypoint (20E)`, `Direkt-Possession`, `Ghost-Ping (25E)`, `Live-Chip-Override (30E, Prio 4.5, 12s)`, `CARGO_DRONE (45E)`, `RECON_SWEEP (60E)`, `TACTICAL_SKETCH_PEN`, `SMART_PING (Y/Mittelklick)`, Ceasefire.

## 6. 3-WEGE-BERGUNG, ABSCHLEPPSEIL, WRACKS & HACKING (`wreckSystem.js`, `[IMPLEMENTED v1.6]`)
- `CORE_RECOVERY` (3 Wege: KI `A_RECOVER_CORE`, `TAB` 1-Klick, Ego `[E]` `3.0s`), `TOW_CABLE` (`5m`, `-25%` Speed, kein Sprint), Wrack-Ausschlachten (`3.0s`/`1.5s` Magnet, `BOOBY_TRAP_WRECK 120 DMG`), `WRECK_CLEAR` Bulldozer, `VIRUS_INJECTION` (`3.5s`/`2.0s`), `Leech`-Sabotage (`8s`), `NEUTRAL_HARDPOINT` (`4s`), `VIP_UNIT`, `A_OVERLOAD` (`1.5s`, `120 DMG`, `6m`).

## 7. `MOLE_SAPPER` & 4 SEISMISCHE KONTER (`sapperSystem.js`, `[IMPLEMENTED v1.6]`)
- `A_BURROW` (`1.2s`, `18s` CD, `18m`/`26m` Overclock, blockiert durch `WATER`/`CORE_WALL`), `A_PLANT_C4` (`5s`, `180/110 DMG`, `engi` entschärft `2.5s`, `MAG_PULSE_SHIELD 20s CD`), `SEISMIC_THUMPER` (`15m`, `Forced Surface` + `1.5s` Stun), `DEPTH_CHARGE_GRENADE` (`15/110 DMG`), `A_GROUND_SLAM` (`12s` CD, `6m`, `45 DMG`, `4m` KB).

## 8. MATCH-CLOCK, OVERDRIVE, CEASEFIRE & SCHIESSSTAND (`[IMPLEMENTED v1.6]`)
- `TIMELAPSE_MATCH_CLOCK`, `FINAL_PUSH_OVERDRIVE` (letzte `90s`), Tiebreaker (`Punkte -> Relais-HP -> Zerstörter PS -> 60s Sudden Death`), `TACTICAL_CEASEFIRE` (`P`, `2`/Allianz, `3:00` max, `12:00` Cap, `5s` Countdown), `FIRING_RANGE` (`30x30`), `F1`-Live-Spickzettel.
