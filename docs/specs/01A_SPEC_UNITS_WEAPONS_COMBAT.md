# 01A_SPEC_UNITS_WEAPONS_COMBAT.md — EINHEITEN, WAFFEN, ITEMS, PHASE-4-CONFIGS & UPGRADES
# TACTICAL WARFARE P5a IST / Zero-Loss Spec
# Status: AUTORITATIV | Tags: [IMPLEMENTED v1.6/v1.7-P1..P4/b4391ac/v1.9-p2a/p2b/P5a] · [PLANNED P5/P7] · [DEFERRED P6/P8] · [NON-GOAL]
# OWNS_FILES: src/config/weaponsRegistry.js, src/config/unitsConfig.js, src/config/uiAudioConfig.js (P4 combat configs), src/config/balanceConfig.js
# EXPORTS_SOT: FLOORS, ELEVATION_EXCEPTIONS, PERF_CONFIG, DIFFICULTY, POWER_BRACKETS, POWER_SCORE_WEIGHTS, CRATE_LOOT_CONFIG, RADAR_WEIGHTS, ARENA_SCALING, CHASSIS_STATS, STARTER_BOTS, STARTER_UNLOCKED_UNITS, TEST_STARTING_SCRAP, VIP_UNIT_STATS, ELITE_ANKER, WEAPONS_REGISTRY, WEAPON_IDS, WEAPON_UPGRADE_CONFIG, WEAPON_UPGRADE_RULES, CORE_ITEMS, MINES_CATALOG, GADGETS_CATALOG, CARGO_DRONE_CONFIG, BLACK_MARKET_PROTOTYPES_CATALOG, CHASSIS_SPECIALIZATIONS, COMMAND_UPGRADES, CAMO_SKINS_CATALOG, WRECK_DECAY_CONFIG, OVERHEAT_CONFIG, ARMOR_CONFIG, HITZONE_CONFIG, AEGIS_SHIELD_CONFIG, DOME_SHIELD_CONFIG, TIME_ZONE_CONFIG, SMOKE_CONFIG, ACID_CONFIG, AIM_DELAY_BY_WEAPON, SUPPRESSION_CONFIG, PEEK_CONFIG, TERRAIN_MOD_CONFIG, WEAPON_RANGE_CONFIG, WEAPON_HUD_RULES, WEAPON_DESC_TEMPLATE, SOLAR_HARVESTER_CONFIG, OVERCHARGED_CAPACITOR_CONFIG, MORTAR_BALLISTICS_CONFIG, EPILEPSY_SAFETY_CONFIG, MUZZLE_FLASH_CONFIG, COMBAT_FEEDBACK_CONFIG, HOME_ZONE_CONFIG, AI_AUTOFIRE_CONFIG, CROWD_SEPARATION_CONFIG, ENGAGEMENT_RANGE_CONFIG, UPLINK_COOLDOWN_SEC, TAB_VISOR_CONFIG, COVER_PROTECTION_CONFIG, MED_PAD_CONFIG, AI_PICKUP_CONFIG, UI_THROTTLE_CONFIG, ANTI_AUTOBATTLER_CONFIG
# INVARIANTS: 0 Magic Numbers außerhalb src/config/ | 17 Chassis | 20 Waffen | 6 Black-Market-Mods | FLOORS=1 | E4/F8/K1/J2=[NON-GOAL] | Testmodus Cap=200x200
# TESTS: tests/configIntegrity.test.js, tests/voxelDdaWeapons.test.js, tests/muzzleOrigins.test.js, tests/sapperWreckGadgets.test.js, tests/phase4VisualFeedback.test.js, tests/phase5aCorePacingAndFlow.test.js

## 1. GLOBAL, PERFORMANCE, POWER-SCORE & LOOT CONSTANTS (`[IMPLEMENTED v1.6]`)
- `FLOORS=1` | `ELEVATION_EXCEPTIONS`: `spotter_drone=4.0m`; `interceptor_drone=4.0m`; `cargo_drone=6.0m`; `cargo_drone_low=2.5m` (Spieler-Drohne manuell `DRONE_MIN_Y=3.0m .. DRONE_MAX_Y=50.0m`, `DRONE_BORDER_MARGIN=8.0m` in `playerController.js`).
- `PERF_CONFIG`: `staggerGroups=4`; `maxBotsPerGroup=25`; `aiTickSec=0.2`; `hysteresisSec=0.6`; `workerThreshold=30`; `clusterEvalSec=1.0`; `skyLerpSec=0.5`; `chunkSize=16`; `replaySampleSec=0.25`; `maxSavedReplays=10`; `maxBattleLogs=100`; `maxStatsRunsPerBot=100`; `maxRosterBots=25`; `maxSavedClusters=10`; `aimDelayRange=[0.6,0.9]s`; `stuckTimerSec=0.8`; `lowHpSparksRatio=0.30`; `lowAmmoPistolDmg=5`; `lowAmmoPistolCd=2.0s`; `mgVoiceCap=4`; `audioTrimThreshold=0.02`; `threatDecaySec=3.0`; `devModeRefreshHz=4`; `maxFrameDtSec=0.1`; `fixedTickHz=60`; `fixedDtSec=1/60`; `maxSubSteps=4`; `interpolationBufferMs=50`; `cullDistByPreset={performance:60, low:60, standard:70, high:75, ultra:95}`.
- `DIFFICULTY`: `easy=0.85` | `normal=1.0` | `hard=1.25` (skaliert Gegner-HP/Schaden).
- `POWER_SCORE_FORMULA`: `chassisBaseCost + weaponUpgradeLv * 40 + moduleCost + chipCost * 15` (`POWER_SCORE_WEIGHTS`: `weaponUpgradeFactor=40`, `chipCostFactor=15`; Fahrzeuge belegen Multi-Slots; `[PLANNED P7]` zzgl. `botUpgrades` bis max `+200 PS/Bot`, Boss ausgeschlossen).
- `POWER_BRACKETS`: `BRONZE=[0,500]` | `SILBER=[501,1200]` | `GOLD=[1201,2500]` | `HEAVY=[2501,Infinity]`.
- `CRATE_LOOT_CONFIG`: `ammo=0.50` (`x2` if `<25%` ammo) | `medkit=0.30` (`x2` if `<35%` HP) | `shield=0.20` (`x1.5` if `0` shield).
- `RADAR_WEIGHTS`: `impact=0.35` | `robustness=0.30` | `efficiency=0.20` | `reliability=0.15` (user-editable).
- `ARENA_SCALING`: `solo_std=50x50,8x8,3-5 Slots,2 Kolonnen,1 Ziel,0-1 Resupply,3 Cluster` | `solo_large=80x80,8x8,4-6 Slots,4-5 Kolonnen(Elite-Anker),2-3 Ziele,1-2 Resupply,5 Cluster` | `squad_vs_squad=60x60,8x8,3-6 Slots,0 Kolonnen,1 Ziel,0 Resupply,3 Cluster` | `mass_warfare=90x90..120x120,12x12,15-50 Slots,0 Kolonnen,1 Ziel,2-3 Resupply,10 Cluster` | `testarena=20x20..40x40,4x4..12x12,1-8 Slots,konf,5 Cluster` | `firing_range=30x30` | `xxl=160x160..200x200` (bis `10` Cluster) | **`test_mode` (`[IMPLEMENTED v1.7-P2]`): `50x50..200x200`-Cap** *(historisch `v1.5` bis `400x400`, in P2 in `modeManager.js` & `ui.js` auf `200x200` begrenzt)*.

## 2. MASTER UNIT CATALOG (`CHASSIS_STATS` — ALLE 17 EINHEITEN, `[IMPLEMENTED v1.6/b4391ac/P5a]`)
`radius` in m; `grid` = Cluster-Raster-Footprint; `baseCost` = Power-Score-Basiswert. **HP-Spalte `[IMPLEMENTED P5a]`:** uniformer `+50%` TTK-Uplift (`CARGO_DRONE_CONFIG.hp = 60` unverändert); historische Basis-HP bleiben in Klammern als `[SUPERSEDED by P5a]` erhalten.

