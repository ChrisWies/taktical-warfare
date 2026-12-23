# 01_SPEC_BALANCE_DATA.md — SINGLE SOURCE OF TRUTH (TACTICAL WARFARE v1.4-final)
# Status: AUTORITATIV | Alle Zahlen, Formeln, Kosten, Hitboxen, Farben, Keybinds, Audio-Keys, Tooltips (shortDesc/proTip)
# Regel: Keine Magic Numbers außerhalb src/config/balanceConfig.js & src/config/weaponsRegistry.js.

## 1. GLOBAL, PERFORMANCE, POWER-SCORE & LOOT CONSTANTS
- `FLOORS=1` (Spotter/Interceptor `y=4.0m`, Cargo Drone `y=6.0m` / Low `y=2.5m`).
- `PERF_CONFIG`: `staggerGroups=4`; `maxBotsPerGroup=25`; `aiTickSec=0.2`; `hysteresisSec=0.6`; `workerThreshold=30`; `clusterEvalSec=1.0`; `skyLerpSec=0.5`; `chunkSize=16`; `replaySampleSec=0.25`; `maxSavedReplays=10`; `maxBattleLogs=100`; `maxStatsRunsPerBot=100`; `maxRosterBots=25`; `maxSavedClusters=10`; `aimDelayRange=[0.6,0.9]s`; `stuckTimerSec=0.8`; `lowHpSparksRatio=0.30`; `lowAmmoPistolDmg=5`; `lowAmmoPistolCd=2.0s`.
- `DIFFICULTY`: `easy=0.85` | `normal=1.0` | `hard=1.25` (skaliert Gegner-HP/Schaden).
- `POWER_SCORE_FORMULA`: `chassisBaseCost + weaponUpgradeLv * 40 + moduleCost + chipCost * 15` (+ Gadget/Spec/Overclock fairness offset; Fahrzeuge belegen Multi-Slots).
- `POWER_BRACKETS`: `BRONZE=[0,500]` | `SILBER=[501,1200]` | `GOLD=[1201,2500]` | `HEAVY=[2501,Infinity]`.
- `CRATE_LOOT_CONFIG`: `ammo=0.50` (`x2` if `<25%` ammo) | `medkit=0.30` (`x2` if `<35%` HP) | `shield=0.20` (`x1.5` if `0` shield).
- `RADAR_WEIGHTS`: `impact=0.35` | `robustness=0.30` | `efficiency=0.20` | `reliability=0.15` (user-editable).
- `ARENA_SCALING`: `solo_std=50x50,8x8,3-5 Slots,2 Kolonnen,1 Ziel,0-1 Resupply,3 Cluster` | `solo_large=80x80,8x8,4-6 Slots,4-5 Kolonnen(Elite-Anker),2-3 Ziele,1-2 Resupply,5 Cluster` | `squad_vs_squad=60x60,8x8,3-6 Slots,0 Kolonnen,1 Ziel,0 Resupply,3 Cluster` | `mass_warfare=90x90..120x120,12x12,15-50 Slots,0 Kolonnen,1 Ziel,2-3 Resupply,10 Cluster` | `testarena=20x20..40x40,4x4..12x12,1-8 Slots,konf,5 Cluster` | `firing_range=30x30` | `xxl=160x160..200x200` (bis `10` Cluster).

## 2. MASTER UNIT CATALOG (`CHASSIS_STATS` — ALLE 17 EINHEITEN)
`radius` in m; `grid` = Cluster-Raster-Footprint; `baseCost` = Power-Score-Basiswert.

| # | ID | Name | Klasse | Slots | Grid | Radius | HP | Speed | Sicht | Standard-Waffe(n) | Unlock / Scrap | baseCost | Fähigkeit / Besonderheit | shortDesc | proTip |
|---:|---|---|---|---:|---|---:|---:|---:|---:|---|---|---:|---|---|---|
| 1 | `scout` | Scout | Bot | 1 | 1x1 | 0.45 | 60 | 1.30x | 25m | `PISTOL`/`SMG` | Start / `0` | 60 | Markieren (`5s`); hackt Turret (`3.5s`); `SENSOR_PYLON` | Schneller Aufklärer mit Markierungs-Optik. | Meide offene Engpässe und flankiere Scharfschützen oder Aegis-Schilde. |
| 2 | `hunter` | Hunter | Bot | 1 | 1x1 | 0.50 | 100 | 1.00x | 20m | `BURST_RIFLE` | Start / `0` | 85 | Präzisionsschuss (`10s` CD) | Vielseitiger Allround-Schütze mit 3er-Salve. | Nutze LOW_WALL-Deckung und Peeken gegen schwerere Ziele. |
| 3 | `aegis` | Aegis | Bot | 1 | 1x1 | 0.60 | 150 | 0.70x | 15m | `SMG`/Schild-Bash | Start / `0` | 95 | `A_SHIELD` (`3s`, `10s` CD, `110°`-Frontkegel = mobile `EMBRASURE`) | Schwerer Schildträger für die Frontlinie. | Stelle Hunter oder Ghost direkt hinter den Schild, sie schießen sicher hindurch. |
| 4 | `mule` | Mule-Bot | Bot | 1 | 1x1 | 0.55 | 80 | 1.10x | 16m | `PISTOL`/keine | Start / `0` | 70 | `A_RESUPPLY_ALLY` (`+100%` Reserve, `2s`); `A_RECOVER_CORE`; `TOW_CABLE` | Mobiles Munitions- und Bergungs-Depot. | Halte ihn hinter Deckung; mit >60% Restmunition droht Ammo-Rack-Explosion. |
| 5 | `mortar` | Mortar | Bot | 1 | 1x1 | 0.55 | 80 | 0.80x | 18m | `MORTAR` | T1 / `200` | 100 | Indirekter Bogen über Deckung/`HIGH_WALL` | Indirekter Artillerie-Bot gegen Deckungen. | Kombiniere mit Spotter-Drone oder Scout-Markierung für präzise Treffer. |
| 6 | `mine_dog` | Minen-Hund | Bot | 1 | 1x1 | 0.40 | 40 | 1.40x | 15m | keine/`PISTOL` | T1 / `200` | 65 | `A_PLACE_MINE` (`3` Minen; kein `A_MINE`!); Jäger-Paket `+20%` Speed (`1.7x`) | Flinker Minenleger mit 3 Bauch-Minen. | Markiere Ziele mit Spotter-Drone, damit der Minen-Hund schneller anstürmt. |
| 7 | `engi` | Techniker | Bot | 1 | 1x1 | 0.50 | 85 | 1.00x | 18m | `PISTOL`/`SMG` | T2 / `350` | 90 | Baut `LOW_WALL`/Turret; `A_HEAL` (`+30%`, `2s`); entschärft Minen & C4 (`2.5s`); hackt Turret; `A_RECOVER_CORE` | Pionier für Reparatur, Bau, Hack und Entschärfung. | Mit `A_TOW_OR_ESCORT` hält er deinen Siege-Tank dauerhaft am Leben. |
| 8 | `leech` | Squad-Leech | Bot | 1 | 1x1 | 0.48 | 70 | 1.10x | 18m | `EMP`/Klau | T2 / `350` | 95 | Saugt Ammo/Energie; Stun; sabotiert Turret/Relais (`8s`) | Elektronischer Störer gegen Fahrzeuge und Relais. | Nutze ihn bei Regen oder Matsch für EMP-Kettenblitze. |
| 9 | `spotter_drone` | Spotter-Drone | Drohne | 1 | 1x1 | 0.35 | 25 | 1.60x | 35m | Sensor-Pod | T2 / `350` | 80 | Schwebt `y=4.0m` über `LOW_WALL`; Auto-`F_MARK`; Funk `40m` | Fliegendes Auge mit großer Funkreichweite. | Halte Abstand zu MG-Nestern und feindlichen `TILE.JAMMER`-Knoten. |
| 10 | `interceptor_drone` | Interceptor-Drone | Drohne | 1 | 1x1 | 0.35 | 35 | 1.80x | 30m | Punkt-Abwehr-Laser | T2 / `350` | 90 | Schwebt `y=4.0m`; jagt Drohnen; fängt Mörser/Raketen in `8m` | Schnelle Luftabwehr- und Abfang-Drohne. | Schütze teure Panzer-Verbände gegen feindliches Artilleriefeuer. |
| 11 | `ghost` | Ghost (Sniper) | Bot | 1 | 1x1 | 0.45 | 50 | 1.15x | 35–48m | `SNIPER_RIFLE`/`RAILGUN` | T2+ / `450` | 120 | Tarnfeld (`>12m` unsichtbar bis Schuss); Glaskanone | Langstrecken-Scharfschütze mit Tarnfeld. | Bleib im `BUSH` und nutze `FLARE`-freie Winkel; im Sandsturm brauchst du `F_MARK`. |
| 12 | `awacs_rover` | AWACS-Rover | Fahrzeug | 2 | 2x1 | 0.90 | 220 | 1.15x | 25m | `SMG` | T2+ / `450` | 140 | `45m` 360°-Radar durch Wände/Nebel; Funk `35m`; `Sensor-Sweep` (`20s` CD) | Mobiles Radar- und Führungsfahrzeug. | Perfekter Konter gegen Ghost-Tarnung, Nebel, Nacht und verdeckte Minen. |
| 13 | `juggernaut` | Juggernaut | Bot | 1 | 1x1 | 0.75 | 260 | 0.55x | 15m | `MINIGUN`/`FLAMETHROWER` | T3 / `600` | 160 | Basis Frontpanzerung `-25%` (Upgrade `-50%` + `A_OVERLOAD`); überrennt `LOW_WALL`; `WRECK_CLEAR`; `A_GROUND_SLAM` | Gepanzerter Sturmläufer für Durchbrüche. | Im Engpass unaufhaltsam, aber anfällig für Flanken, Mörser und EMP. |
| 14 | `heavy_mortar_walker` | Heavy-Mortar-Walker | Läufer | 2 | 2x1 | 0.90 | 220 | 0.60x | 20m | `HEAVY_MORTAR`+`PISTOL` | T3 / `600` | 175 | In `HALTEN` (Deploy): `2x` Reichweite & `+25%` Feuerrate auf `F_MARK`; `ILLUMINATION_MORTAR` | Schwere mobile Belagerungs-Artillerie. | Lasse Scouts Ziele per Laser-Designator `2s` markieren für `+25%` Präzision. |
| 15 | `light_apc` | Light-APC | Panzer | 2 | 2x1 | 1.05 | 450 | 0.85x | 22m | `AUTO_CANNON`+Rauch | T3+ / `750` | 210 | Rauchwerfer; `TOW_CABLE`; 3-Phasen-Wrack | Schneller Schützenpanzer mit Rauchdecke. | Optimal als Abschlepper und Flanken-Eskorte auf `open`-Karten. |
| 16 | `siege_tank` | Siege-Tank | Panzer | 3 | 2x2 | 1.35 | 800 | 0.65x | 24m | `TANK_CANNON`+`COAX_MG` | T3+ / `950` | 310 | Walzt `LOW_WALL` platt; `WRECK_CLEAR`; `TOW_CABLE`; `A_GROUND_SLAM`; `MAG_PULSE_SHIELD` | Schwerer Kampfpanzer mit hoher Feuerkraft. | Halte einen Techniker oder `MAG_PULSE_SHIELD` gegen `MOLE_SAPPER`-C4 bereit. |
| 17 | `mole_sapper` | Mole-Sapper | Bot | 1 | 1x1 | 0.50 | 75 | 1.10x | 16m | `PISTOL`/Bohrer+3xC4 | T2 / `350` | 110 | `A_BURROW` (`18m`/`26m` Overclock, `18s` CD, `1.2s` graben); `A_PLANT_C4`; `A_BURROW_MINE`; `A_SAPPER_DETONATE`; `LOW_PROFILE` (`>=160x160`) | Untergrund-Saboteur mit Bohrkopf und Haft-C4. | Grabe unter `DOME_SHIELD` und Mauern durch, aber meide `SEISMIC_THUMPER`-Radien. |

