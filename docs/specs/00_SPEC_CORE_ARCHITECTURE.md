# 00_SPEC_CORE_ARCHITECTURE.md — TACTICAL WARFARE (v1.4-final)
# Status: AUTORITATIV | Source: MASTER_SPEC v1.4 + Active Add-ons 2,3v2,4,5,6v3,7,8v2,9v3,10v2,11,12,13,14,15,16,17
# Style: Compact KEY=VALUE | ; lists | | tables | -> transitions | Zero prose filler
# Constraint: SCHRITT 1 NUR DOKUMENTATION. Kein Code vor P0-Freigabe.

## 1. FINAL BRANDING & CONVENTIONS (ADD-ON 16 OVERRIDE)
- `GAME_TITLE="TACTICAL WARFARE"`
- `GAME_SUBTITLE="ROBOTICS COMMAND & FIRST-PERSON UPLINK"`
- `document.title="TACTICAL WARFARE // Tactical Robotics & Command"`
- `START_SCREEN_LOGO="TACTICAL WARFARE"` | `START_SCREEN_SUBLINE="v1.4 // TACTICAL ROBOTICS & COMMAND"`
- `DISPATCH_CARD_HEADER="TACTICAL WARFARE // EINSATZ-BERICHT"`
- `CHRONICLE_HEADER="TACTICAL WARFARE — GEFECHTSPROTOKOLL"`
- `MODE.MASS_WARFARE="MASSEN-WARFARE (50v50)"` (einzige erlaubte Bezeichnung mit "Warfare" als Modus-Name; Spieltitel immer `TACTICAL WARFARE`)
- `INDEXEDDB_NAME="tactical_warfare_db_v1"`
- `LOCALSTORAGE_PREFIX="tw_v1_"` (z.B. `tw_v1_settings`, `tw_v1_last_profile`, `tw_v1_audio`, `tw_v1_devmode`)
- `SCHEMA_VERSION="1.4-final"`
- `BACKUP_FILE="TACTICAL_WARFARE_BACKUP_<YYYY-MM-DD>.twarfare.bak"` (Import-Aliase: `.twarfare.bak`, legacy `.warfare.bak`, `.json`)
- `EXPORT_NAMING`: `<squadName>.squad.json`; `<botName>.bot.json`; `<clusterName>.cluster.json`; `<planName>.battleplan.json`; `<sectorName>.sector.json`; `<arenaName>.arena.json`; `<campaignName>.campaign.json`; `<testName>.test.json`; `TW_REPLAY_<YYYYMMDD_HHMM>.replay.json`; `TW_RANK_<callsign>.rank.json`; `TW_DISPATCH_<YYYYMMDD_HHMM>.png`; `<name>.stats.json`; `<name>.stats.csv`

## 2. CORE PILLARS & EXPLICIT NON-GOALS
- **Core**: 3D-FPS-Taktik-Arena auf einer Ebene (`floors=1`); Echtzeit; Ego-Kamera + PointerLock; Spieler steuert Squad (Bots, Drohnen, Läufer, Panzer), übernimmt jede eigene Einheit (`Possession`), kommandiert im `TAB`-Visier/Drohnen-Leitposten, managt Munition/Nachschub, bricht durch. Kein Held-Einzelkämpfer.
- **Explicit Exceptions zur 2D-Ebene**: `Spotter-Drone` & `Interceptor-Drone` schweben fix `y=4.0m` (keine 3D-Flugphysik); `CARGO_DRONE` fliegt fix `y=6.0m` (Tiefflug `y=2.5m`); `MOLE_SAPPER` nutzt abstrakte Untergrund-Schicht (`A_BURROW`, Oberfläche zeigt Staubspur).
- **Non-Goals (gestrichen, NICHT bauen)**: `LADDER`; `HOLE`; `SWITCH_STAIRS`; `TELEPORTER`; `ELEVATOR_PAD`; `KEY_DOOR`; `SWARMKING_SPAWN`; `ECHO_CHAMBER`; `SHADOW_ZONE`; `COLLAPSING_BRIDGE`; Etagen-Tabs; Cross-Floor-Audio; 3D-BFS über Etagen; Fog-of-War/Breadcrumbs auf Minimap; Power-Kerne/`RELIC`; `CONVERT_TOKEN`; `BOOTS`/`BACKPACK`-Powerups; `WALL_HP`-Abriss (`TILE.WALL` unzerstörbar).
- **Zero-External-Dependency-Start**: Offline-Solo/Lokal startet ohne Internet, ohne Server, ohne Pflicht-Assets (alle Texturen, Modelle, Icons & Sounds prozedural mit optionalem Drop-In-Override).

