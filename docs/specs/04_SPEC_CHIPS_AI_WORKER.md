# 04_SPEC_CHIPS_AI_WORKER.md — CHIP-EVALUATOR, WEB WORKER, 2D-BFS & CLUSTER-KI
# TACTICAL WARFARE v1.9-ui IST / v1.9-plan6 Zero-Loss Spec
# Status: AUTORITATIV | Tags: [IMPLEMENTED v1.6/v1.7-P1..P3/P5a] · [PLANNED v1.9-dbg/P5b/P5c/P5d] · [DEFERRED P6/P8]
# OWNS_FILES: src/gameplay/chipEvaluatorCore.js, src/gameplay/botManager.js, src/gameplay/aiWorker.js
# EXPORTS_SOT: evaluateUnitChips, evaluateCondition, findPath2DBFS, buildSectorGraph, isChipAllowedForChassis, checkOverclockSynergy, AI_DOCTRINES, CLUSTER_TEMPLATES
# INVARIANTS: 4 staggered Gruppen (0.2s, 0.6s Hysterese) | Worker >=30 Einheiten | >=1.0m Oberflächenabstand + +1.1m Panzerrohr | S_OPTIMAL_RANGE != maxRange | mapRevision invalidiert Worker-Intents [P1]
# TESTS: tests/chipsAiWorker.test.js, tests/arenaFramingAndBotAi.test.js, tests/tacticalBatchFixes.test.js, tests/phase1DeterminismAndParity.test.js, tests/phase4RegressionFixes.test.js, tests/debugCapture.test.js [PLANNED v1.9-dbg]

*Chip-Tabelle (62 IDs) & Live-`DEFAULT_CHIP_CONFIGS` (17 Chassis @ `b4391ac`; Ziel `19` in `P5d`: `+pyro`, `+grenadier`) -> `01B_SPEC_CHIPS_AI_DATA.md`.*

## 1. CHIP-EVALUATOR (`botManager.js` / `aiWorker.js`, `[IMPLEMENTED v1.6]`)
- **Tick & Anti-Oszillation**: `4` staggered Gruppen (max `25` Bots/Gruppe); pro `0.2s`-Tick evaluiert `1` Gruppe. Auswertung **`Prio 5 -> 1`** (Ausnahme: aktiver `Live-Chip-Override` injiziert temporäres `overrideChipSlot` auf **`Prio 4.5`** für `12.0s`). Erster Chip mit erfüllten Bedingungen feuert, niedrigere werden übersprungen. **`0.6s` Hysterese** verhindert Zustand-Flattern (`R8`).
- **Prioritäts-Stufen**: `5`=Überleben/Ammo leer/`OVERLOAD` | `4`=akute Bedrohung | `3`=Mission/`SWITCH`+`GATE` | `2`=Support/Nachschub/Bergung | `1`=Erkundung.
- **Struktur-Regel**: Bedingungen (`C_*`, gelb) hängen als Tags **unter** Aktionskarten (`A_*`, grün) oder Funkkarten (`F_*`, violett). Keine Variablen, keine Schleifen, keine Verschachtelung, kein Freitext, **keine Echtzeit-Änderung im Kampf** (Ausnahme: temporärer `Live-Chip-Override`).
- **Fehler-Diagnostik (Chip-Editor & Live-Debug)**: `!` (`NEVER_FIRED`, gelb: nie gefeuert) | `!!` (`ALWAYS_FIRED`, rot: feuert ständig) | `?` (`COND_NEVER_TRUE`, grau: Bedingung nie erfüllt) | `↓` (`SHADOWED`, blauer Pfeil: überschattet von höherer Prio) | `X` (`UNREACHABLE`, rotes `X`: Ziel unerreichbar).
- **v1.6 KI-Erweiterungen (Main-Thread & seit P1 Worker-Parität)**: `computeLeadTargetPos` (Mörser-Vorhalt mit Flugzeit, `G3`), `weaponMaxRange` -> `holdFire` (kein Blindfeuer über `maxRange`), `AIM_DELAY_BY_WEAPON`, `envSpeedMult`/`isSlippery` (Wetter/Eis/Wind), `enforceUnitSpacing` (**`>=1.0m`** Oberflächenabstand + **`+1.1m`** Rohr-Clearance für `siege_tank` & `light_apc`).

## 2. VERHALTENS-SEMANTIK (ALLE 62 CHIPS — VOLLSTÄNDIGE ZERO-LOSS-SEMANTIK)
*Volle Parameter/Preise/Tooltips -> `01B` §1. Verbindliche Ausführungs- & Restriktions-Regeln:*
- **Sensoren (15)**:
  - `S_RADAR`: `effectiveSightRange`-unabhängig; durch `ION_STORM -30%`; durch `DECOY_BEACON` täuschbar.
  - `S_LOS`: `Voxel-DDA` mit Prefilter.
  - `S_HP` / `S_AMMO`: `0` Pkt, füttern `C_*`.
  - `S_THREAT`: aggregiert Feind-DPS in Radius.
  - `S_COVER`: sucht nächstes `LOW_WALL`/Wrack, hinter dem der Feindwinkel abgewandt ist.
  - `S_OBJECTIVE`: `EXTRACTION`/`PEDESTAL`/`GATE`/`FORWARD_RELAY`/Resupply.
  - `S_ALLY`: Filter Ammo/HP.
  - `S_SOUND`: `15m` ohne LOS; kontert `BUSH`; hört `A_BURROW`/`Ghost-Ping`/`DECOY_BEACON`.
  - `S_DANGER_ZONE`: Minen, Granaten, `AIRSTRIKE`-Streifen, `THERMAL_VENT`, `SINKHOLE_MUD`, `[PLANNED P5b]` Panzer-Überrollgefahr `<4m`, `[PLANNED P5d]` `pyro`-Brandlache.
  - `S_ROLE`: `front`/`mid`/`back`/`flank` aus Cluster.
  - `S_CHOKEPOINT`: `<3m` Durchgang.
  - `S_OPTIMAL_RANGE`: Waffen-`optimalRange` (**NICHT** `maxRange`! `R2`).
  - `S_CROWD_COUNT`: `>=N` Feinde.
  - `S_SUPPRESSED`: Cluster unter `SPERRFEUER`.
