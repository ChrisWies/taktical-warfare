# 04_SPEC_CHIPS_AI_WORKER.md — CHIP-EVALUATOR, WEB WORKER, 2D-BFS & CLUSTER-KI (TACTICAL WARFARE v1.4-final)
# Status: AUTORITATIV | Chip-Tabelle (alle 62 IDs) -> 01_SPEC_BALANCE_DATA.md §5

## 1. CHIP-EVALUATOR (`botManager.js` / `aiWorker.js`)
- **Tick & Anti-Oszillation**: `4` staggered Gruppen (max `25` Bots/Gruppe); pro `0.2s`-Tick evaluiert `1` Gruppe. Auswertung **`Prio 5 -> 1`** (Ausnahme: aktiver `Live-Chip-Override` injiziert temporäres `overrideChipSlot` auf **`Prio 4.5`** für `12.0s`). Erster Chip mit erfüllten Bedingungen feuert, niedrigere werden übersprungen. **Hysterese `0.6s`** verhindert Zustand-Flattern.
- **Prioritäts-Stufen**: `5`=Überleben/Ammo leer/`OVERLOAD` | `4`=akute Bedrohung | `3`=Mission/`SWITCH`+`GATE` | `2`=Support/Nachschub/Bergung | `1`=Erkundung.
- **Struktur-Regel**: Bedingungen (`C_*`, gelb) hängen als Tags **unter** Aktionskarten (`A_*`, grün) oder Funkkarten (`F_*`, violett). Keine Variablen, keine Schleifen, keine Verschachtelung, kein Freitext, **keine Echtzeit-Änderung im Kampf** (Ausnahme: temporärer `Live-Chip-Override`).
- **Fehler-Diagnostik (Chip-Editor & Live-Debug)**: `!` (gelb: nie gefeuert) | `!!` (rot: feuert ständig) | `?` (grau: Bedingung nie erfüllt) | blauer Pfeil (überschattet von höherer Prio) | rotes `X` (Ziel unerreichbar).

## 2. VERHALTENS-SEMANTIK (ALLE 62 CHIPS)
*Volle Parameter/Preise/Tooltips -> `01` §5. Hier verbindliche Ausführungs- & Restriktions-Regeln:*
- **Sensoren (15)**: `S_RADAR` (`effectiveSightRange`-unabhängig, durch `ION_STORM -30%`, durch `DECOY_BEACON` täuschbar); `S_LOS` (`Voxel-DDA` mit Prefilter); `S_HP`/`S_AMMO` (0 Pkt, füttern `C_*`); `S_THREAT` (aggregiert Feind-DPS in Radius); `S_COVER` (sucht nächstes `LOW_WALL`/Wrack hinter dem Feindwinkel abgewandt ist); `S_OBJECTIVE` (`EXTRACTION`/`PEDESTAL`/`GATE`/`FORWARD_RELAY`/Resupply); `S_ALLY` (Filter: Ammo/HP); `S_SOUND` (`15m` ohne LOS, kontert `BUSH`, hört `A_BURROW`/`Ghost-Ping`/`DECOY_BEACON`); `S_DANGER_ZONE` (Minen, Granaten, `AIRSTRIKE`-Streifen, `THERMAL_VENT`, `SINKHOLE_MUD`); `S_ROLE` (`front/mid/back/flank` aus Cluster); `S_CHOKEPOINT` (`<3m` Durchgang); `S_OPTIMAL_RANGE`; `S_CROWD_COUNT` (`>=N` Feinde); `S_SUPPRESSED` (Cluster unter `SPERRFEUER`).
- **Aktionen (26) & Klassen-Sperren**:
  - Allgemein: `A_MOVE` (via `2D-BFS`), `A_FIRE` (`Einzelschuss`/`Salve`/`Sperrfeuer`), `A_WAIT` (`3/5/10s`), `A_COVER`, `A_PEEK` (`1/2s`), `A_INTERACT` (`2..4s` Kanal), `A_RETREAT` (`5/10m`), `A_FLANK` (`links/rechts 10m`), `A_MINE` (**NICHT `mine_dog`**), `A_GRENADE`, `A_TAUNT` (`5s` Aggro), `A_SMOKE_COVER` (Rauch genau *zwischen* sich und stärkstem sichtbaren Feind).
  - Klassen-exklusiv: `A_SHIELD` (`aegis` only) | `A_HEAL` (`engi`/Repair-Kit) | `A_RESUPPLY_ALLY` (`mule` only) | `A_PLACE_MINE` (`mine_dog` only, 3 Minen -> Resupply) | `A_OVERLOAD` (`juggernaut` mit Kit only, `1.5s` Warnung) | `A_TOW_OR_ESCORT` (`engi` folgt Panzer `3m`, `<80% -> A_HEAL`) | `A_DOME_SHIELD` (`aegis`/`engi`/`mule` mit Gadget) | `A_BURROW`/`A_PLANT_C4`/`A_BURROW_MINE`/`A_SAPPER_DETONATE` (`mole_sapper` only) | `A_GROUND_SLAM` (`juggernaut`/`siege_tank` only) | `A_RECOVER_CORE` (`engi`/`mule`, `25m` Scan, ggf. Rauch -> `3s` Bergung) | `A_TOW_ALLY` (`light_apc`/`siege_tank`/`mule`, `<15% HP` in `25m`).