| # | ID | Name | Klasse | Slots | Grid | Radius | HP (`[SUPERSEDED]` Basis) | Speed | Sicht | Standard-Waffe(n) | Unlock / Scrap | baseCost | Fähigkeit / Besonderheit | shortDesc | proTip |
|---:|---|---|---|---:|---|---:|---:|---:|---:|---|---|---:|---|---|---|
| 1 | `scout` | Scout | Bot | 1 | 1x1 | 0.45 | `90` *(60)* | 1.30x | 25m | `PISTOL`/`SMG` | Start / `0` | 60 | Markieren (`5s`); hackt Turret (`3.5s`); `SENSOR_PYLON` | Schneller Aufklärer mit Markierungs-Optik. | Meide offene Engpässe und flankiere Scharfschützen oder Aegis-Schilde. |
| 2 | `hunter` | Hunter | Bot | 1 | 1x1 | 0.50 | `150` *(100)* | 1.00x | 20m | `BURST_RIFLE` | Start / `0` | 85 | Präzisionsschuss (`10s` CD) | Vielseitiger Allround-Schütze mit 3er-Salve. | Nutze LOW_WALL-Deckung und Peeken gegen schwerere Ziele. |
| 3 | `aegis` | Aegis | Bot | 1 | 1x1 | 0.60 | `225` *(150)* | 0.70x | 15m | `SMG`/Schild-Bash | Start / `0` | 95 | `A_SHIELD` (`3s`, `10s` CD, `110°`-Frontkegel = mobile `EMBRASURE`) | Schwerer Schildträger für die Frontlinie. | Stelle Hunter oder Ghost direkt hinter den Schild, sie schießen sicher hindurch. |
| 4 | `mule` | Mule-Bot | Bot | 1 | 1x1 | 0.55 | `120` *(80)* | 1.10x | 16m | `PISTOL`/keine | Start / `0` | 70 | `A_RESUPPLY_ALLY` (`+100%` Reserve, `2s`); `A_RECOVER_CORE`; `TOW_CABLE` | Mobiles Munitions- und Bergungs-Depot. | Halte ihn hinter Deckung; mit >60% Restmunition droht Ammo-Rack-Explosion. |
| 5 | `mortar` | Mortar | Bot | 1 | 1x1 | 0.55 | `120` *(80)* | 0.80x | 18m | `MORTAR` | T1 / `200` | 100 | Indirekter Bogen über Deckung/`HIGH_WALL` *(2-beinig bleibt fix)* | Indirekter Artillerie-Bot gegen Deckungen. | Kombiniere mit Spotter-Drone oder Scout-Markierung für präzise Treffer. |
| 6 | `mine_dog` | Minen-Hund | Bot | 1 | 1x1 | 0.40 | `60` *(40)* | 1.40x | 15m | keine/`PISTOL` | T1 / `200` | 65 | `A_PLACE_MINE` (`3` Minen; kein `A_MINE`!); Jäger-Paket `+20%` Speed (`1.7x`) | Flinker Minenleger mit 3 Bauch-Minen. | Markiere Ziele mit Spotter-Drone, damit der Minen-Hund schneller anstürmt. |
| 7 | `engi` | Techniker | Bot | 1 | 1x1 | 0.50 | `128` *(85)* | 1.00x | 18m | `PISTOL`/`SMG` | T2 / `350` | 90 | Baut `LOW_WALL`/Turret; `A_HEAL` (`+30%`, `2s`); entschärft Minen & C4 (`2.5s`); hackt Turret; `A_RECOVER_CORE` | Pionier für Reparatur, Bau, Hack und Entschärfung. | Mit `A_TOW_OR_ESCORT` hält er deinen Siege-Tank dauerhaft am Leben. |
| 8 | `leech` | Squad-Leech | Bot | 1 | 1x1 | 0.48 | `105` *(70)* | 1.10x | 18m | `EMP`/Klau | T2 / `350` | 95 | Saugt Ammo/Energie; Stun; sabotiert Turret/Relais (`8s`) | Elektronischer Störer gegen Fahrzeuge und Relais. | Nutze ihn bei Regen oder Matsch für EMP-Kettenblitze. |
| 9 | `spotter_drone` | Spotter-Drone | Drohne | 1 | 1x1 | 0.35 | `38` *(25)* | 1.60x | 35m | **`POINT_DEFENSE_LASER`** + Sensor-Pod *(`[IMPLEMENTED b4391ac]`, `unitsConfig.js:276`)* | T2 / `350` | 80 | Schwebt `y=4.0m` über `LOW_WALL`; Auto-`F_MARK`; Funk `40m` | Fliegendes Auge mit großer Funkreichweite. | Halte Abstand zu MG-Nestern und feindlichen `TILE.JAMMER`-Knoten. |
| 10 | `interceptor_drone` | Interceptor-Drone | Drohne | 1 | 1x1 | 0.35 | `53` *(35)* | 1.80x | 30m | `POINT_DEFENSE_LASER` | T2 / `350` | 90 | Schwebt `y=4.0m`; jagt Drohnen; fängt Mörser/Raketen in `8m` | Schnelle Luftabwehr- und Abfang-Drohne. | Schütze teure Panzer-Verbände gegen feindliches Artilleriefeuer. |
| 11 | `ghost` | Ghost (Sniper) | Bot | 1 | 1x1 | 0.45 | `75` *(50)* | 1.15x | 35–48m | `SNIPER_RIFLE`/`RAILGUN` | T2+ / `450` | 120 | Tarnfeld (`>12m` unsichtbar bis Schuss); Glaskanone | Langstrecken-Scharfschütze mit Tarnfeld. | Bleib im `BUSH` und nutze `FLARE`-freie Winkel; im Sandsturm brauchst du `F_MARK`. |
| 12 | `awacs_rover` | AWACS-Rover | Fahrzeug | 2 | 2x1 | 0.90 | `330` *(220)* | 1.15x | 25m | `SMG` | T2+ / `450` | 140 | `45m` 360°-Radar durch Wände/Nebel; Funk `35m`; `Sensor-Sweep` (`20s` CD) | Mobiles Radar- und Führungsfahrzeug. | Perfekter Konter gegen Ghost-Tarnung, Nebel, Nacht und verdeckte Minen. |
| 13 | `juggernaut` | Juggernaut | Bot | 1 | 1x1 | 0.75 | `390` *(260)* | 0.55x | 15m | `MINIGUN`/`FLAMETHROWER` | T3 / `600` | 160 | Basis Frontpanzerung `-25%` (Upgrade `-50%` + `A_OVERLOAD`); überrennt `LOW_WALL`; `WRECK_CLEAR`; `A_GROUND_SLAM` | Gepanzerter Sturmläufer für Durchbrüche. | Im Engpass unaufhaltsam, aber anfällig für Flanken, Mörser und EMP. |
| 14 | `heavy_mortar_walker` | Heavy-Mortar-Walker | Läufer | 2 | 2x1 | 0.90 | `330` *(220)* | 0.60x | 20m | `HEAVY_MORTAR`+`PISTOL` | T3 / `600` | 175 | In `HALTEN` (Deploy): `1.9x–2x` Reichweite & `+25%` Feuerrate auf `F_MARK`; `ILLUMINATION_MORTAR` | Schwere mobile Belagerungs-Artillerie. | Lasse Scouts Ziele per Laser-Designator `2s` markieren für `+25%` Präzision. |
| 15 | `light_apc` | Light-APC | Panzer | 2 | 2x1 | 1.05 | `675` *(450)* | 0.85x | 22m | `AUTO_CANNON`+Rauch | T3+ / `750` | 210 | Rauchwerfer; `TOW_CABLE`; 3-Phasen-Wrack | Schneller Schützenpanzer mit Rauchdecke. | Optimal als Abschlepper und Flanken-Eskorte auf `open`-Karten. |
| 16 | `siege_tank` | Siege-Tank | Panzer | 3 | 2x2 | 1.35 | `1200` *(800)* | 0.65x | 24m | `TANK_CANNON`+`COAX_MG` | T3+ / `950` | 310 | Walzt `LOW_WALL` platt; `WRECK_CLEAR`; `TOW_CABLE`; `A_GROUND_SLAM`; `MAG_PULSE_SHIELD` | Schwerer Kampfpanzer mit hoher Feuerkraft. | Halte einen Techniker oder `MAG_PULSE_SHIELD` gegen `MOLE_SAPPER`-C4 bereit. |
| 17 | `mole_sapper` | Mole-Sapper | Bot | 1 | 1x1 | 0.50 | `113` *(75)* | 1.10x | 16m | `PISTOL`/Bohrer+3xC4 | T2 / `350` | 110 | `A_BURROW` (`18m`/`26m` Overclock, `18s` CD, `1.2s` graben); `A_PLANT_C4`; `A_BURROW_MINE`; `A_SAPPER_DETONATE`; `LOW_PROFILE` (`>=160x160`) | Untergrund-Saboteur mit Bohrkopf und Haft-C4. | Grabe unter `DOME_SHIELD` und Mauern durch, aber meide `SEISMIC_THUMPER`-Radien. |

- **`STARTER_BOTS` (v1.5 IST — 5 Starter)**: `Standard-Scout` (`scout`+`SMG`) | `Salven-Hunter` (`hunter`+`BURST_RIFLE`) | `Schild-Aegis` (`aegis`+`SMG`) | `Nachschub-Mule` (`mule`+`PISTOL`) | `Artillerie-Mortar` (`mortar`+`MORTAR`).
- **`STARTER_UNLOCKED_UNITS` (`[IMPLEMENTED v1.7-P1]`)**: `['scout','hunter','aegis','mule','mortar']` (5 Starter, synchron zu `STARTER_BOTS`).
- **`TEST_STARTING_SCRAP=9999` (`[IMPLEMENTED v1.7-P1]`)**: Greift in `main.js`, `devMode.js` & `settingsModal.js` nur noch bei aktivem `userSettings.gameplay.testerMode` / `testerUnlockAll`; Shop-Käufe in `workshopView.js` sind über `getWorkshopPurchaseGate` an Bootcamp-Stufen bzw. `testerMode` gekoppelt.
- **`VIP_UNIT_STATS`**: `HP=80`, `Slots=0`, unbewaffnet, `Speed=0.95x`, `Radius=0.45m`, reagiert auf `Q`/`E`.
- **`ELITE_ANKER`**: Verstärkter Kommando-`Aegis`/Relais-Bot (`HP=320`, `2.1x` Basis), Drop: Blackbox-Daten-Modul.

## 3. MASTER WEAPONS CATALOG (`weaponsRegistry.js` — 20 WAFFEN, `[IMPLEMENTED v1.6]`)
*14 Kern- + 5 Chassis- + 1 Notfall-Fallback-Waffe. `bounces` standard `0` (`selfHitOnBounce` bei `LASER` `true`). `optRange` = KI-Wert; `maxRange` = Sicherheitsnetz (NICHT verwechseln, `R4`).*

