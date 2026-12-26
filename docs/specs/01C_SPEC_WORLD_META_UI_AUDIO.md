# 01C_SPEC_WORLD_META_UI_AUDIO.md — ÖKONOMIE, UMWELT, PROGRESSION, KEYBINDS & 129 AUDIO-KEYS
# TACTICAL WARFARE v1.9-ui IST / v1.9-plan6 Zero-Loss Spec
# Status: AUTORITATIV | Tags: [IMPLEMENTED v1.6/v1.7-P1..P4/v1.9-ui] · [PLANNED v1.9-ui-hf/dbg/audio/feel1/P5/P7] · [DEFERRED P8]
# OWNS_FILES: src/config/worldEnvConfig.js, src/config/metaProgressionConfig.js, src/config/uiAudioConfig.js, src/config/balanceConfig.js, src/audio/audioEngine.js
# EXPORTS_SOT: SCRAP_INCOME, SCRAP_COSTS, COMMAND_POST_CONFIG, FIELD_TACTICS_CONFIG, SECTOR_BUDGET_CONFIG, SECTOR_UNLOCKS, NEUTRAL_OBJECTS_CONFIG, TIME_OF_DAY_CONFIG, TIME_FLOW_PRESETS, SEASONS_CONFIG, EXTREME_WEATHER_CONFIG, AIR_EVENTS_CONFIG, GROUND_EVENTS_CONFIG, VETERAN_RANKS_CONFIG, COMMANDER_RANKS_TABLE, TROPHY_CABINET_MILESTONES, CONTRACT_GENERATOR_TEMPLATES, MISSION_RANK_THRESHOLDS, MATCH_TIMER_PRESETS, NET_CONFIG, ENDLESS_SURVIVAL_CONFIG, TRAINING_FOCUS_TEMPLATES, GRAPHICS_PRESETS, UI_THEME_COLORS, MINIMAP_SHAPES, COLORBLIND_PALETTES, KEYBIND_CONTEXTS, RESERVED_GLOBAL_KEYS, DEFAULT_KEYBINDS_TABLE, KEYBIND_PRESETS, QUICK_CHAT_CATALOG, VOICE_PACKS_PRESETS, SQUAD_EMBLEM_CATALOG, EDITOR_PREFABS_CATALOG, USER_SETTINGS_DEFAULTS, AUDIO_DEFAULTS, AUDIO_REGISTRY, AUDIO_KEYS, ADAPTIVE_SYNTH_SCORE_STAGES, DEBUG_CAPTURE_CONFIG [PLANNED v1.9-dbg]
# INVARIANTS: 129 offizielle AUDIO_REGISTRY Keys IST (uiAudioConfig.js; Ziel: 130 v1.9-ui-hf -> 157 v1.9-audio -> 159 P5d) | DEFAULT_KEYBINDS_TABLE v1.6 (J=Possession, F+1..4=Flanke) + v1.9-dbg (F8/F9) + P5 (H+1..4=Formationen, AltLeft=FREE_LOOK) | 4 Colorblind-Paletten | 12 Trophäen-Bedingungen erhalten
# TESTS: tests/configIntegrity.test.js, tests/keybinds.test.js, tests/environmentSystem.test.js, tests/p4ModesCareer.test.js, tests/phase4VisualFeedback.test.js

## 1. SCRAP ECONOMY, COMMAND POST, FIELD TACTICS & SECTORS (`[IMPLEMENTED v1.6]`)
- **`SCRAP_INCOME`**: Bootcamp `10x +50 = 500` | `solo_std`/`squad_vs_squad`: `+60` Sieg / `+25` Niederlage | `solo_large`/`mass_warfare`: `+120` / `+50` | Liga: `+80`/Runde + `+200` Meister | Kills: `+5` Bot / `+25` Panzer,Juggernaut,`ROGUE_TANK` / `+2` Assist | `FORWARD_RELAY` `+10` | `A_RESUPPLY_ALLY`/`A_HEAL` `+5` (max `3x`/Match) | `CHALLENGES` `+100..250` | `ACE_BOUNTY`: `+15` (2★) / `+30` (3★) | `2v2v2` Dominanz-Bonus `+25%` Scrap vs Führenden | `Testarena`/`Training`: `0` (max `+10` Tages-Übungsbonus).
- **`SCRAP_COSTS`**: Repair-Bay Sofort: `0` (1 Match Pause) / `15` (Infanterie/Drohne) / `35` (Juggernaut/Panzer) | Sektor-Tech: T1 `100` / T2 `180` / T3 `250` | `INTEL_BRIEFING_COST=15`.
- **`COMMAND_POST_CONFIG`**: Relay HP `600` (`900` Upgrade/2v2/Bastion, `1200` in 2v1); `commandEnergy` Max `100` (`130` Upgrade), Regen `8/s` (`10/s` Team 2v2/2v2v2, `16/s` mit `FORWARD_RELAY`, `+10%` Solar Trickle, `+30%` `FINAL_PUSH_OVERDRIVE`); Costs: `Go-Code=15`, `Waypoint/Corridor=20`, `Stance=10`, `Ghost-Ping=25` (`6.0s`), `Live-Chip-Override=30` (`12.0s`, Prio `4.5`), `Cargo-Drone=45`, `Recon-Sweep=60`, `Tactical-Drop-Pod=80`; Relay `<50% HP`/EMP -> `1.5s` Latenz; `goCodeTimeoutSec=8.0` *(Einmal-Trigger-Impuls, Direktbefehle persistent — `[PLANNED P5]` `G8`-Klärung, `Kritik #20`)*.
- **`FIELD_TACTICS_CONFIG`**: `WRECK_SALVAGE` `3.0s` (`1.5s` Magnet) -> `+50% Ammo & +25% HP` (`6m`) ODER `+15 Scrap` (`+25` Magnet); `IFF_JAMMING` `4.0s` (`Relais <25%` oder `EMP_PYLON`/`EMP_BOMBING` `10m`); `VIRUS_INJECTION` `3.5s` (`Scout`/`Engi` an feindl. Turret/Pylon) vs neutral `AUTO_TURRET` `2.0s`; `NEUTRAL_HARDPOINT` `4.0s`; `Leech`-Sabotage `8.0s`; `FORWARD_RELAY` `3.0s` (Uplink `1.0s`, unbegrenzter Drohnen-Funk).
- **`SECTOR_BUDGET_CONFIG` & `SECTOR_UNLOCKS`**: Budget `25` (`60x60`) / `60` (`100x100`), max `40%` Fallen; Niemandsland `12–16m`; min `2` Pfade (min `1` `>=3m`). Kosten: Start `LOW_WALL(1)`, `HIGH_WALL(3)`, `MINE_PROX(2)` | T1 `BUSH(1)`, `MINE_GLUE(2)`, `ALARM(2)` | T2 `EMBRASURE(2)`, `MINE_ACID(3)`, `TIMING_LASER(3)` | T3 `SWITCH+GATE(4)`, `CHARGE_PAD(3)`, `Wetterfeste Minen-Mod` (`20%->10%` Blindgänger).
- **`NEUTRAL_OBJECTS_CONFIG`**: `AUTO_TURRET` (`180 HP`, `BURST`/`MG`, 360°) | `ROGUE_TANK` (unhackbarer `Light-APC`/`Siege-Tank`, Bonus-Scrap) | `EMP_PYLON` (`20s` CD, `10m` EMP) | `TILE.JAMMER` (`120 HP`, `10m` Drohnen-Block, max `2`/Sektor).

