# 07_SPEC_VISUAL_ART_DIRECTION.md — 3D-BOT-DESIGN, TEAMFARBEN, COMIC-OUTLINE, IK, KETTEN & VFX
# TACTICAL WARFARE v1.7-phase4 (b4391ac) IST / v1.8 Zero-Loss Spec
# Status: AUTORITATIV (Live-Code v1.6/P2–P4 + OPTION_A_V1_5_REFERENCE verlustfrei erhalten)
# Tags: [IMPLEMENTED v1.6/v1.7-P2..P4] · [PLANNED P5] · [DEFERRED P6/P8] · [NON-GOAL]
# OWNS_FILES: src/world/models/unitBuilders.js, src/world/models/propBuilders.js, src/world/textureAtlas.js, src/world/worldRenderer.js, src/world/environmentSystem.js
# EXPORTS_SOT: ALL_UNIT_IDS, buildUnitModel, updateUnitAnimation, disposeUnitGroup, computeBotMuzzleOrigin, applyVeteranVisuals, ARENA_THEMES, SEASON_PALETTES, buildHangarScene
# INVARIANTS: 1u=1m | FORWARD=-Z | UP=+Y | Zero Real-Time Shadows in standard | mortar bleibt 2-beinig! (#5) | Epilepsy <=0.10s / <=1Hz | Decals plan (#6) | Rauch endet mit Trümmern (#9)
# TESTS: tests/unitBuilders.test.js, tests/propBuilders.test.js, tests/muzzleOrigins.test.js, tests/visualRadarAudioFixes.test.js, tests/tacticalBatchFixes.test.js, tests/phase4VisualFeedback.test.js

## 1. VISUAL PILLARS & HARD-SURFACE COMIC STYLE CONTRACT (`[IMPLEMENTED v1.6]`)
- `STYLE="Hard-Surface Low-Poly + Tactical Comic-Outline"`; `UNIT_SCALE=1u=1m`; `FORWARD=-Z`; `UP=+Y`.
- `BEVEL_POLICY`: `createChamferedBoxGeometry(w,h,d,bevel=0.03)` + `createTaperedVBoxGeometry(topW,bottomW,h,d,bevel=0.028)` + `createWedgeGeometry(...,bevel=0.03)` via `THREE.ExtrudeGeometry(bevelEnabled:true, bevelThickness:b, bevelSize:b, bevelSegments:1)`; `buildTacticalHelmet()`; `buildMultiLayerPauldron()`; `buildArmoredHand()`; `buildHumanoidLeg()`; mehrteilige Waffen (`buildWeaponMesh`: Gehäuse, Handschutz, Lauf, Magazin, Optik).
- `JOINT_POLICY`: dunkle Gelenk-Kugeln (`_sharedJointSphereGeo=SphereGeometry(1,6,4)`, `addJointBall`) & Gelenk-Zylinder (`_sharedJointCylGeo=CylinderGeometry(1,1,1,6)` `rotateZ(PI/2)`, `addJointCylinder`); Material=`FRAME_DARK_HEX`; Name=`tw_joint`; Schultern/Ellbogen/Hüften/Knie/Beinwurzeln an artikulierten Einheiten.
- `MATERIAL_PRESETS`: `standard`/`performance`/`low` -> ausschließlich `MeshLambertMaterial` + `MeshBasicMaterial` (`castShadow=false`, `receiveShadow=false`, `0` Echtzeit-ShadowMap); `high` -> `pooled_dynamic`; `ultra` -> `PCFSoftShadowMap`.
- `DOUBLE_COMIC_OUTLINE`:
  - `PASS_1_EDGES`: `THREE.EdgesGeometry(geo, CONTOUR_THRESHOLD_DEG=20)` + `_sharedContourMat=LineBasicMaterial({color:CONTOUR_COLOR_HEX})`; Name=`tw_contour`; `WeakMap` Cache `_edgesGeoCache`; `raycast=()=>{}`; Array=`rootGroup.userData.contours`.
  - `PASS_2_INVERTED_HULL`: `addInvertedHullOutline(mesh,rootGroup,showContours,scale=1.035)` -> Shared-Geometry-Klon (`0` VRAM-Kopie) mit `_sharedInvertedHullMat=MeshBasicMaterial({color:CONTOUR_COLOR_HEX, side:THREE.BackSide})`; Name=`tw_outline_hull`; Array=`rootGroup.userData.invertedHulls`; aktiv auf Haupt-Silhouetten/Köpfen/Schultern/Türmen/Läufen/Bohrer/Rädern/Props/Barrikaden.
  - `BARRICADE_CHUNK_HULL`: `worldRenderer.rebuildChunk()` batchet `buckets.lowWall` in `tw_barricade_outline_hull` `InstancedMesh` (`INVERTED_HULL_SCALE=1.035`, `chunk.outlineMeshes`).
  - `OUTLINE_CULLING`: `CONTOUR_MAX_DIST_M=40`; ausgeblendet wenn `dist>40m` ODER Preset `performance`/`low` ODER `ghost.cloaked==true`; bei `chunk.outlineMeshes`: `allowContours && (dist - chunk.radius) <= 40`.

## 2. TEAM-FARB-KONTRAST (OPTION A), LIGHTING, `ARENA_THEMES` & `v1.5`-REFERENZ
### 2.1 Live `unitBuilders.js` Basis-Hexes & Option-A-Teamfarben (`[IMPLEMENTED v1.6]`)
- **Exportierte Struktur- & Waffen-Hexes (LIVE `unitBuilders.js:46-55`)**: `CONTOUR_COLOR_HEX='#18222E'` | `ARMOR_SLATE_HEX='#5B7696'` | `ARMOR_HIGHLIGHT_HEX='#7492B5'` | `FRAME_DARK_HEX='#334357'` | `WEAPON_METAL_HEX='#2A3442'`.
- **Team-Material-Slots (`STANDARD`-Palette, `createUnitMaterials`):**
  - **`TEAM_BLUE` (Eigene / Allianz A)**: `baseHex` (`armorMat` Gliedmaßen/Unterbau) `'#1A3A63'` | `vestHex` (`vestMat` Torso/Carapace/Turm) `'#132C4E'` | `highlightHex` (`armorHighlightMat` Helm/Schulter/Turmdach) `'#2B5B94'` | `accentHex` `'#38BDF8'` | `visorHex` `'#00E5FF'`.
  - **`TEAM_RED` (Gegner 1)**: `baseHex` `'#26384F'` | `vestHex` `'#C9242B'` | `highlightHex` `'#D93036'` | `accentHex` `'#FB7185'` | `visorHex` `'#FF5252'`.
  - **`TEAM_GOLD` (3. Partei / `2v2v2`)**: `baseHex` `'#2E3540'` | `vestHex` `'#B45309'` | `highlightHex` `'#D97706'` | `accentHex` `'#FACC15'` | `visorHex` `'#FFD600'`.
  - **`NEUTRAL_HOSTILE` (Wild / Rogue)**: `baseHex` `'#2B303A'` | `vestHex` `'#C2410C'` | `highlightHex` `'#EA580C'` | `accentHex` `'#FF9100'` | `visorHex` `'#FFAB00'`.
- **Vollständiges Bauteil-Mapping (alle 18 Chassis, Zero-Loss):**
  - *Humanoide* (`scout`, `hunter`, `aegis`, `mortar`, `engi`, `ghost`, `juggernaut`): `vestMat` auf Torso/Brustplatte; `armorHighlightMat` auf Helm & Schulterkappen; `armorMat` auf Gliedmaßen.
  - *Mehrbeiner* (`mine_dog`, `leech`): `vestMat` auf Rücken-Carapace; `armorMat` auf Beinen.
  - *Kompakt/Drohnen* (`mule`, `mole_sapper`, `spotter_drone`, `interceptor_drone`, `CARGO_DRONE`): `vestMat` auf Mittelrumpf; `armorHighlightMat` auf Oberdeck/Gondeln.
  - *Fahrzeuge/Läufer* (`awacs_rover`, `heavy_mortar_walker`, `light_apc`, `siege_tank`): `armorMat` auf Unterwanne/Fahrwerk; `vestMat` + `armorHighlightMat` auf Oberwanne & Turm.
