# 04_SPEC_CHIPS_AI_WORKER.md — CHIP-EVALUATOR, WEB WORKER, 2D-BFS & CLUSTER-KI (TACTICAL WARFARE v1.6 IST / v1.7 PLAN)
# Status: AUTORITATIV | Tags: [IMPLEMENTED v1.6/v1.7-P1] · [PLANNED P3/P5] · [DEFERRED P6]
# OWNS_FILES: src/gameplay/chipEvaluatorCore.js, src/gameplay/botManager.js, src/gameplay/aiWorker.js
# EXPORTS_SOT: evaluateUnitChips, evaluateCondition, findPath2DBFS, buildSectorGraph, isChipAllowedForChassis, checkOverclockSynergy, AI_DOCTRINES, CLUSTER_TEMPLATES
# INVARIANTS: 4 staggered Gruppen (0.2s, 0.6s Hysterese) | Worker >=30 Einheiten | >=1.0m Oberflächenabstand + +1.1m Panzerrohr | S_OPTIMAL_RANGE != maxRange | mapRevision invalidiert Worker-Intents [P1]
# TESTS: tests/chipsAiWorker.test.js, tests/arenaFramingAndBotAi.test.js, tests/tacticalBatchFixes.test.js

*Chip-Tabelle (62 IDs) & `DEFAULT_CHIP_CONFIGS` (17 Chassis) -> `01B_SPEC_CHIPS_AI_DATA.md`.*

## 1. CHIP-EVALUATOR (`botManager.js` / `aiWorker.js`, `[IMPLEMENTED v1.6]`)
- **Tick & Anti-Oszillation**: `4` Gruppen (max `25`/Gruppe), `0.2s`-Tick, **`Prio 5 -> 1`** (+ `Live-Chip-Override` auf **`Prio 4.5`**, `12.0s`), **`0.6s` Hysterese**.
- **Struktur**: `C_*` (gelb) hängen unter `A_*`/`F_*`; keine Variablen/Schleifen/Freitext; alle 17 Chassis besitzen geprüfte 5-Prio-`DEFAULT_CHIP_CONFIGS` (`01B` §3).
- **Diagnose-Codes**: `!` (`NEVER_FIRED`), `!!` (`ALWAYS_FIRED`), `?` (`COND_NEVER_TRUE`), `↓` (`SHADOWED`), `X` (`UNREACHABLE`).
- **v1.6 KI-Erweiterungen (bereits live im Main-Thread)**: `computeLeadTargetPos` (Mörser-Vorhalt mit Flugzeit), `weaponMaxRange` -> `holdFire` (kein Blindfeuer über `maxRange`), `AIM_DELAY_BY_WEAPON`, `envSpeedMult`/`isSlippery` (Wetter/Eis/Wind), `enforceUnitSpacing` (**`>=1.0m`** Oberflächenabstand + **`+1.1m`** Rohr-Clearance für `siege_tank` & `light_apc`).

## 2. VERHALTENS-SEMANTIK & KLASSEN-SPERREN (`[IMPLEMENTED v1.6]`)
- *Parameter/Tooltips -> `01B` §1.* Klassen-exklusive Sperren in `aiWorker.js` (`CHIP_CLASS_RESTRICTIONS` / `CHIP_FORBIDDEN_CLASSES`): `A_SHIELD` (`aegis`), `A_RESUPPLY_ALLY` (`mule`), `A_PLACE_MINE` (`mine_dog`; `A_MINE` für `mine_dog` gesperrt!), `A_OVERLOAD` (`juggernaut`), `A_BURROW`/`A_PLANT_C4`/`A_BURROW_MINE`/`A_SAPPER_DETONATE` (`mole_sapper`), `A_GROUND_SLAM` (`juggernaut`/`siege_tank`), `A_RECOVER_CORE` (`engi`/`mule`), `A_TOW_ALLY` (`light_apc`/`siege_tank`/`mule`).

## 3. `Chip-Overclock`, `[ACE-RESERVE-SLOT]` & `0-PUNKTE-UMWELT-REFLEX` (`[IMPLEMENTED v1.6]`)
- Overclock (`300 Scrap`, `+10%`, `01B` §2); `[ACE-RESERVE-SLOT]` nur ab `Rang>=3` & nicht in gespiegelter Liga; `ENV_REFLEX_MODES` (`AUTO_TACTICAL` | `AGGRESSIVE_LIGHTS` | `STEALTH_DARK`).
- `effectiveSightRange = baseSight * timeOfDayFactor * weatherFactor * nightOpticsFactor`, lokal übersteuert durch `FLARE`/`SMOKE`/`JAMMER`/`AWACS`.

