/**
 * TACTICAL WARFARE (v1.4-final) — Balance & System Config (Single Source of Truth)
 * Sources:
 * - docs/specs/00_SPEC_CORE_ARCHITECTURE.md
 * - docs/specs/01_SPEC_BALANCE_DATA.md
 * Zero magic numbers allowed outside balanceConfig.js & weaponsRegistry.js.
 */

export {
  WEAPONS_REGISTRY,
  WEAPON_IDS,
  WEAPON_UPGRADE_CONFIG,
  getWeapon,
  getUpgradedWeaponStats,
} from './weaponsRegistry.js';

import { WEAPON_UPGRADE_CONFIG } from './weaponsRegistry.js';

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
// 1. GLOBAL, PERFORMANCE, POWER-SCORE & LOOT CONSTANTS (01_SPEC §1)
// =============================================================================

export const FLOORS = 1;

export const ELEVATION_EXCEPTIONS = Object.freeze({
  spotter_drone: 4.0,
  interceptor_drone: 4.0,
  cargo_drone: 6.0,
  cargo_drone_low: 2.5,
});

export const PERF_CONFIG = Object.freeze({
  staggerGroups: 4,
  maxBotsPerGroup: 25,
  aiTickSec: 0.2,
  hysteresisSec: 0.6,
  workerThreshold: 30,
  clusterEvalSec: 1.0,
  skyLerpSec: 0.5,
  chunkSize: 16,
  replaySampleSec: 0.25,
  maxSavedReplays: 10,
  maxBattleLogs: 100,
  maxStatsRunsPerBot: 100,
  maxRosterBots: 25,
  maxSavedClusters: 10,
  aimDelayRange: Object.freeze([0.6, 0.9]),
  stuckTimerSec: 0.8,
  lowHpSparksRatio: 0.3,
  lowAmmoPistolDmg: 5,
  lowAmmoPistolCd: 2.0,
  mgVoiceCap: 4,
  audioTrimThreshold: 0.02,
  threatDecaySec: 3.0,
  devModeRefreshHz: 4,
  maxFrameDtSec: 0.1,
  fixedTickHz: 60,
  interpolationBufferMs: 50,
  cullDistByPreset: Object.freeze({
    performance: 60,
    low: 60,
    standard: 70,
    high: 75,
    ultra: 95,
  }),
});

export const DIFFICULTY = Object.freeze({
  easy: 0.85,
  normal: 1.0,
  hard: 1.25,
});

export const POWER_BRACKETS = Object.freeze({
  BRONZE: Object.freeze([0, 500]),
  SILBER: Object.freeze([501, 1200]),
  GOLD: Object.freeze([1201, 2500]),
  HEAVY: Object.freeze([2501, Infinity]),
});

export const POWER_SCORE_WEIGHTS = Object.freeze({
  weaponUpgradeFactor: WEAPON_UPGRADE_CONFIG.powerScorePerLv,
  chipCostFactor: 15,
});

export const CRATE_LOOT_CONFIG = Object.freeze({
  ammo: Object.freeze({ chance: 0.5, lowThreshold: 0.25, lowMultiplier: 2.0 }),
  medkit: Object.freeze({ chance: 0.3, lowThreshold: 0.35, lowMultiplier: 2.0 }),
  shield: Object.freeze({ chance: 0.2, zeroShieldMultiplier: 1.5 }),
});

export const RADAR_WEIGHTS = Object.freeze({
  impact: 0.35,
  robustness: 0.3,
  efficiency: 0.2,
  reliability: 0.15,
});

export const ARENA_SCALING = Object.freeze({
  solo_std: Object.freeze({ size: [50, 50], grid: [8, 8], slots: [3, 5], columns: 2, objectives: 1, resupply: [0, 1], clusters: 3 }),
  solo_large: Object.freeze({ size: [80, 80], grid: [8, 8], slots: [4, 6], columns: [4, 5], eliteAnchor: true, objectives: [2, 3], resupply: [1, 2], clusters: 5 }),
  squad_vs_squad: Object.freeze({ size: [60, 60], grid: [8, 8], slots: [3, 6], columns: 0, objectives: 1, resupply: 0, clusters: 3 }),
  mass_warfare: Object.freeze({ sizeMin: [90, 90], sizeMax: [120, 120], grid: [12, 12], slots: [15, 50], columns: 0, objectives: 1, resupply: [2, 3], clusters: 10 }),
  testarena: Object.freeze({ sizeMin: [20, 20], sizeMax: [40, 40], gridMin: [4, 4], gridMax: [12, 12], slots: [1, 8], configurable: true, clusters: 5 }),
  firing_range: Object.freeze({ size: [30, 30] }),
  xxl: Object.freeze({ sizeMin: [160, 160], sizeMax: [200, 200], clusters: 10 }),
});

// =============================================================================
// 2. MASTER UNIT CATALOG — ALL 17 UNITS (01_SPEC §2)
// =============================================================================

export const CHASSIS_STATS = Object.freeze({
  scout: Object.freeze({
    id: 'scout',
    index: 1,
    name: 'Scout',
    unitClass: 'Bot',
    slots: 1,
    grid: Object.freeze([1, 1]),
    radius: 0.45,
    hp: 60,
    speed: 1.3,
    sightRange: 25,
    defaultWeapons: Object.freeze(['PISTOL', 'SMG']),
    unlockTier: 'Start',
    scrapCost: 0,
    baseCost: 60,
    abilities: Object.freeze(['MARK_5S', 'HACK_TURRET_3_5S', 'SENSOR_PYLON']),
    shortDesc: 'Schneller Aufklärer mit Markierungs-Optik.',
    proTip: 'Meide offene Engpässe und flankiere Scharfschützen oder Aegis-Schilde.',
  }),
  hunter: Object.freeze({
    id: 'hunter',
    index: 2,
    name: 'Hunter',
    unitClass: 'Bot',
    slots: 1,
    grid: Object.freeze([1, 1]),
    radius: 0.5,
    hp: 100,
    speed: 1.0,
    sightRange: 20,
    defaultWeapons: Object.freeze(['BURST_RIFLE']),
    unlockTier: 'Start',
    scrapCost: 0,
    baseCost: 85,
    abilities: Object.freeze(['PRECISION_SHOT_10S_CD']),
    shortDesc: 'Vielseitiger Allround-Schütze mit 3er-Salve.',
    proTip: 'Nutze LOW_WALL-Deckung und Peeken gegen schwerere Ziele.',
  }),
  aegis: Object.freeze({
    id: 'aegis',
    index: 3,
    name: 'Aegis',
    unitClass: 'Bot',
    slots: 1,
    grid: Object.freeze([1, 1]),
    radius: 0.6,
    hp: 150,
    speed: 0.7,
    sightRange: 15,
    defaultWeapons: Object.freeze(['SMG']),
    unlockTier: 'Start',
    scrapCost: 0,
    baseCost: 95,
    shieldArcDeg: 110,
    shieldDurationSec: 3.0,
    shieldCooldownSec: 10.0,
    abilities: Object.freeze(['A_SHIELD', 'SHIELD_BASH', 'MOBILE_EMBRASURE']),
    shortDesc: 'Schwerer Schildträger für die Frontlinie.',
    proTip: 'Stelle Hunter oder Ghost direkt hinter den Schild, sie schießen sicher hindurch.',
  }),
  mule: Object.freeze({
    id: 'mule',
    index: 4,
    name: 'Mule-Bot',
    unitClass: 'Bot',
    slots: 1,
    grid: Object.freeze([1, 1]),
    radius: 0.55,
    hp: 80,
    speed: 1.1,
    sightRange: 16,
    defaultWeapons: Object.freeze(['PISTOL']),
    unlockTier: 'Start',
    scrapCost: 0,
    baseCost: 70,
    abilities: Object.freeze(['A_RESUPPLY_ALLY', 'A_RECOVER_CORE', 'TOW_CABLE']),
    shortDesc: 'Mobiles Munitions- und Bergungs-Depot.',
    proTip: 'Halte ihn hinter Deckung; mit >60% Restmunition droht Ammo-Rack-Explosion.',
  }),
  mortar: Object.freeze({
    id: 'mortar',
    index: 5,
    name: 'Mortar',
    unitClass: 'Bot',
    slots: 1,
    grid: Object.freeze([1, 1]),
    radius: 0.55,
    hp: 80,
    speed: 0.8,
    sightRange: 18,
    defaultWeapons: Object.freeze(['MORTAR']),
    unlockTier: 'T1',
    scrapCost: 200,
    baseCost: 100,
    abilities: Object.freeze(['INDIRECT_ARC']),
    shortDesc: 'Indirekter Artillerie-Bot gegen Deckungen.',
    proTip: 'Kombiniere mit Spotter-Drone oder Scout-Markierung für präzise Treffer.',
  }),
  mine_dog: Object.freeze({
    id: 'mine_dog',
    index: 6,
    name: 'Minen-Hund',
    unitClass: 'Bot',
    slots: 1,
    grid: Object.freeze([1, 1]),
    radius: 0.4,
    hp: 40,
    speed: 1.4,
    hunterPackSpeed: 1.7,
    sightRange: 15,
    defaultWeapons: Object.freeze(['PISTOL']),
    unlockTier: 'T1',
    scrapCost: 200,
    baseCost: 65,
    bellyMineCapacity: 3,
    abilities: Object.freeze(['A_PLACE_MINE', 'HUNTER_PACK_SPEED_PLUS_20']),
    shortDesc: 'Flinker Minenleger mit 3 Bauch-Minen.',
    proTip: 'Markiere Ziele mit Spotter-Drone, damit der Minen-Hund schneller anstürmt.',
  }),
  engi: Object.freeze({
    id: 'engi',
    index: 7,
    name: 'Techniker',
    unitClass: 'Bot',
    slots: 1,
    grid: Object.freeze([1, 1]),
    radius: 0.5,
    hp: 85,
    speed: 1.0,
    sightRange: 18,
    defaultWeapons: Object.freeze(['PISTOL', 'SMG']),
    unlockTier: 'T2',
    scrapCost: 350,
    baseCost: 90,
    abilities: Object.freeze(['BUILD_LOW_WALL_TURRET', 'A_HEAL', 'DEFUSE_MINE_C4_2_5S', 'HACK_TURRET', 'A_RECOVER_CORE']),
    shortDesc: 'Pionier für Reparatur, Bau, Hack und Entschärfung.',
    proTip: 'Mit A_TOW_OR_ESCORT hält er deinen Siege-Tank dauerhaft am Leben.',
  }),
  leech: Object.freeze({
    id: 'leech',
    index: 8,
    name: 'Squad-Leech',
    unitClass: 'Bot',
    slots: 1,
    grid: Object.freeze([1, 1]),
    radius: 0.48,
    hp: 70,
    speed: 1.1,
    sightRange: 18,
    defaultWeapons: Object.freeze(['EMP']),
    unlockTier: 'T2',
    scrapCost: 350,
    baseCost: 95,
    abilities: Object.freeze(['AMMO_ENERGY_DRAIN', 'STUN', 'SABOTAGE_TURRET_RELAY_8S']),
    shortDesc: 'Elektronischer Störer gegen Fahrzeuge und Relais.',
    proTip: 'Nutze ihn bei Regen oder Matsch für EMP-Kettenblitze.',
  }),
  spotter_drone: Object.freeze({
    id: 'spotter_drone',
    index: 9,
    name: 'Spotter-Drone',
    unitClass: 'Drohne',
    slots: 1,
    grid: Object.freeze([1, 1]),
    radius: 0.35,
    hp: 25,
    speed: 1.6,
    sightRange: 35,
    flightElevation: 4.0,
    radioRange: 40,
    defaultWeapons: Object.freeze([]),
    unlockTier: 'T2',
    scrapCost: 350,
    baseCost: 80,
    abilities: Object.freeze(['SENSOR_POD', 'AUTO_F_MARK', 'HOVER_4M']),
    shortDesc: 'Fliegendes Auge mit großer Funkreichweite.',
    proTip: 'Halte Abstand zu MG-Nestern und feindlichen TILE.JAMMER-Knoten.',
  }),
  interceptor_drone: Object.freeze({
    id: 'interceptor_drone',
    index: 10,
    name: 'Interceptor-Drone',
    unitClass: 'Drohne',
    slots: 1,
    grid: Object.freeze([1, 1]),
    radius: 0.35,
    hp: 35,
    speed: 1.8,
    sightRange: 30,
    flightElevation: 4.0,
    interceptRadius: 8,
    defaultWeapons: Object.freeze(['POINT_DEFENSE_LASER']),
    unlockTier: 'T2',
    scrapCost: 350,
    baseCost: 90,
    abilities: Object.freeze(['HOVER_4M', 'DRONE_HUNTER', 'INTERCEPT_MISSILE_MORTAR_8M']),
    shortDesc: 'Schnelle Luftabwehr- und Abfang-Drohne.',
    proTip: 'Schütze teure Panzer-Verbände gegen feindliches Artilleriefeuer.',
  }),
  ghost: Object.freeze({
    id: 'ghost',
    index: 11,
    name: 'Ghost (Sniper)',
    unitClass: 'Bot',
    slots: 1,
    grid: Object.freeze([1, 1]),
    radius: 0.45,
    hp: 50,
    speed: 1.15,
    sightRange: 35,
    maxSightRange: 48,
    cloakMinDist: 12,
    defaultWeapons: Object.freeze(['SNIPER_RIFLE', 'RAILGUN']),
    unlockTier: 'T2+',
    scrapCost: 450,
    baseCost: 120,
    abilities: Object.freeze(['CLOAK_BEYOND_12M']),
    shortDesc: 'Langstrecken-Scharfschütze mit Tarnfeld.',
    proTip: 'Bleib im BUSH und nutze FLARE-freie Winkel; im Sandsturm brauchst du F_MARK.',
  }),
  awacs_rover: Object.freeze({
    id: 'awacs_rover',
    index: 12,
    name: 'AWACS-Rover',
    unitClass: 'Fahrzeug',
    slots: 2,
    grid: Object.freeze([2, 1]),
    radius: 0.9,
    hp: 220,
    speed: 1.15,
    sightRange: 25,
    radarRange: 45,
    radioRange: 35,
    sensorSweepCooldownSec: 20,
    defaultWeapons: Object.freeze(['SMG']),
    unlockTier: 'T2+',
    scrapCost: 450,
    baseCost: 140,
    abilities: Object.freeze(['RADAR_45M_360', 'SENSOR_SWEEP_20S_CD']),
    shortDesc: 'Mobiles Radar- und Führungsfahrzeug.',
    proTip: 'Perfekter Konter gegen Ghost-Tarnung, Nebel, Nacht und verdeckte Minen.',
  }),
  juggernaut: Object.freeze({
    id: 'juggernaut',
    index: 13,
    name: 'Juggernaut',
    unitClass: 'Bot',
    slots: 1,
    grid: Object.freeze([1, 1]),
    radius: 0.75,
    hp: 260,
    speed: 0.55,
    sightRange: 15,
    frontArmorReduction: 0.25,
    upgradedFrontArmorReduction: 0.5,
    defaultWeapons: Object.freeze(['MINIGUN', 'FLAMETHROWER']),
    unlockTier: 'T3',
    scrapCost: 600,
    baseCost: 160,
    abilities: Object.freeze(['FRONT_ARMOR_25', 'CRUSH_LOW_WALL', 'WRECK_CLEAR', 'A_GROUND_SLAM', 'A_OVERLOAD']),
    shortDesc: 'Gepanzerter Sturmläufer für Durchbrüche.',
    proTip: 'Im Engpass unaufhaltsam, aber anfällig für Flanken, Mörser und EMP.',
  }),
  heavy_mortar_walker: Object.freeze({
    id: 'heavy_mortar_walker',
    index: 14,
    name: 'Heavy-Mortar-Walker',
    unitClass: 'Läufer',
    slots: 2,
    grid: Object.freeze([2, 1]),
    radius: 0.9,
    hp: 220,
    speed: 0.6,
    sightRange: 20,
    defaultWeapons: Object.freeze(['HEAVY_MORTAR', 'PISTOL']),
    unlockTier: 'T3',
    scrapCost: 600,
    baseCost: 175,
    abilities: Object.freeze(['DEPLOY_2X_RANGE', 'DEPLOY_MARKED_RATE_PLUS_25', 'ILLUMINATION_MORTAR']),
    shortDesc: 'Schwere mobile Belagerungs-Artillerie.',
    proTip: 'Lasse Scouts Ziele per Laser-Designator 2s markieren für +25% Präzision.',
  }),
  light_apc: Object.freeze({
    id: 'light_apc',
    index: 15,
    name: 'Light-APC',
    unitClass: 'Panzer',
    slots: 2,
    grid: Object.freeze([2, 1]),
    radius: 1.05,
    hp: 450,
    speed: 0.85,
    sightRange: 22,
    defaultWeapons: Object.freeze(['AUTO_CANNON']),
    unlockTier: 'T3+',
    scrapCost: 750,
    baseCost: 210,
    abilities: Object.freeze(['SMOKE_LAUNCHER', 'TOW_CABLE', 'THREE_PHASE_WRECK']),
    shortDesc: 'Schneller Schützenpanzer mit Rauchdecke.',
    proTip: 'Optimal als Abschlepper und Flanken-Eskorte auf open-Karten.',
  }),
  siege_tank: Object.freeze({
    id: 'siege_tank',
    index: 16,
    name: 'Siege-Tank',
    unitClass: 'Panzer',
    slots: 3,
    grid: Object.freeze([2, 2]),
    radius: 1.35,
    hp: 800,
    speed: 0.65,
    sightRange: 24,
    defaultWeapons: Object.freeze(['TANK_CANNON', 'COAX_MG']),
    unlockTier: 'T3+',
    scrapCost: 950,
    baseCost: 310,
    abilities: Object.freeze(['CRUSH_LOW_WALL', 'WRECK_CLEAR', 'TOW_CABLE', 'A_GROUND_SLAM', 'MAG_PULSE_SHIELD', 'THREE_PHASE_WRECK']),
    shortDesc: 'Schwerer Kampfpanzer mit hoher Feuerkraft.',
    proTip: 'Halte einen Techniker oder MAG_PULSE_SHIELD gegen MOLE_SAPPER-C4 bereit.',
  }),
  mole_sapper: Object.freeze({
    id: 'mole_sapper',
    index: 17,
    name: 'Mole-Sapper',
    unitClass: 'Bot',
    slots: 1,
    grid: Object.freeze([1, 1]),
    radius: 0.5,
    hp: 75,
    speed: 1.1,
    sightRange: 16,
    defaultWeapons: Object.freeze(['PISTOL']),
    unlockTier: 'T2',
    scrapCost: 350,
    baseCost: 110,
    burrowRange: 18,
    burrowRangeOverclock: 26,
    burrowCooldownSec: 18,
    burrowDigSec: 1.2,
    c4Capacity: 3,
    abilities: Object.freeze(['A_BURROW', 'A_PLANT_C4', 'A_BURROW_MINE', 'A_SAPPER_DETONATE', 'LOW_PROFILE']),
    shortDesc: 'Untergrund-Saboteur mit Bohrkopf und Haft-C4.',
    proTip: 'Grabe unter DOME_SHIELD und Mauern durch, aber meide SEISMIC_THUMPER-Radien.',
  }),
});

