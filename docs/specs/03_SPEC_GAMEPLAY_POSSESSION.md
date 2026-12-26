# 03_SPEC_GAMEPLAY_POSSESSION.md — KAMPF-LOOP, DROHNE, BALLISTIK, POSSESSION & TAB-VISIER
# TACTICAL WARFARE v1.7-phase4 (b4391ac) IST / v1.8 Zero-Loss Spec
# Status: AUTORITATIV | Tags: [IMPLEMENTED v1.6/v1.7-P2..P4] · [OPEN DEBT] · [PLANNED P5] · [DEFERRED P8] · [NON-GOAL]
# OWNS_FILES: src/gameplay/playerController.js, src/gameplay/possession.js, src/gameplay/weapons.js, src/gameplay/commandPost.js, src/gameplay/sapperSystem.js, src/gameplay/wreckSystem.js, src/gameplay/items.js
# EXPORTS_SOT: DIRECT_COMMANDS, SLOT_TO_TEAM, DRONE_MIN_Y, DRONE_MAX_Y, DRONE_BORDER_MARGIN
# INVARIANTS: KeyJ=Possession | KeyF+1..4=Flanke | KeyH+1..4=Formationen [P5] | AltLeft=FREE_LOOK [P5] | Mörser=Flugzeit-Projektil | TAB Solo=0.20x Zeitlupe [P5] | E4=[NON-GOAL] | Drohne=Anti-Stealth-Regel
# TESTS: tests/possessionController.test.js, tests/commandPost.test.js, tests/voxelDdaWeapons.test.js, tests/muzzleOrigins.test.js, tests/sapperWreckGadgets.test.js, tests/keybinds.test.js, tests/phase4VisualFeedback.test.js, tests/phase4RegressionFixes.test.js

*Numeric refs -> `01A` / `01C` | `CommandFrame` -> `00` §8 | KI/Chips -> `04`.*

## 1. CORE COMBAT LOOP, EGO- & DROHNEN-STEUERUNG (`playerController.js`)
### 1.1 `[IMPLEMENTED v1.6]` Run-Flow, Ego-Steuerung & Waffenrad
- **Run-Flow**: `Prep (1–2 Min)` -> `Push / Match` (`Startrand -> Extraktion` oder Elimination/Ziel) -> `MVP-Podium + Coach-Tipps + Scrap/XP + Blackbox/Replay + Dispatch-Card`. Dauer: `~5 Min` (Standard) bis `~60 Min` (`XXL`/Survival).
- **Ego-Steuerung**: PointerLock; `WASD` (stufenlos 3D @ 60 FPS), `Shift` Sprint (gesperrt bei `TOW_CABLE`), `Ctrl` Ducken, `Space` Sprung / Alarm-Sprung annehmen, `LMB` Feuern (`Mörser`: gedrückt halten zeigt 3D-Parabel + Aufprallkreis, Loslassen feuert), `RMB` ADS / Laser-Designator / **Sniper-Scope-Zoom** (`sniperScoped`, `SCOPED_WEAPON_CONFIG`: `SNIPER_RIFLE` `2.5–6.0x` Default `3.6x` `baseFov 20`, `RAILGUN` `2.0–5.0x` Default `3.0x` `baseFov 24`, `BURST_RIFLE` `2.0–4.0x` Default `2.6x` `baseFov 28` + Mausrad-Zoom), `R` Nachladen (`weapon_reload_start`/`weapon_reload_done`/`weapon_ready` `[IMPLEMENTED v1.7-P4]`), `E` Interagieren/Bergen/Abschleppen (Hinweis `<2.5m`), **`J` Possession-Uplink**, `B` / Mittelklick Waffen-Auswahl-Rad, Mausrad Waffenwechsel (Ego) bzw. Flughöhe (Drohne) bzw. Scope-Zoom (im Scope).
- **Feedback & Cheats**: Hit-Flash (P4 Epilepsie-Cap `<=0.10s`, historisch `0.52s`); dynamische Streuung (`spread`); `globalSpeedScale >= 1.0`; Dev-Cheats (`godMode`, `infAmmo`, `noclip`, `Ctrl+Alt+C`, `Ctrl+Alt+X`).
- **Testmodus**: `F4` Env-Edit-Modus (Zeit/Wetter bei pausierter Kampf-Sim), `F5` Alle Waffen umschalten (`testAllWeapons`), `Ctrl+E` Arena-Test-Panel.
- **Munitions-Regel**: Begrenzte Magazin-/Reserve-Munition (`ammoMultiplier` per `.arena.json` überschreibbar). **`[IMPLEMENTED v1.9-p2a]` `#24` Auto-Reload:** Bei `mag <= 0` und `reserve > 0` startet automatisch das Nachladen für **Spieler und alle KI-Bots (inkl. `scout`)** (`fireWeapon` + `maybeAutoReload` in `updateBotWeapons` + proaktiv in `botManager.js`, ohne `aiFireCd`-Verlust; `weapon_reload_start`/`weapon_reload_done` nur für Spieler); manuelles `[R]` lädt weiterhin auch Teilmagazine nach. Erst bei `mag == 0` **und** `reserve == 0` automatischer Wechsel auf `EMERGENCY_PISTOL` (`5 DMG`, `2.0s` CD) -> Nachschub über `AMMO_BOX`, Resupply-Punkt, `Mule-Bot` (`A_RESUPPLY_ALLY`) oder `CARGO_DRONE`.

