# CHANGELOG.md — TACTICAL WARFARE

Alle wesentlichen Änderungen pro Version und Entwicklungsphase.

## [Unreleased / Phase 0 — Spec- & Architektur-Neubau] — 2026-12-25
### Added
- `docs/specs/SPEC_INDEX.md`: Zentrale Routing-Matrix (max. 1–2 Specs pro Aufgabe), globale Invarianten & Status-Tag-Legende.
- `docs/specs/01A_SPEC_UNITS_WEAPONS_COMBAT.md`, `01B_SPEC_CHIPS_AI_DATA.md`, `01C_SPEC_WORLD_META_UI_AUDIO.md`: Verlustfreier 3er-Split der bisherigen Balance-Spec inkl. aller `v1.5`/`v1.6` Felder (`WEAPONS_REGISTRY`, §12 Combat-Configs, `17` `DEFAULT_CHIP_CONFIGS`, `v1.6` Keybinds, `114+6` Audio-Keys).
- `docs/ROADMAP_PROGRESS.md`: Lebender Phasen-Tracker (`Phase 0 DONE` -> `Phase 1 NEXT` -> `P2–P5, P7 PENDING` -> `P6, P8 DEFERRED`) inkl. Copy-Paste-Startprompts & Gemini-Modus-Empfehlung.
- `docs/CHANGELOG.md`: Dieses Änderungsprotokoll.

### Changed
- `docs/specs/00_SPEC_CORE_ARCHITECTURE.md` sowie `02`–`08`: Auf 100 % IST-Abdeckung von `v1.6-mortar-ballistics` (`d18567e`) aktualisiert; alle beschlossenen `v1.7`-Punkte (20-Punkte-Architekturkritik + Bug-Analyse `#1`–`#16`) sauber als `[PLANNED]`, `[DEFERRED]` oder `[NON-GOAL]` getrennt.
- `docs/BUILD_STATUS.md`: Auf `v1.6 + Phase 0` Stand aktualisiert (46 `src/`-Dateien, 22 Test-Suiten, aktive Feature-Flags & Guardrails).

### Removed
- `docs/specs/01_SPEC_BALANCE_DATA.md` (ersetzt durch `01A`, `01B`, `01C`).
- `docs/specs/DIFF_SPEC_GRAFIK_ROBOTER_RADAR_SQUAD.md` & `docs/specs/DIFF_SPEC_TEAMFARBEN_DROHNE_MASSENSCHLACHT_FIXES.md` (vollständig in `00`–`08` konsolidiert).

### Decisions Fixed in Phase 0
- `TAB`-Visier (Solo): `[PLANNED P5]` `0.20x` Zeitlupe (statt `0.0x` Hard-Freeze).
- Audio-Keys: `6` v1.5 Keys (`bot_explode`, `cmd_*`) werden in Phase 1 offiziell in `AUDIO_REGISTRY` (`120` Keys) aufgenommen.
- Keybinds: `v1.6` Layout bleibt (`KeyJ`=Possession, `KeyF+Digit1..4`=Flanke, `AltLeft`=`FREE_LOOK` in P5).
- Spinnenbeine (`#5`): Beinanzahl aller Chassis unverändert (`mortar` bleibt 2-beinig); artikulierte Gelenk-IK in P4 für `heavy_mortar_walker` (4 Beine) & `leech` (6 Beine).
- Wand-Einschusslöcher (`#15`): `TILE.WALL`/Außenwände zeichnen in P2 wieder Einschusslöcher; nur `TILE.CORE_WALL` reflektiert Standard-Geschosse (`skipDecal:true`).
- Aktive vs. zurückgestellte Phasen: `P1–P5` und `P7` aktiv; `P6` (Destructible Cover/Scaling) und `P8` (WebRTC/Editor/Atmosphäre) zurückgestellt (`DEFERRED`).
- Gestrichen (`[NON-GOAL]`): `E4` (Blutung), `F8` (Decken-HP), `K1` (2-Ebenen), `J2` (12 neue Bot-Attribute).

---