- **Aktionen (26) & Klassen-Sperren (`CHIP_CLASS_RESTRICTIONS` / `CHIP_FORBIDDEN_CLASSES`)**:
  - *Allgemein*: `A_MOVE` (via `2D-BFS`), `A_FIRE` (`Einzelschuss`/`Salve`/`Sperrfeuer`), `A_WAIT` (`3/5/10s`), `A_COVER`, `A_PEEK` (`1/2s`), `A_INTERACT` (`2..4s` Kanal), `A_RETREAT` (`5/10m`), `A_FLANK` (`links`/`rechts` `10m`), `A_MINE` (**NICHT `mine_dog`**), `A_GRENADE`, `A_TAUNT` (`5s` Aggro), `A_SMOKE_COVER` (Rauch genau *zwischen* sich und stärkstem sichtbaren Feind).
  - *Klassen-exklusiv*: `A_SHIELD` (`aegis` only) | `A_HEAL` (`engi`/Repair-Kit) | `A_RESUPPLY_ALLY` (`mule` only) | `A_PLACE_MINE` (`mine_dog` only, 3 Minen -> Resupply) | `A_OVERLOAD` (`juggernaut` mit Kit only, `1.5s` Warnung) | `A_TOW_OR_ESCORT` (`engi` folgt Panzer `3m`, `<80% -> A_HEAL`) | `A_DOME_SHIELD` (`aegis`/`engi`/`mule` mit Gadget) | `A_BURROW`/`A_PLANT_C4`/`A_BURROW_MINE`/`A_SAPPER_DETONATE` (`mole_sapper` only) | `A_GROUND_SLAM` (`juggernaut`/`siege_tank` only) | `A_RECOVER_CORE` (`engi`/`mule`, `25m` Scan, ggf. Rauch -> `3s` Bergung) | `A_TOW_ALLY` (`light_apc`/`siege_tank`/`mule`, `<15% HP` in `25m`).
  - *Geplant `[PLANNED P5]` `G1`*: **`rangeOverride: true`**-Flag auf Chips erlaubt explizites Überschreiben der `RANGE_KEEPING_BASE`-Distanz.
  - *Geplant `[DEFERRED P6]` `F1`*: **`A_DUCK`** (Sniper/Infanterie duckt sich hinter Deckung) + **`C_DUCKING`** (Bedingung: geduckt).
- **Bedingungen (15)**: `C_HP_BELOW`, `C_HP_ABOVE`, `C_NO_LOS`, `C_HAS_LOS`, `C_ENEMY_NEAR`, `C_NO_ENEMY`, `C_AMMO_LOW`, `C_AMMO_EMPTY` (`0` Pkt), `C_TARGET_MARKED`, `C_ALLY_DOWN`, `C_IN_COVER`, `C_UNDER_FIRE` (`2.0s` Fenster), `C_SHIELD_ACTIVE` (eigenes Schild/`DOME_SHIELD <4m`), `C_LOW_VISIBILITY` (`effectiveSightRange < 25m`), `C_UNDERGROUND_NEAR` (seismischer Radius um grabenden `mole_sapper`).
- **Funk (6)**: `F_REPORT`, `F_REQUEST` (`1x/10s`, weckt `Mule`/`Engi`), `F_MARK` (teamweit, `spotter_drone` auto), `F_SYNC` (wartet auf Freund in `10m`), `F_DISTRESS_BEACON` (priorisierter Notruf + HUD-`Alarm-Sprung`), `F_REQUEST_SUPPLY` (bei `<20%` Ammo/HP Rauchsignal -> Auto-`CARGO_DRONE` falls gekauft).
- **`[CODE-IST STATUS Stufe 3]` Laufzeit-Ausführung vs. Intent-Only (`botManager.js`)**:
  - **Direkt im Tick ausgeführt**: `A_MOVE` (via `2D-BFS`/`stepAutonomousMove`), `A_WAIT`, `A_RETREAT`, `A_FIRE` (inkl. deploy-aware `resolveMortarDeploy` / `resolveWeaponEffectiveRanges`), `A_SHIELD`, `A_HEAL`, `A_RESUPPLY_ALLY`, `F_MARK`, sowie seit Stufe 3 **`A_OVERLOAD`** (`juggernaut`, `1.5s` `overload_alarm` -> `120 DMG` `6m`, bricht `BREACH_WALL`/`LOW_WALL`/`GATE`, `sentToRepairBay = true`, `hp = 0`).
  - **`[IMPLEMENTED P5a]` Autonome Laufzeit-Executoren (`src/gameplay/botChipExecutors.js`, `P5A-CHIP-EXEC`, `23` IDs in `EXECUTOR_CHIP_IDS`):** `main.js` übergibt `sapperSystem` & `wreckSystem` neben `itemsSystem` an `botManager.update()`. Verdrahtet deterministisch (`simRng`, `0` `Math.random`) die Ausführungslogik für: `A_COVER`, `A_PEEK` (`PEEK_CONFIG`), `A_INTERACT`, `A_FLANK`-Finish, `A_MINE`, `A_GRENADE`, `A_TAUNT`, `A_SMOKE_COVER`, `A_PLACE_MINE`, `A_TOW_OR_ESCORT`, `A_DOME_SHIELD`, `A_BURROW`, `A_PLANT_C4`, `A_BURROW_MINE`, `A_SAPPER_DETONATE` (verkürzt `c4.timerSec`), `A_GROUND_SLAM` (delegiert ohne Doppel-DMG an `sapperSystem.executeGroundSlam`), `A_RECOVER_CORE`, `A_TOW_ALLY`, `F_REPORT`, `F_REQUEST`, `F_SYNC`, `F_DISTRESS_BEACON`, `F_REQUEST_SUPPLY`. *(Funk-Chips emittieren `CORE_EVENTS.COMMAND_QUICK_CHAT`; strikter Module Interface Contract.)*

