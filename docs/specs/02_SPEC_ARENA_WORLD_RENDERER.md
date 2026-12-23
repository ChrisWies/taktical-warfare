# 02_SPEC_ARENA_WORLD_RENDERER.md — 3D-WELT, RENDERER, TEXTURE-ATLAS & UMWELT (TACTICAL WARFARE v1.4-final)
# Status: AUTORITATIV | Numeric refs -> 01_SPEC_BALANCE_DATA.md | Module contract -> 00_SPEC_CORE_ARCHITECTURE.md

## 1. THREE.JS RENDERER & GRAFIK-FEINTUNING
- **Renderer**: WebGL2, `antialias` (aus in `performance`), `pixelRatio <= preset.maxPixelRatio`, sRGB ColorSpace, ACESFilmicToneMapping (optional `high`/`ultra`).
- **Presets (`GRAPHICS_PRESETS` -> `01` §11.1)**: `performance` (Alias `low`) | `standard` *(iGPU-Default: `MeshLambertMaterial`, `128px`, `shadows=false`, `cullDist=70m`)* | `high` (`MeshStandardMaterial` PBR, `256px`, Anisotropy `4x`, gepoolte dyn. Lights, `75m`) | `ultra` (`512px`, `PCFSoftShadowMap`, subtiler Bloom, `95m`).
- **Live Fine-Tuning (Settings Tab 1)**: `particleDensity` (`0.5|1.0`) | `shadows` (`Aus|Weich`) | `bloom` (`An|Aus`) | `cullDist` (`60m..95m`) | `screenShakeScale` (`0.0..1.0`) | `colorblind` (`STANDARD|DEUTERANOPIA|PROTANOPIA|TRITANOPIA` live auf Atlas, Visiere, `DOME_SHIELD`, Team-Emissives).

## 2. GEOMETRY BATCHING & 1-DRAW-CALL POOLS
- **`16x16` Chunked `InstancedMesh`**: Boden, `WALL`, `LOW_WALL`, `HIGH_WALL`, `BREACH_WALL`, `EMBRASURE`, `SILL`, `WINDOW`-Rahmen/Glas, `CEILING` (Top-Down `T`/`V` blendet `CEILING` aus). Chunks außerhalb `cullDist` + Frustum -> `visible=false` (kritisch für `200x200` XXL).
- **`entitySolidPool`**: `InstancedMesh`-Pools pro Chassis-Baugruppe (Rumpf, Turm, Räder/Beine, Bohrkopf) & Wracks.
- **`entityGlowPool`**: Flackernde Bunker-Lampen, Scheinwerfer-Kegel (Nacht, ohne Echtzeit-Schatten in `standard`), `FLARE`-Glühkugeln, `DOME_SHIELD` (`SphereGeometry(4.0, 24, 16)` + Hex-Muster), EMP-Bodenwellen-Ring (`GROUND_SURGE`), `REPLAY_LASER_PING`-Strahl.
- **1-Draw-Call Wall-Decal-Atlas**: Einschusslöcher, Ruß, Treffer-Marken (`+1` Draw Call).
- **1-Draw-Call Debris/Shatter-Pool**: `WINDOW` Glass-Shatter (`18–26` Shards); kleine Wracks (`4–6` Teile, `1.5s` Fall, sinkt nach `8.0s`).
- **1-Draw-Call Partikel-Pool**: Regen, Schnee, Laub (`AUTUMN`), Sandsturm-Staub, `MOLE_SAPPER` Erdbrocken- & Staubspur, Rauchwolken (`SMOKE`/`THERMAL_VENT`/Wrackbrand), Funken (`<30% HP`). Im `performance`-Preset stark reduziert/deaktiviert.
- **Clean `dispose()`**: Bei Arena-/Szenen-Wechsel alle Geometrien, Materialien, `CanvasTexture`s, Instanced-Buffer & RenderTargets explizit freigeben.