## 3. TECH STACK & BUILD SETUP
- **Stack**: Vite + Vanilla ES Modules + Three.js + Web Audio API + IndexedDB + Web Worker + WebRTC (optional, `DataChannel` + Opus `24kbps`).
- **Windows-Portable-Setup**: `Install.bat` (portables Node.js LTS in `.node/`, kein Python/Admin nötig) + `start.bat`.
- **Browser-Anforderung**: PointerLock API, WebGL 2, Web Audio, IndexedDB, Web Workers, optional WebRTC/Canvas2D.
- **Offline-First**: Cloud-Sync (`asyncCloudAdapter.js`, `CLOUD_RANKING_SYNC`) standardmäßig `enabled=false`.

## 4. MANDATORY 60 FPS iGPU PERFORMANCE CONTRACT (Intel i7 + iGPU, Preset `standard`)
1. `STAGGERED_AI`: Bots in `4` Gruppen (max. `25`/Gruppe); pro `0.2s`-Tick nur `1` Gruppe evaluiert (`0.6s` Anti-Oszillations-Hysterese).
2. `RAYCAST_PREFILTER`: Distanz- + Sichtkegel-Check vor jedem `Voxel-DDA`-LOS-Check (`>85%` Ersparnis).
3. `GPU_BATCHING`: `16x16` chunked `InstancedMesh` für Boden/Wände/Decken mit Frustum- & Distanz-Culling (`70m` standard / `75m` high / `95m` ultra); `InstancedMesh` pro Chassis/Tracer/Debris; `standard`-Preset = `Zero Real-Time Shadows` (`MeshLambertMaterial`).
4. `WEB_WORKER`: Ab `workerThreshold=30` Einheiten (`MODE.MASS_WARFARE` 50v50) laufen Chip-Evaluator & `2D-BFS` im separaten Thread (`src/gameplay/aiWorker.js`).
5. `ONE_DRAW_CALL_POOLS`: Wall-Decals (1 Atlas + 1 `InstancedMesh`); `entityGlowPool` (Lampen, Scheinwerfer, `DOME_SHIELD` `SphereGeometry(4,24,16)`); Debris/Window-Shatter (`18–26` Shards, `4–6` kleine Wrackteile); Wetter-/Regen-/Sand-/Schnee-/Tunnelstaub-Partikel; Dynamic Scorch Decals im `textureAtlas`.
6. `THROTTLED_SYSTEMS`: Cluster-Centroids, `TETHER`-Distanzen & `TRIGGER`-Flags `1x/s` (`<0.05ms` bei 10 Clustern); Tageszeit-Licht-Interpolation alle `0.5s`; `THREE.FogExp2` (0 Extra-Draw-Calls); Replay-Aufnahme kompakt (`0.25s` Keyframe/Delta).
7. `HIERARCHICAL_BFS`: Auf XXL (`160x160`–`200x200`) grobe `16x16`-Sektor-Knoten bei Distanz `>40m`, feine Tile-BFS nur lokal im `25m`-Umkreis.
8. `MEMORY_HYGIENE`: Striktes `dispose()` für Geometrien, Texturen, Materialien, Worker, Listener & Audio-Nodes bei jedem Arena-/Szenen-Wechsel; keine DOM-Manipulation im Render-Loop (`requestAnimationFrame`), Tooltip = `1` wiederverwendetes DOM-Element.

## 5. MODULE INTERFACE CONTRACT (STRICT)
- Jedes Kern-/Gameplay-/Welt-/UI-Modul exportiert: `init(ctx?)` | `update(dt, ctx)` | `exportState()` | `importState(s)` | `dispose()`.
- **Single Source of Truth**: Alle Konstanten, Preise, HP, Cooldowns, Farben, Keybinds & Audio-Keys kommen ausschließlich live aus `src/config/balanceConfig.js` & `src/config/weaponsRegistry.js` (0 Magic Numbers in Logik-Dateien).
- **Isolierte Änderungen**: Ein Feature-Edit betrifft i.d.R. nur `1–3` Module.

