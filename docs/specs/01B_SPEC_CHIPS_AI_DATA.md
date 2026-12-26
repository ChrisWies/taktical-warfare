# 01B_SPEC_CHIPS_AI_DATA.md — 62 CHIPS, DEFAULT-STACKS (LIVE b4391ac), OVERCLOCK & KI-DATEN
# TACTICAL WARFARE v1.9-ui IST / v1.9-plan6 Zero-Loss Spec
# Status: AUTORITATIV | Tags: [IMPLEMENTED v1.6/v1.7-P1..P4/b4391ac/P5a] · [PLANNED v1.9-p3/P5b/P5d] · [DEFERRED P6]
# OWNS_FILES: src/config/chipsConfig.js, src/config/balanceConfig.js, src/gameplay/chipEvaluatorCore.js, src/gameplay/aiWorker.js, src/gameplay/botManager.js
# EXPORTS_SOT: CHIP_CATALOG, CHIP_COSTS, CHIP_IDS, CHIP_CATEGORY_COLORS, OVERCLOCK_SYNERGIES, ENV_REFLEX_MODES, DEFAULT_CHIP_CONFIGS, getDefaultChipStack, TRAINING_POWER_MATCH_BAND, AI_DOCTRINES, CLUSTER_TEMPLATES
# INVARIANTS: Exakt 62 eindeutige Chips (15 SENSOR / 26 AKTION / 15 BEDINGUNG / 6 FUNK; +F1 A_DUCK/C_DUCKING [DEFERRED P6] -> 64) | 17 Chassis IST mit 5-Prio-DEFAULT_CHIP_CONFIGS (Live-Sync b4391ac; Ziel 19 in P5d: +pyro, +grenadier) | S_OPTIMAL_RANGE bleibt strikt auf optimalRange
# TESTS: tests/configIntegrity.test.js, tests/chipsAiWorker.test.js, tests/chipEditorBattleplan.test.js, tests/phase1DeterminismAndParity.test.js, tests/phase4RegressionFixes.test.js

## 1. MASTER CHIP CATALOG (`CHIP_COSTS` — ALLE 62 EINDEUTIGEN CHIPS, `[IMPLEMENTED v1.6]`)
*Hinweis Konsolidierung:* Frühere Add-on-Header nannten `57` Chips; im Spec-Körper und Code existieren `62` eindeutige IDs (inkl. `A_BURROW_MINE`, `A_RECOVER_CORE`, `A_TOW_ALLY`, `C_LOW_VISIBILITY`, `F_REQUEST_SUPPLY`) -> alle `62` verbindlich enthalten.
Farben (`CHIP_CATEGORY_COLORS`): `SENSOR=#00D8FF` (`15`) | `AKTION=#00E676` (`26`) | `BEDINGUNG=#FFC400` (`15`) | `FUNK=#D500F9` (`6`) | `FEHLER=#FF1744`.

### 1.1 SENSOR (15, blau `#00D8FF`)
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
| `S_DANGER_ZONE` | 1 | Scrap `100` | Hazards/Minen/Granaten/Geysire + `[PLANNED P5b]` Panzer-Überrollgefahr `<4m` + `[PLANNED P5d]` `pyro`-Brandlache | Warnt vor Boden-Gefahren im Umfeld. | Erhöht Überlebensrate bei `AIRSTRIKE`/`THERMAL_VENT`, Panzern & Brandlachen. |
| `S_ROLE` | 1 | Scrap `100` | `front/mid/back/flank` | Liest abgeleitete Cluster-Rolle aus. | Erlaubt universelle Chip-Builds für alle Formationen. |
| `S_CHOKEPOINT` | 2 | Scrap `120` | Engstelle `<3m` | Erkennt schmale Durchgänge für Hinterhalte. | Ideal mit `A_MINE` oder `A_OVERLOAD` kombinierbar. |
| `S_OPTIMAL_RANGE` | 1 | `[P1]` | Waffen-`optimalRange` *(NICHT `maxRange`! `R2`)* | Prüft ideale Kampfdistanz (spart Ammo). | Teil des `Ghost`-Overclock-Synergie-Sets. |
| `S_CROWD_COUNT` | 1 | Scrap `120` | `>=N(2/3/5)` in `5/10/15m` | Zählt Feindansammlungen im Radius. | Perfekter Auslöser für `A_OVERLOAD` & `A_GRENADE`. |
| `S_SUPPRESSED` | 1 | Scrap `120` | `10m` Cluster unter `SPERRFEUER` | Erkennt aktives gegnerisches Sperrfeuer. | Löst `A_SMOKE_COVER` oder `A_DOME_SHIELD` aus. |

