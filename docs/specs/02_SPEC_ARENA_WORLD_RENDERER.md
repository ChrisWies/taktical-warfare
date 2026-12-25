# 02_SPEC_ARENA_WORLD_RENDERER.md — 3D-WELT, RENDERER, ATLAS, UMWELT & VFX (TACTICAL WARFARE v1.6 IST / v1.7 PLAN)
# Status: AUTORITATIV | Tags: [IMPLEMENTED v1.6] · [PLANNED P2..P4] · [DEFERRED P6/P8] · [NON-GOAL]
# OWNS_FILES: src/world/worldRenderer.js, src/world/arenaRegistry.js, src/world/mazeGenerator.js, src/world/textureAtlas.js, src/world/environmentSystem.js, src/gameplay/spawnUtils.js
# EXPORTS_SOT: TILE, TILE_PROPERTIES, ARENA_THEMES, SEASON_PALETTES, ATLAS_SLOTS, getHexVerticesWorld, computeReachableMask, isSpawnSpotClear, findHomeSpawn
# INVARIANTS: 16x16 Chunks | Zero Real-Time Shadows in standard | FLOORS=1 | Decals plan auf Oberfläche | Rauch endet mit Trümmern | TILE.WALL=Decal / TILE.CORE_WALL=Ricochet
# TESTS: tests/arenaGenerator.test.js, tests/propBuilders.test.js, tests/environmentSystem.test.js, tests/tacticalBatchFixes.test.js, tests/visualRadarAudioFixes.test.js

*Numeric refs -> `01A` / `01C` | Bot-Blueprints & Comic-Outlines -> `07_SPEC_VISUAL_ART_DIRECTION.md`.*

## 1. THREE.JS RENDERER & GRAFIK-FEINTUNING (`[IMPLEMENTED v1.6]`)
- WebGL2, `antialias` (aus in `performance`), `pixelRatio <= preset.maxPixelRatio`, sRGB, ACESFilmicToneMapping (`high`/`ultra`).
- Presets (`01C` §4.1): `performance`/`low` | `standard` *(iGPU-Default: `MeshLambertMaterial`, `128px`, `shadows=false`, `cullDist=70m`)* | `high` (`MeshStandardMaterial`, `256px`, `4x` Aniso, `75m`) | `ultra` (`512px`, `PCFSoftShadowMap`, Bloom, `95m`).
- **12:00-Uhr-Mittagslicht (`SKY_RIG_PRESETS.DAY` in `environmentSystem.js`)**: `sky=0x9ec9f2`, `ground=0x5c6e84`, `sun=0xfff8eb`, `sunInt=1.75`, `hemiInt=1.15`, `fog=0x8ca6c2`, `fogDens=0.005` (`MORNING/EVENING/NIGHT` + `WEATHER_FOG_OVERRIDES`: `DENSE_FOG=0.055`, `SANDSTORM=0.048`, `BLIZZARD=0.045`, `ION_STORM=0.032`, `RAIN_HEAVY=0.026`, `RAIN_LIGHT=0.018`).

## 2. GEOMETRY BATCHING & 1-DRAW-CALL POOLS (`worldRenderer.js`, `[IMPLEMENTED v1.6]`)
- **`16x16` Chunked `InstancedMesh`**: Boden, `WALL`, `LOW_WALL` (inkl. `tw_barricade_outline_hull` in `chunk.outlineMeshes`), `HIGH_WALL`, `BREACH_WALL`, `EMBRASURE`, `SILL`, `WINDOW`, `CEILING` (ausgeblendet in Top-Down `T` / Drohne).
- **Pool-Kapazitäten (IST v1.6)**:
  `MAX_BOT_INSTANCES=256` | `MAX_BLOB_SHADOW_INSTANCES=150` | `MAX_DROP_INSTANCES=128` | `MAX_WRECK_INSTANCES=128` | `MAX_DECAL_INSTANCES=256` | `MAX_DEBRIS_INSTANCES=384` | `MAX_TRACER_INSTANCES=64` | `MAX_MUZZLE_INSTANCES=32` | `MAX_EXPLOSION_FLASHES=24` | `MAX_SMOKE_INSTANCES=512` | `MAX_MORTAR_ARC_POINTS=32` | `MAX_BEACON_INSTANCES=32` | `MAX_DOME_INSTANCES=12` | `MAX_ENV_PARTICLES=180`.