## 6. DIRECTORY TREE (`src/` & `public/`)
```text
taktical-warfare/
├── index.html                  # document.title = TACTICAL WARFARE // Tactical Robotics & Command
├── package.json                # Vite + Three.js (zero heavy deps)
├── vite.config.js              # Dev auto-scan public/sounds/ + build manifest.json
├── Install.bat / start.bat     # Portable Node LTS (.node/) + Start
├── docs/specs/                 # 00..08 konsolidierte Modul-Specs (inkl. 07 Visual Art Direction & 08 UI Theme & Icons)
├── public/
│   ├── sounds/                 # Optional Drop-In MP3/OGG/WAV (<audioKey>.*) + manifest.json
│   ├── icons/                  # chips-sprite.svg (fill="currentColor") + optional Drop-In *.svg
│   └── models/                 # Optional Drop-In *.glb (override procedural unit meshes)
└── src/
    ├── main.js                 # Bootstrap, AssetLoader, Init-Pipeline, Render-Loop
    ├── config/
    │   ├── balanceConfig.js    # Reine Daten/Formeln (01_SPEC_BALANCE_DATA.md)
    │   └── weaponsRegistry.js  # Alle 14 Kern- + 5 Chassis-/Notfallwaffen
    ├── core/
    │   ├── state.js            # Zentraler Laufzeit- & Meta-State + Observer-Slices
    │   ├── eventBus.js         # Typisierter Pub/Sub-Bus (UI, Audio, Replay, Telemetrie, Net)
    │   ├── keybindManager.js   # Kontext-Keybinds, Touchpad-Modus, Legacy-Preset, Live-F1
    │   └── assetLoader.js      # Drop-In-Loader: sounds/, icons/, models/ (.glb) + Fallback
    ├── world/
    │   ├── arenaRegistry.js    # Kuratierte Maps, BOOTCAMP_ARENAS (10), FIRING_RANGE (30x30)
    │   ├── mazeGenerator.js    # generateArena(semi/open/rooms/hex), generateTrainingArena()
    │   ├── worldRenderer.js    # 16x16 Chunks, Pools, Low-Poly-Units, Scars, MVP/Trophy/Photo
    │   ├── textureAtlas.js     # Prozedurale 128–512px Canvas-Texturen, Skins, Emblem, Scorch
    │   └── environmentSystem.js# 24h-Clock, Time-Lapse, 4 Seasons, Extremwetter, windVec, Events
    ├── gameplay/
    │   ├── inputRouter.js      # CommandFrame-Entkopplung (OFFLINE 0ms / WebRTC Queue)
    │   ├── playerController.js # PointerLock, WASD, Continuous 3D, Hit Flash, Cheats
    │   ├── possession.js       # 6-Slot PossessionController, Uplink, Eject, Killcam, TAB-Cmds
    │   ├── weapons.js          # Voxel-DDA, Ricochet, Piercing, Window-Shatter, Dome-Sphere-Hit
    │   ├── botManager.js       # 17 Einheiten, Staggered AI (4 Grp), Chips, Cluster, Doktrinen
    │   ├── aiWorker.js         # Web Worker (>=30 Einheiten): Chip-Eval + Hierarchische 2D-BFS
    │   ├── items.js            # Items, Minen, DOME_SHIELD, TIME-Zonen, CARGO_DRONE, Gadgets
    │   ├── wreckSystem.js      # 3-Phasen-Wracks, Cook-Off, Booby-Trap, Bulldozer, Core/Tow
    │   ├── sapperSystem.js     # MOLE_SAPPER Tunnel-Schicht, C4, 4 seismische Konter
    │   └── replayRecorder.js   # 0.25s Keyframe+Delta, Highlight-Pins, .replay.json
    ├── net/
    │   ├── webrtcDuel.js       # Star-Topologie (1 Host + bis 5 Clients + 2 Spectators), WEGO
    │   ├── asyncCloudAdapter.js# Optionaler REST/Supabase/Firebase-Adapter (default AUS)
    │   ├── commsManager.js     # Allianz-Isolation, Quick-Chat (12), Opus PTT, Post-Match All-Chat
    │   └── leaderboardSync.js  # P2P-Merge (<3KB), Code/JSON, Integrity-Hash, Cloud Top-50
    ├── audio/
    │   ├── audioEngine.js      # 114 Keys, Drop-In Override, Trim, MG-Cap 4, Threat Crossfade
    │   └── adaptiveSynthScore.js # 3-Stufen prozeduraler Synth-Score (0 KB)
    ├── storage/
    │   ├── saveManager.js      # IndexedDB (tactical_warfare_db_v1), Migration, JSON Serializers
    │   └── backupVault.js      # 1-Klick .twarfare.bak Export/Import + Checksum
    ├── ui/
    │   ├── theme.css           # Dunkles Schiefer-UI (#0D1117/#161B22), 1px #30363D
    │   ├── ui.js               # 3-Ebenen-Navigation, Kampf-Zentrale, HUD, Labor & Analyse
    │   ├── minimap.js          # 2D-Taktik-Minimap, TAB-Sketch-Pen, Form-Codierung (Colorblind)
    │   ├── chipEditor.js       # 3-Spalten-Chip-Editor, Overclock-Zahnrad, Ace-Reserve-Slot
    │   ├── settingsModal.js    # 5-Tab-Einstellungen (Grafik/Audio/Steuerung/Komfort/Profil)
    │   ├── tooltipManager.js   # Smart Hover-Tooltips (1 DOM-Node, PointerLock-Pause)
    │   ├── fieldManualModal.js # Durchsuchbarer Codex (? / Shift+F1, 6 Register-Tabs)
    │   ├── mvpPodium.js        # 3D-Hangar-MVP-Siegesbildschirm + Coach-Tipps
    │   └── dispatchCard.js     # 1200x675px PNG-Sieges-Postkarte (Canvas2D)
    └── tools/
        ├── devMode.js          # F2 Accordion, FPS/Raycast-Monitor, Bot-Monitor, Cheats
        └── editor.js           # Testarena, Sektor (.sector), Voll-Arena+Makros, Campaign-Pack
```

