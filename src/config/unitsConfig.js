/**
 * TACTICAL WARFARE (v1.7-P1) — Units, Performance, Items & Combat Consistency Config
 * Sources: docs/specs/01A_SPEC_UNITS_WEAPONS_COMBAT.md
 * Re-exported via src/config/balanceConfig.js barrel for 100% backward compatibility.
 */

import { WEAPON_UPGRADE_CONFIG } from './weaponsRegistry.js';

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
  fixedDtSec: 1 / 60,
  maxSubSteps: 4,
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
    hp: 90,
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
    hp: 150,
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
    hp: 225,
    speed: 0.7,
    sightRange: 15,
    defaultWeapons: Object.freeze(['SMG']),
    unlockTier: 'Start',
    scrapCost: 0,
    baseCost: 95,
    shieldArcDeg: 110,
    shieldDurationSec: 3.0,
    shieldCooldownSec: 10.0,
    shieldMaxHp: 150,
    shieldRechargeDelaySec: 10.0,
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
    hp: 120,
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
    hp: 120,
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
    hp: 60,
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
    hp: 128,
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
    hp: 105,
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
    hp: 38,
    speed: 1.6,
    sightRange: 35,
    flightElevation: 4.0,
    radioRange: 40,
    defaultWeapons: Object.freeze(['POINT_DEFENSE_LASER']),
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
    hp: 53,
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
    hp: 75,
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
    hp: 330,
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
    hp: 390,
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
    hp: 330,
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
    hp: 675,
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
    hp: 1200,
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
    hp: 113,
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
export const STARTER_UNLOCKED_UNITS = Object.freeze(['scout', 'hunter', 'aegis', 'mule', 'mortar']);

// Applied only when userSettings.gameplay.testerMode is enabled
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
    params: Object.freeze({ radius: 4.0, durationSec: 8.0, heavyRainDurationSec: 6.0, hp: 300, coreHp: 50, oneWayAlliedOut: true, rainEnergyDrainMult: 1.5 }),
    suitableClasses: Object.freeze(['aegis', 'engi', 'mule']),
    shortDesc: 'Wirft eine Einweg-Schild-Kuppel (von innen nach außen schießen erlaubt).',
    proTip: 'Schütze den inneren Generator-Kern vor Nahkämpfern und EMP; Starkregen/ION_STORM erhöht den Energieverlust (+50%).',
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
  maxHp: 150,
  rechargeDelaySec: 10.0,
  rechargeRatePerSec: 25.0,
  homeZoneDelaySec: 2.0,
  homeZoneRegenMult: 2.5,
  empDamageMult: 3.0,
});

export const DOME_SHIELD_CONFIG = Object.freeze({
  hp: 300,
  coreHp: 50,
  coreRadius: 0.5,
  radius: 4.0,
  durationSec: 8.0,
  rainDurationSec: 6.0,
  oneWayAlliedOut: true,
  rainEnergyDrainMult: 1.5,
  empDamageMult: 2.0,
  rainPulseMaxHz: 0.85,
  aiRetreatHpRatio: 0.50,
  aiRetreatMaxDistM: 15.0,
  aiMaxBotsPerDome: 4,
  colorTiers: Object.freeze({
    healthyAlly: '#00E5FF',
    healthyEnemy: '#FF5252',
    amber: '#FFB300',
    critical: '#FF1744',
    amberRatio: 0.50,
    criticalRatio: 0.25,
  }),
});

export const TIME_ZONE_CONFIG = Object.freeze({
  enemySpeed: 0.5,
  projectileSpeed: 0.5,
});

export const SMOKE_CONFIG = Object.freeze({
  radius: 6,
  durationSec: 5,
  windDriftFactor: 0.3,
  losBlockDurationSec: 7.0,
  blocksAiLos: true,
  pointBlankSightM: 1.5,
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
  applyToBots: true,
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
  impactWarnSec: 1.2,
  minFlightSecDefault: 0.8,
  arcPeakClamp: 20.0,
});

// =============================================================================
// 13. v1.9-p2b HOME-ZONES, AI AUTOFIRE, CROWD SEPARATION & ENGAGEMENT RANGE
// =============================================================================

export const HOME_ZONE_CONFIG = Object.freeze({
  hpRegenRatePerSec: 0.10,
  ammoRegenRatePerSec: 0.10,
  aegisShieldRegenMult: 2.5,
  hitPauseSec: 3.0,
  threatAbortDistM: 18.0,
  readyHpRatio: 0.95,
  readyAmmoRatio: 0.80,
  prio5HpThreshold: 0.20,
  deepSlotInsetRatio: 0.65,
  symmetricModes: Object.freeze([
    'test_mode',
    'testarena',
    'squad_vs_squad',
    'mass_warfare',
    'league',
    'training',
  ]),
});