- `STARTER_BOTS` (Sofort-Start): `Standard-Scout` (`scout`+`SMG`) | `Salven-Hunter` (`hunter`+`BURST_RIFLE`) | `Schild-Aegis` (`aegis`+`SMG`) | `Nachschub-Mule` (`mule`+`PISTOL`).
- `VIP_UNIT_STATS`: `HP=80`, `Slots=0`, unbewaffnet, `Speed=0.95x`, `Radius=0.45m`, reagiert auf `Q`/`E`.
- `ELITE_ANKER`: Verstärkter Kommando-`Aegis`/Relais-Bot (`HP=320`, `2.1x` Basis), Drop: Blackbox-Daten-Modul.

## 3. MASTER WEAPONS CATALOG (`weaponsRegistry.js` — 14 KERN + 5 CHASSIS/NOTFALL)
`bounces` standard `0` (max `3` mit Ricochet-Mod/Preview, `bounces>=1` = Self-Hit aktiv).

| ID | Name | Slot | DMG | Rate(/s) | Ammo/Mag/Max | OptRange | Bounces | Pierc | Spread | Tracer | Loud | Phase | Spezialeffekte | shortDesc | proTip |
|---|---|---|---:|---:|---|---:|---:|---|---:|---|---|---|---|---|---|
| `CLUB` | Schlagstock | Melee | 25 | 1.5 | 0/Inf/Inf | 2.0m | 0 | no | 0.00 | `#B0BEC5` | no | 0 | Zerbricht `CRATE` | Lautloser Nahkampf-Knüppel. | Ideal zum stillen Öffnen von Kisten in Stealth-Missionen. |
| `PISTOL` | Pistole | Side | 14 | 3.0 | 1/15/120 | 18m | 0 | no | 0.03 | `#FFE082` | yes | 0 | Backup-Waffe | Zuverlässige Seitenwaffe mit viel Reserve. | Nutze sie gegen geschwächte Ziele, um Hauptmunition zu sparen. |
| `SMG` | Maschinenpistole | Prim | 11 | 9.0 | 1/30/180 | 16m | 0 | no | 0.07 | `#FFCA28` | yes | 0 | Vollauto Kurzstrecke | Schnelle Nahkampfwaffe für Scout & Aegis. | Auf Distanz kurz feuern, sonst verliert sie viel Streuung. |
| `BURST_RIFLE` | Salvengewehr | Prim | 18 | 2.2 | 3/24/144 | 26m | 0 | no | 0.03 | `#4FC3F7` | yes | 0 | 3-Schuss-Salve | Präzises Allround-Gewehr (Hunter). | Optimal für Peek-Angriffe hinter `LOW_WALL`. |
| `MG` | Schweres MG | Prim | 13 | 11.0 | 1/60/300 | 28m | 0 | no | 0.06 | `#FFA726` | yes | 0 | Voice-Cap `4`; Suppression | Dauerfeuer zur Deckungs-Unterdrückung. | Zwingt gegnerische Schützen in `S_SUPPRESSED`. |
| `LASER` | Lasergewehr | Prim | 22 | 3.5 | 1/20/100 | 32m | 3 | no | 0.01 | `#00E5FF` | yes | 0 | Lädt langsam nach; 3x Ricochet | Präzise Energiewaffe mit Abprallern. | Nutze `3x Ricochet` gegen Gegner in `EMBRASURE` oder hinter Ecken. |
| `RAILGUN` | Railgun | Heavy | 65 | 0.7 | 1/4/24 | 42m | 0 | yes | 0.005 | `#18FFFF` | yes | 0 | `piercing=true`; `50%` durch `DOME_SHIELD` | Anti-Panzer- & Schild-Durchschlagswaffe. | Trifft mehrere Bots in Reihe und ignoriert Schilde teilweise. |
| `SHOTGUN` | Schrotflinte | Prim | 8x8 | 1.1 | 1/6/36 | 9m | 0 | no | 0.14 | `#FF7043` | yes | 1 | Zerstört `LOW_WALL` | Burst-Waffe gegen Infanterie & Deckung. | Zerschieße gegnerische `LOW_WALL`, damit Schützen frei stehen. |
| `MORTAR` | Mörser | Heavy | 55 | 0.4 | 1/3/18 | 35m | 0 | no | 0.08 | `#FFAB00` | yes | 1 | Indirekt; zerstört `LOW_WALL` | Bogen-Granate über Mauern hinweg. | Markierte Ziele (`F_MARK`) steigern Trefferquote deutlich. |
| `EMP` | EMP-Werfer | Spec | 10 | 0.8 | 1/6/30 | 22m | 0 | no | 0.03 | `#40C4FF` | yes | 2 | Stun `3–5s`; Kettenblitz (`MUD`/Regen `3m`, max 2); `DOME`-Implosion | Störwaffe gegen Schilde, Drohnen & Fahrzeuge. | In Starkregen oder Matsch trifft ein Schuss bis zu 3 Ziele. |
| `SNIPER_RIFLE` | Scharfschützengewehr | Heavy | 80 | 0.65 | 1/5/25 | 35–48m | 0 | no | 0.004 | `#EA80FC` | yes | 2 | Hoher Krit-Schaden auf Distanz | Fernkampf-Waffe für Ghost (Sniper). | Optik-Upgrades erhöhen Reichweite bis auf `48m`. |
| `FLAMETHROWER` | Flammenwerfer | Prim | 14 | 10.0 | 1/40/160 | 8m | 0 | no | 0.12 | `#FF6D00` | yes | 2 | Kegel; DoT; kontert `BUSH`/`BLIZZARD`; `-20%` bei Regen | Kurzstrecken-Flächenwaffe gegen Deckung. | Brennt getarnte Gegner aus `BUSH` und taut Eis-Debuffs auf. |
| `ROCKET_LAUNCHER` | Raketenwerfer | Heavy | 110 | 0.45 | 1/2/10 | 38m | 0 | no | 0.02 | `#FF5252` | yes | 3 | Explosiv; zerstört `LOW_WALL` & `BREACH_WALL` | Anti-Panzer- und Breschen-Waffe. | Spar Raketen für Siege-Tanks, Juggernauts und Sollbruchstellen. |
| `MINIGUN` | Minigun | Heavy | 12 | 16.0 | 1/120/480 | 24m | 0 | no | 0.08 | `#FFD54F` | yes | 3 | `1.0s` Spin-Up; `-20%` Move beim Feuern | Rotations-MG des Juggernauts. | Vor Ecken kurz anlaufen lassen, bevor du hervortrittst. |
| `HEAVY_MORTAR` | Schwerer Mörser | Chassis | 85 | 0.35 | 1/4/20 | 45m (90m Deploy) | 0 | no | 0.07 | `#FF9100` | yes | 3 | Deploy `+25%` Rate auf `F_MARK`; `ILLUMINATION_MORTAR` | Langstrecken-Artillerie des Walkers. | Nur im `HALTEN`-Modus erreicht er maximale Reichweite. |
| `AUTO_CANNON` | Autokanone | Chassis | 28 | 4.0 | 1/24/120 | 30m | 0 | no | 0.03 | `#FFB74D` | yes | 3 | Light-APC Hauptwaffe | Schnelle Fahrzeug-Kanone. | Stark gegen Infanterie und leicht gepanzerte Drohnen. |
| `TANK_CANNON` | Panzergeschütz | Chassis | 135 | 0.35 | 1/10/30 | 42m | 0 | no | 0.015 | `#FF3D00` | yes | 3 | Explosiv; zerstört `LOW_WALL`/`BREACH_WALL` | Hauptgeschütz des Siege-Tanks. | Mit Laser-Designator `+25%` Präzision und `+15m` Reichweite. |
| `COAX_MG` | Koax-MG | Chassis | 11 | 10.0 | 1/80/400 | 24m | 0 | no | 0.06 | `#FFE082` | yes | 3 | Siege-Tank Sekundärwaffe | Nahverteidigung gegen Infanterie/Hunde. | Hält Minen-Hunde und `MOLE_SAPPER` fern. |
| `POINT_DEFENSE_LASER` | Punkt-Abwehr-Laser | Chassis | 12 | 5.0 | 0/Inf/Inf | 14m | 0 | no | 0.01 | `#76FF03` | yes | 2 | Intercepts missiles/mortars in `8m` | Abfang-Laser der Interceptor-Drone. | Parke die Drohne direkt über deiner Artillerie oder deinen Panzern. |
| `EMERGENCY_PISTOL` | Notfall-Energiepistole | Fallback | 5 | 0.5 | 0/Inf/Inf | 12m | 0 | no | 0.05 | `#90A4AE` | no | 0 | Aktiv bei `ammo==0` (`2.0s` CD) | Automatische Reservewaffe ohne Munitionskosten. | Nur zum Selbstschutz bis `Mule-Bot` oder `AMMO_BOX` eintrifft. |