### 1.2 `[IMPLEMENTED v1.6/P2/v1.9-p2a]` Drohnen-Leitposten (`C` / `K` / HUD-Toggle)
- **Flughöhe**: **`DRONE_MIN_Y=3.0m` bis `DRONE_MAX_Y=50.0m`** (`ArrowUp`/`ArrowDown` **und** Mausrad halten Höhe fix; `DRONE_BORDER_MARGIN=8.0m`).
- **P2-Fix (`interceptor_drone`)**: `interceptor_drone` & `flightAltitude > 0` in `isDroneBot()` (`playerController.js`) + `isDrone`-Checks (`botManager.js`) aufgenommen -> Drohne fliegt & sieht auf Kampfhöhe.
- **Kampf**: Drohnen-Schüsse starten auf exakter Flughöhe; Drohnen besitzen eine 3D-Hitbox auf Flughöhe und sind abschießbar.
- **Pause/Inspection**: `Space` friert Simulation ein (`simDt=0`), während Drohne weiter flüssig fliegt (`realDt`). Im Drohnen-Modus erkennt `main.js` verbündete Bots im Fadenkreuz (`inspectedBot`) laufend **und** pausiert.
- **`[IMPLEMENTED v1.7-P2 / v1.9-p2a]` `#3`/`#6` Drohnen-LMB-Direktsprung (alle Modi, laufend & pausiert):** Ursprünglich nur Testmodus-Pause (`v1.7-P2` `#3`, `[SUPERSEDED by v1.9-p2a]`). Jetzt in **jedem Spielmodus** (laufend **und** pausiert): `pickDroneAimedOwnBot()` (`coneTan=0.042`, `maxDist=160m`, unterstützt Bodenbots & fliegende eigene Drohnen, bevorzugt direkte Treffer/Zentrum) + `worldRenderer.getCameraRay()` / `getPointerRay()`; LMB hebt Pause/Freeze sofort auf, verlässt Drohnen-Modus via `setDroneMode(false, { targetBotId })` (leert `fire`-Input gegen Fehlschuss), wechselt instant in den anvisierten eigenen Bot & setzt den Kampf fort (`combatHud.js`: `LMB: BOT ÜBERNEHMEN · SPACE: PAUSE`, `inspectedBot`: `[LMB] ÜBERNEHMEN`).

### 1.3 `[IMPLEMENTED v1.7-P3/P4 & Stufe 3]` & `[PLANNED P5]` Steuerung & Pacing-Erweiterungen
- **`[IMPLEMENTED v1.7-P3 / Stufe 3]` #4 Fahrzeuge drehen vor Fahrt**: `siege_tank`, `light_apc`, `awacs_rover`, `heavy_mortar_walker` drehen erst auf `moveYaw` (Ketten gegenläufig; in `src/gameplay/botManager.js`). Verbindliche Stufen-Werte (User-Entscheidung Stufe 3): **`TURN_FULL_SPEED_RAD = 22°`** (Vollspeed), **`TURN_CREEP_MAX_RAD = 45°`** (**`0.35x` Kriechkurve**), **`> 45°` Drehen auf der Stelle (`0.0x`)** *(frühere Doku-Angabe `|Δyaw| <= 18°` = `[SUPERSEDED]`)*.
- **`[IMPLEMENTED v1.7-P3 / Stufe 3]` #8 Drohnen-Absturz + Boden-AoE**: Abgeschossene Drohne (`spotter_drone`, `interceptor_drone`, `cargo_drone`, `CARGO_DRONE`) stürzt mit Schwerkraft (`14 m/s²`), Taumel-Rotation & Rauchfahne ab -> Bodenaufprall-Explosion + AoE (**`2.5m` Kern `55 DMG`**, **`5.5m` Streifschaden `18 DMG`**). Stufe 3: `crashingDrones` in `bootstrap()`-Scope gehoben, in `loadArenaById`/`abortBattle`/`clearTeamBots` geleert, Wrack-Erzeugung (`wreckSystem.createWreckFromBot`) erst am Bodenaufprall `(cd.x, cd.z)`, aktiver Spieler wird via `notifyIfActivePlayerDamaged` benachrichtigt.
- **`[IMPLEMENTED v1.7-P4 / Stufe 3]` #16 Live-Ziel-Fadenkreuz & `B1–B5`**: Leichtgewichtiger Live-Aim-Check entlang Blickstrahl (`weapons.checkLineOfSight` + Fallback `hasSimpleVoxelLos` mit `blocksLos`, 0 extra Draw-Calls):
  - Gegner im Visier & `Distanz <= maxRange` (treffbar): Fadenkreuz **rot / sanft pulsierend (`<= 1 Hz`)**.
  - Gegner im Visier & `Distanz > maxRange`: Fadenkreuz **gelb/orange** (`AUSSER REICHWEITE` + Distanz).
  - Nach Schuss: `B1` Hit-Marker (Rot=Hit, Gelb=`>maxRange`, Blau=Schild, Gold=Krit, Weiß=Miss) | `B2` Spieler-Treffer-Flash (**`<=0.10s`!**), Shake, Richtungs-Indikator (live verdrahtet für KI-, Mörser-, Item- & Drohnen-Absturz-Treffer via `notifyDamaged`) | `B3` Bot-Hit-Flash/Deflect/Funken | `B4` Low-HP `<30%` / Low-Ammo `<25%` | `B5` Events `combat:hit`/`combat:miss`/`player:hit` (`[IMPLEMENTED Stufe 3]` live emittiert in `eventBus.js`, `weapons.js`, `playerController.js`).