## 7. `state.js` & `eventBus.js` ARCHITECTURE
- **`state.js`**: Single runtime store divided into slices: `app` (screen/level/modal/pause); `match` (mode, phase, seed, timer, overdrive, ceasefire, winner, teams); `entities` (Map/TypedArrays for bots, wrecks, projectiles, hazards, domes, neutralObjects, drops); `command` (`commandEnergy`, relays, clusterLinks, goCodes, activeOverrides); `meta` (mirrors persisted IndexedDB profile/squad/inventory); `net` (`netMode`, `localSlot`, `peers`, `spectators`, `disconnectFlags`). Read-only selectors + controlled mutators emit slice events; `state.exportSnapshot()` feeds `saveManager.js` & `replayRecorder.js`.
- **`eventBus.js`**: Lightweight synchronous pub/sub (`on(evt, fn)`, `once`, `off`, `emit(evt, payload)`). Core event groups:
  - `audio:play` / `audio:musicThreat` | `combat:shot` / `combat:hit` / `combat:kill` / `combat:ricochet` / `combat:cookoff` / `combat:scorch`
  - `possession:start` / `possession:cancel` / `possession:switch` / `possession:eject` / `possession:reboot`
  - `command:goCode` / `command:stance` / `command:override` / `command:ghostPing` / `command:smartPing` / `command:sketch` / `command:quickChat`
  - `env:phaseChange` / `env:weatherChange` / `env:airEvent` / `env:groundEvent`
  - `sapper:burrow` / `sapper:forcedSurface` / `sapper:c4Plant` / `sapper:c4Defuse`
  - `meta:scrapChange` / `meta:xpGain` / `meta:rankUp` / `meta:contractDone` / `meta:trophyUnlocked` / `net:peerDisconnect` / `net:peerReconnect` / `net:ceasefire` / `ui:tooltip`