- **`WEAPON_UPGRADE_CONFIG` (Lv 1..5 pro Waffe im Roster)**:
  - Pro Stufe: Optik/Reichweite `+10%` (Sniper bis `48m`) | Lauf/Präzision `-12% spread` | Magazin/Reserve `+20%` | Kaliber/Schaden `+10%`.
  - Kosten: `Lv1->2: 80` | `Lv2->3: 150` | `Lv3->4: 260` | `Lv4->5: 400 Scrap` | Power-Score `+40/Lv`.

## 4. ITEMS, MINEN, GADGETS, SEISMISCHE KONTER & LUFTPOST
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

- `CARGO_DRONE` Basis: `60 HP`, Normal `y=6.0m` (Fallschirm-Sinkflug `3.0s`, `windVec`-Drift `1–2m` leicht / `8–12m` Sturm), Tiefflug `y=2.5m` (`<1m` Drift, leicht abschießbar).

## 5. MASTER CHIP CATALOG (`CHIP_COSTS` — ALLE 62 EINDEUTIGEN CHIPS)
*Hinweis Konsolidierung:* Frühere Add-on-Header nannten `57` Chips; im Spec-Körper existieren `62` eindeutige IDs (inkl. `A_BURROW_MINE`, `A_RECOVER_CORE`, `A_TOW_ALLY`, `C_LOW_VISIBILITY`, `F_REQUEST_SUPPLY`) -> alle `62` verbindlich enthalten.
Farben: `SENSOR=#00D8FF` (`15`) | `AKTION=#00E676` (`26`) | `BEDINGUNG=#FFC400` (`15`) | `FUNK=#D500F9` (`6`) | `FEHLER=#FF1744`.

### 5.1 SENSOR (15, blau `#00D8FF`)
| ID | Pkt | Unlock | Parameter / Regel | shortDesc | proTip |
|---|---:|---|---|---|---|
| `S_RADAR` | 1 | `[P1]` | `10/20/30m`; Filter Feind/Freund/Ziel/Gefahr | Scannt Umgebung unabhängig von Sichtlinie. | Unverzichtbar bei Nebel, Nacht und Sandsturm. |
| `S_LOS` | 1 | `[P1]` | Freie Sichtlinie (`Voxel-DDA`) | Prüft direkte Sichtlinie zum Ziel. | Kombiniere mit `C_NO_LOS` für automatisches Flankieren. |
| `S_HP` | 0 | `[P1]` | Eigene HP % | Meldet eigenen Gesundheitszustand. | Kostenlos — ideal für jeden Bot-Stapel. |
| `S_AMMO` | 0 | `[P1]` | Magazin + Reserve % | Meldet eigene Restmunition. | Kostenlos — Grundlage für Munitions-Disziplin. |
| `S_THREAT` | 1 | Scrap `100` | `5/10/15m` | Erkennt akute Bedrohungsstärke in Nähe. | Hilft Mules & Snipers rechtzeitig auszuweichen. |
| `S_COVER` | 1 | `[P1]` | `5/10m` | Findet nächste `LOW_WALL`/Wrack-Deckung. | Pflicht für `Hunter` und `Aegis`. |
| `S_OBJECTIVE` | 1 | `[P1]` | Extraktion/Pedestal/Schott/Relais/Resupply | Liefert Richtung & Distanz zum Missionsziel. | Verhindert Stehenbleiben nach gewonnener Schießerei. |
| `S_ALLY` | 1 | Scrap `100` | Radius; Filter braucht Ammo/Reparatur | Findet Verbündete mit Nachschubbedarf. | Pflicht-Sensor für `Mule-Bot` & `Techniker`. |
| `S_SOUND` | 2 | Scrap `120` | `15m` ohne LOS; erkennt `A_BURROW` | Hört Schritte, Schüsse & Tunnelbohrer ohne Sicht. | Kontert `BUSH`-Verstecke und `MOLE_SAPPER`. |
| `S_DANGER_ZONE` | 1 | Scrap `100` | Hazards/Minen/Granaten/Geysire | Warnt vor Boden-Gefahren im Umfeld. | Erhöht Überlebensrate bei `AIRSTRIKE`/`THERMAL_VENT`. |
| `S_ROLE` | 1 | Scrap `100` | `front/mid/back/flank` | Liest abgeleitete Cluster-Rolle aus. | Erlaubt universelle Chip-Builds für alle Formationen. |
| `S_CHOKEPOINT` | 2 | Scrap `120` | Engstelle `<3m` | Erkennt schmale Durchgänge für Hinterhalte. | Ideal mit `A_MINE` oder `A_OVERLOAD` kombinierbar. |
| `S_OPTIMAL_RANGE` | 1 | `[P1]` | Waffen-`optimalRange` | Prüft ideale Kampfdistanz (spart Ammo). | Teil des `Ghost`-Overclock-Synergie-Sets. |
| `S_CROWD_COUNT` | 1 | Scrap `120` | `>=N(2/3/5)` in `5/10/15m` | Zählt Feindansammlungen im Radius. | Perfekter Auslöser für `A_OVERLOAD` & `A_GRENADE`. |
| `S_SUPPRESSED` | 1 | Scrap `120` | `10m` Cluster unter `SPERRFEUER` | Erkennt aktives gegnerisches Sperrfeuer. | Löst `A_SMOKE_COVER` oder `A_DOME_SHIELD` aus. |