export const CHASSIS_IDS = Object.freeze(Object.keys(CHASSIS_STATS));
export const STARTER_UNLOCKED_UNITS = Object.freeze(['scout', 'hunter', 'aegis', 'mule']);

// TODO: TEST_OVERRIDE - vor Release zurücksetzen
export const TEST_STARTING_SCRAP = 9999;

export const STARTER_BOTS = Object.freeze([
  Object.freeze({ name: 'Standard-Scout', chassisId: 'scout', weaponId: 'SMG' }),
  Object.freeze({ name: 'Salven-Hunter', chassisId: 'hunter', weaponId: 'BURST_RIFLE' }),
  Object.freeze({ name: 'Schild-Aegis', chassisId: 'aegis', weaponId: 'SMG' }),
  Object.freeze({ name: 'Nachschub-Mule', chassisId: 'mule', weaponId: 'PISTOL' }),
  Object.freeze({ name: 'Artillerie-Mortar', chassisId: 'mortar', weaponId: 'MORTAR' }),
]);

export const VIP_UNIT_STATS = Object.freeze({
  hp: 80,
  slots: 0,
  armed: false,
  speed: 0.95,
  radius: 0.45,
  commands: Object.freeze(['Q', 'E']),
});

export const ELITE_ANKER = Object.freeze({
  baseChassis: 'aegis',
  hp: 320,
  scaleMultiplier: 2.1,
  drop: 'BLACKBOX_DATA_MODULE',
});

export function calculatePowerScore({
  chassisId,
  chassisBaseCost,
  weaponUpgradeLv = 1,
  moduleCost = 0,
  chipCost = 0,
  fairnessOffset = 0,
} = {}) {
  const base =
    typeof chassisBaseCost === 'number'
      ? chassisBaseCost
      : CHASSIS_STATS[chassisId]?.baseCost ?? 0;
  const upgradeSteps = Math.max(0, Math.floor(weaponUpgradeLv) - 1);
  return (
    base +
    upgradeSteps * POWER_SCORE_WEIGHTS.weaponUpgradeFactor +
    moduleCost +
    chipCost * POWER_SCORE_WEIGHTS.chipCostFactor +
    fairnessOffset
  );
}

export function getPowerBracket(score) {
  for (const [bracket, [min, max]] of Object.entries(POWER_BRACKETS)) {
    if (score >= min && score <= max) return bracket;
  }
  return 'BRONZE';
}

// =============================================================================
// 3. ITEMS, MINES, GADGETS, SEISMIC COUNTERS & AIR MAIL (01_SPEC §4)
// =============================================================================

export const CORE_ITEMS = Object.freeze({
  MEDKIT: Object.freeze({ id: 'MEDKIT', healRatio: 0.3 }),
  AMMO_BOX: Object.freeze({ id: 'AMMO_BOX', reserveRatio: 0.5 }),
  SHIELD_WEAK: Object.freeze({ id: 'SHIELD_WEAK', hits: 1 }),
  SHIELD_STRONG: Object.freeze({ id: 'SHIELD_STRONG', hits: 3 }),
  FRAG_GRENADE: Object.freeze({ id: 'FRAG_GRENADE', damage: 30, radius: 3.0, arc: true }),
  REPAIR_KIT: Object.freeze({ id: 'REPAIR_KIT', healRatio: 0.3, channelSec: 2.0 }),
  UPLINK_BOOSTER: Object.freeze({ id: 'UPLINK_BOOSTER', switchSec: 0.5, durationSec: 10.0 }),
  PORTABLE_SHIELD: Object.freeze({ id: 'PORTABLE_SHIELD', width: 2.0, durationSec: 10.0 }),
  DECOY: Object.freeze({ id: 'DECOY', durationSec: 5.0 }),
  TIME_SLOW: Object.freeze({ id: 'TIME_SLOW', radius: 4.0, durationSec: 5.0, enemySpeedMultiplier: 0.5 }),
  TIME_SPEED: Object.freeze({ id: 'TIME_SPEED', radius: 4.0, durationSec: 5.0, allySpeedMultiplier: 1.3 }),
  TIME_STOP: Object.freeze({ id: 'TIME_STOP', radius: 1.5, durationSec: 2.5, breaksOnHit: true }),
  SMOKE_GRENADE: Object.freeze({ id: 'SMOKE_GRENADE', radius: 6.0, durationSec: 5.0, losBlock: true, windDrift: true }),
  ACID_FLASK: Object.freeze({ id: 'ACID_FLASK', dps: 3, durationSec: 5.0, rainNeutralizeSec: 2.0 }),
  GLUE_TRAP: Object.freeze({ id: 'GLUE_TRAP', slowRatio: 0.5, durationSec: 4.0 }),
});

export const MINES_CATALOG = Object.freeze({
  MINE_PROX: Object.freeze({ id: 'MINE_PROX', damage: 40, radius: 2.0, phase: 1 }),
  MINE_C4: Object.freeze({ id: 'MINE_C4', damage: 60, radius: 3.0, triggerable: true, breachesWall: true, phase: 1 }),
  MINE_ACID: Object.freeze({ id: 'MINE_ACID', dps: 3, durationSec: 5.0, radius: 1.5, phase: 2 }),
  MINE_GLUE: Object.freeze({ id: 'MINE_GLUE', slowRatio: 0.5, durationSec: 4.0, phase: 2 }),
  MINE_SMOKE: Object.freeze({ id: 'MINE_SMOKE', radius: 6.0, durationSec: 5.0, phase: 4 }),
  ROLLING_MINE: Object.freeze({ id: 'ROLLING_MINE', autonomous: true, pickupable: true, rainImmune: true, phase: 2 }),
});

export const GADGETS_CATALOG = Object.freeze({
  DOME_SHIELD: Object.freeze({
    id: 'DOME_SHIELD', category: 'Gadget', scrapCost: 250, energyCost: 0,
    params: Object.freeze({ radius: 4.0, durationSec: 5.0, heavyRainDurationSec: 4.0, hp: 300, coreHp: 50 }),
    suitableClasses: Object.freeze(['aegis', 'engi', 'mule']),
    shortDesc: 'Wirft eine beidseitig blockende Schild-Kuppel.',
    proTip: 'Schütze den inneren Generator-Kern vor Nahkämpfern und EMP.',
  }),
  SENSOR_PYLON: Object.freeze({
    id: 'SENSOR_PYLON', category: 'Gadget', scrapCost: 150, energyCost: 0,
    params: Object.freeze({ hp: 50, maxPerUnit: 2, radarRadius: 20, seismicMineRadius: 8 }),
    suitableClasses: Object.freeze(['scout', 'engi']),
    shortDesc: 'Absetzbarer Aufklärungs- und Seismik-Pfosten.',
    proTip: 'Platziere ihn an Engpässen gegen MOLE_SAPPER und Minen.',
  }),
  REPAIR_NANITES: Object.freeze({
    id: 'REPAIR_NANITES', category: 'Gadget', scrapCost: 150, energyCost: 0,
    params: Object.freeze({ triggerHpRatio: 0.25, healRatio: 0.2, singleUse: true }),
    suitableClasses: Object.freeze(['infantry', 'walker']),
    shortDesc: 'Automatischer Notfall-Reparatur-Boost.',
    proTip: 'Stark für Glaskanonen oder wertvolle 3-Sterne-Veteranen.',
  }),
  UPLINK_BOOSTER: Object.freeze({
    id: 'UPLINK_BOOSTER', category: 'Gadget', scrapCost: 150, energyCost: 0,
    params: Object.freeze({ switchSec: 0.5, durationSec: 10.0 }),
    suitableClasses: Object.freeze(['all']),
    shortDesc: 'Beschleunigt Possession-Wechsel drastisch.',
    proTip: 'Perfekt für schnelle Flanken-Uplinks mitten im Gefecht.',
  }),
  BOOBY_TRAP_WRECK: Object.freeze({
    id: 'BOOBY_TRAP_WRECK', category: 'Gadget', scrapCost: 20, energyCost: 0,
    params: Object.freeze({ armSec: 2.0, damage: 120 }),
    suitableClasses: Object.freeze(['mole_sapper', 'scout']),
    shortDesc: 'Versteckte Sprengfalle an zerstörten Wracks.',
    proTip: 'Bestraft feindliche Techniker beim Ausschlachten von Veteranen.',
  }),
  FLARE_GRENADE: Object.freeze({
    id: 'FLARE_GRENADE', category: 'Nacht', scrapCost: 15, energyCost: 0,
    params: Object.freeze({ radius: 18, durationSec: 15.0, dazzleSec: 2.0, dazzlePenalty: 0.2 }),
    suitableClasses: Object.freeze(['all']),
    shortDesc: 'Wurf-Leuchtkugel gegen Dunkelheit und Tarnung.',
    proTip: 'Blendet Träger von NIGHT_OPTICS beim Direktblick (2s -20%).',
  }),
  ILLUMINATION_MORTAR: Object.freeze({
    id: 'ILLUMINATION_MORTAR', category: 'Nacht', scrapCost: 25, energyCost: 0,
    params: Object.freeze({ range: 65, lightRadius: 30, durationSec: 20.0, windDrift: true }),
    suitableClasses: Object.freeze(['heavy_mortar_walker']),
    shortDesc: 'Fallschirm-Leuchtgranate für große Karten.',
    proTip: 'Berechne windVec-Abdrift vor dem Abschuss ein.',
  }),
  NIGHT_OPTICS: Object.freeze({
    id: 'NIGHT_OPTICS', category: 'Nacht', scrapCost: 30, energyCost: 0,
    params: Object.freeze({ nightPenaltyBefore: 0.4, nightPenaltyAfter: 0.2, dazzleVulnerable: true }),
    suitableClasses: Object.freeze(['ghost', 'hunter', 'scout']),
    shortDesc: 'Verbessert Nachtsicht ohne Scheinwerfer.',
    proTip: 'Kombiniere mit Schleichfahrt (STEALTH_DARK) für Hinterhalte.',
  }),
  SILENCER_MOD: Object.freeze({
    id: 'SILENCER_MOD', category: 'Nacht', scrapCost: 20, energyCost: 0,
    params: Object.freeze({ suppressesMuzzleRevealSec: 2.5 }),
    suitableClasses: Object.freeze(['handguns']),
    shortDesc: 'Verhindert Radar-Entdeckung durch Mündungsfeuer.',
    proTip: 'Pflicht-Modifikation für Nacht-Einsätze wie Operation Blackout.',
  }),
  DECOY_BEACON: Object.freeze({
    id: 'DECOY_BEACON', category: 'Nacht', scrapCost: 25, energyCost: 0,
    params: Object.freeze({ durationSec: 20.0, simulatedSquadSize: 4 }),
    suitableClasses: Object.freeze(['all']),
    shortDesc: 'Täuschsender für gegnerische Minimap & Radar.',
    proTip: 'Lockt Gegner weg von FORWARD_RELAY oder Sabotage-Zielen.',
  }),
  SEISMIC_THUMPER: Object.freeze({
    id: 'SEISMIC_THUMPER', category: 'Seismik', scrapCost: 25, energyCost: 0,
    params: Object.freeze({ radius: 15, durationSec: 25.0, forcedSurface: true, stunSec: 1.5 }),
    suitableClasses: Object.freeze(['gadget', 'sector_trap']),
    shortDesc: 'Schockwellen-Pfahl gegen grabende Saboteure.',
    proTip: 'Vor jedem Siege-Tank-Nest oder Energie-Knoten aufstellen.',
  }),
  DEPTH_CHARGE_GRENADE: Object.freeze({
    id: 'DEPTH_CHARGE_GRENADE', category: 'Seismik', scrapCost: 20, energyCost: 0,
    params: Object.freeze({ surfaceDmg: 15, undergroundDmg: 110, forcedSurface: true }),
    suitableClasses: Object.freeze(['engi', 'aegis', 'heavy_mortar_walker']),
    shortDesc: 'Seismische Granate gegen Tunnel-Staubspuren.',
    proTip: 'Auf die sichtbare Erdbrocken-Spur werfen, nicht auf den Bohrer warten.',
  }),
  MAG_PULSE_SHIELD: Object.freeze({
    id: 'MAG_PULSE_SHIELD', category: 'Seismik', scrapCost: 35, energyCost: 0,
    params: Object.freeze({ cooldownSec: 20, blastC4Radius: 3.0 }),
    suitableClasses: Object.freeze(['siege_tank', 'AUTO_TURRET']),
    shortDesc: 'Magnetischer Abstreifer für haftende C4-Bomben.',
    proTip: 'Zünden, sobald c4_beep_fast ertönt.',
  }),
  TOW_CABLE: Object.freeze({
    id: 'TOW_CABLE', category: 'Logistik', scrapCost: 0, energyCost: 0,
    params: Object.freeze({ latchRadius: 5.0, speedPenalty: 0.25, disablesSprint: true }),
    suitableClasses: Object.freeze(['light_apc', 'siege_tank', 'mule']),
    shortDesc: 'Magnet-Abschleppseil für Wracks/Lahmgelegte.',
    proTip: 'Ziehe lahmgelegte Veteranen hinter Deckung oder zum Relais.',
  }),
  RECON_SWEEP: Object.freeze({
    id: 'RECON_SWEEP', category: 'Kommando', scrapCost: 0, energyCost: 60,
    params: Object.freeze({ corridorWidth: 25, flyoverSec: 3.0, revealSec: 5.0, detectsBurrowed: false }),
    suitableClasses: Object.freeze(['TAB_VISOR']),
    shortDesc: 'Luftaufklärungs-Scan über einen Kartenstreifen.',
    proTip: 'Deckt keine eingegrabenen MOLE_SAPPER auf; Gegner hört Jet.',
  }),
  AMMO_CRATE: Object.freeze({
    id: 'AMMO_CRATE', category: 'Luftpost', scrapCost: 20, energyCost: 45,
    params: Object.freeze({ ammoRatio: 1.0, includesFlares: true, radius: 6.0 }),
    suitableClasses: Object.freeze(['CARGO_DRONE']),
    shortDesc: 'Nachschub-Abwurf für Munition und Granaten.',
    proTip: 'Prüfe den Wind-Vektor-Pfeil im TAB-Visier vor dem Abwurf.',
  }),
  POWER_CELL: Object.freeze({
    id: 'POWER_CELL', category: 'Luftpost', scrapCost: 25, energyCost: 45,
    params: Object.freeze({ shieldRatio: 1.0, commandEnergyGain: 25 }),
    suitableClasses: Object.freeze(['CARGO_DRONE']),
    shortDesc: 'Schnelle Schild- und Kommando-Aufladung.',
    proTip: 'Kurz vor einem Großangriff für Go-Codes & Overrides abwerfen.',
  }),
  REPAIR_KIT_DROP: Object.freeze({
    id: 'REPAIR_KIT_DROP', category: 'Luftpost', scrapCost: 30, energyCost: 45,
    params: Object.freeze({ healRatio: 0.45, radius: 6.0 }),
    suitableClasses: Object.freeze(['CARGO_DRONE']),
    shortDesc: 'Notfall-Feldreparatur aus der Luft.',
    proTip: 'Nutze Tiefflug (y=2.5m) nur bei sicherem Luftraum.',
  }),
  TURRET_DROP: Object.freeze({
    id: 'TURRET_DROP', category: 'Luftpost', scrapCost: 45, energyCost: 45,
    params: Object.freeze({ deploysUnit: 'AUTO_TURRET' }),
    suitableClasses: Object.freeze(['CARGO_DRONE']),
    shortDesc: 'Mobiles Abwehrgeschütz per Fallschirm.',
    proTip: 'Sichert eroberte FORWARD_RELAY-Knoten sofort ab.',
  }),
  DECOY_CRATE: Object.freeze({
    id: 'DECOY_CRATE', category: 'Luftpost', scrapCost: 15, energyCost: 45,
    params: Object.freeze({ triggers: Object.freeze(['MINE_GLUE', 'EMP']) }),
    suitableClasses: Object.freeze(['CARGO_DRONE']),
    shortDesc: 'Köder-Kiste als Falle für gierige Feinde.',
    proTip: 'Wirf sie auf offenes Feld in Sichtlinie deines Snipers.',
  }),
  TACTICAL_DROP_POD: Object.freeze({
    id: 'TACTICAL_DROP_POD', category: 'Luftpost', scrapCost: 0, energyCost: 80,
    params: Object.freeze({ deploysReserveBot: true, modes: Object.freeze(['coop', 'survival']) }),
    suitableClasses: Object.freeze(['CARGO_DRONE']),
    shortDesc: 'Landekapsel mit Reserve-Bot (Koop/Survival).',
    proTip: 'Im Endlos-Survival vor Wellen-Bossen bereit halten.',
  }),
});