- **Colorblind-Override (`resolveTeamAccentColor`, inkl. `NEUTRAL_HOSTILE`):**
| Palette | `TEAM_BLUE` (UI / Bot-Accent) | `TEAM_RED` (UI / Bot-Accent) | `TEAM_GOLD` | `DOME_ALLY` / `DOME_ENEMY` | `NEUTRAL_HOSTILE` |
|---|---|---|---|---|---|
| `STANDARD` | `#2979FF` / `#38BDF8` | `#FF3D00` / `#FB7185` | `#FFD600` / `#FACC15` | `#00E5FF` / `#FF5252` | `#FF9100` |
| `DEUTERANOPIA` | `#0072B2` | `#E69F00` | `#CC79A7` | `#56B4E9` / `#D55E00` | `#CCBB44` |
| `PROTANOPIA` | `#0072B2` | `#F0E442` | `#56B4E9` | `#009E73` / `#E69F00` | `#E69F00` |
| `TRITANOPIA` | `#009E73` | `#D55E00` | `#CC79A7` | `#56B4E9` / `#FF3D00` | `#FF3D00` |
- *Hit-Flash-Guardrail:* `updateUnitAnimation` muss `mats.baseHex`, `mats.vestHex`, `mats.highlightHex`, `mats.visorHex` restaurieren (nie hardcoded `ARMOR_HIGHLIGHT_HEX`!).

### 2.2 12:00-Uhr-Mittagslicht & Live `SKY_RIG_PRESETS` (`environmentSystem.js`, `[IMPLEMENTED v1.6]`)
- `DAYLIGHT_RIG` (`DAY`, 12:00 Uhr `CLEAR`): `HemisphereLight(0x9ec9f2, 0x5c6e84, 1.15)` | `DirectionalLight(0xfff8eb, 1.75)` @ `(18, 32, 24)` (`castShadow=false`) | `AmbientLight(0xdce6f5, 0.16)` | `scene.background='#8ca6c2'` | `FogExp2('#8ca6c2', 0.005)`.
- `MORNING`: `sky=0x9ec4db; ground=0x3b444f; sun=0xffe4c4; sunInt=0.95; hemiInt=0.72; fog=0x8ea4b5; fogDens=0.018`.
- `DAY`: `sky=0x9ec9f2; ground=0x5c6e84; sun=0xfff8eb; sunInt=1.75; hemiInt=1.15; fog=0x8ca6c2; fogDens=0.005`.
- `EVENING`: `sky=0xd9744c; ground=0x2c2426; sun=0xff9458; sunInt=0.9; hemiInt=0.58; fog=0x704238; fogDens=0.014`.
- `NIGHT`: `sky=0x0f1828; ground=0x0a0e14; sun=0x6d8cc4; sunInt=0.35; hemiInt=0.3; fog=0x0d1522; fogDens=0.022`.
- `WEATHER_FOG_OVERRIDES`: `DENSE_FOG=0.055 (0x8f9aa3)` | `SANDSTORM=0.048 (0xc28b4e)` | `BLIZZARD=0.045 (0xc8d8e6)` | `ION_STORM=0.032 (0x22364d)` | `RAIN_HEAVY=0.026 (0x2c3a47)` | `RAIN_LIGHT=0.018 (0x455666)`.

### 2.3 Live `ARENA_THEMES` (`textureAtlas.js`) & `OPTION_A_V1_5_REFERENCE` (Zero-Loss)
- **Live-Themes (`ARENA_THEMES`, Default = `ARMY_BLUE` via `SEASON_PALETTES.INDUSTRIAL`):**
  - **`ARMY_BLUE`** *(Live-Default)*: `floor=#4B5F78; floorLine=#5E7591; wall=#5C7390; wallTrim=#3A4B61; wallRail=#89A1BE; wallStripe=#EAB308; ceiling=#3E5066; lowWall=#6B83A1; lowWallTop=#89A1BE; sill=#748BA8; column=#55718A; pedestal=#405368; fog=#6D85A3`.
  - **`TACTICAL_SLATE`**: `floor=#647082; floorLine=#545E6E; wall=#788292; wallTrim=#4E5868; wallRail=#A4AEBD; wallStripe=#EAB308; lowWall=#788292; lowWallTop=#A4AEBD; fog=#94A3B8`.
  - **`DESERT_SAND`**: `floor=#9E8262; floorLine=#856B4E; wall=#7D6448; wallTrim=#594530; wallRail=#C4A882; wallStripe=#FF9100; lowWall=#8E7355; lowWallTop=#B89B78; fog=#B59B7A`.
  - **`ARCTIC_ICE`**: `floor=#8CA3B5; floorLine=#728B9E; wall=#627B91; wallTrim=#3E5468; lowWall=#7690A6; lowWallTop=#B9CAD9; fog=#A6BED1`.
- **`OPTION_A_V1_5_REFERENCE` *(archivierte Upload-`07 v1.5`-Werte — nicht gelöscht, jederzeit als Default schaltbar!)*:**
  - Struktur-Hexes `v1.5`: `CONTOUR_COLOR_HEX='#0B0F17'` | `FRAME_DARK_HEX='#2B3340'` | `WEAPON_METAL_HEX='#222730'`.
  - Wärmere `SKY_RIG_PRESETS` `v1.5`: `MORNING` (`sky=0xffb38a; ground=0x584d4a; sun=0xffd2a6; sunInt=1.15; hemiInt=0.90; fog=0x7b6a64; fogDens=0.014`) | `EVENING` (`sky=0xd9744c; ground=0x4a3436; sun=0xff9458; sunInt=1.10; hemiInt=0.85; fog=0x5c3c3c; fogDens=0.013`) | `NIGHT` (`sky=0x0f1828; ground=0x162030; sun=0x6d8cc4; sunInt=0.45; hemiInt=0.45; fog=0x0d1522; fogDens=0.022`).
  - `INDUSTRIAL` Theme `v1.5`: `floor=#8C96A6; floorLine=#727D8E; wall=#788292; wallTrim=#545E6E; wallRail=#A4AEBD; wallStripe=#EAB308; ceiling=#697383; lowWall=#788292; lowWallTop=#A4AEBD; sill=#7E8898; crate=#8B6B40; crateTrim=#543D20; column=#6F798A; pedestal=#5E6878; breachBase=#6E6666; breachStripe=#9E3B33; fog=#8CA6C2; skyTop=#9EC9F2; skyBottom=#8CA6C2; hemiGround=#5C6E84`.
- **Spezialtexturen & `EXTRA_LAYERS` (`4x4` Grid, `FLOOR..ICE_MUD`):** `ARMOR_DETAIL_TEX` (`#EEF2F6`, headless RGB `238,242,246`, Nähte `rgba(20,26,36,0.32)` + Hex-Glanz) | `BULLET_HOLE_TEX` (`buildBulletHoleTexture(128)`, `alphaTest:0.02`, 8 Risse, Schmauchhof) | `BLOB_SHADOW_TEX` (`buildBlobShadowTexture(64)`, Alpha `0.58->0.34->0.10->0.0`) | `BREACH_WALL_TEX` (`#788292`, Warnstreifen `#9E3B33`/`#2A2424`, Stencil `"BREACH"`) | `CAMO_TINTS` (`6`) | `BATTLE_SCARS` (`soot` `#111317` `opacity=0.38`) | `SQUAD_EMBLEM` (`bakeSquadEmblemCanvas`) | `DYNAMIC_SCORCH_DECALS` (`DECAL_SCORCH`).

## 3. HIERARCHICAL `PIVOT_TREE`, 2-BONE-IK, KETTEN, AIM-LOCK & `C1/C5/K8`
- `API`: `updateUnitAnimation(meshGroup, unitState, dt)` (`src/world/models/unitBuilders.js`) + `addMuzzleAnchor` / `computeBotMuzzleOrigin(bot)`.
- **`PIVOT_TREE` (Zero-Loss):**
  `rootGroup -> bodyPivot -> {headPivot; leftArmPivot; rightArmPivot (-> aegisShieldPivot / barrelPivot / minigunBarrelPivot); leftLegPivot / rightLegPivot / legPivots[]; turretPivot (-> barrelPivot / radarDishPivot / radarSweepRing); wheelPivots[]; leftWheelPivots[]; rightWheelPivots[]; rotorPivots[]; cargoCratePivot (-> parachuteMesh); drillPivot; welderTipPivot; magPulseShieldMesh; mineCylinders[]}`