## 2. ENVIRONMENT, WEATHER, AIR EVENTS & GROUND EVENTS (`[IMPLEMENTED v1.6]`)
- **`TIME_OF_DAY_CONFIG`**: `05:00–07:30` Morgen (`DAWN_MIST -20%` bis `08:00`, kühles Licht) | `07:30–17:30` Tag (`100%` Sicht, `+10%` `SOLAR_TRICKLE`) | `17:30–20:00` Abendstunde (`-15%` gegen Sonne) | `20:00–05:00` Nacht (`-40%` Sicht; Scheinwerfer `25m` Sicht / `60m` sichtbar, Schleichfahrt `10m`).
- **`TIME_FLOW_PRESETS`**: `STATIC=0x` | `REALTIME=1x` | `TACTICAL_CYCLE=60x` (`1 Min=1h`) | `EXPEDITION_CYCLE=96x` (`15 Min=24h`) | `TIMELAPSE_MATCH_CLOCK` (z. B. `10 Min=144x`, `60 Min=24x` bis `06:00`).
- **`SEASONS_CONFIG`**: `SUMMER` (trocken, Staub, `100%` Traktion) | `AUTUMN` (rostrot `BUSH`, Laub, mehr Regen) | `WINTER` (Schnee, `25%` `TILE.ICE`, Schneefall) | `INDUSTRIAL` *(Live-Code: Alias auf `ARENA_THEMES.ARMY_BLUE`, Default; Taktik-Schiefer `#8C96A6` aus `07 v1.5` als `OPTION_A_V1_5_REFERENCE` in `07` §2.3 archiviert)*.
- **`EXTREME_WEATHER_CONFIG`**:
  - `RAIN_LIGHT` (`15s` Warnung): Sicht `-15%`, `FLAMETHROWER -20%`.
  - `RAIN_HEAVY`: Boden -> `MUD` (`0.65x` Speed), Säure neutralisiert (`2s`), Minen-Blindgänger `20%` (`10%` Mod, `ROLLING_MINE` immun) alle `10s`, Schilde `-20%` Dauer, EMP-Kettenblitz (`1.5s`, `3m`, max 2).
  - `DENSE_FOG` (`fogDensity 0..1`): Sicht `15–30m` (`Spotter-Drone -20%` weniger Malus) | *shortDesc*: Dichter `FogExp2`-Nebel | *proTip*: `AWACS-Rover` & `S_SOUND` schalten ihn faktisch aus.
  - `SANDSTORM` (`intensity 0..1`): Sicht `12–18m`, orange-gelber Sturm, `Spotter-Drone -15%` Speed | *proTip*: `Ghost` braucht `F_MARK`; Nahkämpfer dominieren.
  - `BLIZZARD` (`WINTER`): Sicht `18m`, `ICE`-Ausbreitung, `-15%` Feuerrate | *proTip*: `FLAMETHROWER` oder `CHARGE_PAD` brechen Vereisung.
  - `ION_STORM`: Funk-Kosten `+25%`, `S_RADAR -30%`, Energieschilde `+15%` schneller | *proTip*: Spart teure Overrides und spielt schildlastig.
- **`AIR_EVENTS_CONFIG` (3-Schritt-Warnung: `T-6.0s` Sound/Schneise, `T-2.0s` Zielkreis, `T=0s`)**:
  - `SUPPLY_DROP`: Fallschirm-Ammo / Medkit / Booster.
  - `AIRSTRIKE_RUN`: `4–6` Bomben, `50 DMG`, zerstört `LOW_WALL` / `BUSH`, Rauch.
  - `EMP_BOMBING`: `15m`, `5.0s` Disable, `0 DMG`.
  - `FLARE_DROP`: `25m`, `15.0s` hebt Nebel / Regen / Dunkelheit lokal auf.
  - `ROGUE_REINFORCEMENT`: Spawnt `NEUTRAL_HOSTILE` in Flanke des Führenden.
- **`GROUND_EVENTS_CONFIG` (`T-4.0s` Boden-Warnung)**:
  - `EARTHQUAKE` (`3.0s`, zerstört `30%` beschädigter `LOW_WALL`, öffnet `1–2` `BREACH_WALL`, löst `MINE_PROX` aus) | *proTip*: Öffnet unverhoffte Panzer-Korridore.
  - `THERMAL_VENT` (`2–4` Geysire, `r=6m`, `15.0s`, Kern `3m=5 DMG/s`, Ring=`SMOKE`) | *proTip*: Treibt `HALTEN`-Stellungen aus Deckungen.
  - `GROUND_SURGE` (EMP-Ring `0->45m` in `4.0s`, entlädt Schilde, `AUTO_TURRET` `4.0s` aus) | *proTip*: Timing für `GO_A`-Sturm nutzen.
  - `SINKHOLE_MUD` (`r=12m` `TILE.MUD`, `0.55x` Speed, `25.0s`) | *proTip*: Bremst Panzerangriffe auf offenem Feld ab.

