# 07_SPEC_VISUAL_ART_DIRECTION.md — 3D-BOT-DESIGN, COMIC-OUTLINE-STIL, PROPS & ANIMATION (TACTICAL WARFARE v1.4-final)
# Status: AUTORITATIV | Source: src/world/models/unitBuilders.js; src/world/models/propBuilders.js; src/world/textureAtlas.js; src/world/worldRenderer.js; src/world/environmentSystem.js
# Style: Compact KEY=VALUE | ; lists | | tables | -> transitions | Zero prose filler

## 1. VISUAL PILLARS & HARD-SURFACE COMIC STYLE CONTRACT
- `STYLE="Hard-Surface Low-Poly + Tactical Comic-Outline"`; `UNIT_SCALE=1u=1m`; `FORWARD=-Z`; `UP=+Y`
- `BEVEL_POLICY`: `createChamferedBoxGeometry(w,h,d,bevel=0.03)` + `createTaperedVBoxGeometry(topW,bottomW,h,d,bevel=0.028)` + `createWedgeGeometry(...,bevel=0.03)` via `THREE.ExtrudeGeometry(bevelEnabled:true, bevelThickness:b, bevelSize:b, bevelSegments:1)`; `buildTacticalHelmet()` (abgerundeter/abgeschrägter Helm mit eingelassenem Leucht-Visier); `buildMultiLayerPauldron()` (überlappende Schulterplatten); `buildArmoredHand()` (sichtbare Panzer-Hände am Unterarm); `buildHumanoidLeg()` (kräftigere Oberschenkel/Unterschenkel, Knieschoner, breite Mech-Stiefel); mehrteilige Waffen (`buildWeaponMesh`: Gehäuse, Handschutz, Lauf, Magazin, Optik)
- `JOINT_POLICY`: dunkle Gelenk-Kugeln (`_sharedJointSphereGeo=SphereGeometry(1,6,4)`, `addJointBall`) & Gelenk-Zylinder (`_sharedJointCylGeo=CylinderGeometry(1,1,1,6)` `rotateZ(PI/2)`, `addJointCylinder`); Material=`#2B3340`; Name=`tw_joint`; Schultern/Ellbogen/Hüften/Knie/Beinwurzeln an 10 artikulierten Einheiten
- `MATERIAL_PRESETS`: `standard`/`performance`/`low` -> ausschließlich `MeshLambertMaterial` + `MeshBasicMaterial` (`castShadow=false`, `receiveShadow=false`, `0` Echtzeit-ShadowMap); `high` -> `pooled_dynamic`; `ultra` -> `PCFSoftShadowMap`
- `DOUBLE_COMIC_OUTLINE`:
  - `PASS_1_EDGES`: `THREE.EdgesGeometry(geo, CONTOUR_THRESHOLD_DEG=20)` + `_sharedContourMat=LineBasicMaterial({color:'#0B0F17'})`; Name=`tw_contour`; `WeakMap` Cache `_edgesGeoCache`; `raycast=()=>{}`; Array=`rootGroup.userData.contours`
  - `PASS_2_INVERTED_HULL`: `addInvertedHullOutline(mesh,rootGroup,showContours,scale=1.035)` -> Shared-Geometry-Klon (`0` VRAM-Kopie) mit `_sharedInvertedHullMat=MeshBasicMaterial({color:0x0B0F17, side:THREE.BackSide})`; Name=`tw_outline_hull`; Array=`rootGroup.userData.invertedHulls`; aktiv auf Haupt-Silhouetten/Köpfen/Schultern/Türmen/Läufen/Bohrer/Rädern/Props/Barrikaden
  - `BARRICADE_CHUNK_HULL`: `worldRenderer.rebuildChunk()` batchet `buckets.lowWall` in `tw_barricade_outline_hull` `InstancedMesh` (Skalierung `INVERTED_HULL_SCALE=1.035`, `chunk.outlineMeshes`)
  - `OUTLINE_CULLING`: `CONTOUR_MAX_DIST_M=40`; ausgeblendet wenn `dist>40m` ODER Preset `performance`/`low` ODER `ghost.cloaked==true`; bei `chunk.outlineMeshes`: `allowContours && (dist - chunk.radius) <= 40`

