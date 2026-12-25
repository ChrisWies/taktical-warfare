# 07_SPEC_VISUAL_ART_DIRECTION.md — 3D-BOT-DESIGN, TEAMFARBEN, COMIC-OUTLINE, IK, KETTEN & VFX (TACTICAL WARFARE v1.6 IST / v1.7 PLAN)
# Status: AUTORITATIV (Konsolidiert aus 07 v1.5 Upload + v1.6 Commits 8efdc68/934b5dc/706b7c9) | Tags: [IMPLEMENTED v1.6] · [PLANNED P2..P5] · [DEFERRED P6/P8]
# OWNS_FILES: src/world/models/unitBuilders.js, src/world/models/propBuilders.js, src/world/textureAtlas.js, src/world/worldRenderer.js, src/world/environmentSystem.js
# EXPORTS_SOT: ALL_UNIT_IDS, buildUnitModel, updateUnitAnimation, disposeUnitGroup, computeBotMuzzleOrigin, applyVeteranVisuals, ARENA_THEMES, SEASON_PALETTES, buildHangarScene
# INVARIANTS: 1u=1m | FORWARD=-Z | UP=+Y | Zero Real-Time Shadows in standard | mortar bleibt 2-beinig! (#5) | Epilepsy <=0.10s / <=1Hz | Decals plan auf Oberfläche (#6) | Rauch endet mit Trümmern (#9)
# TESTS: tests/unitBuilders.test.js, tests/propBuilders.test.js, tests/muzzleOrigins.test.js, tests/visualRadarAudioFixes.test.js, tests/tacticalBatchFixes.test.js

## 1. VISUAL PILLARS & HARD-SURFACE COMIC STYLE CONTRACT (`[IMPLEMENTED v1.6]`)
- `STYLE="Hard-Surface Low-Poly + Tactical Comic-Outline"`; `UNIT_SCALE=1u=1m`; `FORWARD=-Z`; `UP=+Y`.
- `BEVEL_POLICY`: `createChamferedBoxGeometry`, `createTaperedVBoxGeometry`, `createWedgeGeometry` (`ExtrudeGeometry`, bevel `0.022..0.03`), `buildTacticalHelmet`, `buildMultiLayerPauldron`, `buildArmoredHand`, `buildHumanoidLeg`, mehrteilige Waffen (`buildWeaponMesh`).
- `JOINT_POLICY`: dunkle Gelenk-Kugeln (`addJointBall`) & Zylinder (`addJointCylinder`), Material `FRAME_DARK_HEX`, Name `tw_joint`.
- `MATERIAL_PRESETS`: `performance`/`low`/`standard` -> `MeshLambertMaterial` + `MeshBasicMaterial` (`castShadow=false`, `receiveShadow=false`); `high` -> `pooled_dynamic`; `ultra` -> `PCFSoftShadowMap`.
- `DOUBLE_COMIC_OUTLINE`:
  - Pass 1 `EdgesGeometry(geo, CONTOUR_THRESHOLD_DEG=20)` (`tw_contour`, `WeakMap` `_edgesGeoCache`).
  - Pass 2 `addInvertedHullOutline(mesh, rootGroup, showContours, INVERTED_HULL_SCALE=1.035)` (`BackSide`, `tw_outline_hull`).
  - `BARRICADE_CHUNK_HULL`: `tw_barricade_outline_hull` `InstancedMesh` in `chunk.outlineMeshes`.
  - `OUTLINE_CULLING`: `CONTOUR_MAX_DIST_M=40m` | `performance`/`low` | `ghost.cloaked==true`.

## 2. TEAM-FARB-KONTRAST, LIGHTING & ARENA-THEMES (`[IMPLEMENTED v1.6]`)
### 2.1 Live `unitBuilders.js` Basis-Hexes & Option-A-Teamfarben
- Exportierte Basis-Hexes (`unitBuilders.js:46-55`): `CONTOUR_COLOR_HEX='#18222E'` | `ARMOR_SLATE_HEX='#5B7696'` | `ARMOR_HIGHLIGHT_HEX='#7492B5'` | `FRAME_DARK_HEX='#334357'` | `WEAPON_METAL_HEX='#2A3442'`.
- `TEAM_BLUE` (Freund): Armee-Dunkelblau (`#1A3A63` / Torso `#132C4E` / Highlight `#2B5B94`), Accent `#38BDF8`, Visier `#00E5FF`.
- `TEAM_RED` (Gegner 1): Stahlblau-Grau (`#26384F`) + Karmesinrot (`#C9242B` / Highlight `#D93036`), Visier `#FF5252`.
- `TEAM_GOLD` (`2v2v2`): `#2E3540` + Amber-Gold (`#B45309`/`#D97706`), Visier `#FFD600`.
- `NEUTRAL_HOSTILE`: `#2B303A` + Rost-Orange (`#C2410C`/`#EA580C`), Visier `#FFAB00`.
- Colorblind-Override via `resolveTeamAccentColor(teamId, palette)` (`01C` §4.2).
- *Hit-Flash-Guardrail:* `updateUnitAnimation` muss `mats.vestHex`/`mats.highlightHex`/`mats.visorHex` wiederherstellen, nie hardcoded `ARMOR_HIGHLIGHT_HEX`!