## 8. `inputRouter.js` — `CommandFrame` DECOUPLING (AB P0 VERBINDLICH)
- UI/Tastatur/Maus/`TAB`-Visier manipulieren **NIEMALS** direkt Positionen, HP oder Munition.
- `inputRouter.js` erzeugt pro Fixed-Step einen standardisierten `CommandFrame`:
```json
{
  "tick": 0,
  "slotId": 0,
  "moveVec": [0, 0],
  "viewYawPitch": [0, 0],
  "sprint": false,
  "crouch": false,
  "jump": false,
  "fire": false,
  "ads": false,
  "reload": false,
  "interact": false,
  "ability": null,
  "weaponSlot": 0,
  "possessionTargetId": null,
  "squadCmd": null,
  "tabOrder": null,
  "quickChatId": null,
  "smartPing": null
}
```
- `netMode="OFFLINE"`: Direkt-Durchreichung an lokale Simulation (`0ms` Latenz, `0` Netzwerk-Code geladen).
- `netMode="HOST"`: Sammelt lokale + empfangene Client-`CommandFrame`s (`20–30 Hz`) für `slotId 0..5` -> autoritative Simulation.
- `netMode="CLIENT"`: Sendet nur eigenen `CommandFrame` (`slotId`) per WebRTC `DataChannel`; rendert interpolierte Welt-Deltas (`50ms` Puffer + lokale Tracer-Vorhersage).
- `netMode="WEGO"`: Sperrt Echtzeit-Frames in `45s` Planungsphase; sammelt `tabOrder`-Batch -> seed-synchronisierte `30s` Ausführung.

## 9. `keybindManager.js`
- Lädt/speichert Belegungen in `userSettings.controls.keybinds` (und spiegelt `tw_v1_settings`).
- Kontext-Scopes: `GLOBAL` | `EGO` | `DRONE` | `TAB_VISOR` | `REBOOT` | `SPECTATOR` | `EDITOR`.
- Presets: `DEFAULT` (konfliktfrei, siehe `01_SPEC_BALANCE_DATA.md` §11.3) | `LEGACY_CMD` (`Q/E/R/F/G`-Kommandos aus Master §11).
- `touchpadMode=true`: Setzt `SMART_PING` primär auf `Y` statt Mittelklick.
- Konflikt-Checker beim Umbelegen innerhalb desselben Kontexts; `[AUF STANDARD ZURUECKSETZEN]`; `F1`-Live-Overlay liest aktive Bindings dynamisch aus `keybindManager.getLabel(actionId)`.

## 10. INDEXEDDB SCHEMA (`tactical_warfare_db_v1`, `schemaVersion: "1.4-final"`)
Object Stores: `profile` (singleton `main`), `replays` (Ringpuffer max. `10`), `battleLogs` (Ringpuffer max. `100`), `statsRuns` (letzte `100`/Bot-Instanz), `customMaps` (`.arena.json`/`.sector.json`/`.test.json`/`.campaign.json`).