### 1.2 AKTION (26, grün `#00E676`)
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

### 1.3 BEDINGUNG (15, gelb `#FFC400` — Tags unter Aktionskarten)
| ID | Pkt | Unlock | Parameter | shortDesc | proTip |
|---|---:|---|---|---|---|
| `C_HP_BELOW` | 1 | `[P1]` | `20/40/60%` (auch `18/25/30/35%`) | Wahr unter eingestellter HP-Schwelle. | Prio-5-Anker für Rückzug, Naniten oder Overload. |
| `C_HP_ABOVE` | 1 | Scrap `100` | `40/60/80%` | Wahr über eingestellter HP-Schwelle. | Sperrt riskante Sturm-Aktionen bei Verletzung. |
| `C_NO_LOS` | 1 | Scrap `100` | — | Wahr ohne Sichtlinie zum Ziel. | Standard-Trigger für `A_FLANK` oder `A_MORTAR`. |
| `C_HAS_LOS` | 1 | `[P1]` | — | Wahr bei freier Sichtlinie. | Spart Munition, verhindert Wand-Dauerfeuer. |
| `C_ENEMY_NEAR` | 1 | `[P1]` | `5/10/15m` (auch `8/12/18/20m`) | Wahr wenn Gegner im Nahbereich. | Gut für `A_GROUND_SLAM` oder `A_RETREAT`. |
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

### 1.4 FUNK (6, violett `#D500F9`)
| ID | Pkt | Unlock | Parameter | shortDesc | proTip |
|---|---:|---|---|---|---|
| `F_REPORT` | 1 | Scrap `100` | Feindkontakt/Position/HP kritisch | Meldet Status ans eigene Squad. | Verbessert Team-Wahrnehmung im Leitposten. |
| `F_REQUEST` | 2 | Scrap `120` | Deckung/Feuer/Ammo/Reparatur (`1x/10s`) | Fordert gezielte Team-Hilfe an. | Triggert Pendel-Logistik bei `Mule`/`Engi`. |
| `F_MARK` | 1 | Scrap `100` | `10s` (Scout `5s` Basis; Spotter auto) | Markiert Ziel teamweit auf Minimap. | Pflicht für Sniper-, Mortar- & Minen-Hund-Synergien. |
| `F_SYNC` | 2 | Scrap `120` | Warte auf Freund in `10m` | Synchronisiert Vorstöße zweier Bots. | Verhindert einsame Selbstmord-Läufe von Scouts. |
| `F_DISTRESS_BEACON` | 1 | Scrap `180` | Notruf an `Mule`/`Engi` + HUD-Alarm | Sendet priorisierten Notruf + Alarm-Sprung. | Ideal auf teuren Panzern und 3-Sterne-Aces. |
| `F_REQUEST_SUPPLY` | 1 | Scrap `120` | Bei `<20%` Ammo/HP Rauch-Signal | Fordert Auto-`CARGO_DRONE`-Luftpost an. | Nur sinnvoll bei gekaufter Luftpost-Charge. |

## 2. `OVERCLOCK_SYNERGIES` & `ENV_REFLEX_MODES` (`[IMPLEMENTED v1.6]`)
- `OVERCLOCK_SYNERGIES` (`licenseScrap=300`, `specializationBonus=0.10`):
  - `ghost`: `S_OPTIMAL_RANGE + C_TARGET_MARKED + A_FIRE` -> `+10% Krit`
  - `engi`: `S_ALLY + C_SHIELD_ACTIVE + A_HEAL` -> `+10% Repair-Speed`
  - `hunter`: `S_COVER + C_IN_COVER + A_PEEK` -> `+10% Reload`
  - `mole_sapper`: `A_BURROW + A_PLANT_C4` -> `Tunnel-Range 18m -> 26m`
- `ENV_REFLEX_MODES` (`0` Pkt, oben rechts im Chip-Editor): `AUTO_TACTICAL` (Default: `Scout`/`Ghost` Licht aus nachts, Panzer an; bei Sturm/Nebel auf Sichtweite vorrücken) | `AGGRESSIVE_LIGHTS` (immer an) | `STEALTH_DARK` (nachts immer aus).