### 2.2 12:00-Uhr-Mittagslicht (`environmentSystem.js`, LIVE `SKY_RIG_PRESETS`)
- `MORNING`: `sky=0x9ec4db; ground=0x3b444f; sun=0xffe4c4; sunInt=0.95; hemiInt=0.72; fog=0x8ea4b5; fogDens=0.018`
- `DAY` *(12:00 Default)*: `sky=0x9ec9f2; ground=0x5c6e84; sun=0xfff8eb; sunInt=1.75; hemiInt=1.15; fog=0x8ca6c2; fogDens=0.005`
- `EVENING`: `sky=0xd9744c; ground=0x2c2426; sun=0xff9458; sunInt=0.9; hemiInt=0.58; fog=0x704238; fogDens=0.014`
- `NIGHT`: `sky=0x0f1828; ground=0x0a0e14; sun=0x6d8cc4; sunInt=0.35; hemiInt=0.3; fog=0x0d1522; fogDens=0.022`
- `WEATHER_FOG_OVERRIDES`: `DENSE_FOG=0.055` | `SANDSTORM=0.048` | `BLIZZARD=0.045` | `ION_STORM=0.032` | `RAIN_HEAVY=0.026` | `RAIN_LIGHT=0.018`.

### 2.3 Live `ARENA_THEMES` (`src/world/textureAtlas.js`) & Spezialtexturen
- **`ARMY_BLUE`** *(Default via `SEASON_PALETTES.INDUSTRIAL`)*: `floor=#4B5F78; floorLine=#5E7591; wall=#5C7390; wallTrim=#3A4B61; lowWall=#6B83A1; lowWallTop=#89A1BE; fog=#6D85A3`
- **`TACTICAL_SLATE`**: `floor=#647082; floorLine=#545E6E; wall=#788292; wallTrim=#4E5868; lowWall=#788292; lowWallTop=#A4AEBD; fog=#94A3B8`
- **`DESERT_SAND`**: `floor=#9E8262; floorLine=#856B4E; wall=#7D6448; wallTrim=#594530; lowWall=#8E7355; lowWallTop=#B89B78; fog=#B59B7A`
- **`ARCTIC_ICE`**: `floor=#8CA3B5; floorLine=#728B9E; wall=#627B91; wallTrim=#3E5468; lowWall=#7690A6; lowWallTop=#B9CAD9; fog=#A6BED1`
- Spezialtexturen: `ARMOR_DETAIL_TEX` (`#EEF2F6`), `BULLET_HOLE_TEX` (`alphaTest:0.02`, 8 Risse, Schmauchhof), `BLOB_SHADOW_TEX`, `BREACH_WALL_TEX`, `CAMO_TINTS`, `BATTLE_SCARS`, `SQUAD_EMBLEM`, `DYNAMIC_SCORCH_DECALS`.