export const CARGO_DRONE_CONFIG = Object.freeze({
  hp: 60,
  normalAltitude: 6.0,
  lowAltitude: 2.5,
  parachuteSinkSec: 3.0,
  lightWindDriftRange: Object.freeze([1, 2]),
  stormWindDriftRange: Object.freeze([8, 12]),
  lowAltitudeDriftMax: 1.0,
});

// =============================================================================
// 4. MASTER CHIP CATALOG — ALL 62 UNIQUE CHIPS (01_SPEC §5)
// 15 SENSOR + 26 AKTION + 15 BEDINGUNG + 6 FUNK = 62
// =============================================================================

export const CHIP_CATEGORY_COLORS = Object.freeze({
  SENSOR: '#00D8FF',
  AKTION: '#00E676',
  BEDINGUNG: '#FFC400',
  FUNK: '#D500F9',
  FEHLER: '#FF1744',
});

function makeChip(id, category, points, unlock, scrapCost, params, shortDesc, proTip, extra = {}) {
  return Object.freeze({
    id,
    category,
    color: CHIP_CATEGORY_COLORS[category],
    points,
    unlock,
    scrapCost,
    params,
    allowedChassis: extra.allowedChassis ? Object.freeze(extra.allowedChassis) : null,
    forbiddenChassis: extra.forbiddenChassis ? Object.freeze(extra.forbiddenChassis) : Object.freeze([]),
    shortDesc,
    proTip,
  });
}