## 2. COLOR CODING, EMISSIVES, LIGHTING & SURFACE ATLAS
- `UNIT_MATERIAL_BASE` (identisch für ALLE Teams):
  - `ARMOR_SLATE_HEX='#647082'` (Haupt-Panzerung; Legacy-Aliase `ALLY_VEST_HEX`/`ENEMY_ARMOR_BASE_HEX`/`ENEMY_VEST_HEX` = `'#647082'`)
  - `ARMOR_HIGHLIGHT_HEX='#738094'` (`ENEMY_HIGHLIGHT_HEX='#738094'`)
  - `FRAME_DARK_HEX='#2B3340'` (Gelenke, Hydraulik, Achsen, Rahmen, Prop-Stahl)
  - `WEAPON_METAL_HEX='#222730'` (Waffen, Läufe, Bohrer, Mündungen)
- `TEAM_COLOR_RESTRICTION`: Teamfarbe (`accentMat` mit `map:null` + `visorMat`/`coreMat` `MeshBasicMaterial`) NUR auf: (a) Emissive-Visiere, Brust-Kerne, Drohnen-Triebwerke; (b) schmale Schulter-/Turm-/Flanken-Akzentstreifen
- `UNIT_TEAM_EMISSIVES` (`STANDARD`): `TEAM_BLUE='#38BDF8'` | `TEAM_RED='#FB7185'` | `TEAM_GOLD='#FACC15'` | `NEUTRAL_HOSTILE='#FF9100'`
- `COLORBLIND_PALETTES` (`resolveTeamAccentColor`):
| Palette | `TEAM_BLUE` | `TEAM_RED` | `TEAM_GOLD` | `DOME_ALLY` | `DOME_ENEMY` | `NEUTRAL_HOSTILE` |
|---|---|---|---|---|---|---|
| `STANDARD` | `#2979FF` (Unit: `#38BDF8`) | `#FF3D00` (Unit: `#FB7185`) | `#FFD600` (Unit: `#FACC15`) | `#00E5FF` | `#FF5252` | `#FF9100` |
| `DEUTERANOPIA` | `#0072B2` | `#E69F00` | `#CC79A7` | `#56B4E9` | `#D55E00` | `#FF9100` |
| `PROTANOPIA` | `#0072B2` | `#F0E442` | `#56B4E9` | `#009E73` | `#E69F00` | `#FF9100` |
| `TRITANOPIA` | `#009E73` | `#D55E00` | `#CC79A7` | `#56B4E9` | `#FF3D00` | `#FF9100` |
- `DAYLIGHT_RIG` (`worldRenderer.init()` + `SKY_RIG_PRESETS.DAY`):
  - `HemisphereLight(0xdce6f5, 0x475569, 1.15)`
  - `DirectionalLight(0xffffff, 0.95)` @ `(18, 32, 24)`, `castShadow=false` (`standard`)
  - `AmbientLight(0xdce6f5, 0.12)`
  - `scene.background='#94A3B8'` | `FogExp2('#94A3B8', NORMAL_FOG_DENSITY)` (Preset `DAY`: `fogDens=0.0055`); `setLighting()`/`loadArena()` synchronisieren `scene.background` mit `fog`/`skyBottom` & `hemiLight.groundColor`