## 3. `DEFAULT_CHIP_CONFIGS` — ALLE 17 CHASSIS (EXAKTER LIVE-SYNC `src/config/chipsConfig.js` @ `b4391ac`)
*Hinweis:* Verifiziert direkt gegen `src/config/chipsConfig.js:138-258` (`[IMPLEMENTED v1.7-P4/b4391ac]`).

| Chassis | Prio 5 | Prio 4 | Prio 3 | Prio 2 | Prio 1 |
|---|---|---|---|---|---|
| `scout` | `C_HP_BELOW(30%) -> A_RETREAT` | `S_RADAR + C_ENEMY_NEAR(15m) -> F_MARK` | `C_NO_LOS & C_ENEMY_NEAR(15m) -> A_FLANK` | `S_SOUND + C_HAS_LOS -> A_FIRE` | `S_OBJECTIVE -> A_MOVE` |
| `hunter` | `C_HP_BELOW(30%) -> A_RETREAT` | `S_COVER + C_UNDER_FIRE -> A_PEEK` | `S_OPTIMAL_RANGE + C_HAS_LOS -> A_FIRE` | `S_COVER + C_NO_LOS -> A_MOVE` | `S_OBJECTIVE -> A_MOVE` |
| `aegis` | `C_HP_BELOW(25%) -> A_RETREAT` | `C_UNDER_FIRE -> A_SHIELD` | `C_ENEMY_NEAR(12m) -> A_TAUNT` | **`S_THREAT` + `C_HAS_LOS -> A_FIRE`** | `S_OBJECTIVE -> A_MOVE` |
| `mule` | `C_HP_BELOW(35%) -> A_RETREAT` | `S_ALLY + C_NO_ENEMY -> A_RESUPPLY_ALLY` | `S_OBJECTIVE + C_ALLY_DOWN -> A_RECOVER_CORE` | `S_ALLY + C_AMMO_LOW -> F_REQUEST` | `S_OBJECTIVE -> A_MOVE` |
| `mortar` | `C_ENEMY_NEAR(10m) -> A_RETREAT` | `C_HP_BELOW(30%) -> A_RETREAT` | `C_TARGET_MARKED -> A_FIRE` | `S_OBJECTIVE + C_NO_LOS -> A_FIRE` | `S_OPTIMAL_RANGE -> A_MOVE` |
| `mine_dog` | `C_HP_BELOW(30%) -> A_RETREAT` | `C_ENEMY_NEAR(8m) -> A_RETREAT` | `S_CHOKEPOINT + C_NO_ENEMY -> A_PLACE_MINE` | `S_SOUND + C_ENEMY_NEAR(20m) -> A_MOVE` | `S_OBJECTIVE -> A_MOVE` |
| `engi` | `C_HP_BELOW(30%) -> A_RETREAT` | `S_ALLY + C_NO_ENEMY -> A_HEAL` | `S_OBJECTIVE + C_ALLY_DOWN -> A_RECOVER_CORE` | `S_ALLY + C_HP_ABOVE(40%) -> A_TOW_OR_ESCORT` | `S_OBJECTIVE -> A_MOVE` |
| `leech` | `C_HP_BELOW(30%) -> A_RETREAT` | `S_SUPPRESSED + C_UNDER_FIRE & C_NO_LOS -> A_COVER` | `C_ENEMY_NEAR(12m) -> A_FIRE` | `S_THREAT + C_HAS_LOS -> A_FIRE` | `S_OBJECTIVE -> A_MOVE` |
| `spotter_drone` | `C_HP_BELOW(35%) -> A_RETREAT` | `C_ENEMY_NEAR(12m) -> A_RETREAT` | `S_RADAR + C_HAS_LOS -> F_MARK` | `S_DANGER_ZONE + C_NO_LOS -> A_MOVE` | `S_OBJECTIVE -> A_MOVE` |
| `interceptor_drone` | `C_HP_BELOW(30%) -> A_RETREAT` | `C_ENEMY_NEAR(15m) -> A_FIRE` | `S_CROWD_COUNT + C_HAS_LOS -> A_FIRE` | `S_THREAT + C_HAS_LOS -> A_FIRE` | `S_OBJECTIVE -> A_MOVE` |
| `ghost` | `C_HP_BELOW(30%) -> A_RETREAT` | `C_ENEMY_NEAR(10m) -> A_RETREAT` | `S_OPTIMAL_RANGE + C_TARGET_MARKED -> A_FIRE` | `S_OPTIMAL_RANGE + C_HAS_LOS -> A_FIRE` | `S_COVER -> A_MOVE` |
| `awacs_rover` | **`C_HP_BELOW(25%) -> A_RETREAT`** | **`S_RADAR -> F_MARK`** *(ohne `C_NO_ENEMY`!)* | **`S_THREAT + C_HAS_LOS -> A_FIRE`** | **`S_ALLY -> A_MOVE`** | `S_OBJECTIVE -> A_MOVE` |
| `juggernaut` | **`C_HP_BELOW(15%) + C_ENEMY_NEAR(6m) -> A_OVERLOAD`** | **`C_HP_BELOW(30%) -> A_RETREAT`** | **`C_UNDERGROUND_NEAR -> A_GROUND_SLAM`** | **`S_THREAT + C_HAS_LOS -> A_FIRE`** | `S_OBJECTIVE -> A_MOVE` |
| `heavy_mortar_walker` | `C_HP_BELOW(30%) -> A_RETREAT` | `C_ENEMY_NEAR(10m) -> A_RETREAT` | `C_TARGET_MARKED -> A_FIRE` | `S_OBJECTIVE + C_NO_LOS -> A_FIRE` | `S_OPTIMAL_RANGE -> A_MOVE` |
| `light_apc` | `C_HP_BELOW(30%) -> A_RETREAT` | `C_UNDER_FIRE -> A_SMOKE_COVER` | `S_ALLY + C_ALLY_DOWN -> A_TOW_ALLY` | `C_ENEMY_NEAR(18m) -> A_FIRE` | `S_OBJECTIVE -> A_MOVE` |
| `siege_tank` | `C_HP_BELOW(25%) -> A_RETREAT` | `C_UNDERGROUND_NEAR -> A_GROUND_SLAM` | **`S_ALLY + C_ALLY_DOWN -> A_TOW_ALLY`** *(`b4391ac`!)* | `S_OBJECTIVE + C_HAS_LOS -> A_FIRE` | `S_OBJECTIVE -> A_MOVE` |
| `mole_sapper` | `C_HP_BELOW(25%) -> A_SAPPER_DETONATE` | `C_HP_BELOW(40%) -> A_RETREAT` | `C_UNDERGROUND_NEAR -> A_BURROW_MINE` | `S_OBJECTIVE + C_NO_LOS -> A_BURROW` | `S_OBJECTIVE -> A_PLANT_C4` |

