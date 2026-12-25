/**
 * TACTICAL WARFARE (v1.7-P1) — Sector Rules, Neutral Objects, Environment, Weather, Events & Prefabs
 * Sources: docs/specs/01C_SPEC_WORLD_META_UI_AUDIO.md
 * Re-exported via src/config/balanceConfig.js barrel for 100% backward compatibility.
 */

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

export const EDITOR_PREFABS_CATALOG = Object.freeze({
  BUNKER_BASTION: Object.freeze({ id: 'BUNKER_BASTION', size: Object.freeze([12, 12]), components: Object.freeze(['HIGH_WALL', 'EMBRASURE', 'BREACH_WALL', 'AUTO_TURRET']) }),
  RELAY_COMPLEX: Object.freeze({ id: 'RELAY_COMPLEX', size: Object.freeze([16, 16]), components: Object.freeze(['FORWARD_RELAY', 'SWITCH+GATE', 'CHARGE_PAD']) }),
  BRIDGEHEAD_CHOKE: Object.freeze({ id: 'BRIDGEHEAD_CHOKE', size: Object.freeze([14, 10]), components: Object.freeze(['6M_CHOKE', 'COVER', 'TILE.JAMMER']) }),
  COVER_CLUSTER: Object.freeze({ id: 'COVER_CLUSTER', size: Object.freeze([8, 8]), components: Object.freeze(['LOW_WALL', 'BUSH']) }),
});