## 3. PROGRESSION, RANKS, ALLE 12 TROPHÄEN, CONTRACTS & NET (`[IMPLEMENTED v1.6]`)
- **`VETERAN_RANKS_CONFIG`**: Rang 0 (`0–2` Kills, Rekrut) | Rang 1 (`3–7`, Veteran, 1★, `+5%` Reload, leichte Kampfspuren) | Rang 2 (`8–14`, Elite, 2★, `+10%` Präzision, Gold-Visier, Kopfgeld `+15`) | Rang 3 (`15+`, Ace, 3★, **`+1` Bonus-Chip `[ACE-RESERVE-SLOT]`**, Streifen, Kopfgeld `+30`). `CORE_RECOVERY`: `60s` Timer, Rettung bewahrt `50%` Kills/Sterne.
- **`COMMANDER_RANKS_TABLE` (10)** — XP: Sieg `+120`, Teilnahme `+50`, Ziel `+60`, Kern `+35`, Auftrag `+80..250`, Survival-Welle `+15`:
  `1:ROOKIE(0)` | `2:CORPORAL(250, +1 Squad-Preset)` | `3:SERGEANT(750, Silber-Badge)` | `4:LIEUTENANT(1500, Wappen-Symbole)` | `5:CAPTAIN(3000, Gold-Badge+Licht)` | `6:MAJOR(5500, +1 Loadout-Slot)` | `7:COLONEL(9000, OBSIDIAN_COMMAND)` | `8:BRIGADIER(14000, Holo-Podest)` | `9:FLEET_ADMIRAL(20000, Gold-Platin-Rahmen)` | `10:SUPREME_COMMANDER(30000, APEX_COMMANDER-Holo)`.
- **`TROPHY_CABINET_MILESTONES` (12 Hologramme im Hangar — vollständige Freischaltbedingungen, Zero-Loss):**
| # | ID | Freischaltbedingung |
|---:|---|---|
| 1 | `T_FIRST_ACE` | Erster 3-Sterne-Ace (`15+` Kills) |
| 2 | `T_SURVIVAL_25` | Welle `25` in `ENDLESS_SURVIVAL` erreicht |
| 3 | `T_MOLE_HUNTER` | `5` grabende Tunnelbohrer (`mole_sapper`) abgefangen |
| 4 | `T_HEX_CHAMPION` | `2v2v2`-Waben-Champion |
| 5 | `T_BASTION_GUARD` | `HORDE_BASTION` Welle `5` überlebt |
| 6 | `T_CORE_SAVIOR` | `5` Veteranen-Speicherkerne geborgen |
| 7 | `T_NIGHT_GHOST` | Nacht-Sieg ohne Scheinwerfer |
| 8 | `T_CHAIN_REACTION` | `2` Panzer durch Ammo-Rack-Kettenexplosion zerstört |
| 9 | `T_ARCHITECT` | Eigene Custom-Arena + Mini-Kampagne erstellt |
| 10 | `T_MASTER_CODER` | `OVERCLOCK_SYNERGIES` aktiviert |
| 11 | `T_CAMPAIGN_HERO` | Bootcamp `10/10` abgeschlossen |
| 12 | `T_SUPREME` | Kommandanten-Rang `10` (`SUPREME_COMMANDER`) erreicht |
- **`CONTRACT_GENERATOR_TEMPLATES`**: `3` Daily (`24h`) + `2` Weekly (`7d`, `+350..500 Scrap` + Skin-Chance) + `1x` freier Daily-Reroll. Tiers: T1 `<1150` (`+60..80`), T2 `1150–1450` (`+120..160`), T3 `>1450` (`+200..250` + Skin).
- **`MISSION_RANK_THRESHOLDS`**: `S` (Optimalzeit, `0` Verluste, Sekundärziel) | `A` (`<=1.3x` Zeit, `<=1` Verlust) | `B` (`<=1.7x` Zeit) | `C` (Abgeschlossen).
- **`MATCH_TIMER_PRESETS`**: `10 | 15 | 30 | 45 | 60 Min | ENDLOS` *(nur Survival)*; `FINAL_PUSH_OVERDRIVE` letzte `90s`; `TACTICAL_CEASEFIRE`: `2` Pausen/Allianz (`3:00` max), `12:00` Match-Cap, `5s` Resume-Countdown.
- **`NET_CONFIG` & `SPECTATOR_LIMITS`**: `maxClients=5` (Stern `1` Host + max `5` Clients); `inputHzRange=[20,30]`; `interpolationMs=50`; `maxSpectators=2`; `webrtcAudioBitrateKbps=24`; `wegoPlanSec=45`; `wegoSimSec=30`; `wegoMaxBytesPerRound=5120`; `leaderboardMergeMaxBytes=3072`; `LEADERBOARD_INTEGRITY_HASH` (Hash aus `balanceConfig`-Version + Match-Telemetrie); `netModes=['OFFLINE','HOST','CLIENT','WEGO']`. **`[DEFERRED P8]`**: `iceServers` (STUN + optional TURN-Fallback), `binaryDeltaEnabled`, `reconcileThresholdM=0.3`.
- **`ENDLESS_SURVIVAL_CONFIG`**: `extractOrPushWaveInterval=5`; `mutatorWaveInterval=5`; Mutatoren `['Nachtschicht','Boden-Instabilität','Panzer-Kolonne','EMP-Gewitter']`; `tacticalDropPodEnergy=80`.
- **`TRAINING_FOCUS_TEMPLATES` (6)**: `ANTI_TANK` | `SNIPER_FOG_RECON` | `MINEFIELD_BREACH` | `FORTRESS_SIEGE` | `LOGISTICS_ENDURANCE` | `BALANCED_SKIRMISH` -> Gegner-Power-Score `[0.92..1.08] * playerPowerScore`.

## 4. GRAPHICS, COLORBLIND, UI-THEME & SETTINGS DEFAULTS (`[IMPLEMENTED v1.6]`)
### 4.1 `GRAPHICS_PRESETS` (Default: `standard`)
| Preset | Material | Textur | Shadows | Bloom | Anisotropy | PixelRatio | Cull | Wetter-Pool |
|---|---|---|---|---|---|---|---|---|
| `performance` (Alias `low`) | `MeshLambertMaterial` | `128px` | aus | aus | 1x | `<=1.0` | `60m` | `reduced` |
| `standard` *(iGPU Default)* | `MeshLambertMaterial` | `128px` | **aus** | aus | 1x | `<=1.5` | `70m` | `one_draw_call` |
| `high` | `MeshStandardMaterial` PBR | `256px` | `pooled_dynamic` | aus | 4x | `<=1.5` | `75m` | `full` |
| `ultra` | `MeshStandardMaterial` PBR | `512px` | `PCFSoftShadowMap` | `true` | 8x | `<=2.0` | `95m` | `full` |

