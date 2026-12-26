# 02_SPEC_ARENA_WORLD_RENDERER.md — 3D-WELT, RENDERER, ATLAS, UMWELT & VFX
# TACTICAL WARFARE v1.9-ui IST / v1.9-plan6 Zero-Loss Spec
# Status: AUTORITATIV | Tags: [IMPLEMENTED v1.6/v1.7-P1..P4/v1.9-p2a/p2b/P5a] · [PLANNED v1.9-ui-hf/gfx1a/gfx1b/gfx2/P5b/P5c/P5d/P7] · [DEFERRED P6/P8] · [NON-GOAL]
# OWNS_FILES: src/world/worldRenderer.js, src/world/arenaRegistry.js, src/world/mazeGenerator.js, src/world/textureAtlas.js, src/world/environmentSystem.js, src/gameplay/spawnUtils.js
# EXPORTS_SOT: TILE, TILE_PROPERTIES, ARENA_THEMES, SEASON_PALETTES, ATLAS_SLOTS, getHexVerticesWorld, computeReachableMask, isSpawnSpotClear, findHomeSpawn
# INVARIANTS: 16x16 Chunks | Zero Real-Time Shadows in standard | FLOORS=1 | Decals plan auf Oberfläche | Rauch endet mit Trümmern | TILE.WALL=Decal / TILE.CORE_WALL=Ricochet | Testmodus Cap=200x200
# TESTS: tests/arenaGenerator.test.js, tests/propBuilders.test.js, tests/environmentSystem.test.js, tests/tacticalBatchFixes.test.js, tests/visualRadarAudioFixes.test.js, tests/phase4RegressionFixes.test.js, tests/phase5aCorePacingAndFlow.test.js

*Numeric refs -> `01A` / `01C` | Bot-Blueprints, Comic-Outlines & `v1.5`-Referenztheme -> `07_SPEC_VISUAL_ART_DIRECTION.md`.*

## 1. THREE.JS RENDERER & GRAFIK-FEINTUNING (`[IMPLEMENTED v1.6]`)
- **Renderer**: WebGL2, `antialias` (aus in `performance`), `pixelRatio <= preset.maxPixelRatio`, sRGB ColorSpace, ACESFilmicToneMapping (optional `high`/`ultra`).
- **Presets (`01C` §4.1)**: `performance` (Alias `low`) | `standard` *(iGPU-Default: `MeshLambertMaterial`, `128px`, `shadows=false`, `cullDist=70m`)* | `high` (`MeshStandardMaterial` PBR, `256px`, Anisotropy `4x`, gepoolte dyn. Lights, `75m`) | `ultra` (`512px`, `PCFSoftShadowMap`, subtiler Bloom, `95m`).
- **Live Fine-Tuning (Settings Tab 1)**: `particleDensity` (`0.5|1.0`) | `shadows` (`Aus|Weich`) | `bloom` (`An|Aus`) | `cullDist` (`60m..95m`) | `screenShakeScale` (`0.0..1.0`) | `colorblind` (`STANDARD|DEUTERANOPIA|PROTANOPIA|TRITANOPIA` live auf Atlas, Visiere, `DOME_SHIELD`, Team-Emissives).
- **12:00-Uhr-Mittagslicht (`SKY_RIG_PRESETS.DAY` in `environmentSystem.js`)**: `sky=0x9ec9f2`, `ground=0x5c6e84`, `sun=0xfff8eb`, `sunInt=1.75`, `hemiInt=1.15`, `fog=0x8ca6c2`, `fogDens=0.005` (`MORNING/EVENING/NIGHT` + `WEATHER_FOG_OVERRIDES`: `DENSE_FOG=0.055`, `SANDSTORM=0.048`, `BLIZZARD=0.045`, `ION_STORM=0.032`, `RAIN_HEAVY=0.026`, `RAIN_LIGHT=0.018`).

## 2. GEOMETRY BATCHING & 1-DRAW-CALL POOLS (`worldRenderer.js`, `[IMPLEMENTED v1.6/P2/P4]`)
- **`16x16` Chunked `InstancedMesh`**: Boden, `WALL`, `LOW_WALL` (inkl. `tw_barricade_outline_hull` in `chunk.outlineMeshes`), `HIGH_WALL`, `BREACH_WALL`, `EMBRASURE`, `SILL`, `WINDOW`-Rahmen/Glas, `CEILING` (Top-Down `T` / Drohne blendet `CEILING` aus). Chunks außerhalb `cullDist` + Frustum -> `visible=false` (kritisch für `200x200` XXL).
- **Pool-Semantik (Zero-Loss):**
  - `entitySolidPool`: `InstancedMesh`-Pools pro Chassis-Baugruppe (Rumpf, Turm, Räder/Beine, Bohrkopf) & Wracks.
  - `entityGlowPool`: Flackernde Bunker-Lampen (`<=1 Hz` `[IMPLEMENTED v1.7-P4]`), Scheinwerfer-Kegel (Nacht, ohne Echtzeit-Schatten in `standard`), `FLARE`-Glühkugeln, `DOME_SHIELD` (`SphereGeometry(4.0, 24, 16)` + Hex-Muster), EMP-Bodenwellen-Ring (`GROUND_SURGE`), `REPLAY_LASER_PING`-Strahl.
  - **1-Draw-Call Wall-Decal-Atlas**: Einschusslöcher, Ruß, Treffer-Marken (`+1` Draw Call).
  - **1-Draw-Call Debris/Shatter-Pool**: `WINDOW` Glass-Shatter (`18–26` Shards); kleine Wracks (`4–6` Teile, `1.5s` Fall, sinkt nach `8.0s`).
  - **1-Draw-Call Partikel-Pool**: Regen, Schnee, Laub (`AUTUMN`), Sandsturm-Staub, `MOLE_SAPPER` Erdbrocken- & Staubspur, Rauchwolken (`SMOKE`/`THERMAL_VENT`/Wrackbrand), Funken (`<30% HP`). Im `performance`-Preset stark reduziert/deaktiviert.
  - *Pool-Regel (`R3`):* Zielring-/Tracer-Pools wiederverwenden (kein neuer Pool in `standard`).
- **Pool-Kapazitäten (IST v1.6/v1.7)**:
  `MAX_BOT_INSTANCES=256` | `MAX_BLOB_SHADOW_INSTANCES=150` | `MAX_DROP_INSTANCES=128` | `MAX_WRECK_INSTANCES=128` | `MAX_DECAL_INSTANCES=256` | `MAX_DEBRIS_INSTANCES=384` | `MAX_TRACER_INSTANCES=64` | `MAX_MUZZLE_INSTANCES=32` | `MAX_EXPLOSION_FLASHES=24` | `MAX_SMOKE_INSTANCES=512` | `MAX_MORTAR_ARC_POINTS=32` | `MAX_BEACON_INSTANCES=32` | `MAX_DOME_INSTANCES=12` | `MAX_ENV_PARTICLES=180`.