Root-Payload (`schemaVersion: "1.4-final"`):
```json
{
  "schemaVersion": "1.4-final",
  "commanderIdentity": { "callsign": "Commander", "friendTag": "#0000", "profileId": "uuid-v4", "createdAt": 0 },
  "commanderProfile": { "xp": 0, "rankId": 1, "totalMatches": 0, "totalWins": 0, "bestSurvivalWave": 0, "bestSurvivalWaveCoop": 0 },
  "userSettings": {
    "graphics": { "preset": "standard", "particleDensity": 1.0, "shadows": false, "bloom": false, "cullDist": 70, "fpsCounter": true, "colorblind": "STANDARD", "hudScale": 1.0, "screenShake": 1.0 },
    "audio": { "master": 0.8, "sfx": 0.85, "music": 0.6, "voiceSynth": 0.75, "adaptiveScore": true, "muted": false, "voiceMode": "TEXT_SCHNELLFUNK", "micDeviceId": "", "micGain": 1.0, "noiseSuppression": true },
    "controls": { "mouseSens": 1.0, "invertY": false, "droneScrollSpeed": 1.0, "touchpadMode": false, "keybindPreset": "DEFAULT", "keybinds": {} },
    "gameplay": { "defaultEnvReflex": "AUTO_TACTICAL", "emergencyEject": true, "killcamEnabled": true, "defaultVoicePack": "MILITAERISCH_KUEHL", "testerMode": false, "tooltipDelayMs": 300, "showProTips": true },
    "cloud": { "enabled": false, "endpointUrl": "", "lastSyncAt": 0 }
  },
  "possessionState": { "activeBotId": "", "uplinkTimer": 0, "rebootTimer": 0, "commandQueue": [] },
  "squadState": {
    "roster": [], "activeSquadIds": [], "repairBay": [], "scrap": 0, "arenaRating": 1000,
    "unlockedUnits": ["scout", "hunter", "aegis", "mule"], "unlockedChips": [], "unlockedGadgets": [],
    "chassisSpecializations": {}, "juggernautUpgrades": { "armor": false, "overload": false },
    "commandUpgrades": { "relayArmor": false, "energyBuffer": false, "archiveSlots": 0 },
    "unlockedCosmetics": [], "unlockedSkins": [], "unlockedThemes": [],
    "overclockLicenses": [], "veteranRoster": [], "hallOfFame": [],
    "doctrineLoadouts": [{}, {}, {}], "squadEmblem": { "shapeId": 0, "iconId": 0, "primaryColor": "#2979FF", "accentColor": "#FFD600" },
    "supplyLoadouts": {}
  },
  "blackMarketStock": { "offers": [], "ownedMods": [], "refreshAfterMatch": false },
  "activeContracts": { "daily": [], "weekly": [], "lastDailyDate": "", "lastWeeklyDate": "", "lastRerollDate": "", "unlockedSkins": [] },
  "clusterState": { "activeClusterId": "", "clusters": [], "clusterLinks": [], "anchor": [0, 0], "rotation": 0, "battleplans": [] },
  "sectorState": { "unlockedSectorItems": ["LOW_WALL", "HIGH_WALL", "MINE_PROX"], "savedSectors": [] },
  "runState": { "mode": "solo_std", "arenaId": "semi_default", "seed": 0, "resupplyPoints": [], "weatherConfig": {} },
  "onboardingState": { "bootcampCompleted": [false,false,false,false,false,false,false,false,false,false], "bootcampSkipped": false, "lastTrainingFocus": "BALANCED_SKIRMISH", "trainingDailyBonusDate": "" },
  "missionState": { "completedMissions": {}, "missionRanks": {}, "capturedBlueprints": [], "hordeBestWave": 0, "hordeBestWaveCoop": 0 },
  "challengeProgress": {},
  "customArenas": [],
  "customCampaigns": [],
  "campaignProgress": {},
  "environmentPresets": [],
  "savedPrefabs": [],
  "savedReplays": [],
  "battleLogChronicle": [],
  "unitRosterStats": [],
  "unlockedTrophies": [],
  "leaderboards": { "arena": [], "duel1v1": [], "alliance2v2": [], "hex2v2v2": [], "survivalSolo": [], "survivalCoop": [], "missions": {} },
  "rivalsList": [],
  "seasonArchive": [],
  "onlineState": { "netMode": "OFFLINE", "lastRoomCode": "", "challengeInbox": [], "onlineElo": 1000 },
  "commsSettings": { "mode": "TEXT_SCHNELLFUNK", "isolation": "NUR_EIGENE_ALLIANZ", "mutedPeers": [] },
  "statsState": { "lastRuns": [], "perBotInstance": {}, "perBotType": {}, "telemetry": {} },
  "versionState": { "botVersions": {} },
  "devOverride": {}
}
```
- **Migration Chain**: `migrateSave(data)` erkennt `1.4` -> `1.4-addon1..15` -> `1.4-final` (fehlende Felder mit Defaults füllen; Alt-Saves mit `arenaRating>1000` oder `scrap>0` setzen `bootcampSkipped=true`; 6-Stufen-`bootcampCompleted` auf 10-Stufen erweitern; Alt-DB-Namen beim Import akzeptieren).