## 3. `Chip-Overclock`, `[ACE-RESERVE-SLOT]` & `0-PUNKTE-UMWELT-REFLEX` (`[IMPLEMENTED v1.6]`)
- **`Chip-Overclock`**: Erfüllt Chip-Belegung eine Rollen-Synergie (`01B` §2), erscheint goldenes Synergie-Zahnrad (`+10%` Spezialisierungs-Bonus; Lizenz `300 Scrap`).
- **`[ACE-RESERVE-SLOT]`**: Der `+1` freie Bonus-Chip-Punkt eines `3-Sterne-Ace` wird im Editor separat markiert. Bei Import auf Rekruten (`Rang < 3`) oder in streng gespiegelten Liga-Matches wird **nur** dieser Slot automatisch deaktiviert (restliches Squad bleibt 100% gültig).
- **`0-Punkte-Umwelt-Reflex`**: `AUTO_TACTICAL` (Default: `scout`/`ghost` Licht nachts aus, Panzer an; bei `SANDSTORM`/`DENSE_FOG` Fernkämpfer auf Sichtweite vorrücken) | `AGGRESSIVE_LIGHTS` (immer an) | `STEALTH_DARK` (nachts immer aus).
- **`effectiveSightRange`-Formel**: `baseSight * timeOfDayFactor * weatherFactor * nightOpticsFactor`, lokal aufgehoben/überschrieben durch `FLARE_GRENADE` (`18m`), `ILLUMINATION_MORTAR` (`30m`), `FLARE_DROP` (`25m`), Scheinwerfer (`25m` eigen / `60m` sichtbar), `SMOKE` (`0m` durch Wolke), `TILE.JAMMER` (`10m` Drohnen-Block), `AWACS-Rover` (`45m` Radar-Blips durch Wände/Nebel).

## 4. `aiWorker.js` — WEB WORKER PROTOKOL, PARITÄT & `mapRevision` (`[IMPLEMENTED v1.7-P1]`)
- **Aktivierung**: Automatisch bei `activeUnits >= workerThreshold (30)` (`MODE.MASS_WARFARE` `50v50`, große `200x200`-Schlachten).
- **Zero-Freeze-Architektur**: Main-Thread behält Three.js Rendering & `inputRouter`; Worker hält Nav-Grid-Kopie, Chip-Stapel & Cluster-Graph.
- **Compact Message Schema (TypedArrays / Transferables, Zero-Loss):**
  - `Main -> Worker` (`INIT_MAP`): `gridUint8`, `width`, `height`, `hexMask`, `sectorGraph`, `mapRevision`.
  - `Main -> Worker` (`TICK_BATCH`, `groupIndex 0..3`): Compact `Float32Array` Snapshot (`UNIT_SNAPSHOT_STRIDE=9`: `id, team, x, z, yaw, hpRatio, ammoRatio, statusBits, sightRange`) + dynamic hazards (`smoke`/`acid`/`mud`/`flares`/`thumpers`/`burrowTrails`) + `clusterOrders` + `timeOfDay`/`weather`.
  - `Worker -> Main` (`MAP_READY`): bestätigt `mapRevision`.
  - `Worker -> Main` (`BATCH_INTENTS`): `{ unitId, moveX, moveZ, targetId, fireMode, chipFiredIdx, chipErrCode, actionCmd, radioEvent }` + debug log rows (nur in Testarena/Live-Debug) + `mapRevision`.
- **Strikte Fallback-Sicherheit**: Bei Worker-Init-Error -> synchroner In-Thread-Staggered-Tick (selbe Evaluierungs-Logik).
- **Echte Worker-Sync-Parität & `mapRevision` (`7e17dc4`, `Kritik #5`, `R7`)**:
  - Geteiltes reines Modul **`src/gameplay/chipEvaluatorCore.js`** (schlanke Imports: nur `chipsConfig.js`, `unitsConfig.js`, `weaponsRegistry.js` — kein `balanceConfig.js`, kein UI/Audio/Three.js).
  - `botManager.js` & `aiWorker.js` nutzen identisches `evaluateUnitFullIntent()` (`resolveActionGoal`, `computeEnvironmentalReflexState`, `computeLeadTargetPos`, `overclockBonus`, `weaponMaxRange`/`holdFire`, `aimDelay`, `activeChipLabel`) & `applyEvaluatedIntent()`.
  - `notifyTileChanged` / `notifyLowWallFlattened` inkrementiert `mapRevision++`, leert `lastIntents`, rebuildet den Sektor-Graph und verwirft verspätete Worker-Batches (`staleBatchesDiscarded++`).