- **2-Bone Analytical IK (`solve2BoneIK`)**:
  - `[IMPLEMENTED v1.6]`: Humanoide Zweibeiner (`bipedLegs`) & 4-Bein-Kreuzgang (`mine_dog`).
  - **`[IMPLEMENTED v1.7-P4]` #5 Artikulierte Spinnenbeine (Beinanzahl UNVERÄNDERT!)**: `mortar` bleibt **2-beinig**! **`heavy_mortar_walker` (4 Beine, 4-Takt-Gang)** & **`leech` (6 Beine, Tripod-Gang)** nutzen echte Mehr-Gelenk-2-Bone-IK (`hipYawPivot`, `thighLen`, `kneePivot`, `shinLen`).
- **Differentieller Kettenantrieb (`updateTankTrackCleats`)**: `trackLinksLeft`/`trackLinksRight` scrollen gegenläufig bei Panzer-Drehung auf der Stelle (`vLeft/vRight = vFwd ± turnVel * 0.88`).
- **Unabhängige Turm-Rotation & Aim-Lock (`706b7c9`)**: `turretPivot.rotation.y = turretYaw - yaw` auf `awacs_rover`, `heavy_mortar_walker`, `light_apc`, `siege_tank` (Drehraten `1.35..2.2 rad/s`).
- **`[PLANNED P5]` `C1` / `K8` Turm-Pitch & Vor-Ziel-Motor**: Sichtbares **Turm-Pitch-`lerp`**, **„Motor/Antrieb dreht vor Turm“** (`aimDelay` visuell lesbar).
- **`[DEFERRED P8]` `K8` Turm-Tür**: Mitdrehende Turm-Luke/Tür (falls am Modell vorgesehen).
- **`[PLANNED P5]` `C5` Simulations-→-Renderer-Vertrag**: Simulation liefert `aimYaw`, `trackSpeedL/R`, `spinUpProgress`, `actualSpeed`, `actualTurnVel`; Renderer liest nur.
- **`SPECIAL_HOOKS` & `LOW_HP_DAMAGE`**: Räder `wheelPivots[i].rotation.x -= dt * speed * 5.2`; Drohnen `±0.12m` Bob + `rotorPivots` `±24 rad/s`; `CARGO_DRONE` Fallschirm + `windVec`-Tilt (`rot.z=-windVec.x*0.18; rot.x=windVec.z*0.18`); `AWACS` Radar (`2.4 rad/s`) + `radarSweepRing`; `targetRecoil=min(0.22, recoilOffset)`, Decay `dt*1.45`; `minigunBarrelPivot` (`28 rad/s`); `heavy_mortar_walker` Deploy `bodyPivot.y-=0.30m`; `mole_sapper` `drillPivot` (`22/8 rad/s`, `y=-1.2m`, Blob-Shadow aus); `engi` `welderTipPivot.glow`; `<30% HP` Stutter (`stutterPhase += dt*19`, `bodyPivot.rot.z=sin*0.065`) + Funken.
- **`[IMPLEMENTED v1.7-P3]` #10 Animation nur bei echter Bewegung**: Ketten, Räder & Beine animieren nur bei `actualSpeed > 0.08 m/s` bzw. realer Drehung (`Δyaw`).

## 4. MASTER 3D UNIT BLUEPRINT MATRIX (`17` CHASSIS + `CARGO_DRONE`, Zero-Loss inkl. Team-Zonen & `.glb`)
| ID | Klasse | Maße (`r`/Grid/Hover) | Primäre Baugruppen | Team- & Emissive-Zonen | Pivots / Spezial-VFX | `.glb` Override |
|---|---|---|---|---|---|---|
| `scout` | Bot | `0.45m` / `1x1` | V-Torso, Brustplatten, Helm, Hände, Beine, `10` Gelenke, `SMG` | `vestMat` Torso, `highlightMat` Helm/Schulter, Emissive-Visier & Kern | `bipedLegs` IK, `muzzle_scout`, Sprint-Bob | `/models/scout.glb` |
| `hunter` | Bot | `0.50m` / `1x1` | V-Torso, Mehrschicht-Brust, Helm, `10` Gelenke, `BURST_RIFLE` | `vestMat` Torso, `highlightMat` Schultern, Visier & Kern | `bipedLegs` IK, Rückstoß, `muzzle` | `/models/hunter.glb` |
| `aegis` | Bot | `0.60m` / `1x1` | Breiter V-Torso, Helm, `10` Gelenke, `HEAVY_RIFLE`, `110°`-Energieschild | `vestMat` Torso, `highlightMat` Helm, Kern, Visier, Schild-Randbögen | `bipedLegs` IK, `aegisShieldPivot` (`0↔0.72`), `aegisGlowMesh` | `/models/aegis.glb` |
| `mule` | Bot (6x6) | `0.55m` / `1x1` | Flaches Chassis, Ladegitter, Kisten, 6 Räder+Radkappen, Scheinwerfer | `vestMat` Mittelrumpf, Front-Visier, Scheinwerfer, Seiten-Streifen | `6x wheelPivots` | `/models/mule.glb` |
| `mortar` | Bot *(2-beinig!)* | `0.55m` / `1x1` | V-Torso, Helm, breite Stiefel, `11` Gelenke, `MORTAR`+Wiege | `vestMat` Torso, `highlightMat` Helm, Ziel-Visier, Kern | `bipedLegs` IK, `barrelPivot.rot.x` | `/models/mortar.glb` |
| `mine_dog` | Bot (4-Bein) | `0.40m` / `1x1` | Hunde-Kopf+Ohren, Flanken, 4 Beine+Pfoten, `8` Gelenke, 3x2 Minen | `vestMat` Rücken-Carapace, Augen-Visiere, 3 Minen-LEDs (`<=1 Hz` P4) | 4-Bein 2-Bone-IK, `mineCylinders[0..2]` | `/models/mine_dog.glb` |
| `leech` | Bot (6-Bein) | `0.48m` / `1x1` | Segmentierter Panzer, Mandibeln, 6 Stachel-Beine, `12` Gelenke, `EMP`-Pods | `vestMat` Carapace, EMP-Kern, Augen-Cluster | 6-Bein **2-Bone-IK** (`[IMPLEMENTED v1.7-P4]` Tripod) | `/models/leech.glb` |
| `engi` | Bot (6x6) | `0.50m` / `1x1` | 6-Rad-Basis, V-Torso+Taschen, Helm, `6` Gelenke, Brenner | `vestMat` Torso, `highlightMat` Helm, Visier, Brenner-Spitze | `6x wheelPivots`, `welderTipPivot.glow` | `/models/engi.glb` |
| `ghost` | Bot | `0.45m` / `1x1` | Schlanker Torso/Mantel, Monokel-Helm, `10` Gelenke, `SNIPER_RIFLE` | `vestMat` Torso/Mantel, Monokel-Visier, Brust-Kern | `bipedLegs` IK, Cloak `opacity=0.25` (+`invertedHulls` aus) | `/models/ghost.glb` |
| `juggernaut` | Bot | `0.75m` / `1x1` | Massiver V-Torso, Siege-Helm, Schulter-Pods, `10` Gelenke, Doppel-6-Lauf-`MINIGUN` | `vestMat` Torso, `highlightMat` Schultern, Visier, Kern, Vents | `bipedLegs` IK, `minigunBarrelPivot` (`28 rad/s`) | `/models/juggernaut.glb` |
| `mole_sapper` | Bot | `0.50m` / `1x1` | Keil-Panzer, Front-Kegelbohrer, 3 gelbe C4-Packs | `vestMat` Mittelrumpf, Bohrer-Führung/Seiten-Streifen | `drillPivot` (`22/8 rad/s`), `y=-1.2m` | `/models/mole_sapper.glb` |
| `spotter_drone` | Drohne | `0.35m` / `4.0m` | Quad-Rumpf+Kufen, 4 Mantel-Rotoren, Gimbal-Kamera | `vestMat` Rumpf, `highlightMat` Deck, LEDs, Sensor-Auge | `4x rotorPivots` (`24 rad/s`), Bob `±0.12m` | `/models/spotter_drone.glb` |
| `interceptor_drone` | Drohne | `0.35m` / `4.0m` | Pfeil-Rumpf, 2 Gondeln, V-Leitwerk, Doppel-Kanone | `vestMat` Rumpf, `highlightMat` Gondeln, LEDs, Cockpit-Visier | `rotorPivots`, `muzzle_interceptor_L/R` | `/models/interceptor_drone.glb` |
| `CARGO_DRONE` | Transport-Quad | `6.0m` / `2.5m` | Twin-Boom-Quad, Cargo-Crate, Fallschirm | `vestMat` Mittelrumpf, Positions-/Triebwerks-LEDs | `cargoCratePivot`, `parachuteMesh`, Wind-Tilt | `/models/CARGO_DRONE.glb` |
| `awacs_rover` | Fahrzeug (6x6) | `0.90m` / `2x1` | Abgeschrägte 6x6-Wanne, runde AWACS-Radarschüssel, 6 Räder+Radkappen | `armorMat` Wanne, `vestMat`/`highlightMat` Aufbau, Scheinwerfer, Sweep | `6x wheelPivots`, `turretPivot`, `radarDishPivot`, `radarSweepRing` | `/models/awacs_rover.glb` |
| `heavy_mortar_walker` | Läufer (4-Bein) | `0.90m` / `2x1` | 4-Bein-Stabilisatoren, `8` Gelenke, Mehrschicht-Turm, `HEAVY_MORTAR` | `armorMat` Beine, `vestMat`/`highlightMat` Turm, Kern, Vents | `turretPivot`, Deploy `-0.30m`, **4-Bein 2-Bone-IK (`P4`)** | `/models/heavy_mortar_walker.glb` |
| `light_apc` | Panzer (8x8) | `1.05m` / `2x1` | Keil-Glacis-8x8-Wanne, Seitenpanzer, Turm, `AUTO_CANNON`, 8 Räder | `armorMat` Unterwanne, `vestMat`/`highlightMat` Oberwanne/Turm, Sehschlitze | `left/rightWheelPivots`, `turretPivot`, `barrelPivot` | `/models/light_apc.glb` |
| `siege_tank` | Panzer (Schwer) | `1.35m` / `2x2` | Breite Wanne+Schürzen, Ketten/8 Laufrollen, Turm, Doppel-`TANK_CANNON`+Koax | `armorMat` Fahrwerk, `vestMat`/`highlightMat` Wanne/Turm, `MAG_PULSE_SHIELD` | `trackLinksLeft/Right`, `turretPivot`, `magPulseShieldMesh` (`2.2 rad/s`) | `/models/siege_tank.glb` |

