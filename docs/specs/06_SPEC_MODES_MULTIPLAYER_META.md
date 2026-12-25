# 06_SPEC_MODES_MULTIPLAYER_META.md — MODI, TESTMODUS, KARRIERE, UPGRADES & WEBRTC (TACTICAL WARFARE v1.6 IST / v1.7 PLAN)
# Status: AUTORITATIV | Tags: [IMPLEMENTED v1.6/v1.7-P1] · [PLANNED P2/P7] · [DEFERRED P8]
# OWNS_FILES: src/gameplay/modeManager.js, src/gameplay/careerManager.js, src/ui/mvpPodium.js, src/ui/dispatchCard.js
# EXPORTS_SOT: CHALLENGES_CATALOG, MISSIONS_CATALOG, BOOTCAMP_STAGES, POWER_BRACKETS, COMMANDER_RANKS_TABLE, TROPHY_CABINET_MILESTONES
# INVARIANTS: 3 Release-Kernsäulen (Bootcamp, Solo/Squad, Survival) | Testmodus default layout='hex' [P2] | WebRTC Transport=[DEFERRED P8] | Bot-Upgrades kappen Speed<=+15%, HP<=+25%, Armor<=-35% [P7]
# TESTS: tests/p4ModesCareer.test.js, tests/testModeAndArenaPanel.test.js

*Zahlen/Ränge/Trophäen/NET_CONFIG -> `01C` | `BOT_UPGRADE_CONFIG` -> `01A` §7.*

## 1. SPIELMODUS-MATRIX & 3-SÄULEN-RELEASE-FOKUS
*Kritik #13 Beschluss: Fokus bis v1.x-Release auf **3 Kernsäulen** (+ `test_mode` als Dev-Sandbox); übrige Modi bleiben vorhanden oder als `[DEFERRED P8]`.*

| Modus | ID | Größe | Slots / Steuerung | Status |
|---|---|---|---|---|
| **Bootcamp (10 Stufen)** *(Säule 1)* | `bootcamp` | `bootcamp_01..10` | Possession + Tutorial | `[IMPLEMENTED v1.6]` (bleibt nach Skip wählbar!) |
| **Solo-Run Standard** *(Säule 2)* | `solo_std` | `50x50` Hex | `5` Starter vs **`7` Gegner** (`scout,hunter,aegis,mortar,engi,leech,hunter`) | `[IMPLEMENTED v1.6]` |
| **Solo-Run Groß / Squad vs Squad** *(Säule 2)* | `solo_large` / `squad_vs_squad` | `80x80` / `60x60` | `3–6` Slots | `[IMPLEMENTED v1.6]` |
| **Horde-Bastion / Endlose Belagerung** *(Säule 3)* | `horde_bastion` / `endless_survival` | `60–80` | `5` Wellen / `ENDLOS` + Mutatoren | `[IMPLEMENTED v1.6]` |
| **Testmodus (Sandbox)** *(Dev-Tool)* | `test_mode` | `50–400` | `1–100`/Seite, `startAsSpectator`, `F4` Env, `F5` All-Weapons, `Ctrl+E` | `[IMPLEMENTED v1.6]` · **`[PLANNED P2]` #1 Default `layout:'hex'`** |
| **Schießstand** | `FIRING_RANGE` | `30x30` | Sandbox (`<0.5s`) | `[IMPLEMENTED v1.6]` |
| **Massen-Warfare (50v50)** | `mass_warfare` | `90–120` | `15–50`/Seite, Drohne + `aiWorker.js` | `[IMPLEMENTED v1.7-P1]` *(Worker-Parität + `mapRevision`)* |
| Trainings-Generator / Challenges / Mini-Kampagnen | `training` / `challenge` / `campaign` | `40–80` / `.arena` / `.campaign` | `[0.92..1.08]` PS | `[IMPLEMENTED v1.6]` |
| **3-Parteien-Wabe / Liga / WEGO / Online-Lobby** | `hex_2v2v2` / `liga` / `online_lobby` | `60–200` | UI-Skelett vorhanden | `[DEFERRED P8]` (echter WebRTC-Transport ausstehend) |

- *Tester-Gate (`[IMPLEMENTED v1.7-P1]`):* `TEST_STARTING_SCRAP=9999` & freie Shop-Freischaltung (`workshopView.js` `getWorkshopPurchaseGate`) sind sauber hinter `userSettings.gameplay.testerMode` / `testerUnlockAll` gekapselt.

## 2. 10-STUFEN-BOOTCAMP (`BOOTCAMP_CAMPAIGN_10`, `[IMPLEMENTED v1.6]`)
- `+50 Scrap` je Mission (`500` gesamt); `Bootcamp überspringen` (`bootcampSkipped=true`, aber Bootcamp bleibt im Menü auswählbar!); `testerMode` schaltet alle `17` Einheiten & `62` Chips frei.
- 4 Blöcke: `M1–M3` (Ego/Uplink, Leitposten/`GO_A`, erste 3 Chips) | `M4–M6` (Logistik/Panzer, Sektor-Bau, Live-Override/Hack) | `M7–M8` (Nacht/Flares, Sandsturm/Wind-Luftpost) | `M9–M10` (Tunnelbohrer-Jagd, Abschlussprüfung).