- **v1.5/v1.6/P4 VFX-Pools**:
  - `glowPool.muzzleFlashes`: `OctahedronGeometry`, `MeshBasicMaterial`, `MUZZLE_FLASH_CONFIG` (`<=0.08s`, `[IMPLEMENTED v1.7-P4]`) an Laufmündung (`getBotMuzzleOrigin`).
  - `glowPool.explosionFlashes` + `pendingExplosions`: **Zweistufige schwere Explosion** (`HEAVY_EXPLOSION_CHASSIS`: `t=0.0s` Funkenblitz + `t=0.25s` Hauptfeuerball + `24` Trümmer + `12` Glut + `wreckSmokeEmitters`).
  - `solidPool.smoke`: Auftrieb, Winddrift, Skalierung & Alpha->0 (`smokeAlphaAttr`).
  - `glowPool.teamMarkers`: Dünne 3D-Team-HP-Balken über sichtbaren Einheiten (`camera`-Billboard).
  - `mortarArcLine` (`MAX_MORTAR_ARC_POINTS=32`): 3D-Zielparabel + Boden-Aufprallring bei aktivem Mörser / fliegenden drehenden 3D-Granaten (`[IMPLEMENTED v1.7-P4]`, Rauchspur).
  - **Flammenwerfer-Kegel** (`spawnFlamethrowerCone`), EMP-Kettenblitze (`spawnEmpChainArc`), `WeatherParticlePool` (Regen/Schnee/Laub/Sand/Ionen), `GroundSurgeRing`, `FlareOrb`, `HeadlightCone`, `TowCable`.
- **Kampffeld-Atmosphäre (`[MOVED -> v1.9-gfx1a / v1.9-gfx1b / v1.9-gfx2]`, ehem. `[DEFERRED P8]`, `D1–D4`)**: `D1` Zusatz-Decals (Ketten-Spuren, Öl, Blatt-/Schneeverwehung; max `200`, älteste überschreiben) | `D2` Notlicht (rot), Warnleuchten bei Events & Comic-Wandlampen (`<=1 Hz` Epilepsie-Cap, an/aus/sanftes Flackern) + additive Fake-Lichtkegel (`STANDARD`/`ENHANCED`/`HIGH`) bzw. gepoolte echte `SpotLight`s (`4–8` nächste Lampen, **nur `ULTRA`**) | `D3` Warnschilder, Bodenmarkierungen, **Bodenpfeile**, Sektor-Nummern, Gefahrenstreifen, **hängende Wandkabel, Rohre & Wandlampen-Gehäuse** (Chunk-gebacht/instanced) | `D4` Dampf, Funken, Staub in Lichtkegeln (skaliert: sparsam in `STANDARD`/`ENHANCED`, dicht in `HIGH`/`ULTRA`).
- **Clean `dispose()`**: Bei Arena-/Szenen-Wechsel alle Geometrien, Materialien, `CanvasTexture`s, Instanced-Buffer & RenderTargets explizit freigeben.

## 3. PROCEDURAL `textureAtlas.js` (`128px–512px` `<canvas>`, `[IMPLEMENTED v1.6]`)
- **Kachelbare Tile-Texturen (`4x4` Grid, `16` `ATLAS_SLOTS`)**: Beton/Stahl, `LOW_WALL`, `HIGH_WALL`, `BREACH_WALL` (Riss-Overlay), `BUSH`, `MUD`, `ICE`, `EMBRASURE`, `CRATE`, `EXTRACTION`, `START_ZONE`, `HEX`-Schildmuster. Im `high`/`ultra` zusätzlich prozedurale Normal-/Roughness-Maps.
- **Wählbare `ARENA_THEMES` (Live-Umschalter Settings Tab 1)**:
  - **`ARMY_BLUE`** *(Live-Default über `SEASON_PALETTES.INDUSTRIAL`)*: `floor=#4B5F78`, `wall=#5C7390`, `lowWall=#6B83A1`, `fog=#6D85A3`.
  - **`TACTICAL_SLATE`**: `floor=#647082`, `wall=#788292`, `lowWall=#788292`, `fog=#94A3B8`.
  - **`DESERT_SAND`**: `floor=#9E8262`, `wall=#7D6448`, `lowWall=#8E7355`, `fog=#B59B7A`.
  - **`ARCTIC_ICE`**: `floor=#8CA3B5`, `wall=#627B91`, `lowWall=#7690A6`, `fog=#A6BED1`.
  - *Hinweis `07 v1.5`-Referenz:* `INDUSTRIAL` Taktik-Schiefer (`#8C96A6`) als `OPTION_A_V1_5_REFERENCE` in `07` §2.3 archiviert.
- **Saison-Paletten (`SEASONS_CONFIG`)**: Beim Arena-Load (0 Laufzeit-Overhead): `SUMMER` (trocken Beton/Sand) | `AUTUMN` (rostrot/ocker `BUSH`) | `WINTER` (Schnee + `25%` offene Fläche als `TILE.ICE`) | `INDUSTRIAL` (Standard).
- **Tarn-Lackierungen (`CAMO_SKINS_CATALOG`)**: `DESERT_CAMO`, `ARCTIC_WHITE`, `NIGHT_CARBON`, `GOLD_ACE`, `OBSIDIAN_COMMAND`, `BASTION_CAMO` — prozedural gemischt auf Unit-UV-Kacheln.
- **Veteranen-Sterne & Kampfspuren (`BATTLE_SCARS`)**: Rang 0 (sauber) | Rang 1 (`1` Leucht-Stern, leichter Ruß/Kratzer) | Rang 2 (`2` Sterne, gold-glühende Visier-Umrandung, Kerben) | Rang 3 (`3` Sterne, Veteranen-Streifen auf Turm/Schulter).
- **Prozedurales `SQUAD_EMBLEM` (`12` Formen x `8` Symbole + `2` Farben)**: Auf Panzer-Türme, Schulterplatten & `2v2v2`-Lobby-Banner gebacken.
- **`DYNAMIC_SCORCH_DECALS` (`stampExplosionScorch`)**: Schwere Mörser-, `C4`-, `AIRSTRIKE`- & `AMMO_RACK_DETONATION`-Explosionen stempeln Brandkrater (auf `TILE.ICE`/`WINTER`: dunkle Schmelzwasser-Flecken) direkt auf den Boden-Atlas (persistiert bis Match-Ende & im Team-Replay-Kino).
- **Spezialtexturen**: `ARMOR_DETAIL_TEX` (`#EEF2F6` neutral für unverfälschte Team-Multiplikation), `BULLET_HOLE_TEX` (`alphaTest: 0.02`, 8 Risse, Schmauchhof), `BLOB_SHADOW_TEX`, `BREACH_WALL_TEX`.
- **Colorblind-Recolor**: Paletten-Wechsel aktualisiert Emissive-Slots, Schild-Tints & Minimap-Symbole **ohne Neu-Erstellen der Geometrien**.

## 4. LOW-POLY-EINHEITEN, ANIMATION & `.glb` DROP-IN
*Vollständige Blueprints (18 Modelle), 2-Bone-IK, Panzerketten, Aim-Lock, `v1.5`-Referenz & Farben Option A -> **`07_SPEC_VISUAL_ART_DIRECTION.md`**.*