- **Bedingungen (15)**: `C_HP_BELOW`, `C_HP_ABOVE`, `C_NO_LOS`, `C_HAS_LOS`, `C_ENEMY_NEAR`, `C_NO_ENEMY`, `C_AMMO_LOW`, `C_AMMO_EMPTY` (`0` Pkt), `C_TARGET_MARKED`, `C_ALLY_DOWN`, `C_IN_COVER`, `C_UNDER_FIRE` (`2.0s` Fenster), `C_SHIELD_ACTIVE` (eigenes Schild/`DOME_SHIELD <4m`), `C_LOW_VISIBILITY` (`effectiveSightRange < 25m`), `C_UNDERGROUND_NEAR` (seismischer Radius um grabenden `mole_sapper`).
- **Funk (6)**: `F_REPORT`, `F_REQUEST` (`1x/10s`, weckt `Mule`/`Engi`), `F_MARK` (teamweit, `spotter_drone` auto), `F_SYNC` (wartet auf Freund in `10m`), `F_DISTRESS_BEACON` (priorisierter Notruf + HUD-`Alarm-Sprung`), `F_REQUEST_SUPPLY` (bei `<20%` Ammo/HP Rauchsignal -> Auto-`CARGO_DRONE` falls gekauft).

## 3. `Chip-Overclock`, `[ACE-RESERVE-SLOT]` & `0-PUNKTE-UMWELT-REFLEX`
- **`Chip-Overclock`**: Erfüllt Chip-Belegung eine Rollen-Synergie (`01` §5), erscheint goldenes Synergie-Zahnrad (`+10%` Spezialisierungs-Bonus; Lizenz `300 Scrap`).
- **`[ACE-RESERVE-SLOT]`**: Der `+1` freie Bonus-Chip-Punkt eines `3-Sterne-Ace` wird im Editor separat markiert. Bei Import auf Rekruten (`Rang < 3`) oder in streng gespiegelten Liga-Matches wird **nur** dieser Slot automatisch deaktiviert (restliches Squad bleibt 100% gültig).
- **`0-Punkte-Umwelt-Reflex`**: `AUTO_TACTICAL` (Default: `scout`/`ghost` Licht nachts aus, Panzer an; bei `SANDSTORM`/`DENSE_FOG` Fernkämpfer auf Sichtweite vorrücken) | `AGGRESSIVE_LIGHTS` (immer an) | `STEALTH_DARK` (nachts immer aus).
- **`effectiveSightRange`-Formel**: `baseSight * timeOfDayFactor * weatherFactor * nightOpticsFactor`; lokal aufgehoben/überschrieben durch `FLARE_GRENADE` (`18m`), `ILLUMINATION_MORTAR` (`30m`), `FLARE_DROP` (`25m`), Scheinwerfer (`25m` eigen / `60m` sichtbar), `SMOKE` (`0m` durch Wolke), `TILE.JAMMER` (`10m` Drohnen-Block), `AWACS-Rover` (`45m` Radar-Blips durch Wände/Nebel).

## 4. `aiWorker.js` — WEB WORKER PROTOKOL (`MODE.MASS_WARFARE 50v50`)
- **Aktivierung**: Automatisch bei `activeUnits >= workerThreshold (30)` (`MASSEN-WARFARE`, große `200x200`-Schlachten).
- **Zero-Freeze-Architektur**: Main-Thread behält Three.js Rendering & `inputRouter`; Worker hält Nav-Grid-Kopie, Chip-Stapel & Cluster-Graph.
- **Compact Message Schema (TypedArrays / Transferables)**:
  - `Main -> Worker` (`INIT_MAP`): `gridUint8`, `width`, `height`, `hexMask`, `sectorGraph`.
  - `Main -> Worker` (`TICK_BATCH`, `groupIndex 0..3`): Compact `Float32Array` Snapshot (`id, team, x, z, yaw, hpRatio, ammoRatio, statusBits, sightRange`) + dynamic hazards (`smoke/acid/mud/flares/thumpers/burrowTrails`) + `clusterOrders` + `timeOfDay/weather`.
  - `Worker -> Main` (`BATCH_INTENTS`): `{ unitId, moveX, moveZ, targetId, fireMode, chipFiredIdx, chipErrCode, actionCmd, radioEvent }` + debug log rows (nur in Testarena/Live-Debug).