| ID | Name | Slot | DMG | Pellets | Rate(/s) | Ammo/Mag/Res | Opt/Min/Max (m) | Falloff | Proj | Reload/Spin/Burst/Rech | Spread | Bounce/Pierce | Tracer | Loud | Ph | Extras / v1.6 Felder | shortDesc | proTip |
|---|---|---|---:|---:|---:|---|---|---|---|---|---:|---|---|---|---|---|---|---|
| `CLUB` | Schlagstock | Melee | 25 | 1 | 1.5 | 0/Inf/Inf | `2 / 0 / 2.5` | `none` | `hitscan` | `0 / 0 / - / 0` | 0.00 | `0 / no` | `#B0BEC5` | no | 0 | `breaksCrate` | Lautloser Nahkampf-Knüppel. | Ideal zum stillen Öffnen von Kisten in Stealth-Missionen. |
| `PISTOL` | Pistole | Side | 14 | 1 | 3.0 | 1/15/120 | `18 / 0 / 28` | `lin(0.3)` | `hitscan` | `1.4 / 0 / - / 0` | 0.03 | `0 / no` | `#FFE082` | yes | 0 | `backupWeapon` | Zuverlässige Seitenwaffe mit viel Reserve. | Nutze sie gegen geschwächte Ziele, um Hauptmunition zu sparen. |
| `SMG` | Maschinenpistole | Prim | 11 | 1 | 9.0 | 1/30/180 | `16 / 0 / 22` | `lin(0.3)` | `hitscan` | `1.4 / 0 / - / 0` | 0.07 | `0 / no` | `#FFCA28` | yes | 0 | `fullAutoShortRange` | Schnelle Nahkampfwaffe für Scout & Aegis. | Auf Distanz kurz feuern, sonst verliert sie viel Streuung. |
| `BURST_RIFLE` | Salvengewehr | Prim | 18 | 1 | 2.2 | 3/24/144 | `26 / 0 / 36` | `lin(0.3)` | `hitscan` | `1.4 / 0 / 3x0.09s(cd 0.35s) / 0` | 0.03 | `0 / no` | `#4FC3F7` | yes | 0 | `burst3` | Präzises Allround-Gewehr (Hunter). | Optimal für Peek-Angriffe hinter `LOW_WALL`. |
| `MG` | Schweres MG | Prim | 13 | 1 | 11.0 | 1/60/300 | `28 / 0 / 38` | `lin(0.3)` | `hitscan` | `1.4 / 0 / - / 0` | 0.06 | `0 / no` | `#FFA726` | yes | 0 | `suppression`, `voiceCap=4` | Dauerfeuer zur Deckungs-Unterdrückung. | Zwingt gegnerische Schützen in `S_SUPPRESSED`. |
| `LASER` | Lasergewehr | Prim | 22 | 1 | 3.5 | 1/20/100 | `32 / 0 / 40` | `lin(0.3)` | `beam` | `1.4 / 0 / - / 0.8` | 0.01 | `3* / no` | `#00E5FF` | yes | 0 | `ricochet3`, `selfHitOnBounce=true`, `slowRecharge` | Präzise Energiewaffe mit Abprallern. | Nutze `3x Ricochet` gegen Gegner in `EMBRASURE` oder hinter Ecken. |
| `RAILGUN` | Railgun | Heavy | 65 | 1 | 0.7 | 1/4/24 | `42 / 0 / 50` | `lin(0.3)` | `beam` | `1.4 / 0 / - / 0` | 0.005 | `0 / yes` | `#18FFFF` | yes | 0 | `shieldPen:{dome:0.5,aegis:0.25}`, `piercing` | Anti-Panzer- & Schild-Durchschlagswaffe. | Trifft mehrere Bots in Reihe und ignoriert Schilde teilweise. |
| `SHOTGUN` | Schrotflinte | Prim | 8 | 8 | 1.1 | 1/6/36 | `9 / 0 / 14` | `none` | `hitscan` | `1.4 / 0 / - / 0` | 0.14 | `0 / no` | `#FF7043` | yes | 1 | `pelletFalloff=true`, `destroysLowWall` | Burst-Waffe gegen Infanterie & Deckung. | Zerschieße gegnerische `LOW_WALL`, damit Schützen frei stehen. |
| `MORTAR` | Mörser | Heavy | 55 | 1 | 0.4 | 1/3/18 | `35 / 8 / 40` | `none` | `arc(18,g=9.8)` | `1.4 / 0 / - / 0` | 0.08 | `0 / no` | `#FFAB00` | yes | 1 | `indirectArc`, `exp.r=3`, `windDrift=0.25`, `leadTarget`, `visibleArc`, `impactMarker`, `warn=0.5s`, `minFlight=0.8s` | Bogen-Granate über Mauern hinweg. | Markierte Ziele (`F_MARK`) steigern Trefferquote deutlich. |
| `EMP` | EMP-Werfer | Spec | 10 | 1 | 0.8 | 1/6/30 | `22 / 0 / 26` | `none` | `hitscan` | `1.4 / 0 / - / 0` | 0.03 | `0 / no` | `#40C4FF` | yes | 2 | `chain:{r:3,max:2,delay:0.15s}`, `stun3to5s`, `domeImplosion` | Störwaffe gegen Schilde, Drohnen & Fahrzeuge. | In Starkregen oder Matsch trifft ein Schuss bis zu 3 Ziele. |
| `SNIPER_RIFLE` | Scharfschützengewehr | Heavy | 80 | 1 | 0.65 | 1/5/25 | `35 / 0 / 55` | `lin(0.3)` | `hitscan` | `1.4 / 0 / - / 0` | 0.004 | `0 / no` | `#EA80FC` | yes | 2 | `crit:{mult:1.5,minRange:20}` | Fernkampf-Waffe für Ghost (Sniper). | Optik-Upgrades erhöhen Reichweite bis auf `48m` (optRange). |
| `FLAMETHROWER` | Flammenwerfer | Prim | 14 | 1 | 10.0 | 1/40/160 | `8 / 0 / 10` | `none` | `hitscan` | `1.4 / 0 / - / 0` | 0.12 | `0 / no` | `#FF6D00` | yes | 2 | `dot:{dps:14,dur:2s,tick:0.25s}`, `weatherMod.rain:-20%`, `cone` | Kurzstrecken-Flächenwaffe gegen Deckung. | Brennt getarnte Gegner aus `BUSH` und taut Eis-Debuffs auf. |
| `ROCKET_LAUNCHER` | Raketenwerfer | Heavy | 110 | 1 | 0.45 | 1/2/10 | `38 / 0 / 45` | `none` | `fast(35,g=0)` | `1.4 / 0 / - / 0` | 0.02 | `0 / no` | `#FF5252` | yes | 3 | `explosive`, `destroysLowWall`, `destroysBreachWall` | Anti-Panzer- und Breschen-Waffe. | Spar Raketen für Siege-Tanks, Juggernauts und Sollbruchstellen. |
| `MINIGUN` | Minigun | Heavy | 12 | 1 | 16.0 | 1/120/480 | `24 / 0 / 30` | `lin(0.3)` | `hitscan` | `1.4 / 1.0 / - / 0` | 0.08 | `0 / no` | `#FFD54F` | yes | 3 | `spinUp1s`, `movePenalty20` | Rotations-MG des Juggernauts. | Vor Ecken kurz anlaufen lassen, bevor du hervortrittst. |
| `HEAVY_MORTAR` | Schwerer Mörser | Chassis | 85 | 1 | 0.35 | 1/4/20 | `45 / 10 / 50` | `none` | `arc(16,g=9.8)` | `1.4 / 0 / - / 0` | 0.07 | `0 / no` | `#FF9100` | yes | 3 | `deploy:{rangeX:1.9,spdX:1.25,markRate:+25%}`, `exp.r=4`, `windDrift=0.3`, `leadTarget`, `minFlight=1.0s` | Langstrecken-Artillerie des Walkers. | Nur im `HALTEN`-Modus erreicht er maximale Reichweite. |
| `AUTO_CANNON` | Autokanone | Chassis | 28 | 1 | 4.0 | 1/24/120 | `30 / 0 / 38` | `lin(0.3)` | `hitscan` | `1.4 / 0 / - / 0` | 0.03 | `0 / no` | `#FFB74D` | yes | 3 | `lightApcPrimary` | Schnelle Fahrzeug-Kanone. | Stark gegen Infanterie und leicht gepanzerte Drohnen. |
| `TANK_CANNON` | Panzergeschütz | Chassis | 135 | 1 | 0.35 | 1/10/30 | `42 / 0 / 50` | `lin(0.3)` | `hitscan` | `1.4 / 0 / - / 0` | 0.015 | `0 / no` | `#FF3D00` | yes | 3 | `explosive`, `destroysLowWall`, `destroysBreachWall`, `laserDesignatorSynergy` | Hauptgeschütz des Siege-Tanks. | Mit Laser-Designator `+25%` Präzision und `+15m` Reichweite. |
| `COAX_MG` | Koax-MG | Chassis | 11 | 1 | 10.0 | 1/80/400 | `24 / 0 / 30` | `lin(0.3)` | `hitscan` | `1.4 / 0 / - / 0` | 0.06 | `0 / no` | `#FFE082` | yes | 3 | `siegeTankSecondary` | Nahverteidigung gegen Infanterie/Hunde. | Hält Minen-Hunde und `MOLE_SAPPER` fern. |
| `POINT_DEFENSE_LASER` | Punkt-Abwehr-Laser | Chassis | 12 | 1 | 5.0 | 0/Inf/Inf | `14 / 0 / 18` | `lin(0.3)` | `beam` | `0 / 0 / - / 0` | 0.01 | `0 / no` | `#76FF03` | yes | 2 | `interceptsProjectiles8m` | Abfang-Laser der Interceptor- & Spotter-Drone. | Parke die Drohne direkt über deiner Artillerie oder deinen Panzern. |
| `EMERGENCY_PISTOL` | Notfall-Energiepistole | Fallback | 5 | 1 | 0.5 | 0/Inf/Inf | `12 / 0 / 18` | `lin(0.3)` | `hitscan` | `0 / 0 / - / 0` | 0.05 | `0 / no` | `#90A4AE` | no | 0 | `autoFallback:{enabled:true,cooldownSec:2}` | Automatische Reservewaffe ohne Munitionskosten. | Nur zum Selbstschutz bis `Mule-Bot` oder `AMMO_BOX` eintrifft. |