## 5. STUFENLOSE 3D-BEWEGUNG (`CONTINUOUS_3D_LOCOMOTION`), KOLLISION & `C5`-VERTRAG
- **`[IMPLEMENTED v1.6]`**: Alle Einheiten bewegen sich völlig stufenlos (`x, y, z` @ 60 FPS) mit Beschleunigung, Bremsen und Drehgeschwindigkeit. Das 2D-Quadrat-/Waben-Grid dient ausschließlich als unsichtbares Navigations- (`2D-BFS`) und Bau-Raster. Substeps bei hoher Geschwindigkeit/Knockback, Perimeter-Clamp.
- **`[IMPLEMENTED v1.7-P3]` #11 Echter Kollisionsradius**: `0.26m`-Clamp ersetzt durch echten `CHASSIS_STATS[id].radius` (+ Ketten-/Fuß-Clearance) mit 8-Punkt-Kreis-Check gegen Wände + sanftes Herausdrücken aus Wandnormalen & BFS-Neuberechnung bei Ecken-Verkeilung (`getBotCollisionRadius`).
- **`[IMPLEMENTED v1.7-P3]` #10 Reale Delta-Bewegung**: `worldRenderer.js` / `unitBuilders.js` animieren Beine, Räder & Ketten **ausschließlich** bei echter Bewegung (`actualSpeed = Δdist/dt > 0.08 m/s`) bzw. echter Drehung (`actualTurnVel = Δyaw/dt`).
- **`[PLANNED P5]` `C5` Simulations-→-Renderer-Vertrag**: Simulation liefert explizite Felder (`aimYaw`, `trackSpeedL/R`, `spinUpProgress`, `actualSpeed`, `actualTurnVel`); Renderer **liest nur** (keine eigene Bewegungs-/Ziel-Berechnung im Render-Loop).

## 6. COMPLETE TILE, HAZARD & NEUTRAL OBJECT MATRIX
### 6.1 Tiles (alle 17 `TILE.*` + `FLOOR`/`CEILING`/`PEDESTAL` + Sonder-Blocker, Zero-Loss)
| Tile | LOS | Projektil | Begehbar | Mechanik / Konter | Phase |
|---|---|---|---|---|---|
| `TILE.WALL` | blockt | blockt | nein | **Unzerstörbar (`Infinity`)**, Perimeter/Blöcke — **`[IMPLEMENTED v1.7-P2]` #15: Einschussloch, kein Standard-Ricochet!** | P0 / P2 |
| `TILE.CORE_WALL` | blockt | blockt | nein | Unzerstörbar, blockt `A_BURROW` — **`[IMPLEMENTED v1.7-P2]` #15: Reflektierende Panzerwand (1x Ricochet, `skipDecal:true`)!** | P2 |
| `TILE.FLOOR` | frei | frei | ja | Standard-Boden (`SUMMER`/`AUTUMN`/`WINTER`/`INDUSTRIAL`) | P0 |
| `TILE.CEILING` | — | Decke | — | Ausgeblendet in Top-Down (`T`) / Drohne; nimmt Decken-Decals an. *`F8` Decken-HP/Loch = `[NON-GOAL]`* | P0 |
| `TILE.SILL` | blockt | frei | nein | Unzerstörbar; entsteht als halbe Höhe nach `WINDOW`-Bruch | P0 |
| `TILE.WINDOW` | blockt | blockt | nein | 1. Treffer -> Glas zerbricht (`18–26` Shards) -> halbe `SILL`; Bots sehen durch | P0 |
| `TILE.CRATE` | blockt | blockt | nein | `CLUB`-zerbrechbar; physischer Loot-Drop (`CRATE_LOOT_CONFIG`) | P0 |
| `TILE.LOW_WALL` (~1m) | frei | blockt | nein* | *Überrennbar durch `juggernaut`/`siege_tank` (-> `FLOOR`); Konter: Peek/`SHOTGUN`/`MORTAR`/`ROCKET`/`OVERLOAD`/`AIRSTRIKE` *(HP-Stufen in `[DEFERRED P6]` `F2`)* | P0 |
| `TILE.START_ZONE` | frei | frei | ja | Aufstellungszone (`25–30%` Hälfte) | P0 |
| `TILE.EXTRACTION` | frei | frei | ja | Zielpunkt am Gegenrand | P0 |
| `TILE.COLUMN_SPAWN` | frei | frei | nein | Zerstörbar -> wird zu `TILE.RESUPPLY`-Punkt | P0 |
| `TILE.RESUPPLY` | frei | frei | ja | **Munitions-Pad** (`+50%` Ammo alle `4.0s`, **Guardrail `voxelDdaWeapons.test.js:121`**; `[IMPLEMENTED P5a]` Slot `11` = Gold-Amber-Patronen-/Projektil-Symbol statt grünem `+`-Kreuz `[SUPERSEDED by P5a]`, `#ffb300` Minimap/Editor) | P0 / P5a |
| `TILE.MED_PAD` | frei | frei | ja | **`[IMPLEMENTED P5a]` Heil-Pad (`TILE.MED_PAD=24`)**: `getMedPadTexture()` (grünes `+`-Kreuz im smaragdgrünen Rahmen, alle 16 `ATLAS_SLOTS` bewahrt, `buckets.medPad`, `#00e676` Minimap/Editor), heilt `+20%` HP alle `4.0s` (nur wenn `>3.0s` nicht beschossen!); `1–2` symmetrisch pro Arena | P5a |
| `TILE.PEDESTAL` | frei | frei | nein | Interaktion via `A_INTERACT` (`2s`) / `[E]` (`<2.5m`) | P0 |
| `TILE.BREACH_WALL` | blockt | blockt | nein | Sollbruchstelle: unempfindlich gg. Handwaffen (`c4Only`); sprengbar durch `C4`/`ROCKET`/`TANK_CANNON`/`OVERLOAD`/`EARTHQUAKE` -> `3m` Bresche + `2s` Staub (`SMOKE`) | P2 |
| `TILE.JAMMER` | frei | frei | nein | `120 HP`; blockt Drohnen-Sensorik in `10m` (max `2`/Sektor); Konter: `AWACS` Sweep / Zerstören | P2 |
| `TILE.MUD` | frei | frei | ja (`0.5–0.65x`) | Option / Starkregen / `SINKHOLE_MUD`; EMP-Kettenblitz-Leiter | P2 |
| `TILE.ICE` | frei | frei | ja (rutschig) | Option / `WINTER` (`25%`) / `BLIZZARD`; Schmelzwasser-Decals | P2 |
| `TILE.HIGH_WALL` (2–3m) | blockt | blockt | nein | Konter: `MORTAR`/Granate/`ROCKET`/Umweg/`MOLE_SAPPER` *(HP-Stufen in `[DEFERRED P6]` `F2`)* | P4 |
| `TILE.BUSH` | frei (Tarnung) | frei | ja (langsam) | Concealment; Konter: Flanke/`FLAMETHROWER`/`S_SOUND`/Granate | P4 |
| `TILE.EMBRASURE` | einseitig | einseitig | nein | Schießscharte; Konter: Flanke/Ricochet/`ROCKET` | P4 |
| `TILE.SWITCH` / `TILE.GATE` | `GATE` blockt (zu) | `GATE` blockt (zu) | `GATE` zu=nein | Taktisches Schott per `A_INTERACT`; Anker-Freigabe gilt für gekoppelte Cluster | P4 |
| *Sonder:* `INVULNERABLE_GATE` | blockt | blockt | nein | Missions-Tor (`BUNKER_BREACH`), nur untergrabbar | P4 |
| *Sonder:* **`TILE.WATER` / Säure-Graben** | frei | frei | nein | **Blockiert `MOLE_SAPPER` `A_BURROW` unterirdisch** *(zusammen mit `TILE.CORE_WALL`)* | P2 |

### 6.2 Hazards (`items.js` / `worldRenderer.js`, `[IMPLEMENTED v1.6]`)
`MINE_PROX` | `MINE_C4` | `MINE_ACID` | `MINE_GLUE` | `MINE_SMOKE` | `ROLLING_MINE` | `ACID_PUDDLE` | `ALARM` | `CHARGE_PAD` *(taut auch `BLIZZARD`-Eis auf)* | `TIMING_LASER` | `FLICKER_FOG` *(Option)* | `ACID_FLASK` | `GLUE_TRAP` | `SMOKE` (`6m`, `5s`, `windVec`-Drift).