export const CHIP_CATALOG = Object.freeze({
  // --- 5.1 SENSOR (15) ---
  S_RADAR: makeChip('S_RADAR', 'SENSOR', 1, '[P1]', 0, '10/20/30m; Filter Feind/Freund/Ziel/Gefahr', 'Scannt Umgebung unabhängig von Sichtlinie.', 'Unverzichtbar bei Nebel, Nacht und Sandsturm.'),
  S_LOS: makeChip('S_LOS', 'SENSOR', 1, '[P1]', 0, 'Freie Sichtlinie (Voxel-DDA)', 'Prüft direkte Sichtlinie zum Ziel.', 'Kombiniere mit C_NO_LOS für automatisches Flankieren.'),
  S_HP: makeChip('S_HP', 'SENSOR', 0, '[P1]', 0, 'Eigene HP %', 'Meldet eigenen Gesundheitszustand.', 'Kostenlos — ideal für jeden Bot-Stapel.'),
  S_AMMO: makeChip('S_AMMO', 'SENSOR', 0, '[P1]', 0, 'Magazin + Reserve %', 'Meldet eigene Restmunition.', 'Kostenlos — Grundlage für Munitions-Disziplin.'),
  S_THREAT: makeChip('S_THREAT', 'SENSOR', 1, 'Scrap 100', 100, '5/10/15m', 'Erkennt akute Bedrohungsstärke in Nähe.', 'Hilft Mules & Snipers rechtzeitig auszuweichen.'),
  S_COVER: makeChip('S_COVER', 'SENSOR', 1, '[P1]', 0, '5/10m', 'Findet nächste LOW_WALL/Wrack-Deckung.', 'Pflicht für Hunter und Aegis.'),
  S_OBJECTIVE: makeChip('S_OBJECTIVE', 'SENSOR', 1, '[P1]', 0, 'Extraktion/Pedestal/Schott/Relais/Resupply', 'Liefert Richtung & Distanz zum Missionsziel.', 'Verhindert Stehenbleiben nach gewonnener Schießerei.'),
  S_ALLY: makeChip('S_ALLY', 'SENSOR', 1, 'Scrap 100', 100, 'Radius; Filter braucht Ammo/Reparatur', 'Findet Verbündete mit Nachschubbedarf.', 'Pflicht-Sensor für Mule-Bot & Techniker.'),
  S_SOUND: makeChip('S_SOUND', 'SENSOR', 2, 'Scrap 120', 120, '15m ohne LOS; erkennt A_BURROW', 'Hört Schritte, Schüsse & Tunnelbohrer ohne Sicht.', 'Kontert BUSH-Verstecke und MOLE_SAPPER.'),
  S_DANGER_ZONE: makeChip('S_DANGER_ZONE', 'SENSOR', 1, 'Scrap 100', 100, 'Hazards/Minen/Granaten/Geysire', 'Warnt vor Boden-Gefahren im Umfeld.', 'Erhöht Überlebensrate bei AIRSTRIKE/THERMAL_VENT.'),
  S_ROLE: makeChip('S_ROLE', 'SENSOR', 1, 'Scrap 100', 100, 'front/mid/back/flank', 'Liest abgeleitete Cluster-Rolle aus.', 'Erlaubt universelle Chip-Builds für alle Formationen.'),
  S_CHOKEPOINT: makeChip('S_CHOKEPOINT', 'SENSOR', 2, 'Scrap 120', 120, 'Engstelle <3m', 'Erkennt schmale Durchgänge für Hinterhalte.', 'Ideal mit A_MINE oder A_OVERLOAD kombinierbar.'),
  S_OPTIMAL_RANGE: makeChip('S_OPTIMAL_RANGE', 'SENSOR', 1, '[P1]', 0, 'Waffen-optimalRange', 'Prüft ideale Kampfdistanz (spart Ammo).', 'Teil des Ghost-Overclock-Synergie-Sets.'),
  S_CROWD_COUNT: makeChip('S_CROWD_COUNT', 'SENSOR', 1, 'Scrap 120', 120, '>=N(2/3/5) in 5/10/15m', 'Zählt Feindansammlungen im Radius.', 'Perfekter Auslöser für A_OVERLOAD & A_GRENADE.'),
  S_SUPPRESSED: makeChip('S_SUPPRESSED', 'SENSOR', 1, 'Scrap 120', 120, '10m Cluster unter SPERRFEUER', 'Erkennt aktives gegnerisches Sperrfeuer.', 'Löst A_SMOKE_COVER oder A_DOME_SHIELD aus.'),

  // --- 5.2 AKTION (26) ---
  A_MOVE: makeChip('A_MOVE', 'AKTION', 1, '[P1]', 0, 'Ziel, Tempo', 'Bewegt Bot über 2D-BFS zum Ziel.', 'Mit S_OBJECTIVE für selbstständigen Vorstoß.'),
  A_FIRE: makeChip('A_FIRE', 'AKTION', 1, '[P1]', 0, 'Einzelschuss/Salve/Sperrfeuer', 'Feuert auf gewähltes Ziel.', 'Sperrfeuer unterdrückt Gegner hinter LOW_WALL.'),
  A_WAIT: makeChip('A_WAIT', 'AKTION', 0, '[P1]', 0, '3/5/10s', 'Hält Bot kontrolliert an Ort & Stelle.', 'Nützlich in Hinterhalts- oder Deploy-Builds.'),
  A_COVER: makeChip('A_COVER', 'AKTION', 1, '[P1]', 0, 'Nächste Deckung', 'Rennt zur nächsten verfügbaren Deckung.', 'Bei C_UNDER_FIRE überlebensrettend.'),
  A_PEEK: makeChip('A_PEEK', 'AKTION', 1, 'Scrap 100', 100, '1/2s', 'Lehnt kurz aus Deckung und schießt.', 'Reduziert eingesteckten Schaden für Hunter.'),
  A_INTERACT: makeChip('A_INTERACT', 'AKTION', 1, 'Scrap 100', 100, '2s..4s Kanal', 'Aktiviert Pedestal, Schalter, Schott, Relais, Hack.', 'Ermöglicht autonome GATE-Taktik und Relais-Eroberung.'),
  A_RETREAT: makeChip('A_RETREAT', 'AKTION', 1, 'Scrap 100', 100, '5/10m', 'Zieht sich sicher von Feinden zurück.', 'In Prio 5 mit C_HP_BELOW 40% legen.'),
  A_FLANK: makeChip('A_FLANK', 'AKTION', 2, 'Scrap 120', 120, 'links/rechts, 10m', 'Umgeht gedecktes Ziel seitlich.', 'Kontert frontale Aegis-Schilde zuverlässig.'),
  A_MINE: makeChip('A_MINE', 'AKTION', 2, 'Scrap 120', 120, 'prox/c4; NICHT mine_dog', 'Legt Standard-Mine an Position.', 'Mit S_CHOKEPOINT an Engpässen platzieren.', { forbiddenChassis: ['mine_dog'] }),
  A_GRENADE: makeChip('A_GRENADE', 'AKTION', 2, 'Scrap 120', 120, 'Bogenwurf', 'Wirft Granate auf Zielposition.', 'Stark gegen S_CROWD_COUNT oder LOW_WALL.'),
  A_SHIELD: makeChip('A_SHIELD', 'AKTION', 2, 'Scrap 120', 120, 'Aegis-only (3s, 10s CD)', 'Aktiviert 110°-Frontschild.', 'Mit Kondensator-Umbau sinkt CD auf 7s.', { allowedChassis: ['aegis'] }),
  A_HEAL: makeChip('A_HEAL', 'AKTION', 2, 'Scrap 120', 120, '+30% HP, 2s Kanal; Engi', 'Repariert Verbündeten oder Fahrzeug.', 'Unter DOME_SHIELD (C_SHIELD_ACTIVE) sicher ausführen.', { allowedChassis: ['engi'] }),
  A_RESUPPLY_ALLY: makeChip('A_RESUPPLY_ALLY', 'AKTION', 1, '[P1]', 0, '+100% Reserve, 2s (1s Turbo); Mule', 'Munitioniert verbündete Einheit voll auf.', 'Mit pendulumMode=true sicher zwischen Front & Basis pendeln.', { allowedChassis: ['mule'] }),
  A_TAUNT: makeChip('A_TAUNT', 'AKTION', 1, 'Scrap 100', 100, '5s Aggro-Zug', 'Zieht Gegner-Fokus auf sich.', 'Nur auf gepanzerten Bots (Aegis, Juggernaut) nutzen.'),
  A_PLACE_MINE: makeChip('A_PLACE_MINE', 'AKTION', 1, 'Scrap 100', 100, 'mine_dog-only (3 Bauch-Minen)', 'Setzt eine mitgeführte Bauch-Mine ab.', 'Hund kehrt nach 3 Minen automatisch zum Resupply zurück.', { allowedChassis: ['mine_dog'] }),
  A_OVERLOAD: makeChip('A_OVERLOAD', 'AKTION', 3, 'Kit 450', 450, 'Juggernaut-only; 1.5s Warnung, 120 DMG, 6m', 'Zündet Reaktor-Sprengung (Bot -> Repair-Bay).', 'Reißt BREACH_WALL, LOW_WALL und GATE sofort ein.', { allowedChassis: ['juggernaut'] }),
  A_SMOKE_COVER: makeChip('A_SMOKE_COVER', 'AKTION', 1, 'Scrap 120', 120, 'SMOKE_GRENADE/APC-Rauch', 'Wirft Rauch zwischen sich und Hauptfeind.', 'Hilft Mule-Bot & Engi beim Überqueren langer Achsen.'),
  A_TOW_OR_ESCORT: makeChip('A_TOW_OR_ESCORT', 'AKTION', 1, 'Scrap 180', 180, '3m Abstand; <80% HP -> A_HEAL', 'Eskortiert Panzer/Juggernaut & heilt automatisch.', 'Kern-Chip für den Techniker (Engi) im Panzer-Verband.'),
  A_DOME_SHIELD: makeChip('A_DOME_SHIELD', 'AKTION', 2, 'Scrap 180', 180, 'Wirft DOME_SHIELD (r=4m)', 'Stellt beidseitige Schutz-Kuppel auf.', 'Ideal bei S_SUPPRESSED oder C_ALLY_DOWN.'),
  A_BURROW: makeChip('A_BURROW', 'AKTION', 2, 'Scrap 180', 180, 'mole_sapper-only; 18s CD, 18m/26m', 'Gräbt unter Mauern, Kuppeln & Minen hindurch.', 'Achte auf SEISMIC_THUMPER & tiefe Gräben.', { allowedChassis: ['mole_sapper'] }),
  A_PLANT_C4: makeChip('A_PLANT_C4', 'AKTION', 2, 'Scrap 180', 180, 'mole_sapper-only; 5s, 180/110 DMG', 'Heftet Zeitzünder-C4 an Panzer/Turm/Mauer.', 'Taucht danach sofort wieder ab, falls CD frei ist.', { allowedChassis: ['mole_sapper'] }),
  A_BURROW_MINE: makeChip('A_BURROW_MINE', 'AKTION', 1, 'Scrap 120', 120, 'mole_sapper-only; GLUE/PROX', 'Legt beim Auftauchen Hinterhalt-Mine ab.', 'Bremst verfolgende Verteidiger im Rücken aus.', { allowedChassis: ['mole_sapper'] }),
  A_SAPPER_DETONATE: makeChip('A_SAPPER_DETONATE', 'AKTION', 1, 'Scrap 120', 120, 'mole_sapper-only; 5m, 160 DMG', 'Notfall-Selbstsprengung bei Abfang.', 'Kopple mit C_HP_BELOW 25% für maximalen Schaden.', { allowedChassis: ['mole_sapper'] }),
  A_GROUND_SLAM: makeChip('A_GROUND_SLAM', 'AKTION', 1, 'Scrap 150', 150, 'juggernaut/siege_tank; 12s CD, 6m, 45 DMG, 4m KB', 'Bodenschlag gegen nahe Tunnelbohrer.', 'Mit C_UNDERGROUND_NEAR perfekt automatisierbar.', { allowedChassis: ['juggernaut', 'siege_tank'] }),
  A_RECOVER_CORE: makeChip('A_RECOVER_CORE', 'AKTION', 1, 'Scrap 120', 120, 'engi/mule; 25m Scan, 3s Bergung', 'Birgt Speicherkern gefallener Veteranen (Rang>=1).', 'Zündet vorher automatisch Rauch, falls verfügbar.', { allowedChassis: ['engi', 'mule'] }),
  A_TOW_ALLY: makeChip('A_TOW_ALLY', 'AKTION', 1, 'Scrap 120', 120, 'light_apc/siege_tank/mule; <15% HP in 25m', 'Klinkt Abschleppseil ein & zieht in Deckung.', 'Rettet teure Panzer vor dem Totalverlust.', { allowedChassis: ['light_apc', 'siege_tank', 'mule'] }),

  // --- 5.3 BEDINGUNG (15) ---
  C_HP_BELOW: makeChip('C_HP_BELOW', 'BEDINGUNG', 1, '[P1]', 0, '20/40/60% (auch 25/30%)', 'Wahr unter eingestellter HP-Schwelle.', 'Prio-5-Anker für Rückzug, Naniten oder Overload.'),
  C_HP_ABOVE: makeChip('C_HP_ABOVE', 'BEDINGUNG', 1, 'Scrap 100', 100, '40/60/80%', 'Wahr über eingestellter HP-Schwelle.', 'Sperrt riskante Sturm-Aktionen bei Verletzung.'),
  C_NO_LOS: makeChip('C_NO_LOS', 'BEDINGUNG', 1, 'Scrap 100', 100, '—', 'Wahr ohne Sichtlinie zum Ziel.', 'Standard-Trigger für A_FLANK oder A_MORTAR.'),
  C_HAS_LOS: makeChip('C_HAS_LOS', 'BEDINGUNG', 1, '[P1]', 0, '—', 'Wahr bei freier Sichtlinie.', 'Spart Munition, verhindert Wand-Dauerfeuer.'),
  C_ENEMY_NEAR: makeChip('C_ENEMY_NEAR', 'BEDINGUNG', 1, '[P1]', 0, '5/10/15m', 'Wahr wenn Gegner im Nahbereich.', 'Gut für A_GROUND_SLAM oder A_RETREAT.'),
  C_NO_ENEMY: makeChip('C_NO_ENEMY', 'BEDINGUNG', 1, 'Scrap 100', 100, '10/20m', 'Wahr wenn Umgebung feindfrei ist.', 'Optimal für sicheres A_HEAL oder A_RESUPPLY_ALLY.'),
  C_AMMO_LOW: makeChip('C_AMMO_LOW', 'BEDINGUNG', 1, '[P1]', 0, '25/50%', 'Wahr bei knapper Munition.', 'Löst F_REQUEST(Ammo) oder F_REQUEST_SUPPLY aus.'),
  C_AMMO_EMPTY: makeChip('C_AMMO_EMPTY', 'BEDINGUNG', 0, '[P1]', 0, '0 Schuss', 'Wahr bei komplett leerer Munition.', 'Kostenlos — sollte in jedem Bot auf Prio 5 liegen.'),
  C_TARGET_MARKED: makeChip('C_TARGET_MARKED', 'BEDINGUNG', 1, 'Scrap 100', 100, 'Durch Scout/Spotter/AWACS', 'Wahr wenn Ziel teamweit markiert ist.', 'Aktiviert Overclock-Synergie auf Ghost & Mortar.'),
  C_ALLY_DOWN: makeChip('C_ALLY_DOWN', 'BEDINGUNG', 1, 'Scrap 100', 100, 'Team-Verlust erkannt', 'Wahr sobald Verbündeter ausfällt.', 'Perfekt für A_DOME_SHIELD oder A_RECOVER_CORE.'),
  C_IN_COVER: makeChip('C_IN_COVER', 'BEDINGUNG', 1, 'Scrap 100', 100, 'Hinter LOW_WALL/Wrack', 'Wahr wenn Bot gedeckt steht.', 'Ermöglicht A_PEEK statt blindem Vorlaufen.'),
  C_UNDER_FIRE: makeChip('C_UNDER_FIRE', 'BEDINGUNG', 1, 'Scrap 100', 100, 'Treffer in letzten 2.0s', 'Wahr unter akutem Beschuss.', 'Triggert A_COVER, A_SHIELD oder Alarm-Sprung.'),
  C_SHIELD_ACTIVE: makeChip('C_SHIELD_ACTIVE', 'BEDINGUNG', 1, 'Scrap 120', 120, 'Eigenes Schild/DOME_SHIELD <4m', 'Wahr innerhalb aktivem Schutzschild.', 'Ermöglicht sicheres Heilen unter Kuppelfeuer.'),
  C_LOW_VISIBILITY: makeChip('C_LOW_VISIBILITY', 'BEDINGUNG', 1, 'Scrap 120', 120, 'effectiveSightRange < 25m', 'Wahr bei Nacht, Nebel, Sand-/Schneesturm.', 'Löst automatisch FLARE_GRENADE aus.'),
  C_UNDERGROUND_NEAR: makeChip('C_UNDERGROUND_NEAR', 'BEDINGUNG', 1, 'Scrap 120', 120, 'Grabender MOLE_SAPPER nahe', 'Wahr bei seismischer Tunnel-Aktivität.', 'Pflicht-Tag für A_GROUND_SLAM bei Panzern.'),

  // --- 5.4 FUNK (6) ---
  F_REPORT: makeChip('F_REPORT', 'FUNK', 1, 'Scrap 100', 100, 'Feindkontakt/Position/HP kritisch', 'Meldet Status ans eigene Squad.', 'Verbessert Team-Wahrnehmung im Leitposten.'),
  F_REQUEST: makeChip('F_REQUEST', 'FUNK', 2, 'Scrap 120', 120, 'Deckung/Feuer/Ammo/Reparatur (1x/10s)', 'Fordert gezielte Team-Hilfe an.', 'Triggert Pendel-Logistik bei Mule/Engi.'),
  F_MARK: makeChip('F_MARK', 'FUNK', 1, 'Scrap 100', 100, '10s (Scout 5s Basis; Spotter auto)', 'Markiert Ziel teamweit auf Minimap.', 'Pflicht für Sniper-, Mortar- & Minen-Hund-Synergien.'),
  F_SYNC: makeChip('F_SYNC', 'FUNK', 2, 'Scrap 120', 120, 'Warte auf Freund in 10m', 'Synchronisiert Vorstöße zweier Bots.', 'Verhindert einsame Selbstmord-Läufe von Scouts.'),
  F_DISTRESS_BEACON: makeChip('F_DISTRESS_BEACON', 'FUNK', 1, 'Scrap 180', 180, 'Notruf an Mule/Engi + HUD-Alarm', 'Sendet priorisierten Notruf + Alarm-Sprung.', 'Ideal auf teuren Panzern und 3-Sterne-Aces.'),
  F_REQUEST_SUPPLY: makeChip('F_REQUEST_SUPPLY', 'FUNK', 1, 'Scrap 120', 120, 'Bei <20% Ammo/HP Rauch-Signal', 'Fordert Auto-CARGO_DRONE-Luftpost an.', 'Nur sinnvoll bei gekaufter Luftpost-Charge.'),
});

export const CHIP_IDS = Object.freeze(Object.keys(CHIP_CATALOG));

export const CHIP_COSTS = Object.freeze(
  Object.fromEntries(CHIP_IDS.map((id) => [id, CHIP_CATALOG[id].points])),
);

export const OVERCLOCK_SYNERGIES = Object.freeze({
  licenseScrap: 300,
  specializationBonus: 0.1,
  synergies: Object.freeze({
    ghost: Object.freeze({ chips: Object.freeze(['S_OPTIMAL_RANGE', 'C_TARGET_MARKED', 'A_FIRE']), effect: '+10% Krit' }),
    engi: Object.freeze({ chips: Object.freeze(['S_ALLY', 'C_SHIELD_ACTIVE', 'A_HEAL']), effect: '+10% Repair-Speed' }),
    hunter: Object.freeze({ chips: Object.freeze(['S_COVER', 'C_IN_COVER', 'A_PEEK']), effect: '+10% Reload' }),
    mole_sapper: Object.freeze({ chips: Object.freeze(['A_BURROW', 'A_PLANT_C4']), effect: 'Tunnel-Range 18m -> 26m' }),
  }),
});

function makeDefaultChipEntry(priority, chip, { sensors = [], conditions = [], condParams = {}, params = {} } = {}) {
  return Object.freeze({
    priority,
    chip,
    sensors: Object.freeze([...sensors]),
    conditions: Object.freeze([...conditions]),
    condParams: Object.freeze(
      Object.fromEntries(Object.entries(condParams).map(([k, v]) => [k, Object.freeze({ ...v })])),
    ),
    params: Object.freeze({ ...params }),
  });
}