### 4.2 `UI_THEME_COLORS`, `MINIMAP_SHAPES` & `COLORBLIND_PALETTES`
- `UI_THEME_COLORS`: `bg=#0D1117` | `panel=#161B22` | `border=#30363D` | `mark=#FFD600` | `neutral=#FF9100`.
- `MINIMAP_SHAPES`: `ALLY=circle` | `ENEMY_1=triangle` | `ENEMY_2=diamond`.
| Palette | `TEAM_BLUE` | `TEAM_RED` | `TEAM_GOLD` | `DOME_ALLY` / `DOME_ENEMY` |
|---|---|---|---|---|
| `STANDARD` | `#2979FF` | `#FF3D00` | `#FFD600` | `#00E5FF` / `#FF5252` |
| `DEUTERANOPIA` | `#0072B2` | `#E69F00` | `#CC79A7` | `#56B4E9` / `#D55E00` |
| `PROTANOPIA` | `#0072B2` | `#F0E442` | `#56B4E9` | `#009E73` / `#E69F00` |
| `TRITANOPIA` | `#009E73` | `#D55E00` | `#CC79A7` | `#56B4E9` / `#FF3D00` |

- `USER_SETTINGS_DEFAULTS`: `graphics:{preset:'standard',particleDensity:1.0,shadows:false,bloom:false,cullDist:70,fpsCounter:true,colorblind:'STANDARD',hudScale:1.0,screenShake:1.0,menuBackground:'flyover',crosshairNeutralColor:'#39FF14'}` | `audio:{master:0.8,sfx:0.85,music:0.6,voiceSynth:0.75,adaptiveScore:true,muted:false,voiceMode:'TEXT_SCHNELLFUNK',micDeviceId:'',micGain:1.0,noiseSuppression:true}` | `controls:{mouseSens:1.0,invertY:false,droneScrollSpeed:1.0,touchpadMode:false,keybindPreset:'DEFAULT',keybinds:{}}` | `gameplay:{defaultEnvReflex:'AUTO_TACTICAL',emergencyEject:true,killcamEnabled:true,defaultVoicePack:'MILITAERISCH_KUEHL',testerMode:false,tooltipDelayMs:300,showProTips:true}` | `cloud:{enabled:false,endpointUrl:'',lastSyncAt:0}`.
  - **`[IMPLEMENTED v1.9-ui]` Gag- & Stadion-Deko-Defaults (`v1.9-plan5`, alle Default `AN`, entkoppelt vom Grafik-Preset!):** `gameplay.stadiumGagsEnabled: true` *(Hauptschalter für Megafone, Mauer-Bots, Durchsagen-Ticker, Werkbank-Deko, Wand-Graffitis, Wackelkopf & Bot-Gags — auch auf `PERFORMANCE`/`LOW` aktiv!)* | 3 Einzel-Audio-Toggles: `audio.gagReverseBeep: true`, `audio.gagElevatorMusic: true`, `audio.gagHomeQuietZone: true`.
  - **`[PLANNED v1.9-feel1 / P5c]` Weitere Komfort-Toggles (`v1.9-plan6`):** Helm-Trägheit im 3D-Waben-HUD (`1–2 px`, abschaltbar, `v1.9-feel1`) sowie Solo-Micro-Hitstop-Toggle (`35–45 ms` bei Sniper-Headshot-Kill, Panzerabwehr, C4/Overload; nur Solo-Ego, `P5c`).