### 6.3 Neutrale Objekte, Hardpoints & Missions-Ziele (Zero-Loss aus Upload `02`)
- **Neutrale Objekte**: `AUTO_TURRET` (`180 HP`, `BURST`/`MG`, 360°, hackbar) | `ROGUE_TANK` (Patrouillen-Loop, unhackbar, Bonus-Scrap) | `EMP_PYLON` (`20s` CD, `10m` EMP, hackbar) | **`NEUTRAL_SPAWN`** (Archetyp-Pool + Power-Budget + Trigger) | `FORWARD_RELAY` (Mittel-Relais, `3.0s` Capture, Depot auf XXL).
- **`NEUTRAL_HARDPOINTS` (`2–4` Bunker auf `160–200` XXL, `4.0s` Capture, Ego-bemannbar)**: **Sensor-Turm** | **Schwere Mörser-Batterie** | **Schild-Generator**.
- **Missions-Ziele**: `VIP_CELL` | `SHIELD_GENERATOR_NODE` (`250 HP` / `3s` Sprengsatz) | `CONVOY_WAYPOINTS` | `TRIANGULATION_RELAYS` (`Alpha`/`Beta`/`Gamma`) | `DATA_MODULE` (Blackbox-Drop) | `ENERGY_NODES` (3x `DEFUSE_PROTOCOL`).

## 7. `Voxel-DDA` LOS, BALLISTIK, SCHILD-SCHNITT & `F2–F7` DECKUNG
- **`[IMPLEMENTED v1.6]`**:
  - **Vorfilter**: Distanz- + Sichtkegel-Check vor jedem DDA-Check (`>85%` Ersparnis).
  - **Abbruch**: Erster LOS-/Projektil-Blocker beendet Strahl (Durchgang durch `BUSH`, `SILL` für Projektile, `EMBRASURE` einseitig).
  - **`WINDOW`-Shatter**: 1. Treffer sprengt Glas (`18–26` Shards), halbe `SILL` bleibt bestehen.
  - **`DOME_SHIELD` Kugel-Schnitt**: Rein mathematischer Strahl-Kugel-Schnitt (`distanceToCenter <= 4.0m`), **0 Mesh-Raycasts**. Blockt beidseitig (außer `RAILGUN` mit `50%` Durchschlag); innerer Projektor-Kern (`50 HP`) zerstörbar.
  - **`Aegis`-110°-Frontkegel**: Normal/Forward-Dot-Product-Check (`cos(55°)`), Funken + `aegis_deflect`; Seite/Rücken = voller Schaden.
  - **`3x Ricochet` + Preview + Self-Hit**: Reflexion für `LASER` an `WALL`/`HIGH_WALL`/`LOW_WALL` bis `bounces=3`; Vorschau-Linie in Ego; ab `bounces>=1` Self-Hit aktiv.
- **`[IMPLEMENTED v1.7-P2]` #6 Boden-Decals plan waagerecht**: `spawnDecal({ x, y, z, nx:0, ny:1, nz:0, ... })` als **1 Objekt** (3-Arg-Bug in `worldRenderer.js` behoben); Boden-Treffer in `weapons.js` / `clampWallDecal` plan auf `y=0.018` ausgerichtet (`nx/ny/nz`-Quaternion + Roll um Welt-Y, Boden-Tile-Clamp).
- **`[IMPLEMENTED v1.7-P2]` #9 Rauchwolken enden mit Trümmern**: `wreckSmokeEmitters.remainingSec = Math.max(2.0, sinkAfterSec - 2.0)` (keine `22.5s` Geister-Rauchfahnen); Thermal-Vent-/Scorch-Rauch zeitlich gedeckelt.
- **`[IMPLEMENTED v1.7-P2]` #14 Explosionen & Rauch nach Bot-Größe**: Stufenlose Skalierung über `sizeFactor = Math.pow(radius / 0.55, 1.35)` (`radius` aus `CHASSIS_STATS`) für Feuerball, Schockwelle, Trümmer & Rauch.
- **`[IMPLEMENTED v1.7-P2]` #15 Wand-Einschusslöcher vs. reflektierende Wände**: Standard-Munition schlägt in **`TILE.WALL`**, `LOW_WALL`, `HIGH_WALL`, `CRATE`, Boden, Decke normal mit Einschussloch ein (`bounces=0`); **1x ballistischer Abpraller + Funken + `skipDecal:true` nur an `TILE.CORE_WALL` / `reflectsBallistic:true`** (`LASER` behält `3x` Ricochet).
- **`[DEFERRED P6]` Zerstörbare Deckung & Apparaturen (`F2–F7`, OHNE `F8` `[NON-GOAL]`)**:
  - `F2` `COVER_HP_CONFIG` (`WALL=Infinity`, `LOW_WALL=100`, `HIGH_WALL=300`, `BREACH_WALL=c4Only`, `CRATE=40`, `weaponDamage`-Tabelle) — Spec-Änderung binär->HP dokumentiert (`R5`).
  - `F3` Debris bei Schadens-Schwellen `70/40/10%`, Bresche bei `0%`.
  - `F4` Bruchkante als Decal (Atlas-Kachel, kein Mesh-Swap).
  - **`F5` Apparaturen-VFX**: `AUTO_TURRET`/`EMP_PYLON`/`JAMMER`/`RELAY`/`DOME_SHIELD` zeigen Blitz, Funken & Rauch über bestehende Pools.
  - **`F6` Gebäude `<= 3.5m`**: Drohnen (`y=4.0m`) fliegen darüber hinweg, `FLOORS=1` bleibt erhalten.
  - `F7` Einsturz ab `3/4` beschädigten Wänden (`80 DMG`, `6m`, Debris, Staub, Shake).
  - Atomare **`arenaGridMutation(gx, gz, newTile)`** (`mapRevision++` + `flatGrid` + `sectorGraph` + Worker-Sync + Chunk-Update).
  - *`F8` Decken-HP (`TILE.CEILING 80 HP`, Loch `1.5m`) = **`[NON-GOAL]`** (`Kritik #15`).*

