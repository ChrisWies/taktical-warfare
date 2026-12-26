# 06_SPEC_MODES_MULTIPLAYER_META.md — MODI, BOOTCAMP, MISSIONEN, MULTIPLAYER, KARRIERE & RANGLISTEN
# TACTICAL WARFARE v1.7-phase4 (b4391ac) IST / v1.8 Zero-Loss Spec
# Status: AUTORITATIV | Tags: [IMPLEMENTED v1.6/v1.7-P1..P2] · [PLANNED P7] · [DEFERRED P8]
# OWNS_FILES: src/gameplay/modeManager.js, src/gameplay/careerManager.js, src/ui/mvpPodium.js, src/ui/dispatchCard.js
# EXPORTS_SOT: CHALLENGES_CATALOG, MISSIONS_CATALOG, BOOTCAMP_STAGES, POWER_BRACKETS, COMMANDER_RANKS_TABLE, TROPHY_CABINET_MILESTONES
# INVARIANTS: 3 Release-Kernsäulen (Bootcamp, Solo/Squad, Survival) | Testmodus hex & Cap=200x200 [P2] | WebRTC Transport=[DEFERRED P8] | Bot-Upgrades Caps Speed<=+15%, HP<=+25%, Armor<=-35% [P7]
# TESTS: tests/p4ModesCareer.test.js, tests/testModeAndArenaPanel.test.js

*Zahlen/Ränge/Trophäen-Bedingungen/`NET_CONFIG` -> `01C` | `BOT_UPGRADE_CONFIG` (10 Attribute + Caps) -> `01A` §7.2.*

## 1. SPIELMODUS-MATRIX & 3-SÄULEN-RELEASE-FOKUS (Zero-Loss)
*`Kritik #13` Beschluss: Fokus bis v1.x-Release auf **3 Kernsäulen** (+ `test_mode` als Dev-Sandbox); übrige Modi bleiben im Code bzw. `[DEFERRED P8]`.*

| Modus | Enum / ID | Arena-Größe | Cluster / Slots | Steuerung | Ziel | Status |
|---|---|---|---|---|---|---|
| **Bootcamp (10 Stufen)** *(Säule 1)* | `bootcamp` | `bootcamp_01..10` | Szenario | Possession + Tutorial | Freischaltung (`+500 Scrap`) | `[IMPLEMENTED v1.6]` *(nach Skip wählbar!)* |
| **Solo-Run (Standard)** *(Säule 2)* | `solo_std` | `50x50` Hex | `3` / `5` Starter vs **`7` Gegner** (`scout,hunter,aegis,mortar,engi,leech,hunter`) | Possession + Drohne (`K`/`C`) | Extraktion | `[IMPLEMENTED v1.6]` |
| **Solo-Run (Groß)** *(Säule 2)* | `solo_large` | `80x80` | `5` / `4–6` | Possession + Drohne (`K`/`C`) | Ziele + Extraktion (inkl. Elite-Anker) | `[IMPLEMENTED v1.6]` |
| **Squad vs Squad** *(Säule 2)* | `squad_vs_squad` | `60x60` | `3` / `3–6` | Auto-Battle (A) / Possession (B) | Elimination / Punkte | `[IMPLEMENTED v1.6]` |
| **Horde-Bastion** *(Säule 3)* | `horde_bastion` | `60–80` | Team-Relais `900 HP` | Possession / Drohne | `5` Wellen überleben | `[IMPLEMENTED v1.6]` |
| **Endlose Belagerung** *(Säule 3)* | `endless_survival` | `60–80` | `ENDLOS` + Mutatoren | Possession / Drohne | Welle / Extract-or-Push | `[IMPLEMENTED v1.7-P2]` *(`4.0s`-Wave-Spawn)* |
| **`MASSEN-WARFARE (50v50)`** | `MODE.MASS_WARFARE` | `90x90–120x120` | `10` / `15–50` | Nur Drohne (`aiWorker.js` / `WEGO`) | Elimination / Punkte | `[IMPLEMENTED v1.7-P1]` *(Parität/`mapRevision`)* |
| **3-Parteien-Wabe** | `hex_2v2v2` | `100–200` (Hex) | `3–10` / `3–4`/Spieler | Ego / Leitposten (bis `6` Spieler) | Kontrollpunkte / Sudden Death | `[DEFERRED P8]` *(UI-Skelett)* |
| **Testmodus (Sandbox)** *(Dev-Tool)* | `test_mode` | **`50–200`** *(Cap P2)* | `1–100`/Seite | Possession / Drohne (`startAsSpectator`, `F4`, `F5`, `Ctrl+E`) | Sandbox (`0` Scrap) | `[IMPLEMENTED v1.7-P2]` *(`hex`-Default)* |
| **Testarena (Editor)** | `testarena` | `20x20–40x40` | `5` / `1–8` | Possession oder Drohne | Szenario-Erfolg (`0` Scrap) | `[IMPLEMENTED v1.6]` |
| **Schießstand** | `FIRING_RANGE` | `30x30` | `1` / Squad | Ego + Live-Spawns | Test/Debug (`<0.5s`, `0` Scrap) | `[IMPLEMENTED v1.6]` |
| **Liga** | `liga` | modusabh. | bis `10` / `6–50` | Drohne (Power-Bracket) | Turnier-/Meister-Tabelle | `[DEFERRED P8]` *(Online)* |
| **Trainings-Generator** | `training` | `40/60/80` | auto | Possession / Drohne | Fokus-Übung (`[0.92..1.08]` PS) | `[IMPLEMENTED v1.6]` |
| **Herausforderungen** | `CHALLENGES` | `.arena.json` | `10–15` Szenarien | Szenario-Vorgabe | Bonus-Scrap + Themes | `[IMPLEMENTED v1.6]` |
| **Mini-Kampagnen** | `campaign` | `.campaign.json` | `3–5` Stufen | Solo oder 2P-Koop | `+150..400 Scrap` + Medaille | `[IMPLEMENTED v1.6]` |