- **`WEAPON_UPGRADE_CONFIG` (Lv 1..5 pro Waffe im Roster)**: `rangeBonusPerLv=0.10` (`sniperMaxRangeCap=48m`, `maxRangeScales=false`); `spreadReductionPerLv=0.12`; `ammoBonusPerLv=0.20`; `damageBonusPerLv=0.10` (`dotScales=true`); `powerScorePerLv=40`; Kosten: `Lv1->2: 80 | 2->3: 150 | 3->4: 260 | 4->5: 400 Scrap`.

## 4. `v1.6` COMBAT- & `v1.7-P4` FEEDBACK-/SAFETY-CONFIGS (`unitsConfig.js` & `uiAudioConfig.js`)
### 4.1 `[IMPLEMENTED v1.6]` Combat & Consistency Configs (`unitsConfig.js` / `balanceConfig.js` §12)
- `OVERHEAT_CONFIG`: `afterSec=4.0`; `lockoutSec=1.5`.
- `ARMOR_CONFIG`: Alle Chassis `{flat:0, percent:0}`, außer `juggernaut={flat:0, percent:0.25, upgradedPercent:0.50}`.
- `HITZONE_CONFIG`: **`enabled=false`** *(Config vorhanden, Runtime `[PLANNED P5c]`, §7.1: ohne `arms`, `relY`/`hitHeight` + `back 1.25x`)*; `head=1.5`; `torso=1.0`; `legs=0.75`.
- `WEAPON_UPGRADE_RULES`: `optRangePerLv=0.10`; `maxRangeScales=false`; `spreadPerLv=-0.12`; `magPerLv=0.20`; `dmgPerLv=0.10`; `dotScales=true`.
- `AEGIS_SHIELD_CONFIG`: `arcDeg=110`; `heightMin=0`; `heightMax=2.2`.
- `DOME_SHIELD_CONFIG` (`[IMPLEMENTED P5a]`): `hp=300`; `coreHp=50`; `coreRadius=0.5`; `radius=4.0`; `durationSec=8.0` (`rainDurationSec=6.0`, `5.0/4.0` `[SUPERSEDED by P5a]`); `oneWayAlliedOut=true`; `rainEnergyDrainMult=1.5`; `empDamageMult=2.0`; `rainPulseMaxHz=0.85`; `aiRetreatHpRatio=0.50`; `aiRetreatMaxDistM=15.0`; `aiMaxBotsPerDome=4`; `colorTiers={healthyAlly:'#00E5FF', healthyEnemy:'#FF5252', amber:'#FFB300', critical:'#FF1744', amberRatio:0.50, criticalRatio:0.25}`.
- `TIME_ZONE_CONFIG`: `enemySpeed=0.5`; `projectileSpeed=0.5`.
- `SMOKE_CONFIG` (`[IMPLEMENTED P5a]`): `radius=6`; `durationSec=5`; `windDriftFactor=0.3`; `losBlockDurationSec=7.0`; `blocksAiLos=true`; `pointBlankSightM=1.5`.
- `ACID_CONFIG`: `durationSec=5`; `rainNeutralizeSec=2`.
- `AIM_DELAY_BY_WEAPON`: `sniper=1.2`; `railgun=1.0`; `mg=0.7`; `smg=0.4`; `default=0.75` (Sek.).
- `SUPPRESSION_CONFIG`: `minShots=3`; `windowSec=1.0`.
- `PEEK_CONFIG`: `durationSec=1.5`; `cooldownSec=2.5`.
- `TERRAIN_MOD_CONFIG`: `mud.speed=0.65`; `ice.slipFactor=1.0`.
- `WEAPON_RANGE_CONFIG`: `defaultFalloffMin=0.3`; `meleeHardCap=2.5`; **`applyToBots=true`** `[IMPLEMENTED P5a]` *(früher `false` `[SUPERSEDED by P5a]`)*; `applyToHitscan=true`; `applyToProjectile=true`; `applyToExplosive=true`; `falloffCurve='linear'`; `showInCodex=true`; `showInDevOverlay=true`.
- `WEAPON_HUD_RULES`: `hudColorEqualsTracer=true` | `WEAPON_DESC_TEMPLATE='Optimal {optRange} m, max {maxRange} m'`.
- `SOLAR_HARVESTER_CONFIG`: `dayStart='07:00'`; `dayEnd='18:00'`; `dayRegenHp=2`; `dayEnergyBonus=0.15`; `nightRegenHp=1`.
- `OVERCHARGED_CAPACITOR_CONFIG`: `fireRateBonus=0.20`; `overheatAfterSec=4.0`; `lockoutSec=1.5`.
- `MORTAR_BALLISTICS_CONFIG`: `gravity=9.8`; `windDriftDefault=0.25`; `impactWarnSec=1.2` *(früher `0.5` `[SUPERSEDED by v1.9-p1c]`)*; `minFlightSecDefault=0.8`; `arcPeakClamp=20.0`.
- **`[IMPLEMENTED v1.9-p2a]` `#23` Mörser-Arenabegrenzung & `#24` Auto-Reload:** `computeMortarArc()` / `fireMortarShot()` begrenzen Spieler-Zielkreise strikt ins spielbare Arena-Innere (`isPointInsidePlayableArena`, `clampMortarTargetToArena`, `getMortarSurfaceY`: Boden `y=0`, Hausdächer `TILE.CEILING`/`ceilingMask` `y=3.0`; kein Zielen über Außenwand/in die Luft; Wind-Drift ebenfalls geklammert). Leeres Magazin mit `reserve > 0` startet **sofort** Auto-Reload für **Spieler und alle KI-Bots (inkl. `scout`)** (`maybeAutoReload` + sofortiger Trigger in `fireWeapon`/`botManager.js`, `weapon_reload_start`/`weapon_reload_done` nur für Spieler); manuelles `[R]` und `EMERGENCY_PISTOL`-Fallback (`0/0`) bleiben unverändert erhalten.

### 4.2 `[IMPLEMENTED v1.7-P4]` Phase-4 Safety & Combat-Feedback Configs (`src/config/uiAudioConfig.js`, re-exportiert via `balanceConfig.js`)
- **`EPILEPSY_SAFETY_CONFIG`**: `maxFlashSec=0.1`; `maxPulseHz=1`; `maxLampFlickerRadPerSec=4`; `maxLedBlinkHz=1`.
- **`MUZZLE_FLASH_CONFIG` (`A6`)**: `defaultDurationSec=0.06`; `maxDurationSec=0.08`; `epilepsyCapSec=0.1`; `scaleByWeaponClass={default:1, pistol:0.75, smg:0.85, rifle:1, shotgun:1.25, sniper:1.15, railgun:1.35, cannon:1.65, mortar:1.55, minigun:1.1}`.
- **`COMBAT_FEEDBACK_CONFIG` (`B1–B4`)**: `hitFlashDurationSec=0.1`; `hitMarkerDurationSec=0.18`; `lowHpThreshold=0.3`; `lowAmmoThreshold=0.25`; `directionIndicatorSec=0.85`; `maxCrosshairPulseHz=1`; `screenShakeCap=0.22`; `hitMarkerColors={hit:'#ff3b5c', out_of_range:'#ffc400', shield:'#00d8ff', crit:'#ffd600', miss:'#ffffff'}`.

## 5. ITEMS, MINEN, GADGETS, SEISMISCHE KONTER & LUFTPOST (`[IMPLEMENTED v1.6]`)
- **Core Items**: `MEDKIT` (`+30% HP`) | `AMMO_BOX` (`+50% Reserve`) | `SHIELD_WEAK` (`1 Hit`) | `SHIELD_STRONG` (`3 Hits`) | `FRAG_GRENADE` (`30 DMG`, `3m`, Bogen) | `REPAIR_KIT` (`+30% HP`, `2s` Kanal) | `UPLINK_BOOSTER` (`0.5s` Switch, `10s`) | `PORTABLE_SHIELD` (`2m` breit, `10s`) | `DECOY` (Holo-Bot `5s`) | `TIME_SLOW` (`4m`, `5s`, `-50%` Gegner/Projektile) | `TIME_SPEED` (`4m`, `5s`, `+30%` eigene Bots/Rate) | `TIME_STOP` (`1.5m`, `2.5s`, Freeze bricht bei Treffer) | `SMOKE_GRENADE` (`6m`, `5s` LOS-Block, windDrift) | `ACID_FLASK` (`3 DMG/s`, `5s`, durch Regen in `2s` neutralisiert) | `GLUE_TRAP` (`50% Slow`, `4s`).
- **Minen**: `MINE_PROX` (`40 DMG`, `2m`, P1) | `MINE_C4` (`60 DMG`, `3m`, Auslöser, P1; `BREACH_WALL`) | `MINE_ACID` (`3 DMG/s`, `5s`, `1.5m`, P2) | `MINE_GLUE` (`50% Slow`, `4s`, P2) | `MINE_SMOKE` (`6m`, `5s`, P4) | `ROLLING_MINE` (autonom -> setzt sich fest, aufnehmbar, regen-immun, P2).