- **Neue v1.5/v1.6 VFX-Pools**:
  - `glowPool.muzzleFlashes`: `OctahedronGeometry`, `MeshBasicMaterial`, `0.05s` an Laufmündung (`getBotMuzzleOrigin`).
  - `glowPool.explosionFlashes` + `pendingExplosions`: **Zweistufige schwere Explosion** (`HEAVY_EXPLOSION_CHASSIS`: `t=0.0s` Funkenblitz + `t=0.25s` Hauptfeuerball + `24` Trümmer + `12` Glut + `wreckSmokeEmitters`).
  - `solidPool.smoke`: Auftrieb, Winddrift, Skalierung & Alpha->0 (`smokeAlphaAttr`).
  - `glowPool.teamMarkers`: Dünne 3D-Team-HP-Balken über sichtbaren Einheiten (`camera`-Billboard).
  - `mortarArcLine` (`MAX_MORTAR_ARC_POINTS=32`): 3D-Zielparabel + Boden-Aufprallring bei aktivem Mörser / fliegenden `activeProjectiles`.
  - **Flammenwerfer-Kegel** (`spawnFlamethrowerCone`), EMP-Kettenblitze (`spawnEmpChainArc`), `WeatherParticlePool` (Regen/Schnee/Laub/Sand/Ionen), `GroundSurgeRing`, `FlareOrb`, `HeadlightCone`, `TowCable`.
- **Clean `dispose()`**: Alle Geometrien, Materialien, `CanvasTexture`s, Instanced-Buffer & RenderTargets freigeben.

## 3. PROCEDURAL `textureAtlas.js` (`128–512px`, `[IMPLEMENTED v1.6]`)
- `4x4` Grid (`16` `ATLAS_SLOTS`); `ARENA_THEMES` (Live-Umschalter in Settings Tab 1):
  - **`ARMY_BLUE`** *(Default über `SEASON_PALETTES.INDUSTRIAL`)*: `floor=#4B5F78`, `wall=#5C7390`, `lowWall=#6B83A1`, `fog=#6D85A3`
  - **`TACTICAL_SLATE`**: `floor=#647082`, `wall=#788292`, `lowWall=#788292`, `fog=#94A3B8`
  - **`DESERT_SAND`**: `floor=#9E8262`, `wall=#7D6448`, `lowWall=#8E7355`, `fog=#B59B7A`
  - **`ARCTIC_ICE`**: `floor=#8CA3B5`, `wall=#627B91`, `lowWall=#7690A6`, `fog=#A6BED1`
- Prozedurale Spezialtexturen: `ARMOR_DETAIL_TEX` (`#EEF2F6` neutral für saubere Team-Multiplikation), `BULLET_HOLE_TEX` (`alphaTest: 0.02`, 8 Risse, Schmauchhof), `BLOB_SHADOW_TEX`, `BREACH_WALL_TEX`, `CAMO_TINTS` (`6`), `BATTLE_SCARS`, `SQUAD_EMBLEM`, `DYNAMIC_SCORCH_DECALS` (`stampExplosionScorch`).

## 4. LOW-POLY-EINHEITEN, ANIMATION & `.glb` DROP-IN
*Vollständige Blueprints (18 Modelle), 2-Bone-IK, Panzerketten, Aim-Lock & Farben Option A -> **`07_SPEC_VISUAL_ART_DIRECTION.md`**.*

## 5. STUFENLOSE 3D-BEWEGUNG & KOLLISION
- **`[IMPLEMENTED v1.6]`**: Stufenlose 3D-Position `(x,y,z)` auf `2D`-Nav-Raster.
- **`[PLANNED P3]` #11 Echter Kollisionsradius**: Aktuell schrumpft `possession.js:529` den Wand-Kollisionsradius auf `Math.min(0.26, ...)` -> Panzerketten/Walker-Beine ragen in Wände! Fix: echten `CHASSIS_STATS[id].radius` (+ Ketten-/Fuß-Clearance) mit 8-Punkt-Kreis-Check gegen Wände + sanftes Herausdrücken aus Wandnormalen & BFS-Neuberechnung bei Ecken-Verkeilung.
- **`[PLANNED P3]` #10 Reale Delta-Bewegung**: `worldRenderer.js` übergibt/berechnet `actualSpeed = Δdist/dt` & `actualTurnVel = Δyaw/dt` -> Beine, Räder & Ketten animieren **ausschließlich** bei echter Bewegung/Drehung (`>0.08 m/s`).