- *Tester-Gate (`[IMPLEMENTED v1.7-P1]`):* `TEST_STARTING_SCRAP=9999` & freie Shop-Freischaltung (`workshopView.js` `getWorkshopPurchaseGate`) sind sauber hinter `userSettings.gameplay.testerMode` / `testerUnlockAll` gekapselt.

## 2. 10-STUFEN-BOOTCAMP (`BOOTCAMP_CAMPAIGN_10` — `5–20 MIN / MISSION`, Zero-Loss)
- **Progression**: `+50 Scrap` je Mission (`500 Scrap` gesamt). Max `1`-zeilige kontextuelle HUD-Prompts.
- **Skip / Tester**: Button `Bootcamp überspringen` (`bootcampSkipped=true`, Bootcamp bleibt im Menü auswählbar!); Settings-Toggle `[TESTER-MODUS: ALLE 17 EINHEITEN & 62 CHIPS SOFORT FREISCHALTEN]`.
- **Alle 4 Blöcke (`M1–M10`, übernimmt & erweitert Add-on 4 `M1–M6`):**
  - **Block 1 (je ~5 Min)**:
    - `M1` *Ego-Steuerung & Uplink* (`bootcamp_01`, `scout`+`hunter` vs `aegis` in Engstelle -> Possession & Flanke).
    - `M2` *Leitposten & Go-Codes (`TAB`)* (`bootcamp_02`/`05`, `Q`/`E`, `BREACH_WALL`, `GO_A`).
    - `M3` *Erste 3 Chips im Editor* (`bootcamp_03`, `C_NO_LOS -> A_FLANK` Prio 4).
  - **Block 2 (je ~8–10 Min)**:
    - `M4` *Logistik & Panzer* (`bootcamp_04`+, `mule` `A_RESUPPLY_ALLY`, `SMOKE`, `engi`, `siege_tank`).
    - `M5` *Sektor-Bau & Verteidigung* (`.sector.json`, Budget, `2D-BFS`-TÜV).
    - `M6` *Live-Chip-Override & Geschütz-Hack* (`30E`, `VIRUS_INJECTION`).
  - **Block 3 (je ~12–15 Min)**:
    - `M7` *Nachtschicht, Flares & Umwelt-Reflex* (Scheinwerfer-Dilemma, `FLARE_GRENADE`, `AUTO_TACTICAL`).
    - `M8` *Sandsturm, Boden-Events & Wind-Luftpost* (`EARTHQUAKE`, `CARGO_DRONE` Drift).
  - **Block 4 (je ~15–20 Min)**:
    - `M9` *Tunnelbohrer-Jagd* (`mole_sapper` vs `SEISMIC_THUMPER`/`DEPTH_CHARGE`).
    - `M10` *Abschlussprüfung* (`TIMELAPSE_MATCH_CLOCK` Gefecht & `CORE_RECOVERY`) -> schaltet regulär alle `17` Einheiten, `62` Chips, Editoren & Online-Modi frei.
- **`[PLANNED P7]` Option (`OPT-BC20`)**: Bootcamp optional auf **`20–30` langsam ansteigende Level** erweitern.

## 3. 7 SOLO- & 2-SPIELER-KOOP-MISSIONEN (`MISSIONS_CATALOG`) + `H1–H6` (Zero-Loss)
*Alle solo `[IMPLEMENTED v1.6]` ODER im 2P-Koop (`LIVE_WEBRTC` Slot `0+1`, Gegner-Budget **`1.35x`**, `[DEFERRED P8]`) spielbar; Wertung `S/A/B/C` (`01C` §3).*