## 5. VFX, PROPS, `UNIT_DYNAMIC_STATES` & PHASEN-UPGRADES (Zero-Loss)
- **`[IMPLEMENTED v1.6]`**:
  - **Zweistufige Explosionen (`706b7c9`)**: `HEAVY_EXPLOSION_CHASSIS` (`siege_tank`, `light_apc`, `heavy_mortar_walker`, `awacs_rover`, `juggernaut`): `t=0.0s` Funkenblitz + `t=0.25s` Feuerball + `24` Trümmer + `12` Glut + `wreckSmokeEmitters`.
  - **Wand- & Decken-Decals**: `decalGeo=PlaneGeometry(0.36, 0.36)`, `BULLET_HOLE_TEX`, `alphaTest:0.02`, Roll `_rollQuat` (Ricochet `#78f2ff`, Railgun `#ffcc88`), Kantenclamp & Decken-Decals (`TILE.CEILING`).
  - **`UNIT_DYNAMIC_STATES` (exakte Geometrien)**:
    - `Aegis` 110°-Schild: `CylinderGeometry(0.78, 0.78, 1.24, 12, 1, true, PI-arc/2, arc)`, `arc=CHASSIS_STATS.aegis.shieldArcDeg (110°)`, Top/Bottom-Rim-Arcs (`visorMat`).
    - `Ghost` Tarnung: `opacity=0.25` (inkl. `vestMat`/`armorHighlightMat`/`accentMat`), `invertedHulls` aus.
    - `Siege-Tank` `MAG_PULSE_SHIELD`: rotierender Schutzring (`2.2 rad/s`).
    - `mine_dog` Rücken-Minen: `mineCylinders[0..2]` für `i < remainingMines` (LEDs `<=1 Hz` P4).
    - `Veteranen-Sterne` (`applyVeteranVisuals(meshGroup, rank=0..3)`): `OctahedronGeometry(0.065, 0)` Gold (`#FFD600`): Rang `1`=1 Stern+Ruß | Rang `2`=2 Sterne+goldener Visier-Rand | Rang `3`=3 Sterne+Veteranen-Streifen.
  - **`ARENA_PROPS` (`src/world/models/propBuilders.js`)**: `DOME_SHIELD` (`SphereGeometry(4,24,16)`), `BREACH_WALL`, `WINDOW`-Shatter (`18–26` Glasscherben `#8fd8ff`), `FORWARD_RELAY`, `JAMMER`, `AUTO_TURRET`, `EMP_PYLON`, `SENSOR_PYLON`/`SEISMIC_THUMPER`, `MINES` (6 Typen), `WRECKS` (3-Phasen-Verfall + `4–6` kleine Trümmer), **`TOW_CABLE` (`10`-Segment-Kettenlinie `#00E5FF`)**, `NIGHT_&_WEATHER_VFX` (`HeadlightCone`, `FlareOrb`, `GroundSurgeRing`, `WeatherParticlePool`).
  - **`HANGAR_&_TROPHY_SCENE`**: `buildHangarScene()` mit Plattform, Säulen, Gantry, Laufkatze (`outline:true`) & `TROPHY_PEDESTAL_COUNT=12` Podesten; `setHangarMode(true)` blendet `poolsRoot` aus.
- **`[IMPLEMENTED v1.7-P2]`**: **#6** Boden-Decals plan (`(nx=0,ny=1,nz=0)`, `y=0.018`); **#9** Rauch endet `2.0s` vor `sinkAfterSec`; **#14** Explosionen/Rauch skaliert `(radius/0.55)^1.35`; **#15** Einschusslöcher auf `TILE.WALL`, `1x` Funken-Abpraller + `skipDecal:true` nur auf `TILE.CORE_WALL`.
- **`[IMPLEMENTED v1.7-P3]`**: **#8** Drohnen-Absturz-VFX (Taumeln + Rauchspur + Boden-Detonation + Krater); **#10** Delta-Animation (`>0.08m/s`).
- **`[IMPLEMENTED v1.7-P4]`**: **#5** 4-Bein/6-Bein-2-Bone-IK; **`A6`** `MUZZLE_FLASH_CONFIG` (`<=0.08s`, Cap `<=0.10s`); **`A7`** hohles Panzerrohr-Innenprofil (`BackSide`, `0.3–0.5m`, `addHollowBarrelBore`); **3D-Mörsergranaten** (drehend mit Rauchspur, Warnring `<=1 Hz`); Lampen/LEDs `<=1 Hz`.
- **`[PLANNED P5]`**: **`A5`** `3` Granat-Typen (`Standard`/`Schwer`/`Leucht`, `MORTAR_PROJECTILE_VISUAL`); **`A8`** Einschlag-Blitz (Lichtblitz, 2–4 Blitze, Nah-Flash, Schockwelle, `<=0.10s`); **`E3/E5`** persistente `battleScars` (max `3`/Bot bei `dmg >= 20`, Entfernung nur Homebase/`FULL_REPAIR`); **`C1`** Turm-Pitch/Motor-Vorlauf.
- **`[DEFERRED P6]`**: Deckungs-Schadensstufen **`F2–F4/F7`** (`70/40/10%` Debris + Bruchkanten-Decal, kein Mesh-Swap), **`F5`** Apparaturen-VFX (Blitz/Funken/Rauch), **`F6`** Gebäude `<=3.5m` (ohne `F8` `[NON-GOAL]`).
- **`[MOVED -> v1.9-gfx1 / v1.9-gfx2]` (ehem. `[DEFERRED P8]`)**: Atmosphäre **`D1–D4`** (Ketten-/Ölspuren max `200`, Notlicht rot, Warnleuchten/Wandlampen `<=1 Hz`, Warnschilder/Bodenpfeile/Sektor-Nummern/Wandkabel/Rohre, Dampf/Staub im Lichtkegel). **`[DEFERRED P8]`**: **`K5`** Patronenhülsen (Tracer-Pool) & Rohr-Hitzeflimmern, **`K8`** Turm-Tür.