## 6. COMPLETE TILE, HAZARD & NEUTRAL OBJECT MATRIX (`[IMPLEMENTED v1.6]`)
| Tile | LOS | Projektil | Begehbar | Mechanik / Konter |
|---|---|---|---|---|
| `TILE.WALL` | blockt | blockt | nein | **Unzerstörbar (`Infinity`)**, Perimeter/Blöcke — **`[IMPLEMENTED v1.7-P2]` #15: Einschussloch, kein Standard-Ricochet!** |
| `TILE.CORE_WALL` | blockt | blockt | nein | Unzerstörbar, blockt `A_BURROW` — **`[IMPLEMENTED v1.7-P2]` #15: Reflektierende Panzerwand (1x Ricochet, `skipDecal:true`)!** |
| `TILE.FLOOR` / `CEILING` | frei / — | frei / Decke | ja / — | `CEILING` ausgeblendet in Top-Down `T` / Drohne; nimmt Decken-Decals an |
| `TILE.SILL` / `WINDOW` | blockt / blockt | frei / blockt | nein | `WINDOW` 1. Treffer -> `18–26` Glasscherben -> `SILL` |
| `TILE.CRATE` | blockt | blockt | nein | `CLUB`-zerbrechbar -> `CRATE_LOOT_CONFIG` |
| `TILE.LOW_WALL` | frei | blockt | nein* | Überrennbar (`juggernaut`/`siege_tank`); zerstörbar (`SHOTGUN`/`MORTAR`/`ROCKET`/`TANK_CANNON`/`OVERLOAD`/`AIRSTRIKE`) |
| `TILE.HIGH_WALL` | blockt | blockt | nein | Konter: `MORTAR`/Granate/`ROCKET`/Umweg/`MOLE_SAPPER` |
| `TILE.BREACH_WALL` | blockt | blockt | nein | Nur `C4`/`ROCKET`/`TANK_CANNON`/`OVERLOAD`/`EARTHQUAKE` -> `3m` Bresche + Staub |
| `TILE.JAMMER` | frei | frei | nein | `120 HP`, `10m` Drohnen-Block (max `2`/Sektor) |
| `TILE.MUD` / `ICE` / `BUSH` | frei | frei | ja | `MUD=0.65x` (EMP-Leiter); `ICE` rutschig; `BUSH` Concealment |
| `TILE.EMBRASURE` / `SWITCH` / `GATE` / `INVULNERABLE_GATE` | einseitig / — / zu / blockt | einseitig / — / zu / blockt | nein / — / zu=nein / nein | Scharte / Taktik-Schott / Missions-Tor (nur untergrabbar) |
| `TILE.START_ZONE` / `EXTRACTION` / `COLUMN_SPAWN` / `PEDESTAL` / `RESUPPLY` | frei | frei | ja / ja / nein / nein / nein | Aufstellung, Ziel, zerstörbare Säule, Interaktion, Nachschub |
- Hazards: `MINE_PROX`, `MINE_C4`, `MINE_ACID`, `MINE_GLUE`, `MINE_SMOKE`, `ROLLING_MINE`, `ACID_PUDDLE`, `ALARM`, `CHARGE_PAD`, `TIMING_LASER`, `FLICKER_FOG`, `ACID_FLASK`, `GLUE_TRAP`, `SMOKE`.
- Neutrale: `AUTO_TURRET`, `ROGUE_TANK`, `EMP_PYLON`, `FORWARD_RELAY`, `NEUTRAL_HARDPOINTS`.

## 7. `Voxel-DDA`, DECAL-FIX, RAUCH, EXPLOSIONEN & `CORE_WALL`
- **`[IMPLEMENTED v1.6]`**: Prefilter + `Voxel-DDA` + `DOME_SHIELD` Kugel-Schnitt + `Aegis` `110°` + Wall-Decal-Kantenclamp + Decken-Decals (`TILE.CEILING`) + `LASER` `3x Ricochet` (`selfHitOnBounce:true`).
- **`[IMPLEMENTED v1.7-P2]` #6 Boden-Decals plan waagerecht**:
  - Signatur-Bug in `worldRenderer.js:2294,2306` fixen (`spawnDecal({ x, y, z, nx:0, ny:1, nz:0, ... })` als **1 Objekt** statt 3 Argumenten).
  - Boden-Treffer in `weapons.js` / `clampWallDecal` mit `(nx=0, ny=1, nz=0)` plan auf `y=0.018` ausrichten (`PlaneGeometry` flach via `nx/ny/nz`-Quaternion + Roll um Welt-Y, Boden-Tile-Clamp).