| ID | Titel | Typ | Arena | Ablauf & Siegbedingung |
|---|---|---|---|---|
| `mission_rescue` | VIP- & Datenkern-Rettung | `RESCUE_ESCORT` | `60x60` | `BREACH_WALL` sprengen -> `VIP_UNIT` (`2s`) befreien -> `Q`/`E` Eskorte zur `EXTRACTION` (Abfang-Wellen). |
| `mission_demolition` | Reaktor-Sabotage | `DEMOLITION_RAID` | `70x70` | `2–3 SHIELD_GENERATOR_NODE` (`250 HP`/`3s` Ladung) -> Reaktor zerstören -> `60s` Flucht zur `EXTRACTION`. |
| `mission_convoy` | Konvoi-Abfangjagd | `CONVOY_AMBUSH` | `80x80` | `30s` Hinterhalt-Aufbau -> Konvoi (`1 Light-APC`, `2 Fracht-Mule`, `4 Eskorte`) vor Süd-Exit stoppen/zerstören. |
| `mission_triangulation` | Signal-Triangulation | `KING_OF_THE_GRID` | `70x70` Hex | `3x FORWARD_RELAY` (`Alpha/Beta/Gamma`, `3s` Hack) bis `100%` Upload gegen Wellen halten. |
| `mission_stealth` | Operation Blackout | `STEALTH_INFILTRATION` | `60x60` Nacht | `TIMING_LASER` & `ALARM`. Solange `ALARM=false`: schwache Patrouillen; `ALARM=true`: `GATE` zu + `juggernaut`-Verstärkung. |
| `mission_bunker_breach` | Tunnel-Durchbruch | `BUNKER_BREACH` | `60–200` | Front-Tor = `INVULNERABLE_GATE` -> mit `mole_sapper` untergraben -> Reaktor per `A_PLANT_C4` sprengen -> Extraktion. |
| `mission_defuse_protocol` | Bomben-Entschärfung | `DEFUSE_PROTOCOL` | `60–200` | `mole_sapper`- & `Phantom`-Wellen greifen `3` Energie-Knoten (`15.0s` C4-Timer) an -> abfangen (`Thumper`/`Depth Charge`) & entschärfen. |

- **Missions-Erweiterungen `H1–H6` (vollständig aus `Neue_Ideen_Brainstorming.txt`):**
  - **`[PLANNED P7]` `H1`**: Relais-Dominanz (`3/5`), VIP-Extraktion, Datenkern-Bergung, Bunker-Bresche (`INVULNERABLE_GATE` + `A_BURROW` + `C4`) Feinschliff.
  - **`[DEFERRED P8]` `H2`**: Bunker mit 3. Partei (`NEUTRAL_HOSTILE`), Relais-Kette, Zeitfenster-/Wetter-Kopplung, Terminal-Ziel.
  - **`[PLANNED P7]` `H3`**: Torzyklus-Areal (`20s` zu / `50s` offen), dynamische BFS-Kante **im `simDt`** *(nicht im Render-Loop, `R9`!)*, Bots im Areal (`A_WAIT`-Fallback), VIP/Hostage im Areal (VIP nicht rauslassen!). **`[OPT-P7]` (`v1.9-plan5`):** Kampagnen-Tor-Inszenierung (blinkende rote Warnleuchten `<=1 Hz`, Dampf-Zischen `prop_steam_hiss`, schweres Hydraulik-Aufschieben).
  - **`[DEFERRED P8]` `H4`**: `200x200` + Tor-Übergang (**Akt 1 → Akt 2**), Akt-Schwierigkeit, Zwischen-Resupply, Schlüssel-/Item-Tor (Save-Feld `runState.actProgress`).
  - **`[PLANNED P7]` `H5` (Endboss als Squad-Einheit ohne Chip-Logik)**: `CHASSIS_STATS`-Eintrag, **possession-fähig**, Basislogik (`A_TOW_OR_ESCORT` / `A_WAIT` / `A_MOVE`), Auto-Waffe (`S_LOS` / `A_FIRE`), Formation als Anker; **NICHT** in `POWER_BRACKETS`, **kein One-Shot**, **nicht upgradebar** (`J7`), **Trophäen-Zählung** explizit geregelt (`R10`); **`v1.9-plan5`:** **Wackel-Antenne / Metall-Plüschwürfel** am Elite-/Boss-Turm. **`[OPT-P7]`:** Endboss-Inszenierung (tiefes Nebelhorn `boss_foghorn`, leichter Kamera-Tilt/Shake beim Auftritt, 2-Phasen-Schwachstellen Bein-Kühlsysteme → Knie-Phase → Reaktorkern).
  - **`[DEFERRED P8]` `H6`**: Koop-Boss **`6` Spieler** (`webrtcDuel.js`): Boss-Netzwerk-Sync + Mission.