| Kategorie | ID | Scrap | Parameter | Geeignete Klassen | shortDesc | proTip |
|---|---|---:|---|---|---|---|
| Gadget | `DOME_SHIELD` | 250 | `r=4.0m`, `5.0s` (`4.0s` Starkregen), `300 HP`, Kern `50 HP` | `aegis`,`engi`,`mule` | Wirft eine beidseitig blockende Schild-Kuppel. | Schütze den inneren Generator-Kern vor Nahkämpfern und EMP. |
| Gadget | `SENSOR_PYLON` | 150 | `50 HP`, max `2`/Unit, `20m` Radar, `8m` Minen/Seismik | `scout`,`engi` | Absetzbarer Aufklärungs- und Seismik-Pfosten. | Platziere ihn an Engpässen gegen `MOLE_SAPPER` und Minen. |
| Gadget | `REPAIR_NANITES` | 150 | Einmalig bei `<25% HP` -> `+20% HP` | Infanterie/Läufer | Automatischer Notfall-Reparatur-Boost. | Stark für Glaskanonen oder wertvolle 3-Sterne-Veteranen. |
| Gadget | `UPLINK_BOOSTER` | 150 | Switch `0.5s` für `10.0s` | Alle | Beschleunigt Possession-Wechsel drastisch. | Perfekt für schnelle Flanken-Uplinks mitten im Gefecht. |
| Gadget | `BOOBY_TRAP_WRECK` | 20 | `2.0s` legen, `120 DMG` bei Bergung | `mole_sapper`,`scout` | Versteckte Sprengfalle an zerstörten Wracks. | Bestraft feindliche Techniker beim Ausschlachten von Veteranen. |
| Nacht | `FLARE_GRENADE` | 15 | `18m` Radius, `15.0s`, kontert Nacht/`Ghost` | Alle | Wurf-Leuchtkugel gegen Dunkelheit und Tarnung. | Blendet Träger von `NIGHT_OPTICS` beim Direktblick (`2s -20%`). |
| Nacht | `ILLUMINATION_MORTAR` | 25 | `65m` Range, `30m` Licht, `20.0s`, windDrift | `heavy_mortar_walker` | Fallschirm-Leuchtgranate für große Karten. | Berechne `windVec`-Abdrift vor dem Abschuss ein. |
| Nacht | `NIGHT_OPTICS` | 30 | Nachtmalus `-40%` -> `-20%` (`DAZZLE_BLIND` anfällig) | `ghost`,`hunter`,`scout` | Verbessert Nachtsicht ohne Scheinwerfer. | Kombiniere mit Schleichfahrt (`STEALTH_DARK`) für Hinterhalte. |
| Nacht | `SILENCER_MOD` | 20 | Unterdrückt `MUZZLE_FLASH_REVEAL` (`2.5s`) | Alle Handfeuerwaffen | Verhindert Radar-Entdeckung durch Mündungsfeuer. | Pflicht-Modifikation für Nacht-Einsätze wie *Operation Blackout*. |
| Nacht | `DECOY_BEACON` | 25 | `20.0s`, simuliert `4er`-Trupp + Schüsse | Alle | Täuschsender für gegnerische Minimap & Radar. | Lockt Gegner weg von `FORWARD_RELAY` oder Sabotage-Zielen. |
| Seismik | `SEISMIC_THUMPER` | 25 | `15m` Radius, `25.0s`, `Forced Surface`+`1.5s STUN` | Gadget / Sektor-Falle | Schockwellen-Pfahl gegen grabende Saboteure. | Vor jedem `Siege-Tank`-Nest oder Energie-Knoten aufstellen. |
| Seismik | `DEPTH_CHARGE_GRENADE` | 20 | `15 DMG` oben / `110 DMG` unterirdisch + Auftauchen | `engi`,`aegis`,`heavy_mortar_walker` | Seismische Granate gegen Tunnel-Staubspuren. | Auf die sichtbare Erdbrocken-Spur werfen, nicht auf den Bohrer warten. |
| Seismik | `MAG_PULSE_SHIELD` | 35 | `20s` CD, sprengt haftendes C4 `3m` weg | `siege_tank`,`AUTO_TURRET` | Magnetischer Abstreifer für haftende C4-Bomben. | Zünden, sobald `c4_beep_fast` ertönt. |
| Logistik | `TOW_CABLE` | 0 | `5m` Latch, `-25%` Speed, kein Sprint | `light_apc`,`siege_tank`,`mule` | Magnet-Abschleppseil für Wracks/Lahmgelegte. | Ziehe lahmgelegte Veteranen hinter Deckung oder zum Relais. |
| Kommando | `RECON_SWEEP` | 60E | `25m` Korridor, `3.0s` Überflug, `5.0s` Reveal | `TAB`-Visier | Luftaufklärungs-Scan über einen Kartenstreifen. | Deckt keine eingegrabenen `MOLE_SAPPER` auf; Gegner hört Jet. |
| Luftpost | `AMMO_CRATE` | 20 (+45E) | `100%` Munition + Flares, `6m` Radius | `CARGO_DRONE` | Nachschub-Abwurf für Munition und Granaten. | Prüfe den Wind-Vektor-Pfeil im `TAB`-Visier vor dem Abwurf. |
| Luftpost | `POWER_CELL` | 25 (+45E) | `100%` Schild + `+25` Funk-Energie | `CARGO_DRONE` | Schnelle Schild- und Kommando-Aufladung. | Kurz vor einem Großangriff für Go-Codes & Overrides abwerfen. |
| Luftpost | `REPAIR_KIT_DROP` | 30 (+45E) | `+45% HP` (Infanterie & Fahrzeuge), `6m` | `CARGO_DRONE` | Notfall-Feldreparatur aus der Luft. | Nutze Tiefflug (`y=2.5m`) nur bei sicherem Luftraum. |
| Luftpost | `TURRET_DROP` | 45 (+45E) | Wirft einsatzbereites `AUTO_TURRET` ab | `CARGO_DRONE` | Mobiles Abwehrgeschütz per Fallschirm. | Sichert eroberte `FORWARD_RELAY`-Knoten sofort ab. |
| Luftpost | `DECOY_CRATE` | 15 (+45E) | Sieht echt aus; zündet `MINE_GLUE`+`EMP` | `CARGO_DRONE` | Köder-Kiste als Falle für gierige Feinde. | Wirf sie auf offenes Feld in Sichtlinie deines Snipers. |
| Luftpost | `TACTICAL_DROP_POD` | 80E | Landekapsel mit Reserve-Bot (Koop/Survival) | `CARGO_DRONE` | Bringt frischen Ersatz aus der Reservebank. | Im Endlos-Survival vor Wellen-Bossen bereit halten. |

- `CARGO_DRONE` Basis: `60 HP` *(Galerie-Preview zeigt `180` als Dummy-Metadata in `unitGalleryModal.js:33` — bei Stufe-2-Audit prüfen)*, Normal `y=6.0m` (Fallschirm-Sinkflug `3.0s`, `windVec`-Drift `1–2m` leicht / `8–12m` Sturm), Tiefflug `y=2.5m` (`<1m` Drift, leicht abschießbar).

## 6. BLACK MARKET MODS (6), SPEZIALISIERUNGEN, UPGRADES, SKINS & WRECK-DECAY (`[IMPLEMENTED v1.6]`)
### 6.1 `BLACK_MARKET_PROTOTYPES_CATALOG` (EXAKT 6)
| ID | Scrap | Bonus | Nachteil / Regel | shortDesc | proTip |
|---|---:|---|---|---|---|
| `MOD_OVERCHARGED_CAPACITOR` | 65 | `+20%` Feuerrate | Überhitzt nach `4.0s` Dauerfeuer für `1.5s` | Übertakteter Kondensator für Burst-Power. | Auf Salven- oder Scharfschützen-Waffen fast ohne Nachteil. |
| `MOD_CERAMIC_REACTIVE` | 75 | Erster Raketen-/Mörser-/C4-Hit `-85% DMG` | `1x` pro Match | Keramik-Reaktivschicht gegen Sprengtreffer. | Pflichtschutz für `Siege-Tank` und `3-Sterne-Aces`. |
| `MOD_WHISPER_SERVOS` | 55 | `-50%` Schritt-Lautstärke (`S_SOUND`) | — | Flüster-Servos selbst für schwere Einheiten. | Macht `MOLE_SAPPER` und `Juggernaut` kaum hörbar. |
| `MOD_TURBO_INJECTOR` | 60 | `+18%` Bewegungs-Speed | `-10%` max. Schild-Kapazität | Leistungs-Injektor für schnelles Flankieren. | Ideal für `Scout`, `Minen-Hund` oder `Light-APC`. |
| `MOD_SALVAGE_MAGNET` | 50 | Bergung `1.5s` statt `3.0s`, Scrap `+25` statt `+15` | — | Hochleistungs-Bergungsmagnet für Wracks. | Bezahlt sich für `Engi`/`Mule` nach zwei Einsätzen selbst. |
| `MOD_SOLAR_HARVESTER` | 70 | Tag (`07:00–18:00` ohne Extremsturm): `+2 HP/s`, `+15%` Funk-Energie | Nacht/`SANDSTORM`/`DENSE_FOG`/`BLIZZARD` -> Thermokern (`+1 HP/s` im Stillstand) | Solar- & Thermokern-Generator für Dauerbetrieb. | In keinem Wetter oder Nacht-Match nutzlos. |