## [1.6.0 — Mortar Ballistics, Weapons Config & Visual Polish] — 2026-12-24 / 2026-12-25
Commits: `5632cfe`, `934b5dc`, `706b7c9`, `d18567e`
### Added
- Turret Aim-Lock (`CHASSIS_TURN_RATES`, `0.05 rad`), animierte gegenläufige Panzerketten (`updateTankTrackCleats`), 2-Bone analytische IK (`solve2BoneIK` für Biped & `mine_dog`), zweistufige schwere Explosionen (`pendingExplosions`) & aufsteigende Rauchfahnen (`wreckSmokeEmitters`).
- Mörser-Ballistik (`fireMortarShot`): Flugzeit-Projektil (ersetzt Sofort-Schaden vollständig), Schwerkraft `9.8`, `windDriftFactor`, Lead-Prediction (`computeLeadTargetPos`), 3D-Parabel-Linie (`mortarArcLine`) & Boden-Aufprallring.
- `v1.6-weapons`-Config-Paket in `weaponsRegistry.js` (`maxRange`, `minRange`, `falloff`, `reloadSec`, `spinUpSec`, `burst`, `rechargeSec`, `projectile`, `dot`, `crit`, `shieldPenetration`, `deploy`, `weatherMod`, `chain`) und `balanceConfig.js` §12 (`OVERHEAT_CONFIG`, `ARMOR_CONFIG`, `HITZONE_CONFIG` [disabled], `AEGIS_SHIELD_CONFIG`, `DOME_SHIELD_CONFIG`, `TIME_ZONE_CONFIG`, `SMOKE_CONFIG`, `ACID_CONFIG`, `AIM_DELAY_BY_WEAPON`, `SUPPRESSION_CONFIG`, `PEEK_CONFIG`, `TERRAIN_MOD_CONFIG`, `WEAPON_RANGE_CONFIG`, `SOLAR_HARVESTER_CONFIG`, `OVERCHARGED_CAPACITOR_CONFIG`, `MORTAR_BALLISTICS_CONFIG`).
### Changed
- Alte Build-ZIPs bereinigt; nur `TACTICAL_WARFARE_v1.6-mortar-ballistics.zip` behalten.

---

## [1.5.0 — DELTA_SPEC Pakete A–D, 3D Environment, Default Chips & Tactical Fixes] — 2026-12-24
Commits: `165c0c5`, `7f22f38`, `21bdd0b`, `2b6dd10`, `def57a8`, `ecbe07f`, `959fe89`, `e2f47f3`, `7a4c93b`, `8efdc68`
### Added
- **Paket A**: 12:00-Uhr-Mittagslicht (`SKY_RIG_PRESETS.DAY`), 4 wählbare `ARENA_THEMES` (`ARMY_BLUE`, `TACTICAL_SLATE`, `DESERT_SAND`, `ARCTIC_ICE`), Armeeblau-Basis-Panzerung, 3D-Mündungsfeuer, Bot-Explosionen, Wall-Decal-Kantenclamp & Decken-Decals.
- **Paket B**: Drohnen-Steuerung `3.0–50.0m`, Drohnen-Kampf auf Flughöhe, `1.0m` Bot-Abstand + `+1.1m` Rohr-Clearance, `140°` `FOLLOW`-Halbkreis, Fadenkreuz-Direktbefehle (`<=25m`), Mausrad-Waffenwechsel, 6 neue Audio-Keys (`bot_explode`, `cmd_*`) in `audioEngine.js`.
- **Paket C**: Linksbündige Munitions-Box + `#FF3D00`-Balken, kontextuelles `E=Pedestal` (`<2.5m`), Waffen-Auswahl-Rad (`B`/Mittelklick), Radar-Winkel-Fix + Drohnen-Marker, duale Testmodus-Umwelt-Regler, `5` `STARTER_BOTS`, `7` `solo_std`-Gegner, temporärer `TEST_STARTING_SCRAP=9999`.
- **Paket D**: 3-Zonen-Hauptmenü + `[SPIEL BEENDEN]` + `Arena-Duell / Team-Skirmish [VORSCHAU]`, interaktive 3D-Live-Galerie (`src/ui/unitGalleryModal.js`, 18 Einheiten), Chip-Editor Upgrades (Bot-Dropdown, klickbare Fehler, `[?]`-Zeilen-Info), Home-Feld `10%/s` Recharge & `80%` Return, Drohnen-Pause-Inspection, `F4` Env-Edit-Modus, 3D-Team-HP-Balken.
- Volle 3D-Umwelt/Wetter/Wind/Air-&-Ground-Events + Flammenwerfer-Kegel (`ecbe07f`).
- **Tactical Fixes & Defaults**: Sniper-Scope-Zoom, Keybinds `J`=Possession & `F+1..4`=Flanke, Cooldown-Balken, `F5` Alle-Waffen-Toggle, `abortBattle()`-Fix + gepinnter Abbrechen-Button, 5-Prio-`DEFAULT_CHIP_CONFIGS` für alle 17 Chassis, exakte Laufmündungs-Ursprünge (`computeBotMuzzleOrigin` + `tests/muzzleOrigins.test.js`).

---

## [1.4-final — Initial Complete P0–P4 Build] — 2026-12-22 / 2026-12-23
Commits: bis `b081585`
### Added
- Vollständige P0–P4 Basis: Vite + Three.js (`^0.188.0`), SOT (`17` Units, `20` Waffen, `62` Chips, `114` Audio-Keys), `CommandFrame`, IndexedDB `1.4-final`, `.twarfare.bak`, `Voxel-DDA`, `16x16` Chunks, `bunker_courtyard` (Hex, 4-Tile-Türen), `mazeGenerator` (`<=400x400`), `spawnUtils`, `aiWorker`, `sapperSystem`, `wreckSystem`, `commandPost`, `chipEditor`, `workshopView`, `settingsModal`, `fieldManualModal`, `editor`, `arenaTestPanel` (`Ctrl+E`), `devMode` (`F2`), 21+ Test-Suiten (`87/87 PASS`).