### 5.2 AKTION (26, grün `#00E676`)
| ID | Pkt | Unlock | Parameter / Regel | shortDesc | proTip |
|---|---:|---|---|---|---|
| `A_MOVE` | 1 | `[P1]` | Ziel, Tempo | Bewegt Bot über `2D-BFS` zum Ziel. | Mit `S_OBJECTIVE` für selbstständigen Vorstoß. |
| `A_FIRE` | 1 | `[P1]` | `Einzelschuss`/`Salve`/`Sperrfeuer` | Feuert auf gewähltes Ziel. | Sperrfeuer unterdrückt Gegner hinter `LOW_WALL`. |
| `A_WAIT` | 0 | `[P1]` | `3/5/10s` | Hält Bot kontrolliert an Ort & Stelle. | Nützlich in Hinterhalts- oder Deploy-Builds. |
| `A_COVER` | 1 | `[P1]` | Nächste Deckung | Rennt zur nächsten verfügbaren Deckung. | Bei `C_UNDER_FIRE` überlebensrettend. |
| `A_PEEK` | 1 | Scrap `100` | `1/2s` | Lehnt kurz aus Deckung und schießt. | Reduziert eingesteckten Schaden für `Hunter`. |
| `A_INTERACT` | 1 | Scrap `100` | `2s`..`4s` Kanal | Aktiviert Pedestal, Schalter, Schott, Relais, Hack. | Ermöglicht autonome `GATE`-Taktik und Relais-Eroberung. |
| `A_RETREAT` | 1 | Scrap `100` | `5/10m` | Zieht sich sicher von Feinden zurück. | In Prio 5 mit `C_HP_BELOW 40%` legen. |
| `A_FLANK` | 2 | Scrap `120` | `links`/`rechts`, `10m` | Umgeht gedecktes Ziel seitlich. | Kontert frontale `Aegis`-Schilde zuverlässig. |
| `A_MINE` | 2 | Scrap `120` | `prox`/`c4`; NICHT `mine_dog` | Legt Standard-Mine an Position. | Mit `S_CHOKEPOINT` an Engpässen platzieren. |
| `A_GRENADE` | 2 | Scrap `120` | Bogenwurf | Wirft Granate auf Zielposition. | Stark gegen `S_CROWD_COUNT` oder `LOW_WALL`. |
| `A_SHIELD` | 2 | Scrap `120` | `Aegis`-only (`3s`, `10s` CD) | Aktiviert `110°`-Frontschild. | Mit Kondensator-Umbau sinkt CD auf `7s`. |
| `A_HEAL` | 2 | Scrap `120` | `+30% HP`, `2s` Kanal; `Engi` | Repariert Verbündeten oder Fahrzeug. | Unter `DOME_SHIELD` (`C_SHIELD_ACTIVE`) sicher ausführen. |
| `A_RESUPPLY_ALLY` | 1 | `[P1]` | `+100%` Reserve, `2s` (`1s` Turbo); `Mule` | Munitioniert verbündete Einheit voll auf. | Mit `pendulumMode=true` sicher zwischen Front & Basis pendeln. |
| `A_TAUNT` | 1 | Scrap `100` | `5s` Aggro-Zug | Zieht Gegner-Fokus auf sich. | Nur auf gepanzerten Bots (`Aegis`, `Juggernaut`) nutzen. |
| `A_PLACE_MINE` | 1 | Scrap `100` | `mine_dog`-only (3 Bauch-Minen) | Setzt eine mitgeführte Bauch-Mine ab. | Hund kehrt nach 3 Minen automatisch zum Resupply zurück. |
| `A_OVERLOAD` | 3 | Kit `450` | `Juggernaut`-only; `1.5s` Warnung, `120 DMG`, `6m` | Zündet Reaktor-Sprengung (Bot -> Repair-Bay). | Reißt `BREACH_WALL`, `LOW_WALL` und `GATE` sofort ein. |
| `A_SMOKE_COVER` | 1 | Scrap `120` | `SMOKE_GRENADE`/APC-Rauch | Wirft Rauch zwischen sich und Hauptfeind. | Hilft `Mule-Bot` & `Engi` beim Überqueren langer Achsen. |
| `A_TOW_OR_ESCORT` | 1 | Scrap `180` | `3m` Abstand; `<80% HP` -> `A_HEAL` | Eskortiert Panzer/Juggernaut & heilt automatisch. | Kern-Chip für den `Techniker (Engi)` im Panzer-Verband. |
| `A_DOME_SHIELD` | 2 | Scrap `180` | Wirft `DOME_SHIELD` (`r=4m`) | Stellt beidseitige Schutz-Kuppel auf. | Ideal bei `S_SUPPRESSED` oder `C_ALLY_DOWN`. |
| `A_BURROW` | 2 | Scrap `180` | `mole_sapper`-only; `18s` CD, `18m`/`26m` | Gräbt unter Mauern, Kuppeln & Minen hindurch. | Achte auf `SEISMIC_THUMPER` & tiefe Gräben. |
| `A_PLANT_C4` | 2 | Scrap `180` | `mole_sapper`-only; `5s`, `180`/`110 DMG` | Heftet Zeitzünder-C4 an Panzer/Turm/Mauer. | Taucht danach sofort wieder ab, falls CD frei ist. |
| `A_BURROW_MINE` | 1 | Scrap `120` | `mole_sapper`-only; `GLUE`/`PROX` | Legt beim Auftauchen Hinterhalt-Mine ab. | Bremst verfolgende Verteidiger im Rücken aus. |
| `A_SAPPER_DETONATE` | 1 | Scrap `120` | `mole_sapper`-only; `5m`, `160 DMG` | Notfall-Selbstsprengung bei Abfang. | Kopple mit `C_HP_BELOW 25%` für maximalen Schaden. |
| `A_GROUND_SLAM` | 1 | Scrap `150` | `juggernaut`/`siege_tank`; `12s` CD, `6m`, `45 DMG`, `4m` KB | Bodenschlag gegen nahe Tunnelbohrer. | Mit `C_UNDERGROUND_NEAR` perfekt automatisierbar. |
| `A_RECOVER_CORE` | 1 | Scrap `120` | `engi`/`mule`; `25m` Scan, `3s` Bergung | Birgt Speicherkern gefallener Veteranen (`Rang>=1`). | Zündet vorher automatisch Rauch, falls verfügbar. |
| `A_TOW_ALLY` | 1 | Scrap `120` | `light_apc`/`siege_tank`/`mule`; `<15% HP` in `25m` | Klinkt Abschleppseil ein & zieht in Deckung. | Rettet teure Panzer vor dem Totalverlust. |

