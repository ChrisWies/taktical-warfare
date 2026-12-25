/**
 * TACTICAL WARFARE (v1.7-P1) — Branding, Storage, Economy, Command Post, Progression & Net Config
 * Sources: docs/specs/00_SPEC_CORE_ARCHITECTURE.md & 01C_SPEC_WORLD_META_UI_AUDIO.md
 * Re-exported via src/config/balanceConfig.js barrel for 100% backward compatibility.
 */

// =============================================================================
// 0. BRANDING & STORAGE CONVENTIONS (00_SPEC §1)
// =============================================================================

export const BRANDING = Object.freeze({
  GAME_TITLE: 'TACTICAL WARFARE',
  GAME_SUBTITLE: 'ROBOTICS COMMAND & FIRST-PERSON UPLINK',
  DOCUMENT_TITLE: 'TACTICAL WARFARE // Tactical Robotics & Command',
  START_SCREEN_LOGO: 'TACTICAL WARFARE',
  START_SCREEN_SUBLINE: 'v1.4 // TACTICAL ROBOTICS & COMMAND',
  DISPATCH_CARD_HEADER: 'TACTICAL WARFARE // EINSATZ-BERICHT',
  CHRONICLE_HEADER: 'TACTICAL WARFARE — GEFECHTSPROTOKOLL',
  MASS_WARFARE_MODE_LABEL: 'MASSEN-WARFARE (50v50)',
});

export const STORAGE_KEYS = Object.freeze({
  INDEXEDDB_NAME: 'tactical_warfare_db_v1',
  LEGACY_DB_NAMES: Object.freeze(['warfare_db_v1', 'tactical_warfare_db_v1']),
  INDEXEDDB_VERSION: 1,
  SCHEMA_VERSION: '1.4-final',
  LOCALSTORAGE_PREFIX: 'tw_v1_',
  SETTINGS_KEY: 'tw_v1_settings',
  LAST_PROFILE_KEY: 'tw_v1_last_profile',
  AUDIO_KEY: 'tw_v1_audio',
  DEVMODE_KEY: 'tw_v1_devmode',
  OBJECT_STORES: Object.freeze([
    'profile',
    'replays',
    'battleLogs',
    'statsRuns',
    'customMaps',
  ]),
  PROFILE_SINGLETON_KEY: 'main',
  BACKUP_FILE_PREFIX: 'TACTICAL_WARFARE_BACKUP_',
  BACKUP_PRIMARY_EXTENSION: '.twarfare.bak',
  BACKUP_EXTENSIONS: Object.freeze(['.twarfare.bak', '.warfare.bak', '.json']),
  RESET_CONFIRM_TOKEN: 'RESET_TACTICAL_WARFARE',
  EXPORT_EXTENSIONS: Object.freeze({
    squad: '.squad.json',
    bot: '.bot.json',
    cluster: '.cluster.json',
    battleplan: '.battleplan.json',
    sector: '.sector.json',
    arena: '.arena.json',
    campaign: '.campaign.json',
    test: '.test.json',
    replay: '.replay.json',
    rank: '.rank.json',
    dispatch: '.png',
    statsJson: '.stats.json',
    statsCsv: '.stats.csv',
  }),
});

// =============================================================================
// 5. BLACK MARKET PROTOTYPE MODS — EXACTLY 6 (01_SPEC §6)
// =============================================================================

export const BLACK_MARKET_CONFIG = Object.freeze({
  offersPerRefresh: 3,
  maxModsPerBot: 1,
  survivalWaveInterval: 5,
});