## 4. `HORDE_BASTION` (5 WELLEN) & `ENDLESS_SURVIVAL` („ENDLOSE BELAGERUNG“)
### 4.1 „Letzte Bastion“ (`HORDE_BASTION`, Solo `[IMPLEMENTED v1.6]` / 2P-Koop `[DEFERRED P8]`)
- **Vorbereitung (`45s`)**: Team-Relais (`900 HP`) + `40` Sektor-Bau-Punkte (`LOW_WALL`, `HIGH_WALL`, `EMBRASURE`, Minen, `AUTO_TURRET`).
- **Alle 5 Wellen**:
  - `W1`: `BLITZ_SCHWARM` (`scout` + `mine_dog`).
  - `W2`: `PHANTOM_ZELLE` (`ghost` + `SMOKE` + `spotter_drone`).
  - `W3`: Luft-/Störangriff (`EMP_BOMBING` + `leech` + `interceptor_drone`).
  - `W4`: `EISENFAUST` (`juggernaut` + `heavy_mortar_walker` + `BREACH_WALL`; **`[PLANNED P5d]`:** + **`grenadier`**).
  - `W5`: Finale (`siege_tank` + `AIRSTRIKE_RUN` + `Elite-Anker`; **`[PLANNED P5d]`:** + **`pyro`** & **`grenadier`**).
- **Zwischen-Phasen (`30s`)**: `SUPPLY_DROP` + `+15` Sektor-Bau-Punkte. Belohnung: bis `+300 Scrap` + `BASTION_CAMO`. **`[IMPLEMENTED Stufe 3 / v1.9-p2a]`**: Live-Listener auf `MODE_WAVE_SPAWN` in `src/main.js` ruft `spawnWaveBots()` (`src/gameplay/spawnUtils.js`) für `W2–W5` (mit Duplikat-Schutz für `W1`, falls bereits lebende `TEAM_RED`-Gegner existieren). `v1.9-p2a` ergänzt den `INTERMISSION`-Guard in `modeManager.update()`, sodass `aliveRed === 0` während der `30s`-Pause **niemals** sofort durch `W2..W5 -> VICTORY` kaskadiert, plus `MODE_WAVE_CLEARED` & `combatHud.js`-Countdown-Banner.

### 4.2 „Endlose Belagerung“ (`ENDLESS_SURVIVAL`, Solo `[IMPLEMENTED v1.7-P2 / Stufe 3 / v1.9-p2a]` / 2P-Koop `[DEFERRED P8]`, `ENDLOS`)
- **Loop**: Eskalierende Wellen mit **`4.0s` Pause nach Wave-Clear** + `MODE_WAVE_SPAWN`-Event (`[IMPLEMENTED v1.7-P2]`, seit **Stufe 3** live verdrahtet in `src/main.js` via `spawnWaveBots()` auch bei `resolveExtractOrPush('PUSH')`, mit HP-Skalierung **`hpScale = 1 + (wave - 1) * 0.12`** aus Home-Bereich), `TACTICAL_DROP_POD` (`80E` Ersatz-Bot aus Reserve) und `EXPEDITION_CYCLE` Tagesverlauf (`+15 XP/Welle`). **`[IMPLEMENTED v1.9-p2a]` `#3`**: `waveIntermissionSec: 0` explizit initialisiert; `endless_survival` / `endless_siege` läuft in eigenem Zweig in `modeManager.update()` (fällt **nie** nach Welle 1 in `VICTORY`) und emittiert `MODE_WAVE_CLEARED` mit `isExtractGate` + Countdown im `combatHud.js`-`centerBanner`.
  - **`[PLANNED P5d]` Neue Bot-Wellen (`v1.9-plan6`):** **`grenadier`** ab **Welle `4`**, **`pyro`** ab **Welle `6`**, **„Brandtrupp“** (`2× grenadier + 1× pyro + 1× aegis`) ab **Welle `9`**. Beide Chassis sind **vollwertig in allen Modi** (`solo_std`, `solo_large`, `squad_vs_squad`, `mass_warfare`, `horde_bastion`, `endless_survival`, `test_mode`, `testarena`, `FIRING_RANGE`, `training`, Editoren & Statistik/Hall-of-Fame) spiel- und spawnbar.