### 5.3 BEDINGUNG (15, gelb `#FFC400` — Tags unter Aktionskarten)
| ID | Pkt | Unlock | Parameter | shortDesc | proTip |
|---|---:|---|---|---|---|
| `C_HP_BELOW` | 1 | `[P1]` | `20/40/60%` (auch `25/30%`) | Wahr unter eingestellter HP-Schwelle. | Prio-5-Anker für Rückzug, Naniten oder Overload. |
| `C_HP_ABOVE` | 1 | Scrap `100` | `40/60/80%` | Wahr über eingestellter HP-Schwelle. | Sperrt riskante Sturm-Aktionen bei Verletzung. |
| `C_NO_LOS` | 1 | Scrap `100` | — | Wahr ohne Sichtlinie zum Ziel. | Standard-Trigger für `A_FLANK` oder `A_MORTAR`. |
| `C_HAS_LOS` | 1 | `[P1]` | — | Wahr bei freier Sichtlinie. | Spart Munition, verhindert Wand-Dauerfeuer. |
| `C_ENEMY_NEAR` | 1 | `[P1]` | `5/10/15m` | Wahr wenn Gegner im Nahbereich. | Gut für `A_GROUND_SLAM` oder `A_RETREAT`. |
| `C_NO_ENEMY` | 1 | Scrap `100` | `10/20m` | Wahr wenn Umgebung feindfrei ist. | Optimal für sicheres `A_HEAL` oder `A_RESUPPLY_ALLY`. |
| `C_AMMO_LOW` | 1 | `[P1]` | `25/50%` | Wahr bei knapper Munition. | Löst `F_REQUEST(Ammo)` oder `F_REQUEST_SUPPLY` aus. |
| `C_AMMO_EMPTY` | 0 | `[P1]` | `0` Schuss | Wahr bei komplett leerer Munition. | Kostenlos — sollte in jedem Bot auf Prio 5 liegen. |
| `C_TARGET_MARKED` | 1 | Scrap `100` | Durch `Scout`/`Spotter`/`AWACS` | Wahr wenn Ziel teamweit markiert ist. | Aktiviert Overclock-Synergie auf `Ghost` & `Mortar`. |
| `C_ALLY_DOWN` | 1 | Scrap `100` | Team-Verlust erkannt | Wahr sobald Verbündeter ausfällt. | Perfekt für `A_DOME_SHIELD` oder `A_RECOVER_CORE`. |
| `C_IN_COVER` | 1 | Scrap `100` | Hinter `LOW_WALL`/Wrack | Wahr wenn Bot gedeckt steht. | Ermöglicht `A_PEEK` statt blindem Vorlaufen. |
| `C_UNDER_FIRE` | 1 | Scrap `100` | Treffer in letzten `2.0s` | Wahr unter akutem Beschuss. | Triggert `A_COVER`, `A_SHIELD` oder Alarm-Sprung. |
| `C_SHIELD_ACTIVE` | 1 | Scrap `120` | Eigenes Schild/`DOME_SHIELD` `<4m` | Wahr innerhalb aktivem Schutzschild. | Ermöglicht sicheres Heilen unter Kuppelfeuer. |
| `C_LOW_VISIBILITY` | 1 | Scrap `120` | `effectiveSightRange < 25m` | Wahr bei Nacht, Nebel, Sand-/Schneesturm. | Löst automatisch `FLARE_GRENADE` aus. |
| `C_UNDERGROUND_NEAR` | 1 | Scrap `120` | Grabender `MOLE_SAPPER` nahe | Wahr bei seismischer Tunnel-Aktivität. | Pflicht-Tag für `A_GROUND_SLAM` bei Panzern. |

### 5.4 FUNK (6, violett `#D500F9`)
| ID | Pkt | Unlock | Parameter | shortDesc | proTip |
|---|---:|---|---|---|---|
| `F_REPORT` | 1 | Scrap `100` | Feindkontakt/Position/HP kritisch | Meldet Status ans eigene Squad. | Verbessert Team-Wahrnehmung im Leitposten. |
| `F_REQUEST` | 2 | Scrap `120` | Deckung/Feuer/Ammo/Reparatur (`1x/10s`) | Fordert gezielte Team-Hilfe an. | Triggert Pendel-Logistik bei `Mule`/`Engi`. |
| `F_MARK` | 1 | Scrap `100` | `10s` (Scout `5s` Basis; Spotter auto) | Markiert Ziel teamweit auf Minimap. | Pflicht für Sniper-, Mortar- & Minen-Hund-Synergien. |
| `F_SYNC` | 2 | Scrap `120` | Warte auf Freund in `10m` | Synchronisiert Vorstöße zweier Bots. | Verhindert einsame Selbstmord-Läufe von Scouts. |
| `F_DISTRESS_BEACON` | 1 | Scrap `180` | Notruf an `Mule`/`Engi` + HUD-Alarm | Sendet priorisierten Notruf + Alarm-Sprung. | Ideal auf teuren Panzern und 3-Sterne-Aces. |
| `F_REQUEST_SUPPLY` | 1 | Scrap `120` | Bei `<20%` Ammo/HP Rauch-Signal | Fordert Auto-`CARGO_DRONE`-Luftpost an. | Nur sinnvoll bei gekaufter Luftpost-Charge. |

- **`OVERCLOCK_SYNERGIES` (`300 Scrap` Lizenz, goldenes Zahnrad, `+10%` Spezialisierungs-Bonus)**: z.B. `Ghost` (`S_OPTIMAL_RANGE`+`C_TARGET_MARKED`+`A_FIRE` -> `+10%` Krit) | `Engi` (`S_ALLY`+`C_SHIELD_ACTIVE`+`A_HEAL` -> `+10%` Repair-Speed) | `Hunter` (`S_COVER`+`C_IN_COVER`+`A_PEEK` -> `+10%` Reload) | `Mole-Sapper` (`A_BURROW`+`A_PLANT_C4` -> Tunnel-Range `18m -> 26m`).
- **`ENV_REFLEX_MODES` (`0` Chip-Punkte, oben rechts im Chip-Editor)**: `AUTO_TACTICAL` (Default: `Scout`/`Ghost` Licht aus nachts, Panzer an; bei Sturm/Nebel auf Sichtweite vorrücken) | `AGGRESSIVE_LIGHTS` (immer an) | `STEALTH_DARK` (nachts immer aus).

## 6. BLACK MARKET PROTOTYPE MODS (`BLACK_MARKET_PROTOTYPES_CATALOG` — EXAKT 6)
Erscheint nach Sieg / alle `5` Survival-Wellen (`3` zufällige Angebote; max. `1` Mod/Bot; unranked/custom abschaltbar).
| ID | Scrap | Bonus | Nachteil / Regel | shortDesc | proTip |
|---|---:|---|---|---|---|
| `MOD_OVERCHARGED_CAPACITOR` | 65 | `+20%` Feuerrate | Überhitzt nach `4.0s` Dauerfeuer für `1.5s` | Übertakteter Kondensator für Burst-Power. | Auf Salven- oder Scharfschützen-Waffen fast ohne Nachteil. |
| `MOD_CERAMIC_REACTIVE` | 75 | Erster Raketen-/Mörser-/C4-Hit `-85% DMG` | `1x` pro Match | Keramik-Reaktivschicht gegen Sprengtreffer. | Pflichtschutz für `Siege-Tank` und `3-Sterne-Aces`. |
| `MOD_WHISPER_SERVOS` | 55 | `-50%` Schritt-Lautstärke (`S_SOUND`) | — | Flüster-Servos selbst für schwere Einheiten. | Macht `MOLE_SAPPER` und `Juggernaut` kaum hörbar. |
| `MOD_TURBO_INJECTOR` | 60 | `+18%` Bewegungs-Speed | `-10%` max. Schild-Kapazität | Leistungs-Injektor für schnelles Flankieren. | Ideal für `Scout`, `Minen-Hund` oder `Light-APC`. |
| `MOD_SALVAGE_MAGNET` | 50 | Bergung `1.5s` statt `3.0s`, Scrap `+25` statt `+15` | — | Hochleistungs-Bergungsmagnet für Wracks. | Bezahlt sich für `Engi`/`Mule` nach zwei Einsätzen selbst. |
| `MOD_SOLAR_HARVESTER` | 70 | Tag (`07:00–18:00` ohne Extremsturm): `+2 HP/s`, `+15%` Funk-Energie | Nacht/`SANDSTORM`/`DENSE_FOG`/`BLIZZARD` -> **Thermokern-Modus** (`+1 HP/s` im Stillstand) | Solar- & Thermokern-Generator für Dauerbetrieb. | Add-on 11: in keinem Wetter oder Nacht-Match nutzlos. |