## 3. PROCEDURAL `textureAtlas.js` (`128px`–`512px` `<canvas>`)
- **Kachelbare Tile-Texturen**: Beton/Stahl, `LOW_WALL`, `HIGH_WALL`, `BREACH_WALL` (Riss-Overlay), `BUSH`, `MUD`, `ICE`, `EMBRASURE`, `CRATE`, `EXTRACTION`, `START_ZONE`, `HEX`-Schildmuster. Im `high`/`ultra` zusätzlich prozedurale Normal-/Roughness-Maps.
- **Saison-Paletten (`SEASONS_CONFIG`)**: Beim Arena-Load (0 Laufzeit-Overhead): `SUMMER` (trocken Beton/Sand) | `AUTUMN` (rostrot/ocker `BUSH`) | `WINTER` (Schnee + `25%` offene Fläche als `TILE.ICE`) | `INDUSTRIAL` (dunkles Taktik-Schiefer & Stahl-Grid).
- **Tarn-Lackierungen (`CAMO_SKINS_CATALOG`)**: `DESERT_CAMO`, `ARCTIC_WHITE`, `NIGHT_CARBON`, `GOLD_ACE`, `OBSIDIAN_COMMAND`, `BASTION_CAMO` — prozedural gemischt auf Unit-UV-Kacheln.
- **Veteranen-Sterne & Kampfspuren (`BATTLE_SCARS`)**: Rang 0 (sauber) | Rang 1 (`1` Leucht-Stern, leichter Ruß/Kratzer) | Rang 2 (`2` Sterne, gold-glühende Visier-Umrandung, Kerben) | Rang 3 (`3` Sterne, Veteranen-Streifen auf Turm/Schulter).
- **Prozedurales `SQUAD_EMBLEM` (`12` Formen x `8` Symbole + `2` Farben)**: Auf Panzer-Türme, Schulterplatten & `2v2v2`-Lobby-Banner gebacken.
- **`DYNAMIC_SCORCH_DECALS`**: Schwere Mörser-, `C4`-, `AIRSTRIKE`- & `AMMO_RACK_DETONATION`-Explosionen stempeln Brandkrater (auf `TILE.ICE`/`WINTER`: dunkle Schmelzwasser-Flecken) direkt auf den Boden-Atlas (persistiert bis Match-Ende & im Team-Replay-Kino).
- **Colorblind-Recolor**: Paletten-Wechsel aktualisiert Emissive-Slots, Schild-Tints & Minimap-Symbole ohne Neu-Erstellen der Geometrien.

## 4. LOW-POLY-EINHEITEN, ANIMATIONEN & DROP-IN (`.glb`)
Alle **17 Einheiten** bestehen aus klaren modularen Primitiven + Emissive-Teamfarben (Override via `public/models/<chassisId>.glb`):
- Infanterie (`scout`, `hunter`, `aegis`, `mule`, `engi`, `leech`, `ghost`, `juggernaut`, `mortar`): Oberkörper, Visier-Band, Bein-Pendel-Animation beim Laufen, Rückstoß-Kick beim Feuern, `<30% HP` Funken-Pool. `aegis` trägt kippbaren `110°`-Energieschild; `mule` Heck-Munitions-Container; `juggernaut` massige Schultern + Rotations-Minigun (Spin-Animation).
- `mine_dog`: Tiefes 4-Bein-Chassis mit blinkendem Bauch-Magazin (`3` Minen-LEDs).
- `mole_sapper`: Keilförmiges Panzer-Chassis + rotierender Front-Bohrkegel + `3` gelbe C4-Ladungen auf Rücken; beim `A_BURROW` sinkt Modell ab (`y=-1.2m`), Oberfläche zeigt `1-Draw-Call` Erdbrocken- & Staubspur.
- `spotter_drone` / `interceptor_drone`: Rotor-/Pod-Geometrie auf fixer Schwebehöhe `y=4.0m` mit leichtem Sinus-Bobbing; `interceptor_drone` mit Punkt-Abwehr-Laserstrahl.
- `heavy_mortar_walker`: 2/4-Bein-Läufer mit schwerem Rohr; in `HALTEN` (Deploy) senkt Chassis ab & verankert Stützen.
- `awacs_rover`: 4-Rad-Aufklärer mit rotierender `360°`-Radarschüssel + Sweep-Ring-Effekt.
- `light_apc` / `siege_tank`: Unabhängige Wannen- & Turm-Rotation, Ketten-/Rad-Feedback, Rohrrückstoß; `siege_tank` mit Koax-MG & optionalem `MAG_PULSE_SHIELD`-Ring.
- **`CARGO_DRONE`**: Transport-Quad auf `y=6.0m` (Tiefflug `y=2.5m`) + Fallschirm-Kiste mit `3.0s` Sinkflug & `windVec`-Neigung.
- **`TOW_CABLE` 3D-Linien-Renderer**: Gespannte Leucht-/Stahl-Linie zwischen Zugfahrzeug-Heck und geschlepptem Wrack/Verbündeten.

