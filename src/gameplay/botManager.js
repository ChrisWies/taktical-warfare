/**
 * TACTICAL WARFARE (v1.4-final) — Bot Manager, Staggered AI, Multi-Cluster & Doctrines (P2)
 * Source: docs/specs/04_SPEC_CHIPS_AI_WORKER.md §1–§8 & 01_SPEC_BALANCE_DATA.md §5, §10
 */

import { TRAINING_POWER_MATCH_BAND } from '../config/metaProgressionConfig.js';
import { VOICE_PACKS_PRESETS } from '../config/uiAudioConfig.js';
import { ARENA_SCALING, CHASSIS_STATS, PERF_CONFIG } from '../config/unitsConfig.js';
import { CORE_EVENTS, eventBus as defaultEventBus } from '../core/eventBus.js';
import { TILE } from '../world/arenaRegistry.js';
import {
  buildSectorGraph,
  findPath2DBFS,
  TEAM_CODE_MAP,
  UNIT_SNAPSHOT_STRIDE,
} from './aiWorker.js';
import {
  computeLeadTargetPos,
  evaluateCondition,
  evaluateUnitFullIntent,
  isVehicleChassis,
} from './chipEvaluatorCore.js';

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

export function createBotManager({ bus = defaultEventBus, workerFactory = null } = {}) {
  let activeBus = bus;
  let arena = null;
  let flatGrid = null;
  let indoorMask = null;
  let sectorGraph = null;
  let mapRevision = 1;
  let staleBatchesDiscarded = 0;
  let lastBotsById = new Map();
  let lastEnvSystem = null;

  let worker = null;
  let workerReady = false;
  let workerFailed = false;
  let usingWorker = false;

  let simTime = 0;
  let tickAccum = 0;
  let currentGroupIndex = 0;
  let clusterEvalAccum = 0;
  let intentSeq = 0;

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

  function postInitMapToWorker() {
    if (!worker || !flatGrid || !arena) return;
    workerReady = false;
    worker.postMessage({
      type: 'INIT_MAP',
      mapRevision,
      gridUint8: flatGrid,
      width: arena.width,
      height: arena.height,
      startZone: arena.startZone ?? null,
      sectorGraph,
      indoorMask,
    });
  }

  function initWorkerIfNeeded(activeCount) {
    if (activeCount < PERF_CONFIG.workerThreshold) return;
    if (worker || workerFailed) return;
    if (!workerFactory && typeof Worker === 'undefined') {
      workerFailed = true;
      return;
    }
    try {
      worker = workerFactory
        ? workerFactory()
        : new Worker(new URL('./aiWorker.js', import.meta.url), { type: 'module' });
      worker.onmessage = (evt) => {
        const msg = evt?.data;
        if (!msg) return;
        if (msg.type === 'MAP_READY') {
          if (msg.mapRevision === undefined || msg.mapRevision === mapRevision) {
            workerReady = true;
          }
        } else if (msg.type === 'BATCH_INTENTS') {
          if (msg.mapRevision !== undefined && msg.mapRevision !== mapRevision) {
            staleBatchesDiscarded += 1;
            return;
          }
          for (const intent of msg.intents ?? []) {
            const bot = lastBotsById.get(intent.unitId) ?? null;
            applyEvaluatedIntent(bot, intent, lastEnvSystem);
          }
        }
      };
      worker.onerror = () => {
        workerFailed = true;
        workerReady = false;
        usingWorker = false;
        worker?.terminate?.();
        worker = null;
      };
      postInitMapToWorker();
      usingWorker = true;
    } catch {
      workerFailed = true;
      workerReady = false;
      usingWorker = false;
    }
  }

  function isTileCover(t) {
    return t === TILE.LOW_WALL || t === TILE.CRATE;
  }

  function isWalkableCell(gx, gz) {
    if (!arena?.grid || gz < 0 || gz >= arena.height || gx < 0 || gx >= arena.width) return false;
    const t = arena.grid[gz][gx];
    return t !== TILE.WALL && t !== TILE.HIGH_WALL && t !== TILE.CORE_WALL && t !== TILE.LOW_WALL && t !== TILE.CRATE && t !== TILE.SILL && t !== TILE.WINDOW && t !== TILE.WATER && t !== TILE.GATE && t !== TILE.INVULNERABLE_GATE;
  }

  function isCellInCover(gx, gz) {
    if (!arena?.grid) return false;
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (const [dx, dz] of dirs) {
      const nx = gx + dx;
      const nz = gz + dz;
      if (nz >= 0 && nz < arena.height && nx >= 0 && nx < arena.width && isTileCover(arena.grid[nz][nx])) {
        return true;
      }
    }
    return false;
  }

  function findNearestCoverPos(botX, botZ) {
    if (!arena?.grid) return null;
    const bx = Math.floor(botX);
    const bz = Math.floor(botZ);
    let best = null;
    let bestDist = Infinity;
    for (let dz = -8; dz <= 8; dz += 1) {
      for (let dx = -8; dx <= 8; dx += 1) {
        const cx = bx + dx;
        const cz = bz + dz;
        if (!isWalkableCell(cx, cz) || !isCellInCover(cx, cz)) continue;
        const d = Math.hypot(dx, dz);
        if (d < bestDist) {
          bestDist = d;
          best = { x: cx + 0.5, z: cz + 0.5 };
        }
      }
    }
    return best;
  }

  function findObjectivePos(bot = null) {
    const team = bot?.team ?? 'TEAM_BLUE';
    if (team === 'TEAM_RED' || team === 'NEUTRAL_HOSTILE') {
      if (arena?.startZone && Number.isFinite(arena.startZone.cx) && Number.isFinite(arena.startZone.cz)) {
        return { x: arena.startZone.cx, z: arena.startZone.cz };
      }
      return { x: (arena?.width ?? 40) * 0.5, z: (arena?.height ?? 40) * 0.5 };
    }
    if (arena?.extractionPoint && Number.isFinite(arena.extractionPoint.x) && Number.isFinite(arena.extractionPoint.z)) {
      return { x: arena.extractionPoint.x, z: arena.extractionPoint.z };
    }
    if (arena?.grid) {
      for (let z = 0; z < arena.height; z += 1) {
        for (let x = 0; x < arena.width; x += 1) {
          const t = arena.grid[z][x];
          if (t === TILE.PEDESTAL || t === TILE.RESUPPLY || t === TILE.SWITCH) {
            return { x: x + 0.5, z: z + 0.5 };
          }
        }
      }
    }
    return { x: (arena?.width ?? 40) * 0.5, z: (arena?.height ?? 40) * 0.5 };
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
    let nearestAlly = null;
    let nearestAllyDist = Infinity;
    let nearestHurtAlly = null;
    let nearestHurtAllyDist = Infinity;
    let nearestLowAmmoAlly = null;
    let nearestLowAmmoAllyDist = Infinity;
    let hasMarkedTarget = false;
    let allyDownNear = false;
    let nearDomeShield = false;
    let undergroundNear = false;
    let nearestUndergroundDist = Infinity;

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
        if (other.isBurrowed && d <= 15) {
          undergroundNear = true;
          if (d < nearestUndergroundDist) nearestUndergroundDist = d;
        }
        if (other.markedTimer > 0) hasMarkedTarget = true;
        if (d < nearestEnemyDist) {
          nearestEnemyDist = d;
          nearestEnemy = other;
        }
      } else {
        if (d < nearestAllyDist) {
          nearestAllyDist = d;
          nearestAlly = other;
        }
        if (other.maxHp > 0 && other.hp / other.maxHp < 0.85 && d < nearestHurtAllyDist) {
          nearestHurtAllyDist = d;
          nearestHurtAlly = other;
        }
        if ((other.ammoRatio ?? 1) < 0.75 && d < nearestLowAmmoAllyDist) {
          nearestLowAmmoAllyDist = d;
          nearestLowAmmoAlly = other;
        }
      }
    }

    for (const dome of items?.getActiveDomes?.() ?? []) {
      if (dome.team === bot.team && dist2D(bot.x, bot.z, dome.x, dome.z) <= dome.radius) {
        nearDomeShield = true;
        break;
      }
    }

    const fromEye = { x: bot.x, y: (bot.y ?? 0) + 1.4, z: bot.z };
    const toEye = nearestEnemy ? { x: nearestEnemy.x, y: (nearestEnemy.y ?? 0) + 1.4, z: nearestEnemy.z } : null;
    const hasLos = Boolean(
      nearestEnemy &&
        toEye &&
        nearestEnemyDist <= sight &&
        (ctx.weaponsSystem?.checkLineOfSight?.(fromEye, toEye, { maxDist: sight, grid: arena?.grid }) ?? true),
    );

    const bx = Math.floor(bot.x);
    const bz = Math.floor(bot.z);
    const inCover = isCellInCover(bx, bz);
    const objectivePos = findObjectivePos(bot);

    // Check whether an ally unit blocks a direct firing line to the nearest enemy
    const activeWpnDef = ctx.weaponsSystem?.resolveActiveWeaponDef?.(bot)?.def ?? null;
    let hasClearFireLine = hasLos;
    if (hasLos && nearestEnemy && !activeWpnDef?.indirectArc) {
      const segX = nearestEnemy.x - bot.x;
      const segZ = nearestEnemy.z - bot.z;
      const segLenSq = segX * segX + segZ * segZ;
      const segLen = Math.sqrt(segLenSq) || 1;
      for (const other of allBots) {
        if (!other || other.id === bot.id || other.hp <= 0 || other.team !== bot.team) continue;
        if (Math.abs((other.y ?? 0) - (bot.y ?? 0)) > 1.8) continue;
        const proj = ((other.x - bot.x) * segX + (other.z - bot.z) * segZ) / segLen;
        if (proj <= 0.4 || proj >= segLen - 0.5) continue;
        const cx = bot.x + (segX / segLen) * proj;
        const cz = bot.z + (segZ / segLen) * proj;
        const allyR = getEffectiveRadius(other);
        if (dist2D(other.x, other.z, cx, cz) < allyR + 0.35) {
          hasClearFireLine = false;
          break;
        }
      }
    }

    let mortarArcBlocked = false;
    if (activeWpnDef?.indirectArc && nearestEnemy && ctx.weaponsSystem?.computeMortarArc) {
      const fromMuzzle = { x: bot.x, y: (bot.y ?? 0) + 1.35, z: bot.z };
      const aimX = nearestEnemy.x - fromMuzzle.x;
      const aimZ = nearestEnemy.z - fromMuzzle.z;
      const aimL = Math.hypot(aimX, aimZ) || 1;
      const arc = ctx.weaponsSystem.computeMortarArc(
        fromMuzzle,
        { x: aimX / aimL, y: 0.45, z: aimZ / aimL },
        activeWpnDef,
        { shooter: bot, targetPos: { x: nearestEnemy.x, y: nearestEnemy.y ?? 0, z: nearestEnemy.z }, grid: arena?.grid },
      );
      if (arc?.blockedByObstacle) mortarArcBlocked = true;
    }

    return {
      sightRange: sight,
      nearestEnemyId: nearestEnemy?.id ?? null,
      nearestEnemyDist,
      nearestEnemyX: nearestEnemy?.x,
      nearestEnemyY: nearestEnemy?.y ?? 0,
      nearestEnemyZ: nearestEnemy?.z,
      nearestEnemyVx: nearestEnemy?.vel?.x ?? nearestEnemy?.vx ?? 0,
      nearestEnemyVy: nearestEnemy?.vel?.y ?? nearestEnemy?.vy ?? 0,
      nearestEnemyVz: nearestEnemy?.vel?.z ?? nearestEnemy?.vz ?? 0,
      nearestAlly: nearestAlly ? { id: nearestAlly.id, x: nearestAlly.x, z: nearestAlly.z, dist: nearestAllyDist, radius: getEffectiveRadius(nearestAlly) } : null,
      nearestHurtAlly: nearestHurtAlly ? { id: nearestHurtAlly.id, x: nearestHurtAlly.x, z: nearestHurtAlly.z, dist: nearestHurtAllyDist, radius: getEffectiveRadius(nearestHurtAlly) } : null,
      nearestLowAmmoAlly: nearestLowAmmoAlly ? { id: nearestLowAmmoAlly.id, x: nearestLowAmmoAlly.x, z: nearestLowAmmoAlly.z, dist: nearestLowAmmoAllyDist, radius: getEffectiveRadius(nearestLowAmmoAlly) } : null,
      hasLos,
      hasClearFireLine,
      mortarArcBlocked,
      hasMarkedTarget,
      allyDownNear,
      inCover,
      nearestCoverPos: inCover ? { x: bx + 0.5, z: bz + 0.5 } : findNearestCoverPos(bot.x, bot.z),
      objectivePos,
      timeSinceHit: simTime - (bot.lastHitAt ?? -10),
      nearDomeShield,
      undergroundNear,
      nearestUndergroundDist: undergroundNear ? nearestUndergroundDist : undefined,
    };
  }

  function buildEnvMeta(bot, envSystem) {
    const isDrone = bot.chassisId === 'spotter_drone' || bot.chassisId === 'interceptor_drone' || bot.chassisId === 'cargo_drone';
    const phase = envSystem?.getTimePhase?.() ?? 'DAY';
    const weather = envSystem?.getWeather?.() ?? 'CLEAR';
    const envSpeedMult = isDrone
      ? (envSystem?.getDroneWindMultiplier?.(bot.yaw ?? 0) ?? 1.0)
      : (envSystem?.getSpeedMultiplierAt?.(bot.x, bot.z) ?? 1.0);
    const isSlippery = Boolean(!isDrone && (envSystem?.isOnIce?.(bot.x, bot.z) || weather === 'RAIN_HEAVY' || weather === 'BLIZZARD'));
    const hasFlareNear = Boolean(
      envSystem && (envSystem.getActiveLightZones?.() ?? []).some((lz) => dist2D(bot.x, bot.z, lz.x, lz.z) <= lz.radius),
    );
    return {
      phase,
      weather,
      hasFlareNear,
      envSpeedMult,
      isSlippery,
      canDeployFlare: Boolean(envSystem),
    };
  }

  function buildUnitEvalPayload(bot, sensorCtx, envMeta) {
    const botChips = Array.isArray(bot.chips) && bot.chips.length > 0 ? bot.chips : (bot.chipStack ?? []);
    const cid = bot.chassisId;
    const avoidIndoor = cid === 'siege_tank' || cid === 'light_apc' || cid === 'heavy_mortar_walker' || cid === 'mortar';
    return {
      id: bot.id,
      chassisId: cid,
      team: bot.team,
      ownerSlot: bot.ownerSlot ?? 0,
      x: bot.x,
      z: bot.z,
      yaw: bot.yaw ?? 0,
      radius: getEffectiveRadius(bot),
      avoidIndoor,
      homePos: bot.homePos ? { x: bot.homePos.x, z: bot.homePos.z } : null,
      goal: bot.goal ? { x: bot.goal.x, z: bot.goal.z } : null,
      stance: bot.stance ?? 'VORSTOSS',
      deployed: Boolean(bot.deployed),
      activeWeaponId: bot.activeWeaponId ?? null,
      envReflex: bot.envReflex ?? 'AUTO_TACTICAL',
      flareCooldown: bot.flareCooldown ?? 0,
      hpRatio: bot.maxHp > 0 ? bot.hp / bot.maxHp : 1,
      ammoRatio: bot.ammoRatio ?? 1,
      sightRange: sensorCtx.sightRange,
      shieldActive: Boolean(bot.aegisShieldActive || (bot.shieldHits ?? 0) > 0),
      roe: bot.roe ?? 'FEUER_FREI',
      rank: bot.fragCount ?? 0,
      chips: botChips,
      overrideChipSlot: bot.overrideChipSlot ?? null,
      overrideExpiresAt: bot.overrideExpiresAt ?? 0,
      lastFiredChipId: bot.lastFiredChipId ?? null,
      lastFiredChipIdx: bot.lastFiredChipIdx ?? null,
      lastChipSwitchAt: bot.lastChipSwitchAt ?? -10,
      isVehicle: isVehicleChassis(cid),
      sensorCtx,
      envMeta,
    };
  }

  function applyEvaluatedIntent(bot, intent, envSystem) {
    if (!intent) return;
    intent.seq = ++intentSeq;
    intent.mapRevision = mapRevision;

    if (bot) {
      if (intent.chipFiredId !== bot.lastFiredChipId) {
        bot.lastFiredChipId = intent.chipFiredId;
        bot.lastFiredChipIdx = intent.chipFiredIdx;
        bot.lastChipSwitchAt = intent.evaluatedAtSec ?? simTime;
      }
      bot.headlightsOn = Boolean(intent.headlightsOn);
      bot.advanceToSightEdge = Boolean(intent.advanceToSightEdge);
      bot.envSpeedMult = intent.envSpeedMult ?? 1.0;
      bot.isSlippery = Boolean(intent.isSlippery);
      if (intent.flareSpec && envSystem && (bot.flareCooldown ?? 0) <= 0) {
        envSystem.addLightZone?.(intent.flareSpec);
        bot.flareCooldown = 25.0;
      }
      bot.leadTargetPos = intent.leadTargetPos ?? null;
      bot.aimDelay = intent.aimDelay;
      bot.activeChipLabel = intent.activeChipLabel ?? '';
    }

    lastIntents.set(intent.unitId, intent);
    const diag = chipDiagnostics.get(intent.unitId) ?? { firedCounts: {}, lastErr: 'OK' };
    diag.firedCounts[intent.chipFiredId] = (diag.firedCounts[intent.chipFiredId] ?? 0) + 1;
    diag.lastErr = intent.chipErrCode;
    chipDiagnostics.set(intent.unitId, diag);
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

  function notifyTileChanged(gx, gz, nextTile) {
    if (!arena?.grid || !flatGrid) return mapRevision;
    if (gx < 0 || gz < 0 || gx >= arena.width || gz >= arena.height) return mapRevision;
    arena.grid[gz][gx] = nextTile;
    flatGrid[gz * arena.width + gx] = nextTile;
    mapRevision += 1;
    sectorGraph = buildSectorGraph(flatGrid, arena.width, arena.height);
    lastIntents.clear();
    if (worker) {
      postInitMapToWorker();
    }
    return mapRevision;
  }

  function notifyLowWallFlattened(gx, gz) {
    return notifyTileChanged(gx, gz, TILE.FLOOR);
  }

  function evaluateGroupSync(groupBots, allBots, ctx) {
    const env = ctx.environmentSystem ?? null;
    const arenaMeta = arena
      ? { width: arena.width, height: arena.height, startZone: arena.startZone ?? null }
      : null;

    for (const bot of groupBots) {
      if (bot.hp <= 0 || bot.isPlayerControlled) continue;
      const sensorCtx = buildSensorContext(bot, allBots, ctx);
      const envMeta = buildEnvMeta(bot, env);
      const unitPayload = buildUnitEvalPayload(bot, sensorCtx, envMeta);

      const intent = evaluateUnitFullIntent(unitPayload, sensorCtx, {
        nowSec: simTime,
        arenaMeta,
        envMeta,
      });

      const resolvedGoal = intent.resolvedGoal;
      delete intent.resolvedGoal;

      if (!intent.holdPosition && resolvedGoal && flatGrid && arena) {
        const cid = bot.chassisId;
        const avoidIndoor = cid === 'siege_tank' || cid === 'light_apc' || cid === 'heavy_mortar_walker' || cid === 'mortar';
        const path = findPath2DBFS(flatGrid, arena.width, arena.height, bot.x, bot.z, resolvedGoal.x, resolvedGoal.z, {
          sectorGraph,
          vehicle: unitPayload.isVehicle,
          unitRadius: unitPayload.radius,
          avoidIndoor,
          indoorMask: avoidIndoor ? indoorMask : null,
        });
        if (path.length > 0) {
          intent.path = path.slice(0, 12);
          intent.moveX = path[0].x;
          intent.moveZ = path[0].z;
        }
        intent.goalX = resolvedGoal.x;
        intent.goalZ = resolvedGoal.z;
      }

      applyEvaluatedIntent(bot, intent, env);
    }
  }

  function evaluateGroupWorker(groupBots, allBots, groupIndex, ctx) {
    const env = ctx.environmentSystem ?? null;
    const eligible = groupBots.filter((b) => b && b.hp > 0 && !b.isPlayerControlled);
    if (eligible.length === 0) return;

    const snap = new Float32Array(eligible.length * UNIT_SNAPSHOT_STRIDE);
    const unitsPayload = [];
    for (let i = 0; i < eligible.length; i += 1) {
      const b = eligible[i];
      const off = i * UNIT_SNAPSHOT_STRIDE;
      const sensorCtx = buildSensorContext(b, allBots, ctx);
      const envMeta = buildEnvMeta(b, env);
      const unitPayload = buildUnitEvalPayload(b, sensorCtx, envMeta);
      snap[off + 0] = i;
      snap[off + 1] = TEAM_CODE_MAP[b.team] ?? 0;
      snap[off + 2] = b.x;
      snap[off + 3] = b.z;
      snap[off + 4] = b.yaw ?? 0;
      snap[off + 5] = unitPayload.hpRatio;
      snap[off + 6] = unitPayload.ammoRatio;
      snap[off + 7] = b.isBurrowed ? 1 : 0;
      snap[off + 8] = sensorCtx.sightRange;
      unitsPayload.push(unitPayload);
    }
    worker.postMessage(
      {
        type: 'TICK_BATCH',
        groupIndex,
        mapRevision,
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
    indoorMask = null;
    if (arena?.ceilingMask && arena.width > 0 && arena.height > 0) {
      indoorMask = new Uint8Array(arena.width * arena.height);
      for (let gz = 0; gz < arena.height; gz += 1) {
        const row = arena.ceilingMask[gz];
        if (!row) continue;
        for (let gx = 0; gx < arena.width; gx += 1) {
          if (row[gx] === 1) indoorMask[gz * arena.width + gx] = 1;
        }
      }
    }
    sectorGraph = flatGrid && arena ? buildSectorGraph(flatGrid, arena.width, arena.height) : null;
    mapRevision += 1;
    staleBatchesDiscarded = 0;
    lastBotsById.clear();
    lastEnvSystem = null;
    if (worker) postInitMapToWorker();
    simTime = 0;
    tickAccum = 0;
    currentGroupIndex = 0;
    clusterEvalAccum = 0;
    intentSeq = 0;
    clusters = [];
    clusterLinks = [];
    disconnectedSlots.clear();
    lastIntents.clear();
    chipDiagnostics.clear();
  }

  const BARREL_EXTEND_CHASSIS = new Set(['siege_tank', 'light_apc']);
  const MIN_SURFACE_GAP = 1.0;
  const TANK_BARREL_EXTEND = 1.1;

  function getEffectiveRadius(bot) {
    const cid = bot?.chassisId;
    if (cid === 'heavy_mortar_walker') return 1.20;
    if (cid === 'mortar') return 0.58;
    const raw = CHASSIS_STATS[cid]?.radius ?? bot?.radius ?? 0.5;
    return Math.max(0.28, Math.min(1.6, Number(raw) || 0.5));
  }

  function isBotPosWalkable(x, z, r) {
    if (!arena?.grid) return true;
    const effR = Math.max(0.28, Number(r) || 0.5);
    const minGx = Math.floor(x - effR);
    const maxGx = Math.floor(x + effR);
    const minGz = Math.floor(z - effR);
    const maxGz = Math.floor(z + effR);
    for (let gz = minGz; gz <= maxGz; gz += 1) {
      for (let gx = minGx; gx <= maxGx; gx += 1) {
        if (isWalkableCell(gx, gz)) continue;
        const cx = Math.max(gx, Math.min(gx + 1, x));
        const cz = Math.max(gz, Math.min(gz + 1, z));
        const dx = x - cx;
        const dz = z - cz;
        if (dx * dx + dz * dz < effR * effR) return false;
      }
    }
    return true;
  }

  function resolveCircleWallCollision(x, z, r) {
    if (!arena?.grid) return { x, z };
    const effR = Math.max(0.28, Number(r) || 0.5);
    let px = x;
    let pz = z;
    for (let iter = 0; iter < 2; iter += 1) {
      const minGx = Math.floor(px - effR);
      const maxGx = Math.floor(px + effR);
      const minGz = Math.floor(pz - effR);
      const maxGz = Math.floor(pz + effR);
      for (let gz = minGz; gz <= maxGz; gz += 1) {
        for (let gx = minGx; gx <= maxGx; gx += 1) {
          if (isWalkableCell(gx, gz)) continue;
          const cx = Math.max(gx, Math.min(gx + 1, px));
          const cz = Math.max(gz, Math.min(gz + 1, pz));
          const dx = px - cx;
          const dz = pz - cz;
          const distSq = dx * dx + dz * dz;
          if (distSq >= effR * effR) continue;
          if (distSq > 1e-6) {
            const dist = Math.sqrt(distSq);
            const push = effR - dist;
            px += (dx / dist) * push;
            pz += (dz / dist) * push;
          } else {
            const leftPen = px - gx;
            const rightPen = (gx + 1) - px;
            const topPen = pz - gz;
            const botPen = (gz + 1) - pz;
            const m = Math.min(leftPen, rightPen, topPen, botPen);
            if (m === leftPen) px = gx - effR;
            else if (m === rightPen) px = gx + 1 + effR;
            else if (m === topPen) pz = gz - effR;
            else pz = gz + 1 + effR;
          }
        }
      }
    }
    const w = arena.width ?? arena.grid[0]?.length ?? 40;
    const h = arena.height ?? arena.grid.length ?? 40;
    return {
      x: Math.max(1 + effR, Math.min(w - 1 - effR, px)),
      z: Math.max(1 + effR, Math.min(h - 1 - effR, pz)),
    };
  }

  function enforceUnitSpacing(allBots) {
    if (!Array.isArray(allBots) || allBots.length === 0) return;

    // 1. Tank barrel-tip wall clearance (+1.1m in barrel direction for siege_tank & light_apc)
    if (arena?.grid) {
      for (let i = 0; i < allBots.length; i += 1) {
        const bot = allBots[i];
        if (!bot || bot.hp <= 0 || bot.isPlayerControlled) continue;
        if (!BARREL_EXTEND_CHASSIS.has(bot.chassisId)) continue;
        const yaw = bot.yaw ?? 0;
        const fwdX = -Math.sin(yaw);
        const fwdZ = -Math.cos(yaw);
        const r = getEffectiveRadius(bot);
        const tipX = bot.x + fwdX * (r + TANK_BARREL_EXTEND);
        const tipZ = bot.z + fwdZ * (r + TANK_BARREL_EXTEND);
        if (!isWalkableCell(Math.floor(tipX), Math.floor(tipZ))) {
          const backed = resolveCircleWallCollision(bot.x - fwdX * 0.22, bot.z - fwdZ * 0.22, r);
          if (isBotPosWalkable(backed.x, backed.z, r)) {
            bot.x = backed.x;
            bot.z = backed.z;
          }
        }
      }
    }

    // 2. Pairwise 1.0m surface gap (dist >= rA + rB + 1.0m) + barrel tip vs unit check (2 relaxation passes)
    for (let pass = 0; pass < 2; pass += 1) {
      for (let i = 0; i < allBots.length; i += 1) {
        const a = allBots[i];
        if (!a || a.hp <= 0) continue;
        const rA = getEffectiveRadius(a);
        const aHasBarrel = BARREL_EXTEND_CHASSIS.has(a.chassisId);
        const aFwdX = aHasBarrel ? -Math.sin(a.yaw ?? 0) : 0;
        const aFwdZ = aHasBarrel ? -Math.cos(a.yaw ?? 0) : 0;

        for (let j = i + 1; j < allBots.length; j += 1) {
          const b = allBots[j];
          if (!b || b.hp <= 0) continue;
          if (Math.abs((a.y ?? 0) - (b.y ?? 0)) > 2.0) continue;
          const rB = getEffectiveRadius(b);
          const bHasBarrel = BARREL_EXTEND_CHASSIS.has(b.chassisId);

          let minDist = rA + rB + MIN_SURFACE_GAP;
          const dx = b.x - a.x;
          const dz = b.z - a.z;
          const dist = Math.hypot(dx, dz);

          if (aHasBarrel && dist > 0.001) {
            const dotA = (dx * aFwdX + dz * aFwdZ) / dist;
            if (dotA > 0.35) minDist += TANK_BARREL_EXTEND * dotA;
          }
          if (bHasBarrel && dist > 0.001) {
            const bFwdX = -Math.sin(b.yaw ?? 0);
            const bFwdZ = -Math.cos(b.yaw ?? 0);
            const dotB = (-dx * bFwdX - dz * bFwdZ) / dist;
            if (dotB > 0.35) minDist += TANK_BARREL_EXTEND * dotB;
          }

          if (dist < minDist) {
            const overlap = minDist - dist;
            const tieSign = String(a.id || '') < String(b.id || '') ? 1 : -1;
            const nx = dist > 0.001 ? dx / dist : tieSign;
            const nz = dist > 0.001 ? dz / dist : 0;
            const push = Math.min(0.45, overlap * 0.5);
            if (!a.isPlayerControlled) {
              const projA = resolveCircleWallCollision(a.x - nx * push, a.z - nz * push, rA);
              a.x = projA.x;
              a.z = projA.z;
            }
            if (!b.isPlayerControlled) {
              const projB = resolveCircleWallCollision(b.x + nx * push, b.z + nz * push, rB);
              b.x = projB.x;
              b.z = projB.z;
            }
          }
        }
      }
    }
  }

  function update(dt, ctx = {}) {
    if (!Number.isFinite(dt) || dt <= 0) return;
    simTime += dt;

    const allBots = ctx.bots ?? [];
    lastEnvSystem = ctx.environmentSystem ?? null;
    lastBotsById = new Map(allBots.map((b) => [b.id, b]));
    for (const b of allBots) {
      if (b && (b.flareCooldown ?? 0) > 0) b.flareCooldown = Math.max(0, b.flareCooldown - dt);
    }
    const activeCount = allBots.filter((b) => b.hp > 0).length;
    initWorkerIfNeeded(activeCount);

    // 0. Immediately evaluate newly spawned bots without an intent yet so movement starts on frame 1
    const uninitializedBots = allBots.filter((b) => b.hp > 0 && !b.isPlayerControlled && !lastIntents.has(b.id));
    if (uninitializedBots.length > 0 && !(usingWorker && worker && workerReady)) {
      evaluateGroupSync(uninitializedBots, allBots, ctx);
    }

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

    // 3. Enforce >=1.0m surface spacing and +1.1m tank barrel clearance
    enforceUnitSpacing(allBots);
  }

  function exportState() {
    return {
      simTime,
      usingWorker,
      mapRevision,
      clusters: clusters.map((c) => ({ ...c, botIds: c.botIds.slice() })),
      clusterLinks: clusterLinks.map((l) => ({ ...l })),
      disconnectedSlots: Array.from(disconnectedSlots),
    };
  }

  function importState(s) {
    if (!s || typeof s !== 'object') return;
    if (Number.isFinite(s.simTime)) simTime = s.simTime;
    if (Number.isFinite(s.mapRevision)) mapRevision = s.mapRevision;
    clusters = Array.isArray(s.clusters) ? s.clusters.map((c) => ({ ...c })) : [];
    clusterLinks = Array.isArray(s.clusterLinks) ? s.clusterLinks.map((l) => ({ ...l })) : [];
    disconnectedSlots = new Set(Array.isArray(s.disconnectedSlots) ? s.disconnectedSlots : []);
  }

  function dispose() {
    worker?.terminate?.();
    worker = null;
    workerReady = false;
    workerFailed = false;
    usingWorker = false;
    lastBotsById.clear();
    lastEnvSystem = null;
    clusters = [];
    clusterLinks = [];
    lastIntents.clear();
    chipDiagnostics.clear();
    arena = null;
    flatGrid = null;
    sectorGraph = null;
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
    notifyTileChanged,
    notifyLowWallFlattened,
    enforceUnitSpacing,
    computeLeadTargetPos,
    getMapRevision: () => mapRevision,
    getStaleBatchesDiscarded: () => staleBatchesDiscarded,
    getClusters: () => clusters.slice(),
    getClusterLinks: () => clusterLinks.slice(),
    getIntent: (botId) => lastIntents.get(botId) ?? null,
    getDiagnostics: (botId) => chipDiagnostics.get(botId) ?? null,
    isUsingWorker: () => usingWorker,
  };
}

export const botManager = createBotManager();