- `SKY_RIG_PRESETS` (`environmentSystem.js`): `MORNING` (`sky=0xffb38a; sun=0xffd2a6; fog=0x7b6a64; fogDens=0.015`) | `DAY` (`sky=0xdce6f5; ground=0x475569; sun=0xffffff; sunInt=0.95; hemiInt=1.15; fog=0x94a3b8; fogDens=0.0055`) | `EVENING` (`sky=0xd9744c; sun=0xff9458; fog=0x5c3c3c; fogDens=0.014`) | `NIGHT` (`sky=0x0f1828; sun=0x6d8cc4; fog=0x0d1522; fogDens=0.022`)
- `WEATHER_FOG_OVERRIDES`: `DENSE_FOG=0x8f9aa3/0.055` | `SANDSTORM=0xc28b4e/0.048` | `BLIZZARD=0xc8d8e6/0.045` | `ION_STORM=0x22364d/0.032` | `RAIN_HEAVY=0x2c3a47/0.026` | `RAIN_LIGHT=0x455666/0.018`
- `TEXTURE_ATLAS` (`src/world/textureAtlas.js`, `4x4` Grid, `16` Slots `FLOOR..ICE_MUD`, `128–512px`/Zelle):
  - `SEASON_PALETTES.INDUSTRIAL`: `floor=#8C96A6`; `floorLine=#727D8E`; `wall=#788292`; `wallTrim=#545E6E`; `wallRail=#A4AEBD`; `wallStripe=#EAB308`; `ceiling=#697383`; `lowWall=#788292`; `lowWallTop=#A4AEBD`; `sill=#7E8898`; `crate=#8B6B40`; `crateTrim=#543D20`; `column=#6F798A`; `pedestal=#5E6878`; `breachBase=#6E6666`; `breachStripe=#9E3B33`; `fog=#94A3B8`; `skyTop=#DCE6F5`; `skyBottom=#94A3B8`; `hemiGround=#475569`
  - `DRAW_CELL`: `FLOOR` -> matter Beton + dezentes Wabenmuster; `WALL` -> dunkle Schieferfugen + obere Stahlschiene `p(0.10)` inkl. Bevel-Highlight/Nieten + Sockel; `LOW_WALL` -> obere Stahlschiene `p(0.16)` + Highlight/Nieten + dunkler Kickplate-Streifen
  - `HEADLESS_FALLBACK`: RGBA `(140,150,166,255)` (Atlas) | `(158,59,51,255)` (`BREACH_WALL`)
  - `BLOB_SHADOW_TEX`: `buildBlobShadowTexture(64)` / `createHeadlessBlobShadowTexture(64)`; radialer Alpha-Verlauf `rgba(11,15,23,0.58)->0.34->0.10->0.0` @ `r=0.48*size`; `getBlobShadowTexture()`
  - `ARMOR_DETAIL_TEX`: `buildArmorDetailTexture()` -> neutrale Nähte `rgba(20,26,36,0.32)` + Hex-Glanz `rgba(110,120,134,0.12)`
  - `BREACH_WALL_TEX` (`propBuilders.getBreachWallTexture()`): Basis `#788292`, diagonale rot-braune Warnstreifen `#9E3B33`/`#2A2424`, Risse `#0B0F17`, Stencil `"BREACH"` (`#D96B52`/`#9E3B33`)
  - `EXTRA_LAYERS`: `bulletHoleTexture`; `CAMO_TINTS` (`CAMO_SKINS_CATALOG`); `BATTLE_SCARS` (`soot` Plane `#111317` `opacity=0.38`); `SQUAD_EMBLEM` (`bakeSquadEmblemCanvas`); `DYNAMIC_SCORCH_DECALS` (Slot `DECAL_SCORCH`)

## 3. HIERARCHICAL PIVOT & JOINT ANIMATION SYSTEM
- `API`: `updateUnitAnimation(meshGroup, unitState, dt)` (`src/world/models/unitBuilders.js`)
- `PIVOT_TREE`: `rootGroup -> bodyPivot -> {headPivot; leftArmPivot; rightArmPivot (-> aegisShieldPivot / barrelPivot / minigunBarrelPivot); leftLegPivot / rightLegPivot / legPivots[]; turretPivot (-> barrelPivot / radarDishPivot / radarSweepRing); wheelPivots[]; rotorPivots[]; cargoCratePivot (-> parachuteMesh); drillPivot; welderTipPivot; magPulseShieldMesh; mineCylinders[]}`
- `LOCOMOTION`:
  - `Biped/Walker/Dog`: Sinus-Schrittzyklus auf `leftLegPivot`/`rightLegPivot`/`legPivots` + `bodyPivot.position.y = baseY + bob`
  - `Wheels`: `wheelPivots[i].rotation.x -= dt * speed * 5.2`
  - `Drones`: `hoverY` (`spotter_drone`/`interceptor_drone=4.0m`, `CARGO_DRONE=6.0m`, `lowFlight=2.5m`) + `sin(time*3.2)*0.12m`; `rotorPivots[i].rotation.y += ±dt*24.0`
  - `AWACS`: `radarDishPivot.rotation.y += dt*2.4`; `radarSweepRing.scale = 0.6 + ((time*0.75)%1)*2.2`
