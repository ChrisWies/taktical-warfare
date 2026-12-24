/**
 * TACTICAL WARFARE (v1.4-final) — Bot Manager, Staggered AI, Multi-Cluster & Doctrines (P2)
 * Source: docs/specs/04_SPEC_CHIPS_AI_WORKER.md §1–§8 & 01_SPEC_BALANCE_DATA.md §5, §10
 */

import {
  AIM_DELAY_BY_WEAPON,
  ARENA_SCALING,
  CHASSIS_STATS,
  ENV_REFLEX_MODES,
  MORTAR_BALLISTICS_CONFIG,
  PERF_CONFIG,
  TRAINING_POWER_MATCH_BAND,
  VOICE_PACKS_PRESETS,
} from '../config/balanceConfig.js';
import { getWeapon } from '../config/weaponsRegistry.js';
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

function getWeaponAimDelay(weaponId) {
  if (!weaponId) return AIM_DELAY_BY_WEAPON.default;
  const key = String(weaponId).toLowerCase();
  if (key in AIM_DELAY_BY_WEAPON) return AIM_DELAY_BY_WEAPON[key];
  if (key.includes('sniper')) return AIM_DELAY_BY_WEAPON.sniper;
  if (key.includes('railgun')) return AIM_DELAY_BY_WEAPON.railgun;
  if (key.includes('mg') && !key.includes('smg')) return AIM_DELAY_BY_WEAPON.mg;
  if (key.includes('smg')) return AIM_DELAY_BY_WEAPON.smg;
  return AIM_DELAY_BY_WEAPON.default;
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
            intent.seq = ++intentSeq;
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

  function findObjectivePos() {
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
    const objectivePos = findObjectivePos();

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
      nearestAlly: nearestAlly ? { id: nearestAlly.id, x: nearestAlly.x, z: nearestAlly.z, dist: nearestAllyDist } : null,
      nearestHurtAlly: nearestHurtAlly ? { id: nearestHurtAlly.id, x: nearestHurtAlly.x, z: nearestHurtAlly.z, dist: nearestHurtAllyDist } : null,
      nearestLowAmmoAlly: nearestLowAmmoAlly ? { id: nearestLowAmmoAlly.id, x: nearestLowAmmoAlly.x, z: nearestLowAmmoAlly.z, dist: nearestLowAmmoAllyDist } : null,
      hasLos,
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

    // Auto-deploy FLARE_GRENADE / ILLUMINATION_MORTAR in darkness or extreme weather
    if (envSystem && (bot.flareCooldown ?? 0) <= 0 && (phase === 'NIGHT' || weather === 'DENSE_FOG' || weather === 'SANDSTORM' || weather === 'BLIZZARD')) {
      const hasFlareNear = (envSystem.getActiveLightZones?.() ?? []).some((lz) => dist2D(bot.x, bot.z, lz.x, lz.z) <= lz.radius);
      const isMortar = bot.chassisId === 'mortar' || bot.chassisId === 'heavy_mortar_walker';
      const hasLowVisChip = (bot.chips ?? bot.chipStack ?? []).some((c) => c?.conditions?.includes?.('C_LOW_VISIBILITY'));
      if (!hasFlareNear && (isMortar || hasLowVisChip)) {
        const fx = bot.x - Math.sin(bot.yaw ?? 0) * (isMortar ? 10 : 6);
        const fz = bot.z - Math.cos(bot.yaw ?? 0) * (isMortar ? 10 : 6);
        envSystem.addLightZone?.({
          x: fx,
          z: fz,
          radius: isMortar ? 24 : 18,
          durationSec: 15,
          clearsDarknessWeather: true,
        });
        bot.flareCooldown = 25.0;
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

  function clampGoal(x, z) {
    const w = arena?.width ?? 40;
    const h = arena?.height ?? 40;
    return {
      x: Math.max(1.5, Math.min(w - 1.5, x)),
      z: Math.max(1.5, Math.min(h - 1.5, z)),
    };
  }

  function resolveActionGoal(bot, intent, sensorCtx) {
    const cmd = intent.actionCmd;
    const params = intent.params ?? {};
    const hasEnemy = sensorCtx.nearestEnemyX !== undefined && sensorCtx.nearestEnemyZ !== undefined;
    const enemyPos = hasEnemy ? { x: sensorCtx.nearestEnemyX, z: sensorCtx.nearestEnemyZ } : null;

    if (cmd === 'A_WAIT') {
      return { hold: true, speedMult: 0, goal: null };
    }

    if (cmd === 'A_RETREAT') {
      if ((bot.team === 'TEAM_BLUE' || bot.ownerSlot === 0) && arena?.startZone) {
        return { hold: false, speedMult: 1.15, goal: clampGoal(arena.startZone.cx, arena.startZone.cz) };
      }
      if (bot.homePos && Number.isFinite(bot.homePos.x) && Number.isFinite(bot.homePos.z)) {
        return { hold: false, speedMult: 1.15, goal: clampGoal(bot.homePos.x, bot.homePos.z) };
      }
      if (enemyPos) {
        const distM = Number(params.distM) || 8;
        const dx = bot.x - enemyPos.x;
        const dz = bot.z - enemyPos.z;
        const d = Math.hypot(dx, dz) || 1;
        return { hold: false, speedMult: 1.15, goal: clampGoal(bot.x + (dx / d) * distM, bot.z + (dz / d) * distM) };
      }
      return { hold: true, speedMult: 1.0, goal: null };
    }

    if (cmd === 'A_FLANK' && enemyPos) {
      const sign = params.side === 'rechts' ? 1 : -1;
      const distM = Number(params.distM) || 10;
      const dx = enemyPos.x - bot.x;
      const dz = enemyPos.z - bot.z;
      const d = Math.hypot(dx, dz) || 1;
      const px = -dz / d;
      const pz = dx / d;
      return {
        hold: false,
        speedMult: 1.12,
        goal: clampGoal(enemyPos.x + px * sign * distM, enemyPos.z + pz * sign * distM),
      };
    }

    if (cmd === 'A_COVER' || cmd === 'A_PEEK') {
      if (sensorCtx.inCover) return { hold: true, speedMult: 1.0, goal: null };
      if (sensorCtx.nearestCoverPos) return { hold: false, speedMult: 1.05, goal: sensorCtx.nearestCoverPos };
      if (arena?.startZone) return { hold: false, speedMult: 1.05, goal: clampGoal(arena.startZone.cx, arena.startZone.cz) };
      return { hold: true, speedMult: 1.0, goal: null };
    }

    if (cmd === 'A_HEAL' || cmd === 'A_TOW_OR_ESCORT' || cmd === 'A_TOW_ALLY') {
      const ally = sensorCtx.nearestHurtAlly ?? sensorCtx.nearestAlly;
      if (ally && ally.dist > 2.6) {
        return { hold: false, speedMult: 1.05, goal: { x: ally.x, z: ally.z } };
      }
      return { hold: true, speedMult: 1.0, goal: null };
    }

    if (cmd === 'A_RESUPPLY_ALLY') {
      const ally = sensorCtx.nearestLowAmmoAlly ?? sensorCtx.nearestAlly;
      if (ally && ally.dist > 2.6) {
        return { hold: false, speedMult: 1.05, goal: { x: ally.x, z: ally.z } };
      }
      return { hold: true, speedMult: 1.0, goal: null };
    }

    if (cmd === 'A_INTERACT' || cmd === 'A_RECOVER_CORE') {
      if (sensorCtx.objectivePos && dist2D(bot.x, bot.z, sensorCtx.objectivePos.x, sensorCtx.objectivePos.z) > 1.8) {
        return { hold: false, speedMult: 1.0, goal: sensorCtx.objectivePos };
      }
      return { hold: true, speedMult: 1.0, goal: null };
    }

    if (bot.goal) {
      return { hold: false, speedMult: 1.0, goal: bot.goal };
    }

    if (cmd === 'A_FIRE' && enemyPos) {
      const wDef = bot.activeWeaponId ? getWeapon(bot.activeWeaponId) : null;
      const optimalRange = wDef?.optimalRange ?? 16;
      const maxRange = wDef?.maxRange ?? optimalRange;
      if (sensorCtx.nearestEnemyDist > maxRange) {
        return { hold: false, speedMult: 1.0, goal: enemyPos, outOfMaxRange: true };
      }
      const canIndirectFire = Boolean(wDef?.indirectArc) && sensorCtx.nearestEnemyDist <= optimalRange * 0.95;
      if ((sensorCtx.hasLos && sensorCtx.nearestEnemyDist <= optimalRange * 0.85) || canIndirectFire) {
        return { hold: true, speedMult: 1.0, goal: null };
      }
      return { hold: false, speedMult: 1.0, goal: enemyPos };
    }

    // A_MOVE / A_TAUNT / A_SHIELD / A_OVERLOAD / F_* / default
    const tempo = params.tempo;
    const speedMult = tempo === 'Vorsichtig' ? 0.72 : tempo === 'Sprint' ? 1.28 : 1.0;

    if (intent.rowSensors?.some((s) => s.chipId === 'S_OBJECTIVE') && sensorCtx.objectivePos) {
      return { hold: false, speedMult, goal: sensorCtx.objectivePos };
    }
    if (enemyPos) {
      if (sensorCtx.nearestEnemyDist > 3.5) {
        return { hold: false, speedMult, goal: enemyPos };
      }
      return { hold: true, speedMult, goal: null };
    }
    if (sensorCtx.objectivePos && dist2D(bot.x, bot.z, sensorCtx.objectivePos.x, sensorCtx.objectivePos.z) > 2.5) {
      return { hold: false, speedMult, goal: sensorCtx.objectivePos };
    }
    return { hold: true, speedMult, goal: null };
  }

  function computeLeadTargetPos(bot, target, weaponDef) {
    if (!bot || !target) return null;
    const tx = target.x ?? target.pos?.x ?? 0;
    const ty = target.y ?? target.pos?.y ?? 0;
    const tz = target.z ?? target.pos?.z ?? 0;
    if (!weaponDef?.leadTarget) {
      return { x: tx, y: ty, z: tz };
    }
    const isDeployed = Boolean(bot.deployed || bot.stance === 'HALTEN');
    const baseSpeed = weaponDef.projectile?.speed || 18;
    const speedMult = (isDeployed && weaponDef.deploy?.speedMultiplier) ? weaponDef.deploy.speedMultiplier : 1.0;
    const effSpeed = Math.max(0.1, baseSpeed * speedMult);
    const dist = Math.hypot(tx - (bot.x ?? 0), tz - (bot.z ?? 0));
    const minFlight = weaponDef.minFlightSec ?? MORTAR_BALLISTICS_CONFIG.minFlightSecDefault;
    const flightTime = Math.max(minFlight, dist / effSpeed);
    const vx = target.vel?.x ?? target.vx ?? 0;
    const vy = target.vel?.y ?? target.vy ?? 0;
    const vz = target.vel?.z ?? target.vz ?? 0;
    return {
      x: tx + vx * flightTime,
      y: Math.max(0, ty + vy * flightTime),
      z: tz + vz * flightTime,
    };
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

      const resolved = resolveActionGoal(bot, intent, sensorCtx);
      const env = ctx.environmentSystem ?? null;
      const isDrone = bot.chassisId === 'spotter_drone' || bot.chassisId === 'interceptor_drone' || bot.chassisId === 'cargo_drone';
      const envSpeedMult = isDrone
        ? (env?.getDroneWindMultiplier?.(bot.yaw ?? 0) ?? 1.0)
        : (env?.getSpeedMultiplierAt?.(bot.x, bot.z) ?? 1.0);
      const weather = env?.getWeather?.() ?? 'CLEAR';
      const isSlippery = Boolean(!isDrone && (env?.isOnIce?.(bot.x, bot.z) || weather === 'RAIN_HEAVY' || weather === 'BLIZZARD'));
      bot.envSpeedMult = envSpeedMult;
      bot.isSlippery = isSlippery;
      intent.seq = ++intentSeq;
      intent.holdPosition = Boolean(resolved.hold);
      intent.speedMult = (resolved.speedMult ?? 1.0) * envSpeedMult;
      intent.isSlippery = isSlippery;
      intent.hasLos = sensorCtx.hasLos;
      const activeWDef = bot.activeWeaponId ? getWeapon(bot.activeWeaponId) : null;
      const weaponMaxRange = activeWDef?.maxRange ?? activeWDef?.optimalRange ?? Infinity;
      if (intent.actionCmd === 'A_FIRE' && sensorCtx.nearestEnemyDist > weaponMaxRange) {
        intent.holdFire = true;
        intent.canFire = false;
      } else {
        intent.holdFire = false;
      }
      if (activeWDef?.leadTarget && sensorCtx.nearestEnemyX !== undefined && sensorCtx.nearestEnemyZ !== undefined) {
        const leadPos = computeLeadTargetPos(
          bot,
          {
            x: sensorCtx.nearestEnemyX,
            y: sensorCtx.nearestEnemyY ?? 0,
            z: sensorCtx.nearestEnemyZ,
            vx: sensorCtx.nearestEnemyVx ?? 0,
            vy: sensorCtx.nearestEnemyVy ?? 0,
            vz: sensorCtx.nearestEnemyVz ?? 0,
          },
          activeWDef,
        );
        intent.leadTargetPos = leadPos;
        bot.leadTargetPos = leadPos;
      } else {
        bot.leadTargetPos = null;
      }
      intent.aimDelay = getWeaponAimDelay(bot.activeWeaponId);
      bot.aimDelay = intent.aimDelay;

      if (!resolved.hold && resolved.goal && flatGrid && arena) {
        const isVeh = CHASSIS_STATS[bot.chassisId]?.unitClass === 'Vehicle';
        const path = findPath2DBFS(flatGrid, arena.width, arena.height, bot.x, bot.z, resolved.goal.x, resolved.goal.z, {
          sectorGraph,
          vehicle: isVeh,
        });
        if (path.length > 0) {
          intent.path = path.slice(0, 12);
          intent.moveX = path[0].x;
          intent.moveZ = path[0].z;
        }
        intent.goalX = resolved.goal.x;
        intent.goalZ = resolved.goal.z;
      }

      bot.activeChipLabel = `P${intent.prio}: ${intent.conditions?.length ? `${intent.conditions[0]} → ` : ''}${intent.chipFiredId}`;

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

  function isBotPosWalkable(x, z, r) {
    if (!arena?.grid) return true;
    const checkR = Math.min(0.4, r * 0.65);
    return (
      isWalkableCell(Math.floor(x - checkR), Math.floor(z - checkR)) &&
      isWalkableCell(Math.floor(x + checkR), Math.floor(z - checkR)) &&
      isWalkableCell(Math.floor(x - checkR), Math.floor(z + checkR)) &&
      isWalkableCell(Math.floor(x + checkR), Math.floor(z + checkR))
    );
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
        const r = bot.radius ?? CHASSIS_STATS[bot.chassisId]?.radius ?? 0.9;
        const tipX = bot.x + fwdX * (r + TANK_BARREL_EXTEND);
        const tipZ = bot.z + fwdZ * (r + TANK_BARREL_EXTEND);
        const gx = Math.floor(tipX);
        const gz = Math.floor(tipZ);
        if (!isWalkableCell(gx, gz)) {
          const backX = bot.x - fwdX * 0.22;
          const backZ = bot.z - fwdZ * 0.22;
          if (isBotPosWalkable(backX, bot.z, r)) bot.x = backX;
          if (isBotPosWalkable(bot.x, backZ, r)) bot.z = backZ;
        }
      }
    }

    // 2. Pairwise 1.0m surface gap (dist >= rA + rB + 1.0m) + barrel tip vs unit check
    for (let i = 0; i < allBots.length; i += 1) {
      const a = allBots[i];
      if (!a || a.hp <= 0) continue;
      const rA = a.radius ?? CHASSIS_STATS[a.chassisId]?.radius ?? 0.5;
      const aHasBarrel = BARREL_EXTEND_CHASSIS.has(a.chassisId);
      const aFwdX = aHasBarrel ? -Math.sin(a.yaw ?? 0) : 0;
      const aFwdZ = aHasBarrel ? -Math.cos(a.yaw ?? 0) : 0;

      for (let j = i + 1; j < allBots.length; j += 1) {
        const b = allBots[j];
        if (!b || b.hp <= 0) continue;
        if (Math.abs((a.y ?? 0) - (b.y ?? 0)) > 2.0) continue;
        const rB = b.radius ?? CHASSIS_STATS[b.chassisId]?.radius ?? 0.5;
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
          const nx = dist > 0.001 ? dx / dist : 1;
          const nz = dist > 0.001 ? dz / dist : 0;
          const push = Math.min(0.28, overlap * 0.45);
          if (!a.isPlayerControlled) {
            const ax = a.x - nx * push;
            const az = a.z - nz * push;
            if (isBotPosWalkable(ax, a.z, rA)) a.x = ax;
            if (isBotPosWalkable(a.x, az, rA)) a.z = az;
          }
          if (!b.isPlayerControlled) {
            const bx = b.x + nx * push;
            const bz = b.z + nz * push;
            if (isBotPosWalkable(bx, b.z, rB)) b.x = bx;
            if (isBotPosWalkable(b.x, bz, rB)) b.z = bz;
          }
        }
      }
    }
  }

  function update(dt, ctx = {}) {
    if (!Number.isFinite(dt) || dt <= 0) return;
    simTime += dt;

    const allBots = ctx.bots ?? [];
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
    enforceUnitSpacing,
    computeLeadTargetPos,
    getClusters: () => clusters.slice(),
    getClusterLinks: () => clusterLinks.slice(),
    getIntent: (botId) => lastIntents.get(botId) ?? null,
    getDiagnostics: (botId) => chipDiagnostics.get(botId) ?? null,
    isUsingWorker: () => usingWorker,
  };
}

export const botManager = createBotManager();