export const BLACK_MARKET_PROTOTYPES_CATALOG = Object.freeze({
  MOD_OVERCHARGED_CAPACITOR: Object.freeze({
    id: 'MOD_OVERCHARGED_CAPACITOR',
    scrapCost: 65,
    bonus: '+20% Feuerrate',
    drawback: 'Überhitzt nach 4.0s Dauerfeuer für 1.5s',
    params: Object.freeze({ fireRateBonus: 0.2, overheatAfterSec: 4.0, cooldownSec: 1.5 }),
    shortDesc: 'Übertakteter Kondensator für Burst-Power.',
    proTip: 'Auf Salven- oder Scharfschützen-Waffen fast ohne Nachteil.',
  }),
  MOD_CERAMIC_REACTIVE: Object.freeze({
    id: 'MOD_CERAMIC_REACTIVE',
    scrapCost: 75,
    bonus: 'Erster Raketen-/Mörser-/C4-Hit -85% DMG',
    drawback: '1x pro Match',
    params: Object.freeze({ firstExplosiveReduction: 0.85, chargesPerMatch: 1 }),
    shortDesc: 'Keramik-Reaktivschicht gegen Sprengtreffer.',
    proTip: 'Pflichtschutz für Siege-Tank und 3-Sterne-Aces.',
  }),
  MOD_WHISPER_SERVOS: Object.freeze({
    id: 'MOD_WHISPER_SERVOS',
    scrapCost: 55,
    bonus: '-50% Schritt-Lautstärke (S_SOUND)',
    drawback: null,
    params: Object.freeze({ footstepVolumeMultiplier: 0.5 }),
    shortDesc: 'Flüster-Servos selbst für schwere Einheiten.',
    proTip: 'Macht MOLE_SAPPER und Juggernaut kaum hörbar.',
  }),
  MOD_TURBO_INJECTOR: Object.freeze({
    id: 'MOD_TURBO_INJECTOR',
    scrapCost: 60,
    bonus: '+18% Bewegungs-Speed',
    drawback: '-10% max. Schild-Kapazität',
    params: Object.freeze({ speedBonus: 0.18, shieldPenalty: 0.1 }),
    shortDesc: 'Leistungs-Injektor für schnelles Flankieren.',
    proTip: 'Ideal für Scout, Minen-Hund oder Light-APC.',
  }),
  MOD_SALVAGE_MAGNET: Object.freeze({
    id: 'MOD_SALVAGE_MAGNET',
    scrapCost: 50,
    bonus: 'Bergung 1.5s statt 3.0s, Scrap +25 statt +15',
    drawback: null,
    params: Object.freeze({ salvageSec: 1.5, scrapYield: 25 }),
    shortDesc: 'Hochleistungs-Bergungsmagnet für Wracks.',
    proTip: 'Bezahlt sich für Engi/Mule nach zwei Einsätzen selbst.',
  }),
  MOD_SOLAR_HARVESTER: Object.freeze({
    id: 'MOD_SOLAR_HARVESTER',
    scrapCost: 70,
    bonus: 'Tag (07:00–18:00 ohne Extremsturm): +2 HP/s, +15% Funk-Energie',
    drawback: 'Nacht/SANDSTORM/DENSE_FOG/BLIZZARD -> Thermokern-Modus (+1 HP/s im Stillstand)',
    params: Object.freeze({
      dayStartHour: 7,
      dayEndHour: 18,
      dayHpPerSec: 2,
      commandEnergyBonus: 0.15,
      thermoCoreHpPerSecIdle: 1,
    }),
    shortDesc: 'Solar- & Thermokern-Generator für Dauerbetrieb.',
    proTip: 'Add-on 11: in keinem Wetter oder Nacht-Match nutzlos.',
  }),
});

export const BLACK_MARKET_MOD_IDS = Object.freeze(Object.keys(BLACK_MARKET_PROTOTYPES_CATALOG));

// =============================================================================
// 6. SPECIALIZATIONS, COMMAND UPGRADES & CAMO SKINS (01_SPEC §7)
// =============================================================================

export const CHASSIS_SPECIALIZATIONS = Object.freeze({
  scout_stealth_coat: Object.freeze({ id: 'scout_stealth_coat', chassisId: 'scout', label: 'Tarn-Beschichtung', scrapCost: 220, effect: '-30% Entdeckungsdistanz in BUSH & Dämmerung' }),
  aegis_shield_capacitor: Object.freeze({ id: 'aegis_shield_capacitor', chassisId: 'aegis', label: 'Schild-Kondensator', scrapCost: 250, effect: 'A_SHIELD CD 10.0s -> 7.0s + breiterer Frontschild' }),
  mule_turbo_compressor: Object.freeze({ id: 'mule_turbo_compressor', chassisId: 'mule', label: 'Turbo-Kompressor', scrapCost: 200, effect: 'A_RESUPPLY_ALLY Kanal 2.0s -> 1.0s' }),
  spotter_thermal_sensor: Object.freeze({ id: 'spotter_thermal_sensor', chassisId: 'spotter_drone', label: 'Thermal-Sensor', scrapCost: 280, effect: 'F_MARK durch dünnen SMOKE & FLICKER_FOG' }),
  juggernaut_overload_kit: Object.freeze({ id: 'juggernaut_overload_kit', chassisId: 'juggernaut', label: 'Overload-&-Panzer-Kit', scrapCost: 450, effect: 'Frontpanzerung -25% -> -50% + schaltet A_OVERLOAD frei' }),
  siege_tank_reactive_armor: Object.freeze({ id: 'siege_tank_reactive_armor', chassisId: 'siege_tank', label: 'Reaktiv-Panzerung', scrapCost: 400, effect: 'Erster ROCKET/MINE_C4-Treffer -60%' }),
});