## 8. ARENA-QUELLEN, BIENENWABE, SEKTOREN & XXL
- **Kuratierte Maps (`arenaRegistry.js`)**: `bunker_courtyard` (`40x40`, **4-Tile-Bunkertüren**, **6-eckig `shape:'hex'`**), **`Bunker-Hof`**, **`Brückenkopf`**, **`Panzer-Ebene`**, **`Fabrikhalle`**, `hex_fortress`, `semi_default`, **`FIRING_RANGE` (`30x30`)**, **`BOOTCAMP_ARENAS` (`bootcamp_01..10`)**, plus Custom Maps (`.arena.json`).
- **Generator (`mazeGenerator.js`)**:
  - `generateArena({mode, seed, size, startEdge, extractionFixed, layout})`:
    - `semi` (Default Standard): Perimeter; `3–5` nicht-überlappende Blöcke (`5x5..10x10`, nicht am Startrand); `10–15` `LOW_WALL`; Extraktion am Gegenrand; `2–3` `COLUMN_SPAWN`.
    - `open`: Perimeter + Cover-Cluster (Fahrzeuge/Sniper).
    - `rooms`: Räume `10x10..15x15` mit breiten Durchgängen (keine Fahrzeuge).
    - `hex` (Bienenwabe): Unzerstörbare Außenmauer als regelmäßiges Sechseck **auf dem 2D-Quadrat-Grid** (`getHexVerticesWorld`, `hexVoidMask`; keine toten Ecken; `16x16` Chunks/`Voxel-DDA`/`2D-BFS` unverändert). **`[PLANNED v1.9-gfx1b]` Glatte Außenmauer:** Visuell ersetzen 6 glatte, durchgehende 3D-Außenmauer-Paneele exakt entlang `getHexVerticesWorld()` die Treppenstufen (Grid-Kollision/BFS unverändert!).
    - **Gebäude-Fenster (`[IMPLEMENTED P5a]`):** `mazeGenerator.js` setzt via deterministischem Sub-RNG (`winRng`, Legacy-`rng` unberührt) **`2–3` intakte `TILE.WINDOW` pro Gebäude** (`3–4` bei großen Gebäuden `bw>=9 || bh>=9`), verteilt auf verschiedene Hausseiten neben den breiten Türen; plus `medRng` für `1–2` symmetrische BFS-erreichbare `TILE.MED_PAD` (`propBuilders.buildMine()` Default `showContours=true`; `updateDomeShieldVisual()` liest `DOME_SHIELD_CONFIG`).
    - **Return-Signatur**: `{grid, startZone, extractionPoint, coverTiles, columnSpawns, tacticalGates, medPads, seed}`.
  - Groß-Arenen (`width >= 90`): bis `72` Blöcke, `260` `LOW_WALL`, `24` Säulen, `48` Kisten, `4` Pedestals (`width < 90` bleibt exakt `3..5` Blöcke / `10..15` Cover für `arenaGenerator.test.js`); automatischer **Sackgassen-Pass**; `3–4` Tiles breite Portale.
  - `generateTrainingArena({focus, seed, playerSquad, difficulty})` -> `6` Templates (`01C` §3).
- **`[IMPLEMENTED v1.7-P2]` #1 Hex im Testmodus & `200x200`-Cap**: Default-Layout im Testmodus = **`'hex'`/`'hex_fortress'`** (`modeManager.js` & `ui.js`); Testmodus-Größe hart auf **`50..200`** (`200x200`) gedeckelt *(v1.5 erlaubte `400x400`)*.
- **Tiefe Aufstellungszonen**: Vordere `25–30%` der eigenen Hälfte (Spawn-Mindestabstand gegen Verkantung). In `2v2`/`2v2v2` halbiert in `WING_LEFT` / `WING_RIGHT` an `2` bzw. `3` Waben-Kanten (`TEAM_BLUE`/`TEAM_RED`/`TEAM_GOLD`).
- **Geteilte Arena-Hälften (`.sector.json`)**: Eigene Deckungen/Fallen + feste neutrale Mittelzone („Niemandsland“, `12–16m`, unbebaubar) + Merge-Hash-Check.
- **XXL (`160x160`–`200x200`)**: Chunk-Culling aktiv + hierarchische `16x16`-Sektor-BFS (`04` §5).
- **Spawning (`spawnUtils.js`)**: `computeReachableMask`, `isSpawnSpotClear`, `findClearSpawnNear`, `findRandomClearSpawn`, `findHomeSpawn` (prüft BFS-Erreichbarkeit, vollen Chassis-Radius, `hexVoidMask`, Bot-Abstand).

## 9. `environmentSystem.js` — TAGESZEIT, WETTER, `windVec` & EVENTS (`[IMPLEMENTED v1.6]`)
- **3-Stufen-Licht-Rig + `THREE.FogExp2`**: `HemisphereLight` + `DirectionalLight` (Mond/Sonne) + `AmbientLight`; Interpolation alle **`0.5s`**.
- **Tageszeit-Uhr (`00:00..24:00`)**: Presets `STATIC`/`REALTIME`/`TACTICAL_CYCLE (60x)`/`EXPEDITION_CYCLE (96x)`/`TIMELAPSE_MATCH_CLOCK` (bis `06:00`). Phasen-Werte -> `01C` §2.
- **Nacht-Licht**: Scheinwerfer als günstige Emissive-Kegel (`25m` Sicht / `60m` sichtbar; aus = `10m`); `FLARE_GRENADE`/`ILLUMINATION_MORTAR` spawnen lokale Helligkeits-Zonen (ohne Shadow-Maps). `DAZZLE_BLIND` (`2s`, `-20%` Präzision); `MUZZLE_FLASH_REVEAL` (`2.5s` Ping ohne `SILENCER_MOD`).
- **`windVec`-Physik**: Globaler Windvektor (Kompass-Pfeil im HUD; statisch oder dynamisch drehend). Treibt `SMOKE`/`SMOKE_GRENADE`/`MINE_SMOKE` (`pos += windVec * dt`); Fallschirm-Abdrift (`CARGO_DRONE`, `ILLUMINATION_MORTAR`, `1–2m` leicht / `8–12m` Sturm); Drohnen-Gegenwind `-25%` / Rückenwind `+20%`.
- **Regen/Extremwetter**: Regen-Übergang `FLOOR -> MUD` (Starkregen), Säure-Neutralisation (`2s`), Minen-Blindgänger (`20%`/`10%` alle `10s`), EMP-Kettenblitz (`3m`, max `2`), Schilde `-20%` Dauer. `DENSE_FOG`/`SANDSTORM`/`BLIZZARD`/`ION_STORM` -> `FogExp2`-Farbe/Dichte + Partikel-Pool.
- **Winter-Eis-Overlay (`[IMPLEMENTED b4391ac]` `src/world/environmentSystem.js`)**: `captureOriginalIceTiles()` (`:151`, `:687`) merkt sich originale `TILE.ICE`-Felder; `clearWinterIceOverlay()` (`:164`, `:195`) stellt das Original-Grid beim Jahreszeit-/Wetterwechsel sauber wieder her; Blizzard-Vereisung ist durch den **`season !== 'SUMMER'`-Guard** (`:750`) geschützt.
- **Air Events (`5`)**: `T-6.0s` (Sound + Boden-Schatten + Schneise Minimap/`TAB`), `T-2.0s` (Zielkreis/Fallschirm), `T=0s` (Einschlag/Landung).
- **Ground Events (`4`)**: `T-4.0s` Boden-Warnindikator -> `EARTHQUAKE` (Kamera-Shake * `screenShakeScale`, Wand-Schaden, Minen), `THERMAL_VENT`, `GROUND_SURGE` (expandierender Ring `0->45m`), `SINKHOLE_MUD` (temporäres `MUD`-Tile-Overlay `25s`).
- **Tor-Zyklen (`[PLANNED P7]` `H3`)**: `20s` zu / `50s` offen müssen zwingend über `simDt` in der Simulation laufen (**nicht** im Render-Loop, `R9`).