## 7. CHASSIS SPECIALIZATIONS, COMMAND UPGRADES & CAMO SKINS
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

## 8. SCRAP ECONOMY, COMMAND POST, FIELD TACTICS, SECTORS & WRECKS
- **`SCRAP_INCOME`**: Bootcamp `10x +50 = 500` | `solo_std`/`squad_vs_squad`: `+60` Sieg / `+25` Niederlage | `solo_large`/`mass_warfare`: `+120` / `+50` | Liga: `+80`/Runde + `+200` Meister | Kills: `+5` Bot / `+25` Panzer,Juggernaut,`ROGUE_TANK` / `+2` Assist | `FORWARD_RELAY` `+10` | `A_RESUPPLY_ALLY`/`A_HEAL` `+5` (max `3x`/Match) | `CHALLENGES` `+100..250` | `ACE_BOUNTY`: `+15` (2★) / `+30` (3★) | `2v2v2` Dominanz-Bonus `+25%` Scrap vs Führenden | `Testarena`/`Training`: `0` (max `+10` Tages-Übungsbonus).
- **`SCRAP_COSTS`**: Repair-Bay Sofort: `0` (1 Match Pause) / `15` (Infanterie/Drohne) / `35` (Juggernaut/Panzer) | Sektor-Tech: T1 `100` / T2 `180` / T3 `250` | `INTEL_BRIEFING_COST=15`.
- **`COMMAND_POST_CONFIG`**: Relay HP `600` (`900` Upgrade/2v2/Bastion, `1200` in 2v1); `commandEnergy` Max `100` (`130` Upgrade), Regen `8/s` (`10/s` Team 2v2/2v2v2, `16/s` mit `FORWARD_RELAY`, `+10%` Solar Trickle, `+30%` `FINAL_PUSH_OVERDRIVE`); Costs: `Go-Code=15`, `Waypoint/Corridor=20`, `Stance=10`, `Ghost-Ping=25` (`6.0s`), `Live-Chip-Override=30` (`12.0s`, Prio `4.5`), `Cargo-Drone=45`, `Recon-Sweep=60`, `Tactical-Drop-Pod=80`; Relay `<50% HP`/EMP -> `1.5s` Latenz; `goCodeTimeoutSec=8.0`.
- **`FIELD_TACTICS_CONFIG`**: `WRECK_SALVAGE` `3.0s` (`1.5s` Magnet) -> `+50% Ammo & +25% HP` (`6m`) ODER `+15 Scrap` (`+25` Magnet); `IFF_JAMMING` `4.0s` (`Relais <25%` oder `EMP_PYLON`/`EMP_BOMBING` `10m`); `VIRUS_INJECTION` `3.5s` (`Scout`/`Engi` an feindl. Turret/Pylon) vs neutral `AUTO_TURRET` `2.0s`; `NEUTRAL_HARDPOINT` `4.0s`; `Leech`-Sabotage `8.0s`; `FORWARD_RELAY` `3.0s` (Uplink `1.0s`, unbegrenzter Drohnen-Funk).
- **`SECTOR_BUDGET_CONFIG` & `SECTOR_UNLOCKS`**: Budget `25` (`60x60`) / `60` (`100x100`), max `40%` Fallen; Niemandsland `12–16m`; min `2` Pfade (min `1` `>=3m`). Kosten: Start `LOW_WALL(1)`, `HIGH_WALL(3)`, `MINE_PROX(2)` | T1 `BUSH(1)`, `MINE_GLUE(2)`, `ALARM(2)` | T2 `EMBRASURE(2)`, `MINE_ACID(3)`, `TIMING_LASER(3)` | T3 `SWITCH+GATE(4)`, `CHARGE_PAD(3)`, `Wetterfeste Minen-Mod` (`20%->10%` Blindgänger).
- **`NEUTRAL_OBJECTS_CONFIG`**: `AUTO_TURRET` (`180 HP`, `BURST`/`MG`, 360°) | `ROGUE_TANK` (unhackbarer `Light-APC`/`Siege-Tank`, Bonus-Scrap) | `EMP_PYLON` (`20s` CD, `10m` EMP) | `TILE.JAMMER` (`120 HP`, `10m` Drohnen-Block, max `2`/Sektor).
- **`WRECK_DECAY_CONFIG`**: Klein (`scout`,`hunter`,`mine_dog`,`drones`): `4–6` Debris, `1.5s` Fall, sinkt nach `8.0s` | Schwer/Veteran (`siege_tank`,`juggernaut`,`light_apc`,`heavy_mortar_walker`, alle `Rang>=1`): Phase 1 (`0–2.0s` Cook-Off, `>60%` Ammo = `+50%` Radius/DMG), Phase 2 (`2–60s` brennt `15s`, Rauch+`LOW_WALL`-Deckung), Phase 3 (`>60s`/geborgen -> absinken).

## 9. ENVIRONMENT, WEATHER, AIR EVENTS & GROUND EVENTS
- **`TIME_OF_DAY_CONFIG`**: `05:00–07:30` Morgen (`DAWN_MIST -20%` bis `08:00`, kühles Licht) | `07:30–17:30` Tag (`100%` Sicht, `+10%` `SOLAR_TRICKLE`) | `17:30–20:00` Abendstunde (`-15%` gegen Sonne) | `20:00–05:00` Nacht (`-40%` Sicht; Scheinwerfer `25m` Sicht / `60m` sichtbar, Schleichfahrt `10m`).
- **`TIME_FLOW_PRESETS`**: `STATIC=0x` | `REALTIME=1x` | `TACTICAL_CYCLE=60x` (`1 Min=1h`) | `EXPEDITION_CYCLE=96x` (`15 Min=24h`) | `TIMELAPSE_MATCH_CLOCK` (z.B. `10 Min=144x`, `60 Min=24x` bis `06:00`).
- **`SEASONS_CONFIG`**: `SUMMER` (trocken, Staub, `100%` Traktion) | `AUTUMN` (rostrot `BUSH`, Laub, mehr Regen) | `WINTER` (Schnee, `25%` `TILE.ICE`, Schneefall) | `INDUSTRIAL` (Taktik-Schiefer & Stahl, Standard).
- **`EXTREME_WEATHER_CONFIG`**:
  - `RAIN_LIGHT` (`15s` Warnung): Sicht `-15%`, `FLAMETHROWER -20%`.
  - `RAIN_HEAVY`: Boden -> `MUD` (`0.65x` Speed), Säure neutralisiert (`2s`), Minen-Blindgänger `20%` (`10%` Mod, `ROLLING_MINE` immun) alle `10s`, Schilde `-20%` Dauer, EMP-Kettenblitz (`1.5s`, `3m`, max 2).
  - `DENSE_FOG` (`fogDensity 0..1`): Sicht `15–30m` (`Spotter-Drone -20%` weniger Malus) | *shortDesc*: Dichter `FogExp2`-Nebel | *proTip*: `AWACS-Rover` & `S_SOUND` schalten ihn faktisch aus.
  - `SANDSTORM` (`intensity 0..1`): Sicht `12–18m`, orange-gelber Sturm, `Spotter-Drone -15%` Speed | *proTip*: `Ghost` braucht `F_MARK`; Nahkämpfer dominieren.
  - `BLIZZARD` (`WINTER`): Sicht `18m`, `ICE`-Ausbreitung, `-15%` Feuerrate | *proTip*: `FLAMETHROWER` oder `CHARGE_PAD` brechen Vereisung.
  - `ION_STORM`: Funk-Kosten `+25%`, `S_RADAR -30%`, Energieschilde `+15%` schneller | *proTip*: Spart teure Overrides und spielt schildlastig.