## 6. 60 FPS iGPU DRAW-CALL, `TRIANGLE_BUDGET` & MEMORY BUDGET (Zero-Loss)
- `BLOB_SHADOWS_POOL`: `tw_blob_shadows`, **1 Draw-Call**, `MAX_BLOB_SHADOW_INSTANCES=150`, `PlaneGeometry(1,1)` `rotateX(-PI/2)`, `MeshBasicMaterial(map:blobShadowTex, transparent:true, opacity:0.9, depthWrite:false, polygonOffsetFactor:-1)`, kein `instanceColor`, `renderOrder=1`, `y=0.02m`, Skala `radius*2.4` (Wrack: `wr*2.4*(1-sinkOffset*0.5)`), überspringt eingegrabenen `mole_sapper`.
- `INSTANCED_POOLS`: `BOT=256` | `DROP=128` | `WRECK=128` | `DECAL=256` | `DEBRIS=384` | `TRACER=64` | `MUZZLE=32` | `EXPLOSION=24` | `SMOKE=512` | `MORTAR_ARC=32` | `BEACON=32` | `DOME=12` | `ENV_PARTICLES=180` | `ricochetPreviewLine` (`12` Floats = `4` Punkte).
- `CHUNK_BATCHING`: `16x16` Chunks; Frustum-/Distanz-Culling (`70/75/95m`); `tw_barricade_outline_hull` in `chunk.outlineMeshes` (`>40m` aus).
- **`TRIANGLE_BUDGET` (Bevel + Joints):** Infanterie **`824–2052`** Base-Tris (`160–500` Hull-Tris `>40m` culled) | Drohnen/Sapper **`316–1154`** Base-Tris | Fahrzeuge/Panzer **`904–1348`** Base-Tris (`384–612` Hull-Tris).
- `SHARED_CACHES_&_DISPOSE`: `_edgesGeoCache` (`WeakMap`), `_sharedContourMat`, `_sharedInvertedHullMat`, `_sharedFrameMat`, `_sharedWeaponMat`, `_sharedJointSphereGeo`, `_sharedJointCylGeo`; `disposeUnitGroup()`, `disposePropGroup()`, `worldRenderer.dispose()` (setzt `activeBlobShadows=0`).

## 7. `EXTENSION CHECKLIST` (Zero-Loss aus Upload `07 v1.5`)
1. Neues Chassis in `CHASSIS_STATS` (`unitsConfig.js` / `balanceConfig.js`) registrieren (`radius`, `role`, `shieldArcDeg` falls aktiv).
2. Builder in `unitBuilders.js` ergänzen (`ALL_UNIT_IDS`): Bevel-Geometrie (`0.03`), `vestMat` + `armorMat` + `armorHighlightMat` nach Option A, Gelenke (`FRAME_DARK_HEX`), Waffen (`WEAPON_METAL_HEX`), Emissive-Visier/Kern, `outline:true` auf Hauptteilen/Rädern.
3. Optionale Pivots in `updateUnitAnimation` + `disposeUnitGroup` einhängen.
4. Optionales Drop-In `.glb` unter `public/models/<id>.glb` ablegen.
5. Tests erweitern (`tests/unitBuilders.test.js`, `tests/visualRadarAudioFixes.test.js`, `tests/tacticalBatchFixes.test.js`) -> `npm test && npm run build`.

## 8. `v1.9-p1` PRE-P5-WELLE PAKET 1 ADDENDUM (`[IMPLEMENTED v1.9-p1]`)
- **`createUnitMaterials(opts)` (`src/world/models/unitBuilders.js`)**: Akzeptiert neben `team` abwärtskompatibel `teamId` (`opts?.team ?? teamId ?? team ?? 'TEAM_BLUE'`), sodass `unitGalleryModal.js` (`{ team }`) und externe Aufrufer alle 4 Teamfarben (`TEAM_BLUE`, `TEAM_RED`, `TEAM_GOLD`, `NEUTRAL_HOSTILE`) zuverlässig umfärben.
- **`buildSpotterDroneUnit(..., { hideSearchlightCone = false })`**: Erzeugt den Suchscheinwerfer-Kegel nur bei `!hideSearchlightCone` und markiert ihn mit `name = 'tw_searchlight_cone'` + `userData.isSearchlightCone = true` (für `Box3`-Framing-Ausschluss).
- **`updateUnitAnimation()` `hoverHeight`-Vorrang**: Explizite numerische `unitState.hoverHeight` (inkl. `0` für die Live-Galerie) hat Vorrang vor `unitState.lowFlight && chassisId === 'CARGO_DRONE'`; bei `hoverY === 0` wird das Bobbing auf `±0.06m` halbiert.
- **Live-Galerie (`unitGalleryModal.js`)**: `computeUnitBoundingFraming()` (sichtbare Struktur-Meshes ohne Kegel/Hulls/Ringe/Fallschirm), `getUnitMuzzleTransform()` über reale `userData.muzzleAnchors[]` (`mortar` `+Y`, sonst `-Z`, Doppelrohr-Wechsel), kein Gesamt-Bot-Z-Rücksprung beim Feuern.

## 9. `v1.9-p1b` 3D-MODELL- & ANIMATIONS-FIXES (`[IMPLEMENTED v1.9-p1b]`)
- **Mündungsfeuer-Anker (`#16`)**: `muzzle_SMG` auf `z = -0.575`; gemessene Welt-Offsets in `MUZZLE_LOCAL_OFFSETS`: `scout [0.28, 0.765, -0.754]`, `mortar [0.18, 1.842, -0.495]`, `engi [0.34, 0.50, -0.53]`; `muzzleGeo.translate(0, 0, 0.30)` im `worldRenderer.js`-Pool.
- **`mortar` (`#20`, bleibt 2-beinig!)**: `barrelPivot` nach vorn geneigt (`pos: (0.18, 0.58, 0.08)`, `rotation.x = -0.62`, Rückstoß `baseRotX + anim.recoil * 0.9`); Mündungsvektor zeigt nach vorn-oben (`y > 0.5 && z < -0.3`, Bodenfreiheit `min.y: -0.0011 >= -0.02`).
- **`engi` (`#21`)**: Massives Unterdeck (`0.46×0.20×0.72`), 2 Querachsen (`z = ±0.24`), Hüftkragen (`bodyPivot.position.y = 0.32`, Torso `pos: [0, 0.26, 0]`), `12` animierte Ketten-Glieder pro Seite + `trackConfig` (`xLeft/Right: ±0.30, zHalf: 0.38, r: 0.155, yCenter: 0.16, trackHalfW: 0.30`), Stollen-Balken auf allen Rädern (`leftWheelPivots`/`rightWheelPivots`, `min.y: -0.0110 >= -0.02`).
- **`mole_sapper` (`#21`)**: `12` animierte Ketten-Glieder pro Seite + `trackConfig` (`xLeft/Right: ±0.44, zHalf: 0.42, r: 0.13, yCenter: 0.12, zCenter: 0.05, trackHalfW: 0.44`).
- **`mule` & `awacs_rover` (`#21`)**: Differential-Räder (`leftWheelPivots`/`rightWheelPivots`) + Stollen-Balken; `light_apc` & `siege_tank` Stollen-Balken; `updateTankTrackCleats()` akzeptiert `{ xPos, zHalf, r, yCenter, zCenter }` sowie Legacy-`xPos` (`siege_tank` `-0.88/0.88`).

## 10. `v1.9-p1c` 3D-, KETTEN-, WAFFEN- & POSEN-NACHSCHLIFF (`[IMPLEMENTED v1.9-p1c]`)
- **Abgerundete Kettengehäuse + bündige Kettenglieder (`siege_tank`, `engi`, `mole_sapper`)**:
  - Neue Geometrie `createRoundedTrackHousingGeometry(width, zHalf, radius, bevel)` (Stadium-Profil vorne/hinten rund, `tw_track_housing`, `userData.isRoundedTrackHousing = true`).
  - Tangenten-Winkel-Fix in `updateTankTrackCleats()` (`rotX = +a` hinten, `rotX = Math.PI + a` vorne; Fallback-Defaults `zHalf = 0.98`, `r = 0.265`, `yCenter = 0.29`); Build-Time-Initialisierung bei `phaseDist = 0`.
  - Bündige Passung (`r - cleatHalfThick <= housingRadius`) ohne Luftspalt: `engi` (`12` Glieder/Seite, `zHalf=0.30, r=0.148, housingRadius=0.14, yCenter=0.165, bodyPivot.y=0.32`), `mole_sapper` (`12` Glieder/Seite, `zHalf=0.36, r=0.127, housingRadius=0.12, yCenter=0.12, zCenter=0.05`), `siege_tank` (`18` Glieder/Seite, `zHalf=0.98, r=0.265, housingRadius=0.25, yCenter=0.29`).