## 10. SPECIAL 3D VIEWS & CAMERAS (`[IMPLEMENTED v1.6/P4]`)
- **Live-3D-Hangar (Ebene 1)**: Zeigt aktives Squad, Tarn-Skins, `SQUAD_EMBLEM`, Veteranen-Sterne, `TROPHY_CABINET` (`12` leuchtende Hologramm-Exponate im Hintergrund; ab Rang 8 animiertes Holo-Podest, Rang 10 `APEX_COMMANDER`-Holo). `setHangarMode(true)` blendet `poolsRoot` aus.
- **`unitGalleryModal.js`**: Geteilter Offscreen-WebGLRenderer, 2-Reihen-Grid (`9x2`) ohne Scrollen/Podest (`[IMPLEMENTED v1.7-P4]`).
- **`POST_MATCH_MVP` Podium**: Beleuchtetes 3D-Podium (`mvp_spotlight_hum`) mit den 3 Top-Bots (`KRIEGSHELD`, `RETTER DES TAGES`, `EISERNER KERN`) samt Kill-Sternen & Kampfspuren.
- **`HANGAR_PHOTO_MODE` (`[KAMERA / SHOWCASE]`)**: Blendet HUD aus, freie Orbit-/Zoom-Kamera, Kulissen-Umschalter (`Hangar` | `Nacht` | `Schnee` | `Abendstunde`), speichert sauberes PNG (`shutter_snap`).
- **`SPECTATOR_DIRECTOR` (`director_cam_whoosh`)**: `3` Kamera-Modi: `AUTO_ACTION_DIRECTOR` (weicher Schwenk auf Explosion/Mole-Auftauchen/Overdrive/Kernbergung) | `FREE_DRONE_CAM` (`WASD`+Maus + X-Ray aller 3 Teams) | `PLAYER_EGO_FOLLOW` (Live-Schulterblick inkl. Possession).
- **`REPLAY_LASER_PING`**: Im pausierten Koop-/All-Hands-Replay projiziert Mausklick farbigen 3D-Laserstrahl + Zielkreis (`replay_laser_ping`) für alle synchronisierten Teilnehmer.
- **Top-Down-Snippet (`T`, Legacy `V`)**: Hebt Kamera `14–18m` über aktive Einheit, blendet `CEILING` aus, zeigt Bot-Marker (`WASD` bleibt aktiv).
- **`[IMPLEMENTED v1.9-p1b]` Zentrierter Arena-Überflug im Hauptmenü (`#25`)**: `computeMenuFlyoverCameraPose({ arenaW, arenaH, timeSec })` (`src/gameplay/playerController.js`) umkreist zentriert `(arenaW/2, arenaH/2)` (`angle = timeSec * 0.14`, `orbitR = max(10, maxDim*0.28)`, `camY = max(18, maxDim*0.48)`). `abortBattle()` belässt die letzte gespielte Arena aktiv (`worldRenderer.setHangarMode(false)`); `setHangarMode()`-API bleibt erhalten; `onSetHangarMode` triggert kein `setTopDownActive`.
- **`[IMPLEMENTED v1.9-p1b]` Mündungsfeuer-Versatz & Mörser-Teamfarbe (`#16`, `#26`)**: `muzzleGeo.translate(0, 0, 0.30)` im `worldRenderer.js`-Pool; `fireMortarShot()` speichert `team: shooter?.team ?? 'TEAM_BLUE'`; fliegende Mörser-Beacons, Boden-Warnkreise & Spieler-Mörser-Preview färben sich über das exportierte `getTeamColor(...)` strikt in Teamfarbe.
- **`[IMPLEMENTED v1.9-p1c]` Kombinierter Mörser-Warnkreis**: Äußerer Ring dauerhaft in Teamfarbe (`getTeamColor(mp.team ?? mp.shooter?.team ?? 'NEUTRAL_HOSTILE')`) + innerer pulsierender (`<=1Hz`, `warnOmega = min(maxLampFlickerRadPerSec, maxPulseHz * 2π) <= 4.0 rad/s`) roter Einschlag-Ring (`#ff1744`, `innerR = baseR * (0.34 + warnProgress * 0.28 + pulseWave * 0.14)`, streng innerhalb `0.84 * baseR`) während der letzten `impactWarnSec = 1.2s` *(früher `0.5s` `[SUPERSEDED by v1.9-p1c]`)* im bestehenden `glowPool.eventMarkers`-Pool (`0` neue Draw-Calls).

## 11. WETTER-SPRITE-UPGRADE & NACHT-BELEUCHTUNG (`[PLANNED v1.9-ui-hf / v1.9-gfx1a / v1.9-gfx1b / v1.9-gfx2]`)
- **IST-Diagnose (`propBuilders.js:706–731` / `worldRenderer.js:2048–2099`)**: Alle Wettertypen teilen derzeit einen einzelnen `InstancedMesh` aus gestreckter `BoxGeometry(0.05, 0.35, 0.05)` (`120` `performance`/`low`, `280` `standard`/`high`/`ultra`); Schnee wirkt als flache Quadrate (`2.2×0.35×2.2`), Nebel als Platten (`6.0×0.4×6.0`). Wandlampen existieren noch nicht (nur Fake-`headlightCones` an Bots).
- **Notebook-sichere Stufe (`[PLANNED v1.9-gfx1a]`, `STANDARD`/`ENHANCED` — `1` Draw-Call pro Pool, i7/Intel-iGPU-sicher, Fokus-Modul `src/world/weatherParticles.js`!):**
  - **Schnee / `BLIZZARD` / `WINTER`**: Weiche Billboard-Schneeflocken-Textur statt Boxen + leichtes `sin`-Taumeln.
  - **`DENSE_FOG`**: Weiche Nebel-Billboard-Schwaden statt `6.0×0.4×6.0`-Platten.
  - **`SANDSTORM`**: Weiche Staub-Sprites + leicht warmer Nebel.
  - **`ION_STORM`**: Runde Energie-Funken-Sprites + gecappte Blitze (`<=0.10s`).
  - **`RAIN_LIGHT` / `RAIN_HEAVY`**: Feinere Regenstriche + leicht abgedunkelter Boden (`STANDARD` 0 neue Draw-Calls).
  - **`NIGHT` Wandlampen (`D2/D3`)**: Comic-Wandlampen (an/aus/sanftes Flackern **`<=1 Hz`**) + **additive Fake-Lichtkegel** & Boden-Glow (`0` echte WebGL-Lichter auf `PERFORMANCE`/`LOW`/`STANDARD`/`ENHANCED`).
  - **Dekoration (`D1–D4` vorgezogen)**: Bodenpfeile, Warnschilder, Sektor-Nummern, Gefahrenstreifen, hängende Wandkabel, Rohre, Ketten-/Ölspuren-Ringbuffer (max `200` Decals), leichte Dampf-/Staubschwaden.
- **High-End GPU-Stufe (`[PLANNED v1.9-gfx2]`, `HIGH`/`ULTRA`)**:
  - **`HIGH`**: Größere Wetter-Pools (`600–800`), Regen-Spritzringe + nasse PBR-Glanzflächen (`roughness` reduziert), echte Kamera-nahe ShadowMap (`1024–2048px`), stärkere `D4`-Partikel.
  - **`ULTRA`**: `1200–2500` Schneeflocken mit Tiefenstaffelung/Verwehungen, Pfützen-Spiegelungen (`RAIN_HEAVY`), **gepoolte echte `SpotLight`s (`4–8` nächste Nacht-Wandlampen zur Kamera)** beleuchten Boden, Wände & vorbeilaufende Bots real, dichte `D4`-Volumenschwaden in Lichtkegeln, `ION_STORM`-Lichtbögen an Metallkanten/Schilden.