- **`[PLANNED P5]` `FREE_LOOK` (`G4`) & Kontext-Radial (`Kritik #11`)**: `AltLeft` trennt `cameraYaw` von `bodyYaw` (Kopf dreht, Körper bleibt; `F+1..4` / `H+1..4` nutzt `bodyYaw`); kontextsensitives Ping-/Radial-Menü entlastet `DEFAULT_KEYBINDS_TABLE` (im Tutorial priorisiert).

## 2. WAFFEN-HANDLING, BALLISTIK, SYNERGIEN & TREFFERZONEN (`weapons.js`)
- **`[IMPLEMENTED v1.6]`**:
  - **Laufmündungs-Ursprung**: Schüsse & Mündungsfeuer starten exakt aus `getBotMuzzleOrigin(bot)` / `computeBotMuzzleOrigin(bot)`.
  - **Mörser-Ballistik (kein Doppel-Schaden, `R1`/`Kritik #17`)**: `fireMortarShot` (`934b5dc`) hat Sofort-Schaden **vollständig** durch `activeProjectiles` ersetzt (Flugzeit `>=minFlightSec`, Schwerkraft `9.8`, `windDriftFactor`, `leadTarget`, `visibleArc`, `impactMarker`, `impactWarnSec=1.2s` *(früher `0.5s` `[SUPERSEDED by v1.9-p1c]`)*, `destroysLowWall`). **`[IMPLEMENTED v1.9-p2a]` `#23` Spieler-Mörser-Zielbegrenzung:** `isPointInsidePlayableArena()`, `getMortarSurfaceY()` & `clampMortarTargetToArena()` halten Vorschau-Zielkreis (`lastMortarPreviewImpact`), Streuung & Wind-Drift strikt innerhalb der Rechteck-/Hex-Arena (`hexVoidMask` ausgeschlossen, kein Schweben in der Luft); Hausdächer (`TILE.CEILING`/`ceilingMask`) sind von außen treffbar (`y=3.0`, `blockedByObstacle=false`), Schüsse über Häuser bleiben frei, Schüsse von **unter** einer Decke bleiben `blockedByObstacle=true`.
  - **`[IMPLEMENTED v1.9-p1c]` `ghost`-Schulter-Anschlag & `juggernaut`-Spin-Signale**: `weapons.js` setzt `firingVisualTimer` (`0.28s`) sowie für `ghost` `sniperHoldTimer` (`0.35s`) und zählt beide in `updateBotWeapons()` herunter (MINIGUN-DPS unverändert: `12 DMG`, `16/s`, `1` Pellet); `botManager.js` legt bei `ghost` vor dem Schuss weich an (`aiFireCd <= 0.35` -> `sniperAiming = true`, Schussfreigabe ab `sniperAimPrep >= 0.26s`, danach Absenken); `playerController.js` setzt `bot.sniperAiming` (`isAds`/`sniperScopeActive`/`sniperHoldTimer`) und `bot.isSpinningUp` (`spinUpSec > 0`).
  - **Turret Aim-Lock**: `siege_tank`, `light_apc`, `heavy_mortar_walker`, `awacs_rover` drehen Turm per `CHASSIS_TURN_RATES` (`1.35..2.2 rad/s`); Schussfreigabe erst ab `< 0.05 rad` (`enforceAimLock`).
  - **Destruktion**: `LOW_WALL` zerstörbar durch `SHOTGUN`/`MORTAR`/`ROCKET_LAUNCHER`/`FRAG`/`TANK_CANNON`/`OVERLOAD`/`AIRSTRIKE` oder überrennbar durch `juggernaut`/`siege_tank` (-> `FLOOR`). `BREACH_WALL` sprengbar durch `MINE_C4`/`ROCKET_LAUNCHER`/`TANK_CANNON`/`OVERLOAD`/`EARTHQUAKE` (`3m` Bresche + `2s` Staub).
  - **Spezial-Waffen**: `Voxel-DDA`, `WINDOW`-Shatter, `RAILGUN` Piercing + `shieldPenetration:{dome:0.5, aegis:0.25}`, `LASER` `3x Ricochet` (`selfHitOnBounce`), `EMP` (`3–5s` Stun, Kettenblitz `MUD`/Regen `3m` max `2`, `DOME_SHIELD`-Implosion, `IFF_JAMMING 4.0s`), `FLAMETHROWER` Kegel + DoT + Eis-Schmelze (`-20%` bei Regen), `MINIGUN` (`1.0s` Spin-Up, `-20%` Move), `BURST_RIFLE` 3er-Salve, `HEAVY_MORTAR` Deploy-Reichweite über **`resolveMortarDeploy()` / `deploy.rangeMultiplier = 1.9`** (`50m -> 95m`, generisch `40m -> 76m`; ersetzt nichtexistentes `deploy?.rangeBonus`, `[IMPLEMENTED Stufe 3]`), Artillerie-Laser-Designator (`RMB 2s` durch `scout`/`spotter_drone`/`ghost` -> `+25%` Präzision / `+15m` Range für `heavy_mortar_walker`/`siege_tank`).
  - **Black Market Mod Hooks (alle 6, `01A` §6.1)**: `MOD_OVERCHARGED_CAPACITOR`, `MOD_CERAMIC_REACTIVE`, `MOD_WHISPER_SERVOS`, `MOD_TURBO_INJECTOR`, `MOD_SALVAGE_MAGNET`, `MOD_SOLAR_HARVESTER`.