export const COMMAND_UPGRADES = Object.freeze({
  relayArmor: Object.freeze({ id: 'relayArmor', label: 'Relais-Panzerung', scrapCost: 250, relayHp: 900 }),
  energyBuffer: Object.freeze({ id: 'energyBuffer', label: 'Erweiterter Funk-Puffer', scrapCost: 300, maxEnergy: 130 }),
  archiveSlots: Object.freeze({ id: 'archiveSlots', label: 'Taktik-Archiv-Slot', scrapCost: 150, extraSlots: 5 }),
});

export const CAMO_SKINS_CATALOG = Object.freeze({
  DESERT_CAMO: Object.freeze({ id: 'DESERT_CAMO', unlockSource: 'Wochenauftrag' }),
  ARCTIC_WHITE: Object.freeze({ id: 'ARCTIC_WHITE', unlockSource: 'Wochenauftrag' }),
  NIGHT_CARBON: Object.freeze({ id: 'NIGHT_CARBON', unlockSource: 'Wochenauftrag' }),
  GOLD_ACE: Object.freeze({ id: 'GOLD_ACE', unlockSource: 'Wochenauftrag/Tier-3' }),
  OBSIDIAN_COMMAND: Object.freeze({ id: 'OBSIDIAN_COMMAND', unlockSource: 'Rang 7 COLONEL' }),
  BASTION_CAMO: Object.freeze({ id: 'BASTION_CAMO', unlockSource: 'HORDE_BASTION Welle 5' }),
});

// =============================================================================
// 7. SCRAP ECONOMY, COMMAND POST, FIELD TACTICS, SECTORS & WRECKS (01_SPEC §8)
// =============================================================================

export const SCRAP_INCOME = Object.freeze({
  bootcampPerStage: 50,
  bootcampTotal: 500,
  soloStdWin: 60,
  soloStdLoss: 25,
  soloLargeWin: 120,
  soloLargeLoss: 50,
  massWarfareWin: 120,
  massWarfareLoss: 50,
  leaguePerRound: 80,
  leagueChampion: 200,
  killBot: 5,
  killHeavy: 25,
  killAssist: 2,
  forwardRelayCapture: 10,
  supportAction: 5,
  supportActionCapPerMatch: 3,
  challengeRange: Object.freeze([100, 250]),
  aceBounty2Star: 15,
  aceBounty3Star: 30,
  hexDominanceBonusRatio: 0.25,
  trainingDailyBonusMax: 10,
});

export const SCRAP_COSTS = Object.freeze({
  repairBayPauseMatches: 1,
  repairBayInstantInfantryDrone: 15,
  repairBayInstantHeavy: 35,
  sectorTechT1: 100,
  sectorTechT2: 180,
  sectorTechT3: 250,
  intelBriefingCost: 15,
  cosmeticRange: Object.freeze([200, 500]),
});

export const COMMAND_POST_CONFIG = Object.freeze({
  relayHpBase: 600,
  relayHpUpgraded: 900,
  relayHp2v1: 1200,
  energyMaxBase: 100,
  energyMaxUpgraded: 130,
  energyRegenBase: 8,
  energyRegenTeam: 10,
  energyRegenForwardRelay: 16,
  solarTrickleBonus: 0.1,
  overdriveRegenBonus: 0.3,
  damagedRelayHpRatio: 0.5,
  damagedRelayLatencySec: 1.5,
  goCodeTimeoutSec: 8.0,
  costs: Object.freeze({
    goCode: 15,
    waypointCorridor: 20,
    stance: 10,
    ghostPing: 25,
    ghostPingDurationSec: 6.0,
    liveChipOverride: 30,
    liveChipOverrideDurationSec: 12.0,
    liveChipOverridePrio: 4.5,
    cargoDrone: 45,
    reconSweep: 60,
    tacticalDropPod: 80,
  }),
});