- **Guardrail**: Epilepsie-Cap (`<=0.10s` Blitze, `<=1 Hz` Puls/Flackern) gilt **strikt** auf **allen** Stufen inkl. `ULTRA`-Bloom & Wandlampen.
- **`[PLANNED v1.9-ui-hf]` *(vorgezogen aus `v1.9-gfx1`)* Mörser-Warnring außen → innen:** Roter Einschlag-Ring schrumpft in den letzten `impactWarnSec = 1.2s` von **`0.96 * baseR` auf `0.08 * baseR`** bis zum Einschlag *(löst IST `0.34 -> 0.62` in `worldRenderer.js ~2320–2337` aus `v1.9-p1c` ab `[SUPERSEDED by v1.9-plan6]`, `v1.9-gfx1`-Plan `[SUPERSEDED by v1.9-plan6]`)*; äußerer Teamfarb-Ring bleibt dauerhaft stehen.
- **`[PLANNED v1.9-gfx1a]` Waben- & Technikplan-Wandtexturen (`textureAtlas.js`, `0` Extra-DC):** Militärische Hex-Waben-Prägung an Außenwänden + angedeutete Schaltplan-/Technikplan-Panels an Innenraum-Wänden (`TILE.CEILING`-Nachbarn).
- **`[PLANNED v1.9-gfx1a]` Low-HP-Effekte-Fix & sofortiger Heilungs-Reset:** Ersetzt `<30% HP` Debris-Klötze (`size: 0.55`) durch feine Funken-Streifen + kleine Rauchwölkchen + `D1`-Ölspur-Decals; nach Heilung (`hp / maxHp >= 0.30`) stoppen Funken, Blitze, Rauch, Humpeln & neue Öltropfen **sofort**.
- **`[PLANNED v1.9-feel2]` 3D-Sniper-Ziellaser (tageszeitabhängig, kein 1px-Line!):** Gepoolter dünner 3D-Volumen-Strahl (`InstancedMesh`, Durchmesser `~0.022–0.035m`, `MAX_SNIPER_LASERS = 16`, `1` Draw-Call + glühender Auftreffpunkt; Feind `#FF1744`, Verbündete `#00E676`/`#FFB300`), nur sichtbar bei `sniperScoped` / KI `sniperAiming`; Deckkraft/Dicke invers zur Tageshelligkeit (Tag `~0.18–0.22`, Dämmerung/Nebel `~0.42`, Nacht `~0.68–0.78`).
- **`[PLANNED v1.9-feel2]` Sichtbares 3D-Panzer-/Raketen-Projektil & Ego-only Patronenhülsen:** Leuchtender 3D-Bolzen + Rauchschweif (`TANK_CANNON`/`ROCKET_LAUNCHER`/`RAILGUN`) im Projektil-/Tracer-Pool; max. `20` Messing-Hülsen (`0.8s`) ausschließlich für die Spieler-Waffe im Debris-Pool *(zieht Ego-Teil von `K5` vor)*.
- **`[PLANNED P5b]` 3D-Waben-Formations-Boden-Vorschau:** Sechseck-Waben-Marker (`glowPool.eventMarkers`) in kontraststarkem **Taktik-Amber (`#FF9100`) + dunklem `#05080d`-Innenkontrast** (auch auf bereits belegten Positionen sichtbar!), Wand-/Gebäude-Spiral-Snap (`1..4m` auf `TILE.FLOOR`), **verschwindet sofort sauber beim Loslassen** von `KeyF`/`KeyH`.
- **`[PLANNED P5b]` EMP-„Störnetz“-Visuals & `mine_dog`-Bauch-LEDs (`v1.9-plan6`):** Blaues Netz-Decal + kleine Energie-Bögen am getroffenen Ziel (Flackern `<=1 Hz`), Symbol **`⚡ GESTÖRT`**; `mine_dog` zeigt `3` Bauch-LEDs für Restminen + blinkt bei `0.8s`-Abschuss-Zündverzögerung (`<=1 Hz`).
- **`[PLANNED P5c]` Comic-Mehrphasen-Explosion & Rauchpilz (`src/world/explosionEffects.js`, `A5`/`A8`/`C5`):** Ersetzt die gleichförmigen `SphereGeometry`-Kreise in `glowPool.explosionFlashes` *(`[SUPERSEDED by P5c]`)* durch eine gezackte **3D-Comic-Stern-Geometrie + schwarze `BackSide`-Outline-Shell** im `InstancedMesh` (`1–2` Draw-Calls für alle Explosionen, auch aus Drohnen-Draufsicht ohne Boden-Clipping).
  - **3 Phasen (Epilepsie-Cap `<=0.10s`):** (1) `0.00–0.09s` weiß-gelber Comic-Zacken-Peak + optional schneller Boden-Schockwellenring (`eventMarkers`); (2) `0.08–0.32s` 2–3 versetzte, drehende Zacken-Feuerball-Klumpen + Debris; (3) `0.20–1.80s` **2-Ebenen-Rauchpilz** aus dem bestehenden `solidPool.smoke` (`0` Extra-DC: schmaler aufsteigender Stiel + breitere Pilzkappe, `5–7` Sprites `STANDARD`, `10–14` `HIGH`/`ULTRA`).
  - **5 differenzierte Bot-Profile:** (a) *Leichte Bots* (`scout`, `ghost`, `mine_dog`, `leech`): kompakter orange-cyaner Elektro-Pop + blaue Funken, kein Riesenpilz; (b) *Drohnen*: Cyan-Lichtbogen beim Abschuss + Absturz + kleiner Krater-Burst; (c) *Munitions-/Spreng-Bots* (`mule`, `mortar`, `mole_sapper`): Cook-Off-Doppel-Pop (zweiter versetzter Zacken-Pop nach `0.15s`); (d) *Schwere Mechs* (`juggernaut`, `heavy_mortar_walker`): Reaktor-Druckstoß → großer Zacken-Burst + Rauchpilz; (e) *Panzer* (`siege_tank`, `light_apc`, `awacs_rover`): 2-Stufen-Panzertod inkl. abfliegendem `siege_tank`-Turm bei schwerem Anti-Tank-Treffer (`01A` §7.5).