- `RECOIL_&_WEAPONS`: `targetRecoil=min(0.22, recoilOffset)`; Decay `dt*1.45`; `mortar` -> `barrelPivot.rotation.x += recoil*1.1`; andere -> `barrelPivot.position.z += recoil*0.65`; `rightArmPivot.rotation.x += recoil*0.85`; `juggernaut` `minigunBarrelPivot.rotation.z += dt*28.0` (bei `isFiring || recoil>0.01`)
- `SPECIAL_HOOKS`:
  - `heavy_mortar_walker` `isDeployed`: `bodyPivot.position.y = baseY - 0.30`
  - `mole_sapper` `A_BURROW`: `burrowed==true` -> `bodyPivot.position.y = -1.2m`; `drillPivot.rotation.z += dt * (burrowed ? 22.0 : 8.0)`; Blob-Shadow ausgeblendet
  - `CARGO_DRONE` Drop: `cargoDropProgress=0..1` -> `parachuteMesh.visible=true`, `cargoCratePivot.position.y = -0.44 - dropProgress*(hoverHeight-0.8)`, Windneigung `rot.z=-windVec.x*0.18; rot.x=windVec.z*0.18`
  - `engi` Repair/Hack: `welderTipPivot.userData.glow.visible = isRepairing || isHacking`
- `LOW_HP_DAMAGE`: `hpRatio < PERF_CONFIG.lowHpSparksRatio (0.30)` & `hp>0` -> `stutterPhase += dt*19`; `bodyPivot.rotation.z = sin(stutterPhase)*0.065`; `headPivot.rotation.z = -tilt*1.4` + Funken aus Debris-Pool
- `HIT_FLASH_&_MARKED`: Hit-Flash setzt temporär Weiß und restauriert exakte Basis-Hexes (`#647082`/`#738094`); `marked` pulsiert Visier