*(Stufe-3-Fix: `[SUPERSEDED]` v1.7-P4/b4391ac hatte Prio 5 `C_HP_BELOW(20%) -> A_OVERLOAD` vor Prio 2 `C_HP_BELOW(18%) -> A_RETREAT`, was `A_FIRE`/`A_RETREAT` dauerhaft verdeckte. Jetzt widerspruchsfrei: `A_OVERLOAD` erst bei `<15%` & Feind `<=6m` mit echter `1.5s`-Laufzeit-Ausführung in `botManager.js`, danach Prio 4 `A_RETREAT (<30%)`, Prio 3 `A_GROUND_SLAM`, Prio 2 `A_FIRE`, Prio 1 `A_MOVE`.)*

### 3.1 `[PLANNED P5d]` Geplante `DEFAULT_CHIP_CONFIGS` für `pyro` & `grenadier` (`17 -> 19` Chassis)
*Beide neuen Bots werden **vollwertig** in den Chip-Editor (Dropdown, `getDefaultChipStack`, 3D-Inspector, `analyzeChipStack` 0 Fehler), in `AI_DOCTRINES`, in die `3D-Live-Galerie`, Werkstatt & sämtliche Kampfarenen eingebunden:*
| Chassis | Prio 5 | Prio 4 | Prio 3 | Prio 2 | Prio 1 |
|---|---|---|---|---|---|
| `pyro` *(`[PLANNED P5d]`)* | `C_HP_BELOW(30%) -> A_RETREAT` | `S_DANGER_ZONE -> A_MOVE` | `C_ENEMY_NEAR(12m) + C_HAS_LOS -> A_FIRE` | `S_THREAT + C_NO_LOS -> A_FLANK` | `S_OBJECTIVE -> A_MOVE` |
| `grenadier` *(`[PLANNED P5d]`)* | `C_HP_BELOW(30%) -> A_RETREAT` | `S_CROWD_COUNT(2) + C_ENEMY_NEAR(20m) -> A_GRENADE` | `S_SUPPRESSED + C_UNDER_FIRE -> A_SMOKE_COVER` | `S_OPTIMAL_RANGE + C_HAS_LOS -> A_FIRE` | `S_OBJECTIVE -> A_MOVE` |