## 5. `DEFAULT_KEYBINDS_TABLE` (LIVE `v1.6` + P5 KONFLIKTFREI), QUICK-CHAT, VOICE & PREFABS
- `KEYBIND_CONTEXTS`: `GLOBAL | EGO | DRONE | TAB_VISOR | REBOOT | SPECTATOR | EDITOR`.
- `RESERVED_GLOBAL_KEYS`: `Escape | Tab | F1 | Shift+F1 | F2`.
| Aktion | Default (`v1.6` + P5 konfliktfrei) | Legacy (`LEGACY_CMD`) | Kontext |
|---|---|---|---|
| Move / Sprint / Crouch / Jump | `KeyW/S/A/D` / `ShiftLeft` / `ControlLeft` / `Space` | gleich | `EGO` |
| Fire / ADS(+Laser-Designator) | `MouseLeft` / `MouseRight` | gleich | `EGO` |
| Reload / Interact | `KeyR` / `KeyE` | `Shift+KeyR` / `KeyF` | `EGO` |
| **`POSSESSION_UPLINK`** | **`KeyJ`** *(v1.6 Fix!)* | `KeyB` | `EGO`, `DRONE` |
| `CMD_WAIT` / `CMD_FOLLOW` / `CMD_COVER_ME` | `KeyQ` / `KeyX` / `KeyH` | `KeyQ` / `KeyE` / `KeyR` | `EGO`, `DRONE` |
| **`CMD_FLANK_*`** (L/R/BL/BR) | **`KeyF+Digit1..4`** *(v1.6 Fix — bleibt Flanke!)* | `KeyF+Digit1..4` | `EGO`, `DRONE` |
| **`CMD_FORMATIONS`** *(Kreis/Linie/Keil/Halbrund, Toggle / `H+0` auflösen — Profi-Shortcut neben Kontext-Radial)* | **`KeyH+Digit1..4`** *(`[PLANNED P5b]`, `G6`, konfliktfrei zu Flanke!)* | — | `EGO`, `DRONE` |
| `CMD_RETREAT` | `KeyG` | `KeyG` | `EGO`, `DRONE` |
| `TACTICAL_VISOR` / `GO_CODE_A..C` | `Tab` / `Digit1..3` | gleich | `GLOBAL` / `TAB_VISOR, DRONE` |
| `REBOOT_SLOT_1..6` / `WEAPON_SLOT_1..3` | `Digit1..6` / `Digit1..3` | gleich | `REBOOT` / `EGO` |
| `QUICK_CHAT` / `TOP_DOWN_SNIPPET` / `DRONE_CAMERA` | `KeyV` / `KeyT` / `KeyK` | gleich | `GLOBAL` / `EGO` / `GLOBAL` |
| **`SMART_PING` / `COMMANDER_FOCUS`** | **`MouseMiddle kurz (<=0.25s)` / `KeyY kurz (<=0.25s)`** *(`[PLANNED P5b]`: auf Feind = automatische Commander-Fokus-Markierung; `KeyQ` bleibt konfliktfrei `CMD_WAIT`!)* | gleich | `GLOBAL` |
| **`TACTICAL_RADIAL`** *(`[PLANNED P5b]`, `Kritik #11`)* | **`MouseMiddle halten (>0.25s)` / `KeyY halten (>0.25s)`** *(Primärweg für Formationen, Flanken & Direktbefehle, `src/ui/tacticalRadial.js`)* | gleich | `EGO`, `DRONE` |
| `WEAPON_WHEEL` | **`KeyB`** (+ Mausrad / `Digit1..3`; *frühere Doppelbelegung `MouseMiddle -> Waffenrad` & `KeyQ -> Commander-Fokus` = `[SUPERSEDED by P5b]`*) | — | `EGO`, `DRONE` |
| `VOICE_PTT` / `TACTICAL_CEASEFIRE` / `MUTE_AUDIO` | `KeyC` / `KeyP` / `KeyN` | gleich | `GLOBAL` |
| `CONTEXT_HELP` / `FIELD_MANUAL` / `DEV_MODE` / `PAUSE_MENU` | `F1` / `Shift+F1` / `F2` / `Escape` | gleich | `GLOBAL` |
| **`DEBUG_CAPTURE_TOGGLE`** *(`[PLANNED v1.9-dbg]`)* | **`F8`** *(1× Zielmodus Drohne, 2× START, 3× STOPP + Dialog; `Esc` bricht Zielmodus ab; `Shift + Mausrad` = Kreisradius `10–80 m`, vor `droneMode`-Zweig abgefangen, nur bei aktivem Capture!)* | — | `EGO`, `DRONE` *(Test & Spiel)* |
| **`DEBUG_CAPTURE_MARKER`** *(`[PLANNED v1.9-dbg]`)* | **`F9`** *(Marker + optionale einzeilige Notiz; Spiel läuft weiter, Steuerung während Tippens gesperrt)* | — | `EGO`, `DRONE` *(Test & Spiel)* |
| Testmodus-Shortcuts (`main.js`/`playerController.js`) | `F4` Env-Edit · `F5` Alle Waffen · `Ctrl+E` Test-Panel · `B` Waffenrad *(ehem. `Mittelklick` `[SUPERSEDED by P5b]`)* | — | `test_mode` |
| **`FREE_LOOK`** *(`[PLANNED P5b]`, `G4`)* | **`AltLeft`** (trennt `cameraYaw`/`bodyYaw`; Befehle nutzen `bodyYaw`) | — | `EGO` |

- *`[PLANNED v1.9-ui-hf]` `F2`-Beschriftungs-Fix (`v1.9-plan6`):* `src/ui/ui.js:108` (Spickzettel) & `:660` (Start-Footer) beschriften `F2` fälschlich als „Audio-Mixer“, während `devMode.js` / `uiAudioConfig.js` `F2` als `DEV_MODE` binden → in `v1.9-ui-hf` auf **`DevMode`** korrigieren.

- `QUICK_CHAT_CATALOG` (12, `V`-Taste + Karten-Ping): `[1] Angriff auf mein Ziel!` | `[2] Sammelpunkt bei GO_A!` | `[3] Flanke decken / Rückzug!` | `[4] Halte Position / Verteidigen!` | `[5] Brauche Luftpost / Munition hier!` | `[6] Reparatur / Techniker benötigt!` | `[7] Bitte Bereich mit Flare ausleuchten!` | `[8] Ziel markiert — Artillerie-Feuer!` | `[9] Tunnelbohrer-Alarm (Untergrund)!` | `[10] Panzer / Ace-Veteran gesichtet!` | `[11] Verstanden / Bin unterwegs!` | `[12] Bitte Waffenstillstand (Kurze Pause)!`
- **`VOICE_PACKS_PRESETS`** (vollständige Stil-Beschreibungen):
  - `MILITAERISCH_KUEHL`: knapp, präzise Funkcodes.
  - `PATZIG_SOELDNER`: sarkastisch, locker.
  - `SYNTH_ANALYTISCH`: trocken, Prozent-/Telemetrie-Stil.
- `SQUAD_EMBLEM_CATALOG`: `12` Schildformen x `8` Symbole (`Blitz`, `Totenkopf`, `Zahnrad`, `Schild`, `Maulwurf`, `Adler`, `Stern`, `Fadenkreuz`) + `primaryColor` + `accentColor`.
- **`EDITOR_PREFABS_CATALOG`** (vollständige Tile-Zusammensetzung):
  - `BUNKER_BASTION (12x12)`: `HIGH_WALL` + `EMBRASURE` + `BREACH_WALL` + `AUTO_TURRET`.
  - `RELAY_COMPLEX (16x16)`: `FORWARD_RELAY` + `SWITCH+GATE` + `CHARGE_PAD`.
  - `BRIDGEHEAD_CHOKE (14x10)`: `6m` Engpass + Deckung + `TILE.JAMMER`.
  - `COVER_CLUSTER (8x8)`: asymmetrisch `LOW_WALL` + `BUSH`.

## 6. COMPLETE WEB AUDIO KEY REGISTRY (**`129` OFFIZIELLE KEYS**, `[IMPLEMENTED v1.7-P4]`)
*Alle mit Synth-Fallback; `public/sounds/<key>.(mp3|ogg|wav)` überschreibt.*
### 6.1 `[IMPLEMENTED v1.6]` Kern-Keys in `AUDIO_REGISTRY` (114 Keys)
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