## 4. MASTER 3D UNIT BLUEPRINT MATRIX (`17` CHASSIS + `CARGO_DRONE`)
| ID | Klasse/Silhouette | Maße (`r`/Grid/Hover) | Primäre Baugruppen | Emissive-Zonen | Pivots & Spezial-Animationen | `.glb` Override |
|---|---|---|---|---|---|---|
| `scout` | Bot (Aufklärer) | `r=0.45m` / `1x1` | V-Torso + Brustplatten, Taktik-Helm, Panzer-Hände, Beine+Stiefel, `10` Gelenke, mehrteilige `SMG` | Visier, Brust-Kern, schmale Schulter-Streifen | `body/head/leftArm/rightArm/legs`; Sprint-Bob | `/models/scout.glb` |
| `hunter` | Bot (Schütze) | `r=0.50m` / `1x1` | V-Torso + Mehrschicht-Brust, Taktik-Helm, Hände, Stiefel, `10` Gelenke, mehrteiliges `BURST_RIFLE` | Visier, Brust-Kern, Schulter-Streifen | `body/head/arms/legs/barrel`; Rückstoß | `/models/hunter.glb` |
| `aegis` | Bot (Schild-Tank) | `r=0.60m` / `1x1` | Breiter V-Torso, Taktik-Helm, Panzer-Hände, `10` Gelenke, `HEAVY_RIFLE`, 110°-Energieschild | Reaktor-Kern, Visier, Schild-Randbögen | `aegisShieldPivot` (`rot.y 0↔0.72`), `aegisGlowMesh` | `/models/aegis.glb` |
| `mule` | Bot (6x6 Logistik) | `r=0.55m` / `1x1` | Flaches Chassis + Ladegitter, Kisten, 6 Räder+Radkappen, Frontscheinwerfer | Front-Visier, Scheinwerfer, Seiten-Streifen | `6x wheelPivots` | `/models/mule.glb` |
| `mortar` | Bot (Artillerie) | `r=0.55m` / `1x1` | V-Torso, Taktik-Helm, 2 Arme+Hände, breite Stiefel, `11` Gelenke, `MORTAR`-Rohr+Wiege | Ziel-Visier, Kern | `barrelPivot` (`rot.x` Rückstoß) | `/models/mortar.glb` |
| `mine_dog` | Bot (4-Bein-Hund) | `r=0.40m` / `1x1` | Geformter Hunde-Kopf+Ohren, Flanken-Platten, 4 Beine+Pfoten, `8` Gelenke, 3x2 Rücken-Minen | Augen-Visiere, 3 blinkende Minen-LEDs (`4 Hz`) | `mineCylinders[0..2]` Sichtbarkeit == `remainingMines` | `/models/mine_dog.glb` |
| `leech` | Bot (6-Bein-Saboteur) | `r=0.48m` / `1x1` | Segmentierter Panzer, Mandibeln, 6 Stachel-Beine, `12` Gelenke, `EMP`-Pods | EMP-Kern, Augen-Cluster | `6x legPivots` | `/models/leech.glb` |
| `engi` | Bot (6x6 Pionier) | `r=0.50m` / `1x1` | 6-Rad-Kettenbasis, V-Torso+Werkzeugtaschen, Taktik-Helm, Hände, `6` Gelenke, mehrteiliger Brenner | Visier, Brenner-Funkenspitze | `6x wheelPivots`, `welderTipPivot.glow` | `/models/engi.glb` |
| `ghost` | Bot (Scharfschütze) | `r=0.45m` / `1x1` | Schlanker V-Torso + Mantel, Monokel-Helm, Hände, Stiefel, `10` Gelenke, mehrteiliges `SNIPER_RIFLE` | Monokel-Visier, schmaler Brust-Kern | Tarnung `opacity=0.25` + `invertedHulls` ausblenden | `/models/ghost.glb` |
| `juggernaut` | Bot (Schwer-Mech) | `r=0.75m` / `1x1` | Massiver V-Torso + Mehrschicht-Brust, Siege-Helm, Schulter-Pods, `10` Gelenke, Doppel-6-Lauf-`MINIGUN` | Visier-Schlitz, Kern, Brust-Vents, Schulter-Streifen | `minigunBarrelPivot` (`28 rad/s`) | `/models/juggernaut.glb` |
| `mole_sapper` | Bot (Bohr-Sapper) | `r=0.50m` / `1x1` | Keil-Panzerung, Front-Kegelbohrer, 3 gelbe C4-Packs | Bohrer-Führung/Seiten-Streifen | `drillPivot` (`22 rad/s` burrow / `8 rad/s` move), `y=-1.2m` | `/models/mole_sapper.glb` |
| `spotter_drone` | Drohne (Quad) | `r=0.35m` / `hover=4.0m` | Geformter Rumpf + Kufen, 4 Mantel-Rotoren, Gimbal-Kamera | Triebwerks-LEDs, Sensor-Auge | `4x rotorPivots` (`24 rad/s`), Hover-Bob `±0.12m` | `/models/spotter_drone.glb` |
| `interceptor_drone` | Drohne (Abfang) | `r=0.35m` / `hover=4.0m` | Pfeil-Rumpf + Mehrschicht-Deck, 2 Gondeln, V-Leitwerk, Doppel-Kanonen | Triebwerks-LEDs, Cockpit-Visier | `rotorPivots`, Hover-Bob | `/models/interceptor_drone.glb` |
| `CARGO_DRONE` | Transport-Quad | `hover=6.0m` (`low=2.5m`) | Schwerer Quad-Träger, Cargo-Crate, Fallschirm | Positions-/Triebwerks-LEDs | `rotorPivots`, `cargoCratePivot`, `parachuteMesh`, `windVec` Tilt | `/models/CARGO_DRONE.glb` |
| `awacs_rover` | Fahrzeug (6x6) | `r=0.90m` / `2x1` | Abgeschrägte 6x6-Wanne, Seitenpanzer, runde AWACS-Radarschüssel, 6 Räder+Radkappen | Scheiben-/Flanken-Streifen, Scheinwerfer, Radar-Sweep | `6x wheelPivots`, `turretPivot`, `radarDishPivot` (`2.4 rad/s`), `radarSweepRing` | `/models/awacs_rover.glb` |
| `heavy_mortar_walker` | Läufer (4-Bein) | `r=0.90m` / `2x1` | 4-Bein-Stabilisatoren, `8` Gelenke, Mehrschicht-Turm, `HEAVY_MORTAR`+Rückstoßzylinder | Kern, Chassis-Vents, Turm-Streifen | `turretPivot`, `barrelPivot`, Deploy `bodyPivot.y-=0.30m` | `/models/heavy_mortar_walker.glb` |
| `light_apc` | Panzer (8x8) | `r=1.05m` / `2x1` | Keil-Glacis-8x8-Wanne, Seitenpanzer, Mehrschicht-Turm, mehrteilige `AUTO_CANNON`, 8 Räder | Sehschlitze, Scheinwerfer, Turm-Streifen | `8x wheelPivots`, `turretPivot`, `barrelPivot` | `/models/light_apc.glb` |
| `siege_tank` | Panzer (Schwer) | `r=1.35m` / `2x2` | Breite Mehrschicht-Wanne+Schürzen, Ketten/8 Laufrollen, Wangen-Turm, Doppel-`TANK_CANNON`+Koax | Sehschlitze, Scheinwerfer, `MAG_PULSE_SHIELD` | `turretPivot`, `barrelPivot`, `magPulseShieldMesh` (`2.2 rad/s`) | `/models/siege_tank.glb` |