- **`[IMPLEMENTED v1.7-P2]` #15 Wand-Einschusslöcher vs. `CORE_WALL`-Abpraller**: `TILE.WALL`/`LOW_WALL`/`HIGH_WALL`/`CRATE`/Boden/Decke erhalten **immer** Einschusslöcher (kein Standard-Abpraller); **nur `TILE.CORE_WALL` / `reflectsBallistic:true`** reflektiert Standard-Geschosse `1x` (mit Funken, `skipDecal:true`). `LASER` behält `3x` Ricochet.
- **`[IMPLEMENTED v1.7-P4]` / `[PLANNED P5]` `A5` Mörser-Granaten & `A8` Einschlag-Blitz**:
  - P4 liefert sichtbare, drehende 3D-Granaten mit kleiner Rauchspur.
  - **`[PLANNED P5]` `A5` (`MORTAR_PROJECTILE_VISUAL`)**: `3` klar unterscheidbare Granat-Typen (**Standard / Schwer / Leucht**) + Einschlag-Flash (`<=0.10s`).
  - **`[PLANNED P5]` `A8` Einschlag-Blitz**: Lichtblitz, `2–4` Blitze, Nah-Flash, Schockwelle (bestehender Pool, strikt **`<=0.10s`** Epilepsie-Cap!).
- **`[PLANNED P5]` `HITZONE_CONFIG` aktivieren (`E1/E2/E3/E5`, OHNE `E4`)**: `enabled=true`, `head 1.5x (+0.5s Stun; Sniper/Railgun Kill)`, `torso 1.0x`, `legs 0.75x (-30% Slow 3s)`, `arms 0.6x`, `back 1.25x`; `battleScars` max `3`/Bot bei `dmg >= 20` (Entfernung nur Homebase/`FULL_REPAIR`). `E4` (Blutung/Schock) = **`[NON-GOAL]`** (`Kritik #14`).
- **`[DEFERRED P8]` `K3` Lean/Peek um Ecken**: Schulter zeigen an `EMBRASURE`/`LOW_WALL`; Konflikt mit `Aegis`-Frontschild (`110°`) explizit prüfen (`R12`).