- **`[PLANNED v1.9-dbg]` `DEBUG-CAPTURE` Detail-Variante & `STUCK`-Hook (`05B` §10):**
  - `evaluateCondition` (`chipEvaluatorCore.js:124`) liefert im IST nur einen Bool. Für den Flugschreiber entsteht eine Detail-Variante **`{ result, value, threshold }`** mit **voller Parität zwischen Hauptprogramm und `aiWorker.js`** (`MASS_WARFARE`). Mitgeschrieben wird **ausschließlich** für Einheiten im Debug-Kreis (außerhalb Zero-Cost). **Paritätstest in `tests/debugCapture.test.js` Pflicht.**
  - Der vorhandene Stuck-Detector (`botManager.js ~1447`) wird an das `STUCK`-Event von `debugCapture.js` angebunden (nur für Einheiten im Kreis).

## 5. HIERARCHISCHE `2D-BFS`, ARCHETYP-TILE-NUTZUNG, STAU & MÖRSER-DISTANZ
- **Zwei-Stufen-BFS (`[IMPLEMENTED v1.6]`)**:
  - Distanz `<= 40m` (oder Karten `<120x120`): direktes Tile-`2D-BFS` (`4`/8-Nachbarn, kostengewichtet für `MUD`/`BUSH`).
  - XXL (`160x160`–`200x200`, Distanz `> 40m`): Grobes `16x16`-Sektor-Knoten-BFS -> Ziel-Portal -> feines Tile-`2D-BFS` nur lokal im `25m`-Umkreis.
- **Fahrzeug-Freiraum & Indoor-Avoidance**: `light_apc`, `siege_tank`, `awacs_rover`, `heavy_mortar_walker` fordern min. `3m` korridorbreite Pfade; zerstörte/überrannte `LOW_WALL` aktualisieren Sektor-Knoten sofort als `FLOOR`. **`[IMPLEMENTED v1.7-P3]`**: `aiWorker.js` (`directBFS`) & `botManager.js` (`indoorMask` aus `arena.ceilingMask`) routen `siege_tank`, `light_apc`, `heavy_mortar_walker` & `mortar` bevorzugt außen um überdachte Häuser/Innenräume herum (Fallback falls Ziel selbst drinnen liegt).
- **Bewegungs-Hygiene (Zero-Loss)**: `rank yield` (Bots weichen sich seitlich aus), `0.8s` Stuck-Timer (Rekalkulation + leichtes Ausweichen), `0.6–0.9s` Aim-Delay, `<30% HP` Funken.
- **Archetyp-Tile-Nutzung (Zero-Loss aus Upload `04` §5)**:
  - `scout`: meidet `BUSH`, rennt geradeaus.
  - `hunter`: sucht `LOW_WALL`, peekt, wechselt.
  - `aegis`: nutzt `EMBRASURE` + Deckung, `<40%` ins `BUSH`.
  - `ghost`: Backline + `BUSH`, `>15m` Abstand.
  - `juggernaut` / `siege_tank`: walzen `LOW_WALL` platt, schieben Wracks via `WRECK_CLEAR`, meiden enge Gassen.
  - `spotter_drone`: `y=4m` über `LOW_WALL`, meidet Anti-Air / MG / `JAMMER`.
  - Alle Bots mit `S_OBJECTIVE` + `A_INTERACT` schalten `SWITCH`/`GATE`.