## 5. DYNAMIC STATES, SHIELDS, PROPS & HANGAR SCENE
- `UNIT_DYNAMIC_STATES`:
  - `Aegis` 110°-Schild: `CylinderGeometry(0.78,0.78,1.24,12,1,true,PI-arc/2,arc)`, `arc=CHASSIS_STATS.aegis.shieldArcDeg (110°)`, Top/Bottom-Rim-Arcs (`visorMat`)
  - `Ghost` Tarnung: `cloaked|stealthActive` -> `armorMat/vestMat/armorHighlightMat/accentMat` `transparent=true; opacity=0.25`; `invertedHulls` ausgeblendet bis Enttarnung
  - `Siege-Tank` `MAG_PULSE_SHIELD`: rotierender Schutzring (`2.2 rad/s`) bei `magPulseActive==true`
  - `mine_dog` Rücken-Minen: `mineCylinders[0..2]` sichtbar für `i < remainingMines`; LEDs blinken `4 Hz`
  - `Veteranen-Sterne` (`applyVeteranVisuals(meshGroup, rank=0..3)`): `OctahedronGeometry(0.065,0)` Gold (`#FFD600`); Rang `1`=1 Stern+leichte Rußspur | Rang `2`=2 Sterne+goldener Visier-Rand | Rang `3` (Ace)=3 Sterne+goldene Veteranen-Streifen
- `ARENA_PROPS` (`src/world/models/propBuilders.js`, `_sharedDarkSteelMat=#2B3340`, `_sharedConcreteMat=#788292`, `outline:true` auf Primärkörpern):
  - `DOME_SHIELD` (`buildDomeShield`): Generator-Basis + Hex-Kuppel `SphereGeometry(4,24,16)` (`entityGlowPool` / `triggerDomeImpactSpark`) + `CONTOUR_MAX_DIST_M` Culling
  - `BREACH_WALL`: `getBreachWallTexture()` (`#788292` + `#9E3B33`/`#2A2424` Warnstreifen + `"BREACH"`-Stencil)
  - `WINDOW`-Shatter: Debris-Pool `18–26` Glasscherben (`#8fd8ff`)
  - `FORWARD_RELAY` (`buildForwardRelay`), `JAMMER` (`buildJammerProp`), `AUTO_TURRET` (`buildAutoTurret`, abgeschrägtes Gehäuse + schmale Seiten-Akzentstreifen), `EMP_PYLON` (`buildEmpPylon`), `SENSOR_PYLON`/`SEISMIC_THUMPER` (`buildSensorPylon`)
  - `MINES` (`MINE_TYPES`, 6 Typen): `MINE_PROX` (`#FF3D00`) | `MINE_C4` (`#FFD600`) | `MINE_ACID` (`#76FF03`) | `MINE_GLUE` (`#FFB300`) | `MINE_SMOKE` (`#90A4AE`) | `ROLLING_MINE` (`#FF5252`, `outline:showContours`)
  - `WRECKS` (`buildWreckModel`): 3-Phasen-Verfall (`WRECK_DECAY_CONFIG`); `outline:true`; `4–6` kleine Trümmerteile
  - `TOW_CABLE` (`buildTowCable`/`updateTowCable`): `10`-Segment-Kettenlinie (`#00E5FF`)
  - `NIGHT_&_WEATHER_VFX`: `buildHeadlightCone` (`length=7.5, r=1.6, #FFF3C4`), `buildFlareOrb` (`#FFAB00`), `buildGroundSurgeRing` (`#00E5FF`), `createWeatherParticlePool(presetId)`
- `HANGAR_&_TROPHY_SCENE`: `buildHangarScene()` mit Plattform, Säulen, Gantry, Laufkatze (`outline:true`) & `TROPHY_PEDESTAL_COUNT=12` Trophäen-Sockeln; `worldRenderer.setHangarMode(true)` blendet `poolsRoot` aus