- **`AIR_EVENTS_CONFIG` (3-Schritt-Warnung: `T-6.0s` Sound/Schneise, `T-2.0s` Zielkreis, `T=0s`)**: `SUPPLY_DROP` (Fallschirm-Ammo/Medkit/Booster) | `AIRSTRIKE_RUN` (`4–6` Bomben, `50 DMG`, zerstört `LOW_WALL`/`BUSH`, Rauch) | `EMP_BOMBING` (`15m`, `5.0s` Disable, 0 DMG) | `FLARE_DROP` (`25m`, `15.0s` hebt Nebel/Regen/Dunkelheit auf) | `ROGUE_REINFORCEMENT` (`NEUTRAL_HOSTILE` in Flanke des Führenden).
- **`GROUND_EVENTS_CONFIG` (`T-4.0s` Boden-Warnung)**:
  - `EARTHQUAKE` (`3.0s`, zerstört `30%` beschaed. `LOW_WALL`, öffnet `1–2` `BREACH_WALL`, löst `MINE_PROX` aus) | *proTip*: Öffnet unverhoffte Panzer-Korridore.
  - `THERMAL_VENT` (`2–4` Geysire, `r=6m`, `15.0s`, Kern `3m=5 DMG/s`, Ring=`SMOKE`) | *proTip*: Treibt `HALTEN`-Stellungen aus Deckungen.
  - `GROUND_SURGE` (EMP-Ring `0->45m` in `4.0s`, entlädt Schilde, `AUTO_TURRET` `4.0s` aus) | *proTip*: Timing für `GO_A`-Sturm nutzen.
  - `SINKHOLE_MUD` (`r=12m` `TILE.MUD`, `0.55x` Speed, `25.0s`) | *proTip*: Bremst Panzerangriffe auf offenem Feld ab.

## 10. PROGRESSION, RANKS, TROPHIES, CONTRACTS, MODES & NET
- **`VETERAN_RANKS_CONFIG`**: Rang 0 (`0–2` Kills, Rekrut) | Rang 1 (`3–7`, Veteran, 1★, `+5%` Reload, leichte Kampfspuren) | Rang 2 (`8–14`, Elite, 2★, `+10%` Präzision, Gold-Visier, Kopfgeld `+15`) | Rang 3 (`15+`, Ace, 3★, **`+1` Bonus-Chip `[ACE-RESERVE-SLOT]`**, Streifen, Kopfgeld `+30`). `CORE_RECOVERY`: `60s` Timer, Rettung bewahrt `50%` Kills/Sterne.
- **`COMMANDER_RANKS_TABLE` (10 Ränge)** — XP: Sieg `+120`, Teilnahme `+50`, Ziel `+60`, Kern `+35`, Auftrag `+80..250`, Survival-Welle `+15`.
  `1:ROOKIE(0)` | `2:CORPORAL(250, +1 Squad-Preset)` | `3:SERGEANT(750, Silber-Badge)` | `4:LIEUTENANT(1500, Wappen-Symbole)` | `5:CAPTAIN(3000, Gold-Badge+Licht)` | `6:MAJOR(5500, +1 Loadout-Slot)` | `7:COLONEL(9000, OBSIDIAN_COMMAND)` | `8:BRIGADIER(14000, Holo-Podest)` | `9:FLEET_ADMIRAL(20000, Gold-Platin-Rahmen)` | `10:SUPREME_COMMANDER(30000, APEX_COMMANDER-Holo)`.
- **`TROPHY_CABINET_MILESTONES` (12 Hologramme im Hangar)**:
  `1:T_FIRST_ACE` (Erster 3-Sterne-Ace) | `2:T_SURVIVAL_25` (Welle 25 Survival) | `3:T_MOLE_HUNTER` (5 Tunnelbohrer abgefangen) | `4:T_HEX_CHAMPION` (2v2v2-Champion) | `5:T_BASTION_GUARD` (Bastion Welle 5 überlebt) | `6:T_CORE_SAVIOR` (5 Veteranen-Kerne geborgen) | `7:T_NIGHT_GHOST` (Nacht-Sieg ohne Scheinwerfer) | `8:T_CHAIN_REACTION` (2 Panzer durch Ammo-Rack zerstört) | `9:T_ARCHITECT` (Custom-Arena + Kampagne erstellt) | `10:T_MASTER_CODER` (Overclock-Synergie aktiviert) | `11:T_CAMPAIGN_HERO` (Bootcamp 10/10 abgeschlossen) | `12:T_SUPREME` (Rang 10 `SUPREME_COMMANDER`).
- **`CONTRACT_GENERATOR_TEMPLATES`**: `3` Daily (`24h`) + `2` Weekly (`7d`, `+350..500 Scrap` + Skin-Chance) + `1x` freier Daily-Reroll. Tiers: T1 `<1150` (`+60..80`), T2 `1150–1450` (`+120..160`), T3 `>1450` (`+200..250` + Skin-Chance).
- **`MISSION_RANK_THRESHOLDS`**: `S` (Optimalzeit, `0` Verluste, Sekundärziel) | `A` (`<=1.3x` Zeit, `<=1` Verlust) | `B` (`<=1.7x` Zeit) | `C` (Abgeschlossen).
- **`MATCH_TIMER_PRESETS`**: `10` | `15` | `30` | `45` | `60` Min | `ENDLOS` (nur Survival); `FINAL_PUSH_OVERDRIVE` letzte `90s`; `TACTICAL_CEASEFIRE`: `2` Pausen/Allianz (`3:00` max), `12:00` Match-Cap, `5s` Resume-Countdown.
- **`NET_CONFIG` & `SPECTATOR_LIMITS`**: Stern-Topologie (`1` Host + max `5` Clients), `20–30 Hz` Input, `50ms` Interpolation, `maxSpectators=2`, `webrtcAudioBitrate=24kbps Opus`, `WEGO`: `45s` Plan / `30s` Sim (`<5 KB`/Runde), P2P-Leaderboard-Merge `<3 KB`, `LEADERBOARD_INTEGRITY_HASH` (Hash aus `balanceConfig`-Version + Match-Telemetrie).
- **`ENDLESS_SURVIVAL_CONFIG`**: `Extract-or-Push` alle `5` Wellen (Scrap-Multiplikator auszahlen vs Risiko + Schwarzmarkt), `4` Mutatoren alle `5` Wellen (`Nachtschicht`, `Boden-Instabilität`, `Panzer-Kolonne`, `EMP-Gewitter`), `TACTICAL_DROP_POD` `80E`.
- **`TRAINING_FOCUS_TEMPLATES` (6)**: `ANTI_TANK` | `SNIPER_FOG_RECON` | `MINEFIELD_BREACH` | `FORTRESS_SIEGE` | `LOGISTICS_ENDURANCE` | `BALANCED_SKIRMISH` -> Gegner-Power-Score `[0.92..1.08] * playerPowerScore`.

## 11. GRAPHICS, COLORBLIND, KEYBINDS, COMMS, PREFABS & 114 AUDIO KEYS
### 11.1 `GRAPHICS_PRESETS` (Default: `standard`)
| Preset | Material | Textur | Shadows | Bloom | Anisotropy | PixelRatio | Cull | Wetter-Pool |
|---|---|---|---|---|---|---|---|---|
| `performance` (Alias `low`) | `MeshLambertMaterial` | `128px` | aus | aus | 1x | `<=1.0` | `60m` | reduziert/aus |
| `standard` *(iGPU Default)* | `MeshLambertMaterial` | `128px` | **aus** | aus | 1x | `<=1.5` | `70m` | `1-Draw-Call` |
| `high` | `MeshStandardMaterial` PBR | `256px` | gepoolt dyn. Lights | aus | 4x | `<=1.5` | `75m` | voll |
| `ultra` | `MeshStandardMaterial` PBR | `512px` | `PCFSoftShadowMap` | subtil | 8x | `<=2.0` | `95m` | voll |

### 11.2 `COLORBLIND_PALETTES` & Chip-/UI-Farben
- UI `theme.css`: `bg=#0D1117` | `panel=#161B22` | `border=#30363D` | `mark=#FFD600` | `neutral=#FF9100`.
- Minimap-Formen: `Eigene Allianz=Kreis` | `Gegner 1=Dreieck` | `Gegner 2=Raute`.
| Palette | `TEAM_BLUE` (Allianz A) | `TEAM_RED` (Gegner 1) | `TEAM_GOLD` (Gegner 2) | `DOME_ALLY` / `DOME_ENEMY` |
|---|---|---|---|---|
| `STANDARD` | `#2979FF` | `#FF3D00` | `#FFD600` | `#00E5FF` / `#FF5252` |
| `DEUTERANOPIA` | `#0072B2` | `#E69F00` | `#CC79A7` | `#56B4E9` / `#D55E00` |
| `PROTANOPIA` | `#0072B2` | `#F0E442` | `#56B4E9` | `#009E73` / `#E69F00` |
| `TRITANOPIA` | `#009E73` | `#D55E00` | `#CC79A7` | `#56B4E9` / `#FF3D00` |