## 5. STUFENLOSE 3D-BEWEGUNG (`CONTINUOUS_3D_LOCOMOTION`)
- Alle Einheiten bewegen sich völlig stufenlos (`x, y, z` @ 60 FPS) mit Beschleunigung, Bremsen und Drehgeschwindigkeit.
- Das 2D-Quadrat-/Waben-Grid dient ausschließlich als unsichtbares Navigations- (`2D-BFS`) und Bau-Raster.
- Kollision: Radius-aware Zylinder-Grid-Kollision (`CHASSIS_STATS.radius` für Bots vs. Fahrzeuge `0.90–1.35m`), Perimeter-Clamp, Substeps bei hoher Geschwindigkeit/Knockback.

## 6. COMPLETE TILE, HAZARD & NEUTRAL OBJECT MATRIX
### 6.1 Tiles (alle 17 `TILE.*` + `FLOOR`/`CEILING`/`PEDESTAL` + Sonder-Blocker)
| Tile | LOS | Projektil | Begehbar | Mechanik / Konter | Phase |
|---|---|---|---|---|---|
| `TILE.WALL` | blockt | blockt | nein | **Unzerstörbar (`Infinity`)**, Perimeter/Blöcke | P0 |
| `TILE.FLOOR` | frei | frei | ja | Standard-Boden (`SUMMER`/`AUTUMN`/`WINTER`/`INDUSTRIAL`) | P0 |
| `TILE.CEILING` | — | — | — | Ausgeblendet in Top-Down (`T`) / Drohne | P0 |
| `TILE.SILL` | blockt | frei | nein | Unzerstörbar; entsteht als halbe Höhe nach `WINDOW`-Bruch | P0 |
| `TILE.WINDOW` | blockt | blockt | nein | 1. Treffer -> Glas zerbricht (`18–26` Shards) -> halbe `SILL`; Bots sehen durch | P0 |
| `TILE.CRATE` | blockt | blockt | nein | `CLUB`-zerbrechbar; physischer Loot-Drop (`CRATE_LOOT_CONFIG`) | P0 |
| `TILE.LOW_WALL` (~1m) | frei | blockt | nein* | *Überrennbar durch `juggernaut`/`siege_tank` (-> `FLOOR`); Konter: Peek/`SHOTGUN`/`MORTAR`/`ROCKET`/`OVERLOAD`/`AIRSTRIKE` | P0 |
| `TILE.START_ZONE` | frei | frei | ja | Aufstellungszone (`25–30%` Hälfte) | P0 |
| `TILE.EXTRACTION` | frei | frei | ja | Zielpunkt am Gegenrand | P0 |
| `TILE.COLUMN_SPAWN` | frei | frei | nein | Zerstörbar -> wird zu Resupply-Punkt | P0 |
| `TILE.PEDESTAL` | frei | frei | nein | Interaktion via `A_INTERACT` (`2s`) | P0 |
| `TILE.BREACH_WALL` | blockt | blockt | nein | Sollbruchstelle: unempfindlich gg. Handwaffen; sprengbar durch `C4`/`ROCKET`/`OVERLOAD`/`EARTHQUAKE` -> `3m` Bresche + `2s` Staub (`SMOKE`) | P2 |
| `TILE.JAMMER` | frei | frei | nein | `120 HP`; blockt Drohnen-Sensorik in `10m` (max `2`/Sektor); Konter: `AWACS` Sweep / Zerstören | P2 |
| `TILE.MUD` | frei | frei | ja (`0.5–0.65x`) | Option / Starkregen / `SINKHOLE_MUD`; EMP-Kettenblitz-Leiter | P2 |
| `TILE.ICE` | frei | frei | ja (rutschig) | Option / `WINTER` (`25%`) / `BLIZZARD`; Schmelzwasser-Decals | P2 |
| `TILE.HIGH_WALL` (2–3m) | blockt | blockt | nein | Konter: `MORTAR`/Granate/`ROCKET`/Umweg/`MOLE_SAPPER` | P4 |
| `TILE.BUSH` | frei (Tarnung) | frei | ja (langsam) | Concealment; Konter: Flanke/`FLAMETHROWER`/`S_SOUND`/Granate | P4 |
| `TILE.EMBRASURE` | einseitig | einseitig | nein | Schießscharte; Konter: Flanke/Ricochet/`ROCKET` | P4 |
| `TILE.SWITCH` / `TILE.GATE` | `GATE` blockt (zu) | `GATE` blockt (zu) | `GATE` zu=nein | Taktisches Schott per `A_INTERACT`; Anker-Freigabe gilt für gekoppelte Cluster | P4 |
| *Sonder:* `INVULNERABLE_GATE` | blockt | blockt | nein | Missions-Tor (`BUNKER_BREACH`), nur untergrabbar | P4 |
| *Sonder:* `WATER`/Säure-Graben / `CORE_WALL` | frei / blockt | frei / blockt | nein | Blockiert `MOLE_SAPPER` `A_BURROW` unterirdisch | P2 |