### 6.2 `[IMPLEMENTED v1.7-P1]` v1.5 Keys in `AUDIO_REGISTRY` (6 Keys -> Zwischensumme `120`)
- `bot_explode` (`combat/sfx`) | `cmd_wait` (`comms/voiceSynth`) | `cmd_follow` (`comms/voiceSynth`) | `cmd_guard` (`comms/voiceSynth`) | `cmd_flank` (`comms/voiceSynth`) | `cmd_retreat` (`comms/voiceSynth`).
- *Umgesetzt in `7e17dc4`:* Alle 6 Keys offiziell in `src/config/uiAudioConfig.js`, `PAKET_B_AUDIO_ENTRIES` & `LOCAL_AUDIO_*` entfernt.

### 6.3 `[IMPLEMENTED v1.7-P4]` Phase-4 Menü- & Nachlade-Keys in `AUDIO_REGISTRY` (9 Keys -> **GESAMT `129`**)
- **Haupt-Untermenü-Melodien (6, `category:'music', channel:'music', loop:false`)**: `menu_main` | `menu_workshop` | `menu_chip_editor` | `menu_gallery` | `menu_codex` | `menu_settings` *(Untertabs behalten Hauptmelodie)*.
- **Nachlade- & Bereit-Sounds (3, `category:'combat', channel:'sfx', loop:false`)**: `weapon_reload_start` | `weapon_reload_done` | `weapon_ready`.
- **Summe**: `114 + 6 + 9 = 129` eindeutige offizielle Keys in `uiAudioConfig.js` (verifiziert gegen `HEAD b4391ac`).
- **`ADAPTIVE_SYNTH_SCORE_STAGES`**: `STAGE_1_RECON` | `STAGE_2_CONTACT` | `STAGE_3_OVERDRIVE` (0 KB prozedural).

### 6.4 `[IMPLEMENTED]` `AUDIO_KEY_ALIASES` in `src/audio/audioEngine.js:19-36` (16 Aliase)
| Alias-Key | Ziel-Key in `AUDIO_REGISTRY` |
|---|---|
| `c4_detonate` | `breach_blast` |
| `air_event_warning` | `flyover_jet` |
| `ground_event_warning` | `earthquake_rumble` |
| `supply_drop_land` | `crate_land_thud` |
| `airstrike_boom` | `breach_blast` |
| `emp_blast` | `emp` |
| `thermal_vent_hiss` | `thermal_hiss` |
| `emp_ground_surge` | `ground_surge` |
| `sinkhole_collapse` | `earthquake_rumble` |
| `radio_chirp` | `quick_chat_ping` |
| `ammo_rack_boom` | `ammo_cookoff_boom` |
| `core_recovered` | `pickup_item` |
| `core_delivered` | `relay_capture` |
| `mine_trigger` | `mine_beep` |
| `cargo_drone_inbound` | `cargo_drone_flyby` |
| `go_code_horn` | `overdrive_siren` |

### 6.5 `[IMPLEMENTED v1.9-p1b]` Audio-Lifecycle, Unlock-Sync & Einzel-Voice-Stop (`src/audio/audioEngine.js`)
- **`stopVoice(voiceId)` & `stopKey(rawKey)`**: Gezieltes Beenden laufender Preview-/Effekt-Stimmen (z. B. Live-Galerie beim Bot-Wechsel/Feuern/Schließen); `virtualHandle.stop()` im Headless-Modus ruft jetzt sauber `removeVoiceHandle(key, virtualHandle)` auf.
- **Menü-Musik-Startfix (`#10`)**: `hasLiveMusicHandle()` verhindert blinde Neu-Starts; `resumeIfSuspended()` triggert nach aufgelöstem `audioCtx.resume()` `applyGainGraph()` + `syncMusicLayers()`; `preloadSounds()` ruft bei `gestureUnlocked && musicContext !== 'silent'` `syncMusicLayers()`.
- **Placeholder-Token-Race**: `startMusicLoopIfNeeded()` markiert ladende Tracks mit `isPlaceholder: true` und aktualisiert bei erneutem `syncMusicLayers()` `existing.token = musicSyncToken`, sodass laufende Decodes nicht mehr abgebrochen werden. Unverändert: **`129` offizielle Keys**.

### 6.6 `[PLANNED v1.9-audio]` Räumliches Audio, Hörkreise & Explosions-Dämpfung (`SPATIAL_AUDIO_CONFIG`)
- **IST-Diagnose (`audioEngine.js:473–625`)**: Bisher keine Distanz-, `StereoPannerNode`- oder distanzabhängige `lowpass`-Dämpfung; von den Bewegungs-Keys (`step_*`, `tank_engine`, `drone_hum`, `cargo_drone_hum`) wird derzeit nur `step_player` (`playerController.js:1139`) getriggert.
- **Zentrale Config (`src/config/uiAudioConfig.js` -> `SPATIAL_AUDIO_CONFIG`) + `audioEngine.updateListener({ x, y, z, yaw, mode })`**:
  - **Eigene Schritte / Waffe**: Ego `100 %` trocken/zentriert | Drohne aus *(ggf. leises Drohnen-Summen)* | `1` Schritt.
  - **Fremde Bot-Schritte (`step_*`)**: Ego **`0–14 m`** (Fade ab `4 m`, darüber vor Start verworfen) | Drohne **`0 %`** | max. **`3`** nächste Bots.
  - **Motoren / Ketten / Drohnen-Summen (`tank_engine`, `drone_hum`, `cargo_drone_hum`)**: Ego **`0–22 m`** (max. `2` dominante Loops statt 10 parallel) | Drohne **aus** *(Ausnahme: `cargo_drone_hum` beim Abwurf)*.
  - **Schüsse & Treffer**: Ego `0–45 m` (Fade/weicher ab `18 m`) | Drohne `0–65 m` (`~45–60 %`, leichtes `lowpass` für Übersicht).
  - **Explosionen / Mörser / C4 / Absturz**: Ego **`0–95+ m`** (nah knackig, fern leiser & dumpf) | Drohne `~70 %` (ebenfalls distanzgedämpft) | max. **`4`** gleichzeitig (älteste/leiseste wird ersetzt).
  - **Funk, Pings, Warnungen, UI**: Immer `100 %` klar (nicht distanzgedämpft).