### 6.2 `CHASSIS_SPECIALIZATIONS`, `COMMAND_UPGRADES` & `CAMO_SKINS_CATALOG`
| Kategorie | Ziel | Scrap | Effekt |
|---|---|---:|---|
| Chassis-Umbau | `scout`: Tarn-Beschichtung | 220 | `-30%` Entdeckungsdistanz in `BUSH` & Dämmerung |
| Chassis-Umbau | `aegis`: Schild-Kondensator | 250 | `A_SHIELD` CD `10.0s -> 7.0s` + breiterer Frontschild |
| Chassis-Umbau | `mule`: Turbo-Kompressor | 200 | `A_RESUPPLY_ALLY` Kanal `2.0s -> 1.0s` |
| Chassis-Umbau | `spotter_drone`: Thermal-Sensor | 280 | `F_MARK` durch dünnen `SMOKE` & `FLICKER_FOG` |
| Chassis-Umbau | `juggernaut`: Overload-&-Panzer-Kit | 450 | Frontpanzerung `-25% -> -50%` + schaltet `A_OVERLOAD` frei |
| Chassis-Umbau | `siege_tank`: Reaktiv-Panzerung | 400 | Erster `ROCKET`/`MINE_C4`-Treffer `-60%` |
| Leitposten | Relais-Panzerung | 250 | Kommando-Relais HP `600 -> 900` |
| Leitposten | Erweiterter Funk-Puffer | 300 | `commandEnergy` Max `100 -> 130` |
| Leitposten | Taktik-Archiv-Slot | 150 | `+5` Speicherplätze `.battleplan.json`/`.squad.json` |
| Kosmetik | Themes / Hex-Schildmuster | 200–500 | Rein visuell |

- **`CAMO_SKINS_CATALOG`**: `DESERT_CAMO` (Wochenauftrag) | `ARCTIC_WHITE` (Wochenauftrag) | `NIGHT_CARBON` (Wochenauftrag) | `GOLD_ACE` (Wochenauftrag/Tier-3) | `OBSIDIAN_COMMAND` (Rang 7 `COLONEL`) | `BASTION_CAMO` (`HORDE_BASTION` Welle 5).
- **`WRECK_DECAY_CONFIG`**: Klein (`small`): `debrisCountRange=[4,6]`, `fallSec=1.5`, `sinkAfterSec=8.0` | Schwer/Veteran (`heavy`): `cookOffEndSec=2.0`, `highAmmoThreshold=0.6`, `highAmmoBonus=0.5`, `burnEndSec=60.0`, `fireDurationSec=15.0`, `sinkAfterSec=60.0`.