- **`[PLANNED P5d]` `PYRO`-Brandlache & `GRENADE_LAUNCHER`-Warnring (`v1.9-plan6`):** `PYRO`-Todes-Brandlache (`r = 1.5 + 2.0·f` m, Dauer `4 + 6·f` s, max `4` Lachen gleichzeitig) als **`1` `InstancedMesh` Bodenscheibe + wenige Flammen-Billboards** (Flackern `<=1 Hz`); `2s` Nachbrennen nutzt vorhandenes Burning-VFX. **`GRENADE_LAUNCHER`** nutzt einen kleinen Einschlag-Warnring nach innen (analog Mörser-Warnring).
- **`[PLANNED v1.9-gfx1a]` Einheitliche Comic-Outlines & Kampfspuren (`GFX1-COMIC-UNIFY`):** Chunk-gebatchte `BackSide`-Outlines (`>40m` culled) für `crate`, `breachWall`, `column`, `pedestal`, `gate`, `switchBox` *(normale `wall`-Tiles **ohne** Einzel-Gitter-Outline!)*; 1-DC-Outlines für `solidPool.drops` & `solidPool.wrecks`; **Fresnel-Ink-Rim** im `solidPool.smoke`-Shader (`0` Extra-DC); `#05080d`-Kontrast-Rand auf Mörser-Warnringen & Flugbahn-Parabel; längere **Mörser-Rauchspur (`1.0–1.3s`)** als Artillerie-Ortung; dauerhafte **Krater-/Brand-Decals (`DECAL_SCORCH`)** im `solidPool.decals`-Ringbuffer (`0` Extra-DC); sichtbare **Support-Strahlen** (`engi` Reparatur grün, `mule` Munition gold-amber im Tracer-Pool).
- **`[PLANNED v1.9-feel2]` Comic-3D-Projektile (`2` DC gesamt):** `InstancedMesh`-Paar (stilisierte Granaten-/Raketen-/Geschoss-Geometrie + **dicke schwarze `BackSide`-Shell `scale 1.15–1.18`**) für `MORTAR`, `HEAVY_MORTAR`, `TANK_CANNON`, `ROCKET_LAUNCHER` (später `v1.9-p3` Granaten, `P5d` `GRENADE_LAUNCHER` & `A5`); ersetzt plain `glowPool.beacons`-Boxen *(`[SUPERSEDED by v1.9-feel2]`)*!
- **`[PLANNED v1.9-gfx1b]` Außenmauer-Architektur, Kulisse & lebendige Arena (`GFX1-PERIMETER-LIFE`):**
  - **Glatte 6-Seiten-Hex-Außenmauer (`getHexVerticesWorld()`, Grid/BFS unverändert!)**, **`6` Eck-Bastionen** (`4` Rechteck), Stützpfeiler alle `8–10m`, Betonsockel + Stahl-Wehrgang, Sektor-Codes (`N-01`, `E-02`, …) + **`perimeterTopType` je Arena/Theme**: **Stacheldraht/NATO-Draht** (`ARMY_BLUE`/`DESERT_SAND`), **leuchtender Laserzaun** (`TACTICAL_SLATE`/Hex-Festung), **Panzer-Brüstung/Zinnen** (`ARCTIC_ICE`/Industrie).
  - **Home-Zone-Überdachung & Werkbank-Kulisse:** Leichtes Stahl-/Träger-Schutzdach über blauer/roter Home-Zone (im Drohnen-/TopDown-Modus sauber mit `ceilingMeshes` ausgeblendet!) + dekorative **Werkbank / Wartungs-Arm** mit gelegentlichem Schweißfunken (`<=1 Hz`). **`[PLANNED v1.9-gfx1b]` (`v1.9-plan5`):** Verbeulter **„10W-40 Motoröl“-Blechbecher** + schwenkender **Mini-Ventilator** bei `season === 'SUMMER'` (respektiert `gameplay.stadiumGagsEnabled`).
  - **Wabenförmige Live-Arena-Anzeigetafel (`1` DC, Sechseck-/Waben-Rahmen, NICHT rechteckig!, `GFX1-SCOREBOARD-TEST`, `v1.9-plan6`):** An `1–2` glatten Hex-Außenwänden leicht geneigt; **Canvas-Update nur bei Events** (`BLAU X : Y ROT`, `WELLE N`, Kurz-Flash `HEADSHOT!` / `TANK DOWN!`). **Extras:** MVP-Rufzeichen nach jeder Welle, Multi-Kill-Text (**`DOPPEL!`** / **`TRIPLE!`** / **`SCHROTTLAWINE!`**), **`LETZTER MANN STEHT`**, **Bot-Cam-Gag** (winkender Bot; unter `gameplay.stadiumGagsEnabled`), Wellen-Countdown in der Pause. **Gags/Gimmicks/Anzeigetafel auch im Testmodus** (Schießstand/Test-Arena: Detailstufe gemäß Grafik-Preset, An/Aus weiterhin über Gag-Settings); im Testmodus zeigt die Tafel fest **`WELLE 1`**; **in Modi ohne Wellen gibt es keine Wellenanzeige** (nur Score/Kills/Status).
  - **Vibrierende Comic-Megafone & Wand-Graffitis (`[PLANNED v1.9-gfx1b]`, `v1.9-plan5`):** `2–4` Lautsprecher-Trichter an den Eck-Bastionen (Stretch-&-Squash-Scale + `2–3` weiße Schallwellen-Ringe bei Portal-Stil-Stadion-Durchsagen / `stadium_pa_chime`); dezente **Wand-Graffitis** als Textur-Variante in `textureAtlas.js` (`0` Extra-DC) an Außenmauer-Panels; beide respektieren `gameplay.stadiumGagsEnabled`.
  - **Zerstörbare Staffage-Objekte (non-blocking, 0 Pathfinding-Risiko, mit Comic-Outline):** `D2`-Wandlampen/Neonröhren (`prop_glass_lamp` + Licht aus), `D3`-Dampf-/Druckrohre (`prop_steam_hiss` + `3–4s` Dampfstrahl), Schaltkästen/Monitore (Kurzschluss-Funken), Blechfässer/Warnschilder (`prop_metal_clang`), seltene rote Gefahrengut-Fässer (`2–4`/Arena, 2 Treffer → `0.25s` Zischen → `~40 DMG` Mini-Splash + Ölfleck, `prop_barrel_boom`), Beton-Pflanzkübel/Sandsäcke (`prop_ceramic_shatter`).
  - **`2–4` neutrale Außenmauer-Deko-Bots (`PERFORMANCE`/`LOW` aus `[SUPERSEDED by v1.9-plan5 Gag-Entkopplung]` → gesteuert über `gameplay.stadiumGagsEnabled`, unabhängig vom Grafik-Preset!; warn-gelb/grau, 0 Kollision/Radar, recyceln `buildUnitModel()`):** `1–2×` **sitzende Zuschauer-Bots** (baumelnde Beine, Kopf folgt Explosionen/Kills, Nicken/Hand bei Headshot; **`v1.9-plan5` Upgrade:** „9.5“/„10.0“-Bewertungsschild bei Headshot/Tank-Kill, Ölkanne, Jubel/Arme-hoch, La-Ola bei Squad-Wipe, leuchtende Nacht-Visiere), `1–2×` **Wehrgang-Wach-Patrouille** (`8–12m`, stehenbleiben, runter/links/rechts schauen, umdrehen; bei Spieler-Schuss `2.5s` empört ducken) & `1×` **Kamera-/Schiedsrichter-Drohne** außen an der Krone mit rotem `REC`-Licht (`<=1 Hz`; **`v1.9-plan5`:** Foto-Blitz **`<=0.08 s`** Epilepsie-Cap + bestehender Audio-Key **`shutter_snap`**).
  - **Notebook-FPS-Booster `Bot-Animations-LOD` (`[PLANNED v1.9-gfx1a]`, `v1.9-plan5`):** Bots außerhalb von **`>45 m`** (`performance`/`low`/`standard`) bzw. **`>75 m`** (`high`; aus auf `ultra`) fahren/zielen regulär weiter, überspringen aber teure pro-Frame 2-Bone-IK-/Ketten-Glied-Updates (nur Basis-Transform) → spürbare CPU-Entlastung bei `100v100` auf i7-Notebooks.
- **`[PLANNED v1.9-gfx2]` Schwenkende Suchscheinwerfer (`HIGH`/`ULTRA`, `EVENING` & `NIGHT`):** `2–4` drehbare Scheinwerfer auf den Eck-Bastionen (`<=0.3 Hz`, epilepsie-sicher; `HIGH` = additiver Lichtkegel + Boden-Lichtkreis; `ULTRA` = zusätzlich echte gepoolte `SpotLight`s + Staub im Kegel); **Last-Stand (`<=2` Bots/Team):** Mauer-Warnleuchten/Suchscheinwerfer auf warmes Alarm-Amber (`<=0.5 Hz`).