## 3. 6-SLOT `PossessionController` (`src/gameplay/possession.js`)
- **API (Zero-Loss):** `getActive(slot)` | `switchTo(botId, slot)` | `update(dt)` | `onBotDeath(bot)` | `command(type, params)` | `resetSlots()` | `clearDefeated(slot)` | `setSpectatorMode(flag, slot)` | `isSpectating(slot)` | `getActiveBotIds()` | `getFormationState(slot)` | `exportState()` | `importState(s)`.
- **Slots & Besitz-Schutz (`[IMPLEMENTED v1.6]`)**: `playerSlots[0..5]` (`TEAM_BLUE: 0,1`, `TEAM_RED: 2,3`, `TEAM_GOLD: 4,5`). Jede Einheit trägt `team` + `ownerSlot`. Uplink **ausschließlich** in eigene `ownerSlot`-Einheiten (Bots, Drohnen, Panzer & bemannte `NEUTRAL_HARDPOINTS`).
- **Uplink-Timing**: Basis `1.5s`; unter Feuer (Treffer in letzten `2.0s`) `2.5s`; `FORWARD_RELAY` gehalten `1.0s`; `UPLINK_BOOSTER` aktiv `0.5s` (`10s`); sichtbar als HUD-Balken.
- **Voraussetzung**: Ziel in `LOS` ODER `<20m` Funkreichweite (`spotter_drone 40m`, `awacs_rover 35m`, `FORWARD_RELAY` unbegrenzt).
- **Abbruch**: Jeder Treffer (`DMG > 0`) auf die **aktive** Einheit während des Uplinks bricht sofort ab.
- **Tod -> Last-Stand -> Eject / Re-Boot**:
  1. **Last-Stand**: Sterbende aktive Einheit sendet automatisch `F_MARK` auf alle Feinde in `12m` Radius.
  2. **`KILLCAM_SNAPSHOT` (Toggle, Default AN)**: Roter Todesvektor-Strahl (`2.5s`) zeichnet exakte Schusslinie vom Angreifer zum eigenen Wrack.
  3. **`emergencyEject=true` (Default)**: `EMERGENCY_EJECT` (`eject_whoosh`) katapultiert Kamera steil hoch und rast in **`0.8s`** nahtlos in den nächsten lebenden eigenen Bot.
  4. **`emergencyEject=false` oder Auswahl**: `1.0s` Re-Boot-Overlay (graues Flackern, `"Re-Boot ... Bot X/Y"`), per `1..6` oder Klick freie Ziel-Wahl (nur `1` Einheit übrig -> sofortige Niederlage).