## 7. GEPLANTE & UMUGESETZTE COMBAT-/UPGRADE-CONFIGS (`K7`, `J1–J8`, `[NON-GOAL]`)
### 7.1 Umgesetzte & geplante Config-Bausteine
- **`[IMPLEMENTED v1.7-P2]` `EXPLOSION_SCALE_CONFIG` (#9, #14)**: `sizeFactor = Math.pow(radius / 0.55, 1.35)`; skaliert Feuerball-Radius, Trümmeranzahl/-Größe und Rauchdichte stufenlos über `CHASSIS_STATS[id].radius`; Rauch-Emitter stoppt **`2.0s` vor `sinkAfterSec`** der zugehörigen Trümmer/Wracks.
- **`[IMPLEMENTED v1.7-P3]` `DRONE_CRASH_CONFIG` (#8)**: `gravity=14.0`, `coreRadius=2.5m` (`55 DMG`), `outerRadius=5.5m` (`18 DMG`, linearer Falloff).
- **`[IMPLEMENTED v1.7-P4]` `MUZZLE_FLASH_CONFIG` (`A6`)**: siehe §4.2 (`default=0.06s`, `max=0.08s`, `cap=0.10s`).
- **`[PLANNED P5c]` `MORTAR_PROJECTILE_VISUAL` (`A5`, `K7`)**: Konfiguriert die 3 sichtbaren Mörser-Granat-Typen (`Standard` / `Schwer` / `Leucht`: Mesh-Skala, Emissive-Farbe, Rauchspur-Dichte, Einschlag-Flash `<=0.10s`).
- **`[IMPLEMENTED P5a]` TTK- & Pacing-Uplift (`Kritik #9`):** Basis-HP aller `17` Kampf-Chassis uniform **`+50%`** (`CARGO_DRONE_CONFIG.hp = 60` unverändert); `COVER_PROTECTION_CONFIG` (`lowWallDamageMult: 0.72`, `coverCheckRadiusM: 1.45`); `UPLINK_COOLDOWN_SEC = 7.0` nach manuellem Possession-Wechsel inkl. Drohnen-LMB-Sprung (ausgenommen `EMERGENCY_EJECT`, `REBOOT`, initialer Spawn & `test_mode`); `TAB_VISOR_CONFIG` (`soloTimeScale: 0.20`, `multiplayerTimeScale: 1.0`); `MED_PAD_CONFIG` (`healRatio: 0.20`, `cooldownSec: 4.0`, `hitPauseSec: 3.0`, `1–2` Pads); `AI_PICKUP_CONFIG` (`maxDistM: 14.0`, `urgentHpRatio: 0.75`, `urgentAmmoRatio: 0.65`); `UI_THROTTLE_CONFIG` (`targetHz: 18`); `ANTI_AUTOBATTLER_CONFIG` (`playerDamageMult: 1.0`, `allyAiDamageMult: 0.85`, `enemyAiDamageMult: 0.55`, `aiDoorwayYieldSec: 1.2`).
- **`[PLANNED P5c]` `HITZONE_CONFIG` aktivieren (`E1/E2/E3/E5`, OHNE `E4`)**: `enabled=true`; gelöst über relative Trefferhöhe `relY = (hitPoint.y - baseY) / hitHeight` (`CHASSIS_STATS[id].hitHeight` statt fixer `BOT_HEIGHT = 1.75`) + 2D-Dot-Product (`back=1.25x`), **kein Multi-Collider-Mesh** (`0` Extra-DC). Humanoide/Läufer: `head > 0.78` (`1.5x`, `+0.5s Stun`, Sniper/Railgun Sofort-Kill), `torso 0.34..0.78` (`1.0x`), `legs < 0.34` (`0.75x`, `-30% Slow 3s`). **`arms=0.6x` = `[SUPERSEDED by P5c]`** *(mit `torso=1.0x` zusammengelegt gegen gefühlten Zufallsschaden auf 30–40m).* Fahrzeuge/Panzer (`siege_tank`, `light_apc`, `awacs_rover`, `mole_sapper`) & Drohnen erhalten keinen Humanoid-Headshot-Stun, dafür Heck-Krit (`back=1.25x`) & optional Ketten-/Antriebs-Slow (`relY < 0.30`). `battleScars`: max `3`/Bot bei `dmg >= 20`, Entfernung nur in Homebase/`FULL_REPAIR`.
- **`[DEFERRED P6]` `COVER_HP_CONFIG` (`F2`, `K7`)**: `WALL=Infinity` (unzerstörbar), `LOW_WALL=100`, `HIGH_WALL=300`, `BREACH_WALL=c4Only`, `CRATE=40`, `weaponDamage`-Tabelle (z. B. `MG=10`, `TANK_CANNON=120`), Debris-Schwellen `70/40/10%`.
- **`[DEFERRED P6/P8]` `BUILDING_CONFIG` (`K7`, `I2`)** & **`[DEFERRED P8]` `BUILDING_PREFAB_CONFIG` (`K7`, `I3`)**: Eigenschaften für Editor-Klötzchen-Gebäude (zerstörbar, Einsturz-Schwelle, Fenster, Farbe) und `4 -> 8+` Prefabs (`05B` §4).

### 7.2 `[PLANNED P7]` `BOT_UPGRADE_CONFIG` (`J1/J3–J8`, OHNE `J2` — VOLLSTÄNDIGE ZERO-LOSS-TABELLE)
- **Variante (`J3`)**: Einzel-Upgrades `Lv 1–5` wie `WEAPON_UPGRADE_CONFIG` (getrennte Configs! Alternativen: Attribut-Punkte `B` oder Hybrid `C` — später).
- **Basis-Vorschlag `J1` (10 Bestands-Attribute) + verbindliche Phase-7-Hart-Caps (`Kritik #16` überschreiben Roh-Summen!):**

| Attribut | `J1` Roh-Pro Lv | `J1` Roh-Lv 5 | Basis-Kosten (`Lv1→2 / 2→3 / 3→4 / 4→5`) | Power/Lv | **Verbindliches P7-Hart-Cap (`Kritik #16`)** |
|---|---|---|---:|---:|---|
| `HP` | `+10%` | `+50%` | `60 / 120 / 200 / 320` | `+30` | **`maxHpBonus <= +25%`** |
| `Speed` | `+5%` | `+25%` | `70 / 140 / 230 / 360` | `+35` | **`maxSpeedBonus <= +15%`** *(inkl. `MOD_TURBO_INJECTOR`!)* |
| `Panzerung` | `+5%` | `+25%` | `80 / 160 / 260 / 400` | `+40` | **`maxTotalArmorReduction <= -35%`** *(inkl. `juggernaut`-Front!)* |
| `Präzision (Spread)` | `-8%` | `-40%` | `60 / 120 / 200 / 320` | `+30` | Cap in P7-Balancing prüfen |
| `Krit-Schaden` | `+8%` | `+40%` | `80 / 160 / 260 / 400` | `+40` | Mit Sniper-Krit `1.5x` deckeln |
| `Reload-Speed` | `-6%` | `-30%` | `50 / 100 / 170 / 270` | `+25` | Cap in P7-Balancing prüfen |
| `Sichtweite` | `+5%` | `+25%` | `50 / 100 / 170 / 270` | `+25` | Synergie mit `S_RADAR` |
| `Funk-Reichweite` | `+8%` | `+40%` | `40 / 80 / 140 / 220` | `+20` | Synergie mit `awacs_rover` (`35m`) |
| `Chip-Slots` | `+1` | `+4` | `150 / 300 / 500 / 800` | `+50` | Synergie mit `[ACE-RESERVE-SLOT]` (`Rang 3`) |
| `Uplink-Speed` | `-10%` | `-50%` | `60 / 120 / 200 / 320` | `+30` | Synergie mit `UPLINK_BOOSTER` |

- **Kosten & Respec (`J4`)**: Standard-Stufen `Lv1->2: 60 | 2->3: 120 | 3->4: 200 | 4->5: 320 Scrap`; `maxPowerScoreDelta <= +200/Bot`; **Respec: `50%` Scrap zurück** (oder optional `FULL_RESET`-Item).
- **Synergien (`J5`)**: Speed + `MOD_TURBO_INJECTOR`, Panzerung + `juggernaut`-Frontpanzerung, Krit-Schaden + Sniper-Krit (`1.5x`), Sichtweite + `S_RADAR`, Funk-Reichweite + `awacs_rover`, Chip-Slots + `[ACE-RESERVE-SLOT]`.
- **Alle 10 Risiko-Guardrails (`J7`)**: (1) `POWER_SCORE_FORMULA` um Attribute erweitern; (2) `POWER_BRACKETS` prüfen; (3) harte Caps durchsetzen; (4) Respec-Exploit (`50%`) verhindern; (5) additive Save-Migration (`squadState.botUpgrades`); (6) **Endboss (`H5`) explizit nicht upgraden**; (7) strikt getrennt von `WEAPON_UPGRADE_CONFIG`; (8) **Attribut-Werte cachen** (nicht pro Tick neu berechnen); (9) Balance gegen Bullet-Sponge-Gefahr; (10) Koop-WebRTC-Sync (`[DEFERRED P8]`).
- **Umsetzungsreihenfolge (`J8`)**: (1) `BOT_UPGRADE_CONFIG` -> (2) HP/Speed/Panzerung -> (3) Präzision/Krit/Reload -> (4) Sicht/Funk/Chip-Slots -> (5) UI-Panel (`J6`) -> (6) Power-Score + Brackets -> (7) Respec -> (8) Caps + Synergien.

### 7.3 `[NON-GOAL]` (Explizit gestrichen)
- `E4` (Blutung / Traumatischer Schock), `F8` (Decken-HP / Decken-Löcher), `K1` (2-Ebenen-Vertikalität), `J2` (12 neue Bot-Attribute: *Krit-Chance, Rüstungsdurchdringung, Magazin, Rückstoß-Kontrolle, Hitzebeständigkeit, EMP-Resistenz, Schild-Regeneration, Tarnung, Bergungs-Speed, Funk-Energie-Regen, Bewegungs-Rauschen, Kletter-/Rampen-Speed*).

### 7.4 `HIT_IMPACT_CONFIG` (`[PLANNED P5c]`, baut auf `P5a` TTK-Uplift & `v1.9-p2b` Massen auf)
- **IST-Diagnose (`weapons.js:509–558`)**: `applyDamageToBot()` zieht aktuell nur HP ab + `hitFlashTimer = 0.52` (+ `lastHitAt`/`lastAttackerPos`) — kein Pushback, kein Federungs-Wackeln, kein Schuss-/Reload-Stagger (`recoilOffset` nur beim eigenen Schuss).
- **1. Visuelles Federungs-Wackeln (`hitRock` in `unitAnimations.js`, `0` Kollisions-Risiko)**: Gedämpfter Feder-Impuls auf `bodyPivot`/`turretPivot` in Einschlagrichtung (`~0.35–0.5 s`; schwere Einheiten `~4–7°` Pitch/Roll).
- **2. Positions-Pushback (`Kaliber ÷ Masse`, über `resolveCircleWallCollision()`, Cap `<= 1.0 m/s` — *nutzt direkt `CROWD_SEPARATION_CONFIG.massByChassis` aus `v1.9-p2b`, keine doppelte Massen-Tabelle!*):**
  - `SMG`/`MG`/`BURST`: **`0 m`** (nur minimales Zucken).
  - Schwere Waffen (`SNIPER`, `AUTO_CANNON`, `RAILGUN`, `TANK_CANNON`, `MORTAR`, `C4`, `OVERLOAD`): leicht (`scout`, `hunter`, `ghost`, `leech`) `0.25–0.65 m` | mittel (`aegis`, `mortar`, `engi`) `0.12–0.35 m` (Schild rutscht leicht mit Funken) | schwer (`siege_tank`, `juggernaut`, `heavy_mortar_walker`) `0.04–0.15 m` + starkes `hitRock`.
  - Synergie mit `#28`: Rückstoß löst passende rückwärtige Ketten-/Radbewegung aus.
- **3. Heavy-Hit-Stagger & Suppression (mit Anti-Stunlock-Schutz!)**:
  - **Auslöser**: Nur bei `dmg >= 18–20 % maxHp` ODER `heavy_impact`-Waffe (`TANK_CANNON`, `HEAVY_MORTAR`, `RAILGUN`, Explosion) — **nie** bei jedem kleinen Treffer!
  - **Stagger-Immunität**: `staggerImmuneSec ~ 2.0–2.5 s` pro Einheit.
  - **Wirkung**: Schusskadenz (`fireCd`/`aiFireCd`) **`+0.35–0.55 s`**; laufendes Magazin-Nachladen (`reloadTimer`) **nicht** auf `0` zurücksetzen, nur kurz **`+0.30–0.45 s`** pausieren/verzögern; bei MG-Dauerfeuer optional nur leichtes **Suppression-`+spread` (`~0.8 s`)**.
  - **Ego-Kamera-Kick**: Schwerer Treffer (`>= 20 DMG`) stößt Ego-Kamera kurz **`~1–2°`** von der Trefferrichtung weg an.

### 7.5 Zentrale `CHASSIS_STATS`-Metadaten, `DOME_SHIELD`-Ausbau, Headshot-Pop, Overkill & 18-Bot-Todesanimationen (`[PLANNED v1.9-feel1 / P5a / P5c]`)
- **Zentrale `CHASSIS_STATS`-Metadaten (`[PLANNED v1.9-feel1]`, ersetzt duplizierte Chassis-Sets):**
  - `bodyClass`, `hasHeadHitzone`, `isDrone`, `isHeavyVehicle`, `viewmodelType`, `eyeHeight` und `hitHeight`.
  - **Ego-Augenhöhen (`eyeHeight`):** `mine_dog` / `leech` / `mole_sapper`: `~1.00–1.10m` | `scout` / `ghost`: `~1.35–1.40m` | `hunter` / `aegis` / `mortar` / `engi` / `mule`: `~1.50–1.60m` | `siege_tank` / `light_apc` / `awacs_rover` (Turmluke): `~1.75–1.90m` | `juggernaut` / `heavy_mortar_walker`: `~2.15–2.30m` | Drohnen (`spotter_drone`, `interceptor_drone`, `CARGO_DRONE`): `flightAltitude`.
  - **Echte Trefferhöhen (`hitHeight`, löst fixes `BOT_HEIGHT = 1.75m` ab):** `mine_dog`/`leech`/`mole_sapper`: `~0.95–1.15m` | `scout`/`ghost`: `~1.60m` | `hunter`/`aegis`/`mortar`/`engi`/`mule`: `~1.75m` | `siege_tank`/`light_apc`/`awacs_rover`: `~1.9–2.1m` | `juggernaut`/`heavy_mortar_walker`: `~2.35m`.
- **`DOME_SHIELD`-Ausbau (`[PLANNED P5a]`, `DOME_SHIELD_CONFIG`):**
  - **Einweg-Ballistik:** Eigene Schüsse aus dem Inneren nach außen gehen frei durch (`dist(shooter, dome) < r && shooter.team === dome.team`); Feindfeuer von außen wird geblockt (schwere Piercing-Waffen `RAILGUN`/`TANK_CANNON` durchdringen gedämpft).
  - **Status-Anzeige:** Laufzeit + HP-Verbrauch sichtbar durch Farbstufen (`Blau/Smaragd → Amber → Rot`) sowie schrumpfenden Energie-Ring am Boden/Scheitel (`1` Instanz).
  - **Regen- / `ION_STORM`-Synergie (epilepsie-sicher & planbar):** Bei Starkregen / `ION_STORM` unruhiges Pulsieren (`<=1 Hz`) + Regen-Funken + **planbar `+50%` Energieverlust oder `25%` Streuschaden** statt unfairem Zufallsdurchlass.
  - **KI-Schutz-Rückzug:** Beschädigte Verbündete (`<50% HP`) in `<15m` ziehen sich in eine eigene aktive Glocke zurück bis Cap `<=4` Bots/Glocke.
- **Richtungsabhängige Kopftreffer, Headshot-Pop, Overkill-Zerfall & Gewichtsklassen-Todesanimationen (`[PLANNED P5c]`, Fokus-Modul `src/world/models/unitAnimations.js`, alle 18 Einheiten):**
  - `applyDamageToBot()` speichert normierten Schussrichtungsvektor `lastHitDir` + `lastHitZone` (aus `HITZONE_CONFIG`).
  - **Nicht-tödlicher Kopftreffer (`HITZONE_CONFIG.head`):** `headPivot` knickt in `lastHitDir` weg (`±0.55 rad`) und richtet sich nach dem `0.5s`-Stun wieder auf.
  - **Headshot-Kopf-Explosion (`hasHeadHitzone: true`):** Bei tödlichem Headshot wird `headPivot.visible = false` gesetzt (`0` Extra-DC; **zwingender Reset `headPivot.visible = true` bei Respawn/Reuse!**) + Mini-Flash `<=0.08s` + `4–6` Helm-/Funken-Splitter aus `solidPool.debris` + kurzer Hals-Funkenstrahl; der kopflose Körper fällt danach regulär gerichtet in `lastHitDir`.
  - **Overkill-Körperteile-Auseinanderfliegen (`MAX_DISMEMBER_BOTS = 6` gleichzeitig):** Bei tödlichem Treffer durch schwere/explosive Waffen (`TANK_CANNON`, `ROCKET_LAUNCHER`, `MORTAR`, `HEAVY_MORTAR`, `RAILGUN`, `MINE_C4`, `A_OVERLOAD`, `FRAG_GRENADE` oder `finalDmg >= 65` auf Bots mit `maxHp <= 180`): Sofort-Explosion statt Umfallen; vorhandene Bot-Pivots (`headPivot`, `bodyPivot`, `leftArmPivot`, `rightArmPivot`, `leftLegPivot`, `rightLegPivot`, `weaponPivot`) werden **ohne Geometrie-/Material-Klone** getrennt, mit Velocity (`lastHitDir` + Radial-Streuung + Aufwärts-Impuls `3–6 m/s`) & Drehimpuls versehen, prallen `1×` am Boden ab (`y ≈ 0.15`) und skalieren/blenden zwischen `0.7s..1.2s` sauber aus → `disposeUnitGroup()`. **Overflow (`> 6` gleichzeitig):** automatischer Fallback auf `1-Draw-Call` `solidPool.debris` mit großen teamfarbenen Platten.
  - **Prozedurale Todesanimationen (`dyingBots`-Pool-Cap `10–12`, kollisionsfrei -> erst am Boden Explosion + Verschwinden; Pool-Überlauf -> Sofort-Explosion):**
    - *Leichte Humanoide (`scout`, `ghost`, `0.55–0.65s`):* Kopf knickt in `lastHitDir`, Visor erlischt sofort, schnelles Kippen in `lastHitDir` -> Explosion.
    - *Mittlere Humanoide (`hunter`, `aegis`, `mortar`, `0.70–0.85s`):* Visor aus, kurzes Einknicken (`0.20s`), Schild/Mörserrohr kippt mit in `lastHitDir` -> Explosion.
    - *Schwere Mechs (`juggernaut`, `1.20–1.45s`):* Kopf sinkt in `lastHitDir`, Miniguns stoppen mit Funken, sackt langsam in die Knie, **verharrt `~0.25s`** kniend unter Rauch, kippt erst dann träge & wuchtig in `lastHitDir` -> 2-Stufen-Explosion.
    - *Kleiner Spinnenbot & Hund (`leech`, `mine_dog`, `0.55–0.70s`):* Einschlagseite hebt leicht ab, Kippen/Überschlag in `lastHitDir`, `6`/`4` Beine zucken/klappen ein -> Explosion.
    - *Schwerer Spinnen-Walker (`heavy_mortar_walker`, `1.25–1.50s`):* Sensor/Mörser neigt in `lastHitDir`, hintere Beine geben ungleichmäßig nach, Rumpf sackt durch, **verharrt `~0.25s`** qualmend, kippt schwer in `lastHitDir` -> schwere Explosion.
    - *Kompakte Ketten-/Rad-Bots (`engi`, `mole_sapper`, `mule`, `awacs_rover`, `0.70–0.90s`):* `engi` Oberkörper knickt über Hüftkragen in `lastHitDir` + verharrt `0.25s`; `mole_sapper` Bohrer stoppt ruckartig + Wanne neigt in `lastHitDir`; `mule`/`awacs_rover` nicken in `lastHitDir` (`awacs_rover` Radar-Dom knickt ab).
    - *Schwere Panzerfahrzeuge — 2-Stufen-Panzertod (`light_apc`, `siege_tank`, `awacs_rover`, `0.65–0.95s`):* **Normaler Kill** (MG/Burst/Autokanone): Wanne stoppt/zuckt in `lastHitDir`, Turm verkantet schief, `0.45s` Stichflamme/Rauch aus Luke -> Comic-Burst + Rauchpilz; **Schwerer Anti-Tank-Kill** (`TANK_CANNON`, `ROCKET_LAUNCHER`, `MINE_C4`, `A_OVERLOAD`): sofortiger Durchschlag-Blitz am Trefferpunkt, nach `0.15s` **fliegt beim `siege_tank` der Turm/Lukendeckel `2–3m` rotierend in die Luft** + hoher Rauchpilz (sauberer Zerfall ohne blockierende Dauer-Wracks).
    - *Flugdrohnen (`spotter_drone`, `interceptor_drone`, `CARGO_DRONE`):* `DRONE_CRASH_CONFIG`-Absturz erweitert um **Absturz-Drall in `lastHitDir`**.

### 7.6 `[IMPLEMENTED v1.9-p2b]` Home-Zone-, KI-Dauerfeuer-, Ägis-Schild-, Separation- & Abstands-Configs (`src/config/unitsConfig.js` §13)
- **`HOME_ZONE_CONFIG` (`#8`, `#9/#15`):** `hpRegenRatePerSec: 0.10`, `ammoRegenRatePerSec: 0.10`, `aegisShieldRegenMult: 2.5`, `hitPauseSec: 3.0`, `threatAbortDistM: 18.0`, `readyHpRatio: 0.95` (`0.80` `[SUPERSEDED by v1.9-p2b]`), `readyAmmoRatio: 0.80`, `prio5HpThreshold: 0.20` (von `possession.js:hasPrio5Emergency` konsumiert), `deepSlotInsetRatio: 0.65`, `symmetricModes: ['test_mode', 'testarena', 'squad_vs_squad', 'mass_warfare', 'league', 'training']`.
- **`AI_AUTOFIRE_CONFIG` (`#7`, Option A beschlossen):** `fullAutoWeaponIds: ['SMG', 'MG', 'MINIGUN', 'COAX_MG', 'FLAMETHROWER', 'AUTO_CANNON']`, `cadenceByWeapon` (`SMG: 0.85, MG: 0.85, MINIGUN: 0.70, COAX_MG: 0.80, FLAMETHROWER: 0.85, AUTO_CANNON: 0.80`), `spreadByWeapon` (`SMG: 0.21, MG: 0.22, MINIGUN: 0.26, COAX_MG: 0.22, FLAMETHROWER: 0.20, AUTO_CANNON: 0.16`), `movingSpreadBonus: 0.05`, `suppressSpreadBonus: 0.04`, `nonAutoCdByMode` (`Sperrfeuer: 0.6, Salve: 0.95, Einzelschuss: 1.3`).
- **`AEGIS_SHIELD_CONFIG` & `CHASSIS_STATS.aegis` (`#19`, `150` Schild-HP beschlossen):** `maxHp: 150`, `rechargeDelaySec: 10.0`, `rechargeRatePerSec: 25.0`, `homeZoneDelaySec: 2.0`, `homeZoneRegenMult: 2.5`, `empDamageMult: 3.0`; `aegisPen > 0` (`RAILGUN`) teilt Schaden zwischen Schild (`1 - aegisPen`) und Hülle (`aegisPen`).
- **`CROWD_SEPARATION_CONFIG` (`#28`):** `minSurfaceGapM: 1.0`, `corridorMinGapM: 0.45`, `tankBarrelExtendM: 1.1`, `maxPushSpeedMps: 3.2`, `maxStepSpeedMultiplier: 1.15`, `baseMoveSpeedMps: 4.6`, `tangentialRightFlowWeight: 0.45`, `massByChassis` (`siege_tank: 10.0`, `light_apc: 7.0`, `heavy_mortar_walker: 6.5`, `juggernaut: 5.5`, `awacs_rover: 4.5`, `aegis: 3.2`, `mortar: 2.2`, `mule: 2.0`, `engi: 1.8`, `hunter: 1.6`, `mole_sapper: 1.4`, `leech: 1.3`, `ghost: 1.1`, `scout: 1.0`, `mine_dog: 0.85`, `spotter_drone: 0.8`, `interceptor_drone: 0.8`).
- **`ENGAGEMENT_RANGE_CONFIG` (`#29`, `G1/G2`-Kern vorgezogen aus P5):** `hysteresisM: 2.5`; Profile `sniper`, `mortar`, `standard`, `shield_front`, `heavy_assault`, `heavy_assault_flamer`, `tank`, `drone`, `melee_specialist` & `chassisProfileMap` für alle 17 Chassis (`CLUB` = `melee`, `stopDist: 2.0, resumeDist: 2.5`).