export const DEFAULT_CHIP_CONFIGS = Object.freeze({
  scout: Object.freeze([
    makeDefaultChipEntry(5, 'A_RETREAT', { conditions: ['C_HP_BELOW'], condParams: { C_HP_BELOW: { thresholdPct: 30 } } }),
    makeDefaultChipEntry(4, 'F_MARK', { sensors: ['S_RADAR'], conditions: ['C_ENEMY_NEAR'], condParams: { C_ENEMY_NEAR: { rangeM: 15 } } }),
    makeDefaultChipEntry(3, 'A_FLANK', { conditions: ['C_NO_LOS', 'C_ENEMY_NEAR'], condParams: { C_ENEMY_NEAR: { rangeM: 15 } } }),
    makeDefaultChipEntry(2, 'A_FIRE', { sensors: ['S_SOUND'], conditions: ['C_HAS_LOS'] }),
    makeDefaultChipEntry(1, 'A_MOVE', { sensors: ['S_OBJECTIVE'] }),
  ]),
  hunter: Object.freeze([
    makeDefaultChipEntry(5, 'A_RETREAT', { conditions: ['C_HP_BELOW'], condParams: { C_HP_BELOW: { thresholdPct: 30 } } }),
    makeDefaultChipEntry(4, 'A_PEEK', { sensors: ['S_COVER'], conditions: ['C_UNDER_FIRE'] }),
    makeDefaultChipEntry(3, 'A_FIRE', { sensors: ['S_OPTIMAL_RANGE'], conditions: ['C_HAS_LOS'] }),
    makeDefaultChipEntry(2, 'A_MOVE', { sensors: ['S_COVER'], conditions: ['C_NO_LOS'] }),
    makeDefaultChipEntry(1, 'A_MOVE', { sensors: ['S_OBJECTIVE'] }),
  ]),
  aegis: Object.freeze([
    makeDefaultChipEntry(5, 'A_RETREAT', { conditions: ['C_HP_BELOW'], condParams: { C_HP_BELOW: { thresholdPct: 25 } } }),
    makeDefaultChipEntry(4, 'A_SHIELD', { conditions: ['C_UNDER_FIRE'] }),
    makeDefaultChipEntry(3, 'A_TAUNT', { conditions: ['C_ENEMY_NEAR'], condParams: { C_ENEMY_NEAR: { rangeM: 12 } } }),
    makeDefaultChipEntry(2, 'A_FIRE', { sensors: ['S_COVER'], conditions: ['C_HAS_LOS'] }),
    makeDefaultChipEntry(1, 'A_MOVE', { sensors: ['S_OBJECTIVE'] }),
  ]),
  mule: Object.freeze([
    makeDefaultChipEntry(5, 'A_RETREAT', { conditions: ['C_HP_BELOW'], condParams: { C_HP_BELOW: { thresholdPct: 35 } } }),
    makeDefaultChipEntry(4, 'A_RESUPPLY_ALLY', { sensors: ['S_ALLY'], conditions: ['C_NO_ENEMY'] }),
    makeDefaultChipEntry(3, 'A_RECOVER_CORE', { sensors: ['S_OBJECTIVE'], conditions: ['C_ALLY_DOWN'] }),
    makeDefaultChipEntry(2, 'F_REQUEST', { sensors: ['S_ALLY'], conditions: ['C_AMMO_LOW'] }),
    makeDefaultChipEntry(1, 'A_MOVE', { sensors: ['S_OBJECTIVE'] }),
  ]),
  mortar: Object.freeze([
    makeDefaultChipEntry(5, 'A_RETREAT', { conditions: ['C_ENEMY_NEAR'], condParams: { C_ENEMY_NEAR: { rangeM: 10 } } }),
    makeDefaultChipEntry(4, 'A_RETREAT', { conditions: ['C_HP_BELOW'], condParams: { C_HP_BELOW: { thresholdPct: 30 } } }),
    makeDefaultChipEntry(3, 'A_FIRE', { conditions: ['C_TARGET_MARKED'] }),
    makeDefaultChipEntry(2, 'A_FIRE', { sensors: ['S_OBJECTIVE'], conditions: ['C_NO_LOS'] }),
    makeDefaultChipEntry(1, 'A_MOVE', { sensors: ['S_OPTIMAL_RANGE'] }),
  ]),
  mine_dog: Object.freeze([
    makeDefaultChipEntry(5, 'A_RETREAT', { conditions: ['C_HP_BELOW'], condParams: { C_HP_BELOW: { thresholdPct: 30 } } }),
    makeDefaultChipEntry(4, 'A_RETREAT', { conditions: ['C_ENEMY_NEAR'], condParams: { C_ENEMY_NEAR: { rangeM: 8 } } }),
    makeDefaultChipEntry(3, 'A_PLACE_MINE', { sensors: ['S_CHOKEPOINT'], conditions: ['C_NO_ENEMY'] }),
    makeDefaultChipEntry(2, 'A_MOVE', { sensors: ['S_SOUND'], conditions: ['C_ENEMY_NEAR'], condParams: { C_ENEMY_NEAR: { rangeM: 20 } } }),
    makeDefaultChipEntry(1, 'A_MOVE', { sensors: ['S_OBJECTIVE'] }),
  ]),
  engi: Object.freeze([
    makeDefaultChipEntry(5, 'A_RETREAT', { conditions: ['C_HP_BELOW'], condParams: { C_HP_BELOW: { thresholdPct: 30 } } }),
    makeDefaultChipEntry(4, 'A_HEAL', { sensors: ['S_ALLY'], conditions: ['C_NO_ENEMY'] }),
    makeDefaultChipEntry(3, 'A_RECOVER_CORE', { sensors: ['S_OBJECTIVE'], conditions: ['C_ALLY_DOWN'] }),
    makeDefaultChipEntry(2, 'A_TOW_OR_ESCORT', { sensors: ['S_ALLY'], conditions: ['C_HP_ABOVE'], condParams: { C_HP_ABOVE: { thresholdPct: 40 } } }),
    makeDefaultChipEntry(1, 'A_MOVE', { sensors: ['S_OBJECTIVE'] }),
  ]),
  leech: Object.freeze([
    makeDefaultChipEntry(5, 'A_RETREAT', { conditions: ['C_HP_BELOW'], condParams: { C_HP_BELOW: { thresholdPct: 30 } } }),
    makeDefaultChipEntry(4, 'A_COVER', { sensors: ['S_SUPPRESSED'], conditions: ['C_UNDER_FIRE', 'C_NO_LOS'] }),
    makeDefaultChipEntry(3, 'A_FIRE', { conditions: ['C_ENEMY_NEAR'], condParams: { C_ENEMY_NEAR: { rangeM: 12 } } }),
    makeDefaultChipEntry(2, 'A_FIRE', { sensors: ['S_THREAT'], conditions: ['C_HAS_LOS'] }),
    makeDefaultChipEntry(1, 'A_MOVE', { sensors: ['S_OBJECTIVE'] }),
  ]),
  spotter_drone: Object.freeze([
    makeDefaultChipEntry(5, 'A_RETREAT', { conditions: ['C_HP_BELOW'], condParams: { C_HP_BELOW: { thresholdPct: 35 } } }),
    makeDefaultChipEntry(4, 'A_RETREAT', { conditions: ['C_ENEMY_NEAR'], condParams: { C_ENEMY_NEAR: { rangeM: 12 } } }),
    makeDefaultChipEntry(3, 'F_MARK', { sensors: ['S_RADAR'], conditions: ['C_HAS_LOS'] }),
    makeDefaultChipEntry(2, 'A_MOVE', { sensors: ['S_DANGER_ZONE'], conditions: ['C_NO_LOS'] }),
    makeDefaultChipEntry(1, 'A_MOVE', { sensors: ['S_OBJECTIVE'] }),
  ]),
  interceptor_drone: Object.freeze([
    makeDefaultChipEntry(5, 'A_RETREAT', { conditions: ['C_HP_BELOW'], condParams: { C_HP_BELOW: { thresholdPct: 30 } } }),
    makeDefaultChipEntry(4, 'A_FIRE', { conditions: ['C_ENEMY_NEAR'], condParams: { C_ENEMY_NEAR: { rangeM: 15 } } }),
    makeDefaultChipEntry(3, 'A_FIRE', { sensors: ['S_CROWD_COUNT'], conditions: ['C_HAS_LOS'] }),
    makeDefaultChipEntry(2, 'A_FIRE', { sensors: ['S_THREAT'], conditions: ['C_HAS_LOS'] }),
    makeDefaultChipEntry(1, 'A_MOVE', { sensors: ['S_OBJECTIVE'] }),
  ]),
  ghost: Object.freeze([
    makeDefaultChipEntry(5, 'A_RETREAT', { conditions: ['C_HP_BELOW'], condParams: { C_HP_BELOW: { thresholdPct: 30 } } }),
    makeDefaultChipEntry(4, 'A_RETREAT', { conditions: ['C_ENEMY_NEAR'], condParams: { C_ENEMY_NEAR: { rangeM: 10 } } }),
    makeDefaultChipEntry(3, 'A_FIRE', { sensors: ['S_OPTIMAL_RANGE'], conditions: ['C_TARGET_MARKED'] }),
    makeDefaultChipEntry(2, 'A_FIRE', { sensors: ['S_OPTIMAL_RANGE'], conditions: ['C_HAS_LOS'] }),
    makeDefaultChipEntry(1, 'A_MOVE', { sensors: ['S_COVER'] }),
  ]),
  awacs_rover: Object.freeze([
    makeDefaultChipEntry(5, 'A_RETREAT', { conditions: ['C_HP_BELOW'], condParams: { C_HP_BELOW: { thresholdPct: 35 } } }),
    makeDefaultChipEntry(4, 'A_RETREAT', { conditions: ['C_ENEMY_NEAR'], condParams: { C_ENEMY_NEAR: { rangeM: 12 } } }),
    makeDefaultChipEntry(3, 'F_MARK', { sensors: ['S_RADAR'], conditions: ['C_NO_ENEMY'] }),
    makeDefaultChipEntry(2, 'A_FIRE', { sensors: ['S_THREAT'], conditions: ['C_HAS_LOS'] }),
    makeDefaultChipEntry(1, 'A_MOVE', { sensors: ['S_OBJECTIVE'] }),
  ]),
  juggernaut: Object.freeze([
    makeDefaultChipEntry(5, 'A_OVERLOAD', { conditions: ['C_HP_BELOW'], condParams: { C_HP_BELOW: { thresholdPct: 20 } } }),
    makeDefaultChipEntry(4, 'A_RETREAT', { conditions: ['C_HP_BELOW'], condParams: { C_HP_BELOW: { thresholdPct: 40 } } }),
    makeDefaultChipEntry(3, 'A_GROUND_SLAM', { conditions: ['C_UNDERGROUND_NEAR'] }),
    makeDefaultChipEntry(2, 'A_FIRE', { sensors: ['S_COVER'], conditions: ['C_HAS_LOS'] }),
    makeDefaultChipEntry(1, 'A_MOVE', { sensors: ['S_OBJECTIVE'] }),
  ]),
  heavy_mortar_walker: Object.freeze([
    makeDefaultChipEntry(5, 'A_RETREAT', { conditions: ['C_HP_BELOW'], condParams: { C_HP_BELOW: { thresholdPct: 30 } } }),
    makeDefaultChipEntry(4, 'A_RETREAT', { conditions: ['C_ENEMY_NEAR'], condParams: { C_ENEMY_NEAR: { rangeM: 10 } } }),
    makeDefaultChipEntry(3, 'A_FIRE', { conditions: ['C_TARGET_MARKED'] }),
    makeDefaultChipEntry(2, 'A_FIRE', { sensors: ['S_OBJECTIVE'], conditions: ['C_NO_LOS'] }),
    makeDefaultChipEntry(1, 'A_MOVE', { sensors: ['S_OPTIMAL_RANGE'] }),
  ]),
  light_apc: Object.freeze([
    makeDefaultChipEntry(5, 'A_RETREAT', { conditions: ['C_HP_BELOW'], condParams: { C_HP_BELOW: { thresholdPct: 30 } } }),
    makeDefaultChipEntry(4, 'A_SMOKE_COVER', { conditions: ['C_UNDER_FIRE'] }),
    makeDefaultChipEntry(3, 'A_TOW_ALLY', { sensors: ['S_ALLY'], conditions: ['C_ALLY_DOWN'] }),
    makeDefaultChipEntry(2, 'A_FIRE', { conditions: ['C_ENEMY_NEAR'], condParams: { C_ENEMY_NEAR: { rangeM: 18 } } }),
    makeDefaultChipEntry(1, 'A_MOVE', { sensors: ['S_OBJECTIVE'] }),
  ]),
  siege_tank: Object.freeze([
    makeDefaultChipEntry(5, 'A_RETREAT', { conditions: ['C_HP_BELOW'], condParams: { C_HP_BELOW: { thresholdPct: 25 } } }),
    makeDefaultChipEntry(4, 'A_GROUND_SLAM', { conditions: ['C_UNDERGROUND_NEAR'] }),
    makeDefaultChipEntry(3, 'A_TOW_ALLY', { sensors: ['S_ALLY'], conditions: ['C_NO_ENEMY'] }),
    makeDefaultChipEntry(2, 'A_FIRE', { sensors: ['S_OBJECTIVE'], conditions: ['C_HAS_LOS'] }),
    makeDefaultChipEntry(1, 'A_MOVE', { sensors: ['S_OBJECTIVE'] }),
  ]),
  mole_sapper: Object.freeze([
    makeDefaultChipEntry(5, 'A_SAPPER_DETONATE', { conditions: ['C_HP_BELOW'], condParams: { C_HP_BELOW: { thresholdPct: 25 } } }),
    makeDefaultChipEntry(4, 'A_RETREAT', { conditions: ['C_HP_BELOW'], condParams: { C_HP_BELOW: { thresholdPct: 40 } } }),
    makeDefaultChipEntry(3, 'A_BURROW_MINE', { conditions: ['C_UNDERGROUND_NEAR'] }),
    makeDefaultChipEntry(2, 'A_BURROW', { sensors: ['S_OBJECTIVE'], conditions: ['C_NO_LOS'] }),
    makeDefaultChipEntry(1, 'A_PLANT_C4', { sensors: ['S_OBJECTIVE'] }),
  ]),
});

export function getDefaultChipStack(botType) {
  const config = DEFAULT_CHIP_CONFIGS[botType];
  if (!Array.isArray(config)) {
    console.warn(`[DEFAULT_CHIP_CONFIGS] Unknown botType "${botType}", falling back to empty chip stack.`);
    return [];
  }
  const stack = [];
  for (const entry of config) {
    for (const sensorId of entry.sensors ?? []) {
      stack.push({
        chipId: sensorId,
        prio: entry.priority,
        params: {},
        conditions: [],
        condParams: {},
        isAceReserve: false,
        disabled: false,
      });
    }
    stack.push({
      chipId: entry.chip,
      prio: entry.priority,
      params: { ...(entry.params ?? {}) },
      conditions: [...(entry.conditions ?? [])],
      condParams: Object.fromEntries(
        Object.entries(entry.condParams ?? {}).map(([k, v]) => [k, { ...v }]),
      ),
      isAceReserve: false,
      disabled: false,
    });
  }
  return stack;
}