- **Alarm-Sprung (`autoPossessionAlert`)**: Löst ein Start-/Notfall-Trigger (`C_UNDER_FIRE`/`C_HP_BELOW`/`F_DISTRESS_BEACON`) aus, bietet HUD `[LEERTASTE] Uplink in Cluster X` zum Sofort-Uplink.
- **Home-Feld Recharge & Return (`[IMPLEMENTED v1.7-P3 / Stufe 3]` #13)**: Eigene Einheiten im Home-Feld laden `10%/s` HP & Munition und kehren ab `>= 80%` automatisch zurück. Bei Beschuss (`simTime - (lastHitAt ?? lastHitTime) <= 3.0s`) **oder** Gegner in `<= 18m` mit `LOS` wird **ausschließlich** das passive Home-Aufladen (`bot.isRechargingAtHome`) abgebrochen — manuelles `RETREAT` (`cmd?.type === 'RETREAT'`) und Prio-5-Notfallrückzug bleiben intakt!
- **`[IMPLEMENTED Stufe 3]` Entflechtung `possession.js` ↔ `botManager.js` (`DEBT-POSS`)**: `updateAutonomousBots(dt)`, `stepAutonomousMove()` und Kollisions-/Turn-Helfer wurden vollständig aus `src/gameplay/possession.js` (1534 -> 690 Zeilen) entfernt und in `src/gameplay/botManager.js` als einzigen KI-/Locomotion-Owner überführt. `possession.js` behält ausschließlich 6-Slot-Uplink/Switch/Cancel/Eject/Reboot/Killcam/Alarm-Jump/Direct-Command-State & Formations-State.
- **`[PLANNED P5]` Post-Switch Uplink-Cooldown (`Kritik #9`)**: **`6–8s`** Cooldown nach manuellem Possession-Wechsel (ausgenommen `EMERGENCY_EJECT` & `test_mode`), gegen hektisches Bot-Hopping.
- **`[PLANNED P5]` Anti-Autobattler-Designregel (`Kritik #10`)**: Chip-KI erledigt solide Basis-Taktik, aber kreative/riskante Manöver (Präzisionsschüsse, C4, Flanken, rechtzeitiger Rückzug) müssen durch manuelles `Possession`-Eingreifen **spürbar effektiver** sein.

## 4. BEFEHLS-HIERARCHIE, 5 DIREKTBEFEHLE & FORMATIONEN
- **Strikte Vorrang-Kette**: `Prio-5-Notfall-Chips (HP kritisch / Ammo leer / Overload)` > `Spieler-Direktbefehle (5)` > `Live-Chip-Override (Prio 4.5, 12.0s)` > `Leitposten-Stance (VORSTOSS / SICHERN / HALTEN)` > `Standard-Chips (Prio 4..1)`.
- **Verweigerungs-Feedback (Zero-Loss)**: Übersteuert ein Prio-5-Notfall einen manuellen Befehl -> kurzes HUD-/Funk-Feedback am Bot (`"Befehl blockiert: Munition leer / Rückzug!"`).
- **Optionale Vereinfachung**: Die 5 Direktbefehle sind per Option auf 3 reduzierbar (ohne Code-Änderung).
- **Fadenkreuz-Zielwahl (`max 25m`)**: Ist ein eigener Bot anvisiert, gehen Befehle gezielt **nur an diesen Bot**; sonst ans Squad/Cluster.
- **Die 5 Direktbefehle (`v1.6` live / Legacy -> `01C` §5)**:
  1. `Warte hier` (`Q` / Legacy `Q`): Bleibt `10s` oder bis Rückwechsel, Sensoren aktiv.
  2. `Folge mir` (`X` / Legacy `E`): Folgt in `5m` Abstand permanent (**`140°` Halbkreis-Formation**, Schild-Bots vorn/seitlich).
  3. `Decke mich` (`H` / Legacy `R`): Sucht Deckung (`1.0m` vor Spieler / nahe Deckung), feuert auf dein Ziel bis tot/Rückwechsel.
  4. `Flanke L/R` (**`F+1..4`** / Legacy `F+1..4`): Umgeht Ziel seitlich (L/R/BL/BR) bis tot/Rückwechsel.
  5. `Rückzug` (`G` / Legacy `G`): Zieht sich zur letzten sicheren Deckung / Home-Feld zurück.
- **`[PLANNED P5]` `G5/G6/G8` Klärung (Konflikt `F+1..4` vs. `H+1..4` gelöst!):**
  - **Go-Code vs. Persistenz (`G8`, `Kritik #20`, `R11`)**: `goCode` (`8.0s` Timeout) = einmaliger **Trigger-Impuls** für Cluster; Direktbefehle (`Q/X/H/F+1..4/G`) bleiben **persistent** bis neuer Befehl.
  - **Formation-Lock (`G5`)**: Setzt **Weltkoordinate** (nicht blickrelativ; nutzt `bodyYaw` bei `FREE_LOOK`); `H` fixiert; `X` bleibt beweglich; `H+0` / `J+0` oder erneuter Tastendruck löst auf.
  - **Formationen (`G6` + P5-Zusatz) auf `KeyH + Digit1..4`** *(damit `KeyF + Digit1..4` konfliktfrei Flanke bleibt!)*: `H` = Halbkreis, `H+1..4` = Kreis / Linie / Keil / Halbrund-Squad (**Toggle**: gleiche Taste löst Formation wieder auf), Auto-Rebuild bei `combat:kill`, kompakter Formations-Radar-Ring (`~72×72px`).

## 5. KOMMANDOLEITPOSTEN & `TAB`-TAKTIK-VISIER (`commandPost.js`)
- **Kommando-Relais**: Unbeweglich am Startrand (`HP=600`; Upgrade `900`; `2v2`/`2v2v2`/`HORDE_BASTION` Team-Relais `900`; `2v1` Solo-Seite `1200`). Störung (`<50% HP` oder `EMP`/`Leech`): **`1.5s` Befehls-Latenz** + HUD-Flackern. `<25% HP`: `IFF_JAMMING (4.0s)`. Zerstörung: keine aktiven Leitposten-Eingriffe mehr (Cluster laufen autonom weiter).
- **Funk-Energie (`commandEnergy`)**: Max `100` (`130` Upgrade); Regen `8/s` (`10/s` Team `2v2`/`2v2v2`, `16/s` mit `FORWARD_RELAY`, `+10%` `SOLAR_TRICKLE`, `+30%` `FINAL_PUSH_OVERDRIVE`; Kosten `+25%` bei `ION_STORM`).
- **Drohnen-Sensor-Sichtbarkeitsregel (Anti-Stealth, Zero-Loss):** Freie Drohnenkamera rendert gegnerische Einheiten, Minen & Fallen **nur**, wenn mindestens `1` eigene Einheit / `spotter_drone` / `awacs_rover` / `SENSOR_PYLON` `LOS` oder Sensor-Kontakt (`S_RADAR`/`S_SOUND`/`ALARM`) hat.
- **Interaktives `TAB`-Taktik-Visier**: Halten von `TAB` in Ego blendet halbtransparentes Taktik-Overlay über Live-Bild ein & entsperrt Mauszeiger (**0s Uplink-Wartezeit**). **Solo-Zeitfluss**: IST v1.6 = `0.0x` Hard-Freeze | **`[PLANNED P5]`** = **`0.20x` Zeitlupe** (Multiplayer/Online bleibt Echtzeit). **Alle 10 Direkt-Aktionen:**
  1. **`Go-Codes` (`15E`, Tasten `1/2/3`)**: `GO_A`/`GO_B`/`GO_C` oder globaler **Commander-Override („Alle Züge Go!“)**. (`8.0s` Anti-Deadlock-Timeout -> `„GO-TIMEOUT -> Solo-Vorstoß“`.)
  2. **Cluster-Stance (`10E`)**: `VORSTOSS` | `SICHERN` | `HALTEN`.
  3. **Korridor / Wegpunkt (`20E`)**: `LINKS`/`MITTE`/`RECHTS` oder freier Zwischen-Wegpunkt per Minimap-Klick.
  4. **Direkt-Possession**: Klick auf verbündeten Bot startet Uplink.
  5. **`Geister-Ping` (`25E`)**: Falsches `S_SOUND`-/Radar-Signal für `6.0s` auf gegnerische KI.
  6. **`Live-Chip-Override` (`30E`)**: Injiziert für `12.0s` temporär `A_TAUNT`/`A_FLANK`/`A_COVER`/`A_SMOKE_COVER`/`F_SYNC` auf **Prio `4.5`** (verändert `.bot.json` nicht; Audio: `chip_stamp`).
  7. **`CARGO_DRONE`-Luftpost (`45E`)**: Abruf gekaufter Pakete (`01A` §5); Zielkreis zeigt **`windVec`-Abdrift-Pfeil**; Toggle **`LOW_ALTITUDE_DROP`** (`y=2.5m`, Drift `<1m`, abschießbar).
  8. **`RECON_SWEEP` (`60E`)**: Klick-Ziehen einer Scan-Linie -> `recon_jet_flyby`, `25m` Korridor in `3.0s`, deckt alle nicht-eingegrabenen Feinde `5.0s` auf Minimap auf (Gegner hört Überflug).
  9. **`TACTICAL_SKETCH_PEN`**: Rechtsklick-Halten auf Minimap zeichnet freie Pfeile/Kreise (max `20` Pkt/Strich, `6.0s`, `minimap_sketch_tick`, strikt allianzisoliert).
  10. **Team-Verwaltung**: Einzel-Mute für Teampartner + `[BERGEN / ABSCHLEPPEN]` 1-Klick-Zuweisung + Ceasefire-Button.
  - **`[PLANNED P5]` `K8` TAB-Trupp-Wahl**: Auswahl von Anzahl `1–5` Einheiten + Formation direkt im `TAB`-Visier.
- **`SMART_PING` (`Y` / Mittelklick; Touchpad=`Y`)**: Kontext-3D-Marker mit Distanz (`smart_ping_chirp`): **Rot** = Gegner (`"Ziel auf Xm!"`), **Blau** = Boden/Deckung (`"Hierhin vorrücken!"`), **Gelb** = Wrack/Kiste (`"Speicherkern / Luftpost sichern!"`).

## 6. 3-WEGE-BERGUNG, ABSCHLEPPSEIL, WRACK-TAKTIKEN & HACKING (`wreckSystem.js`, `[IMPLEMENTED v1.6]`)
- **3-Wege-`CORE_RECOVERY` & `TOW_CABLE`** (`engi`/`mule` für Kern; `light_apc`/`siege_tank`/`mule` für `TOW_CABLE` auf `5m`):
  1. **Weg 1 — KI-Automatik**: Chips `A_RECOVER_CORE` / `A_TOW_ALLY` (`25m` Scan ohne Nahkampfgefahr, ggf. vorher `SMOKE`, `3.0s` laden / einklinken).
  2. **Weg 2 — `TAB`-1-Klick**: Rechtsklick / gelber `SMART_PING` auf Wrack/Lahmgelegten -> `[BERGEN / ABSCHLEPPEN]` weist nächsten freien Supporter zu.
  3. **Weg 3 — Ego `[E]`**: Auf `5m` `[E] SPEICHERKERN BERGEN (3.0s)` bzw. `[E] MAGNET-ABSCHLEPPSEIL EINKLINKEN` (`tow_cable_latch`). Zugphysik: **`-25%` Speed, kein Sprint**. Kern gesichert bei Überleben, `EXTRACTION` oder Abgabe an eigenem `FORWARD_RELAY`/Kommando-Relais.
- **Wrack-Ausschlachten (`A_INTERACT` `3.0s`, `1.5s` Magnet)**: `+50% Ammo & +25% HP` (`6m`) ODER `+15 Scrap` (`+25` Magnet). Auslösung einer `BOOBY_TRAP_WRECK` verursacht `120 DMG`!
- **`WRECK_CLEAR` (Bulldozer)**: `siege_tank` & `juggernaut` schieben schwere Wracks vorwärts physisch aus `3m`-Engpässen.
- **Hacking & Missionen**: `VIRUS_INJECTION` (`scout`/`engi` hackt feindl. `AUTO_TURRET`/`EMP_PYLON` `3.5s`, `turret_hack_chirp`; neutrales `AUTO_TURRET` `2.0s`); `Leech`-Sabotage (`8.0s`); `NEUTRAL_HARDPOINT` (`4.0s`, im Ego bemannbar); `VIP_UNIT` (Befreiung `2.0s`, folgt Retter via `Q`/`E`); `Juggernaut-Overload` (`A_OVERLOAD`, auch manuell: `1.5s` `overload_alarm` -> `120 DMG`, `6m`, Bot -> `Repair-Bay`).

## 7. `MOLE_SAPPER` UNTERGRUND-PHYSIK & 4 SEISMISCHE KONTER (`sapperSystem.js`, `[IMPLEMENTED v1.6]`)
- **`A_BURROW`**: `1.2s` Eingraben (`mole_dig_rumble`), `18s` CD, max `18m` (`26m` Overclock). Untergräbt `LOW_WALL`, `HIGH_WALL`, `DOME_SHIELD`, `INVULNERABLE_GATE` & Minenfelder; **blockiert** durch tiefe `WATER`/Säure-Gräben & `CORE_WALL`. Oberflächliche Erdbrocken- & Staubspur (`1-Draw-Call`) + seismisches Signal für `S_SOUND`/`SENSOR_PYLON`. Auf **`>=160x160` automatisch `LOW_PROFILE`** (halbe Entdeckungsdistanz).
- **C4-Haftung (`A_PLANT_C4`)**: `5.0s` Timer, lautes `c4_beep_fast` & rotes Blinken (`180 Struktur-DMG` / `110 Splash`). Entschärfbar durch `engi` in `2.5s` (`A_INTERACT`). **`MAG_PULSE_SHIELD`** (`20s` CD) sprengt C4 `3m` vom Rumpf weg (`mag_pulse_snap`).
- **Seismische Konter**: `SEISMIC_THUMPER` (`15m`, `25.0s`, `thumper_pulse`, **`Forced Surface`** + `1.5s STUN`) | `DEPTH_CHARGE_GRENADE` (`15 DMG` oben / **`110 DMG`** unterirdisch + hochschleudern, `depth_charge_boom`) | `A_GROUND_SLAM` (`juggernaut`/`siege_tank`, `12s` CD, `6m`, `ground_slam_thud`, `45 DMG`, `4m` KB, bricht C4-Legen ab).

## 8. MATCH-CLOCK, OVERDRIVE, CEASEFIRE, KILLSTREAK & SCHIESSSTAND
- **`TIMELAPSE_MATCH_CLOCK`**: Timer `10..60 Min` (`ENDLOS` nur Survival). Bei `Voller Tag-Nacht-Bogen` skaliert Zeitraffer exakt bis `06:00` Sonnenaufgang.
- **`FINAL_PUSH_OVERDRIVE` (letzte `90s`)**: `overdrive_siren` -> Relais-Punkte `2x`, `commandEnergy` Regen `+30%`. (**`2v2v2`**: ab `50%` Matchzeit zahlt zentrales `FORWARD_RELAY` `2x`.)
- **Tiebreaker bei `00:00`**: 1) Kontrollpunkte -> 2) Kommando-Relais-HP (`%`) -> 3) Zerstörter Gegner-Power-Score -> `60s Sudden Death` (schrumpfende Mittel-Zone).
- **`TACTICAL_CEASEFIRE` (`P` / `TAB`-Button)**: `2` Kontingente pro **Allianz/Team** (je max `3:00 Min`, Gesamt-Limit **`12:00 Min`/Match**). Host friert Simulation auf `dt = 0` (`0%` CPU/GPU); Banner zeigt Anforderer + Restzeit; Fortsetzung nach Ablauf oder `[BEREIT]` aller Spieler erst nach **`5s`-Countdown**.
- **`FIRING_RANGE` Live-Sandbox (`30x30`, `<0.5s` Ladezeit)**: Spawns per Klick (`Zielscheibe`, `Patrouillen-Bot`, `Gepanzerter Turm`, `Tunnelbohrer-Dummy`), Schalter (`Tag/Nacht`, `Sandsturm/Regen`, `Unendlich Munition / CD-Reset`), Live-Chip-Feuer-Anzeige.
- **`[DEFERRED P8]` `K2` Killstreak-Belohnungen**: `5 Kills -> gratis RECON_SWEEP` (nutzt bestehendes `AIR_EVENTS`, darf **nicht** mit `commandEnergy` kollidieren, `R12`).
- **Dynamischer `KEYBIND_REMAPPER` & `F1`-Live-Overlay**: Halbtransparente Tasten-Übersicht, passt sich automatisch an `EGO` / `DRONE` / `TAB_VISOR` / `SPECTATOR` an und zeigt live umbelegte Tasten (`keybindManager.js`).