### 6.2 Hazards (`items.js` / `worldRenderer.js`)
`MINE_PROX` | `MINE_C4` | `MINE_ACID` | `MINE_GLUE` | `MINE_SMOKE` | `ROLLING_MINE` | `ACID_PUDDLE` | `ALARM` | `CHARGE_PAD` (taut auch `BLIZZARD`-Eis auf) | `TIMING_LASER` | `FLICKER_FOG` (Option) | `ACID_FLASK` | `GLUE_TRAP` | `SMOKE` (`6m`, `5s`, `windVec`-Drift).

### 6.3 Neutrale Objekte, Hardpoints & Missions-Ziele
- `AUTO_TURRET` (`180 HP`, 360°, hackbar) | `ROGUE_TANK` (Patrouillen-Loop, unhackbar) | `EMP_PYLON` (`20s` CD, `10m` EMP, hackbar) | `NEUTRAL_SPAWN` (Archetyp-Pool + Power-Budget + Trigger) | `FORWARD_RELAY` (Mittel-Relais, `3.0s` Capture, Depot auf XXL) | `NEUTRAL_HARDPOINTS` (`2–4` Bunker auf `160–200` XXL: Sensor-Turm / Schwere Mörser-Batterie / Schild-Generator, `4.0s` Capture, Ego-bemannbar).
- Missions-Ziele: `VIP_CELL` | `SHIELD_GENERATOR_NODE` (`250 HP` / `3s` Sprengsatz) | `CONVOY_WAYPOINTS` | `TRIANGULATION_RELAYS` (`Alpha`/`Beta`/`Gamma`) | `DATA_MODULE` (Blackbox-Drop) | `ENERGY_NODES` (3x `DEFUSE_PROTOCOL`).