- **Filter- & Performance-Design (Notebook-iGPU-sicher, ohne schweres `HRTF`)**:
  - **`StereoPannerNode`** (`pan` aus Links/Rechts-Vektor) + **Distanz-`lowpass` (`BiquadFilterNode`)**: `0–10 m` `~18.000 Hz`, `25 m` `~3.500 Hz`, `50 m+` `~650–900 Hz` (dumpfes Grollen!).
  - **Cull *vor* Play/Decode**: `dist > maxDist` bzw. im Drohnen-Modus verbotene Kategorie -> `{ played: false, reason: 'CULLED_DIST' }` (`0` Web-Audio-Nodes).
  - **Globales SFX-Limit (`~20–24` Stimmen)** mit Priorität *UI/Funk > Explosion > Schuss > Motor > Schritt*.
  - **Polish**: Explosions-Schallverzögerung (`dist / 343 m/s`, Cap `0.22 s`), kurzes Ducking (`-6 dB` / `~0.4 s` bei Explosion `< 15 m`), Micro-Pitch (`±5 %`), Schritt-Cooldown (`~0.35–0.5 s`); optional später Wand-Dämpfung via `checkLineOfSight()` (`lowpass × 0.65`).
  - **Geplante `+17` neue Keys (`129 -> 146`, alle mit prozeduralem `synth`-Fallback, überschreibbar durch eigene `.wav`/`.mp3`)**:
    - *Bestehende `+5` (Low-HP & Treffer-Feedback):*
      - `low_hp_vent` — schweres Roboter-„Atmen“ (Kühllüfter-/Hydraulik-Zischen, `< 30 % HP`, alle `~1.5 s`, Ego-only `0 %` in Drohne; Fallback: gefiltertes Rauschen mit weichem Auf-/Ab-Fade)
      - `low_hp_pulse` — tiefer „Metall-Herzschlag“ / Reaktor-Pumpen (`< 15 % HP`, Ego-only; Fallback: `sine`/`triangle` `72 → 42 Hz`)
      - `low_hp_servo_glitch` — gelegentliches Servo-Stottern / Funken-Knistern (`< 15 % HP`, Ego-only; Fallback: kurzes `square`/`sawtooth`-Knistern)
      - `hit_armor_heavy` — schwerer Hüllen-/Panzertreffer (Kanone/Mörser/Railgun; Fallback: `140 → 45 Hz` + Rausch-Kick)
      - `hit_explosion_muffle` — kurzes „Benommen“-Dumpfwerden bei Nah-Explosion (`< 15 m`; triggert `lowpass`-Ducking `~0.4–0.5 s`)
    - *Neue `+12` (`v1.9-plan4` — Squad-Funk, Announcer, Kampffeld & zerstörbare Staffage):*
      - `squad_callout_fire` (`comms/voiceSynth`) — kurzer Funk-Einzeiler-Impuls bei Salve/Zielerfassung
      - `squad_callout_warn` (`comms/voiceSynth`) — Funk-Warnimpuls bei Schildbruch / einfliegendem Mörser
      - `squad_callout_support` (`comms/voiceSynth`) — Funk-Impuls bei Reparatur / Munition / `DOME_SHIELD`
      - `squad_callout_kill` (`comms/voiceSynth`) — Funk-Bestätigung bei Ziel ausgeschaltet
      - `announcer_headshot` (`flow/voiceSynth`) — markantes „HEADSHOT!“-Callout bei Spieler-Kopftreffer (abschaltbar über Callouts/Voice-Regler)
      - `mortar_incoming` (`combat/sfx`) — abfallendes Anflug-Pfeifen in den letzten **`1.2s`** vor Einschlag, **nur wenn der Einschlag `<= 15m` vom Spieler liegt** *(vorher `~1.0s / <16m` `[SUPERSEDED by v1.9-plan6]`; keine Doppelzählung, war bereits in `152` enthalten!)*
      - `bullet_near_miss` (`combat/sfx`) — scharfes „Zing/Snap“-Vorbeizischen bei knappem Streifschuss (`<1.5m` am Ego-Kopf)
      - `prop_metal_clang` (`world/sfx`) — hohles Metall-Scheppern (Blechfässer, Warnschilder)
      - `prop_glass_lamp` (`world/sfx`) — Glas-Plopp + Funken (Wandlampen, Neonröhren, Monitore)
      - `prop_steam_hiss` (`world/sfx`) — lautes Zischen (angeschossene Dampf-/Druckrohre)
      - `prop_ceramic_shatter` (`world/sfx`) — trockenes Keramik-/Stein-Bersten (Pflanzkübel, Isolatoren, Sandsäcke)
      - `prop_barrel_boom` (`world/sfx`) — kurzer Zisch-Vorspann + kompakter Knall bei roten Gefahrengut-Fässern
    - **Upgrade bestehender Keys (`v1.9-audio`):** `crate_break` erhält einen satteren **2-Schicht-Holz-Berst-Synth**; `window_break` & `crate_break` werden ab `P5a` mit Weltkoordinaten `(x, z)` räumlich ortbar emittiert. Vorhandene Keys `player_hit` & `shield_hit` bleiben bestehen und können ebenfalls mit eigenen Dateien veredelt werden.
    - **Last-Stand-Spannungs-Akzent (`<=2` Bots/Team):** `audioEngine.js` zieht bei knappen Gefechten dezent den intensiveren Musik-Layer (`STAGE_3_OVERDRIVE`) hoch *(Epilepsie-Safety: alle Rhythmen strikt `< 1 Hz`.)*
    - **Radio-Filter, Stadion-Durchsagen, Optionen & `+6` Keys (`v1.9-plan5`, `146 -> 152`, alle mit `synth`-Fallback & `.wav`/`.mp3`-Override, `< 1 Hz`):**
      - **Radio-Bandpass-Filter (`voiceSynth`):** Leichter `BiquadFilterNode` (`bandpass ~1.8 kHz`) + kurzes Start-/End-Funk-Knacken auf Bot-Funksprüchen & Team-Comms.
      - **Portal-Stil Stadion-Durchsagen:** Trockener Text-Ticker + Gong (`stadium_pa_chime`), **`18–25 s` Anti-Spam-Cooldown**, nur bei echten Highlights (`Headshot`, `Tank-Kill`, `Mauer-Crash`, `Team-Lead`, `Squad-Wipe`); 100 % offline, später per `.wav`/`.mp3` vertonbar, respektiert `gameplay.stadiumGagsEnabled`.
      - **Homezone-Ruhepol (`audio.gagHomeQuietZone`, Default `AN`):** `lowpass`-Dämpfung für Außenlärm + leises Werkbank-Surren in der Home-Zone + `home_heal_ding` bei `100 %` HP.
      - **Pausen-Fahrstuhlmusik (`audio.gagElevatorMusic`, Default `AN`):** `STAGE_INTERMISSION_LOUNGE` (ruhiger Bossa-Nova-Synth in `src/audio/adaptiveSynthScore.js` während Wave-Intermission), abrupt beendet mit `intermission_vinyl_scratch` bei Wave-Start.
      - **Neue `+6` Keys (`146 -> 152`):**
        - `stadium_pa_chime` (`flow/sfx`) — trockener Stadion-Gong vor Durchsagen-Ticker
        - `scope_zoom_tick` (`combat/sfx`) — mechanisches „Surr-Klick“ beim Sniper-Scope-Zoom
        - `vehicle_reverse_beep` (`world/sfx`, Option `audio.gagReverseBeep`, Default `AN`) — langsames LKW-Rückwärts-Piepen (`<=1 Hz`) bei `siege_tank`/`light_apc`/`juggernaut`/`heavy_mortar_walker` mit `forwardSpeed < -0.15`
        - `intermission_vinyl_scratch` (`flow/sfx`, Option `audio.gagElevatorMusic`, Default `AN`) — kurzer Schallplatten-Kratzer beim Abbruch der Pausen-Musik
        - `home_heal_ding` (`flow/sfx`, Option `audio.gagHomeQuietZone`, Default `AN`) — freundliches grünes „Ding!“ bei `100 %` HP in der Home-Zone
        - `bot_panic_siren` (`comms/voiceSynth`, für `P5c`) — kurzes „Wee-oo!“ bei panischer Flucht leichter Bots
      - *Wiederverwendung / `[OPT-P7]`:* Der `REC`-Drohnen-Foto-Blitz (`v1.9-gfx1b`) nutzt den bestehenden Key **`shutter_snap`**; **`boss_foghorn`** ist separat als `[OPT-P7]` (`H5`) vorgemerkt und zählt nicht in die offiziellen Audio-Summen.