## 4. `aiWorker.js` — WEB WORKER PROTOKOL, PARITÄT & `mapRevision` (`[IMPLEMENTED v1.7-P1]`)
- **`[IMPLEMENTED v1.6]`**: Aktiv ab `workerThreshold=30`; `INIT_MAP`, `TICK_BATCH` (`Float32Array` `UNIT_SNAPSHOT_STRIDE=9`), `BATCH_INTENTS`, automatischer Sync-Fallback bei Error.
- **`[IMPLEMENTED v1.7-P1]` Echte Worker-Sync-Parität & `mapRevision` (`7e17dc4`, Kritik #5)**:
  - Gemeinsames reines Modul **`src/gameplay/chipEvaluatorCore.js`** (schlanke Imports: nur `chipsConfig.js`, `unitsConfig.js`, `weaponsRegistry.js` — kein `balanceConfig.js`, kein UI/Audio/Three.js).
  - `botManager.js` (`evaluateGroupSync`/`evaluateGroupWorker`) & `aiWorker.js` (`processWorkerMessage`) nutzen identisches `evaluateUnitFullIntent()` (`resolveActionGoal`, `computeEnvironmentalReflexState`, `computeLeadTargetPos`, `overclockBonus`, `weaponMaxRange`/`holdFire`, `aimDelay`, `activeChipLabel`) und identisches `applyEvaluatedIntent()`.
  - **`mapRevision`-Zähler** in `INIT_MAP`, `MAP_READY` & `BATCH_INTENTS`: `notifyTileChanged` / `notifyLowWallFlattened` inkrementiert `mapRevision++`, leert `lastIntents`, rebuildet den Sektor-Graph und verwirft verspätete Worker-Batches (`staleBatchesDiscarded++`).

## 5. `2D-BFS`, STAU-AUFLÖSUNG, MÖRSER-DISTANZ & KOLLISIONS-KI
- **`[IMPLEMENTED v1.6]`**: Direktes `2D-BFS` (`<=40m` oder `<120x120`); `16x16` Sektor-Graph ab `>=160x160` (`>40m`); Fahrzeug-Freiraum `>=3m` (`light_apc`, `siege_tank`, `awacs_rover`, `heavy_mortar_walker`).
- **`[IMPLEMENTED v1.7-P3]` #7 Bot-Stau in Reihe -> Neuwegsuche**:
  - Aktuell misst `possession.js:539` `moved` **vor** Bot-Separierung -> `_stuckTimer` feuert bei gegenseitigem Blockieren nie!
  - Fix: Netto-Fortschritt zum Ziel **nach Separation** messen (`netProgress < 0.15m` über `0.5s`); bei Stau dynamischen Flanken-Umweg bzw. neue `2D-BFS`-Route mit temporär erhöhten Kosten auf belegten Nachbarzellen berechnen.
- **`[IMPLEMENTED v1.7-P3]` #11 Echter Kollisionsradius & Ecken-Entkeilung**: Panzerketten/Walker-Beine nutzen echten `CHASSIS_STATS[id].radius` statt `0.26m`-Clamp; bei Ecken-Verkeilung sanftes Herausdrücken entlang Wandnormale + sofortige BFS-Neuberechnung.
- **`[IMPLEMENTED v1.7-P3]` #12 Mörser-Distanzband**: `botManager.js:636-655` darf Mörser (`mortar`, `heavy_mortar_walker`) nicht bis `3.5m` ans Ziel laufen lassen -> Zielband **`[minRange + 2.0m, maxRange - 3.0m]`** erzwingen (`< minRange`: geordneter Rückzug/Seitenschritt falls begehbar, sonst mit Rücken zur Wand stehen bleiben & Sekundärwaffe nutzen).
- **`[IMPLEMENTED v1.7-P3]` Einheitlicher KI-Owner**: `possession.js:updateAutonomousBots()` in `botManager.js` integrieren (Ende der Doppel-KI).
- **`[PLANNED P5]` `RANGE_KEEPING_BASE` (`G1/G2`) & `K4` Search & Secure**:
  - Ring `[minRange+margin, maxRange-margin]` mit **`±1.5m` Hysterese-Totband** (Nahkampf `CLUB`/`FLAMETHROWER` ausgenommen); **`S_OPTIMAL_RANGE` bleibt strikt auf `optimalRange`**.
  - `K4` („Search & Secure“): Bots sichern nach Gefecht Wracks/Minen/Loot **nur**, wenn `C_NO_ENEMY` wahr ist.
- **`[DEFERRED P6]` Skalierung (Kritik #8)**: `4x4m` Spatial Hash Grid (`>300` Einheiten ersetzt $O(N^2)$ in `enforceUnitSpacing` & Sensor-Scans) + A*-Heuristik im Sektor-/Feingrid (`>350x350`).

## 6. MULTI-CLUSTER-CHOREOGRAFIE (`1x/s`, `[IMPLEMENTED v1.6]`)
- Limits: `3` (`solo_std`, `squad_vs_squad`) | `5` (`solo_large`, `testarena`) | `10` (`mass_warfare`, `liga`, `xxl`).
- `formationRotation` getrennt von `initialHeading`; `Pre-Battle Ghost-Path` (`6.0s`); `clusterLinks[]` (`TETHER`, `TRIGGER`, `FALLBACK`, Zirkelschutz); `pendulumMode`; `goCode` (`8.0s` Trigger-Impuls, `[PLANNED P5]` `G8` strikt getrennt von persistenten Direktbefehlen); `roe`; `targetPriority`; `4` Schablonen (`01B` §4).

## 7. GEGNER-KI, DOKTRINEN, `NEUTRAL_HOSTILE` & SPEZIAL-KI (`[IMPLEMENTED v1.6]`)
- Kolonnen (`Patrouille`, `Stellung`, `Sturm`), `Elite-Anker`, `3` `AI_DOCTRINES` (`EISENFAUST`, `PHANTOM_ZELLE`, `BLITZ_SCHWARM`) mit Trainings-Synthese `[0.92..1.08] * PS`, `DOME_SHIELD`-Konter-KI, `NEUTRAL_HOSTILE`, `VIP_UNIT`, `CONVOY_AI`, `STEALTH_ALARM_STATE`.

## 8. MULTIPLAYER-TEAM-KI, DISCONNECT & VOICE-PACKS
- Teams `TEAM_BLUE` / `TEAM_RED` / `TEAM_GOLD` / `NEUTRAL_HOSTILE`, `ownerSlot 0..5`, Allianz-Synergien, `VOICE_PACKS_PRESETS` (`MILITAERISCH_KUEHL`, `PATZIG_SOELDNER`, `SYNTH_ANALYTISCH`). `WEGO`-Seed-Freeze & `AI_TAKEOVER_FALLBACK` Hot-Reconnect -> `[DEFERRED P8]` Transport.