## 7. `Voxel-DDA` LOS, BALLISTIK & SCHILD-SCHNITT
- **Vorfilter**: Distanz- + Sichtkegel-Check vor jedem DDA-Check (`>85%` Ersparnis).
- **Abbruch**: Erster LOS-/Projektil-Blocker beendet Strahl (Durchgang durch `BUSH`, `SILL` für Projektile, `EMBRASURE` einseitig).
- **`WINDOW`-Shatter**: 1. Treffer sprengt Glas (`18–26` Shards), halbe `SILL` bleibt bestehen.
- **`DOME_SHIELD` Kugel-Schnitt**: Rein mathematischer Strahl-Kugel-Schnitt (`distanceToCenter <= 4.0m`), **0 Mesh-Raycasts**. Blockt beidseitig (außer `RAILGUN` mit `50%` Durchschlag); innerer Projektor-Kern (`50 HP`) zerstörbar.
- **`Aegis`-110°-Frontkegel**: Normal/Forward-Dot-Product-Check (`cos(55°)`), Funken + `aegis_deflect`; Seite/Rücken = voller Schaden.
- **`3x Ricochet` + Preview + Self-Hit**: Reflexion an `WALL`/`HIGH_WALL`/`LOW_WALL` bis `bounces=3`; Vorschau-Linie in Ego; ab `bounces>=1` Self-Hit aktiv.

## 8. ARENA-QUELLEN, BIENENWABE, SEKTOREN & XXL
- **Kuratierte Maps (`arenaRegistry.js`)**: `Bunker-Hof`, `Brückenkopf`, `Panzer-Ebene`, `Fabrikhalle`, **`FIRING_RANGE` (`30x30`)**, **`BOOTCAMP_ARENAS` (`bootcamp_01..10`)**, plus Custom Maps (`.arena.json`).
- **Generator (`mazeGenerator.js`)**:
  - `generateArena({mode, seed, size, startEdge, extractionFixed, layout})`:
    - `semi` (Default): Perimeter; `3–5` nicht-überlappende Blöcke (`5x5..10x10`, nicht am Startrand); `10–15` `LOW_WALL`; Extraktion am Gegenrand; `2–3` `COLUMN_SPAWN`.
    - `open`: Perimeter + Cover-Cluster (Fahrzeuge/Sniper).
    - `rooms`: Räume `10x10..15x15` mit breiten Durchgängen (keine Fahrzeuge).
    - `hex` (Bienenwabe): Unzerstörbare Außenmauer als regelmäßiges Sechseck **auf dem 2D-Quadrat-Grid** (keine toten Ecken; `16x16` Chunks/`Voxel-DDA`/`2D-BFS` unverändert).
    - Return: `{grid, startZone, extractionPoint, coverTiles, columnSpawns, tacticalGates, seed}`.
  - `generateTrainingArena({focus, seed, playerSquad, difficulty})` -> 6 Templates (`01` §10).
- **Tiefe Aufstellungszonen**: Vordere `25–30%` der eigenen Hälfte (Spawn-Mindestabstand gegen Verkantung). In `2v2`/`2v2v2` halbiert in `WING_LEFT` / `WING_RIGHT` an `2` bzw. `3` Waben-Kanten (`TEAM_BLUE`/`TEAM_RED`/`TEAM_GOLD`).
- **Geteilte Arena-Hälften (`.sector.json`)**: Eigene Deckungen/Fallen + feste neutrale Mittelzone ("Niemandsland", `12–16m`, unbebaubar) + Merge-Hash-Check.
- **XXL (`160x160`–`200x200`)**: Chunk-Culling aktiv + hierarchische `16x16`-Sektor-BFS (`04` §5).