- **`[IMPLEMENTED v1.7-P2]` #9 Rauchwolken enden mit Trümmern**: `wreckSmokeEmitters.remainingSec` hart an `sinkAfterSec - 2.0s` koppeln (keine `22.5s` Geister-Rauchfahnen nach Verschwinden der Wracks/Trümmer!); Scorch-Zonen-Rauch (`L2316`) zeitlich deckeln.
- **`[IMPLEMENTED v1.7-P2]` #14 Explosionen & Rauch nach Bot-Größe**: Stufenlose Skalierung über `sizeFactor = Math.pow(radius / 0.55, 1.35)` (`radius` aus `CHASSIS_STATS`) für Feuerball, Schockwelle, Trümmer & Rauch (Drohne/Scout klein -> Hunter/Aegis mittel -> APC/Walker/Siege-Tank groß).
- **`[IMPLEMENTED v1.7-P2]` #15 Wand-Einschusslöcher vs. reflektierende Wände**: `weapons.js:919-924` umbauen — Standard-Munition schlägt in **`TILE.WALL`**, `LOW_WALL`, `HIGH_WALL`, `CRATE`, Boden, Decke normal mit Einschussloch ein (`bounces=0` für Standard-Ammo auf Normalwänden); **1x ballistischer Abpraller + Funken + `skipDecal:true` nur an `TILE.CORE_WALL` / `reflectsBallistic:true`** (`LASER` behält 3x Ricochet).
- **`[DEFERRED P6]` Zerstörbare Deckung (`F2–F7`, ohne `F8`)**: `COVER_HP_CONFIG` (`WALL=Infinity`, `LOW_WALL=100`, `HIGH_WALL=300`, `BREACH_WALL=c4Only`, `CRATE=40`), Debris bei `70/40/10%`, Bruchkanten-Decal aus Atlas (kein Mesh-Swap), Einsturz ab `3/4` beschädigten Wänden (`80 DMG`, `6m`), atomare **`arenaGridMutation(gx, gz, newTile)`** (`mapRevision++` + `flatGrid` + `sectorGraph` + Worker-Sync + Chunk-Update).

## 8. ARENA-QUELLEN, HEX, GROSS-ARENEN & `spawnUtils.js` (`[IMPLEMENTED v1.6]`)
- **Kuratierte Maps**: `bunker_courtyard` (`40x40`, **4-Tile-Bunkertüren**, **6-eckig `shape:'hex'`**), `hex_fortress`, `semi_default`, `firing_range` (`30x30`), `bootcamp_01..10`.
- **Generator (`mazeGenerator.js`)**: `semi`, `open`, `rooms`, `hex` (`getHexVerticesWorld`, `hexVoidMask`); bis **`400x400`** im Testmodus (`width >= 90`: bis `72` Blöcke, `260` `LOW_WALL`, `24` Säulen, `48` Kisten, `4` Pedestals; `width < 90` bleibt exakt `3..5` Blöcke / `10..15` Cover für `arenaGenerator.test.js`); automatischer **Sackgassen-Pass**; 3–4 Tiles breite Portale.
- **`[IMPLEMENTED v1.7-P2]` #1 Hex im Testmodus**: Default-Layout im Testmodus (`modeManager.js:557` **und** `ui.js:2234`) von `'semi'`/`'semi_default'` auf **`'hex'`/`'hex_fortress'`** umstellen.
- **Spawning (`spawnUtils.js`)**: `computeReachableMask`, `isSpawnSpotClear`, `findClearSpawnNear`, `findRandomClearSpawn`, `findHomeSpawn` (prüft BFS-Erreichbarkeit, vollen Chassis-Radius, `hexVoidMask`, Bot-Abstand).

## 9. `environmentSystem.js` — TAGESZEIT, WETTER, `windVec` & EVENTS (`[IMPLEMENTED v1.6]`)
- 24h-Uhr (`STATIC`/`REALTIME`/`60x`/`96x`/`TIMELAPSE`), 4 Seasons, `EXTREME_WEATHER` (`RAIN_LIGHT`, `RAIN_HEAVY`, `DENSE_FOG`, `SANDSTORM`, `BLIZZARD`, `ION_STORM`), dynamischer `windVec` (Rauch, Fallschirm, Drohnen `-25%/+20%`), 5 Air-Events (`T-6s/T-2s/T=0s`), 4 Ground-Events (`T-4s`).
- Tor-Zyklen (`[DEFERRED P8]` `H3`) müssen zwingend über `simDt` in der Simulation laufen (nicht im Render-Loop!).

## 10. SPECIAL 3D VIEWS & KAMERAS (`[IMPLEMENTED v1.6]`)
- Live-3D-Hangar (`setHangarMode(true)` blendet `poolsRoot` aus, 12 Trophäen-Podeste), `unitGalleryModal.js` (Offscreen-WebGLRenderer), `POST_MATCH_MVP`, `HANGAR_PHOTO_MODE`, `SPECTATOR_DIRECTOR`, `REPLAY_LASER_PING`, Top-Down (`T`, `14–18m`, blendet `CEILING` aus).
