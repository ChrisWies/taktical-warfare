/**
 * TACTICAL WARFARE (v1.4-final) — Command Post, TAB Tactical Visor, Smart-Ping, Sketch-Pen & Ceasefire (P2)
 * Source: docs/specs/03_SPEC_GAMEPLAY_POSSESSION.md §5 & §8, 01_SPEC_BALANCE_DATA.md §7
 */

import { COMMAND_POST_CONFIG, TAB_VISOR_CONFIG } from '../config/balanceConfig.js';
import { CORE_EVENTS, eventBus as defaultEventBus } from '../core/eventBus.js';

const OVERRIDE_ALLOWED_CHIPS = new Set(['A_TAUNT', 'A_FLANK', 'A_COVER', 'A_SMOKE_COVER', 'F_SYNC']);

export function createCommandPostSystem({ bus = defaultEventBus } = {}) {
  let activeBus = bus;
  let simTime = 0;

  let relayHp = COMMAND_POST_CONFIG.relayHpBase;
  let relayMaxHp = COMMAND_POST_CONFIG.relayHpBase;
  let relayDisturbedTimer = 0;
  let iffJammingTimer = 0;

  let commandEnergy = 100;
  let maxCommandEnergy = COMMAND_POST_CONFIG.energyMaxBase;
  let baseRegenPerSec = COMMAND_POST_CONFIG.energyRegenBase;
  let forwardRelayHeld = false;
  let finalPushOverdrive = false;

  let tabVisorOpen = false;
  let pendingOrders = []; // delayed by 1.5s when relay <50% HP or EMP'd
  let ghostPings = []; // { id, x, z, remainingSec }
  let smartPings = []; // { id, type: 'ENEMY'|'GROUND'|'WRECK_OR_CRATE', x, z, dist, team, remainingSec }
  let sketchStrokes = []; // { id, allianceTeam, points, remainingSec }
  let mutedSlots = new Set();

  // TACTICAL_CEASEFIRE state
  let ceasefireQuotas = new Map(); // allianceTeam -> remaining count (default 2)
  let ceasefireActive = false;
  let ceasefireRequester = null;
  let ceasefireRemainingSec = 0;
  let ceasefireTotalUsedSec = 0;
  let resumeCountdownSec = 0;

  let seq = 1;

  function getCommandLatencySec() {
    if (relayHp <= 0) return Infinity;
    if (relayHp < relayMaxHp * 0.5 || relayDisturbedTimer > 0) {
      return COMMAND_POST_CONFIG.damagedRelayLatencySec;
    }
    return 0;
  }

  function applyRelayDamage(dmg) {
    if (relayHp <= 0) return;
    relayHp = Math.max(0, relayHp - dmg);
    if (relayHp < relayMaxHp * 0.25 && relayHp > 0) {
      iffJammingTimer = 4.0;
    }
  }

  function spendEnergy(baseCost, envSystem = null) {
    if (relayHp <= 0) return { ok: false, reason: 'relay_destroyed' };
    const mult = envSystem?.getCommandEnergyCostMultiplier?.() ?? 1.0;
    const cost = Math.round(baseCost * mult);
    if (commandEnergy < cost) return { ok: false, reason: 'insufficient_energy', cost, commandEnergy };
    commandEnergy -= cost;
    return { ok: true, cost, commandEnergy };
  }

  function dispatchWithLatency(fn) {
    const latency = getCommandLatencySec();
    if (!Number.isFinite(latency)) return { ok: false, reason: 'relay_destroyed' };
    if (latency <= 0) {
      fn();
      return { ok: true, delayedSec: 0 };
    }
    pendingOrders.push({ executeAt: simTime + latency, fn });
    return { ok: true, delayedSec: latency };
  }

  // 1. Go-Codes (15E)
  function issueGoCode(cluster, code = 'GO_A', envSystem = null) {
    const pay = spendEnergy(COMMAND_POST_CONFIG.costs.goCode, envSystem);
    if (!pay.ok) return pay;
    return dispatchWithLatency(() => {
      if (cluster) {
        cluster.goCode = code;
        cluster.goCodeTimer = 0;
      }
      activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'go_code_horn' });
    });
  }

  // 2. Cluster-Stance (10E)
  function setClusterStance(cluster, stance = 'VORSTOSS', envSystem = null) {
    const pay = spendEnergy(COMMAND_POST_CONFIG.costs.stance, envSystem);
    if (!pay.ok) return pay;
    return dispatchWithLatency(() => {
      if (cluster) cluster.stance = stance;
    });
  }

  // 3. Corridor / Waypoint (20E)
  function setCorridorOrWaypoint(cluster, waypoint, envSystem = null) {
    const pay = spendEnergy(COMMAND_POST_CONFIG.costs.waypointCorridor, envSystem);
    if (!pay.ok) return pay;
    return dispatchWithLatency(() => {
      if (cluster) cluster.waypoint = waypoint;
    });
  }

  // 5. Ghost-Ping (25E)
  function sendGhostPing(x, z, envSystem = null) {
    const pay = spendEnergy(COMMAND_POST_CONFIG.costs.ghostPing, envSystem);
    if (!pay.ok) return pay;
    return dispatchWithLatency(() => {
      ghostPings.push({ id: `gp_${seq++}`, x, z, remainingSec: 6.0 });
      activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'ghost_ping', x, z });
    });
  }

  // 6. Live-Chip-Override (30E) -> Prio 4.5 for 12.0s
  function injectLiveChipOverride(bot, chipId = 'A_FLANK', envSystem = null) {
    if (!OVERRIDE_ALLOWED_CHIPS.has(chipId)) return { ok: false, reason: 'invalid_override_chip' };
    const pay = spendEnergy(COMMAND_POST_CONFIG.costs.liveChipOverride, envSystem);
    if (!pay.ok) return pay;
    return dispatchWithLatency(() => {
      if (bot) {
        bot.overrideChipSlot = { chipId, conditions: [] };
        bot.overrideExpiresAt = simTime + 12.0;
      }
      activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'chip_stamp' });
    });
  }

  // 7. CARGO_DRONE (45E)
  function requestCargoDrone(x, z, packageItems, itemsSystem, envSystem = null, lowAltitude = false) {
    const pay = spendEnergy(COMMAND_POST_CONFIG.costs.cargoDrone, envSystem);
    if (!pay.ok) return pay;
    return dispatchWithLatency(() => {
      itemsSystem?.callCargoDrone?.(x, z, packageItems, { lowAltitude, envSystem });
    });
  }

  // 8. RECON_SWEEP (60E)
  function requestReconSweep(x1, z1, x2, z2, team, bots, itemsSystem, envSystem = null) {
    const pay = spendEnergy(COMMAND_POST_CONFIG.costs.reconSweep, envSystem);
    if (!pay.ok) return pay;
    return dispatchWithLatency(() => {
      itemsSystem?.triggerReconSweep?.(x1, z1, x2, z2, team, bots);
    });
  }

  // 9. TACTICAL_SKETCH_PEN (max 20 pts, 6.0s, alliance-isolated)
  function addSketchStroke(points = [], allianceTeam = 'TEAM_BLUE') {
    const clipped = points.slice(0, 20).map((p) => ({ x: p.x, z: p.z }));
    const stroke = {
      id: `sk_${seq++}`,
      allianceTeam,
      points: clipped,
      remainingSec: 6.0,
    };
    sketchStrokes.push(stroke);
    activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'minimap_sketch_tick' });
    return stroke;
  }

  function getSketchStrokesForTeam(allianceTeam) {
    return sketchStrokes.filter((s) => s.allianceTeam === allianceTeam);
  }

  // SMART_PING (Y / middle-click)
  function sendSmartPing({ type = 'GROUND', x, z, fromX = 0, fromZ = 0, team = 'TEAM_BLUE' }) {
    const dist = Math.round(Math.hypot(x - fromX, z - fromZ));
    const ping = { id: `sp_${seq++}`, type, x, z, dist, team, remainingSec: 6.0 };
    smartPings.push(ping);
    activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'smart_ping_chirp', x, z });
    return ping;
  }

  // TACTICAL_CEASEFIRE (2 quotas/alliance, max 180s each, 720s total, 5s resume countdown)
  function requestCeasefire(allianceTeam = 'TEAM_BLUE', requester = 'Commander') {
    if (ceasefireActive) return { ok: false, reason: 'already_active' };
    if (ceasefireTotalUsedSec >= 720) return { ok: false, reason: 'match_limit_reached' };
    const quota = ceasefireQuotas.has(allianceTeam) ? ceasefireQuotas.get(allianceTeam) : 2;
    if (quota <= 0) return { ok: false, reason: 'no_quota' };

    ceasefireQuotas.set(allianceTeam, quota - 1);
    ceasefireActive = true;
    ceasefireRequester = requester;
    ceasefireRemainingSec = Math.min(180, 720 - ceasefireTotalUsedSec);
    resumeCountdownSec = 0;
    return { ok: true, remainingQuota: quota - 1, remainingSec: ceasefireRemainingSec };
  }

  function readyToResumeCeasefire() {
    if (!ceasefireActive) return false;
    if (resumeCountdownSec <= 0) {
      resumeCountdownSec = 5.0;
    }
    return true;
  }

  function tickCeasefire(realDt) {
    if (!ceasefireActive) return false;
    if (resumeCountdownSec > 0) {
      resumeCountdownSec = Math.max(0, resumeCountdownSec - realDt);
      if (resumeCountdownSec === 0) {
        ceasefireActive = false;
        ceasefireRemainingSec = 0;
      }
      return ceasefireActive;
    }
    ceasefireRemainingSec = Math.max(0, ceasefireRemainingSec - realDt);
    ceasefireTotalUsedSec += realDt;
    if (ceasefireRemainingSec === 0 || ceasefireTotalUsedSec >= 720) {
      resumeCountdownSec = 5.0;
    }
    return ceasefireActive;
  }

  function init(ctx = {}) {
    activeBus = ctx.bus ?? ctx.eventBus ?? defaultEventBus;
    simTime = 0;
    relayMaxHp = ctx.energyBufferUpgraded ? COMMAND_POST_CONFIG.relayHpUpgraded : COMMAND_POST_CONFIG.relayHpBase;
    relayHp = relayMaxHp;
    maxCommandEnergy = ctx.energyBufferUpgraded ? COMMAND_POST_CONFIG.energyMaxUpgraded : COMMAND_POST_CONFIG.energyMaxBase;
    commandEnergy = maxCommandEnergy;
    baseRegenPerSec = ctx.isTeamMode ? COMMAND_POST_CONFIG.energyRegenTeam : COMMAND_POST_CONFIG.energyRegenBase;
    forwardRelayHeld = false;
    finalPushOverdrive = false;
    tabVisorOpen = false;
    pendingOrders = [];
    ghostPings = [];
    smartPings = [];
    sketchStrokes = [];
    mutedSlots.clear();
    ceasefireQuotas.clear();
    ceasefireActive = false;
    ceasefireRemainingSec = 0;
    ceasefireTotalUsedSec = 0;
    resumeCountdownSec = 0;
  }

  function update(dt, ctx = {}) {
    if (!Number.isFinite(dt) || dt <= 0) return;
    if (ceasefireActive) {
      tickCeasefire(dt);
      return;
    }

    simTime += dt;

    if (relayDisturbedTimer > 0) relayDisturbedTimer = Math.max(0, relayDisturbedTimer - dt);
    if (iffJammingTimer > 0) iffJammingTimer = Math.max(0, iffJammingTimer - dt);

    // Energy regen
    let regen = forwardRelayHeld ? COMMAND_POST_CONFIG.energyRegenForwardRelay : baseRegenPerSec;
    if (ctx.environmentSystem?.getTimePhase?.() === 'DAY') regen *= 1.1;
    if (finalPushOverdrive) regen *= 1.3;
    if (relayHp > 0) {
      commandEnergy = Math.min(maxCommandEnergy, commandEnergy + regen * dt);
    }

    // Flush delayed orders
    for (let i = pendingOrders.length - 1; i >= 0; i -= 1) {
      if (simTime >= pendingOrders[i].executeAt) {
        pendingOrders[i].fn();
        pendingOrders.splice(i, 1);
      }
    }

    // Decay pings & sketches
    for (let i = ghostPings.length - 1; i >= 0; i -= 1) {
      ghostPings[i].remainingSec -= dt;
      if (ghostPings[i].remainingSec <= 0) ghostPings.splice(i, 1);
    }
    for (let i = smartPings.length - 1; i >= 0; i -= 1) {
      smartPings[i].remainingSec -= dt;
      if (smartPings[i].remainingSec <= 0) smartPings.splice(i, 1);
    }
    for (let i = sketchStrokes.length - 1; i >= 0; i -= 1) {
      sketchStrokes[i].remainingSec -= dt;
      if (sketchStrokes[i].remainingSec <= 0) sketchStrokes.splice(i, 1);
    }
  }

  function exportState() {
    return {
      simTime,
      relayHp,
      relayMaxHp,
      commandEnergy,
      maxCommandEnergy,
      forwardRelayHeld,
      finalPushOverdrive,
      ceasefireActive,
      ceasefireRemainingSec,
      ceasefireTotalUsedSec,
      resumeCountdownSec,
    };
  }

  function importState(s) {
    if (!s || typeof s !== 'object') return;
    if (Number.isFinite(s.simTime)) simTime = s.simTime;
    if (Number.isFinite(s.relayHp)) relayHp = s.relayHp;
    if (Number.isFinite(s.relayMaxHp)) relayMaxHp = s.relayMaxHp;
    if (Number.isFinite(s.commandEnergy)) commandEnergy = s.commandEnergy;
    if (Number.isFinite(s.maxCommandEnergy)) maxCommandEnergy = s.maxCommandEnergy;
    forwardRelayHeld = Boolean(s.forwardRelayHeld);
    finalPushOverdrive = Boolean(s.finalPushOverdrive);
    ceasefireActive = Boolean(s.ceasefireActive);
    ceasefireRemainingSec = s.ceasefireRemainingSec ?? 0;
    ceasefireTotalUsedSec = s.ceasefireTotalUsedSec ?? 0;
    resumeCountdownSec = s.resumeCountdownSec ?? 0;
  }

  function dispose() {
    pendingOrders = [];
    ghostPings = [];
    smartPings = [];
    sketchStrokes = [];
    mutedSlots.clear();
    ceasefireQuotas.clear();
  }

  return {
    init,
    update,
    exportState,
    importState,
    dispose,
    setTabVisorOpen: (open) => {
      tabVisorOpen = Boolean(open);
    },
    isTabVisorOpen: () => tabVisorOpen,
    setForwardRelayHeld: (held) => {
      forwardRelayHeld = Boolean(held);
    },
    setFinalPushOverdrive: (active) => {
      finalPushOverdrive = Boolean(active);
    },
    applyRelayDamage,
    getCommandLatencySec,
    getCommandEnergy: () => commandEnergy,
    getMaxCommandEnergy: () => maxCommandEnergy,
    getRelayHp: () => relayHp,
    issueGoCode,
    setClusterStance,
    setCorridorOrWaypoint,
    sendGhostPing,
    injectLiveChipOverride,
    requestCargoDrone,
    requestReconSweep,
    addSketchStroke,
    getSketchStrokesForTeam,
    sendSmartPing,
    requestCeasefire,
    readyToResumeCeasefire,
    isSimulationFrozen: () => ceasefireActive,
    getSimulationTimeScale: (netMode = 'OFFLINE') => {
      if (ceasefireActive) return 0.0;
      const mode = String(netMode || 'OFFLINE').toUpperCase();
      const isSolo = mode === 'OFFLINE' || mode === 'SOLO' || mode === 'LOCAL';
      if (tabVisorOpen && isSolo) return TAB_VISOR_CONFIG.soloTimeScale;
      return TAB_VISOR_CONFIG.multiplayerTimeScale;
    },
    getCeasefireState: () => ({
      active: ceasefireActive,
      requester: ceasefireRequester,
      remainingSec: ceasefireRemainingSec,
      totalUsedSec: ceasefireTotalUsedSec,
      resumeCountdownSec,
    }),
    muteTeammate: (slotId, muted) => {
      if (muted) mutedSlots.add(slotId);
      else mutedSlots.delete(slotId);
    },
    isSlotMuted: (slotId) => mutedSlots.has(slotId),
    getGhostPings: () => ghostPings.slice(),
    getSmartPings: () => smartPings.slice(),
  };
}

export const commandPost = createCommandPostSystem();