## 3. 7 SOLO- & KOOP-MISSIONEN (`MISSIONS_CATALOG`)
- `[IMPLEMENTED v1.6]` (Solo; 2P-Koop-Netzwerk `[DEFERRED P8]`): `mission_rescue` (VIP/Datenkern), `mission_demolition` (Reaktor-Sabotage), `mission_convoy` (Konvoi-Hinterhalt), `mission_triangulation` (3 Relais, `70x70` Hex), `mission_stealth` (Operation Blackout), `mission_bunker_breach` (`INVULNERABLE_GATE` + `mole_sapper`), `mission_defuse_protocol` (3 Energie-Knoten).
- **`[PLANNED P7]` Ausgewählte Missions-Erweiterungen (`H1/H3/H5`)**: `H1` Relais-Dominanz (`3/5`)/VIP/Bresche-Feinschliff; `H3` Torzyklus-Areal (`20s` zu / `50s` offen, **im `simDt`**, invalidiert BFS); `H5` Endboss als Squad-Einheit (ohne Chip-Logik, nicht in `POWER_BRACKETS`, nicht upgradebar).
- **`[DEFERRED P8]`**: `H2` (3. Partei/Zeitfenster), `H4` (`200x200` Akt 1->2), `H6` (6P Koop-Boss WebRTC).

## 4. `HORDE_BASTION` (5 WELLEN) & `ENDLESS_SURVIVAL` (`[IMPLEMENTED v1.6]`)
- `HORDE_BASTION`: `45s` Prep (`900 HP` Relais, `40` Budget) -> `W1..W5` -> `BASTION_CAMO` + `+300 Scrap`.
- `ENDLESS_SURVIVAL`: `Extract-or-Push` alle `5` Wellen, `4` Mutatoren (`Nachtschicht`, `Boden-Instabilität`, `Panzer-Kolonne`, `EMP-Gewitter`), `TACTICAL_DROP_POD` (`80E`), `SURVIVAL_GHOST_PACEMAKER`.

## 5. `MASSEN-WARFARE (50v50)` & `WEGO_WARFARE`
- `MASSEN-WARFARE`: `aiWorker.js` (`>=30` Einheiten; Parität & `mapRevision` `[IMPLEMENTED v1.7-P1]`, Spatial Hash `[DEFERRED P6]`).
- `WEGO_WARFARE`: `45s` Plan / `30s` Seed-Sim (`<5 KB`/Runde) — Determinismus (`rng.js`, `FIXED_DT`) `[IMPLEMENTED v1.7-P1]`, Transport `[DEFERRED P8]`.

## 6. WEBRTC-MULTIPLAYER (`[DEFERRED P8]` — AKTUELL NUR UI-SKELETT & `CommandFrame`)
- **Stufe 1 `CHALLENGE_LINK`** (Zero-Server Base64URL) | **Stufe 2 `ASYNC_RAID_LIGA`** (Cloud default AUS) | **Stufe 3 `src/net/webrtcDuel.js`**:
  - Stern-Topologie: **`1` Host + max `5` Clients** (+ `2` `SPECTATOR_DIRECTOR`), `20–30 Hz` binäre Delta-Frames (`ArrayBuffer`), `50ms` Interpolation + Client-Side Prediction (`0.3m` Reconciliation), `NET_CONFIG.iceServers` (STUN + optional TURN-Fallback), `mapRevision`-Events, Koop-Boss-Sync (`H6`), `commsManager.js` (Allianz-Isolation, Opus `24kbps` PTT), `TACTICAL_CEASEFIRE`, `AI_TAKEOVER_FALLBACK` + Hot-Reconnect, `POST_MATCH_ALL_CHAT`.

## 7. KARRIERE, UPGRADES (`[PLANNED P7]`), AUFTRÄGE, MVP & POSTKARTE
- **`[IMPLEMENTED v1.6]`**: `COMMANDER_IDENTITY` (`callsign#friendTag`), `10` Ränge (`01C` §3), `TACTICAL_CONTRACTS` (`3` Daily + `2` Weekly + `1x` Reroll, scrollbar), `POST_MATCH_MVP` (`mvpPodium.js` + `2` Coach-Tipps), `VICTORY_DISPATCH_CARD` (`1200x675px` PNG).
- **`[PLANNED P7]` Bot-Upgrades (`J1/J3–J8`, OHNE `J2`)**: Einzel-Upgrades Lv `1–5` in Werkstatt mit harten Caps (`Speed <= +15%`, `HP <= +25%`, `Armor <= -35%`, `PS <= +200/Bot`), `50%` Respec, Save-Migration (`botUpgrades`), Boss ausgenommen.

## 8. LABOR & ANALYSE, STATISTIK, A/B, RADAR & RANGLISTEN (`[IMPLEMENTED v1.6]`)
- `BATTLE_LOG_CHRONICLE` (`100` Gefechte), `UNIT_ROSTER_PERFORMANCE`, `HALL_OF_FAME` & `BLACKBOX_REVERSE_ENGINEERING`, Statistik-DB (`.stats.json`/`.csv`), A/B-Vergleich (Ø über `>=3` Läufe), 4-Achsen-Radar (`0.35/0.30/0.20/0.15`), `6` Ranglisten (`leaderboardSync.js` `[DEFERRED P8]`), Rivalen & Saisons.

## 9. JSON-AUSTAUSCH & INTEGRITÄTS-PRÜFUNG (`[IMPLEMENTED v1.6]`)
- `.bot/.cluster/.squad/.battleplan/.sector/.arena/.campaign/.test/.replay/.rank.json`, `.twarfare.bak`; `verifySetupIntegrity(payload)` prüft Chassis, Slots, Chip-Budget, Waffen-Lv `1..5`, Prüfsumme & Neuberechnung von `powerScore`.