## 11. 1-CLICK FULL BACKUP VAULT (`backupVault.js`)
- Exportiert alle `IndexedDB`-Stores (Profil, Rang, XP, Scrap, Roster, Squads, Chip-Builds, Veteranen, Hall of Fame, Trophäen, Gefechtsprotokoll, Leistungsregister, Custom `.arena.json`/`.sector.json`/`.campaign.json`/`.test.json`, Replays, Einstellungen, Keybinds) + `schemaVersion: "1.4-final"` + SHA-256/FNV1a-Integritäts-Prüfsumme.
- Format: komprimiertes JSON (`CompressionStream('gzip')` / Fallback plain JSON) als `TACTICAL_WARFARE_BACKUP_YYYY-MM-DD.twarfare.bak` -> triggert `backup_complete_chime`.
- Restore: prüft Dateiendung (`.twarfare.bak`, `.warfare.bak`, `.json`), `schemaVersion` & Prüfsumme -> migriert bei Bedarf -> atomares `IDBTransaction`-Overwrite.
- Profil-Reset in Einstellungen Tab 5 erfordert doppelte Sicherheitsabfrage.

## 12. AUDIO ENGINE (`audioEngine.js` & `adaptiveSynthScore.js`)
- **Total Keys**: **`114` eindeutige Web-Audio-Keys** (Master A.5 `54` + Add-on 2 `1` [`overload_alarm`] + Add-ons 3v2–17 `59`; frühere Zählungen `107`/`108` enthielten 6 nicht mitgezählte Bestands-/Add-on-Keys). Vollständige Master-Tabelle in `01_SPEC_BALANCE_DATA.md` §11.7.
- **Drop-In-System (`public/sounds/`)**: Formate `MP3/OGG/WAV`; Dateiname = Key (z.B. `combat_music.mp3`, `possession_uplink.wav`); Dev-Server Auto-Scan via `vite.config.js`; Produktions-Build via `public/sounds/manifest.json` (`{key: {file, start, duration, volume, loop}}`).
- **Fallback-Kette**: `specific file -> generic category file -> procedural Web Audio synth` (Spiel startet IMMER ohne Fehler).
- **Preload & Reload**: Preload aller `public/sounds/`-Dateien mit Loading-Bar vor Spielstart; Button `Reload sounds` im Startmenü & `F2` DevMode.
- **Audio v2.1 Regeln**: Auto-Trim Leading Silence (`abs > 0.02`); `mg`-Voice-Cap `max=4` (fade oldest); Bunker-Reverb-Bus; Threat-Level-Crossfade (`0.0..1.0`, `3.0s` smooth decay, `ambient_music` <-> `combat_music`); `4` Volume-Slider (`master`, `sfx`, `music`, `voiceSynth`) + `N` = Mute.
- **`ADAPTIVE_SYNTH_SCORE` (0 KB, separat schaltbar)**: 3 prozedurale Stufen:
  - `STAGE_1_RECON`: Ruhiger Bass-Drone (Aufklärung / kein Kontakt).
  - `STAGE_2_CONTACT`: Treibende Percussion + Puls (Feindkontakt / Alarm).
  - `STAGE_3_OVERDRIVE`: Dramatische Synth-Akkorde (`FINAL_PUSH_OVERDRIVE`, Boss-/Wellen-Finale).

## 13. ASSET DROP-IN LOADER (`assetLoader.js`)
- **Icons (`public/icons/`)**: Standard = `chips-sprite.svg` (`fill="currentColor"`, eingefärbt nach Farbfamilie). Einzelne `public/icons/<id>.svg` überschreiben automatisch das Sprite-Symbol.
- **3D-Modelle (`public/models/`)**: Standard = modulare Low-Poly-Geometrien aus `worldRenderer.js`. Optionale `<chassisId>.glb` überschreiben beim Laden nahtlos das prozedurale Mesh (mit Team-Emissive-Tint & Skalierungs-Normalisierung).
- **Sounds (`public/sounds/`)**: siehe §12.