## 6. 60 FPS iGPU DRAW-CALL & MEMORY BUDGET
- `BLOB_SHADOWS_POOL`: `tw_blob_shadows`, **1 Draw-Call**, `MAX_BLOB_SHADOW_INSTANCES=150`, `PlaneGeometry(1,1)` `rotateX(-PI/2)`, `MeshBasicMaterial(map:blobShadowTex, transparent:true, opacity:0.9, depthWrite:false, polygonOffsetFactor:-1)`, kein `instanceColor`, `renderOrder=1`, Position `y=0.02m`, Skala `radius*2.4` (Wrack: `wr*2.4*(1-sinkOffset*0.5)`), überspringt eingegrabenen `mole_sapper`
- `INSTANCED_POOLS` (`worldRenderer.js`): `MAX_BOT_INSTANCES=256` | `MAX_DROP_INSTANCES=128` | `MAX_WRECK_INSTANCES=128` | `MAX_DECAL_INSTANCES=256` | `MAX_DEBRIS_INSTANCES=384` | `MAX_TRACER_INSTANCES=64` | `MAX_BEACON_INSTANCES=32` | `MAX_DOME_INSTANCES=12` | `ricochetPreviewLine` (`12` Floats = `4` Punkte)
- `CHUNK_BATCHING`: `16x16` Chunks; Frustum- & Distanz-Culling (`70m` standard / `75m` high / `95m` ultra); `tw_barricade_outline_hull` in `chunk.outlineMeshes` (`>40m` ausgeblendet)
- `TRIANGLE_BUDGET` (`Ziel` un-beveled Silhouette vs. `ist` Phase-A Bevel+Joints gemessen an `unitBuilders.js`):
  - `ZIEL_SILHOUETTE`: `<450 Tris`/Bot; `<1.200 Tris`/Panzer
  - `GEMESSEN_IST`:
| ID | Base-Tris | Hull-Tris (`>40m` culled) | Joints | Contours | Hulls |
|---|---|---|---|---|---|
| `scout` | `1796` | `360` | `10` | `34` | `13` |
| `hunter` | `1852` | `360` | `10` | `36` | `13` |
| `aegis` | `1876` | `388` | `10` | `37` | `14` |
| `mule` | `824` | `356` | `0` | `17` | `10` |
| `mortar` | `1624` | `348` | `11` | `34` | `12` |
| `mine_dog` | `1180` | `500` | `8` | `28` | `17` |
| `leech` | `1084` | `160` | `12` | `18` | `9` |
| `engi` | `1424` | `412` | `6` | `29` | `14` |
| `ghost` | `1784` | `392` | `10` | `35` | `14` |
| `juggernaut` | `2052` | `484` | `10` | `35` | `17` |
| `mole_sapper` | `316` | `184` | `0` | `7` | `7` |
| `spotter_drone` | `1154` | `712` | `0` | `3` | `7` |
| `interceptor_drone` | `460` | `252` | `0` | `10` | `9` |
| `CARGO_DRONE` | `1042` | `716` | `0` | `5` | `9` |
| `awacs_rover` | `944` | `384` | `0` | `15` | `10` |
| `heavy_mortar_walker` | `904` | `476` | `8` | `22` | `16` |
| `light_apc` | `1116` | `436` | `0` | `18` | `12` |
| `siege_tank` | `1348` | `612` | `0` | `27` | `20` |
- `SHARED_CACHES_&_DISPOSE`: `_edgesGeoCache` (`WeakMap`), `_sharedContourMat`, `_sharedInvertedHullMat`, `_sharedFrameMat`, `_sharedWeaponMat`, `_sharedJointSphereGeo`, `_sharedJointCylGeo`; `disposeUnitGroup()`, `disposePropGroup()`, `worldRenderer.dispose()` (setzt `activeBlobShadows=0` zurück)

## 7. EXTENSION CHECKLIST
1. Neues Chassis in `CHASSIS_STATS` (`balanceConfig.js`) registrieren (`radius`, `role`, `shieldArcDeg` falls aktiv)
2. Builder in `unitBuilders.js` ergänzen (`ALL_UNIT_IDS`): Bevel-Geometrie (`0.03`), `#647082`/`#738094` Stahl, `#2B3340` Gelenke, `#222730` Waffen, Emissive-Visier/Kern, schmale Team-Streifen, `outline:true` auf Hauptteilen/Rädern
3. Optionale Pivots in `updateUnitAnimation` + `disposeUnitGroup` einhängen
4. Optionales Drop-In `.glb` unter `public/models/<id>.glb` ablegen
5. Tests erweitern (`tests/unitBuilders.test.js`, `tests/visualRadarAudioFixes.test.js`, `tests/tacticalBatchFixes.test.js`) -> `npm test && npm run build`
