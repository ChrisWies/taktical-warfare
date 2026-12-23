/**
 * TACTICAL WARFARE (v1.4-final) — Bot Manager, Staggered AI, Multi-Cluster & Doctrines (P2)
 * Source: docs/specs/04_SPEC_CHIPS_AI_WORKER.md §1–§8 & 01_SPEC_BALANCE_DATA.md §5, §10
 */

import {
  ARENA_SCALING,
  CHASSIS_STATS,
  ENV_REFLEX_MODES,
  PERF_CONFIG,
  TRAINING_POWER_MATCH_BAND,
  VOICE_PACKS_PRESETS,
} from '../config/balanceConfig.js';
import { CORE_EVENTS, eventBus as defaultEventBus } from '../core/eventBus.js';
import { TILE } from '../world/arenaRegistry.js';
import {
  buildSectorGraph,
  checkOverclockSynergy,
  evaluateCondition,
  evaluateUnitChips,
  findPath2DBFS,
  TEAM_CODE_MAP,
  UNIT_SNAPSHOT_STRIDE,
} from './aiWorker.js';

export const AI_DOCTRINES = Object.freeze({
  EISENFAUST: Object.freeze({
    id: 'EISENFAUST',
    name: 'Eisenfaust',
    roe: 'SPERRFEUER',
    units: ['siege_tank', 'juggernaut', 'heavy_mortar_walker', 'aegis'],
  }),
  PHANTOM_ZELLE: Object.freeze({
    id: 'PHANTOM_ZELLE',
    name: 'Phantom-Zelle',
    roe: 'FEUER_ERWIDERN',
    units: ['ghost', 'mole_sapper', 'leech', 'hunter'],
  }),
  BLITZ_SCHWARM: Object.freeze({
    id: 'BLITZ_SCHWARM',
    name: 'Blitz-Schwarm',
    roe: 'FEUER_FREI',
    units: ['scout', 'mine_dog', 'spotter_drone', 'light_apc'],
  }),
});

export const CLUSTER_TEMPLATES = Object.freeze({
  Speerspitze: Object.freeze({ formationRotation: 0, initialHeading: 0, roe: 'FEUER_FREI', role: 'front' }),
  'Geist-Flanke': Object.freeze({ formationRotation: 90, initialHeading: 45, roe: 'FEUER_ERWIDERN', role: 'flank' }),
  Feuerschutz: Object.freeze({ formationRotation: 0, initialHeading: 0, roe: 'SPERRFEUER', role: 'back' }),
  'Pendel-Logistik': Object.freeze({ formationRotation: 180, initialHeading: 0, roe: 'FEUER_ERWIDERN', pendulumMode: true, role: 'back' }),
});

function dist2D(ax, az, bx, bz) {
  return Math.hypot(ax - bx, az - bz);
}