## 14. BUILD PHASES (`P0` – `P5`) & P0 SUCCESS CRITERIA
| Phase | Fokus | Verbindliche Inhalte |
|---|---|---|
| **P0** | Fundament & Daten | Projektgerüst (`Vite`+`ES Modules`), `01_SPEC_BALANCE_DATA.md` -> `balanceConfig.js`+`weaponsRegistry.js`, `state.js`, `eventBus.js`, `inputRouter.js`, `keybindManager.js`, `saveManager.js` (`tactical_warfare_db_v1`), `audioEngine.js` (Synth-Fallbacks), `backupVault.js`, `devMode.js` Basis. |
| **P1** | 3D-Welt, Grafik & Einzelkampf-Kern | Three.js-Setup, `textureAtlas.js`, `arenaRegistry.js` + `mazeGenerator.js` (`semi`), Low-Poly-Units (Start: `Scout`, `Hunter`, `Aegis`), `Voxel-DDA` + Ricochet + Window-Shatter, `playerController.js`, `PossessionController` (`1.5s/2.5s`, Hit-Cancel, Re-Boot), 5 Direktbefehle, 7 Basis-Waffen (`CLUB`..`RAILGUN`), 5 Basis-Items, HUD + Stats-Console. |
| **P2** | Chip-KI, Web Worker & Wetter/Umwelt | Chip-Evaluator (`Prio 5->1`, Hysterese `0.6s`, `14 [P1]` -> alle `62`), `aiWorker.js` (`>=30` Units), hierarchische `2D-BFS`, `TAB`-Taktik-Visier + Leitposten + Multi-Cluster/Links/Go-Codes, 24h-Clock + Time-Lapse + 4 Seasons + Extremwetter + `windVec` + 5 Air- & 4 Ground-Events, alle `17` Einheiten inkl. `MOLE_SAPPER` + 4 seismische Konter, `CARGO_DRONE`, 3-Phasen-Wracks. |
| **P3** | UI-Zentrale & Editoren | 3-Ebenen-Menüs (`theme.css`), 5-Tab-`SETTINGS_MODAL`, `tooltipManager.js` + `fieldManualModal.js` (`Codex`), 3-Spalten-Chip-Editor, Werkstatt/Scrap-Shop/`SQUAD_EMBLEM_BUILDER`/Schießstand (`30x30`), Testarena-Editor, Sektor-Editor (2D-BFS-TÜV), Voll-Arena-Editor (bis `200x200` + 5 Makros), Campaign-Pack-Builder. |
| **P4** | Spielmodi, Karriere & Replay | `BOOTCAMP_CAMPAIGN_10` (+ Tester-Toggle), Trainings-Generator, `7` Solo-/Koop-Missionen, `HORDE_BASTION` (5 Wellen), `ENDLESS_SURVIVAL` (`Extract-or-Push` + Mutatoren), `MODE.MASS_WARFARE` (`50v50`), Liga, Herausforderungen, Verträge (Daily/Weekly), Schwarzmarkt (6 Mods), Kommandanten-Ränge (10), Veteranen-Sterne + Kernbergung, `HALL_OF_FAME`, Gefechtsprotokoll (`100`), Leistungsregister, 12 Trophäen, Hangar-Foto-Studio, Film-Replay mit Röntgen-Inspektor, A/B-Vergleich & 4-Achsen-Radar. |
| **P5** | WebRTC-Multiplayer & Turnier-Features | `CHALLENGE_LINK`, `ASYNC_RAID_LIGA`, `webrtcDuel.js` (`1v1`, `2v1`, `2v2`, `2v2v2` Wabe), `WEGO_WARFARE`, `SPECTATOR_DIRECTOR` (2 Slots), Allianz-Funk (`V`/Opus `C`), `TACTICAL_CEASEFIRE`, `AI_TAKEOVER_FALLBACK` + Hot-Reconnect, `COOP_REPLAY_REVIEW` (Laserpointer), `POST_MATCH_ALL_CHAT`, `POST_MATCH_MVP` + Coach-Tipps, `VICTORY_DISPATCH_CARD` PNG, 6 Ranglisten + 3-stufiger Sync + Rivalen + Saisons. |

- **P0-Erfolgskriterium (Master §36)**: 3x freiwillig spielen + min. 2/3 positiv: (1) Fühlt sich Wechsel Scout/Hunter/Aegis wie Entscheidung an? (2) Ist Uplink (`1.5s`, Abbruch bei Treffer) fair & spannend? (3) Machen Kommandos Spaß?
