/**
 * TACTICAL WARFARE (v1.4-final) — Central Runtime & Meta State Store
 * Source: docs/specs/00_SPEC_CORE_ARCHITECTURE.md §5, §7 & §10
 */

import {
  COMMAND_POST_CONFIG,
  SQUAD_EMBLEM_CATALOG,
  STARTER_UNLOCKED_UNITS,
  STORAGE_KEYS,
  USER_SETTINGS_DEFAULTS,
} from '../config/balanceConfig.js';
import { CORE_EVENTS, eventBus as defaultEventBus } from './eventBus.js';

const ENTITY_MAP_KEYS = Object.freeze([
  'bots',
  'wrecks',
  'projectiles',
  'hazards',
  'domes',
  'neutralObjects',
  'drops',
]);

const SLICE_EVENT_MAP = Object.freeze({
  app: CORE_EVENTS.STATE_APP,
  match: CORE_EVENTS.STATE_MATCH,
  entities: CORE_EVENTS.STATE_ENTITIES,
  command: CORE_EVENTS.STATE_COMMAND,
  meta: CORE_EVENTS.STATE_META,
  net: CORE_EVENTS.STATE_NET,
});

function cloneDeep(value) {
  if (value === null || typeof value !== 'object') return value;
  if (value instanceof Map) {
    const out = new Map();
    for (const [k, v] of value.entries()) out.set(k, cloneDeep(v));
    return out;
  }
  if (Array.isArray(value)) return value.map(cloneDeep);
  const out = {};
  for (const [k, v] of Object.entries(value)) out[k] = cloneDeep(v);
  return out;
}

export function createDefaultProfileData(createdAt = 0) {
  return {
    schemaVersion: STORAGE_KEYS.SCHEMA_VERSION,
    commanderIdentity: {
      callsign: 'Commander',
      friendTag: '#0000',
      profileId: 'uuid-v4',
      createdAt,
    },
    commanderProfile: {
      xp: 0,
      rankId: 1,
      totalMatches: 0,
      totalWins: 0,
      bestSurvivalWave: 0,
      bestSurvivalWaveCoop: 0,
    },
    userSettings: cloneDeep(USER_SETTINGS_DEFAULTS),
    possessionState: {
      activeBotId: '',
      uplinkTimer: 0,
      rebootTimer: 0,
      commandQueue: [],
    },
    squadState: {
      roster: [],
      activeSquadIds: [],
      repairBay: [],
      scrap: 0,
      arenaRating: 1000,
      unlockedUnits: [...STARTER_UNLOCKED_UNITS],
      unlockedChips: [],
      unlockedGadgets: [],
      chassisSpecializations: {},
      juggernautUpgrades: { armor: false, overload: false },
      commandUpgrades: { relayArmor: false, energyBuffer: false, archiveSlots: 0 },
      unlockedCosmetics: [],
      unlockedSkins: [],
      unlockedThemes: [],
      overclockLicenses: [],
      veteranRoster: [],
      hallOfFame: [],
      doctrineLoadouts: [{}, {}, {}],
      squadEmblem: { ...SQUAD_EMBLEM_CATALOG.defaultEmblem },
      supplyLoadouts: {},
    },
    blackMarketStock: { offers: [], ownedMods: [], refreshAfterMatch: false },
    activeContracts: {
      daily: [],
      weekly: [],
      lastDailyDate: '',
      lastWeeklyDate: '',
      lastRerollDate: '',
      unlockedSkins: [],
    },
    clusterState: {
      activeClusterId: '',
      clusters: [],
      clusterLinks: [],
      anchor: [0, 0],
      rotation: 0,
      battleplans: [],
    },
    sectorState: {
      unlockedSectorItems: ['LOW_WALL', 'HIGH_WALL', 'MINE_PROX'],
      savedSectors: [],
    },
    runState: {
      mode: 'solo_std',
      arenaId: 'semi_default',
      seed: 0,
      resupplyPoints: [],
      weatherConfig: {},
      testAllWeapons: false,
    },
    onboardingState: {
      bootcampCompleted: [false, false, false, false, false, false, false, false, false, false],
      bootcampSkipped: false,
      lastTrainingFocus: 'BALANCED_SKIRMISH',
      trainingDailyBonusDate: '',
    },
    missionState: {
      completedMissions: {},
      missionRanks: {},
      capturedBlueprints: [],
      hordeBestWave: 0,
      hordeBestWaveCoop: 0,
    },
    challengeProgress: {},
    customArenas: [],
    customCampaigns: [],
    campaignProgress: {},
    environmentPresets: [],
    savedPrefabs: [],
    savedReplays: [],
    battleLogChronicle: [],
    unitRosterStats: [],
    unlockedTrophies: [],
    leaderboards: {
      arena: [],
      duel1v1: [],
      alliance2v2: [],
      hex2v2v2: [],
      survivalSolo: [],
      survivalCoop: [],
      missions: {},
    },
    rivalsList: [],
    seasonArchive: [],
    onlineState: {
      netMode: 'OFFLINE',
      lastRoomCode: '',
      challengeInbox: [],
      onlineElo: 1000,
    },
    commsSettings: {
      mode: 'TEXT_SCHNELLFUNK',
      isolation: 'NUR_EIGENE_ALLIANZ',
      mutedPeers: [],
    },
    statsState: {
      lastRuns: [],
      perBotInstance: {},
      perBotType: {},
      telemetry: {},
    },
    versionState: { botVersions: {} },
    devOverride: { testAllWeapons: false },
  };
}