- **`mole_sapper`-Bohrkegel & Flansch**: Stationäre Buchse (`z=-0.35`) + abgestufter Verbindungsflansch (`tw_mole_drill_flange`, `z=-0.465`) im `bodyPivot` + überlappender rotierender Antriebsring + `tw_mole_drill_cone` (`ConeGeometry(0.24, 0.60, 8)`) + 2 Kragenringe; `muzzle_mole_sapper` bei `drillPivot z=-0.62` (exakt `[0, 0.40, -1.11]`).
- **`juggernaut` Zwillings-Minigun**: Linke Minigun symmetrisch drehbar aufgebaut (`leftBarrelPivot`, `minigunBarrelPivotLeft`, `minigunBarrelPivots: [L, R]`); `muzzle_juggernaut_L` **vor** `muzzle_juggernaut_R` registriert (Standard `barrelSide=1` bleibt rechts); gegenläufige Rotation (`+28`/`-28 rad/s` mit weichem Auslauf `minigunSpinVel`), beidseitiger Rückstoß, `computeBotMuzzleOrigin` `barrelSide = -1/+1` (`±0.80`), alternierendes Feuern über `worldRenderer.getBotMuzzleOrigin` **ohne DPS-Verdopplung** (`MINIGUN`: `12 DMG`, `16/s`, `1` Pellet).
- **`ghost` Sniper Schulter-Anschlag**: Weiches Anlegen vor dem Schuss (`sniperAimBlend` smoothstep, Rampe `+4.0/s`, Absenken `-2.5/s`); `rightArmPivot.rot.x` / `barrelPivot.rot.x` `±1.08 rad`, `leftArmPivot.rot.x` `1.10 rad` (Hand & Gewehr steigen gemeinsam auf Schulterhöhe, Mündung `~1.15m`, Lauf waagerecht `dir.y ≈ 0`); `ghostHeadRoll` (`-aim * 0.06`) bleibt mit Low-HP-Stutter kompatibel.

## 11. GRAFIKSTUFEN-ARCHITEKTUR (`ENHANCED` / `HIGH` / `ULTRA`) & `detailLevel` (`[PLANNED v1.9-gfx1 / v1.9-gfx2]`)
- **Prinzip (Zero-Regression für Notebook/iGPU)**: `STANDARD` bleibt der flüssige Notebook-Referenzstand (Core i7 ~1,8 GHz, 16 GB RAM, Intel iGPU, `60 FPS`). Statt getrennter Modell-Kopien steuert **ein zentraler Parameter `detailLevel: 0 | 1 | 2`** in `unitBuilders.js` & `propBuilders.js` die Geometrie-Komplexität (einmaliger Rebuild + `.dispose()` beim Preset-Wechsel im Menü, `0` Laufzeit-Overhead im Gefecht).
- **Vor-Check Ist-Code (`uiAudioConfig.js:13–19`)**: `material`, `textureSize (128/256/512)`, `anisotropy (1/4/8)`, `maxPixelRatio (1.0/1.5/2.0)`, `cullDist (60/70/75/95)`, `antialias`, `toneMapping` & Outline-Toggle sind aktiv; **`shadows` (`dirLight.castShadow = false`)**, **`bloom` (kein `EffectComposer`)** und **`detailLevel`** sind noch nicht verdrahtet.
- **Abgestufte Preset-Matrix (`GRAPHICS_PRESETS`)**:
| Stufe | Paket | `detailLevel` | Material / Textur / Aniso | Outlines (`CONTOUR_MAX_DIST_M`) | Schatten | Nacht-Wandlampen & Effekte |
|---|---|---|---|---|---|---|
| `PERFORMANCE` / `LOW` | Bestand | `0` *(heute)* | `MeshLambert` / `128px` / `1` | Aus | Blob-Shadows | Statische Comic-Lampen (`<=1Hz`), `DPR <= 1.0`, `60m`, kein AA |
| `STANDARD` *(Notebook-Basis)* | Bestand + `v1.9-gfx1` | `0` *(heute)* | `MeshLambert` / `128px` / `1` | An (`<=40m`) | Blob-Shadows + kostenlose Textur-/Sockel-Kontaktschatten | Comic-Lampen (`<=1Hz`) + Fake-Lichtkegel, Wetter-Sprites (1 Draw-Call), `D3`/`D1`-Basis, `DPR <= 1.5`, `70m`, AA |
| **`ENHANCED`** *(NEU — Best-Value)* | **`v1.9-gfx1`** | **`1`** *(Übergangs-Kragen/Fasen an 90°-Stößen, größere Rest-`BoxGeometry` angefast, `bevelSegments: 1` bleibt!)* | `MeshLambert` / `256px` / `2` | An (`<=45m`) | Blob-Shadows + weichere Gebäude-Kontaktschatten | Comic-Lampen (`<=1Hz`) + Fake-Lichtkegel, `D1–D4` (inkl. Wandkabel/Pfeile), feinere Panel-Seams, `DPR <= 1.5`, `75m`, AA |
| `HIGH` | **`v1.9-gfx2`** | `1` *(optional feinere Räder/Rohre)* | `MeshStandard` (PBR, Normal/Roughness `256px`) / `4` | An (`<=55m`) | Echte Kamera-nahe ShadowMap (`1024–2048px`) | Fake-Lichtkegel + PBR-Glanz, Regen-Spritzringe + nasse Flächen, Wetter `600–800`, Tone Mapping, `DPR <= 1.5`, `80m` |
| `ULTRA` | **`v1.9-gfx2`** | **`2`** *(`bevelSegments: 2`, Zylinder `12–16` Segmente, Zusatzdetails)* | `MeshStandard` (PBR Normal/Roughness/AO `512px`) / `8–16` | An (`<=75m`) | `PCFSoftShadowMap` (`2048–4096px`) | **Gepoolte echte `SpotLight`s (`4–8` nächste Nacht-Wandlampen)** beleuchten Boden/Wände/Bots real, `1200–2500` Schneeflocken (Tiefenstaffelung), Pfützen-Spiegelung, dichte `D4`-Schwaden, dezentes **Epilepsie-capped Bloom** (`EffectComposer`), ACES Tone Mapping, leichtes SSAO, `DPR <= 2.0`, `95m` |
- **Kostenlose `STANDARD`-Upgrades (`v1.9-gfx1`)**: Schärfere prozedurale Blechstöße/Nieten/Schmutzverlauf in `textureAtlas.js`, gebackene Sockel-/Kontaktschatten (1 Draw-Call), abgestimmtes Fill-Light (bessere Lesbarkeit der 45°-Fasen unter `MeshLambertMaterial`).
- **Stil-Guardrail**: `bevelSegments: 1` auf `STANDARD`/`ENHANCED` schützt die scharfen Comic-Kanten (`CONTOUR_THRESHOLD_DEG = 20`) und verhindert weichen Spielzeug-Look sowie doppelte Vertex-Last unter dem `Inverted-Hull`-Pass.
- **Live-Preset-Wechsel (`setGraphicsOptions()` in `worldRenderer.js:2923–2955`)**:
  - **Bereits live aktiv**: `presetId`, `cullDist`, `pixelRatio`, `shadowMap.enabled`, `clearBotVisuals()`, `activeAtlas.rebuild({ preset })`, `loadArena(arena)`.
  - **`[PLANNED v1.9-gfx1 / v1.9-gfx2]` noch einzuhängen**: `weatherPool`-Rebuild, `renderer.toneMapping`, `unitBuilders.init({ preset })` & `propBuilders.init({ preset })` (`detailLevel`) sowie neue `SpotLight`/Bloom-Pässe (`v1.9-gfx2`), damit alle Grafikstufen ohne Neustart live umschalten.
  - **Browser-Limit**: `antialias` ist ein WebGL-Kontext-Flag (Wechsel `PERFORMANCE`/`LOW` ↔ `STANDARD+` erst nach Seiten-Reload aktiv).