## 4. `AI_DOCTRINES`, `CLUSTER_TEMPLATES` & `TRAINING_POWER_MATCH_BAND` (`[IMPLEMENTED v1.6]`)
- `TRAINING_POWER_MATCH_BAND=[0.92, 1.08]`.
- `AI_DOCTRINES` (`botManager.js`): `EISENFAUST` (`SPERRFEUER`: `siege_tank`, `juggernaut`, `heavy_mortar_walker`, `aegis`) | `PHANTOM_ZELLE` (`FEUER_ERWIDERN`: `ghost`, `mole_sapper`, `leech`, `hunter`) | `BLITZ_SCHWARM` (`FEUER_FREI`: `scout`, `mine_dog`, `spotter_drone`, `light_apc`). **`[PLANNED P5d]`:** `pyro` & `grenadier` („Brandtrupp“ mit `aegis`) in `AI_DOCTRINES` (`EISENFAUST`/Sturm-Pool) & `generateTrainingArena` voll aufnehmen.
- `CLUSTER_TEMPLATES`: `Speerspitze` (`rot=0,hdg=0,FEUER_FREI,front`) | `Geist-Flanke` (`rot=90,hdg=45,FEUER_ERWIDERN,flank`) | `Feuerschutz` (`rot=0,hdg=0,SPERRFEUER,back`) | `Pendel-Logistik` (`rot=180,hdg=0,FEUER_ERWIDERN,pendulumMode=true,back`).

## 5. UMUGESETZTE & GEPLANTE KI-PARAMETER (`[IMPLEMENTED v1.7-P3]`, `[PLANNED P5]`, `[DEFERRED P6]`)
- **`[IMPLEMENTED v1.7-P3]` `MORTAR_RANGE_BAND` (#12)**: `[minRange + 2.0m, maxRange - 3.0m]` (bei `< minRange` Rückzug/Seitenschritt sofern begehbar, sonst Sekundärwaffe/Feuer halten).
- **`[IMPLEMENTED v1.7-P3]` `STUCK_DEADLOCK` (#7)**: `stuckNetProgressMin=0.15m / 0.5s` (gemessen *nach* Separation!).
- **`[PLANNED P5]` `RANGE_KEEPING_BASE` (`G1/G2`, `Kritik #18`)**: Ring `[minRange + margin, maxRange - margin]` mit **`±1.5m` Hysterese-Totband**; Chips überschreiben Basis-Reichweite **nur mit `rangeOverride: true`**; Nahkampf (`CLUB`, `FLAMETHROWER`) ausgenommen; **`S_OPTIMAL_RANGE` bleibt strikt auf `optimalRange` (`R2`)**.
- **`[PLANNED P5]` `K4` Search & Secure (`Kritik #18`)**: Automatische Wrack-/Loot-/Minensicherung nur wenn `C_NO_ENEMY` wahr.
- **`[PLANNED v1.9-p3]` `#27` Granaten-Erweiterung (Bot-Zuordnung `[SUPERSEDED by v1.9-plan6]`):** In `v1.9-p3` bleibt nur die Erweiterung der Granaten-Items (**Splitter / Rauch / Leucht**); die Bot-Zuordnung übernimmt in **`P5d`** der neue **`grenadier`** (Werfer + Handgranate).
- **`[DEFERRED P6]` `F1` Geplante Zusatz-Chips (`A_DUCK` / `C_DUCKING`)**:
  - `A_DUCK` (Aktion): Sniper/Infanterie duckt sich hinter Deckung (kleinere Trefferfläche, schwerer treffbar).
  - `C_DUCKING` (Bedingung): Wahr, wenn die Einheit aktuell geduckt ist.
  - *Hinweis Zählung:* Kernkatalog ist aktuell verbindlich `62` Chips; bei Umsetzung von `F1` wächst der Katalog explizit auf `64` Chips (`+1A/+1C`).
- **`[DEFERRED P6]` `SPATIAL_HASH_CELL_M=4.0` (`Kritik #8`)**: `4x4m` Raster für `>300` Einheiten.