### 11.3 `DEFAULT_KEYBINDS_TABLE` (Konfliktfrei + Legacy-Preset)
| Aktion | Default-Taste | Legacy-Preset (`Q/E/R/F/G`) | Kontext |
|---|---|---|---|
| Move / Sprint / Crouch / Jump(+Alarm-Sprung) | `WASD` / `Shift` / `Ctrl` / `Space` | gleich | `EGO` |
| Fire / ADS(+Laser-Designator) | `LMB` / `RMB` | gleich | `EGO` |
| Reload | `R` | `Shift+R` | `EGO` |
| Interact / Salvage / Core / Tow Cable | `E` | `F` | `EGO` |
| Possession Uplink | `F` | `B` | `EGO`/`DRONE` |
| Cmd: Warte hier (`10s`) | `Q` | `Q` | `EGO`/`DRONE` |
| Cmd: Folge mir (`5m`) | `X` | `E` | `EGO`/`DRONE` |
| Cmd: Decke mich | `H` | `R` | `EGO`/`DRONE` |
| Cmd: Flanke L/R | `J` + `1`/`2` | `F` + `1`/`2` | `EGO`/`DRONE` |
| Cmd: Rückzug | `G` | `G` | `EGO`/`DRONE` |
| Taktik-Visier (halten) | `TAB` | gleich | `GLOBAL` |
| Go-Codes (`GO_A`/`B`/`C`) | `1`/`2`/`3` | gleich | `TAB_VISOR`/`DRONE` |
| Re-Boot Unit-Wahl | `1..6` | gleich | `REBOOT` |
| Quick-Chat (12) | `V` | gleich | `GLOBAL` |
| Top-Down Snippet (`14–18m`) | `T` | `V` | `EGO` |
| Drone / Kino-Kamera | `K` | gleich | `GLOBAL` |
| Smart-Ping (Touchpad=`Y` primär) | `Y` / `MouseMiddle` | gleich | `GLOBAL` |
| WebRTC Voice PTT | `C` | gleich | `GLOBAL` |
| Taktischer Waffenstillstand | `P` | gleich | `GLOBAL` |
| Mute Audio | `N` | gleich | `GLOBAL` |
| Kontext-Hilfe / Field Manual Codex / DevMode | `F1` / `Shift+F1` / `F2` | gleich | `GLOBAL` |
| Pause / Einstellungen | `ESC` | gleich | `GLOBAL` |

### 11.4 `QUICK_CHAT_CATALOG` (12, `V`-Taste + Karten-Ping)
`[1] Angriff auf mein Ziel!` | `[2] Sammelpunkt bei GO_A!` | `[3] Flanke decken / Rückzug!` | `[4] Halte Position / Verteidigen!` | `[5] Brauche Luftpost / Munition hier!` | `[6] Reparatur / Techniker benötigt!` | `[7] Bitte Bereich mit Flare ausleuchten!` | `[8] Ziel markiert — Artillerie-Feuer!` | `[9] Tunnelbohrer-Alarm (Untergrund)!` | `[10] Panzer / Ace-Veteran gesichtet!` | `[11] Verstanden / Bin unterwegs!` | `[12] Bitte Waffenstillstand (Kurze Pause)!`

### 11.5 `VOICE_PACKS_PRESETS` & `SQUAD_EMBLEM_CATALOG`
- Voice Packs: `MILITAERISCH_KUEHL` (knapp, präzise Funkcodes) | `PATZIG_SOELDNER` (sarkastisch, locker) | `SYNTH_ANALYTISCH` (trocken, Prozent-/Telemetrie-Stil).
- Emblem: `12` Schildformen x `8` Symbole (`Blitz`, `Totenkopf`, `Zahnrad`, `Schild`, `Maulwurf`, `Adler`, `Stern`, `Fadenkreuz`) + `primaryColor` + `accentColor`.

### 11.6 `EDITOR_PREFABS_CATALOG`
`BUNKER_BASTION (12x12)` (`HIGH_WALL`+`EMBRASURE`+`BREACH_WALL`+`AUTO_TURRET`) | `RELAY_COMPLEX (16x16)` (`FORWARD_RELAY`+`SWITCH+GATE`+`CHARGE_PAD`) | `BRIDGEHEAD_CHOKE (14x10)` (`6m` Engpass+Deckung+`TILE.JAMMER`) | `COVER_CLUSTER (8x8)` (asymmetrisch `LOW_WALL`+`BUSH`).

### 11.7 COMPLETE WEB AUDIO KEY REGISTRY (ALLE 114 EINDEUTIGEN KEYS)
*Alle mit prozeduralem Synth-Fallback; `public/sounds/<key>.(mp3|ogg|wav)` überschreibt.*
- **Waffen (17, Master A.5)**: `club`; `pistol`; `smg`; `burst_rifle`; `mg` (cap `4`); `laser`; `railgun`; `shotgun`; `mortar`; `emp`; `sniper_rifle`; `flamethrower`; `rocket_launcher`; `minigun`; `ricochet`; `weapon_switch`; `empty_click`.
- **Welt (4, Master A.5)**: `crate_break`; `window_break`; `switch_activate`; `door_open`.
- **Bewegung (8, Master A.5)**: `step_player`; `step_scout`; `step_hunter`; `step_aegis`; `step_leech`; `step_dog`; `drone_hum`; `tank_engine`.
- **Bots & Kolonnen (6, Master A.5)**: `bot_alert`; `bot_hit`; `bot_destroy`; `column_spawn`; `aegis_deflect`; `leech_attach`.
- **Pickups & Nachschub (5, Master A.5)**: `pickup_item`; `pickup_medkit`; `pickup_ammo`; `pickup_shield`; `mine_beep`.
- **Possession, Flow & Musik (14, Master A.5)**: `possession_uplink`; `possession_switch`; `possession_reboot`; `command_ack`; `resupply`; `level_start`; `victory`; `player_hit`; `shield_hit`; `player_death`; `defeat_death`; `menu_music`; `ambient_music`; `combat_music`.
- **Add-on 2 (1)**: `overload_alarm`.
- **Add-on 3-v2 (9)**: `ghost_ping`; `breach_blast`; `jammer_hum`; `radar_sweep`; `interceptor_zap`; `relay_capture`; `flyover_jet`; `cargo_drone_hum`; `flare_hiss`.
- **Add-on 5 (2)**: `dome_deploy`; `dome_break`.
- **Add-on 6-v3 (3)**: `net_connect`; `net_invite`; `wego_lock`.
- **Add-on 7 (4)**: `chip_stamp`; `wreck_salvage`; `iff_static`; `vip_rescued`.
- **Add-on 8-v2 (9)**: `earthquake_rumble`; `sandstorm_howl`; `thermal_hiss`; `ground_surge`; `flood_fill_snap`; `flare_ignite`; `cargo_drone_flyby`; `crate_land_thud`; `decoy_trap_buzz`.
- **Add-on 9-v3 (13)**: `eject_whoosh`; `turret_hack_chirp`; `mole_dig_rumble`; `c4_beep_fast`; `thumper_pulse`; `depth_charge_boom`; `ground_slam_thud`; `mag_pulse_snap`; `ceasefire_horn`; `quick_chat_ping`; `overdrive_siren`; `ammo_cookoff_boom`; `smart_ping_chirp`.
- **Add-on 10-v2 (4)**: `contract_complete_fanfare`; `replay_laser_ping`; `mvp_spotlight_hum`; `black_market_deal`.
- **Add-on 11 (4)**: `recon_jet_flyby`; `tow_cable_latch`; `minimap_sketch_tick`; `coach_tip_chime`.
- **Add-on 12 (3)**: `rank_up_fanfare`; `intel_decrypt_beep`; `shutter_snap`.
- **Add-on 13 (2)**: `leaderboard_rank_up`; `rival_alert_ping`.
- **Add-on 14 (3)**: `all_chat_open_chime`; `director_cam_whoosh`; `dispatch_card_stamp`.
- **Add-on 15 (2)**: `ui_setting_tick`; `backup_complete_chime`.
- **Add-on 17 (1)**: `codex_page_flip`.
- **Summe**: `17+4+8+6+5+14+1+9+2+3+4+9+13+4+4+3+2+3+2+1 = 114` eindeutige Keys (+ `ADAPTIVE_SYNTH_SCORE` 3-Stufen prozedural).