- **Strikte Fallback-Sicherheit**: Bei `worker` init error -> synchroner In-Thread-Staggered-Tick (selbe Evaluierungs-Logik).

## 5. HIERARCHISCHE `2D-BFS` & TILE-NUTZUNG
- **Zwei-Stufen-BFS**:
  - Distanz `<= 40m` (oder Karten `<120x120`): direktes Tile-`2D-BFS` (`4`/8-Nachbarn, kostengewichtet für `MUD`/`BUSH`).
  - XXL (`160x160`–`200x200`, Distanz `> 40m`): Grobes `16x16`-Sektor-Knoten-BFS -> Ziel-Portal -> feines Tile-`2D-BFS` nur lokal im `25m`-Umkreis.
- **Fahrzeug-Freiraum**: `light_apc`, `siege_tank`, `awacs_rover`, `heavy_mortar_walker` fordern min. `3m`-korridorbreite Pfade; zerstörte/überrannte `LOW_WALL` aktualisieren betroffene `16x16`-Sektor-Knoten sofort als begehbar (`FLOOR`).
- **Bewegungs-Hygiene**: `rank yield` (Bots weichen sich seitlich aus), `0.8s` Stuck-Timer (Rekalkulation + leichtes Ausweichen), `0.6–0.9s` Aim-Delay, `<30% HP` Funken.
- **Archetyp-Tile-Nutzung**: `scout` (meidet `BUSH`, rennt geradeaus) | `hunter` (sucht `LOW_WALL`, peekt, wechselt) | `aegis` (nutzt `EMBRASURE`+Deckung, `<40%` ins `BUSH`) | `ghost` (Backline + `BUSH`, `>15m` Abstand) | `juggernaut`/`siege_tank` (walzen `LOW_WALL` platt, schieben Wracks via `WRECK_CLEAR`, meiden enge Gassen) | `spotter_drone` (`y=4m` über `LOW_WALL`, meidet Anti-Air/MG/`JAMMER`). Alle Bots mit `S_OBJECTIVE`+`A_INTERACT` schalten `SWITCH`/`GATE`.

## 6. MULTI-CLUSTER-CHOREOGRAFIE (`1x/s` EVAL, `<0.05ms`)
- **Limits**: `3` Cluster (`solo_std`, `squad_vs_squad`) | `5` (`solo_large`, `testarena`) | `10` (`mass_warfare`, `liga`, `xxl`).
- **Aufstellung vs Vektor**: `formationRotation` (`0/90/180/270°`) getrennt von `initialHeading` (`-45°` Links-Fächer | `0°` Geradeaus | `+45°` Rechts-Fächer). Marsch entlang Startvektor bis Erstkontakt/Wegpunkt.
- **`Pre-Battle Ghost-Path`**: Simuliert im Prep die ersten `6.0s` pro Cluster via `2D-BFS` + Startvektor als halbtransparente gestrichelte Linie.
- **Beziehungs-Graph (`clusterLinks[]`, Zirkelbezüge `A->B->A` blockiert)**:
  - `TETHER` (durchgezogen): Begleiter hält relativen Offset (`dx, dy`) & max Abstand (`8/15/25m`) zum **Centroid** des Ankers; Überschreitung pausiert Vorwärtsbewegung (Kampf bleibt aktiv). **Anker-Tod** -> Leine reißt ("Freie Operation").
  - `TRIGGER` (Pfeil+Badge): Wartet in Deckung, bis am Ziel-Cluster gewählte Bedingung (`C_ENEMY_NEAR`, `C_TARGET_MARKED`, `C_UNDER_FIRE`, `C_HP_BELOW`, `C_AMMO_LOW`, `C_AMMO_EMPTY`) einmalig `true` meldet.
  - `FALLBACK` (gestrichelt): Bei `C_HP_BELOW 30%` oder `C_AMMO_EMPTY` Rückzug zum verknüpften Support-Cluster/Relais, aufladen, Rückkehr.
- **`pendulumMode=true`**: Support-Cluster (`mule`/`engi`) kehrt nach Nachschub/Reparatur in sichere Warteposition zurück.
- **Weg-/Schott-Vererbung**: Anker überrennt `LOW_WALL` -> `FLOOR` für Nachfolger; Anker öffnet `SWITCH`/`GATE` -> Freigabe für alle gekoppelten Cluster. Verbundene Cluster teilen Rahmenfarbe.
- **4 Verhaltens-Schalter**: `goCode` (`NONE`/`GO_A`/`GO_B`/`GO_C`, `8.0s` Timeout) | `roe` (`FEUER_FREI`, `FEUER_ERWIDERN`, `SPERRFEUER`) | `targetPriority` (`NAECHSTER`, `SCHWERES_GERAET`, `SUPPORTER`, `MARKIERT`) | `autoPossessionAlert`.
- **4 Ein-Klick-Schablonen**: `Speerspitze` | `Geist-Flanke` | `Feuerschutz` | `Pendel-Logistik`.
- **Rollen-Ableitung**: relativ zum Anker -> unten=`front`, Mitte=`mid`, oben=`back`, links/rechts=`flank` (Override mit Warnung).

