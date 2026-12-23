# BUILD_STATUS.md — TACTICAL WARFARE (v1.4-final)

- **Stand**: Phase **P0 (Fundament & Daten)** abgeschlossen (keine 3D-Szene, Editoren oder Multiplayer).
- **Build & Tests**: `vite build` (v6.4.6) **PASS** (`479ms`, `dist/assets/index-BqJD-y5F.js` 101.39 kB); `node --test` **20/20 PASS** (`308ms`).
- **Contract**: Alle 10 Laufzeitmodule exportieren `init(ctx?)`, `update(dt, ctx)`, `exportState()`, `importState(s)`, `dispose()`.

| Bereich | Datei(en) | Inhalt / Exportierte APIs |
|---|---|---|
| Gerüst | `package.json`, `vite.config.js`, `index.html`, `Install.bat`, `start.bat`, `public/{sounds,icons,models}/` | Vite + ES Modules + Three.js (`^0.188.0`), Dev-Auto-Scan & Build-`manifest.json`, `chips-sprite.svg` (`fill="currentColor"`), portables Node LTS |
| SOT | `src/config/weaponsRegistry.js` | `WEAPONS_REGISTRY` (**20** Waffen: 14 Kern + 5 Chassis + 1 Notfall), `WEAPON_UPGRADE_CONFIG`, `getWeapon`, `getUpgradedWeaponStats` |
| SOT | `src/config/balanceConfig.js` | **17** Einheiten, **62** Chips (`15+26+15+6`), **6** Schwarzmarkt-Mods, **10** Ränge, **12** Trophäen, **4** Colorblind-Paletten, Keybinds, Scrap, Wetter/Events, `shortDesc`/`proTip`, **114** Audio-Keys, `calculatePowerScore` |
| Core | `src/core/eventBus.js` | `CORE_EVENTS`, `createEventBus`, `on`/`once`/`off`/`emit`/`clear` |
| Core | `src/core/state.js` | 6 Slices (`app`, `match`, `entities`, `command`, `meta`, `net`), `createDefaultProfileData`, `updateSlice`, `subscribe`, `exportSnapshot`/`importSnapshot` |
| Core | `src/core/keybindManager.js` | Presets `DEFAULT` (konfliktfrei) & `LEGACY_CMD`, `touchpadMode` (`SMART_PING -> KeyY`), `checkConflict`, `rebind`, `getLabel`, `tw_v1_settings`-Sync |
| Core | `src/core/assetLoader.js` | Drop-In Loader für `/sounds/manifest.json`, `/icons/*.svg`, `/models/*.glb` + `reloadSounds`, `resolveIcon`, `resolveModel` |
| Input | `src/gameplay/inputRouter.js` | Entkoppelter 18-Feld-`CommandFrame`, `normalizeMoveVec`, `validateCommandFrame`, Modi `OFFLINE`/`HOST`/`CLIENT`/`WEGO` |
| Storage | `src/storage/saveManager.js` | IndexedDB `tactical_warfare_db_v1` (`schemaVersion: "1.4-final"`), 5 Stores + Ringpuffer (`10`/`100`/`100`), `migrateSave` (`6->10` Bootcamp, Skip bei Fortschritt), Doppel-Bestätigungs-Reset |
| Storage | `src/storage/backupVault.js` | 1-Klick `.twarfare.bak` (gzip/JSON, Alias `.warfare.bak`/`.json`), SHA-256/FNV-1a Checksum, Legacy-DB-Import, atomarer Restore |
| Audio | `src/audio/adaptiveSynthScore.js` | 3-Stufen prozeduraler 0-KB-Synth-Score (`STAGE_1_RECON`, `STAGE_2_CONTACT`, `STAGE_3_OVERDRIVE`) |
| Audio | `src/audio/audioEngine.js` | **114** Synth-Fallbacks, Fallback-Kette, `trimLeadingSilence`, `mg` Voice-Cap `4`, Bunker-Reverb, `3.0s` Threat-Crossfade, 4 Volumen-Kanäle + Mute (`N`) |
| Tools | `src/tools/devMode.js`, `src/main.js` | `F2`-Accordion (`4 Hz` Throttle, FPS/Raycast/State/Audio-Monitor, `+500 Scrap`, `TesterMode`, Backup-Export) + P0-Bootstrap |

## Test-Suiten (`tests/`)
- `tests/configIntegrity.test.js` — SOT-Zählungen (`17/20/62/6/10/12/4/114`), `shortDesc`/`proTip`, Waffen-/Chip-Regeln, Power-Score, Audio-Trim/Cap/Decay, Module-Contract (6 PASS)
- `tests/inputRouter.test.js` — 18-Feld-`CommandFrame`, Normalisierung, Keine Direktmutation, `OFFLINE`/`HOST`/`CLIENT`/`WEGO` (5 PASS)
- `tests/keybinds.test.js` — Konfliktfreies `DEFAULT`, `LEGACY_CMD`, `touchpadMode`, Intra-/Cross-Context-Konfliktprüfung (4 PASS)
- `tests/saveMigration.test.js` — DB/Schema, Migration `1.4`/`1.4-addon*`, Ringpuffer, Doppel-Reset, `.twarfare.bak`/`.warfare.bak` Roundtrip & Manipulationsschutz (5 PASS)

## Nächste Phase
- **P1**: 3D-Welt (`Three.js`), `textureAtlas.js`, `arenaRegistry.js`/`mazeGenerator.js` (`semi`), Start-Einheiten (`Scout`/`Hunter`/`Aegis`), `Voxel-DDA`, `playerController.js`, `PossessionController`.