export function createBotManager({ bus = defaultEventBus } = {}) {
  let activeBus = bus;
  let arena = null;
  let flatGrid = null;
  let sectorGraph = null;

  let worker = null;
  let workerReady = false;
  let workerFailed = false;
  let usingWorker = false;

  let simTime = 0;
  let tickAccum = 0;
  let currentGroupIndex = 0;
  let clusterEvalAccum = 0;

  let clusters = []; // { id, team, ownerSlot, botIds, roe, goCode, goCodeTimer, targetPriority, stance, pendulumMode, formationRotation, initialHeading, waypoint }
  let clusterLinks = []; // { fromId, toId, type: 'TETHER'|'TRIGGER'|'FALLBACK', maxDist, condition, triggered }
  let disconnectedSlots = new Set();
  let lastIntents = new Map(); // botId -> intent
  let chipDiagnostics = new Map(); // botId -> { firedCounts, lastErr }

  function flattenArenaGrid(targetArena) {
    if (!targetArena?.grid) return null;
    const { width, height, grid } = targetArena;
    const out = new Uint8Array(width * height);
    for (let z = 0; z < height; z += 1) {
      out.set(grid[z], z * width);
    }
    return out;
  }

  function initWorkerIfNeeded(activeCount) {
    if (activeCount < PERF_CONFIG.workerThreshold) return;
    if (worker || workerFailed) return;
    if (typeof Worker === 'undefined') {
      workerFailed = true;
      return;
    }
    try {
      worker = new Worker(new URL('./aiWorker.js', import.meta.url), { type: 'module' });
      worker.onmessage = (evt) => {
        const msg = evt.data;
        if (!msg) return;
        if (msg.type === 'MAP_READY') {
          workerReady = true;
        } else if (msg.type === 'BATCH_INTENTS') {
          for (const intent of msg.intents ?? []) {
            lastIntents.set(intent.unitId, intent);
          }
        }
      };
      worker.onerror = () => {
        workerFailed = true;
        usingWorker = false;
        worker?.terminate?.();
        worker = null;
      };
      if (flatGrid && arena) {
        worker.postMessage({
          type: 'INIT_MAP',
          gridUint8: flatGrid,
          width: arena.width,
          height: arena.height,
          sectorGraph,
        });
      }
      usingWorker = true;
    } catch {
      workerFailed = true;
      usingWorker = false;
    }
  }

  function buildSensorContext(bot, allBots, ctx = {}) {
    const env = ctx.environmentSystem ?? null;
    const items = ctx.itemsSystem ?? null;
    const sight = env
      ? env.computeEffectiveSightRange(bot, {
          inSmoke: (items?.getSmokeClouds?.() ?? []).some((s) => dist2D(bot.x, bot.z, s.x, s.z) <= s.radius),
        })
      : bot.sightRange ?? CHASSIS_STATS[bot.chassisId]?.sightRange ?? 20;

    let nearestEnemy = null;
    let nearestEnemyDist = Infinity;
    let hasMarkedTarget = false;
    let allyDownNear = false;
    let nearDomeShield = false;
    let undergroundNear = false;

    for (const other of allBots) {
      if (other.id === bot.id) continue;
      const d = dist2D(bot.x, bot.z, other.x, other.z);
      const isEnemy =
        bot.team === 'NEUTRAL_HOSTILE'
          ? other.team !== 'NEUTRAL_HOSTILE'
          : other.team !== bot.team;

      if (other.hp <= 0) {
        if (!isEnemy && d <= 20) allyDownNear = true;
        continue;
      }

      if (isEnemy) {
        if (other.isBurrowed && d <= 15) undergroundNear = true;
        if (other.markedTimer > 0) hasMarkedTarget = true;
        if (d < nearestEnemyDist) {
          nearestEnemyDist = d;
          nearestEnemy = other;
        }
      }
    }

    for (const dome of items?.getActiveDomes?.() ?? []) {
      if (dome.team === bot.team && dist2D(bot.x, bot.z, dome.x, dome.z) <= dome.radius) {
        nearDomeShield = true;
        break;
      }
    }

    const hasLos = Boolean(
      nearestEnemy &&
        nearestEnemyDist <= sight &&
        (ctx.weaponsSystem?.checkLineOfSight?.(bot, nearestEnemy, { maxDist: sight }) ?? true),
    );

    return {
      sightRange: sight,
      nearestEnemyId: nearestEnemy?.id ?? null,
      nearestEnemyDist,
      nearestEnemyX: nearestEnemy?.x,
      nearestEnemyZ: nearestEnemy?.z,
      hasLos,
      hasMarkedTarget,
      allyDownNear,
      inCover: false,
      timeSinceHit: simTime - (bot.lastHitAt ?? -10),
      nearDomeShield,
      undergroundNear,
    };
  }

  function applyEnvironmentalReflex(bot, envSystem) {
    const mode = bot.envReflex ?? 'AUTO_TACTICAL';
    if (!ENV_REFLEX_MODES[mode]) return;
    const phase = envSystem?.getTimePhase?.() ?? 'DAY';
    const weather = envSystem?.getWeather?.() ?? 'CLEAR';
    const chassis = CHASSIS_STATS[bot.chassisId] ?? CHASSIS_STATS.hunter;

    if (mode === 'AGGRESSIVE_LIGHTS') {
      bot.headlightsOn = true;
    } else if (mode === 'STEALTH_DARK') {
      bot.headlightsOn = phase !== 'NIGHT';
    } else {
      // AUTO_TACTICAL: scout/ghost lights off at night, vehicles on
      if (phase === 'NIGHT') {
        bot.headlightsOn = chassis.unitClass === 'Vehicle';
      } else {
        bot.headlightsOn = false;
      }
      if ((weather === 'SANDSTORM' || weather === 'DENSE_FOG') && chassis.sightRange >= 25) {
        bot.advanceToSightEdge = true;
      } else {
        bot.advanceToSightEdge = false;
      }
    }
  }

  function hasCycleInLinks(newFromId, newToId) {
    const adj = new Map();
    for (const l of clusterLinks) {
      if (!adj.has(l.fromId)) adj.set(l.fromId, []);
      adj.get(l.fromId).push(l.toId);
    }
    if (!adj.has(newFromId)) adj.set(newFromId, []);
    adj.get(newFromId).push(newToId);

    const visited = new Set();
    const stack = [newToId];
    while (stack.length > 0) {
      const cur = stack.pop();
      if (cur === newFromId) return true;
      if (visited.has(cur)) continue;
      visited.add(cur);
      for (const nxt of adj.get(cur) ?? []) stack.push(nxt);
    }
    return false;
  }

  function addCluster(clusterDef, mode = 'solo_std') {
    const limit = ARENA_SCALING[mode]?.clusters ?? 3;
    if (clusters.length >= limit) {
      return { ok: false, reason: 'cluster_limit_reached', limit };
    }
    const c = {
      id: clusterDef.id ?? `cluster_${clusters.length + 1}`,
      team: clusterDef.team ?? 'TEAM_BLUE',
      ownerSlot: clusterDef.ownerSlot ?? 0,
      botIds: Array.isArray(clusterDef.botIds) ? clusterDef.botIds.slice() : [],
      roe: clusterDef.roe ?? 'FEUER_FREI',
      goCode: clusterDef.goCode ?? 'NONE',
      goCodeTimer: 0,
      targetPriority: clusterDef.targetPriority ?? 'NAECHSTER',
      stance: clusterDef.stance ?? 'VORSTOSS',
      pendulumMode: Boolean(clusterDef.pendulumMode),
      formationRotation: clusterDef.formationRotation ?? 0,
      initialHeading: clusterDef.initialHeading ?? 0,
      waypoint: clusterDef.waypoint ?? null,
      tetherPaused: false,
      anchorDead: false,
    };
    clusters.push(c);
    return { ok: true, cluster: c };
  }

  function addClusterLink({ fromId, toId, type = 'TETHER', maxDist = 15, condition = 'C_ENEMY_NEAR' }) {
    if (fromId === toId || hasCycleInLinks(fromId, toId)) {
      return { ok: false, reason: 'cycle_blocked' };
    }
    const link = { fromId, toId, type, maxDist, condition, triggered: false };
    clusterLinks.push(link);
    return { ok: true, link };
  }

  function getClusterCentroid(cluster, botMap) {
    let sx = 0;
    let sz = 0;
    let count = 0;
    for (const id of cluster.botIds) {
      const b = botMap.get(id);
      if (b && b.hp > 0) {
        sx += b.x;
        sz += b.z;
        count += 1;
      }
    }
    return count > 0 ? { x: sx / count, z: sz / count, alive: count } : { x: 0, z: 0, alive: 0 };
  }

  function evaluateClusters(allBots, dt) {
    const botMap = new Map(allBots.map((b) => [b.id, b]));
    const clusterMap = new Map(clusters.map((c) => [c.id, c]));

    for (const c of clusters) {
      c.tetherPaused = false;
      if (c.goCode !== 'NONE') {
        c.goCodeTimer += dt;
        if (c.goCodeTimer >= 8.0) {
          c.goCode = 'NONE';
          c.goCodeTimer = 0;
          c.goTimedOut = true;
        }
      }
    }

    for (const link of clusterLinks) {
      const fromC = clusterMap.get(link.fromId);
      const toC = clusterMap.get(link.toId);
      if (!fromC || !toC) continue;

      const fromCent = getClusterCentroid(fromC, botMap);
      const toCent = getClusterCentroid(toC, botMap);

      if (link.type === 'TETHER') {
        if (toCent.alive === 0) {
          fromC.anchorDead = true; // "Freie Operation"
        } else if (fromCent.alive > 0 && dist2D(fromCent.x, fromCent.z, toCent.x, toCent.z) > link.maxDist) {
          fromC.tetherPaused = true;
        }
      } else if (link.type === 'TRIGGER' && !link.triggered) {
        for (const id of toC.botIds) {
          const b = botMap.get(id);
          if (b && b.hp > 0 && evaluateCondition(link.condition, { hpRatio: b.hp / b.maxHp, ammoRatio: 1 }, { nearestEnemyDist: 10 })) {
            link.triggered = true;
            fromC.stance = 'VORSTOSS';
            break;
          }
        }
      } else if (link.type === 'FALLBACK') {
        for (const id of fromC.botIds) {
          const b = botMap.get(id);
          if (b && b.hp > 0 && b.hp / b.maxHp < 0.3 && toCent.alive > 0) {
            fromC.waypoint = { x: toCent.x, z: toCent.z };
            break;
          }
        }
      }
    }
  }

  function computePreBattleGhostPath(cluster, allBots, goalX, goalZ) {
    if (!flatGrid || !arena) return [];
    const botMap = new Map(allBots.map((b) => [b.id, b]));
    const cent = getClusterCentroid(cluster, botMap);
    if (cent.alive === 0) return [];
    return findPath2DBFS(flatGrid, arena.width, arena.height, cent.x, cent.z, goalX, goalZ, { sectorGraph }).slice(0, 12);
  }

  function synthesizeDoctrineSquad({ doctrineId = 'EISENFAUST', playerPowerScore = 600, difficultyFactor = 1.0 } = {}) {
    const doc = AI_DOCTRINES[doctrineId] ?? AI_DOCTRINES.EISENFAUST;
    const targetScore = playerPowerScore * difficultyFactor;
    const minScore = targetScore * TRAINING_POWER_MATCH_BAND[0];
    const maxScore = targetScore * TRAINING_POWER_MATCH_BAND[1];

    const squad = [];
    let currentScore = 0;
    let idx = 0;
    while (currentScore < minScore && squad.length < 8) {
      const chassisId = doc.units[idx % doc.units.length];
      const cost = CHASSIS_STATS[chassisId]?.baseCost ?? 85;
      if (currentScore + cost > maxScore && squad.length >= 2) break;
      squad.push({
        chassisId,
        roe: doc.roe,
        isLoanerBot: idx === 0 && currentScore === 0, // [LEIH-BOT] marker support
      });
      currentScore += cost;
      idx += 1;
    }
    return { doctrine: doc.id, squad, estimatedPowerScore: currentScore };
  }

  function setSlotDisconnected(slotId, disconnected, voicePack = 'MILITAERISCH_KUEHL') {
    if (disconnected) {
      disconnectedSlots.add(slotId);
      const pack = VOICE_PACKS_PRESETS[voicePack] ?? VOICE_PACKS_PRESETS.MILITAERISCH_KUEHL;
      activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'radio_chirp', slotId });
      activeBus?.emit('comms:voiceLine', { slotId, pack: pack.id, text: '[KI-UEBERNAHME // OFFLINE]' });
    } else {
      disconnectedSlots.delete(slotId);
    }
  }

  function notifyLowWallFlattened(gx, gz) {
    if (!arena?.grid || !flatGrid) return;
    arena.grid[gz][gx] = TILE.FLOOR;
    flatGrid[gz * arena.width + gx] = TILE.FLOOR;
    sectorGraph = buildSectorGraph(flatGrid, arena.width, arena.height);
    if (worker && workerReady) {
      worker.postMessage({
        type: 'INIT_MAP',
        gridUint8: flatGrid,
        width: arena.width,
        height: arena.height,
        sectorGraph,
      });
    }
  }

  function evaluateGroupSync(groupBots, allBots, ctx) {
    for (const bot of groupBots) {
      if (bot.hp <= 0 || bot.isPlayerControlled) continue;
      applyEnvironmentalReflex(bot, ctx.environmentSystem);

      const sensorCtx = buildSensorContext(bot, allBots, ctx);
      const ammoRatio = bot.ammoRatio ?? 1;
      const botChips = Array.isArray(bot.chips) && bot.chips.length > 0 ? bot.chips : (bot.chipStack ?? []);
      const unitView = {
        id: bot.id,
        chassisId: bot.chassisId,
        hpRatio: bot.maxHp > 0 ? bot.hp / bot.maxHp : 1,
        ammoRatio,
        sightRange: sensorCtx.sightRange,
        shieldActive: Boolean(bot.aegisShieldActive || (bot.shieldHits ?? 0) > 0),
        roe: bot.roe ?? 'FEUER_FREI',
        rank: bot.fragCount ?? 0,
        chips: botChips,
        overrideChipSlot: bot.overrideChipSlot,
        overrideExpiresAt: bot.overrideExpiresAt,
        lastFiredChipId: bot.lastFiredChipId,
        lastFiredChipIdx: bot.lastFiredChipIdx,
        lastChipSwitchAt: bot.lastChipSwitchAt,
      };

      const intent = evaluateUnitChips(unitView, sensorCtx, simTime);

      // Overclock synergy check (+10%)
      const chipIds = [];
      for (const c of botChips) {
        if (c?.chipId) chipIds.push(c.chipId);
        if (Array.isArray(c?.conditions)) {
          for (const cid of c.conditions) {
            if (cid) chipIds.push(cid);
          }
        }
      }
      const syn = checkOverclockSynergy(chipIds);
      if (syn.active) {
        intent.overclockBonus = syn.bonus;
      }

      if (intent.chipFiredId !== bot.lastFiredChipId) {
        bot.lastFiredChipId = intent.chipFiredId;
        bot.lastFiredChipIdx = intent.chipFiredIdx;
        bot.lastChipSwitchAt = simTime;
      }

      // Compute next 2D-BFS waypoint if goal exists
      const goal = bot.goal ?? (sensorCtx.nearestEnemyX !== undefined ? { x: sensorCtx.nearestEnemyX, z: sensorCtx.nearestEnemyZ } : null);
      if (goal && flatGrid && arena) {
        const isVeh = CHASSIS_STATS[bot.chassisId]?.unitClass === 'Vehicle';
        const path = findPath2DBFS(flatGrid, arena.width, arena.height, bot.x, bot.z, goal.x, goal.z, {
          sectorGraph,
          vehicle: isVeh,
        });
        if (path.length > 0) {
          intent.moveX = path[0].x;
          intent.moveZ = path[0].z;
        }
      }

      lastIntents.set(bot.id, intent);
      const diag = chipDiagnostics.get(bot.id) ?? { firedCounts: {}, lastErr: 'OK' };
      diag.firedCounts[intent.chipFiredId] = (diag.firedCounts[intent.chipFiredId] ?? 0) + 1;
      diag.lastErr = intent.chipErrCode;
      chipDiagnostics.set(bot.id, diag);
    }
  }

  function evaluateGroupWorker(groupBots, allBots, groupIndex, ctx) {
    const snap = new Float32Array(groupBots.length * UNIT_SNAPSHOT_STRIDE);
    const unitsPayload = [];
    for (let i = 0; i < groupBots.length; i += 1) {
      const b = groupBots[i];
      const off = i * UNIT_SNAPSHOT_STRIDE;
      const sensorCtx = buildSensorContext(b, allBots, ctx);
      snap[off + 0] = i;
      snap[off + 1] = TEAM_CODE_MAP[b.team] ?? 0;
      snap[off + 2] = b.x;
      snap[off + 3] = b.z;
      snap[off + 4] = b.yaw ?? 0;
      snap[off + 5] = b.maxHp > 0 ? b.hp / b.maxHp : 1;
      snap[off + 6] = b.ammoRatio ?? 1;
      snap[off + 7] = b.isBurrowed ? 1 : 0;
      snap[off + 8] = sensorCtx.sightRange;
      const botChips = Array.isArray(b.chips) && b.chips.length > 0 ? b.chips : (b.chipStack ?? []);
      unitsPayload.push({
        id: b.id,
        chassisId: b.chassisId,
        x: b.x,
        z: b.z,
        roe: b.roe ?? 'FEUER_FREI',
        chips: botChips,
        sensorCtx,
        goalX: b.goal?.x ?? sensorCtx.nearestEnemyX,
        goalZ: b.goal?.z ?? sensorCtx.nearestEnemyZ,
        isVehicle: CHASSIS_STATS[b.chassisId]?.unitClass === 'Vehicle',
      });
    }
    worker.postMessage(
      {
        type: 'TICK_BATCH',
        groupIndex,
        units: unitsPayload,
        snapshotFloat32: snap,
        nowSec: simTime,
      },
      [snap.buffer],
    );
  }

  function init(ctx = {}) {
    activeBus = ctx.bus ?? ctx.eventBus ?? defaultEventBus;
    arena = ctx.arena ?? null;
    flatGrid = flattenArenaGrid(arena);
    sectorGraph = flatGrid && arena ? buildSectorGraph(flatGrid, arena.width, arena.height) : null;
    simTime = 0;
    tickAccum = 0;
    currentGroupIndex = 0;
    clusterEvalAccum = 0;
    clusters = [];
    clusterLinks = [];
    disconnectedSlots.clear();
    lastIntents.clear();
    chipDiagnostics.clear();
  }

  function update(dt, ctx = {}) {
    if (!Number.isFinite(dt) || dt <= 0) return;
    simTime += dt;

    const allBots = ctx.bots ?? [];
    const activeCount = allBots.filter((b) => b.hp > 0).length;
    initWorkerIfNeeded(activeCount);

    // 1. Staggered AI (4 groups, 1 group per 0.2s tick)
    tickAccum += dt;
    if (tickAccum >= PERF_CONFIG.aiTickSec) {
      tickAccum = 0;
      const groupBots = allBots.filter((_, idx) => idx % PERF_CONFIG.staggerGroups === currentGroupIndex);
      if (usingWorker && worker && workerReady) {
        evaluateGroupWorker(groupBots, allBots, currentGroupIndex, ctx);
      } else {
        evaluateGroupSync(groupBots, allBots, ctx);
      }
      currentGroupIndex = (currentGroupIndex + 1) % PERF_CONFIG.staggerGroups;
    }

    // 2. Multi-Cluster Choreography (1x/s eval)
    clusterEvalAccum += dt;
    if (clusterEvalAccum >= PERF_CONFIG.clusterEvalSec) {
      evaluateClusters(allBots, clusterEvalAccum);
      clusterEvalAccum = 0;
    }
  }

  function exportState() {
    return {
      simTime,
      usingWorker,
      clusters: clusters.map((c) => ({ ...c, botIds: c.botIds.slice() })),
      clusterLinks: clusterLinks.map((l) => ({ ...l })),
      disconnectedSlots: Array.from(disconnectedSlots),
    };
  }

  function importState(s) {
    if (!s || typeof s !== 'object') return;
    if (Number.isFinite(s.simTime)) simTime = s.simTime;
    clusters = Array.isArray(s.clusters) ? s.clusters.map((c) => ({ ...c })) : [];
    clusterLinks = Array.isArray(s.clusterLinks) ? s.clusterLinks.map((l) => ({ ...l })) : [];
    disconnectedSlots = new Set(Array.isArray(s.disconnectedSlots) ? s.disconnectedSlots : []);
  }

  function dispose() {
    worker?.terminate?.();
    worker = null;
    workerReady = false;
    usingWorker = false;
    clusters = [];
    clusterLinks = [];
    lastIntents.clear();
    chipDiagnostics.clear();
    arena = null;
    flatGrid = null;
  }

  return {
    init,
    update,
    exportState,
    importState,
    dispose,
    addCluster,
    addClusterLink,
    computePreBattleGhostPath,
    synthesizeDoctrineSquad,
    setSlotDisconnected,
    isSlotDisconnected: (slotId) => disconnectedSlots.has(slotId),
    notifyLowWallFlattened,
    getClusters: () => clusters.slice(),
    getClusterLinks: () => clusterLinks.slice(),
    getIntent: (botId) => lastIntents.get(botId) ?? null,
    getDiagnostics: (botId) => chipDiagnostics.get(botId) ?? null,
    isUsingWorker: () => usingWorker,
  };
}

export const botManager = createBotManager();