## 7. GEGNER-KI, DOKTRINEN, `NEUTRAL_HOSTILE` & SPEZIAL-KI
- **Kolonnen-Typen**: `Patrouille` (`scout`/`hunter`) | `Stellung` (`aegis`/`mortar`/`ghost`) | `Sturm` (`hunter`/`mine_dog`/`leech`/`juggernaut`).
- **`Elite-Anker`**: Zerstörung deaktiviert Kolonnen-Koordination (kein Flankieren/Fokusfeuer mehr) -> droppt Blackbox-Datenmodul.
- **Entwicklungsstufen**: P0 mittel (`2D-BFS`, `LOW_WALL` `5m`, Rückzug `<40%`) | P1 schlau (Sammeln -> Vorrücken, Flanken, Ammo-Check) | P3 adaptiv (reagiert angekündigt auf Switch-Gewohnheiten: mehr Hunde/Flamer gg. `scout`-Switch; mehr Mörser/Raketen gg. `aegis`/Panzer-Switch).
- **3 `AI_DOCTRINES` (auch für `generateTrainingArena`)**:
  - `EISENFAUST`: Belagerung (`siege_tank`, `juggernaut`, `heavy_mortar_walker`, `SPERRFEUER`).
  - `PHANTOM_ZELLE`: Hinterhalt (`ghost`, `BUSH`, `MINE_GLUE`+`MINE_ACID`, `FEUER_ERWIDERN`, späte `Go-Codes`).
  - `BLITZ_SCHWARM`: Tempo (`scout`, `mine_dog`, `spotter_drone`, schnelle Flanken).
  - **Trainings-Synthese**: Wählt passende Doktrin & synthetisiert Gegner-Squad exakt in **`[0.92..1.08] * playerPowerScore`** (skaliert mit `difficultyFactor`); verleiht fehlende Schlüssel-Konter als `[LEIH-BOT]`.
- **`DOME_SHIELD`-Konter-KI**: Nahkämpfer rushen Generator-Kern (`50 HP`), `leech`/`EMP` zielen auf Überladung, `ghost` nutzt `RAILGUN`-Durchschlag.
- **3. Fraktion (`team: 'NEUTRAL_HOSTILE'`)**: Greift alle Teams an (`AUTO_TURRET`, `ROGUE_TANK`, `EMP_PYLON`, `NEUTRAL_SPAWN` mit getesteten Chip-Archetypen statt Zufalls-Chips).
- **Missions-Sonder-KIs**: `VIP_UNIT` (Folge/Deckung, `Q`/`E`) | `CONVOY_AI` (Wegpunkt-Eskorte Nord->Süd) | `STEALTH_ALARM_STATE` (`ALARM=false` schwache Patrouillen; `ALARM=true` alle `GATE` zu + `juggernaut`-Verstärkung).

## 8. MULTIPLAYER-TEAM-KI, DISCONNECT & VOICE-PACKS
- **Team & Owner**: `team: 'TEAM_BLUE' | 'TEAM_RED' | 'TEAM_GOLD' | 'NEUTRAL_HOSTILE'`; `ownerSlot: 0..5`.
- **Allianz-Synergien**: `F_MARK`, `DOME_SHIELD`, `A_HEAL`, `A_RESUPPLY_ALLY`, `TAB`-Pings, `Go-Codes` wirken teamweit für beide Partner einer Partei (`0<->1`, `2<->3`, `4<->5`).
- **`WEGO`-Freeze**: In `45s` Planungsphase pausiert Evaluation; in `30s` Ausführungsphase bit-identische lokale Sim via `Seed`.
- **`AI_TAKEOVER_FALLBACK` (Disconnect-Schutz)**: Bei Verbindungsverlust eines Spielers übernimmt sofort **`AUTO_COMMANDER`**-KI dessen Squad. Sichtbares **`[KI-UEBERNAHME // OFFLINE]`**-Badge in Spielerliste, HUD & über Einheiten + Funkmeldung. Bei **Hot-Reconnect** (Raum-Code) verschwindet Badge & Spieler übernimmt nahtlos zurück.
- **`VOICE_PACKS_PRESETS`**: `MILITAERISCH_KUEHL` | `PATZIG_SOELDNER` | `SYNTH_ANALYTISCH` -> triggern kurze HUD-Funkzeilen + Synth-Ton bei Beschuss, Ace-Kill, Luftpost, C4, Disconnect, Blockaden.