export const FIELD_TACTICS_CONFIG = Object.freeze({
  wreckSalvageSec: 3.0,
  wreckSalvageMagnetSec: 1.5,
  wreckSalvageAmmoRatio: 0.5,
  wreckSalvageHpRatio: 0.25,
  wreckSalvageRadius: 6.0,
  wreckSalvageScrap: 15,
  wreckSalvageMagnetScrap: 25,
  iffJammingSec: 4.0,
  iffRelayThreshold: 0.25,
  iffPylonRadius: 10.0,
  virusInjectionEnemySec: 3.5,
  virusInjectionNeutralSec: 2.0,
  neutralHardpointSec: 4.0,
  leechSabotageSec: 8.0,
  forwardRelaySec: 3.0,
  forwardRelayUplinkSec: 1.0,
});

// =============================================================================
// 9. PROGRESSION, 10 RANKS, 12 TROPHIES, CONTRACTS, MODES & NET (01_SPEC §10)
// =============================================================================

export const VETERAN_RANKS_CONFIG = Object.freeze({
  ranks: Object.freeze([
    Object.freeze({ rank: 0, label: 'Rekrut', minKills: 0, maxKills: 2, stars: 0 }),
    Object.freeze({ rank: 1, label: 'Veteran', minKills: 3, maxKills: 7, stars: 1, reloadBonus: 0.05 }),
    Object.freeze({ rank: 2, label: 'Elite', minKills: 8, maxKills: 14, stars: 2, accuracyBonus: 0.1, bountyScrap: 15 }),
    Object.freeze({ rank: 3, label: 'Ace', minKills: 15, maxKills: Infinity, stars: 3, bonusAceChipSlot: true, bountyScrap: 30 }),
  ]),
  coreRecovery: Object.freeze({ timerSec: 60, preservedProgressRatio: 0.5 }),
});

export const COMMANDER_XP_CONFIG = Object.freeze({
  win: 120,
  participation: 50,
  objective: 60,
  coreRecovered: 35,
  contractRange: Object.freeze([80, 250]),
  survivalWave: 15,
});

export const COMMANDER_RANKS_TABLE = Object.freeze([
  Object.freeze({ rankId: 1, code: 'ROOKIE', minXp: 0, reward: null }),
  Object.freeze({ rankId: 2, code: 'CORPORAL', minXp: 250, reward: '+1 Squad-Preset' }),
  Object.freeze({ rankId: 3, code: 'SERGEANT', minXp: 750, reward: 'Silber-Badge' }),
  Object.freeze({ rankId: 4, code: 'LIEUTENANT', minXp: 1500, reward: 'Wappen-Symbole' }),
  Object.freeze({ rankId: 5, code: 'CAPTAIN', minXp: 3000, reward: 'Gold-Badge+Licht' }),
  Object.freeze({ rankId: 6, code: 'MAJOR', minXp: 5500, reward: '+1 Loadout-Slot' }),
  Object.freeze({ rankId: 7, code: 'COLONEL', minXp: 9000, reward: 'OBSIDIAN_COMMAND' }),
  Object.freeze({ rankId: 8, code: 'BRIGADIER', minXp: 14000, reward: 'Holo-Podest' }),
  Object.freeze({ rankId: 9, code: 'FLEET_ADMIRAL', minXp: 20000, reward: 'Gold-Platin-Rahmen' }),
  Object.freeze({ rankId: 10, code: 'SUPREME_COMMANDER', minXp: 30000, reward: 'APEX_COMMANDER-Holo' }),
]);