## 9. `environmentSystem.js` — TAGESZEIT, WETTER, `windVec` & EVENTS
- **3-Stufen-Licht-Rig + `THREE.FogExp2`**: `HemisphereLight` + `DirectionalLight` (Mond/Sonne) + `AmbientLight`; Interpolation alle **`0.5s`**.
- **Tageszeit-Uhr (`00:00..24:00`)**: Presets `STATIC`/`REALTIME`/`TACTICAL_CYCLE (60x)`/`EXPEDITION_CYCLE (96x)`/`TIMELAPSE_MATCH_CLOCK` (bis `06:00`). Phasen-Werte -> `01` §9.
- **Nacht-Licht**: Scheinwerfer als günstige Emissive-Kegel (`25m` Sicht / `60m` sichtbar; aus = `10m`); `FLARE_GRENADE`/`ILLUMINATION_MORTAR` spawnen lokale Helligkeits-Zonen (ohne Shadow-Maps). `DAZZLE_BLIND` (`2s`, `-20%` Präzision); `MUZZLE_FLASH_REVEAL` (`2.5s` Ping ohne `SILENCER_MOD`).
- **`windVec`-Physik**: Globaler Windvektor (Kompass-Pfeil im HUD; statisch oder dynamisch drehend). Treibt `SMOKE`/`SMOKE_GRENADE`/`MINE_SMOKE` (`pos += windVec * dt`); Fallschirm-Abdrift (`CARGO_DRONE`, `ILLUMINATION_MORTAR`, `1–2m` leicht / `8–12m` Sturm); Drohnen-Gegenwind `-25%` / Rückenwind `+20%`.
- **Regen/Extremwetter**: Regen-Übergang `FLOOR -> MUD` (Starkregen), Säure-Neutralisation (`2s`), Minen-Blindgänger (`20%`/`10%` alle `10s`), EMP-Kettenblitz (`3m`, max `2`), Schilde `-20%` Dauer. `DENSE_FOG`/`SANDSTORM`/`BLIZZARD`/`ION_STORM` -> `FogExp2`-Farbe/Dichte + Partikel-Pool.
- **Air Events (`5`)**: `T-6.0s` (Sound + Boden-Schatten + Schneise Minimap/`TAB`), `T-2.0s` (Zielkreis/Fallschirm), `T=0s` (Einschlag/Landung).
- **Ground Events (`4`)**: `T-4.0s` Boden-Warnindikator -> `EARTHQUAKE` (Kamera-Shake * `screenShakeScale`, Wand-Schaden, Minen), `THERMAL_VENT`, `GROUND_SURGE` (expandierender Ring `0->45m`), `SINKHOLE_MUD` (temporäres `MUD`-Tile-Overlay `25s`).

## 10. SPECIAL 3D VIEWS & CAMERAS
- **Live-3D-Hangar (Ebene 1)**: Zeigt aktives Squad, Tarn-Skins, `SQUAD_EMBLEM`, Veteranen-Sterne, `TROPHY_CABINET` (12 leuchtende Hologramm-Exponate im Hintergrund; ab Rang 8 animiertes Holo-Podest, Rang 10 `APEX_COMMANDER`-Holo).
- **`POST_MATCH_MVP` Podium**: Beleuchtetes 3D-Podium (`mvp_spotlight_hum`) mit den 3 Top-Bots (`KRIEGSHELD`, `RETTER DES TAGES`, `EISERNER KERN`) samt Kill-Sternen & Kampfspuren.
- **`HANGAR_PHOTO_MODE` (`[KAMERA / SHOWCASE]`)**: Blendet HUD aus, freie Orbit-/Zoom-Kamera, Kulissen-Umschalter (`Hangar` | `Nacht` | `Schnee` | `Abendstunde`), speichert sauberes PNG (`shutter_snap`).
- **`SPECTATOR_DIRECTOR` (`director_cam_whoosh`)**: 3 Kamera-Modi: `AUTO_ACTION_DIRECTOR` (weicher Schwenk auf Explosion/Mole-Auftauchen/Overdrive/Kernbergung) | `FREE_DRONE_CAM` (`WASD`+Maus + X-Ray aller 3 Teams) | `PLAYER_EGO_FOLLOW` (Live-Schulterblick inkl. Possession).
- **`REPLAY_LASER_PING`**: Im pausierten Koop-/All-Hands-Replay projiziert Mausklick farbigen 3D-Laserstrahl + Zielkreis (`replay_laser_ping`) für alle synchronisierten Teilnehmer.
- **Top-Down-Snippet (`T`, Legacy `V`)**: Hebt Kamera `14–18m` über aktive Einheit, blendet `CEILING` aus, zeigt Bot-Marker (`WASD` bleibt aktiv).