## 3. HIERARCHICAL PIVOT, 2-BONE IK, TRACKS & AIM-LOCK (`unitBuilders.js`, `[IMPLEMENTED v1.6]`)
- `API`: `updateUnitAnimation(meshGroup, unitState, dt)` + `addMuzzleAnchor` / `computeBotMuzzleOrigin(bot)`.
- **2-Bone Analytical IK (`solve2BoneIK`)**: Aktiv auf humanoiden Zweibeinern (`bipedLegs`) **und** 4-Bein-Kreuzgang bei `mine_dog`.
- **Differentieller Kettenantrieb (`updateTankTrackCleats`)**: `trackLinksLeft`/`trackLinksRight` scrollen gegenläufig bei Panzer-Drehung auf der Stelle (`vLeft/vRight = vFwd ± turnVel * 0.88`).
- **Unabhängige Turm-Rotation & Aim-Lock (`706b7c9`)**: `turretPivot.rotation.y = turretYaw - yaw` auf `awacs_rover`, `heavy_mortar_walker`, `light_apc`, `siege_tank` (Drehraten `1.35..2.2 rad/s`).
- **Räder / Drohnen / Waffen**: `leftWheelPivots`/`rightWheelPivots`/`wheelPivots`; `rotorPivots` (`±24 rad/s`), Hover-Bob (`±0.12m`); `CARGO_DRONE` Fallschirm + `windVec`-Tilt; `AWACS` Radar (`2.4 rad/s`) + Sweep-Ring; `recoilOffset` Decay; `minigunBarrelPivot` (`28 rad/s`); `mole_sapper` `drillPivot` (`22/8 rad/s`, `y=-1.2m`); `engi` `welderTipPivot.glow`; `aegis` `110°`-Schild; `ghost` Tarnung (`opacity=0.25`, `invertedHulls` aus); `<30% HP` Stutter + Funken.
- **`[PLANNED P3]` #10 Animation nur bei echter Bewegung**: Ketten, Räder & Beine animieren nur bei realer `actualSpeed = Δdist/dt > 0.08 m/s` bzw. realer `actualTurnVel = Δyaw/dt` (kein Laufen auf der Stelle gegen Wände/Bots!).
- **`[IMPLEMENTED P4]` #5 Artikulierte Spinnenbeine (Beinanzahl UNVERÄNDERT!)**:
  - `mortar` bleibt **2-beinig** (explizite User-Entscheidung!).
  - **`heavy_mortar_walker` (4 Beine)** & **`leech` (6 Beine)**: Upgrade auf echte Mehr-Gelenk-2-Bone-IK (`hipYawPivot` + Oberschenkel + Knie + Schienbein) mit gestaffeltem Einzelbein-Gangzyklus (4-Takt bzw. 6-Bein-Alternierend).

## 4. MASTER 3D UNIT BLUEPRINT MATRIX (`17` CHASSIS + `CARGO_DRONE`, `[IMPLEMENTED v1.6]`)
| ID | Klasse | Maße (`r`/Hover) | Primäre Baugruppen | Pivots / Spezial-VFX |
|---|---|---|---|---|
| `scout` | Bot | `0.45m` | V-Torso, Helm, Hände, Beine, `SMG` | `bipedLegs` IK, `muzzle_scout` |
| `hunter` | Bot | `0.50m` | V-Torso, Helm, `BURST_RIFLE` | `bipedLegs` IK, Rückstoß, `muzzle` |
| `aegis` | Bot | `0.60m` | Breiter V-Torso, `110°`-Energieschild | `bipedLegs` IK, `aegisShieldPivot` |
| `mule` | Bot (6x6) | `0.55m` | Chassis, Ladegitter, 6 Räder | `6x wheelPivots` |
| `mortar` | Bot *(2-beinig!)* | `0.55m` | V-Torso, Helm, breite Stiefel, `MORTAR` | `bipedLegs` IK, `barrelPivot.rot.x` |
| `mine_dog` | Bot (4-Bein) | `0.40m` | Hunde-Kopf, 4 Beine, 3x2 Minen | 4-Bein 2-Bone-IK, `mineCylinders[0..2]` (`4 Hz`) |
| `leech` | Bot (6-Bein) | `0.48m` | Carapace, Mandibeln, 6 Stachel-Beine | 6-Bein Tripod -> `[PLANNED P4]` 2-Bone-IK |
| `engi` | Bot (6x6) | `0.50m` | 6-Rad-Basis, Torso, Brenner | `6x wheelPivots`, `welderTipPivot.glow` |
| `ghost` | Bot | `0.45m` | Schlanker Torso/Mantel, `SNIPER_RIFLE` | `bipedLegs` IK, Cloak `opacity=0.25` |
| `juggernaut` | Bot | `0.75m` | Massiver Torso, Doppel-6-Lauf-`MINIGUN` | `bipedLegs` IK, `minigunBarrelPivot` (`28 rad/s`) |
| `mole_sapper` | Bot | `0.50m` | Keil-Panzer, Front-Bohrer, 3 C4 | `drillPivot` (`22/8 rad/s`), `y=-1.2m` |
| `spotter_drone` | Drohne | `0.35m / 4.0m` | Quad-Rumpf, 4 Mantel-Rotoren | `4x rotorPivots`, Bob `±0.12m` |
| `interceptor_drone` | Drohne | `0.35m / 4.0m` | Pfeil-Rumpf, 2 Gondeln, Doppel-Kanone | `rotorPivots`, `muzzle_interceptor_L/R` |
| `CARGO_DRONE` | Transport-Quad | `6.0m / 2.5m` | Twin-Boom, 4 Rotoren, Crate+Fallschirm | `cargoCratePivot`, `parachuteMesh`, Wind-Tilt |
| `awacs_rover` | Fahrzeug (6x6) | `0.90m` | 6x6-Wanne, AWACS-Radarschüssel | `6x wheelPivots`, `turretPivot`, `radarDishPivot`, `radarSweepRing` |
| `heavy_mortar_walker` | Läufer (4-Bein) | `0.90m` | 4 Anker-Beine, Turm, `HEAVY_MORTAR` | `turretPivot`, Deploy `-0.30m` -> `[PLANNED P4]` 4-Bein-IK |
| `light_apc` | Panzer (8x8) | `1.05m` | Keil-8x8-Wanne, Turm, `AUTO_CANNON` | `left/rightWheelPivots`, `turretPivot`, `barrelPivot` |
| `siege_tank` | Panzer (Schwer) | `1.35m` | Wanne+Schürzen, Ketten, `TANK_CANNON`+Koax | `trackLinksLeft/Right`, `turretPivot`, `magPulseShieldMesh` |