export const TROPHY_CABINET_MILESTONES = Object.freeze([
  Object.freeze({ index: 1, id: 'T_FIRST_ACE', label: 'Erster 3-Sterne-Ace' }),
  Object.freeze({ index: 2, id: 'T_SURVIVAL_25', label: 'Welle 25 Survival' }),
  Object.freeze({ index: 3, id: 'T_MOLE_HUNTER', label: '5 Tunnelbohrer abgefangen' }),
  Object.freeze({ index: 4, id: 'T_HEX_CHAMPION', label: '2v2v2-Champion' }),
  Object.freeze({ index: 5, id: 'T_BASTION_GUARD', label: 'Bastion Welle 5 überlebt' }),
  Object.freeze({ index: 6, id: 'T_CORE_SAVIOR', label: '5 Veteranen-Kerne geborgen' }),
  Object.freeze({ index: 7, id: 'T_NIGHT_GHOST', label: 'Nacht-Sieg ohne Scheinwerfer' }),
  Object.freeze({ index: 8, id: 'T_CHAIN_REACTION', label: '2 Panzer durch Ammo-Rack zerstört' }),
  Object.freeze({ index: 9, id: 'T_ARCHITECT', label: 'Custom-Arena + Kampagne erstellt' }),
  Object.freeze({ index: 10, id: 'T_MASTER_CODER', label: 'Overclock-Synergie aktiviert' }),
  Object.freeze({ index: 11, id: 'T_CAMPAIGN_HERO', label: 'Bootcamp 10/10 abgeschlossen' }),
  Object.freeze({ index: 12, id: 'T_SUPREME', label: 'Rang 10 SUPREME_COMMANDER' }),
]);

export const CONTRACT_GENERATOR_TEMPLATES = Object.freeze({
  dailyCount: 3,
  dailyDurationHours: 24,
  weeklyCount: 2,
  weeklyDurationDays: 7,
  weeklyScrapRange: Object.freeze([350, 500]),
  freeDailyRerolls: 1,
  tiers: Object.freeze({
    T1: Object.freeze({ maxRating: 1149, scrapRange: Object.freeze([60, 80]) }),
    T2: Object.freeze({ minRating: 1150, maxRating: 1450, scrapRange: Object.freeze([120, 160]) }),
    T3: Object.freeze({ minRating: 1451, scrapRange: Object.freeze([200, 250]), skinChance: true }),
  }),
});

export const MISSION_RANK_THRESHOLDS = Object.freeze({
  S: Object.freeze({ maxTimeRatio: 1.0, maxLosses: 0, requiresSecondary: true }),
  A: Object.freeze({ maxTimeRatio: 1.3, maxLosses: 1, requiresSecondary: false }),
  B: Object.freeze({ maxTimeRatio: 1.7, maxLosses: Infinity, requiresSecondary: false }),
  C: Object.freeze({ maxTimeRatio: Infinity, maxLosses: Infinity, requiresSecondary: false }),
});

export const MATCH_TIMER_PRESETS = Object.freeze({
  minutes: Object.freeze([10, 15, 30, 45, 60]),
  endlessAllowedMode: 'survival',
  finalPushOverdriveSec: 90,
  ceasefire: Object.freeze({
    pausesPerAlliance: 2,
    maxPauseSec: 180,
    matchCapSec: 720,
    resumeCountdownSec: 5,
  }),
});

export const NET_CONFIG = Object.freeze({
  maxClients: 5,
  inputHzRange: Object.freeze([20, 30]),
  interpolationMs: 50,
  maxSpectators: 2,
  webrtcAudioBitrateKbps: 24,
  wegoPlanSec: 45,
  wegoSimSec: 30,
  wegoMaxBytesPerRound: 5120,
  leaderboardMergeMaxBytes: 3072,
  netModes: Object.freeze(['OFFLINE', 'HOST', 'CLIENT', 'WEGO']),
});

export const ENDLESS_SURVIVAL_CONFIG = Object.freeze({
  extractOrPushWaveInterval: 5,
  mutatorWaveInterval: 5,
  mutators: Object.freeze([
    'Nachtschicht',
    'Boden-Instabilität',
    'Panzer-Kolonne',
    'EMP-Gewitter',
  ]),
  tacticalDropPodEnergy: 80,
});

export const TRAINING_FOCUS_TEMPLATES = Object.freeze([
  'ANTI_TANK',
  'SNIPER_FOG_RECON',
  'MINEFIELD_BREACH',
  'FORTRESS_SIEGE',
  'LOGISTICS_ENDURANCE',
  'BALANCED_SKIRMISH',
]);

export const TRAINING_POWER_MATCH_BAND = Object.freeze([0.92, 1.08]);