- **Outline-Toggle & Referenz-Zielbild (`[PLANNED v1.9-gfx2]`, Gritty-PBR Tactical vs. Comic)**:
  - **Optionaler Schalter (`graphics.outlines`)**: `PERFORMANCE`/`LOW` = immer `AUS`; `STANDARD`/`ENHANCED` = Default **`AN`** (knackiger Comic-Hard-Surface-Look); `HIGH`/`ULTRA` = Default **`AUS`** (realistischer Gritty-PBR-Look ohne schwarze Tinte — wie im Referenz-Screenshot, jederzeit frei wieder einschaltbar!).
  - **Prozedurale Bot-Detail-Upgrades (`v1.9-gfx1`/`v1.9-gfx2`) + `.glb`-Pfad**: Mehrteilige Panzerplatten, Fasen/Kragen, Hydraulikzylinder, Schulter-Pods, `engi`-Dreiecksketten, Edge-Wear-/Roughness-Texturen (und bestehendes `/models/<id>.glb`-Drop-In offenhalten für bis zu `85–95%` Screenshot-Nähe).
  - **5 `ULTRA`-Geheimzutaten (`v1.9-gfx2`)**: (1) **`PMREMGenerator` / `RoomEnvironment` (IBL)** für echte Metall-Reflexionen, (2) **additive God-Rays / volumetrische Lichtkegel** + leichter Hallennebel, (3) **`RoughnessMap`-Kontrast** (matte Panzerung/Beton vs. glänzender Ölfleck/Gitterrost), (4) **kühl/warme Farb-Dramaturgie** (Stahlblau + Gelb/Orange-Akzente/Schweißfunken + Cyan-Visiere), (5) optionaler **3D-Hangar-Hintergrund** (wählbar gegen Arena-Überflug).
- **Keine Hardware-Sperre (`ULTRA` auf Notebook testbar)**: `ULTRA` bleibt frei im Settings-Dropdown wählbar (optionaler UI-Hinweis `„starke GPU empfohlen“`), rendert identisch auch auf Intel iGPUs (langsamer, ideal für Galerie / `[KAMERA / SHOWCASE]` / Drohnen-Pause).
- **Epilepsie-Guardrail**: Bloom (`ULTRA`), Wandlampen-Flackern (`D2`) & `ION_STORM`-Blitze unterliegen strikt `<=0.10s` / `<=1 Hz`.
- **Wetter- & Oberflächen-Details (`[PLANNED v1.9-gfx1 / v1.9-gfx2]`):** `v1.9-gfx1` backt Waben-/Technikplan-Wandtexturen in `textureAtlas.js` (`0` Extra-DC) + optionale 2D-Visier-Randtropfen (keine Tropfen auf 3D-Bot-Rüstungen); `v1.9-gfx2` (`HIGH`/`ULTRA`) ergänzt nassen PBR-Glanz & leichten Frost-Tint auf Bot-Rüstungen bei Regen/Schnee.
- **Einheitliche Comic-Outlines (`[PLANNED v1.9-gfx1 / v1.9-feel1 / v1.9-feel2]`, `GFX1-COMIC-UNIFY`, respektiert Outline-Toggle):**
  - Chunk-gebatchte `BackSide`-Outlines (`>40m` culled) für `crate`, `breachWall`, `column`, `pedestal`, `gate`, `switchBox` *(normale `wall`-Tiles bewusst **ohne** Einzel-Gitter-Outline!)*; 1-DC-Outlines für `solidPool.drops` & `solidPool.wrecks`; `buildMine()` Default auf `allowContours` (`P5a`/`v1.9-gfx1`); **Fresnel-Ink-Rim** im `solidPool.smoke`-Shader (`0` Extra-DC); `#05080d`-Kontrast-Rand für Mörser-Warnringe & Flugbahn-Parabel.
  - **Ego-Viewmodels (`v1.9-feel1`):** Alle 5–6 Viewmodels (inkl. Panzer-Turmluke) tragen `EdgesGeometry(20°)` + `BackSide`-Outlines.
  - **Comic-3D-Projektile (`v1.9-feel2`, `2` DC gesamt):** `InstancedMesh`-Paar aus stilisierter Granaten-/Raketen-/Geschoss-Geometrie + **dicke schwarze `BackSide`-Shell (`scale 1.15–1.18`)** für `MORTAR`, `HEAVY_MORTAR`, `TANK_CANNON`, `ROCKET_LAUNCHER` (später `v1.9-p3` Granaten & `A5`) — ersetzt plain `glowPool.beacons`-Boxen *(`[SUPERSEDED by v1.9-feel2]`)*!
- **Glatte Hex-Mauer, Kulisse, wabenförmige Anzeigetafel & `2–4` Mauer-Bots (`[PLANNED v1.9-gfx1 / v1.9-gfx2]`, `GFX1-PERIMETER-LIFE`):**
  - **Glatte 6-Seiten-Hex-Außenmauer** entlang `getHexVerticesWorld()` (Grid/BFS unverändert!), **6 Eck-Bastionen** (4 bei Rechteck), Stützpfeiler alle `8–10m`, Betonsockel + Stahl-Wehrgang, Sektor-Codes (`N-01`, `E-02`, …) + **`perimeterTopType` je Arena/Theme** (Stacheldraht/NATO-Draht, leuchtender Laserzaun, Panzer-Brüstung/Zinnen).
  - **Home-Zone-Überdachung & Werkbank-Kulisse:** Leichtes Stahl-/Träger-Schutzdach über blauer/roter Home-Zone (im Drohnen-/TopDown-Modus sauber mit `ceilingMeshes` ausgeblendet!) + dekorative Werkbank/Wartungs-Arm mit gelegentlichem Schweißfunken (`<=1 Hz`). **`[PLANNED v1.9-gfx1]` (`v1.9-plan5`):** Verbeulter **„10W-40 Motoröl“-Blechbecher** + schwenkender **Mini-Ventilator** (`season === 'SUMMER'`, respektiert `gameplay.stadiumGagsEnabled`).
  - **Wabenförmige Live-Arena-Anzeigetafel (`1` DC, Sechseck-/Waben-Rahmen, NICHT rechteckig!):** An `1–2` glatten Hex-Außenwänden; Canvas-Update nur bei Kill/Welle (`BLAU X : Y ROT`, `WELLE N`, `HEADSHOT!` / `TANK DOWN!`).
  - **Vibrierende Comic-Megafone & Wand-Graffitis (`[PLANNED v1.9-gfx1]`, `v1.9-plan5`):** `2–4` Megafone an Eck-Bastionen (Stretch-&-Squash-Scale + `2–3` weiße Schallwellen-Ringe bei `stadium_pa_chime`); dezente **Wand-Graffitis** als Textur-Variante in `textureAtlas.js` (`0` Extra-DC); beide respektieren `gameplay.stadiumGagsEnabled`.
  - **Zerstörbare Staffage-Props (non-blocking, 0 Pathfinding-Risiko, mit Comic-Outline):** `D2`-Wandlampen/Neonröhren (`prop_glass_lamp` + Licht aus), `D3`-Dampfrohre (`prop_steam_hiss` + `3–4s` Dampfstrahl), Schaltkästen/Monitore (Kurzschluss-Funken), Blechfässer/Warnschilder (`prop_metal_clang`), seltene rote Gefahrengut-Fässer (`2–4`/Arena, 2 Treffer → `0.25s` Zischen → `~40 DMG` Mini-Splash + Ölfleck, `prop_barrel_boom`), Beton-Pflanzkübel/Sandsäcke (`prop_ceramic_shatter`).
  - **`2–4` Außenmauer-Deko-Bots (`PERFORMANCE`/`LOW` aus `[SUPERSEDED by v1.9-plan5 Gag-Entkopplung]` → gesteuert über `gameplay.stadiumGagsEnabled`, unabhängig vom Grafik-Preset!; warn-gelb/grau, 0 Kollision/Radar, recyceln `buildUnitModel()`):** (a) `1–2×` sitzende Zuschauer-Bots (baumelnde Beine, Kopf folgt Explosionen/Kills, Nicken bei Headshot; **`v1.9-plan5` Upgrade:** „9.5“/„10.0“-Bewertungsschild, Ölkanne, Jubel/Arme-hoch, La-Ola bei Squad-Wipe, leuchtende Nacht-Visiere), (b) `1–2×` Wehrgang-Wach-Patrouille (`8–12m`, stehenbleiben, runter/links/rechts schauen, umdrehen; bei Spieler-Schuss duckt er sich empört `2.5s` hinter Brüstung), (c) `1×` Kamera-/Schiedsrichter-Drohne außen mit rotem `REC`-Licht (`<=1 Hz`; **`v1.9-plan5`:** Foto-Blitz `<=0.08 s` + **`shutter_snap`**).
  - **Notebook-FPS-Booster `Bot-Animations-LOD` (`[PLANNED v1.9-gfx1]`, `v1.9-plan5`):** Bots außerhalb von **`>45 m`** (`performance`/`low`/`standard`) bzw. **`>75 m`** (`high`; aus auf `ultra`) überspringen pro-Frame 2-Bone-IK-/Ketten-Glied-Updates (nur Basis-Transform) → entlastet CPU bei `100v100`.
  - **Schwenkende Suchscheinwerfer (`v1.9-gfx2`, `HIGH`/`ULTRA` bei `EVENING`/`NIGHT`):** `2–4` auf Eck-Bastionen (`<=0.3 Hz`; `HIGH` = additiver Lichtkegel + Boden-Lichtkreis; `ULTRA` = zusätzlich echte gepoolte `SpotLight`s + Staub im Kegel); **Last-Stand (`<=2` Bots/Team):** Warnleuchten/Scheinwerfer auf warmes Alarm-Amber (`<=0.5 Hz`).