function createInitialEntities() {
  return {
    bots: new Map(),
    wrecks: new Map(),
    projectiles: new Map(),
    hazards: new Map(),
    domes: new Map(),
    neutralObjects: new Map(),
    drops: new Map(),
  };
}

function createInitialSlices() {
  return {
    app: {
      screen: 'BOOT',
      level: null,
      modal: null,
      paused: false,
      phaseLabel: 'P0',
    },
    match: {
      mode: 'solo_std',
      phase: 'IDLE',
      seed: 0,
      timer: 0,
      overdrive: false,
      ceasefire: false,
      winner: null,
      teams: [],
      testAllWeapons: false,
    },
    entities: createInitialEntities(),
    command: {
      commandEnergy: COMMAND_POST_CONFIG.energyMaxBase,
      maxCommandEnergy: COMMAND_POST_CONFIG.energyMaxBase,
      relays: [],
      clusterLinks: [],
      goCodes: {},
      activeOverrides: [],
    },
    meta: createDefaultProfileData(),
    net: {
      netMode: 'OFFLINE',
      localSlot: 0,
      peers: [],
      spectators: [],
      disconnectFlags: {},
    },
  };
}

export function createStore(bus = defaultEventBus) {
  let activeBus = bus;
  let store = createInitialSlices();
  const sliceSubscribers = new Map();

  function getState() {
    return store;
  }

  function getSlice(sliceName) {
    return store[sliceName];
  }

  function notifySlice(sliceName, metaTag) {
    const slice = store[sliceName];
    const eventName = SLICE_EVENT_MAP[sliceName];
    if (eventName && activeBus) {
      activeBus.emit(eventName, { slice: sliceName, value: slice, metaTag });
    }
    const bucket = sliceSubscribers.get(sliceName);
    if (bucket && bucket.size > 0) {
      for (const fn of Array.from(bucket)) {
        fn(slice, metaTag);
      }
    }
  }

  function updateSlice(sliceName, patchOrFn, metaTag = 'update') {
    if (!(sliceName in store)) {
      throw new Error(`Unknown state slice: ${sliceName}`);
    }
    const prev = store[sliceName];
    if (typeof patchOrFn === 'function') {
      const next = patchOrFn(prev);
      if (next !== undefined) {
        store[sliceName] = next;
      }
    } else if (patchOrFn && typeof patchOrFn === 'object') {
      store[sliceName] = { ...prev, ...patchOrFn };
    }
    if (sliceName === 'match' && (metaTag === 'mode_start' || metaTag === 'match_reset' || metaTag === 'mode_abort')) {
      store.match.testAllWeapons = false;
      if (store.meta?.runState) store.meta.runState.testAllWeapons = false;
      if (store.meta?.devOverride) store.meta.devOverride.testAllWeapons = false;
    }
    notifySlice(sliceName, metaTag);
    return store[sliceName];
  }

  function subscribe(sliceName, listener) {
    if (typeof listener !== 'function') return () => {};
    let bucket = sliceSubscribers.get(sliceName);
    if (!bucket) {
      bucket = new Set();
      sliceSubscribers.set(sliceName, bucket);
    }
    bucket.add(listener);
    return () => {
      bucket.delete(listener);
      if (bucket.size === 0) sliceSubscribers.delete(sliceName);
    };
  }

  function exportSnapshot() {
    const entities = {};
    for (const key of ENTITY_MAP_KEYS) {
      const map = store.entities[key];
      entities[key] = map instanceof Map ? Array.from(map.entries()).map(([k, v]) => [k, cloneDeep(v)]) : [];
    }
    return {
      app: cloneDeep(store.app),
      match: cloneDeep(store.match),
      entities,
      command: cloneDeep(store.command),
      meta: cloneDeep(store.meta),
      net: cloneDeep(store.net),
    };
  }

  function importSnapshot(snap) {
    if (!snap || typeof snap !== 'object') return store;
    const base = createInitialSlices();
    if (snap.app && typeof snap.app === 'object') base.app = { ...base.app, ...cloneDeep(snap.app) };
    if (snap.match && typeof snap.match === 'object') base.match = { ...base.match, ...cloneDeep(snap.match) };
    if (snap.command && typeof snap.command === 'object') base.command = { ...base.command, ...cloneDeep(snap.command) };
    if (snap.meta && typeof snap.meta === 'object') base.meta = cloneDeep(snap.meta);
    if (snap.net && typeof snap.net === 'object') base.net = { ...base.net, ...cloneDeep(snap.net) };

    if (snap.entities && typeof snap.entities === 'object') {
      for (const key of ENTITY_MAP_KEYS) {
        const rawEntries = snap.entities[key];
        const map = new Map();
        if (Array.isArray(rawEntries)) {
          for (const entry of rawEntries) {
            if (Array.isArray(entry) && entry.length === 2) {
              map.set(entry[0], cloneDeep(entry[1]));
            }
          }
        } else if (rawEntries instanceof Map) {
          for (const [k, v] of rawEntries.entries()) map.set(k, cloneDeep(v));
        }
        base.entities[key] = map;
      }
    }

    store = base;
    for (const sliceName of Object.keys(SLICE_EVENT_MAP)) {
      notifySlice(sliceName, 'import');
    }
    return store;
  }

  function init(ctx = {}) {
    if (ctx.eventBus) activeBus = ctx.eventBus;
    if (ctx.meta) {
      store.meta = cloneDeep(ctx.meta);
      notifySlice('meta', 'init');
    }
    return api;
  }

  function update() {
    // Store updates are event/mutator driven.
  }

  function exportState() {
    return exportSnapshot();
  }

  function importState(s) {
    return importSnapshot(s);
  }

  function dispose() {
    sliceSubscribers.clear();
    store = createInitialSlices();
  }

  const api = {
    getState,
    getSlice,
    updateSlice,
    subscribe,
    exportSnapshot,
    importSnapshot,
    init,
    update,
    exportState,
    importState,
    dispose,
  };

  return api;
}

export const state = createStore(defaultEventBus);

export const getState = () => state.getState();
export const getSlice = (name) => state.getSlice(name);
export const updateSlice = (...args) => state.updateSlice(...args);
export const subscribe = (...args) => state.subscribe(...args);
export const exportSnapshot = () => state.exportSnapshot();
export const importSnapshot = (snap) => state.importSnapshot(snap);
export const init = (ctx) => state.init(ctx);
export const update = (dt, ctx) => state.update(dt, ctx);
export const exportState = () => state.exportState();
export const importState = (s) => state.importState(s);
export const dispose = () => state.dispose();

export default state;