export const ENV_REFLEX_MODES = Object.freeze({
  AUTO_TACTICAL: Object.freeze({ id: 'AUTO_TACTICAL', chipCost: 0, label: 'Auto-Taktisch' }),
  AGGRESSIVE_LIGHTS: Object.freeze({ id: 'AGGRESSIVE_LIGHTS', chipCost: 0, label: 'Scheinwerfer immer an' }),
  STEALTH_DARK: Object.freeze({ id: 'STEALTH_DARK', chipCost: 0, label: 'Nachts immer aus' }),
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

export const SECTOR_BUDGET_CONFIG = Object.freeze({
  budget60x60: 25,
  budget100x100: 60,
  maxTrapShare: 0.4,
  noMansLandRange: Object.freeze([12, 16]),
  minPaths: 2,
  minWidePathMeters: 3.0,
});

export const SECTOR_UNLOCKS = Object.freeze({
  START: Object.freeze({ LOW_WALL: 1, HIGH_WALL: 3, MINE_PROX: 2 }),
  T1: Object.freeze({ BUSH: 1, MINE_GLUE: 2, ALARM: 2 }),
  T2: Object.freeze({ EMBRASURE: 2, MINE_ACID: 3, TIMING_LASER: 3 }),
  T3: Object.freeze({ SWITCH_GATE: 4, CHARGE_PAD: 3, WEATHERPROOF_MINE_MOD: 0.1 }),
});

export const NEUTRAL_OBJECTS_CONFIG = Object.freeze({
  AUTO_TURRET: Object.freeze({ hp: 180, weapons: Object.freeze(['BURST_RIFLE', 'MG']), arcDeg: 360 }),
  ROGUE_TANK: Object.freeze({ hackable: false, chassisPool: Object.freeze(['light_apc', 'siege_tank']) }),
  EMP_PYLON: Object.freeze({ cooldownSec: 20, radius: 10 }),
  TILE_JAMMER: Object.freeze({ hp: 120, droneBlockRadius: 10, maxPerSector: 2 }),
});

export const WRECK_DECAY_CONFIG = Object.freeze({
  small: Object.freeze({ debrisCountRange: Object.freeze([4, 6]), fallSec: 1.5, sinkAfterSec: 8.0 }),
  heavy: Object.freeze({
    cookOffEndSec: 2.0,
    highAmmoThreshold: 0.6,
    highAmmoBonus: 0.5,
    burnEndSec: 60.0,
    fireDurationSec: 15.0,
    sinkAfterSec: 60.0,
  }),
});

// =============================================================================
// 8. ENVIRONMENT, WEATHER, AIR EVENTS & GROUND EVENTS (01_SPEC §9)
// =============================================================================

export const TIME_OF_DAY_CONFIG = Object.freeze({
  MORNING: Object.freeze({ startHour: 5.0, endHour: 7.5, mistEndHour: 8.0, sightPenalty: 0.2 }),
  DAY: Object.freeze({ startHour: 7.5, endHour: 17.5, sightMultiplier: 1.0, solarTrickleBonus: 0.1 }),
  EVENING: Object.freeze({ startHour: 17.5, endHour: 20.0, againstSunPenalty: 0.15 }),
  NIGHT: Object.freeze({
    startHour: 20.0,
    endHour: 5.0,
    sightPenalty: 0.4,
    headlightSight: 25,
    headlightVisibleAt: 60,
    stealthSight: 10,
  }),
});

export const TIME_FLOW_PRESETS = Object.freeze({
  STATIC: 0,
  REALTIME: 1,
  TACTICAL_CYCLE: 60,
  EXPEDITION_CYCLE: 96,
  TIMELAPSE_10MIN: 144,
  TIMELAPSE_60MIN: 24,
});

export const SEASONS_CONFIG = Object.freeze({
  SUMMER: Object.freeze({ id: 'SUMMER', traction: 1.0, particles: 'dust' }),
  AUTUMN: Object.freeze({ id: 'AUTUMN', traction: 1.0, particles: 'leaves', extraRain: true }),
  WINTER: Object.freeze({ id: 'WINTER', iceCoverageRatio: 0.25, particles: 'snow' }),
  INDUSTRIAL: Object.freeze({ id: 'INDUSTRIAL', traction: 1.0, isDefault: true }),
});

export const EXTREME_WEATHER_CONFIG = Object.freeze({
  RAIN_LIGHT: Object.freeze({
    id: 'RAIN_LIGHT',
    warningSec: 15,
    sightPenalty: 0.15,
    flamethrowerPenalty: 0.2,
    shortDesc: 'Leichter Regen reduziert Sicht und Flammenwirkung.',
    proTip: 'Vermeide offene Flammenwerfer-Duelle bei Nässe.',
  }),
  RAIN_HEAVY: Object.freeze({
    id: 'RAIN_HEAVY',
    mudSpeedMultiplier: 0.65,
    acidNeutralizeSec: 2.0,
    mineDudChance: 0.2,
    mineDudChanceModded: 0.1,
    mineDudCheckIntervalSec: 10,
    shieldDurationPenalty: 0.2,
    empChainSec: 1.5,
    empChainRadius: 3.0,
    empChainMaxTargets: 2,
    shortDesc: 'Starkregen erzeugt Matsch, Blindgänger und EMP-Kettenblitze.',
    proTip: 'ROLLING_MINE bleibt regen-immun; EMP gewinnt stark an Wert.',
  }),
  DENSE_FOG: Object.freeze({
    id: 'DENSE_FOG',
    sightRange: Object.freeze([15, 30]),
    spotterPenaltyReduction: 0.2,
    shortDesc: 'Dichter FogExp2-Nebel',
    proTip: 'AWACS-Rover & S_SOUND schalten ihn faktisch aus.',
  }),
  SANDSTORM: Object.freeze({
    id: 'SANDSTORM',
    sightRange: Object.freeze([12, 18]),
    spotterSpeedPenalty: 0.15,
    shortDesc: 'Orange-gelber Sandsturm mit starker Sichtbegrenzung.',
    proTip: 'Ghost braucht F_MARK; Nahkämpfer dominieren.',
  }),
  BLIZZARD: Object.freeze({
    id: 'BLIZZARD',
    season: 'WINTER',
    sightRange: 18,
    fireRatePenalty: 0.15,
    shortDesc: 'Schneesturm mit Eisausbreitung und langsamerer Feuerrate.',
    proTip: 'FLAMETHROWER oder CHARGE_PAD brechen Vereisung.',
  }),
  ION_STORM: Object.freeze({
    id: 'ION_STORM',
    commandEnergyCostPenalty: 0.25,
    radarRangePenalty: 0.3,
    shieldRegenBonus: 0.15,
    shortDesc: 'Ionisiertes Gewitter stört Funk und beschleunigt Energieschilde.',
    proTip: 'Spart teure Overrides und spielt schildlastig.',
  }),
});

export const AIR_EVENTS_CONFIG = Object.freeze({
  warningSoundSec: 6.0,
  warningCircleSec: 2.0,
  events: Object.freeze({
    SUPPLY_DROP: Object.freeze({ id: 'SUPPLY_DROP', drops: Object.freeze(['AMMO_BOX', 'MEDKIT', 'UPLINK_BOOSTER']) }),
    AIRSTRIKE_RUN: Object.freeze({ id: 'AIRSTRIKE_RUN', bombsRange: Object.freeze([4, 6]), damage: 50, destroys: Object.freeze(['LOW_WALL', 'BUSH']) }),
    EMP_BOMBING: Object.freeze({ id: 'EMP_BOMBING', radius: 15, disableSec: 5.0, damage: 0 }),
    FLARE_DROP: Object.freeze({ id: 'FLARE_DROP', radius: 25, durationSec: 15.0, clearsDarknessWeather: true }),
    ROGUE_REINFORCEMENT: Object.freeze({ id: 'ROGUE_REINFORCEMENT', faction: 'NEUTRAL_HOSTILE' }),
  }),
});

export const GROUND_EVENTS_CONFIG = Object.freeze({
  warningSec: 4.0,
  events: Object.freeze({
    EARTHQUAKE: Object.freeze({
      id: 'EARTHQUAKE',
      durationSec: 3.0,
      damagedLowWallDestroyRatio: 0.3,
      breachWallsOpenedRange: Object.freeze([1, 2]),
      triggersMineProx: true,
      shortDesc: 'Schweres Beben erschüttert Deckungen und Minenfelder.',
      proTip: 'Öffnet unverhoffte Panzer-Korridore.',
    }),
    THERMAL_VENT: Object.freeze({
      id: 'THERMAL_VENT',
      ventsRange: Object.freeze([2, 4]),
      radius: 6.0,
      durationSec: 15.0,
      coreRadius: 3.0,
      coreDps: 5,
      outerRing: 'SMOKE',
      shortDesc: 'Heiße Geysire mit Rauchring brechen aus dem Boden.',
      proTip: 'Treibt HALTEN-Stellungen aus Deckungen.',
    }),
    GROUND_SURGE: Object.freeze({
      id: 'GROUND_SURGE',
      radiusEnd: 45,
      durationSec: 4.0,
      turretDisableSec: 4.0,
      shortDesc: 'Expandierender EMP-Bodenring entlädt Schilde.',
      proTip: 'Timing für GO_A-Sturm nutzen.',
    }),
    SINKHOLE_MUD: Object.freeze({
      id: 'SINKHOLE_MUD',
      radius: 12,
      speedMultiplier: 0.55,
      durationSec: 25.0,
      shortDesc: 'Aufreißendes Schlammloch verlangsamt Fahrzeuge stark.',
      proTip: 'Bremst Panzerangriffe auf offenem Feld ab.',
    }),
  }),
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

// =============================================================================
// 10. GRAPHICS, COLORBLIND PALETTES, KEYBINDS, COMMS & PREFABS (01_SPEC §11)
// =============================================================================

export const GRAPHICS_PRESETS = Object.freeze({
  performance: Object.freeze({ id: 'performance', material: 'MeshLambertMaterial', textureSize: 128, shadows: false, bloom: false, anisotropy: 1, maxPixelRatio: 1.0, cullDist: 60, weatherPool: 'reduced' }),
  low: Object.freeze({ id: 'low', material: 'MeshLambertMaterial', textureSize: 128, shadows: false, bloom: false, anisotropy: 1, maxPixelRatio: 1.0, cullDist: 60, weatherPool: 'reduced' }),
  standard: Object.freeze({ id: 'standard', material: 'MeshLambertMaterial', textureSize: 128, shadows: false, bloom: false, anisotropy: 1, maxPixelRatio: 1.5, cullDist: 70, weatherPool: 'one_draw_call' }),
  high: Object.freeze({ id: 'high', material: 'MeshStandardMaterial', textureSize: 256, shadows: 'pooled_dynamic', bloom: false, anisotropy: 4, maxPixelRatio: 1.5, cullDist: 75, weatherPool: 'full' }),
  ultra: Object.freeze({ id: 'ultra', material: 'MeshStandardMaterial', textureSize: 512, shadows: 'PCFSoftShadowMap', bloom: true, anisotropy: 8, maxPixelRatio: 2.0, cullDist: 95, weatherPool: 'full' }),
});

export const UI_THEME_COLORS = Object.freeze({
  bg: '#0D1117',
  panel: '#161B22',
  border: '#30363D',
  mark: '#FFD600',
  neutral: '#FF9100',
});

export const MINIMAP_SHAPES = Object.freeze({
  ALLY: 'circle',
  ENEMY_1: 'triangle',
  ENEMY_2: 'diamond',
});

export const COLORBLIND_PALETTES = Object.freeze({
  STANDARD: Object.freeze({
    TEAM_BLUE: '#2979FF',
    TEAM_RED: '#FF3D00',
    TEAM_GOLD: '#FFD600',
    DOME_ALLY: '#00E5FF',
    DOME_ENEMY: '#FF5252',
  }),
  DEUTERANOPIA: Object.freeze({
    TEAM_BLUE: '#0072B2',
    TEAM_RED: '#E69F00',
    TEAM_GOLD: '#CC79A7',
    DOME_ALLY: '#56B4E9',
    DOME_ENEMY: '#D55E00',
  }),
  PROTANOPIA: Object.freeze({
    TEAM_BLUE: '#0072B2',
    TEAM_RED: '#F0E442',
    TEAM_GOLD: '#56B4E9',
    DOME_ALLY: '#009E73',
    DOME_ENEMY: '#E69F00',
  }),
  TRITANOPIA: Object.freeze({
    TEAM_BLUE: '#009E73',
    TEAM_RED: '#D55E00',
    TEAM_GOLD: '#CC79A7',
    DOME_ALLY: '#56B4E9',
    DOME_ENEMY: '#FF3D00',
  }),
});

export const KEYBIND_CONTEXTS = Object.freeze([
  'GLOBAL',
  'EGO',
  'DRONE',
  'TAB_VISOR',
  'REBOOT',
  'SPECTATOR',
  'EDITOR',
]);

export const RESERVED_GLOBAL_KEYS = Object.freeze([
  'Escape',
  'Tab',
  'F1',
  'Shift+F1',
  'F2',
]);

export const DEFAULT_KEYBINDS_TABLE = Object.freeze({
  MOVE_FORWARD: Object.freeze({ primary: 'KeyW', secondary: null, contexts: Object.freeze(['EGO']) }),
  MOVE_BACKWARD: Object.freeze({ primary: 'KeyS', secondary: null, contexts: Object.freeze(['EGO']) }),
  MOVE_LEFT: Object.freeze({ primary: 'KeyA', secondary: null, contexts: Object.freeze(['EGO']) }),
  MOVE_RIGHT: Object.freeze({ primary: 'KeyD', secondary: null, contexts: Object.freeze(['EGO']) }),
  SPRINT: Object.freeze({ primary: 'ShiftLeft', secondary: null, contexts: Object.freeze(['EGO']) }),
  CROUCH: Object.freeze({ primary: 'ControlLeft', secondary: null, contexts: Object.freeze(['EGO']) }),
  JUMP: Object.freeze({ primary: 'Space', secondary: null, contexts: Object.freeze(['EGO']) }),
  FIRE: Object.freeze({ primary: 'MouseLeft', secondary: null, contexts: Object.freeze(['EGO']) }),
  ADS: Object.freeze({ primary: 'MouseRight', secondary: null, contexts: Object.freeze(['EGO']) }),
  RELOAD: Object.freeze({ primary: 'KeyR', secondary: null, contexts: Object.freeze(['EGO']) }),
  INTERACT: Object.freeze({ primary: 'KeyE', secondary: null, contexts: Object.freeze(['EGO']) }),
  POSSESSION_UPLINK: Object.freeze({ primary: 'KeyJ', secondary: null, contexts: Object.freeze(['EGO', 'DRONE']) }),
  CMD_WAIT: Object.freeze({ primary: 'KeyQ', secondary: null, contexts: Object.freeze(['EGO', 'DRONE']) }),
  CMD_FOLLOW: Object.freeze({ primary: 'KeyX', secondary: null, contexts: Object.freeze(['EGO', 'DRONE']) }),
  CMD_COVER_ME: Object.freeze({ primary: 'KeyH', secondary: null, contexts: Object.freeze(['EGO', 'DRONE']) }),
  CMD_FLANK_LEFT: Object.freeze({ primary: 'KeyF+Digit1', secondary: null, contexts: Object.freeze(['EGO', 'DRONE']) }),
  CMD_FLANK_RIGHT: Object.freeze({ primary: 'KeyF+Digit2', secondary: null, contexts: Object.freeze(['EGO', 'DRONE']) }),
  CMD_FLANK_BACK_LEFT: Object.freeze({ primary: 'KeyF+Digit3', secondary: null, contexts: Object.freeze(['EGO', 'DRONE']) }),
  CMD_FLANK_BACK_RIGHT: Object.freeze({ primary: 'KeyF+Digit4', secondary: null, contexts: Object.freeze(['EGO', 'DRONE']) }),
  CMD_RETREAT: Object.freeze({ primary: 'KeyG', secondary: null, contexts: Object.freeze(['EGO', 'DRONE']) }),
  TACTICAL_VISOR: Object.freeze({ primary: 'Tab', secondary: null, contexts: Object.freeze(['GLOBAL']) }),
  GO_CODE_A: Object.freeze({ primary: 'Digit1', secondary: null, contexts: Object.freeze(['TAB_VISOR', 'DRONE']) }),
  GO_CODE_B: Object.freeze({ primary: 'Digit2', secondary: null, contexts: Object.freeze(['TAB_VISOR', 'DRONE']) }),
  GO_CODE_C: Object.freeze({ primary: 'Digit3', secondary: null, contexts: Object.freeze(['TAB_VISOR', 'DRONE']) }),
  REBOOT_SLOT_1: Object.freeze({ primary: 'Digit1', secondary: null, contexts: Object.freeze(['REBOOT']) }),
  REBOOT_SLOT_2: Object.freeze({ primary: 'Digit2', secondary: null, contexts: Object.freeze(['REBOOT']) }),
  REBOOT_SLOT_3: Object.freeze({ primary: 'Digit3', secondary: null, contexts: Object.freeze(['REBOOT']) }),
  REBOOT_SLOT_4: Object.freeze({ primary: 'Digit4', secondary: null, contexts: Object.freeze(['REBOOT']) }),
  REBOOT_SLOT_5: Object.freeze({ primary: 'Digit5', secondary: null, contexts: Object.freeze(['REBOOT']) }),
  REBOOT_SLOT_6: Object.freeze({ primary: 'Digit6', secondary: null, contexts: Object.freeze(['REBOOT']) }),
  WEAPON_SLOT_1: Object.freeze({ primary: 'Digit1', secondary: null, contexts: Object.freeze(['EGO']) }),
  WEAPON_SLOT_2: Object.freeze({ primary: 'Digit2', secondary: null, contexts: Object.freeze(['EGO']) }),
  WEAPON_SLOT_3: Object.freeze({ primary: 'Digit3', secondary: null, contexts: Object.freeze(['EGO']) }),
  QUICK_CHAT: Object.freeze({ primary: 'KeyV', secondary: null, contexts: Object.freeze(['GLOBAL']) }),
  TOP_DOWN_SNIPPET: Object.freeze({ primary: 'KeyT', secondary: null, contexts: Object.freeze(['EGO']) }),
  DRONE_CAMERA: Object.freeze({ primary: 'KeyK', secondary: null, contexts: Object.freeze(['GLOBAL']) }),
  SMART_PING: Object.freeze({ primary: 'MouseMiddle', secondary: 'KeyY', contexts: Object.freeze(['GLOBAL']) }),
  VOICE_PTT: Object.freeze({ primary: 'KeyC', secondary: null, contexts: Object.freeze(['GLOBAL']) }),
  TACTICAL_CEASEFIRE: Object.freeze({ primary: 'KeyP', secondary: null, contexts: Object.freeze(['GLOBAL']) }),
  MUTE_AUDIO: Object.freeze({ primary: 'KeyN', secondary: null, contexts: Object.freeze(['GLOBAL']) }),
  CONTEXT_HELP: Object.freeze({ primary: 'F1', secondary: null, contexts: Object.freeze(['GLOBAL']) }),
  FIELD_MANUAL: Object.freeze({ primary: 'Shift+F1', secondary: null, contexts: Object.freeze(['GLOBAL']) }),
  DEV_MODE: Object.freeze({ primary: 'F2', secondary: null, contexts: Object.freeze(['GLOBAL']) }),
  PAUSE_MENU: Object.freeze({ primary: 'Escape', secondary: null, contexts: Object.freeze(['GLOBAL']) }),
});

export const KEYBIND_PRESETS = Object.freeze({
  DEFAULT: DEFAULT_KEYBINDS_TABLE,
  LEGACY_CMD: Object.freeze({
    ...DEFAULT_KEYBINDS_TABLE,
    RELOAD: Object.freeze({ primary: 'Shift+KeyR', secondary: null, contexts: Object.freeze(['EGO']) }),
    INTERACT: Object.freeze({ primary: 'KeyF', secondary: null, contexts: Object.freeze(['EGO']) }),
    POSSESSION_UPLINK: Object.freeze({ primary: 'KeyB', secondary: null, contexts: Object.freeze(['EGO', 'DRONE']) }),
    CMD_WAIT: Object.freeze({ primary: 'KeyQ', secondary: null, contexts: Object.freeze(['EGO', 'DRONE']) }),
    CMD_FOLLOW: Object.freeze({ primary: 'KeyE', secondary: null, contexts: Object.freeze(['EGO', 'DRONE']) }),
    CMD_COVER_ME: Object.freeze({ primary: 'KeyR', secondary: null, contexts: Object.freeze(['EGO', 'DRONE']) }),
    CMD_FLANK_LEFT: Object.freeze({ primary: 'KeyF+Digit1', secondary: null, contexts: Object.freeze(['EGO', 'DRONE']) }),
    CMD_FLANK_RIGHT: Object.freeze({ primary: 'KeyF+Digit2', secondary: null, contexts: Object.freeze(['EGO', 'DRONE']) }),
    CMD_RETREAT: Object.freeze({ primary: 'KeyG', secondary: null, contexts: Object.freeze(['EGO', 'DRONE']) }),
    TOP_DOWN_SNIPPET: Object.freeze({ primary: 'KeyV', secondary: null, contexts: Object.freeze(['EGO']) }),
  }),
});

export const QUICK_CHAT_CATALOG = Object.freeze([
  Object.freeze({ id: 1, text: 'Angriff auf mein Ziel!' }),
  Object.freeze({ id: 2, text: 'Sammelpunkt bei GO_A!' }),
  Object.freeze({ id: 3, text: 'Flanke decken / Rückzug!' }),
  Object.freeze({ id: 4, text: 'Halte Position / Verteidigen!' }),
  Object.freeze({ id: 5, text: 'Brauche Luftpost / Munition hier!' }),
  Object.freeze({ id: 6, text: 'Reparatur / Techniker benötigt!' }),
  Object.freeze({ id: 7, text: 'Bitte Bereich mit Flare ausleuchten!' }),
  Object.freeze({ id: 8, text: 'Ziel markiert — Artillerie-Feuer!' }),
  Object.freeze({ id: 9, text: 'Tunnelbohrer-Alarm (Untergrund)!' }),
  Object.freeze({ id: 10, text: 'Panzer / Ace-Veteran gesichtet!' }),
  Object.freeze({ id: 11, text: 'Verstanden / Bin unterwegs!' }),
  Object.freeze({ id: 12, text: 'Bitte Waffenstillstand (Kurze Pause)!' }),
]);

export const VOICE_PACKS_PRESETS = Object.freeze({
  MILITAERISCH_KUEHL: Object.freeze({ id: 'MILITAERISCH_KUEHL', style: 'knapp, präzise Funkcodes' }),
  PATZIG_SOELDNER: Object.freeze({ id: 'PATZIG_SOELDNER', style: 'sarkastisch, locker' }),
  SYNTH_ANALYTISCH: Object.freeze({ id: 'SYNTH_ANALYTISCH', style: 'trocken, Prozent-/Telemetrie-Stil' }),
});

export const SQUAD_EMBLEM_CATALOG = Object.freeze({
  shieldShapeCount: 12,
  icons: Object.freeze([
    'blitz',
    'totenkopf',
    'zahnrad',
    'schild',
    'maulwurf',
    'adler',
    'stern',
    'fadenkreuz',
  ]),
  defaultEmblem: Object.freeze({
    shapeId: 0,
    iconId: 0,
    primaryColor: '#2979FF',
    accentColor: '#FFD600',
  }),
});

export const EDITOR_PREFABS_CATALOG = Object.freeze({
  BUNKER_BASTION: Object.freeze({ id: 'BUNKER_BASTION', size: Object.freeze([12, 12]), components: Object.freeze(['HIGH_WALL', 'EMBRASURE', 'BREACH_WALL', 'AUTO_TURRET']) }),
  RELAY_COMPLEX: Object.freeze({ id: 'RELAY_COMPLEX', size: Object.freeze([16, 16]), components: Object.freeze(['FORWARD_RELAY', 'SWITCH+GATE', 'CHARGE_PAD']) }),
  BRIDGEHEAD_CHOKE: Object.freeze({ id: 'BRIDGEHEAD_CHOKE', size: Object.freeze([14, 10]), components: Object.freeze(['6M_CHOKE', 'COVER', 'TILE.JAMMER']) }),
  COVER_CLUSTER: Object.freeze({ id: 'COVER_CLUSTER', size: Object.freeze([8, 8]), components: Object.freeze(['LOW_WALL', 'BUSH']) }),
});

// =============================================================================
// 11. COMPLETE WEB AUDIO KEY REGISTRY — ALL 114 UNIQUE KEYS (01_SPEC §11.7)
// Sum: 17+4+8+6+5+14+1+9+2+3+4+9+13+4+4+3+2+3+2+1 = 114
// =============================================================================

function audioEntry(category, channel, wave, freqStart, freqEnd, duration, gain = 0.25, extra = {}) {
  return Object.freeze({
    category,
    channel,
    loop: Boolean(extra.loop),
    voiceCap: extra.voiceCap ?? null,
    synth: Object.freeze({
      wave,
      freqStart,
      freqEnd,
      duration,
      gain,
      noise: Boolean(extra.noise),
      filterFreq: extra.filterFreq ?? null,
      detune: extra.detune ?? 0,
    }),
  });
}

export const AUDIO_REGISTRY = Object.freeze({
  // Waffen (17, Master A.5)
  club: audioEntry('weapons', 'sfx', 'triangle', 180, 60, 0.14, 0.3, { noise: true, filterFreq: 500 }),
  pistol: audioEntry('weapons', 'sfx', 'sawtooth', 420, 90, 0.12, 0.26, { noise: true, filterFreq: 1800 }),
  smg: audioEntry('weapons', 'sfx', 'square', 520, 120, 0.08, 0.22, { noise: true, filterFreq: 2200 }),
  burst_rifle: audioEntry('weapons', 'sfx', 'sawtooth', 380, 110, 0.1, 0.26, { noise: true, filterFreq: 1600 }),
  mg: audioEntry('weapons', 'sfx', 'sawtooth', 260, 75, 0.1, 0.24, { noise: true, filterFreq: 1200, voiceCap: PERF_CONFIG.mgVoiceCap }),
  laser: audioEntry('weapons', 'sfx', 'sine', 1200, 320, 0.16, 0.22),
  railgun: audioEntry('weapons', 'sfx', 'sawtooth', 980, 65, 0.32, 0.34, { noise: true, filterFreq: 2400 }),
  shotgun: audioEntry('weapons', 'sfx', 'triangle', 220, 45, 0.24, 0.35, { noise: true, filterFreq: 900 }),
  mortar: audioEntry('weapons', 'sfx', 'sine', 140, 42, 0.38, 0.36, { noise: true, filterFreq: 450 }),
  emp: audioEntry('weapons', 'sfx', 'sine', 880, 110, 0.35, 0.28, { detune: 120 }),
  sniper_rifle: audioEntry('weapons', 'sfx', 'sawtooth', 640, 55, 0.28, 0.34, { noise: true, filterFreq: 2000 }),
  flamethrower: audioEntry('weapons', 'sfx', 'triangle', 120, 80, 0.22, 0.22, { noise: true, filterFreq: 700 }),
  rocket_launcher: audioEntry('weapons', 'sfx', 'sawtooth', 190, 48, 0.42, 0.36, { noise: true, filterFreq: 650 }),
  minigun: audioEntry('weapons', 'sfx', 'square', 300, 110, 0.07, 0.2, { noise: true, filterFreq: 1500 }),
  ricochet: audioEntry('weapons', 'sfx', 'sine', 1800, 520, 0.14, 0.2),
  weapon_switch: audioEntry('weapons', 'sfx', 'triangle', 500, 720, 0.07, 0.18),
  empty_click: audioEntry('weapons', 'sfx', 'square', 900, 400, 0.04, 0.14),

  // Welt (4, Master A.5)
  crate_break: audioEntry('world', 'sfx', 'triangle', 240, 70, 0.22, 0.28, { noise: true, filterFreq: 800 }),
  window_break: audioEntry('world', 'sfx', 'sine', 2400, 900, 0.2, 0.24, { noise: true, filterFreq: 4000 }),
  switch_activate: audioEntry('world', 'sfx', 'square', 440, 880, 0.12, 0.2),
  door_open: audioEntry('world', 'sfx', 'sawtooth', 110, 180, 0.35, 0.22, { filterFreq: 400 }),

  // Bewegung (8, Master A.5)
  step_player: audioEntry('movement', 'sfx', 'triangle', 110, 55, 0.07, 0.14, { noise: true, filterFreq: 350 }),
  step_scout: audioEntry('movement', 'sfx', 'triangle', 160, 80, 0.05, 0.1, { noise: true, filterFreq: 600 }),
  step_hunter: audioEntry('movement', 'sfx', 'triangle', 130, 65, 0.06, 0.12, { noise: true, filterFreq: 500 }),
  step_aegis: audioEntry('movement', 'sfx', 'square', 85, 40, 0.1, 0.18, { filterFreq: 260 }),
  step_leech: audioEntry('movement', 'sfx', 'sine', 220, 110, 0.06, 0.1),
  step_dog: audioEntry('movement', 'sfx', 'triangle', 210, 120, 0.04, 0.09),
  drone_hum: audioEntry('movement', 'sfx', 'sine', 165, 175, 0.6, 0.1, { loop: true }),
  tank_engine: audioEntry('movement', 'sfx', 'sawtooth', 58, 64, 0.8, 0.14, { loop: true, filterFreq: 220 }),

  // Bots & Kolonnen (6, Master A.5)
  bot_alert: audioEntry('bots', 'sfx', 'square', 660, 920, 0.12, 0.2),
  bot_hit: audioEntry('bots', 'sfx', 'triangle', 320, 120, 0.08, 0.22, { noise: true, filterFreq: 1400 }),
  bot_destroy: audioEntry('bots', 'sfx', 'sawtooth', 160, 35, 0.42, 0.34, { noise: true, filterFreq: 750 }),
  column_spawn: audioEntry('bots', 'sfx', 'sawtooth', 95, 220, 0.45, 0.26, { filterFreq: 600 }),
  aegis_deflect: audioEntry('bots', 'sfx', 'sine', 1400, 640, 0.12, 0.22),
  leech_attach: audioEntry('bots', 'sfx', 'square', 480, 180, 0.2, 0.2, { detune: 80 }),

  // Pickups & Nachschub (5, Master A.5)
  pickup_item: audioEntry('pickups', 'sfx', 'sine', 520, 880, 0.12, 0.2),
  pickup_medkit: audioEntry('pickups', 'sfx', 'sine', 440, 740, 0.18, 0.22),
  pickup_ammo: audioEntry('pickups', 'sfx', 'triangle', 380, 560, 0.14, 0.2),
  pickup_shield: audioEntry('pickups', 'sfx', 'sine', 620, 1080, 0.2, 0.22),
  mine_beep: audioEntry('pickups', 'sfx', 'square', 1100, 1100, 0.06, 0.18),

  // Possession, Flow & Musik (14, Master A.5)
  possession_uplink: audioEntry('flow', 'voiceSynth', 'sine', 280, 1120, 0.35, 0.24),
  possession_switch: audioEntry('flow', 'voiceSynth', 'triangle', 640, 960, 0.14, 0.22),
  possession_reboot: audioEntry('flow', 'voiceSynth', 'sawtooth', 180, 680, 0.4, 0.24),
  command_ack: audioEntry('flow', 'voiceSynth', 'sine', 760, 980, 0.09, 0.2),
  resupply: audioEntry('flow', 'sfx', 'triangle', 330, 660, 0.24, 0.22),
  level_start: audioEntry('flow', 'music', 'sawtooth', 220, 440, 0.55, 0.24),
  victory: audioEntry('flow', 'music', 'triangle', 440, 880, 0.8, 0.28),
  player_hit: audioEntry('flow', 'sfx', 'sawtooth', 180, 60, 0.14, 0.28, { noise: true, filterFreq: 600 }),
  shield_hit: audioEntry('flow', 'sfx', 'sine', 960, 360, 0.16, 0.24),
  player_death: audioEntry('flow', 'sfx', 'sawtooth', 220, 40, 0.65, 0.32),
  defeat_death: audioEntry('flow', 'music', 'sawtooth', 260, 75, 0.9, 0.28),
  menu_music: audioEntry('music', 'music', 'sine', 110, 110, 2.0, 0.14, { loop: true, filterFreq: 420 }),
  ambient_music: audioEntry('music', 'music', 'sine', 82, 82, 2.0, 0.14, { loop: true, filterFreq: 360 }),
  combat_music: audioEntry('music', 'music', 'sawtooth', 110, 146, 1.2, 0.18, { loop: true, filterFreq: 680 }),

  // Add-on 2 (1)
  overload_alarm: audioEntry('bots', 'sfx', 'square', 680, 940, 0.4, 0.28),

  // Add-on 3-v2 (9)
  ghost_ping: audioEntry('ui', 'voiceSynth', 'sine', 1020, 1320, 0.18, 0.2),
  breach_blast: audioEntry('world', 'sfx', 'sawtooth', 130, 32, 0.5, 0.38, { noise: true, filterFreq: 600 }),
  jammer_hum: audioEntry('environment', 'sfx', 'square', 92, 98, 0.6, 0.12, { loop: true, filterFreq: 300 }),
  radar_sweep: audioEntry('ui', 'voiceSynth', 'sine', 540, 1280, 0.28, 0.18),
  interceptor_zap: audioEntry('weapons', 'sfx', 'square', 1600, 420, 0.1, 0.22),
  relay_capture: audioEntry('flow', 'voiceSynth', 'triangle', 440, 880, 0.36, 0.24),
  flyover_jet: audioEntry('environment', 'sfx', 'sawtooth', 260, 85, 0.9, 0.26, { noise: true, filterFreq: 1100 }),
  cargo_drone_hum: audioEntry('movement', 'sfx', 'triangle', 120, 132, 0.7, 0.12, { loop: true }),
  flare_hiss: audioEntry('environment', 'sfx', 'triangle', 800, 500, 0.45, 0.18, { noise: true, filterFreq: 2600 }),

  // Add-on 5 (2)
  dome_deploy: audioEntry('bots', 'sfx', 'sine', 220, 840, 0.32, 0.26),
  dome_break: audioEntry('bots', 'sfx', 'sawtooth', 920, 120, 0.36, 0.3, { noise: true, filterFreq: 2200 }),

  // Add-on 6-v3 (3)
  net_connect: audioEntry('net', 'ui', 'sine', 480, 760, 0.16, 0.18),
  net_invite: audioEntry('net', 'ui', 'triangle', 620, 930, 0.2, 0.2),
  wego_lock: audioEntry('net', 'voiceSynth', 'square', 520, 260, 0.18, 0.22),

  // Add-on 7 (4)
  chip_stamp: audioEntry('ui', 'sfx', 'triangle', 740, 520, 0.08, 0.18),
  wreck_salvage: audioEntry('world', 'sfx', 'sawtooth', 260, 540, 0.28, 0.2),
  iff_static: audioEntry('environment', 'sfx', 'square', 900, 300, 0.25, 0.16, { noise: true, filterFreq: 2400 }),
  vip_rescued: audioEntry('flow', 'music', 'sine', 523, 1046, 0.5, 0.26),

  // Add-on 8-v2 (9)
  earthquake_rumble: audioEntry('environment', 'sfx', 'sawtooth', 52, 34, 0.9, 0.34, { noise: true, filterFreq: 180 }),
  sandstorm_howl: audioEntry('environment', 'sfx', 'triangle', 260, 190, 1.0, 0.16, { loop: true, noise: true, filterFreq: 520 }),
  thermal_hiss: audioEntry('environment', 'sfx', 'triangle', 700, 420, 0.8, 0.16, { loop: true, noise: true, filterFreq: 2800 }),
  ground_surge: audioEntry('environment', 'sfx', 'sawtooth', 160, 480, 0.65, 0.28),
  flood_fill_snap: audioEntry('ui', 'sfx', 'sine', 820, 1200, 0.08, 0.16),
  flare_ignite: audioEntry('weapons', 'sfx', 'triangle', 320, 1100, 0.2, 0.22, { noise: true, filterFreq: 1800 }),
  cargo_drone_flyby: audioEntry('environment', 'sfx', 'triangle', 210, 110, 0.7, 0.22, { noise: true, filterFreq: 750 }),
  crate_land_thud: audioEntry('world', 'sfx', 'sine', 120, 42, 0.24, 0.32),
  decoy_trap_buzz: audioEntry('bots', 'sfx', 'square', 340, 120, 0.22, 0.2),

  // Add-on 9-v3 (13)
  eject_whoosh: audioEntry('flow', 'sfx', 'triangle', 280, 960, 0.3, 0.26, { noise: true, filterFreq: 1600 }),
  turret_hack_chirp: audioEntry('bots', 'voiceSynth', 'sine', 1200, 1800, 0.14, 0.18),
  mole_dig_rumble: audioEntry('sapper', 'sfx', 'sawtooth', 75, 55, 0.8, 0.2, { loop: true, noise: true, filterFreq: 260 }),
  c4_beep_fast: audioEntry('sapper', 'sfx', 'square', 1480, 1480, 0.06, 0.22),
  thumper_pulse: audioEntry('sapper', 'sfx', 'sine', 110, 38, 0.34, 0.32),
  depth_charge_boom: audioEntry('sapper', 'sfx', 'sawtooth', 125, 28, 0.55, 0.38, { noise: true, filterFreq: 420 }),
  ground_slam_thud: audioEntry('sapper', 'sfx', 'sine', 140, 32, 0.36, 0.36, { noise: true, filterFreq: 380 }),
  mag_pulse_snap: audioEntry('sapper', 'sfx', 'square', 920, 180, 0.2, 0.26),
  ceasefire_horn: audioEntry('net', 'voiceSynth', 'sawtooth', 180, 150, 0.65, 0.26, { filterFreq: 520 }),
  quick_chat_ping: audioEntry('net', 'voiceSynth', 'sine', 880, 1180, 0.1, 0.18),
  overdrive_siren: audioEntry('flow', 'sfx', 'sawtooth', 480, 960, 0.65, 0.24),
  ammo_cookoff_boom: audioEntry('world', 'sfx', 'sawtooth', 145, 30, 0.52, 0.36, { noise: true, filterFreq: 640 }),
  smart_ping_chirp: audioEntry('ui', 'voiceSynth', 'sine', 1120, 1520, 0.1, 0.18),

  // Add-on 10-v2 (4)
  contract_complete_fanfare: audioEntry('flow', 'music', 'triangle', 523, 1046, 0.55, 0.24),
  replay_laser_ping: audioEntry('ui', 'sfx', 'sine', 1420, 920, 0.1, 0.16),
  mvp_spotlight_hum: audioEntry('flow', 'music', 'sine', 140, 145, 0.9, 0.14, { loop: true }),
  black_market_deal: audioEntry('ui', 'sfx', 'triangle', 320, 640, 0.22, 0.2),

  // Add-on 11 (4)
  recon_jet_flyby: audioEntry('environment', 'sfx', 'sawtooth', 320, 95, 0.85, 0.26, { noise: true, filterFreq: 1300 }),
  tow_cable_latch: audioEntry('bots', 'sfx', 'square', 420, 260, 0.15, 0.2),
  minimap_sketch_tick: audioEntry('ui', 'sfx', 'sine', 1200, 1000, 0.03, 0.12),
  coach_tip_chime: audioEntry('ui', 'voiceSynth', 'sine', 660, 990, 0.18, 0.16),

  // Add-on 12 (3)
  rank_up_fanfare: audioEntry('flow', 'music', 'triangle', 440, 1175, 0.72, 0.28),
  intel_decrypt_beep: audioEntry('ui', 'voiceSynth', 'square', 980, 1340, 0.1, 0.16),
  shutter_snap: audioEntry('ui', 'sfx', 'triangle', 1400, 420, 0.07, 0.2, { noise: true, filterFreq: 3200 }),

  // Add-on 13 (2)
  leaderboard_rank_up: audioEntry('ui', 'music', 'sine', 587, 1175, 0.45, 0.22),
  rival_alert_ping: audioEntry('net', 'voiceSynth', 'square', 720, 480, 0.18, 0.2),

  // Add-on 14 (3)
  all_chat_open_chime: audioEntry('net', 'ui', 'sine', 520, 780, 0.16, 0.16),
  director_cam_whoosh: audioEntry('ui', 'sfx', 'triangle', 220, 620, 0.24, 0.18, { noise: true, filterFreq: 950 }),
  dispatch_card_stamp: audioEntry('ui', 'sfx', 'square', 220, 88, 0.14, 0.24, { noise: true, filterFreq: 700 }),

  // Add-on 15 (2)
  ui_setting_tick: audioEntry('ui', 'sfx', 'sine', 840, 980, 0.04, 0.14),
  backup_complete_chime: audioEntry('ui', 'sfx', 'sine', 523, 784, 0.26, 0.22),

  // Add-on 17 (1)
  codex_page_flip: audioEntry('ui', 'sfx', 'triangle', 920, 440, 0.09, 0.14, { noise: true, filterFreq: 2600 }),
});

export const AUDIO_KEYS = Object.freeze(Object.keys(AUDIO_REGISTRY));

export const ADAPTIVE_SYNTH_SCORE_STAGES = Object.freeze({
  STAGE_1_RECON: Object.freeze({
    id: 'STAGE_1_RECON',
    label: 'Aufklärung / Kein Kontakt',
    droneFreqHz: 65.41,
    pulseHz: 0,
    chordHz: Object.freeze([]),
    filterHz: 260,
    gain: 0.09,
  }),
  STAGE_2_CONTACT: Object.freeze({
    id: 'STAGE_2_CONTACT',
    label: 'Feindkontakt / Alarm',
    droneFreqHz: 82.41,
    pulseHz: 2.0,
    chordHz: Object.freeze([164.81, 196.0]),
    filterHz: 680,
    gain: 0.13,
  }),
  STAGE_3_OVERDRIVE: Object.freeze({
    id: 'STAGE_3_OVERDRIVE',
    label: 'FINAL_PUSH_OVERDRIVE / Finale',
    droneFreqHz: 110.0,
    pulseHz: 4.0,
    chordHz: Object.freeze([220.0, 261.63, 329.63]),
    filterHz: 1200,
    gain: 0.17,
  }),
});

export const ADAPTIVE_SCORE_THRESHOLDS = Object.freeze({
  contactThreat: 0.25,
  overdriveThreat: 0.85,
});

export const AUDIO_DEFAULTS = Object.freeze({
  master: 0.8,
  sfx: 0.85,
  music: 0.6,
  voiceSynth: 0.75,
  adaptiveScore: true,
  muted: false,
  bunkerReverbDefaultMix: 0.0,
  reverbDurationSec: 1.4,
  reverbDecay: 2.6,
});

export const USER_SETTINGS_DEFAULTS = Object.freeze({
  graphics: Object.freeze({
    preset: 'standard',
    particleDensity: 1.0,
    shadows: false,
    bloom: false,
    cullDist: 70,
    fpsCounter: true,
    colorblind: 'STANDARD',
    hudScale: 1.0,
    screenShake: 1.0,
  }),
  audio: Object.freeze({
    master: AUDIO_DEFAULTS.master,
    sfx: AUDIO_DEFAULTS.sfx,
    music: AUDIO_DEFAULTS.music,
    voiceSynth: AUDIO_DEFAULTS.voiceSynth,
    adaptiveScore: AUDIO_DEFAULTS.adaptiveScore,
    muted: AUDIO_DEFAULTS.muted,
    voiceMode: 'TEXT_SCHNELLFUNK',
    micDeviceId: '',
    micGain: 1.0,
    noiseSuppression: true,
  }),
  controls: Object.freeze({
    mouseSens: 1.0,
    invertY: false,
    droneScrollSpeed: 1.0,
    touchpadMode: false,
    keybindPreset: 'DEFAULT',
    keybinds: Object.freeze({}),
  }),
  gameplay: Object.freeze({
    defaultEnvReflex: 'AUTO_TACTICAL',
    emergencyEject: true,
    killcamEnabled: true,
    defaultVoicePack: 'MILITAERISCH_KUEHL',
    testerMode: false,
    tooltipDelayMs: 300,
    showProTips: true,
  }),
  cloud: Object.freeze({
    enabled: false,
    endpointUrl: '',
    lastSyncAt: 0,
  }),
});

// =============================================================================
// 12. WEAPON & COMBAT CONSISTENCY CONFIG (v1.6-weapons)
// =============================================================================

export const OVERHEAT_CONFIG = Object.freeze({
  afterSec: 4.0,
  lockoutSec: 1.5,
});

export const ARMOR_CONFIG = Object.freeze({
  scout: Object.freeze({ flat: 0, percent: 0 }),
  hunter: Object.freeze({ flat: 0, percent: 0 }),
  aegis: Object.freeze({ flat: 0, percent: 0 }),
  mule: Object.freeze({ flat: 0, percent: 0 }),
  mortar: Object.freeze({ flat: 0, percent: 0 }),
  mine_dog: Object.freeze({ flat: 0, percent: 0 }),
  engi: Object.freeze({ flat: 0, percent: 0 }),
  leech: Object.freeze({ flat: 0, percent: 0 }),
  spotter_drone: Object.freeze({ flat: 0, percent: 0 }),
  interceptor_drone: Object.freeze({ flat: 0, percent: 0 }),
  ghost: Object.freeze({ flat: 0, percent: 0 }),
  awacs_rover: Object.freeze({ flat: 0, percent: 0 }),
  juggernaut: Object.freeze({ flat: 0, percent: 0.25, upgradedPercent: 0.50 }),
  heavy_mortar_walker: Object.freeze({ flat: 0, percent: 0 }),
  light_apc: Object.freeze({ flat: 0, percent: 0 }),
  siege_tank: Object.freeze({ flat: 0, percent: 0 }),
  mole_sapper: Object.freeze({ flat: 0, percent: 0 }),
});

export const HITZONE_CONFIG = Object.freeze({
  enabled: false,
  head: 1.5,
  torso: 1.0,
  legs: 0.75,
});

export const WEAPON_UPGRADE_RULES = Object.freeze({
  optRangePerLv: 0.10,
  maxRangeScales: false,
  spreadPerLv: -0.12,
  magPerLv: 0.20,
  dmgPerLv: 0.10,
  dotScales: true,
});

export const AEGIS_SHIELD_CONFIG = Object.freeze({
  arcDeg: 110,
  heightMin: 0,
  heightMax: 2.2,
});

export const DOME_SHIELD_CONFIG = Object.freeze({
  hp: 300,
  coreHp: 50,
  coreRadius: 0.5,
});

export const TIME_ZONE_CONFIG = Object.freeze({
  enemySpeed: 0.5,
  projectileSpeed: 0.5,
});

export const SMOKE_CONFIG = Object.freeze({
  radius: 6,
  durationSec: 5,
  windDriftFactor: 0.3,
});

export const ACID_CONFIG = Object.freeze({
  durationSec: 5,
  rainNeutralizeSec: 2,
});

export const AIM_DELAY_BY_WEAPON = Object.freeze({
  sniper: 1.2,
  railgun: 1.0,
  mg: 0.7,
  smg: 0.4,
  default: 0.75,
});

export const SUPPRESSION_CONFIG = Object.freeze({
  minShots: 3,
  windowSec: 1.0,
});

export const PEEK_CONFIG = Object.freeze({
  durationSec: 1.5,
  cooldownSec: 2.5,
});

export const TERRAIN_MOD_CONFIG = Object.freeze({
  mud: Object.freeze({ speed: 0.65 }),
  ice: Object.freeze({ slipFactor: 1.0 }),
});

export const WEAPON_RANGE_CONFIG = Object.freeze({
  defaultFalloffMin: 0.3,
  meleeHardCap: 2.5,
  applyToBots: false,
  applyToHitscan: true,
  applyToProjectile: true,
  applyToExplosive: true,
  falloffCurve: 'linear',
  showInCodex: true,
  showInDevOverlay: true,
});

export const WEAPON_HUD_RULES = Object.freeze({
  hudColorEqualsTracer: true,
});

export const WEAPON_DESC_TEMPLATE = 'Optimal {optRange} m, max {maxRange} m';

export const SOLAR_HARVESTER_CONFIG = Object.freeze({
  dayStart: '07:00',
  dayEnd: '18:00',
  dayRegenHp: 2,
  dayEnergyBonus: 0.15,
  nightRegenHp: 1,
});

export const OVERCHARGED_CAPACITOR_CONFIG = Object.freeze({
  fireRateBonus: 0.20,
  overheatAfterSec: 4.0,
  lockoutSec: 1.5,
});

export const MORTAR_BALLISTICS_CONFIG = Object.freeze({
  gravity: 9.8,
  windDriftDefault: 0.25,
  impactWarnSec: 0.5,
  minFlightSecDefault: 0.8,
  arcPeakClamp: 20.0,
});