export const AI_AUTOFIRE_CONFIG = Object.freeze({
  fullAutoWeaponIds: Object.freeze([
    'SMG',
    'MG',
    'MINIGUN',
    'COAX_MG',
    'FLAMETHROWER',
    'AUTO_CANNON',
  ]),
  cadenceByWeapon: Object.freeze({
    SMG: 0.85,
    MG: 0.85,
    MINIGUN: 0.70,
    COAX_MG: 0.80,
    FLAMETHROWER: 0.85,
    AUTO_CANNON: 0.80,
  }),
  spreadByWeapon: Object.freeze({
    SMG: 0.21,
    MG: 0.22,
    MINIGUN: 0.26,
    COAX_MG: 0.22,
    FLAMETHROWER: 0.20,
    AUTO_CANNON: 0.16,
  }),
  movingSpreadBonus: 0.05,
  suppressSpreadBonus: 0.04,
  nonAutoCdByMode: Object.freeze({
    Sperrfeuer: 0.6,
    Salve: 0.95,
    Einzelschuss: 1.3,
  }),
});

export const CROWD_SEPARATION_CONFIG = Object.freeze({
  minSurfaceGapM: 1.0,
  corridorMinGapM: 0.45,
  tankBarrelExtendM: 1.1,
  maxPushSpeedMps: 3.2,
  maxStepSpeedMultiplier: 1.15,
  baseMoveSpeedMps: 4.6,
  tangentialRightFlowWeight: 0.45,
  massByChassis: Object.freeze({
    siege_tank: 10.0,
    light_apc: 7.0,
    heavy_mortar_walker: 6.5,
    juggernaut: 5.5,
    awacs_rover: 4.5,
    aegis: 3.2,
    mortar: 2.2,
    mule: 2.0,
    engi: 1.8,
    hunter: 1.6,
    mole_sapper: 1.4,
    leech: 1.3,
    ghost: 1.1,
    scout: 1.0,
    mine_dog: 0.85,
    spotter_drone: 0.8,
    interceptor_drone: 0.8,
  }),
});

export const ENGAGEMENT_RANGE_CONFIG = Object.freeze({
  hysteresisM: 2.5,
  deadbandHalfM: 1.5,
  ringMinMarginM: 1.5,
  ringMaxMarginM: 1.5,
  profiles: Object.freeze({
    sniper: Object.freeze({ stopFrac: 0.90, maxStopM: 34.0, minStopM: 18.0, resumeFrac: 0.96 }),
    mortar: Object.freeze({ minOffsetM: 2.0, maxOffsetM: 3.0 }),
    standard: Object.freeze({ stopFrac: 0.82, minStopM: 6.0, resumeFrac: 0.94 }),
    shield_front: Object.freeze({ stopFrac: 0.55, minStopM: 6.5, maxStopM: 10.0, resumeM: 12.0 }),
    heavy_assault: Object.freeze({ stopFrac: 0.38, minStopM: 9.0, maxStopM: 12.0, resumeM: 14.0 }),
    heavy_assault_flamer: Object.freeze({ minStopM: 7.0, maxStopM: 8.0, resumeM: 9.5 }),
    tank: Object.freeze({ stopFrac: 0.65, minStopM: 12.0, maxStopM: 20.0, resumeFrac: 0.85 }),
    drone: Object.freeze({ stopFrac: 0.82, minStopM: 14.0, maxStopM: 20.0, resumeFrac: 0.92 }),
    melee_specialist: Object.freeze({ minStopM: 3.5, maxStopM: 5.5, resumeM: 7.0 }),
  }),
  chassisProfileMap: Object.freeze({
    scout: 'standard',
    hunter: 'standard',
    engi: 'standard',
    mule: 'standard',
    awacs_rover: 'standard',
    ghost: 'sniper',
    mortar: 'mortar',
    heavy_mortar_walker: 'mortar',
    aegis: 'shield_front',
    juggernaut: 'heavy_assault',
    siege_tank: 'tank',
    light_apc: 'tank',
    spotter_drone: 'drone',
    interceptor_drone: 'drone',
    leech: 'melee_specialist',
    mine_dog: 'melee_specialist',
    mole_sapper: 'melee_specialist',
  }),
});

// =============================================================================
// 14. P5a CORE PACING, UPLINK COOLDOWN, MED_PAD, PICKUP, UI THROTTLE & BALANCE
// =============================================================================

export const UPLINK_COOLDOWN_SEC = 7.0;

export const TAB_VISOR_CONFIG = Object.freeze({
  soloTimeScale: 0.20,
  multiplayerTimeScale: 1.0,
});

export const COVER_PROTECTION_CONFIG = Object.freeze({
  lowWallDamageMult: 0.72,
  coverCheckRadiusM: 1.45,
});

export const MED_PAD_CONFIG = Object.freeze({
  healRatio: 0.20,
  cooldownSec: 4.0,
  hitPauseSec: 3.0,
  padsPerArenaMin: 1,
  padsPerArenaMax: 2,
});

export const AI_PICKUP_CONFIG = Object.freeze({
  maxDistM: 14.0,
  urgentHpRatio: 0.75,
  urgentAmmoRatio: 0.65,
  freeMoveHpRatio: 0.99,
  freeMoveAmmoRatio: 0.99,
  dropIds: Object.freeze(['MEDKIT', 'AMMO_BOX', 'AMMO_CRATE']),
});

export const UI_THROTTLE_CONFIG = Object.freeze({
  targetHz: 18,
  minIntervalSec: 1 / 18,
});

export const ANTI_AUTOBATTLER_CONFIG = Object.freeze({
  playerDamageMult: 1.0,
  allyAiDamageMult: 0.85,
  enemyAiDamageMult: 0.55,
  aiDoorwayYieldSec: 1.2,
});