## 12. 18-BOT SCHUSS-DYNAMIK, HUMPELN, HEILUNGS-RESET & VIEWMODELS (`[PLANNED v1.9-gfx1 / v1.9-feel1 / v1.9-feel2 / P5c]`)
- **3rd-Person-Schuss-Dynamik für alle 18 Einheiten (`[PLANNED v1.9-feel2]`, `0` Extra-Draw-Calls, reine Pivot-Transforms im Fokus-Modul `src/world/models/unitAnimations.js`):**

| Einheit | Dynamik beim Schuss / Einsatz (reine Pivot-Animation) |
|---|---|
| `scout` | Leichter Schulter-Rückschlag + kurzer Oberkörper-Twist (`±0.06 rad`) |
| `hunter` | 3er-Salven-Kick (`0.05 rad` steigend) + kurzes Stabilisieren nach Salve |
| `aegis` | Schild-Hand stützt vor, linker Fuß/Torso stemmt leicht gegen Rückstoß |
| `mule` | Kurzes Nicken nach hinten über die Federung beim Pistolen-/Abwehrschuss |
| `mortar` | Beide Beine federn `~0.18m` in die Knie + federndes Zurückstellen (`0.35s`) |
| `mine_dog` | Kurzer Sprung-Rückstoß / Hinterbeine pressen sich ab |
| `engi` | Oberkörper-Ruck über dem Hüftkragen + Gegenpendel der Werkzeug-Arme |
| `leech` | Spinnenkörper zieht beim EMP-Impuls kurz zusammen & federt aus |
| `spotter_drone` | Kurzer Pitch-Ruck rückwärts + sofortige Fluglagen-Stabilisierung |
| `interceptor_drone` | Alternierender Seitendruck (`roll ±0.08 rad`) beim Laser-Wechselfeuer |
| `ghost` | Nach dem Schulter-Anschlag wuchtiges Zurückrucken von Oberkörper & Kopf (`~0.14 rad`) |
| `awacs_rover` | Kurzes Wannen-Nicken + feines Nachschwingen des Radar-Doms |
| `juggernaut` | Kontinuierliches Schulter-Rütteln + schweres Vorstemmen bei Zwillings-Minigun |
| `heavy_mortar_walker` | Alle 4 Spinnenbeine federn tief ein (`~0.20m`) + Nachschwingen des Rumpfs |
| `light_apc` | Turm-Rückstoß + sanftes Wannen-Schaukeln pro Auto-Cannon-Schuss |
| `siege_tank` | Langer Rohr-Rücklauf + massiver Wannen-Nick (`~0.04 rad`) nach hinten |
| `mole_sapper` | Kurzes Hochrucken der Bohrer-Nase + Seiten-Zittern bei Pistole/C4-Ausstoß |
| `CARGO_DRONE` | Entlastungs-Sprung (`+0.15m` hoch) beim Abwurf der Luftpost-Kiste |

- **Bot-Humpeln (`<30% HP`) & sofortiger Heilungs-Reset (`>=30% HP`, `[PLANNED v1.9-gfx1]`):** Asymmetrische `walkPhase` + leichte `bodyPivot`-Seitenneigung (`roll ~0.14 rad`) bei Lauf-/Spinnen-Bots; bei Heilung über `>=30% HP` (Healing Point/Home-Zone/`A_HEAL`) weicher `0.25s`-Übergang zurück in Normalgang + **sofortiger Stopp** von Funken, Blitzen, Rauch & neuen Öltropfen.
- **Modulare 3D-Viewmodels & `P5c` Zerfall-/Explosions-Module (`[PLANNED v1.9-feel1 / v1.9-feel2 / P5c]`):** 5–6 Rigs an Ego-Kamera + gedämpfte Servo-Trägheit (`3–5°`) & Gang-Bobbing (`v1.9-feel1`, inkl. `EdgesGeometry(20°)` + `BackSide`-Outlines + **`v1.9-plan5`:** weiße Kreide-Kill-Striche seitlich am Ego-Viewmodel & **Cockpit-Wackelkopf-Roboter nur auf Fahrzeug-/Panzer-Armaturenbrett** für `siege_tank`/`light_apc`/`awacs_rover`/`heavy_mortar_walker`, respektiert `gameplay.stadiumGagsEnabled`); 3D-Sniper-Laser-Volumenstrahl (`InstancedMesh`, `~0.022–0.035m`), **Mündungs-Nachqualm** (`1.0–1.5s` aus `solidPool.smoke`, leicht orange Lauf-Glühen bei `juggernaut`) & **Sieges-Geste** überlebender Bots bei `VICTORY` (`v1.9-feel2`); richtungsabhängige Kopftreffer-/Todesanimationen, `hitRock`, **Headshot-Kopf-Explosion** (`headPivot.visible = false`), **Overkill-Pivot-Zerfall** (`MAX_DISMEMBER_BOTS = 6`), 2-Stufen-Panzertod + **`v1.9-plan5`:** seltener **Salut vor Explosion** (`~12–15 %` bei normalem Humanoid-Kill ohne Overkill/Headshot-Pop, `0.35 s` rein visuell, Hitbox sofort tot/non-blocking) & **panische Flucht** leichter Bots (`scout`/`mine_dog`/`mule` **nur** wenn ohnehin in `A_RETREAT`/ohne Munition vor `juggernaut`/`siege_tank`/Boss `<12 m`, Arme hoch + `bot_panic_siren`, 0 % KI-Verfälschung) in **`src/world/models/unitAnimations.js`** (`P5c`, `01A` §7.5); **Comic-Mehrphasen-Explosionen** (Zackenstern + schwarze `BackSide`-Outline + 2-Ebenen-Rauchpilz + 5 Bot-Profile, 2-farbiger Comic-Zacken-Mündungsblitz, `A5`/`A8`/`C1`/`C5`) in **`src/world/explosionEffects.js`** (`P5c`, `02` §11).

## 13. `v1.9-p2b` SCHILD-, KETTEN-/RAD- & HOME-ZONE-VISUALS (`[IMPLEMENTED v1.9-p2b]`)
- **Ägis-Schild-Haltbarkeit (`#19`, `unitBuilders.js` + `weapons.js` + `combatHud.js`):** `aegisRimMeshes = [topRim, botRim]`; `updateUnitAnimation()` skaliert `aegisGlowMesh.material.opacity` (`0.16 + 0.24 * shieldRatio`), färbt unter `35%` Schild-HP auf Warn-Amber (`#ffab00`) und blendet `aegisGlowMesh` + `aegisRimMeshes` bei `aegisShieldBroken` / `<= 0` vollständig aus (`shieldPivot` dreht auf `0.72`). Bruch löst `16` Funken (`#00e5ff`), `'shield_hit'` + `'window_break'` & `hitFlashTimer = 0.10s` aus; HUD zeigt `SCHILD: <hp>/<max>` bzw. `SCHILD: GEBROCHEN`.
- **Signierte Ketten-/Rad-Projektion (`#28`, `unitBuilders.js`):** `vFwd` aus signierter `unitState.forwardSpeed` (Deadzone `0.08`) bzw. `dot((vx, vz), (-sin(yaw), -cos(yaw)))` (Legacy-Fallback für Galerie/Preview). Rückwärts-Wegdrücken dreht Ketten/Räder rückwärts; reine Seitwärtsbewegung lässt Ketten (`|vLeft|/|vRight| <= 0.01`) & Räder still.
- **Symmetrische rote Home-Zone (`#9/#15`, `worldRenderer.js` + `minimap.js`):** Aktive `arena.enemyHomeZone` (`active !== false`, ohne `TILE.EXTRACTION`) erhält eigenen `enemyHomeZone`-Chunk-Bucket (`#7a1f28` auf `y = 0.004`, sauber in `dispose()` freigegeben) und Minimap-Tönung (`#6b1d26`).