### 6.7 `[PLANNED v1.9-ui-hf / v1.9-audio / P5d]` `v1.9-plan6` Audio-Fortschreibung (`129 -> 130 -> 157 -> 159`)
- **IST-Basis (`v1.9-ui`):** `129` offizielle `AUDIO_REGISTRY`-Keys.
- **`[PLANNED v1.9-ui-hf]` (`129 -> 130`, `+1` Key):**
  - **`aegis_shield_shatter`** (`combat/sfx`, räumlich mit `x/z`): Energie-Zerbersten (absteigendes Sirren + Kristall-Klirren + kurzer Tiefton-Puff). Ersetzt `shield_hit` + `window_break` in `weapons.js ~1159–1160` (`[SUPERSEDED by v1.9-plan6]`).
  - **`bot_hit`-Drosselung:** `weapons.js:699` (bisher ohne Position/Limit) & `worldRenderer.js:1258` (schwere Explosionen) → **höchstens `1×` pro `60 ms`**, **höchstens `3` gleichzeitige Voices**.
  - **Knack-Sound (offen, Folge-Analyse nach `v1.9-dbg`):** Der User hört ein schnelles Knacken `2–4×/s`, solange Mörser im Spiel sind (auch mit `2` eigenen Bots + `1` Mörser). Verdacht: `bot_hit`, `mortar`-Abschuss (Sinus `140→42 Hz` + Rauschen; auf Notebook-Lautsprechern bleibt nur Knacken), fehlende Positionierung in `weapons.js:1843`. **Nicht im Hotfix raten** → nach `v1.9-dbg` gezielt über `DEBUG-CAPTURE` `AUDIO`-Events auswerten.
- **`[PLANNED v1.9-audio]` (`130 -> 157`, `+27` Keys = bestehende `23` aus §6.6 + `4` neue Keys):**
  - **Low-Ammo-Akustik („Garand-Ping“):** Ab `< 25 %` Magazin wird der Klick progressiv heller (`lowAmmoThreshold: 0.25` wirkte bisher nur visuell, `empty_click` nur bei Magazin+Reserve leer); beim letzten Schuss vor dem Auto-Reload ein metallisches „PLING!“ über **`low_ammo_ping`** (`weapons/sfx`).
  - **Multi-Kill-Pitch:** Kill-Bestätigungston steigt pro Kill innerhalb von `4 s`; ab dem 4. Kill ein Akkord (keine neuen Dateien).
  - **`weapon_ready` (`uiAudioConfig.js ~385`):** Registriert, aber bisher nie getriggert → Einbindung prüfen & sauber verdrahten.
  - **Mörser-Abschuss-Synth-Upgrade:** Ersatz für den Bass im hörbaren Bereich (`~180–220 Hz` „Plopp“) statt `140 -> 42 Hz` + Rauschen (`[SUPERSEDED by v1.9-plan6]`).
  - **`mortar_incoming`:** In §6.6 bereits enthalten (keine Doppelzählung!) — präzisiert auf letzte **`1.2 s`**, nur wenn Einschlag **`<= 15 m`** vom Spieler liegt.
  - **Neue `+4` Keys (`130 + 23 + 4 = 157`):** `low_ammo_ping` (`weapons/sfx`) | `tank_crush_crunch` (`combat/sfx`, Panzer-Überrollen `P5b`) | `mine_dog_fuse_beep` (`combat/sfx`, `<= 1 Hz`, `0.8 s` Zündverzögerung `P5b`) | `emp_web_zap` (`combat/sfx`, EMP-Störnetz `P5b`).
- **`[PLANNED P5d]` (`157 -> 159`, `+2` Keys):**
  - `grenade_launcher` (`weapons/sfx`, dumpfer Granatwerfer-„Thump“ für `GRENADIER`).
  - `fire_pool_ignite` (`combat/sfx`, Zünden der `PYRO`-Brandlache; optional später `fire_pool_loop`).
  - *`[OPT-P7]` `boss_foghorn` bleibt separat außerhalb der `159`-Zählung.*