- **`[IMPLEMENTED v1.7-P3 / v1.9-p2b / P5a]` #7 Bot-Stau & `G9` Tür-Engpass**: Netto-Fortschritt zum Ziel **nach Separation** messen (`netProgress < 0.15m` über `0.5s`); bei Stau dynamischer Flanken-Umweg / neue `2D-BFS`-Route mit erhöhten Kosten auf belegten Nachbarzellen. **`[IMPLEMENTED P5a]` `G9` Doorway-Audit:** `isDoorwayCell(x, z)` + `ANTI_AUTOBATTLER_CONFIG.aiDoorwayYieldSec = 1.2` (`K8` Turm-Tür bleibt `[DEFERRED P8]`).
- **`[IMPLEMENTED v1.7-P3]` #11 Echter Kollisionsradius & Ecken-Entkeilung**: Echter `CHASSIS_STATS[id].radius` statt `0.26m`-Clamp + 8-Punkt-Check + Herausdrücken entlang Wandnormale + BFS-Rebuild.
- **`[IMPLEMENTED v1.7-P3]` #12 Mörser-Distanzband**: `mortar` / `heavy_mortar_walker` halten `[minRange + 2.0m, maxRange - 3.0m]` (bei `< minRange`: Rückzug/Seitenschritt falls begehbar, sonst Rücken zur Wand & Sekundärwaffe).
- **`[IMPLEMENTED b4391ac]` Pfadglättung (`src/gameplay/aiWorker.js`)**: `isSegmentClearForCorridor()` (`:117`) und `smoothGridPath()` (`:144`, `:276`) glätten BFS-Pfade korridor- und innenraumfrei (`avoidIndoor`, `indoorMask`).
- **`[IMPLEMENTED Stufe 3]` Einheitlicher KI-Owner (`DEBT-POSS`)**: `updateAutonomousBots(dt)` wurde vollständig aus `src/gameplay/possession.js` entfernt. **`src/gameplay/botManager.js`** ist alleiniger Owner von KI, Zielscan, Mörser-Distanzband, Home-Recharge (Bug-#13-Fix), `A_OVERLOAD`, direkten Befehlen, Formationen, Fahrzeug-Drehwinkel (`22°`/`45°`/`0.35x`) und Locomotion.
- **`[IMPLEMENTED P5a]` `RANGE_KEEPING_BASE`-Rest (`G1/G2`, `Kritik #18`) & `K4` Search & Secure**: Baut auf `[IMPLEMENTED v1.9-p2b]` `ENGAGEMENT_RANGE_CONFIG` (`#29`) auf: Ring `[ringMin, ringMax]` (`ringMinMarginM=1.5`, `ringMaxMarginM=1.5`) mit **`±1.5m` Hysterese-Totband** (`deadbandHalfM=1.5`, `rangeOverride:true` überschreibt Engagement-Stopp; Melee `CLUB`/`FLAMETHROWER` ausgenommen; **`S_OPTIMAL_RANGE` bleibt strikt auf `optimalRange * 0.85`**). `K4`: Bots sichern nach Gefecht (`C_NO_ENEMY`) `nearestWreckPos ?? nearestLootPos ?? objectivePos`; `WEAPON_RANGE_CONFIG.applyToBots = true`.
- **`[IMPLEMENTED v1.9-p2b]` `#29` Kampf-Abstands-Haltung / `ENGAGEMENT_RANGE_CONFIG` (`G1/G2`-Kern vorgezogen aus P5 -> `v1.9-p2b`):** `resolveEngagementRange(unit, wDef, rowSensors)` ersetzt das hartcodierte `nearestEnemyDist > 3.5` *(ehem. `chipEvaluatorCore.js:417,424`)* (`A_MOVE`/`A_SHIELD`/Default; Worker-Sync-Parität über `holdingEngagementRange`). Fernkampf-Bots stoppen (`hold: true`), sobald ein Ziel mit `hasLos && hasClearFireLine` innerhalb `engageStopDist` liegt, und rücken erst wieder nach bei `> engageResumeDist` (**`+2.5m` Hysterese** bzw. Ziel-Prozentsatz) oder verlorenem `LOS`. Explizite Overrides (`A_FLANK`, `A_RETREAT`, `A_COVER`, `S_OBJECTIVE` bei fehlendem Feind oder `>= 32m`, `S_OPTIMAL_RANGE`, Spieler-Direktbefehle) bleiben vorrangig:
  - **`ghost` (Sniper):** Stopp `min(maxRange * 0.90, 34m)` (min `18m`) · Nachrücken `> maxRange * 0.96` oder `!hasLos`
  - **`mortar` / `heavy_mortar_walker`:** hält Band `[minRange + 2m, maxRange - 3m]`
  - **Standard-Fernkämpfer (`scout`, `hunter`, `engi`, `awacs_rover`, `mule`):** Stopp `maxRange * 0.82` · Nachrücken `> maxRange * 0.94` oder `!hasLos`
  - **Schild-Front (`aegis`):** Stopp `7–10m` (`min(maxRange * 0.55, 10m)`, min `6.5m`) · Nachrücken `> 12m` oder `!hasLos`
  - **Schwerer Sturm (`juggernaut`):** Stopp `9–12m` (`MINIGUN`; `7–8m` `FLAMETHROWER`) · Nachrücken `> 14m` (`> 9.5m` Flamer) oder `!hasLos`
  - **Panzer (`siege_tank`, `light_apc`):** Stopp `14–20m` (`maxRange * 0.65`, min `12m`) · Nachrücken `> maxRange * 0.85` oder `!hasLos`
  - **Drohnen (`spotter_drone`, `interceptor_drone`):** Stopp `14–20m` auf Flughöhe · Nachrücken `> maxRange * 0.92` oder `!hasLos`
  - **Nahkampf-Spezialisten (`leech`, `mine_dog`, `mole_sapper`):** `3.5–5.5m` (respektiert `rA + rB + 1.0m` Separation) — **`[PLANNED P5b]` ersetzt (`[SUPERSEDED by v1.9-plan6]`):**
    - **`leech`**: neues Profil **`support_emp`** mit **`14–18 m`** (nutzt EMP-Reichweite `26 m`, statt bis auf `5 m` vorzulaufen).
    - **`mine_dog`**: **`10–12 m`**, nur zum Minenlegen nah ran.
    - **`mole_sapper`**: an der Oberfläche **`8–10 m`**.
    - **`aegis`** bleibt gewollt bei **`6.5–10 m`**.
  - **`[PLANNED P5b]` Friendly-Fire-Blockade (`Seitschritt`):** Steht ein Verbündeter **`> 0.6 s`** in der Schusslinie → **`Seitschritt 2–3 m`**, statt stehen zu bleiben.
  - **`[PLANNED P5b / P5d]` Pflicht-Abstandstest:** Automatisierter Laufzeit-Test gegen eine Abstandstabelle über alle Chassis (**`17` in `P5b`**, datengetrieben **`19` inkl. `pyro` & `grenadier` in `P5d`**), damit keine Abstandsregressionen mehr auftreten.
  - **`[PLANNED P5d]` Neue Profile `pyro` & `grenadier`:** `pyro` übernimmt **`6.5–8.0 m`** (`heavy_assault_flamer` von `juggernaut` `[SUPERSEDED by v1.9-plan6]` bzw. auf `pyro` übertragen); `grenadier` hält **`18–24 m`** (`min 5 m`).
- **`[IMPLEMENTED v1.9-p2b]` `#5` Engstellen-Ausweichmanöver, `blockedCells` & globale Stuck-/Umweg-Erkennung:** `getUnitYieldPriority()` (`siege_tank 10 > light_apc 9 > heavy_mortar_walker 8 > juggernaut 7 > awacs_rover 6 > aegis 5 (+2 mit aktivem Schild) > standard 3 > light 2`) + `findCorridorYieldSpot()` lösen Gegenverkehr in engen Gängen (`isCorridorTight`); `directBFS` unterstützt `blockedCells` (`collectNearbyBlockedCells`, Fallback ohne Blockierung); `navigateToGoal()` routet **alle** Bot-Aktionen (inkl. `RETREAT`, `FOLLOW`, `FLANK_*`, `COVER_ME`, Mörser-Band, Patrouille & `siege_tank` aus/in Home-Zone); 3-stufiger Fenster-Stuck-Detektor (`0.55s`, `<0.22m`: Tier 1 Replan + Wall-Nudge, Tier 2 Umweg `±60°/±90°/±120°/180°`, Tier 3 weiter Umweg + `_relaxedVehicleNav`).
- **`[IMPLEMENTED v1.9-p2b]` `#7` KI-Dauerfeuer (Option A) & `#19` `A_SHIELD`-Skip:** `AI_AUTOFIRE_CONFIG` lässt KI-`SMG`/`MG`/`MINIGUN`/`COAX_MG`/`FLAMETHROWER`/`AUTO_CANNON` bei freier `LOS` kontinuierlich mit moderater Streuung (`spreadByWeapon` + `movingSpreadBonus` + `suppressSpreadBonus`) bis Magazinende/Auto-Reload feuern (`einzelschuss` ausgenommen). Ist der Ägis-Schild gebrochen (`aegisShieldBroken` / `aegisShieldHp <= 0`), überspringt `evaluateUnitChips()` `A_SHIELD` sofort (auch innerhalb der `0.6s`-Hysterese!) und `botManager.js` verhindert Reaktivierung bis zur Regeneration (`updateAegisShieldRecharge`).
- **`[IMPLEMENTED v1.9-p2b]` `#28` Crowd-Separation & Geschwindigkeits-Cap:** `enforceUnitSpacing(allBots, dt)` und `stepAutonomousMove` nutzen `dt`-skalierten, massengewichteten Push (`pushTotal = Math.min(pushLimit, overlap) * wA/wB`, `A_WAIT` `+2.5` Masse, aktiver Ägis-Schild `+1.5` Masse), `corridorMinGapM: 0.45` nur bei engen Gängen + min. 1 Nicht-Fahrzeug, rechten Tangentialfluss (`0.45`), harten Schritt-Deckel (`<= 1.15×` Chassis-Speed) & signierte `forwardSpeed`-Projektion (`playerController.js:applySoftBotSeparation` ebenfalls `dt`-skaliert).
- **`[DEFERRED P6]` Skalierung (`Kritik #8`)**: `4x4m` Spatial Hash Grid (`>300` Einheiten ersetzt $O(N^2)$) + A*-Heuristik im Sektor-/Feingrid (`>350x350`).

## 6. MULTI-CLUSTER-CHOREOGRAFIE (`1x/s` EVAL, `<0.05ms`, Zero-Loss)
- **Limits**: `3` Cluster (`solo_std`, `squad_vs_squad`) | `5` (`solo_large`, `testarena`) | `10` (`mass_warfare`, `liga`, `xxl`).
- **Aufstellung vs Vektor**: `formationRotation` (`0/90/180/270°`) getrennt von `initialHeading` (`-45°` Links-Fächer | `0°` Geradeaus | `+45°` Rechts-Fächer). Marsch entlang Startvektor bis Erstkontakt/Wegpunkt.
- **`Pre-Battle Ghost-Path`**: Simuliert im Prep die ersten `6.0s` pro Cluster via `2D-BFS` + Startvektor als halbtransparente gestrichelte Linie.
- **Beziehungs-Graph (`clusterLinks[]`, Zirkelbezüge `A->B->A` blockiert)**:
  - **`TETHER`** (durchgezogen): Begleiter hält relativen Offset (`dx, dy`) & max. Abstand (`8/15/25m`) zum **Centroid** des Ankers; Überschreitung pausiert Vorwärtsbewegung (Kampf bleibt aktiv). **Anker-Tod** -> Leine reißt (**„Freie Operation“**).
  - **`TRIGGER`** (Pfeil+Badge): Wartet in Deckung, bis am Ziel-Cluster gewählte Bedingung (`C_ENEMY_NEAR`, `C_TARGET_MARKED`, `C_UNDER_FIRE`, `C_HP_BELOW`, `C_AMMO_LOW`, `C_AMMO_EMPTY`) einmalig `true` meldet.
  - **`FALLBACK`** (gestrichelt): Bei `C_HP_BELOW 30%` oder `C_AMMO_EMPTY` Rückzug zum verknüpften Support-Cluster/Relais, aufladen, Rückkehr.
- **`pendulumMode=true`**: Support-Cluster (`mule`/`engi`) kehrt nach Nachschub/Reparatur in sichere Warteposition zurück.
- **Weg-/Schott-Vererbung**: Anker überrennt `LOW_WALL` -> `FLOOR` für Nachfolger; Anker öffnet `SWITCH`/`GATE` -> Freigabe für alle gekoppelten Cluster. Verbundene Cluster teilen Rahmenfarbe.
- **4 Verhaltens-Schalter**: `goCode` (`NONE`/`GO_A`/`GO_B`/`GO_C`, `8.0s` Einmal-Trigger-Impuls — `[PLANNED P5b]` `G8` getrennt von persistenten Direktbefehlen) | `roe` (`FEUER_FREI`, `FEUER_ERWIDERN`, `SPERRFEUER`) | `targetPriority` (`NAECHSTER`, `SCHWERES_GERAET`, `SUPPORTER`, `MARKIERT`) | `autoPossessionAlert`.
- **4 Ein-Klick-Schablonen**: `Speerspitze` | `Geist-Flanke` | `Feuerschutz` | `Pendel-Logistik`.
- **Rollen-Ableitung**: relativ zum Anker -> unten=`front`, Mitte=`mid`, oben=`back`, links/rechts=`flank` (Override mit Warnung).

## 7. GEGNER-KI, DOKTRINEN, `NEUTRAL_HOSTILE` & SPEZIAL-KI (Zero-Loss)
- **Kolonnen-Typen**: `Patrouille` (`scout`/`hunter`) | `Stellung` (`aegis`/`mortar`/`ghost`) | `Sturm` (`hunter`/`mine_dog`/`leech`/`juggernaut`).
- **`Elite-Anker`**: Zerstörung deaktiviert Kolonnen-Koordination (kein Flankieren/Fokusfeuer mehr) -> droppt Blackbox-Datenmodul.
- **Entwicklungsstufen**: P0 mittel (`2D-BFS`, `LOW_WALL` `5m`, Rückzug `<40%`) | P1 schlau (Sammeln -> Vorrücken, Flanken, Ammo-Check) | **P3 adaptiv** (reagiert angekündigt auf Switch-Gewohnheiten: mehr Hunde/Flamer gg. `scout`-Switch; mehr Mörser/Raketen gg. `aegis`/Panzer-Switch).
- **3 `AI_DOCTRINES` (auch für `generateTrainingArena`)**:
  - `EISENFAUST`: Belagerung (`siege_tank`, `juggernaut`, `heavy_mortar_walker`, `SPERRFEUER`).
  - `PHANTOM_ZELLE`: Hinterhalt (`ghost`, `BUSH`, `MINE_GLUE`+`MINE_ACID`, `FEUER_ERWIDERN`, späte `Go-Codes`).
  - `BLITZ_SCHWARM`: Tempo (`scout`, `mine_dog`, `spotter_drone`, schnelle Flanken).
  - **`[PLANNED P5d]` Zusammenspiel „Brandtrupp“ (`2× grenadier + 1× pyro + 1× aegis`):** Der `grenadier` (`18–24 m`) räumt Scouts, Spotter und Geschütze hinter Deckung weg, scheucht Busch-Camper auf (`3 s` Reveal) und legt Rauch (`A_SMOKE_COVER`); der `pyro` stößt darunter mit Nachbrenner (`2 s +60%`) auf `8 m` vor; ein `aegis` deckt davor. Konter: `ghost`/Sniper + Drohnen. Beide neuen Bots sind vollwertig in `AI_DOCTRINES` & `generateTrainingArena` eingebunden.
  - **Trainings-Synthese**: Wählt passende Doktrin & synthetisiert Gegner-Squad exakt in **`[0.92..1.08] * playerPowerScore`** (skaliert mit `difficultyFactor`); verleiht fehlende Schlüssel-Konter als **`[LEIH-BOT]`**.
- **`DOME_SHIELD`-Konter-KI**: Nahkämpfer rushen Generator-Kern (`50 HP`), `leech`/`EMP` zielen auf Überladung, `ghost` nutzt `RAILGUN`-Durchschlag.
- **`[IMPLEMENTED P5a]` `A_SMOKE_COVER` `LOS`-Block, `allowBreakableSightline` & opportunistisches Item-/`MED_PAD`-Aufsammeln (`P5A-BATTLEFIELD-FLOW`):** Aktive Rauchwolken unterbrechen für `7.0s` (`6–8s`, Nahbereich `<=1.5m` frei) die KI-`LOS`; `botManager.js` nutzt für die Schussfreigabe **`allowBreakableSightline: true`** (schießt durch `TILE.WINDOW`, **ohne** `TILE.CRATE` absichtlich als Ziel zu wählen und **ohne** `checkLineOfSight` für `tests/voxelDdaWeapons.test.js:100` zu ändern!). Sieht ein KI-Bot (`findOpportunisticPickupTarget`) einen offenen Drop (`MEDKIT`/`AMMO_BOX`/`AMMO_CRATE`) oder nahes `TILE.MED_PAD` in direkter `LOS` (`<=14m`, Rauch blockiert), läuft er kurz hin, wenn **(a)** HP `<75%` bzw. Munition `<65%` **oder (b)** er frei läuft (`!isFiring`) und Nutzen besteht (`hp < maxHp` / `ammo < 100%`) — *blockiert bei Prio-5-Notfallrückzug unter Beschuss oder manuellem `HALTEN`/`WAIT`.*
- **`[PLANNED P5b]` Commander-Fokus-Ziel-KI, Spotter-Mörser-Synergie & Squad-Funk:** Durch Spieler per `MMB`/`Y` kurz markierte Hauptfeinde (`commanderFocusTarget` / `markedTimer`) überschreiben bei eigenen KI-Bots in `<=30m` (außer Prio-5-Notfall `RETREAT`/`AMMO_EMPTY`) die Zielpriorität bis Ziel-Tod oder Timeout (`12–15s`), danach automatische Rückkehr zum normalen Chip-Stack. **Artillerie-Leitstrahl (`F_MARK` + eigene Mörser):** Durch Spieler oder `spotter_drone`/`awacs_rover` markierte Ziele gewähren eigenen Mörsern (`mortar`/`heavy_mortar_walker`) **`-35%` Streuung** + blinkendes Ziel-Ring-Signal. Wichtige Chip-/Kampfereignisse triggern gedrosselte **Squad-Funk-Einzeiler** (`1.8s` Mini-Ticker + `squad_callout_*`). **Gefahren-Ausweichen (`S_DANGER_ZONE`):** Bots weichen rollenden Panzern (`siege_tank`/`light_apc`, Tempo `>= 0.6 m/s`) bei **`< 4 m`** aus (`P5b`) und meiden `pyro`-Brandlachen (`P5d`).
- **`[IMPLEMENTED P5a]` `DOME_SHIELD`-Schutz-KI (`findProtectiveDomeTarget`):** Beschädigte eigene Bots (`<50% HP`) suchen aktive eigene Energieglocke im Radius `<=15m` bei freiem Platz (`<=4` Bots/Glocke; `_retreatDomeId` sauber zurückgesetzt!) und feuern geschützt von innen nach außen.
- **`[PLANNED P5c]` KI-Zielhöhe (`aimHeightRatio`) & Sniper-Headshot-KI**: Ersetzt starres `targetY = (target.y ?? 0) + 0.9` in `botManager.js`: Standard-KI (`MG`/`SMG`/`scout`/`hunter`/`aegis`) zielt auf Center-of-Mass (`relY ≈ 0.52`, natürliche Streuung aus `AI_AUTOFIRE_CONFIG` liefert Torso-/Kopf-/Bein-Trefferverteilung); **`ghost` (Sniper / `SNIPER_RIFLE` / `RAILGUN`)** zielt auf stehende/markierte (`F_MARK`) Ziele hoch auf Kopfhöhe (`relY ≈ 0.86`, mit `sniperAimPrep` + 3D-Laser-Telegraphing), senkt aber bei schnell bewegten/strafenden Zielen (`speed > 2.5 m/s`) auf oberen Torso (`relY ≈ 0.65`) bzw. addiert leichten vertikalen Jitter (Anti-Aimbot-Frust).
- **3. Fraktion (`team: 'NEUTRAL_HOSTILE'`)**: Greift alle Teams an (`AUTO_TURRET`, `ROGUE_TANK`, `EMP_PYLON`, `NEUTRAL_SPAWN` mit getesteten Chip-Archetypen statt Zufalls-Chips). Vollständige Allianz-/Leaderboard-/Minimap-Integration (`K6`) -> `[DEFERRED P8]`.
- **Missions-Sonder-KIs**: `VIP_UNIT` (Folge/Deckung, `Q`/`E`) | `CONVOY_AI` (Wegpunkt-Eskorte Nord->Süd) | `STEALTH_ALARM_STATE` (`ALARM=false` schwache Patrouillen; `ALARM=true` alle `GATE` zu + `juggernaut`-Verstärkung).

## 8. MULTIPLAYER-TEAM-KI, DISCONNECT, VOICE-PACKS & ANTI-AUTOBATTLER
- **Team & Owner**: `team: 'TEAM_BLUE' | 'TEAM_RED' | 'TEAM_GOLD' | 'NEUTRAL_HOSTILE'`; `ownerSlot: 0..5`.
- **Allianz-Synergien**: `F_MARK`, `DOME_SHIELD`, `A_HEAL`, `A_RESUPPLY_ALLY`, `TAB`-Pings, `Go-Codes` wirken teamweit für beide Partner einer Partei (`0<->1`, `2<->3`, `4<->5`).
- **`[DEFERRED P8]` `WEGO`-Freeze**: In `45s` Planungsphase pausiert Evaluation; in `30s` Ausführungsphase bit-identische lokale Sim via `Seed` (Determinismus `[IMPLEMENTED v1.7-P1]`).
- **`[DEFERRED P8]` `AI_TAKEOVER_FALLBACK` (Disconnect-Schutz)**: Bei Verbindungsverlust übernimmt sofort **`AUTO_COMMANDER`**-KI das Squad. Sichtbares **`[KI-UEBERNAHME // OFFLINE]`**-Badge in Spielerliste, HUD & über Einheiten + Funkmeldung. Bei **Hot-Reconnect** (Raum-Code) verschwindet Badge & Spieler übernimmt nahtlos zurück.
- **`VOICE_PACKS_PRESETS`**: `MILITAERISCH_KUEHL` | `PATZIG_SOELDNER` | `SYNTH_ANALYTISCH` -> triggern kurze HUD-Funkzeilen + Synth-Ton bei Beschuss, Ace-Kill, Luftpost, C4, Disconnect, Blockaden.
- **`[IMPLEMENTED P5a]` Anti-Autobattler-Leitlinie (`Kritik #10`, `ANTI_AUTOBATTLER_CONFIG`):** `playerDamageMult: 1.0`, `allyAiDamageMult: 0.85`, `enemyAiDamageMult: 0.55`, `aiDoorwayYieldSec: 1.2` — KI-Stapel agieren verlässlich, ersetzen aber nicht präzises manuelles `Possession`-Spiel (Spieler-Bonus bei Fokusfeuer, C4, Rückzug, Flanke).