- **`Extract-or-Push` (alle `5` Wellen)**: Spieler entscheidet zwischen **Extrahieren** (aktueller Scrap-Multiplikator sicher auszahlen) oder **Weiterkämpfen** (höherer Multiplikator + Schwarzmarkt-Tab öffnet sich). **`[IMPLEMENTED v1.9-p2a]`**: `advanceWave()` emittiert `MODE_EXTRACT_PROMPT` (`wave`, `scrapMultiplier`, `nextWave`, `nextScrapMultiplier`, `nextMutator`); `uiManager.showExtractOrPushModal()` (`#tw-extract-push-modal`, `#tw-extract-btn`, `#tw-push-btn`) blockiert Escape & friert Simulation ein; `resolveExtractOrPush('EXTRACT')` emittiert **`MODE_MATCH_ENDED` (`VICTORY`)**.
- **`4` Taktik-Mutatoren (alle `5` Wellen gewürfelt)**: `Nachtschicht` | `Boden-Instabilität` (häufigere `GROUND_EVENTS`) | `Panzer-Kolonne` | `EMP-Gewitter` (`ION_STORM` + `EMP_BOMBING`).
- **`SURVIVAL_GHOST_PACEMAKER`**: Zeigt oben im HUD einen dezenten Pace-Balken gegen den Bestlauf eines Freundes (z. B. *„Welle 14 — 1 Welle vor Eisenfuchs#4819!“*).

## 5. `MASSEN-WARFARE (50v50)` & `WEGO_WARFARE`
- **`MODE.MASS_WARFARE`**: `90x90–120x120`, bis `50v50` (`100` Einheiten), Drohnen-Leitposten + `aiWorker.js` Web Worker (`[IMPLEMENTED v1.7-P1]` Parität/`mapRevision`; Spatial Hash `[DEFERRED P6]`).
- **`WEGO_WARFARE` (2–6 Spieler, Bandwidth-Safe)**: `45s` simultane Planungsphase (`TAB`-Visier / Wegpunkte / Stances / Go-Codes / Geister-Pings) -> Austausch kleiner Befehls-Pakete (`<5 KB`/Runde) -> `30s` bit-identische lokale Ausführung per identischem `Seed` (Determinismus `[IMPLEMENTED v1.7-P1]`, Transport `[DEFERRED P8]`).

## 6. WEBRTC-MULTIPLAYER, `SPECTATOR_DIRECTOR`, `K6` & `K2` (`[DEFERRED P8]`)
1. **Stufe 1 — `CHALLENGE_LINK` (Zero-Server, `0 €`)**: `{squad, battleplan, sector, powerScore, checksum}` via LZ/Deflate + Base64URL (`?challenge=...`). Empfänger prüft `verifySetupIntegrity()` & spielt live gegen KI-Kopie.
2. **Stufe 2 — `ASYNC_RAID_LIGA` (optional `asyncCloudAdapter.js`)**: Upload Festungs-Setup in Power-Bracket (`Bronze/Silber/Gold/Heavy`). Lokale Neuberechnung von `powerScore` (manipulierte JSONs abgelehnt). Nach Raid landet `.replay.json` in `challengeInbox` des Verteidigers.
3. **Stufe 3 — Live-WebRTC-Stern-Topologie (`src/net/webrtcDuel.js`)**:
   - `1` Host (`Slot 0`, autoritative 60-FPS-Sim) + bis `5` Clients (`Slots 1..5`), `6`-stelliger Raum-Code, `DataChannel` `CommandFrame` (`20–30 Hz`), binäre Delta-Frames (`ArrayBuffer`, `Kritik #1`), Client-Interpolation `50ms` + Client-Side-Prediction (`>0.3m` Reconciliation, `Kritik #2`) + lokale Tracer-Vorhersage, `NET_CONFIG.iceServers` (STUN + optional TURN-Fallback, `Kritik #4`), `mapRevision`-Events. Audio: `net_connect`, `net_invite`, `wego_lock`.
   - **Exaktes Format-Balancing:**
     - **`1v1`**: `3–6` Slots/Seite.
     - **`2v1`**: Solo-Seite erhält **`6–8` Slots** & **`1200 HP`** Relais.
     - **`2v2`**: Allianz `WING_LEFT`/`WING_RIGHT`, `3–4` Slots/Spieler, **`900 HP`** Team-Relais, `10/s` Energie.
     - **`2v2v2`**: 3-Parteien-Wabe (`TEAM_BLUE`/`TEAM_RED`/`TEAM_GOLD`), je `2` Spieler x `3–4` Slots = `18–24` Units; ab **`50%` Matchzeit** `FORWARD_RELAY` **`2x`** Punkte; hält Partei **`>65%`** Kontrollpunkte -> Dominanz-Ping + **`+25%`** Bonus-Scrap gegen Führenden.
4. **`SPECTATOR_DIRECTOR` (`maxSpectators=2`, `24kbps Opus`)**: `2` Zuschauer-/Regie-Slots in der Lobby; `3` Kamera-Modi (`AUTO_ACTION_DIRECTOR`, `FREE_DRONE_CAM`+X-Ray, `PLAYER_EGO_FOLLOW`). **Fair-Play**: Im Live-Match kein Chat/Ping für Zuschauer (erst im `POST_MATCH_ALL_CHAT`).
5. **Allianz-Funk (`src/net/commsManager.js`)**: `commsSettings` (`TEXT_SCHNELLFUNK` | `WEBRTC_VOICE_PTT [C]` | `BEIDES` | `STUMM`), strikte Kanal-Isolation **`NUR_EIGENE_ALLIANZ`** (`0<->1`, `2<->3`, `4<->5`) vs `ALLE_SPIELER` (Lobby), Einzel-Mute im `TAB`-Visier, `12` Schnellfunk-Nachrichten (`V`).
6. **Schutz & Fair-Play**: `TACTICAL_CEASEFIRE` (`2`/Allianz, `3:00` max, `12:00` Match-Cap, `dt=0`, `5s` Resume) + `AI_TAKEOVER_FALLBACK` + Hot-Reconnect (`[KI-UEBERNAHME // OFFLINE]`-Badge).
7. **`POST_MATCH_ALL_CHAT` (Opt-in Debrief)**: Direkt nach Abpfiff bleibt Kanal auf `NUR EIGENE ALLIANZ`. 1-Klick **`[ALLE TEAMS: GG-CHAT & NACHBESPRECHUNG]`** (`all_chat_open_chime`, `24kbps Opus`, `0%` Sim-Last) öffnet Gruppenchat (`2–6` Spieler + `2` Zuschauer) nur unter Opt-in-Teilnehmern; Einzel-`[MUTE]`; optionales All-Hands-Replay-Kino (`[ALLE SPIELER EINLADEN]`).
8. **`K6` Vollständige 3-Parteien-Fraktion `NEUTRAL_HOSTILE`**: Ausbau der bestehenden Team-ID in **Allianz-Isolation, Leaderboards & Minimap**.
9. **`K2` Killstreak-Belohnung**: `5 Kills -> gratis RECON_SWEEP` (kollisionsfrei zu `commandEnergy`, `R12`).

## 7. KARRIERE, BOT-UPGRADES, AUFTRÄGE, MVP-PODIUM & SIEGES-POSTKARTE
- **`COMMANDER_IDENTITY` (`[IMPLEMENTED v1.6]`)**: `callsign` (`3–18` Zeichen, alphanum+`_`/`-`) + `#0000..#9999` `friendTag` + UUID `profileId` -> Visitenkarte mit `SQUAD_EMBLEM`, Rang & Power-Score.
- **`COMMANDER_RANKS` (`10` Ränge)**: `ROOKIE (0)` bis `SUPREME_COMMANDER (30.000 XP)` (`01C` §3).
- **`TACTICAL_CONTRACTS`**: `3` Daily (`24h`) + `2` Weekly (`7d`, `+350..500 Scrap` + Skin `DESERT_CAMO`/`ARCTIC_WHITE`/`NIGHT_CARBON`/`GOLD_ACE`) + `1x` freier Daily-Reroll (`contract_complete_fanfare`). Offline-/Online-fähig via Systemdatum; skaliert nach Arena-Rating (`T1 <1150`, `T2 1150–1450`, `T3 >1450`).
- **`POST_MATCH_MVP` (`mvpPodium.js`)**: 3D-Hangar-Podium (`mvp_spotlight_hum`): **`KRIEGSHELD`** (DMG/Kills) | **`RETTER DES TAGES`** (Heilung/Luftpost/Hacks/Kerne) | **`EISERNER KERN`** (eingesteckter DMG bei Überleben). **`[IMPLEMENTED v1.9-ui]` (`v1.9-plan5`):** `1–2` witzige **Bonus-MVP-Awards** unter den 3 Haupt-Titeln (*Schrottplatz-König*, *Architekt des Chaos*, *Pazifist wider Willen*, *Maulwurf-Schreck*).
- **`POST_MATCH_COACH_TIP` (`coach_tip_chime`)**: `2` datenbasierte Analysten-Tipps neben MVP-Karten (z. B. hohe Fehlschussrate bei Rauch/Nacht -> `FLARE`/`NIGHT_OPTICS`; ungenutzte `commandEnergy` -> Override/Luftpost; verlorene Veteranen -> `A_RECOVER_CORE`).
- **`VICTORY_DISPATCH_CARD` (`dispatchCard.js`)**: Offscreen-Canvas **`1200x675px` PNG** (`TW_DISPATCH_<YYYYMMDD_HHMM>.png`, `dispatch_card_stamp`) mit `TACTICAL WARFARE // EINSATZ-BERICHT`, `callsign#Tag`, Rang, `SQUAD_EMBLEM`, Modus/Karte/Wetter, 3D-MVP-Snapshot inkl. Kill-Sternen & Top-3-Statistiken.
- **`[PLANNED P7]` Bot-Upgrades (`J1/J3–J8`, OHNE `J2`)**: Einzel-Upgrades `Lv 1–5` mit harten Caps (`Speed<=+15%`, `HP<=+25%`, `Armor<=-35%`, `PS<=+200/Bot`), `50%` Respec, Save-Migration `botUpgrades`, Boss ausgenommen (vollständige 10-Attribut-Tabelle -> `01A` §7.2). **`v1.9-plan5`:** **Scrap-Magnetismus (`<2.5 m` Anziehen)** + dezentes **„Upgrade bereit!“-HUD-Blinken** (`<=1 Hz`) bei ausreichend Scrap.

## 8. LABOR & ANALYSE, STATISTIK, A/B, RADAR-FORMELN & 6 RANGLISTEN (Zero-Loss)
- **`BATTLE_LOG_CHRONICLE` (`TACTICAL WARFARE — GEFECHTSPROTOKOLL`)**: Letzte **`100` Gefechte** in `IndexedDB`. **Filter (6):** `ALLE` | `SIEGE` | `NIEDERLAGEN` | `ONLINE (2v2 / 2v2v2)` | `ENDLOS-SURVIVAL` | `MISSIONEN`. Aufklappbare Karte (Datum, Modus/Map, Wetter/Uhrzeit, Ergebnis, Dauer, XP/Scrap, MVP, Squads, Highlights, DMG/Heal-Balken, `[REPLAY OEFFNEN]`).
- **`UNIT_ROSTER_PERFORMANCE`**: **Status-Filter (4):** `ALLE` | `AKTIV` | `RESERVE` | `3-STERNE-ACES`. **Sortier-Kriterien (7):** `KILLS` | `K/D-RATIO` | `SCHADEN_VERURSACHT` | `SUPPORT_LEISTUNG` | `VETERANEN_RANG` | `EINSATZ_EGO_ANTEIL %` | `UEBERLEBTE_EINSATZE`. 1-Klick-Sprung in Chip-Editor/Squad.
- **`HALL_OF_FAME` & `BLACKBOX_REVERSE_ENGINEERING`**: Top-Veteranen mit Spezial-Titeln (*Panzerknacker*, *Scharfschütze*, *Überlebenskünstler*). Besiegte `Elite-Anker`/Liga-Bosse droppen Daten-Modul -> Spionage-Scan enthüllt `1` Gegner-Chip-Konfiguration / Cluster-Formation als kopierbare Vorlage.
- **Statistik-DB**: `IndexedDB` (letzte `100` Läufe/Bot-Instanz & Typ); Export `.stats.json` / `.stats.csv`.
- **`A/B-Vergleich`**: Gleicher Seed & Arena, `min 3` (besser `5`) Läufe, Ø statt Einzelwert; Delta-Tabelle (grün/rot/gelb), Warnung *„wenig Daten“* bei `n<3`. `3` Modi: Bot-Versionen | Typ-Vergleich | Team-Vergleich (vs `.squad.json`).
- **4-Achsen-Radar (`0–100` norm., exakte Formeln):**
  - `Wirkung = (Kills + 0.5 * Assists) / (PS / 100 + 1)`
  - `Robustheit = Überlebenszeit / (Tode + 1)`
  - `Effizienz = Schaden / (Ammo + 1)`
  - `Zuverlässigkeit = 1 - (ChipFehler / ChipAuslösungen)`
  - Editierbare Gewichte: `0.35 / 0.30 / 0.20 / 0.15`.
- **`MULTI_MODE_LEADERBOARDS` (`6` getrennte Tabellen; Filter: `FREUNDE & RIVALEN` | `ALLE` | `GLOBAL TOP 50`):**
  1. `SOLO & FESTUNGS-LIGA`: ELO, Bracket, Siege/Niederlagen, Serie.
  2. `LIVE-DUELL (1v1)`: Siege, %, Ø-Dauer, bester Gegner-PS.
  3. `ALLIANZ-GEFECHT (2v2)`: Team-Siege, %, Support, Best-Partner.
  4. `3-PARTEIEN-WABE (2v2v2)`: Siege, Kontrollpunkte, Dominanz-Runden.
  5. `ENDLOS-SURVIVAL` (`SOLO` | `2-SPIELER-KOOP`): Welle, Bestzeit, Scrap-Mult, Mutator.
  6. `EINSATZ-MISSIONEN`: Bestzeit & `S/A/B/C`-Rang je aller `7` Missionstypen.
- **3-stufiger Ranglisten-Abgleich (`src/net/leaderboardSync.js`, `[DEFERRED P8]`):**
  1. **`P2P_LEADERBOARD_MERGE` (Default, `0` Server)**: WebRTC-Connect tauscht `<3 KB` JSON; pro `profileId` gewinnt neuerer Timestamp + gültiger `LEADERBOARD_INTEGRITY_HASH`.
  2. **`LEADERBOARD_CODE` / `.rank.json`**: Base64/LZ-String-Snapshot kopieren/teilen (`[RANGLISTE TEILEN]`).
  3. **`CLOUD_RANKING_SYNC` (Default `AUS`)**: Optionale URL (Supabase/Firebase/CF Worker) -> Upload & `Top 50 Global`.
- **Rivalen & Saisons**: `RIVAL_HEAD_TO_HEAD` (Bilanz z. B. `7 : 5`, **`RIVALE`**-Badge + `rival_alert_ping`); `SEASON_ARCHIVE` (`30`-Tage-Soft-Reset + dauerhafte Saison-Ehrentafel).

## 9. JSON-AUSTAUSCH & INTEGRITÄTS-PRÜFUNG (`[IMPLEMENTED v1.6]`)
- **Alle 11 Dateiformate**: `.bot.json` (Bot, Waffe+Lv, Module, Chips, Version, Power-Score) | `.cluster.json` (Formation, Rollen, Rotation) | `.squad.json` (Team, Chips, Cluster, Gesamt-PS) | `.battleplan.json` (normalisiert `0.0..1.0`, Links, Go-Codes, ROE, Prios, `recommendedArenaId`) | `.sector.json` (Arena-Hälfte, Budget, `2D-BFS` OK) | `.arena.json` (Voll-Map, Regeln, Umwelt, Events, Neutrale) | `.campaign.json` (`3–5` Szenarien) | `.test.json` (Testarena) | `.replay.json` | `.rank.json` | `.twarfare.bak`.
- **`verifySetupIntegrity(payload)`**: Prüft Chassis-Limits, Slot-Anzahl, Chip-Budget (`[ACE-RESERVE-SLOT]` auto-deaktiviert falls `<Rang 3` / Liga-Spiegel), Waffen-Lv `1..5`, Prüfsumme & berechnet `powerScore` lokal neu.
- **`[IMPLEMENTED v1.9-ui]` KI-Steckbrief beim `.squad.json`/`.bot.json`-Import (`v1.9-plan5`, `src/ui/aiProfileCard.js`)**: Kompakte Visitenkarte zeigt Erstellername, Siege/Niederlagen-Bilanz (falls im File vorhanden), bevorzugtes Terrain/Wetter sowie einen automatisch aus der Chip-Verteilung berechneten **Aggressions-Wert**.
- **`[PLANNED v1.9-p3]` Editierbare Bot-Rufzeichen & Squad-/Config-Benennung (`v1.9-plan6`):**
  - Editierbare Bot-Rufzeichen (Vorschläge: **`ROSTNAGEL`**, **`BOLZEN`**, **`KIESEL`**, **`SCHRAUBE`**, **`ZANGE`**; erscheinen in Killfeed, Bonus-MVP und Memory-Core).
  - Benennung von **Squads** und **Einheiten-/Chip-Konfigurationen** (im KI-Steckbrief bei Export/Import; IST: nur das Commander-Rufzeichen ist editierbar `ui.js ~493`, Import liest `squadName` `ui.js ~2422`).

## 10. `v1.9-p1` PRE-P5-WELLE PAKET 1 ADDENDUM (`[IMPLEMENTED v1.9-p1]`)
- **PvP / Online-Lobby (`2–6 SPIELER`)**: `ONLINE_LOBBY_FORMATS` in `src/ui/ui.js` stellt alle `9` Modi sowohl in `renderOnlineLobby` als auch in `openSkirmishPreviewModal` bereit: `1v1`, `2v1`, `2v2`, `3v2`, `3v3`, `4v1`, `5v1`, `2v2v2`, `1v1v1` (kein `"1v1–5v1"` mehr in UI-Labels; `showGold` aktiv für `2v2v2` & `1v1v1`; dynamische Slot-Beschreibungen für 2-Team-, Boss-/Asymmetrie- und 3-Team-Formate). WebRTC-Transport bleibt `[DEFERRED P8]`.
- **Trainings-Seed**: `#tw-train-seed` als `Karten-Seed (Layout-Nr.):` mit `[ZUFALL]`-Button (`#tw-train-seed-random`).
- **Bot-Zähler in allen Szenarien**: `#tw-test-alive-counter` (`combatHud.js`) ist in allen Gefechtsmodi aktiv und zeigt `formatScenarioModeTitle()` + Multi-Team-Zähler (`BLAU`, `ROT`, optional `GOLD`/`NEUTRAL`).