*(Alle 18 unterstützen optionales Drop-In `.glb` unter `public/models/<id>.glb`.)*

## 5. VFX, EXPLOSIONEN, RAUCH, DECALS & `[PLANNED]` VISUELLE FIXES
- **`[IMPLEMENTED v1.6]`**:
  - **Mündungsfeuer**: `0.05s`, unlit `MeshBasicMaterial`, an `getBotMuzzleOrigin(bot)`.
  - **Zweistufige Explosionen (`706b7c9`)**: `HEAVY_EXPLOSION_CHASSIS` (`siege_tank`, `light_apc`, `heavy_mortar_walker`, `awacs_rover`, `juggernaut`): `t=0.0s` Funkenblitz + `t=0.25s` Feuerball + `24` Trümmer + `12` Glut + `wreckSmokeEmitters` (`22.5s` aktuell).
  - **Mörser-Parabel & Impact-Ring**: `mortarArcLine` + `beaconPool`-Ring.
  - **Umwelt-VFX**: Flammenwerfer-Kegel, EMP-Kettenblitze, Wetter-Partikel, `GroundSurgeRing`, `FlareOrb`, `HeadlightCone`, `TowCable`, `DomeShield`, `HangarScene` (`12` Podeste).
- **`[PLANNED P2]` Visuelle Bugfixes**:
  - **#6 Boden-Decals plan waagerecht** (`spawnDecal`-Objektsignatur fixen, `(nx=0, ny=1, nz=0)` auf `y=0.018`).
  - **#9 Rauchwolken enden mit Trümmern** (Emitter stoppt `2.0s` vor `sinkAfterSec`; Scorch-Rauch zeitlich deckeln).
  - **#14 Explosionen & Rauch skaliert nach Bot-Größe** (`sizeFactor = (radius/0.55)^1.35`).
  - **#15 Einschusslöcher auf `TILE.WALL`**, kein Decal + `1x` Funken-Abpraller nur auf `TILE.CORE_WALL`.
- **`[PLANNED P3]` #8 Drohnen-Absturz-VFX**: Taumelnder Sturzflug + dunkle Rauchspur + skalierte Boden-Detonation + Krater-Decal.
- **`[PLANNED P4]` `A6/A7` & Epilepsie-Schutz**: `MUZZLE_FLASH_CONFIG` (`<=0.08s`, Cap `<=0.10s`), Lampen/Pulsieren `<=1 Hz`; hohles Panzerrohr-Innenprofil (`BackSide`, `0.3–0.5m` Tiefe, `A7`).
- **`[PLANNED P5]` Persistente `battleScars` (`E3/E5`)**: Max `3`/Bot bei `dmg >= 20`, verschwinden erst bei Homebase/`FULL_REPAIR`.
- **`[DEFERRED P6]` Deckungs-Schadensstufen (`F2–F7`, ohne `F8`)**: `70/40/10%` Debris + Bruchkanten-Decal aus Atlas (kein Mesh-Swap).
- **`[DEFERRED P8]` Atmosphäre (`D1–D4`, `K5`)**: Bunker-Lampen (`<=1 Hz`), Warnschilder, Dampf/Staub-Partikel, Patronenhülsen, Rohr-Hitzeflimmern.

## 6. 60 FPS iGPU DRAW-CALL & MEMORY BUDGET (`[IMPLEMENTED v1.6]`)
- `tw_blob_shadows`: 1 Draw-Call (`MAX=150`, `y=0.02m`, `radius*2.4`).
- Pools: `BOT=256`, `DROP=128`, `WRECK=128`, `DECAL=256`, `DEBRIS=384`, `TRACER=64`, `MUZZLE=32`, `EXPLOSION=24`, `SMOKE=512`, `MORTAR_ARC=32`, `BEACON=32`, `DOME=12`, `ENV_PARTICLES=180`.
- `16x16` Chunks + Frustum-/Distanz-Culling + `_edgesGeoCache` (`WeakMap`) + striktes `disposeUnitGroup()`/`disposePropGroup()`/`dispose()`.
