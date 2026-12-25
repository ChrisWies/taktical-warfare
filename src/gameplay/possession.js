/**
 * TACTICAL WARFARE (v1.4-final) — 6-Slot PossessionController & 5 Direct Commands (P1)
 * Source: docs/specs/03_SPEC_GAMEPLAY_POSSESSION.md §3 & §4
 * Enforces ownerSlot[0..5] protection, LOS/<20m radio range, 1.5s/2.5s/1.0s/0.5s uplink,
 * Hit-Cancel on DMG > 0, Last-Stand 12m F_MARK, 2.5s Killcam beam, 0.8s Eject / 1.0s Re-Boot,
 * Alarm-Jump [SPACE], Prio-5 emergency refusal over the 5 direct commands, and P1 lightweight bot AI.
 */

import { CHASSIS_STATS, CORE_ITEMS, PERF_CONFIG } from '../config/balanceConfig.js';
import { getWeapon } from '../config/weaponsRegistry.js';
import { CORE_EVENTS, eventBus as defaultEventBus } from '../core/eventBus.js';
import { simRng } from '../core/rng.js';
import { TILE, TILE_PROPERTIES } from '../world/arenaRegistry.js';
import { computeBotMuzzleOrigin } from '../world/models/unitBuilders.js';

export const SLOT_TO_TEAM = Object.freeze({
  0: 'TEAM_BLUE',
  1: 'TEAM_BLUE',
  2: 'TEAM_RED',
  3: 'TEAM_RED',
  4: 'TEAM_GOLD',
  5: 'TEAM_GOLD',
});

export const DIRECT_COMMANDS = Object.freeze([
  'WAIT',
  'FOLLOW',
  'COVER_ME',
  'FLANK_LEFT',
  'FLANK_RIGHT',
  'FLANK_FRONT_LEFT',
  'FLANK_FRONT_RIGHT',
  'FLANK_BACK_LEFT',
  'FLANK_BACK_RIGHT',
  'RETREAT',
]);

function createSlotState(slotId) {
  return {
    slotId,
    team: SLOT_TO_TEAM[slotId] ?? 'TEAM_BLUE',
    activeBotId: '',
    lastActiveBotId: '',
    spectating: false,
    phase: 'ACTIVE', // ACTIVE | UPLINKING | EJECTING | REBOOTING | SPECTATING | DEFEATED
    uplinkTargetId: '',
    uplinkTimer: 0,
    uplinkDuration: 1.5,
    uplinkUnderFire: false,
    ejectTimer: 0,
    ejectFromPos: null,
    ejectTargetId: '',
    rebootTimer: 0,
    rebootSelectedIdx: 0,
    alertOffer: null,
    defeated: false,
    commandToast: null,
    uplinkCount: 0,
    cancelCount: 0,
    ejectCount: 0,
    rebootCount: 0,
  };
}

export function createPossessionController({
  bus = defaultEventBus,
  rng = simRng,
} = {}) {
  let activeBus = bus;
  let activeRng = rng;
  let botsMap = new Map();
  let slots = Array.from({ length: 6 }, (_, i) => createSlotState(i));
  let weapons = null;
  let worldRenderer = null;
  let arena = null;
  let activeBotManager = null;
  let simTime = 0;
  let emergencyEject = true;
  let killcamEnabled = true;
  let autoPossessionAlert = true;
  let forwardRelayHeldByTeam = new Set();
  let maxDirectCommands = 5;
  let aiAccum = 0;
  let aiEnabled = true;
  let aiTickIdx = 0;

  function setBots(bots) {
    botsMap.clear();
    if (bots instanceof Map) {
      for (const [k, v] of bots.entries()) botsMap.set(k, v);
    } else if (Array.isArray(bots)) {
      for (const b of bots) if (b?.id) botsMap.set(b.id, b);
    }
  }

  function getBot(id) {
    return id ? botsMap.get(id) ?? null : null;
  }

  function getActive(slot = 0) {
    const st = slots[slot];
    if (!st || st.spectating || !st.activeBotId) return null;
    const bot = botsMap.get(st.activeBotId);
    return bot && bot.hp > 0 ? bot : null;
  }

  function resetSlots() {
    slots = Array.from({ length: 6 }, (_, i) => createSlotState(i));
    simTime = 0;
    aiAccum = 0;
    aiTickIdx = 0;
  }

  function clearDefeated(slot = 0) {
    const st = slots[slot];
    if (!st) return false;
    st.defeated = false;
    if (st.phase === 'DEFEATED') {
      st.phase = st.spectating ? 'SPECTATING' : 'ACTIVE';
    }
    st.commandToast = null;
    return true;
  }

  function getOwnLivingBots(slot = 0) {
    const list = [];
    for (const bot of botsMap.values()) {
      if (bot.ownerSlot === slot && bot.hp > 0) list.push(bot);
    }
    return list;
  }

  function setSpectatorMode(flag, slot = 0) {
    const st = slots[slot];
    if (!st) return { ok: false, reason: 'invalid_slot' };
    if (flag) {
      if (st.activeBotId) st.lastActiveBotId = st.activeBotId;
      st.spectating = true;
      st.activeBotId = '';
      st.uplinkTargetId = '';
      st.uplinkTimer = 0;
      st.uplinkDuration = 0;
      st.uplinkUnderFire = false;
      st.ejectTimer = 0;
      st.rebootTimer = 0;
      st.phase = st.defeated ? 'DEFEATED' : 'SPECTATING';
      return { ok: true, spectating: true };
    }
    st.spectating = false;
    const living = getOwnLivingBots(slot);
    if (living.length === 0) {
      st.activeBotId = '';
      st.phase = 'DEFEATED';
      st.defeated = true;
      return { ok: false, reason: 'no_living_bots', spectating: false };
    }
    st.defeated = false;
    const remembered = st.lastActiveBotId ? botsMap.get(st.lastActiveBotId) : null;
    const target = remembered && remembered.hp > 0 && remembered.ownerSlot === slot ? remembered : living[0];
    st.activeBotId = target.id;
    st.phase = 'ACTIVE';
    st.commandToast = null;
    activeBus?.emit(CORE_EVENTS.POSSESSION_SWITCH, { slot, botId: target.id, instant: true });
    activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'possession_switch' });
    return { ok: true, spectating: false, botId: target.id };
  }

  function isSpectating(slot = 0) {
    return Boolean(slots[slot]?.spectating);
  }

  function getRadioRange(slot = 0) {
    let range = 20;
    const team = SLOT_TO_TEAM[slot];
    for (const bot of botsMap.values()) {
      if (bot.team !== team || bot.hp <= 0) continue;
      if (bot.chassisId === 'spotter_drone') range = Math.max(range, 40);
      if (bot.chassisId === 'awacs_rover') range = Math.max(range, 35);
    }
    return range;
  }

  function canReachTarget(activeBot, targetBot, slot) {
    if (!targetBot) return false;
    if (forwardRelayHeldByTeam.has(SLOT_TO_TEAM[slot])) return true;
    if (!activeBot) return true;
    const dist = Math.hypot(targetBot.x - activeBot.x, targetBot.z - activeBot.z);
    if (dist <= getRadioRange(slot)) return true;
    if (weapons?.checkLineOfSight) {
      return weapons.checkLineOfSight(
        { x: activeBot.x, y: (activeBot.y ?? 0) + 1.4, z: activeBot.z },
        { x: targetBot.x, y: (targetBot.y ?? 0) + 1.4, z: targetBot.z },
        { grid: arena?.grid },
      );
    }
    return false;
  }

  function computeUplinkDuration(slot, activeBot) {
    if ((activeBot?.uplinkBoosterTimer ?? 0) > 0) return CORE_ITEMS.UPLINK_BOOSTER.switchSec; // 0.5s
    if (forwardRelayHeldByTeam.has(SLOT_TO_TEAM[slot])) return 1.0;
    const underFire = activeBot && activeBot.lastHitAt !== undefined && (simTime - activeBot.lastHitAt) <= 2.0;
    return underFire ? 2.5 : 1.5;
  }

  function switchTo(botId, slot = 0, { instant = false } = {}) {
    const st = slots[slot];
    if (!st) return { ok: false, reason: 'invalid_slot' };
    if (st.defeated && !st.spectating) return { ok: false, reason: 'invalid_slot' };
    const target = botsMap.get(botId);
    if (!target || target.hp <= 0) return { ok: false, reason: 'target_dead_or_missing' };
    if (target.ownerSlot !== slot) return { ok: false, reason: 'not_owned_by_slot' };
    if (target.id === st.activeBotId && st.phase === 'ACTIVE' && !st.spectating) return { ok: false, reason: 'already_active' };

    if (st.spectating) {
      st.spectating = false;
      st.defeated = false;
    }

    const activeBot = getActive(slot);
    if (!instant && !canReachTarget(activeBot, target, slot)) {
      return { ok: false, reason: 'out_of_range_no_los' };
    }

    if (instant || !activeBot) {
      st.activeBotId = target.id;
      st.lastActiveBotId = target.id;
      st.phase = 'ACTIVE';
      st.uplinkTargetId = '';
      st.uplinkTimer = 0;
      st.uplinkDuration = 0;
      st.uplinkUnderFire = false;
      activeBus?.emit(CORE_EVENTS.POSSESSION_SWITCH, { slot, botId: target.id, instant: true });
      activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'possession_switch' });
      return { ok: true, instant: true, botId: target.id, duration: 0 };
    }

    const duration = computeUplinkDuration(slot, activeBot);
    st.phase = 'UPLINKING';
    st.uplinkTargetId = target.id;
    st.uplinkTimer = duration;
    st.uplinkDuration = duration;
    st.uplinkUnderFire = duration === 2.5;
    activeBus?.emit(CORE_EVENTS.POSSESSION_START, { slot, targetId: target.id, duration, underFire: st.uplinkUnderFire });
    activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'possession_uplink' });
    return { ok: true, instant: false, botId: target.id, duration, underFire: st.uplinkUnderFire };
  }

  function onActiveBotDamaged(slot = 0, dmg = 0) {
    if (dmg <= 0) return false;
    const st = slots[slot];
    if (!st) return false;
    const bot = getActive(slot);
    if (bot) bot.lastHitAt = simTime;
    if (st.phase === 'UPLINKING') {
      st.phase = 'ACTIVE';
      st.uplinkTargetId = '';
      st.uplinkTimer = 0;
      st.uplinkUnderFire = false;
      st.cancelCount += 1;
      st.commandToast = { text: 'Uplink abgebrochen — Treffer!', ttl: 2.0 };
      activeBus?.emit(CORE_EVENTS.POSSESSION_CANCEL, { slot, reason: 'hit' });
      return true;
    }
    return false;
  }

  function hasPrio5Emergency(bot) {
    if (!bot) return null;
    if (bot.overloadActive) return 'Overload aktiv';
    if (bot.maxHp > 0 && bot.hp / bot.maxHp < 0.2) return 'HP kritisch (<20%)';
    if (bot.weaponStates) {
      let hasRanged = false;
      let anyAmmo = false;
      for (const [wId, ws] of Object.entries(bot.weaponStates)) {
        const def = getWeapon(wId);
        if (!def || def.id === 'CLUB' || def.infiniteAmmo) continue;
        hasRanged = true;
        if ((ws.mag ?? 0) > 0 || (ws.reserve ?? 0) > 0) anyAmmo = true;
      }
      if (hasRanged && !anyAmmo) return 'Munition leer';
    }
    return null;
  }

  function command(type, params = {}, slot = 0) {
    const st = slots[slot];
    if (!st) return { ok: false, reason: 'invalid_slot' };
    const normalized = String(type || '').toUpperCase();
    const allowedSet = maxDirectCommands === 3
      ? new Set(['WAIT', 'FOLLOW', 'RETREAT'])
      : new Set(DIRECT_COMMANDS);
    if (!allowedSet.has(normalized)) {
      return { ok: false, reason: 'unsupported_command' };
    }

    const activeBot = getActive(slot);
    const targets = params.botId
      ? [getBot(params.botId)].filter((b) => b && b.ownerSlot === slot && b.hp > 0)
      : getOwnLivingBots(slot).filter((b) => b.id !== activeBot?.id);

    const toggleable = normalized === 'WAIT' || normalized === 'FOLLOW' || normalized === 'COVER_ME';
    if (toggleable && !params.noToggle && targets.length > 0 && targets.every((b) => b.directCommand?.type === normalized)) {
      for (const bot of targets) {
        bot.directCommand = null;
      }
      st.commandToast = { text: `Formation zurückgesetzt: FREI (AUTO)`, ttl: 1.8 };
      activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'command_ack' });
      return { ok: true, type: 'AUTO', cleared: true, accepted: targets.map((b) => b.id), blocked: [] };
    }

    const accepted = [];
    const blocked = [];

    for (const bot of targets) {
      const prio5 = hasPrio5Emergency(bot);
      if (prio5) {
        const msg = `Befehl blockiert: ${prio5} / Rückzug!`;
        blocked.push({ botId: bot.id, reason: prio5, message: msg });
        st.commandToast = { text: `${bot.name}: ${msg}`, ttl: 2.8 };
        continue;
      }
      bot.directCommand = {
        type: normalized,
        anchor: params.anchor ?? (activeBot ? { x: activeBot.x, z: activeBot.z, yaw: activeBot.yaw ?? 0 } : { x: bot.x, z: bot.z, yaw: bot.yaw ?? 0 }),
        targetPos: params.targetPos ?? null,
        issuedAt: simTime,
        expiresAt: normalized === 'WAIT' ? simTime + 10.0 : Infinity,
      };
      accepted.push(bot.id);
    }

    if (accepted.length > 0) {
      const cmdAudioMap = {
        WAIT: 'cmd_wait',
        FOLLOW: 'cmd_follow',
        COVER_ME: 'cmd_guard',
        FLANK_LEFT: 'cmd_flank',
        FLANK_RIGHT: 'cmd_flank',
        FLANK_FRONT_LEFT: 'cmd_flank',
        FLANK_FRONT_RIGHT: 'cmd_flank',
        FLANK_BACK_LEFT: 'cmd_flank',
        FLANK_BACK_RIGHT: 'cmd_flank',
        RETREAT: 'cmd_retreat',
      };
      activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: cmdAudioMap[normalized] ?? 'command_ack' });
      if (blocked.length === 0) {
        st.commandToast = { text: `Befehl [${normalized}] an ${accepted.length} Bot(s)`, ttl: 1.8 };
      }
    }
    return { ok: accepted.length > 0, type: normalized, accepted, blocked };
  }

  function getFormationState(slot = 0) {
    const activeBot = getActive(slot);
    const mates = getOwnLivingBots(slot).filter((b) => b.id !== activeBot?.id);
    const counts = new Map();
    for (const m of mates) {
      const t = m.directCommand?.type;
      if (t) counts.set(t, (counts.get(t) ?? 0) + 1);
    }
    if (counts.size === 0) {
      return { mode: 'AUTO', label: 'FREI (AUTO)', activeCount: 0 };
    }
    let topMode = 'AUTO';
    let topCount = 0;
    for (const [k, c] of counts.entries()) {
      if (c > topCount) {
        topMode = k;
        topCount = c;
      }
    }
    const labelMap = {
      FOLLOW: 'HALBKREIS [X]',
      COVER_ME: 'SCHUTZ [H]',
      WAIT: 'HALTEN [Q]',
      RETREAT: 'RÜCKZUG [G]',
      FLANK_LEFT: 'FLANKE LINKS',
      FLANK_RIGHT: 'FLANKE RECHTS',
      FLANK_FRONT_LEFT: 'FLANKE V-L',
      FLANK_FRONT_RIGHT: 'FLANKE V-R',
      FLANK_BACK_LEFT: 'FLANKE H-L',
      FLANK_BACK_RIGHT: 'FLANKE H-R',
    };
    return {
      mode: topMode,
      label: labelMap[topMode] ?? topMode,
      activeCount: topCount,
    };
  }

  function findNearestOwnBot(slot, refPos, excludeId) {
    let best = null;
    let bestDist = Infinity;
    for (const bot of botsMap.values()) {
      if (bot.ownerSlot !== slot || bot.hp <= 0 || bot.id === excludeId) continue;
      const d = Math.hypot(bot.x - refPos.x, bot.z - refPos.z);
      if (d < bestDist) {
        bestDist = d;
        best = bot;
      }
    }
    return best;
  }

  function onBotDeath(deadBot, attacker = null) {
    if (!deadBot) return null;
    const slot = deadBot.ownerSlot ?? 0;
    const st = slots[slot];

    const isHeavyVeh = deadBot.chassisId === 'siege_tank'
      || deadBot.chassisId === 'light_apc'
      || deadBot.chassisId === 'heavy_mortar_walker'
      || deadBot.chassisId === 'awacs_rover'
      || deadBot.chassisId === 'juggernaut';
    if (!isHeavyVeh) {
      activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'bot_explode' });
    }
    worldRenderer?.spawnBotExplosion?.({
      x: deadBot.x,
      y: deadBot.y ?? 0,
      z: deadBot.z,
      radius: deadBot.radius ?? 0.6,
      chassisId: deadBot.chassisId,
      hitPoint: deadBot._lastHitPoint ?? null,
    });

    // Last-Stand: F_MARK all enemies in 12m radius (5.0s)
    const markedIds = [];
    for (const other of botsMap.values()) {
      if (other.hp <= 0 || other.team === deadBot.team) continue;
      if (Math.hypot(other.x - deadBot.x, other.z - deadBot.z) <= 12.0) {
        other.markedTimer = Math.max(other.markedTimer ?? 0, 5.0);
        markedIds.push(other.id);
      }
    }

    // Trigger alarm offer if an allied non-active bot dies or is critical
    if (st && st.spectating) {
      const remainingSpec = getOwnLivingBots(slot).filter((b) => b.id !== deadBot.id);
      if (remainingSpec.length === 0) {
        st.activeBotId = '';
        st.defeated = true;
        st.phase = 'SPECTATING';
        st.commandToast = { text: 'LEITSTAND — Alle eigenen Einheiten ausgefallen', ttl: 6.0 };
      }
      return { markedIds, wasActive: false, spectating: true, defeated: remainingSpec.length === 0 };
    }
    if (st && st.activeBotId !== deadBot.id) {
      return { markedIds, wasActive: false };
    }
    if (!st) return { markedIds, wasActive: false };

    // Killcam snapshot: 2.5s red death-vector beam from attacker to wreck
    if (killcamEnabled) {
      const fromPos = attacker
        ? { x: attacker.x, y: (attacker.y ?? 0) + 1.4, z: attacker.z }
        : deadBot.lastAttackerPos ?? { x: deadBot.x, y: 2.5, z: deadBot.z };
      worldRenderer?.spawnKillcamBeam?.(fromPos, { x: deadBot.x, y: (deadBot.y ?? 0) + 1.0, z: deadBot.z }, 2.5);
    }

    worldRenderer?.spawnWreckDebris?.(deadBot.x, deadBot.y ?? 0, deadBot.z);

    const remaining = getOwnLivingBots(slot).filter((b) => b.id !== deadBot.id);
    if (remaining.length === 0) {
      st.activeBotId = '';
      st.phase = 'DEFEATED';
      st.defeated = true;
      st.commandToast = { text: 'NIEDERLAGE — Keine Einheit übrig!', ttl: 99 };
      activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'defeat_death' });
      return { markedIds, wasActive: true, defeated: true };
    }

    if (emergencyEject) {
      const nextBot = findNearestOwnBot(slot, deadBot, deadBot.id);
      st.phase = 'EJECTING';
      st.ejectTimer = 0.8;
      st.ejectFromPos = { x: deadBot.x, y: (deadBot.y ?? 0) + 1.6, z: deadBot.z };
      st.ejectTargetId = nextBot.id;
      st.ejectCount += 1;
      activeBus?.emit(CORE_EVENTS.POSSESSION_EJECT, { slot, fromId: deadBot.id, targetId: nextBot.id, duration: 0.8 });
      activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'eject_whoosh' });
      return { markedIds, wasActive: true, mode: 'EJECTING', targetId: nextBot.id, duration: 0.8 };
    }

    st.phase = 'REBOOTING';
    st.rebootTimer = 1.0;
    st.rebootSelectedIdx = 0;
    st.rebootCount += 1;
    activeBus?.emit(CORE_EVENTS.POSSESSION_REBOOT, { slot, remainingCount: remaining.length, duration: 1.0 });
    activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'possession_reboot' });
    return { markedIds, wasActive: true, mode: 'REBOOTING', remainingCount: remaining.length, duration: 1.0 };
  }

  function selectRebootTarget(indexOrBotId, slot = 0) {
    const st = slots[slot];
    if (!st || st.phase !== 'REBOOTING') return { ok: false };
    const living = getOwnLivingBots(slot);
    if (living.length === 0) return { ok: false };

    let chosen = null;
    if (typeof indexOrBotId === 'number') {
      chosen = living[Math.max(0, Math.min(living.length - 1, indexOrBotId))];
    } else {
      chosen = living.find((b) => b.id === indexOrBotId) ?? living[0];
    }
    if (!chosen) return { ok: false };
    st.activeBotId = chosen.id;
    st.phase = 'ACTIVE';
    st.rebootTimer = 0;
    activeBus?.emit(CORE_EVENTS.POSSESSION_SWITCH, { slot, botId: chosen.id, viaReboot: true });
    return { ok: true, botId: chosen.id };
  }

  function triggerAlarmOffer(slot, bot, reason = 'C_UNDER_FIRE') {
    const st = slots[slot];
    if (!st || !autoPossessionAlert || st.activeBotId === bot.id || bot.hp <= 0) return;
    st.alertOffer = {
      botId: bot.id,
      botName: bot.name ?? bot.id,
      reason,
      ttl: 6.0,
    };
  }

  function acceptAlertJump(slot = 0) {
    const st = slots[slot];
    if (!st || !st.alertOffer) return { ok: false };
    const targetId = st.alertOffer.botId;
    st.alertOffer = null;
    return switchTo(targetId, slot, { instant: true });
  }

  function isCellWalkable(gx, gz) {
    if (!arena?.grid) return true;
    if (gz < 0 || gz >= arena.height || gx < 0 || gx >= arena.width) return false;
    return Boolean(TILE_PROPERTIES[arena.grid[gz][gx]]?.walkable);
  }

  function getBotCollisionRadius(bot) {
    const cid = bot?.chassisId;
    if (cid === 'heavy_mortar_walker') return 1.20;
    if (cid === 'mortar') return 0.58;
    const raw = CHASSIS_STATS[cid]?.radius ?? bot?.radius ?? 0.5;
    return Math.max(0.28, Math.min(1.6, Number(raw) || 0.5));
  }

  function isPosWalkable(x, z, r) {
    if (!arena?.grid) return true;
    const effR = Math.max(0.28, Number(r) || 0.5);
    const minGx = Math.floor(x - effR);
    const maxGx = Math.floor(x + effR);
    const minGz = Math.floor(z - effR);
    const maxGz = Math.floor(z + effR);
    for (let gz = minGz; gz <= maxGz; gz += 1) {
      for (let gx = minGx; gx <= maxGx; gx += 1) {
        if (isCellWalkable(gx, gz)) continue;
        const cx = Math.max(gx, Math.min(gx + 1, x));
        const cz = Math.max(gz, Math.min(gz + 1, z));
        const dx = x - cx;
        const dz = z - cz;
        if (dx * dx + dz * dz < effR * effR) return false;
      }
    }
    return true;
  }

  function resolveWallCollision(x, z, r) {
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
          if (isCellWalkable(gx, gz)) continue;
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

  function findWalkableAround(cx, cz, baseAngle, dist, rBot, offsets = [0, 0.55, -0.55, 1.1, -1.1, 1.7, -1.7, Math.PI]) {
    for (const off of offsets) {
      const a = baseAngle + off;
      const tx = cx + Math.sin(a) * dist;
      const tz = cz + Math.cos(a) * dist;
      if (isPosWalkable(tx, tz, rBot)) return { x: tx, z: tz };
    }
    return null;
  }

  const VEHICLE_TURN_BEFORE_MOVE = new Set(['siege_tank', 'light_apc', 'awacs_rover', 'heavy_mortar_walker']);
  const TURN_FULL_SPEED_RAD = (22 * Math.PI) / 180;
  const TURN_CREEP_MAX_RAD = (45 * Math.PI) / 180;

  function isUnitSpotFree(x, z, rBot, selfId, allBots, pad = 0.6) {
    for (let i = 0; i < allBots.length; i += 1) {
      const o = allBots[i];
      if (!o || o.id === selfId || o.hp <= 0) continue;
      const rO = getBotCollisionRadius(o);
      const minD = rBot + rO + pad;
      const dx = x - o.x;
      const dz = z - o.z;
      if (dx * dx + dz * dz < minD * minD) return false;
    }
    return true;
  }

  function stepAutonomousMove(bot, goalX, goalZ, dt, speedMult = 1.0, allBots = []) {
    if (bot._detour && bot._detour.ttl > 0) {
      bot._detour.ttl -= dt;
      const dDetour = Math.hypot(bot._detour.x - bot.x, bot._detour.z - bot.z);
      if (dDetour < 0.55 || bot._detour.ttl <= 0) {
        bot._detour = null;
      }
    }
    const targetX = bot._detour ? bot._detour.x : goalX;
    const targetZ = bot._detour ? bot._detour.z : goalZ;

    const dx = targetX - bot.x;
    const dz = targetZ - bot.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.35) {
      bot.isMoving = false;
      bot.actualSpeed = 0;
      bot.turnRateVel = 0;
      bot._stuckTimer = 0;
      return false;
    }

    const r = getBotCollisionRadius(bot);
    // Smooth corner un-wedging if current radius overlaps a wall tile (#11)
    if (!isPosWalkable(bot.x, bot.z, r)) {
      const projected = resolveWallCollision(bot.x, bot.z, r);
      bot.x = projected.x;
      bot.z = projected.z;
    }

    // Predictive tangential steering around nearby living units ahead of travel vector
    let steerX = dx / dist;
    let steerZ = dz / dist;
    if (Array.isArray(allBots) && allBots.length > 0) {
      let avoidX = 0;
      let avoidZ = 0;
      for (let i = 0; i < allBots.length; i += 1) {
        const other = allBots[i];
        if (!other || other.id === bot.id || other.hp <= 0) continue;
        if (Math.abs((bot.y ?? 0) - (other.y ?? 0)) > 2.0) continue;
        const rB = getBotCollisionRadius(other);
        const toOx = other.x - bot.x;
        const toOz = other.z - bot.z;
        const od = Math.hypot(toOx, toOz);
        const lookDist = r + rB + 1.6;
        if (od < 0.001 || od >= lookDist) continue;
        const forwardDot = (toOx * steerX + toOz * steerZ) / od;
        if (forwardDot <= 0.1) continue;
        const cross = steerX * toOz - steerZ * toOx;
        const sideSign = Math.abs(cross) > 0.08
          ? (cross > 0 ? 1 : -1)
          : (String(bot.id || '') < String(other.id || '') ? 1 : -1);
        const tangX = -steerZ * sideSign;
        const tangZ = steerX * sideSign;
        const weight = Math.max(0, 1 - od / lookDist) * (0.65 + forwardDot * 0.9);
        avoidX += tangX * weight;
        avoidZ += tangZ * weight;
      }
      if (Math.abs(avoidX) > 1e-4 || Math.abs(avoidZ) > 1e-4) {
        const bx = steerX + avoidX * 1.15;
        const bz = steerZ + avoidZ * 1.15;
        const bl = Math.hypot(bx, bz) || 1;
        steerX = bx / bl;
        steerZ = bz / bl;
      }
    }

    const prevYaw = bot.yaw ?? 0;
    const moveYaw = Math.atan2(-steerX, -steerZ);
    const moveTurnRate = CHASSIS_TURN_RATES[bot.chassisId] ?? 6.5;
    const isVehicle = VEHICLE_TURN_BEFORE_MOVE.has(bot.chassisId);
    if (isVehicle || AIM_LOCK_CHASSIS_SET.has(bot.chassisId)) {
      bot.yaw = rotateTowardsAngle(prevYaw, moveYaw, moveTurnRate * 1.45 * dt);
    } else {
      bot.yaw = moveYaw;
    }
    const yawDiff = Math.abs(normalizeAngle(moveYaw - bot.yaw));
    const speedScale = !isVehicle
      ? 1.0
      : (yawDiff <= TURN_FULL_SPEED_RAD ? 1.0 : (yawDiff <= TURN_CREEP_MAX_RAD ? 0.35 : 0.0));
    const canAdvance = speedScale > 0;

    const startX = bot.x;
    const startZ = bot.z;
    const baseSpeed = 4.6 * (CHASSIS_STATS[bot.chassisId]?.speed ?? 1.0) * Math.max(0.2, speedMult);
    const step = canAdvance ? Math.min(dist, baseSpeed * speedScale * dt) : 0;
    if (step > 0) {
      let mx = steerX * step;
      let mz = steerZ * step;

      // Hard non-penetration move guard: project out inward component toward close allies
      if (Array.isArray(allBots) && allBots.length > 0) {
        for (let i = 0; i < allBots.length; i += 1) {
          const other = allBots[i];
          if (!other || other.id === bot.id || other.hp <= 0) continue;
          if (Math.abs((bot.y ?? 0) - (other.y ?? 0)) > 2.0) continue;
          const rB = getBotCollisionRadius(other);
          const minSep = r + rB + 0.95;
          const curDx = bot.x - other.x;
          const curDz = bot.z - other.z;
          const nextDx = (bot.x + mx) - other.x;
          const nextDz = (bot.z + mz) - other.z;
          const curDist = Math.hypot(curDx, curDz);
          const nextDist = Math.hypot(nextDx, nextDz);
          if (nextDist < minSep && nextDist < curDist) {
            const nx = curDist > 0.001 ? curDx / curDist : 1;
            const nz = curDist > 0.001 ? curDz / curDist : 0;
            const inward = mx * nx + mz * nz;
            if (inward < 0) {
              mx -= nx * inward;
              mz -= nz * inward;
            }
          }
        }
      }

      const resolved = resolveWallCollision(bot.x + mx, bot.z + mz, r);
      bot.x = resolved.x;
      bot.z = resolved.z;
    }

    // Surface-gap separation (>= 1.0m between units) from nearby living bots
    if (Array.isArray(allBots) && allBots.length > 0) {
      for (const other of allBots) {
        if (!other || other.id === bot.id || other.hp <= 0) continue;
        if (Math.abs((bot.y ?? 0) - (other.y ?? 0)) > 2.0) continue;
        const rB = getBotCollisionRadius(other);
        const ox = bot.x - other.x;
        const oz = bot.z - other.z;
        const od = Math.hypot(ox, oz);
        const minDist = r + rB + 1.0;
        if (od > 0.001 && od < minDist) {
          const push = Math.min(0.28, (minDist - od) * 0.45);
          const resolved = resolveWallCollision(bot.x + (ox / od) * push, bot.z + (oz / od) * push, r);
          bot.x = resolved.x;
          bot.z = resolved.z;
        }
      }
    }

    // #7 Anti-stuck detour search measured AFTER separation (real net progress toward goal)
    const netProgress = Math.hypot(bot.x - startX, bot.z - startZ);
    if (canAdvance && dist > 0.5 && netProgress < 0.14 * (dt / 0.45)) {
      bot._stuckTimer = (bot._stuckTimer ?? 0) + dt;
      if (bot._stuckTimer >= 0.45) {
        const goalAngle = Math.atan2(dx, dz);
        const sign = bot._detourSign ?? (((bot.id?.length ?? 0) % 2 === 0) ? 1 : -1);
        bot._detourSign = -sign;
        const angles = [
          sign * (Math.PI / 3),
          -sign * (Math.PI / 3),
          sign * (Math.PI / 2),
          -sign * (Math.PI / 2),
          sign * ((2 * Math.PI) / 3),
          -sign * ((2 * Math.PI) / 3),
        ];
        const detourDist = Math.max(2.6, Math.min(4.5, r * 3.0));
        let picked = null;
        for (const aOff of angles) {
          const a = goalAngle + aOff;
          const midX = bot.x + Math.sin(a) * (detourDist * 0.5);
          const midZ = bot.z + Math.cos(a) * (detourDist * 0.5);
          const farX = bot.x + Math.sin(a) * detourDist;
          const farZ = bot.z + Math.cos(a) * detourDist;
          if (isPosWalkable(midX, midZ, r) && isPosWalkable(farX, farZ, r) && isUnitSpotFree(farX, farZ, r, bot.id, allBots, 0.55)) {
            picked = { x: farX, z: farZ, ttl: 1.35 };
            break;
          }
        }
        if (!picked) {
          for (const aOff of angles) {
            const a = goalAngle + aOff;
            const farX = bot.x + Math.sin(a) * detourDist;
            const farZ = bot.z + Math.cos(a) * detourDist;
            if (isPosWalkable(farX, farZ, r)) {
              picked = { x: farX, z: farZ, ttl: 1.1 };
              break;
            }
          }
        }
        if (picked) {
          bot._detour = picked;
        } else {
          const px = -dz / dist;
          const pz = dx / dist;
          const resolved = resolveWallCollision(
            bot.x + px * sign * Math.max(0.18, step),
            bot.z + pz * sign * Math.max(0.18, step),
            r,
          );
          bot.x = resolved.x;
          bot.z = resolved.z;
        }
        // Force fresh BFS route next tick
        bot._lastIntentSeq = -1;
        bot.aiPath = [];
        bot.aiPathIdx = 0;
        bot._stuckTimer = 0;
      }
    } else {
      bot._stuckTimer = 0;
    }

    // #10 Animations only run on real delta movement or real turning
    const actualSpeed = netProgress / Math.max(dt, 1e-4);
    const turnRateVel = normalizeAngle(bot.yaw - prevYaw) / Math.max(dt, 1e-4);
    bot.actualSpeed = actualSpeed;
    bot.turnRateVel = turnRateVel;
    bot.isMoving = actualSpeed > 0.08;
    if (bot.isMoving) {
      bot.walkPhase = (bot.walkPhase ?? 0) + dt * 9.0 * Math.max(0.4, Math.min(1.6, actualSpeed / 4.2));
    }
    return true;
  }

  function normalizeAngle(a) {
    let x = a;
    while (x > Math.PI) x -= Math.PI * 2;
    while (x < -Math.PI) x += Math.PI * 2;
    return x;
  }

  function rotateTowardsAngle(current, target, maxStep) {
    const diff = normalizeAngle(target - current);
    if (Math.abs(diff) <= maxStep) return target;
    return normalizeAngle(current + Math.sign(diff) * maxStep);
  }

  const CHASSIS_TURN_RATES = {
    siege_tank: 1.35,
    light_apc: 1.85,
    heavy_mortar_walker: 1.4,
    mortar: 2.2,
    awacs_rover: 2.0,
  };
  const TURRET_CHASSIS_SET = new Set(['siege_tank', 'light_apc', 'heavy_mortar_walker', 'awacs_rover']);
  const AIM_LOCK_CHASSIS_SET = new Set(['siege_tank', 'light_apc', 'mortar', 'heavy_mortar_walker']);

  function updateAutonomousBots(dt) {
    if (!aiEnabled) return;
    aiAccum += dt;
    const shouldThink = aiAccum >= PERF_CONFIG.aiTickSec;
    if (shouldThink) {
      aiAccum = 0;
      aiTickIdx = (aiTickIdx + 1) % PERF_CONFIG.staggerGroups;
    }

    const activeIds = new Set(slots.map((s) => s.activeBotId).filter(Boolean));
    const allBots = Array.from(botsMap.values());

    for (let i = 0; i < allBots.length; i += 1) {
      const bot = allBots[i];
      if (!bot || bot.hp <= 0 || activeIds.has(bot.id)) continue;
      bot.simTime = simTime;
      bot.turnRateVel = 0;
      if (TURRET_CHASSIS_SET.has(bot.chassisId) && typeof bot.turretYaw !== 'number') {
        bot.turretYaw = bot.yaw ?? 0;
      }

      const isDrone = bot.chassisId === 'spotter_drone' || bot.chassisId === 'cargo_drone' || bot.chassisId === 'interceptor_drone';
      if (isDrone && (bot.y ?? 0) < 3.0) {
        bot.y = Math.max(3.0, CHASSIS_STATS[bot.chassisId]?.flightElevation ?? CHASSIS_STATS[bot.chassisId]?.flightAltitude ?? 4.0);
      }

      if (bot.markedTimer > 0) bot.markedTimer = Math.max(0, bot.markedTimer - dt);

      // Clear expired WAIT command
      if (bot.directCommand && simTime >= bot.directCommand.expiresAt) {
        bot.directCommand = null;
      }

      const activeWpnDef = bot.activeWeaponId ? getWeapon(bot.activeWeaponId) : null;
      const isIndirectMortar = Boolean(activeWpnDef?.indirectArc)
        || bot.chassisId === 'mortar'
        || bot.chassisId === 'heavy_mortar_walker';

      // Staggered target scan (0.2s)
      if (shouldThink && (i % PERF_CONFIG.staggerGroups === aiTickIdx || !bot.aiState)) {
        const sight = Math.max(
          CHASSIS_STATS[bot.chassisId]?.sightRange ?? 20,
          isIndirectMortar ? (activeWpnDef?.optimalRange ?? 35) : 0,
        );
        let nearestEnemy = null;
        let nearestDist = sight;
        const fromY = isDrone ? (bot.y ?? 4.0) : (bot.y ?? 0) + 1.4;
        for (const other of allBots) {
          if (other.hp <= 0 || other.team === bot.team) continue;
          const d = Math.hypot(other.x - bot.x, other.z - bot.z);
          if (d < nearestDist) {
            const otherIsDrone = other.chassisId === 'spotter_drone' || other.chassisId === 'cargo_drone' || other.chassisId === 'interceptor_drone';
            const toY = otherIsDrone ? (other.y ?? 4.0) : (other.y ?? 0) + 1.4;
            if (isIndirectMortar || !weapons?.checkLineOfSight || weapons.checkLineOfSight(
              { x: bot.x, y: fromY, z: bot.z },
              { x: other.x, y: toY, z: other.z },
              { grid: arena?.grid },
            )) {
              nearestDist = d;
              nearestEnemy = other;
            }
          }
        }
        bot.aiTargetId = nearestEnemy?.id ?? null;
        bot.aiState = nearestEnemy ? 'ENGAGE' : 'IDLE';
      }

      // Trigger alarm offer if friendly bot is low HP
      if (bot.ownerSlot === 0 && bot.maxHp > 0 && bot.hp / bot.maxHp < 0.35) {
        triggerAlarmOffer(0, bot, 'C_HP_BELOW');
      }

      const getTeamHomeZone = (b) => {
        if ((b.team === 'TEAM_BLUE' || b.ownerSlot === 0) && arena?.startZone) {
          return {
            cx: arena.startZone.cx,
            cz: arena.startZone.cz,
            x0: arena.startZone.x0,
            z0: arena.startZone.z0,
            x1: arena.startZone.x1,
            z1: arena.startZone.z1,
            radius: 4.5,
          };
        }
        if (b.homePos && Number.isFinite(b.homePos.x) && Number.isFinite(b.homePos.z)) {
          return { cx: b.homePos.x, cz: b.homePos.z, radius: 4.5 };
        }
        if (arena?.startZone && (b.team === 'TEAM_BLUE' || b.ownerSlot === 0)) {
          return { cx: arena.startZone.cx, cz: arena.startZone.cz, radius: 4.5 };
        }
        return null;
      };

      const isBotInHomeZone = (b, home) => {
        if (!home) return false;
        if (Number.isFinite(home.x0) && Number.isFinite(home.x1) && Number.isFinite(home.z0) && Number.isFinite(home.z1)) {
          return b.x >= home.x0 - 0.5 && b.x <= home.x1 + 0.5 && b.z >= home.z0 - 0.5 && b.z <= home.z1 + 0.5;
        }
        return Math.hypot(b.x - home.cx, b.z - home.cz) <= (home.radius ?? 4.5);
      };

      const rechargeBotAtHome = (b, stepDt) => {
        if (b.maxHp > 0 && b.hp < b.maxHp) {
          b.hp = Math.min(b.maxHp, b.hp + b.maxHp * 0.10 * stepDt);
        }
        if (b.weaponStates && typeof b.weaponStates === 'object') {
          let totalCur = 0;
          let totalCap = 0;
          for (const [wId, st] of Object.entries(b.weaponStates)) {
            const def = getWeapon(st.id ?? wId);
            if (!def || def.infiniteAmmo || !Number.isFinite(def.magSize)) continue;
            const maxRes = Number.isFinite(def.maxReserve) ? def.maxReserve : 0;
            const cap = Math.max(1, def.magSize + maxRes);
            const cur = Math.max(0, Number(st.mag ?? 0) + (Number.isFinite(st.reserve) ? Number(st.reserve) : 0));
            const add = cap * 0.10 * stepDt;
            const nextTotal = Math.min(cap, cur + add);
            const nextMag = Math.min(def.magSize, nextTotal);
            const nextRes = Math.max(0, Math.min(maxRes, nextTotal - nextMag));
            st.mag = nextMag;
            if (Number.isFinite(st.reserve)) st.reserve = nextRes;
            if (wId === (b.activeWeaponId ?? wId) || totalCap === 0) {
              totalCur = nextTotal;
              totalCap = cap;
            }
          }
          if (totalCap > 0) {
            b.ammoRatio = Math.max(0, Math.min(1, totalCur / totalCap));
          }
        }
      };

      const homeZone = getTeamHomeZone(bot);
      const atHome = isBotInHomeZone(bot, homeZone);
      if (atHome) {
        rechargeBotAtHome(bot, dt);
      }

      const hpRatioNow = bot.maxHp > 0 ? bot.hp / bot.maxHp : 1;
      const ammoRatioNow = bot.ammoRatio ?? 1;
      const readyToReturn = hpRatioNow >= 0.80 && ammoRatioNow >= 0.80;

      const hitRecently = Number.isFinite(bot.lastHitTime) && (simTime - bot.lastHitTime) <= 3.0;
      const fromY = (bot.chassisId === 'spotter_drone' || bot.chassisId === 'cargo_drone' || bot.chassisId === 'interceptor_drone') ? (bot.y ?? 4.0) : (bot.y ?? 0) + 1.2;
      let enemyThreatClose = false;
      for (const other of allBots) {
        if (!other || other.hp <= 0 || other.team === bot.team) continue;
        const d = Math.hypot(other.x - bot.x, other.z - bot.z);
        if (d <= 18.0) {
          if (!weapons?.checkLineOfSight || weapons.checkLineOfSight(
            { x: bot.x, y: fromY, z: bot.z },
            { x: other.x, y: (other.y ?? 0) + 1.2, z: other.z },
          )) {
            enemyThreatClose = true;
            break;
          }
        }
      }
      const abortHomeRecharge = hitRecently || enemyThreatClose;
      if (bot.isRechargingAtHome && (readyToReturn || abortHomeRecharge)) {
        bot.isRechargingAtHome = false;
        if (readyToReturn && bot.directCommand?.type === 'RETREAT') {
          bot.directCommand = null;
        }
      }

      const leader = getActive(bot.ownerSlot ?? 0);
      const cmd = bot.directCommand;
      const target = bot.aiTargetId ? botsMap.get(bot.aiTargetId) : null;
      const intent = activeBotManager?.getIntent?.(bot.id) ?? null;
      const needsRetreat = !abortHomeRecharge && Boolean(bot.isRechargingAtHome || hasPrio5Emergency(bot) || cmd?.type === 'RETREAT');
      let mortarBlockedOrFar = false;

      // Priority-5 / Retreat / Home-Feld Recharge check (#13: pauses immediately under fire or <=18m LOS enemy)
      if (needsRetreat && homeZone) {
        if (atHome) {
          if (!readyToReturn) {
            bot.isRechargingAtHome = true;
            bot.isMoving = false;
            bot.actualSpeed = 0;
          } else {
            bot.isRechargingAtHome = false;
            if (bot.directCommand?.type === 'RETREAT') bot.directCommand = null;
          }
        } else {
          stepAutonomousMove(bot, homeZone.cx, homeZone.cz, dt, 1.15, allBots);
        }
      } else if (cmd?.type === 'WAIT') {
        bot.isMoving = false;
        bot.actualSpeed = 0;
      } else if (cmd?.type === 'FOLLOW' && leader) {
        // 140° semicircle formation around leader; shield bots prioritized front/side
        const followers = allBots
          .filter((b) => b && b.hp > 0 && b.ownerSlot === bot.ownerSlot && b.id !== leader.id && b.directCommand?.type === 'FOLLOW')
          .sort((a, b) => {
            const aShield = (a.chassisId === 'aegis' || a.aegisShieldActive || (a.shieldHits ?? 0) > 0) ? 0 : 1;
            const bShield = (b.chassisId === 'aegis' || b.aegisShieldActive || (b.shieldHits ?? 0) > 0) ? 0 : 1;
            if (aShield !== bShield) return aShield - bShield;
            return String(a.id).localeCompare(String(b.id));
          });
        const idx = Math.max(0, followers.findIndex((b) => b.id === bot.id));
        const total = Math.max(1, followers.length);
        const arcRad = (140 * Math.PI) / 180;
        const frac = total === 1 ? 0 : (idx / (total - 1)) * 2 - 1; // [-1 .. +1]
        const offsetAngle = frac * (arcRad * 0.5);
        const formAngle = (leader.yaw ?? 0) + offsetAngle;
        const ring = Math.floor(idx / 5);
        const minSafeDist = (leader.radius ?? 0.5) + (bot.radius ?? 0.5) + 1.0;
        const formRadius = Math.max(minSafeDist + 0.5, 3.2 + ring * 2.2);
        const rBot = getBotCollisionRadius(bot);
        // Back direction from leader yaw: (-sin(formAngle), -cos(formAngle)) = (sin(formAngle + PI), cos(formAngle + PI))
        const spot = findWalkableAround(leader.x, leader.z, formAngle + Math.PI, formRadius, rBot);
        if (spot) {
          const d = Math.hypot(spot.x - bot.x, spot.z - bot.z);
          if (d > 0.65) {
            stepAutonomousMove(bot, spot.x, spot.z, dt, 1.05, allBots);
          } else {
            bot.isMoving = false;
            bot.actualSpeed = 0;
            bot.yaw = leader.yaw ?? bot.yaw;
          }
        } else {
          bot.isMoving = false;
          bot.actualSpeed = 0;
          bot.yaw = leader.yaw ?? bot.yaw;
        }
      } else if (
        cmd?.type === 'FLANK_LEFT'
        || cmd?.type === 'FLANK_RIGHT'
        || cmd?.type === 'FLANK_FRONT_LEFT'
        || cmd?.type === 'FLANK_FRONT_RIGHT'
        || cmd?.type === 'FLANK_BACK_LEFT'
        || cmd?.type === 'FLANK_BACK_RIGHT'
      ) {
        const ref = leader ?? target;
        if (ref) {
          const lYaw = leader?.yaw ?? 0;
          const fwdX = -Math.sin(lYaw);
          const fwdZ = -Math.cos(lYaw);
          const rightX = Math.cos(lYaw);
          const rightZ = -Math.sin(lYaw);
          const isBack = cmd.type === 'FLANK_BACK_LEFT' || cmd.type === 'FLANK_BACK_RIGHT';
          const isLeft = cmd.type === 'FLANK_LEFT' || cmd.type === 'FLANK_FRONT_LEFT' || cmd.type === 'FLANK_BACK_LEFT';
          const fwdSign = isBack ? -1 : 1;
          const sideSign = isLeft ? -1 : 1;
          const gx = ref.x + fwdX * fwdSign * 5.0 + rightX * sideSign * 4.5;
          const gz = ref.z + fwdZ * fwdSign * 5.0 + rightZ * sideSign * 4.5;
          stepAutonomousMove(bot, gx, gz, dt, 1.1, allBots);
        }
      } else if (cmd?.type === 'COVER_ME' && leader) {
        // Position 1.0m surface-gap in front of leader along leader's look direction without colliding/pushing
        const lYaw = leader.yaw ?? cmd.anchor?.yaw ?? 0;
        const frontDist = (leader.radius ?? 0.5) + (bot.radius ?? 0.5) + 1.0;
        const rBot = getBotCollisionRadius(bot);
        // Forward vector (-sin(lYaw), -cos(lYaw)) corresponds to angle (lYaw + PI) in (sin(a), cos(a))
        const spot = findWalkableAround(leader.x, leader.z, lYaw + Math.PI, frontDist, rBot, [0, 0.55, -0.55, 1.1, -1.1, 1.7, -1.7]);
        if (spot) {
          const d = Math.hypot(spot.x - bot.x, spot.z - bot.z);
          if (d > 0.55) {
            stepAutonomousMove(bot, spot.x, spot.z, dt, 1.1, allBots);
          } else {
            bot.isMoving = false;
            bot.actualSpeed = 0;
            bot.yaw = lYaw;
          }
        } else {
          bot.isMoving = false;
          bot.actualSpeed = 0;
          bot.yaw = lYaw;
        }
      } else if (intent) {
        if (intent.seq !== bot._lastIntentSeq) {
          bot._lastIntentSeq = intent.seq;
          bot.aiPath = Array.isArray(intent.path) ? intent.path.slice() : [];
          bot.aiPathIdx = 0;
        }

        // Non-movement chip actions
        if (intent.actionCmd === 'A_SHIELD') {
          bot.aegisShieldActive = true;
        } else if (intent.actionCmd === 'A_HEAL') {
          let hurtAlly = null;
          let bestD = 4.0;
          for (const ally of allBots) {
            if (!ally || ally.id === bot.id || ally.team !== bot.team || ally.hp <= 0 || ally.hp >= ally.maxHp) continue;
            const ad = Math.hypot(ally.x - bot.x, ally.z - bot.z);
            if (ad <= bestD) {
              bestD = ad;
              hurtAlly = ally;
            }
          }
          if (hurtAlly) {
            hurtAlly.hp = Math.min(hurtAlly.maxHp, hurtAlly.hp + 12 * dt);
          }
        } else if (intent.actionCmd === 'A_RESUPPLY_ALLY') {
          bot._resupplyAccum = (bot._resupplyAccum ?? 0) + dt;
          if (bot._resupplyAccum >= 2.0) {
            for (const ally of allBots) {
              if (!ally || ally.id === bot.id || ally.team !== bot.team || ally.hp <= 0) continue;
              if (Math.hypot(ally.x - bot.x, ally.z - bot.z) <= 4.0) {
                const ws = ally.weaponStates?.[ally.activeWeaponId];
                if (ws && Number.isFinite(ws.reserve)) {
                  ws.reserve += 15;
                  bot._resupplyAccum = 0;
                  break;
                }
              }
            }
          }
        } else if (intent.actionCmd === 'F_MARK' && target && target.hp > 0) {
          target.markedTimer = Math.max(target.markedTimer ?? 0, 5.0);
        }

        const isMortarUnit = bot.chassisId === 'mortar' || bot.chassisId === 'heavy_mortar_walker';
        const mortarWep = isMortarUnit ? weapons?.resolveActiveWeaponDef?.(bot)?.def : null;
        let handledMortarBand = false;
        mortarBlockedOrFar = false;
        if (isMortarUnit && target && target.hp > 0 && mortarWep) {
          const isDeployed = Boolean(bot.deployed || bot.stance === 'HALTEN');
          const baseMax = mortarWep.maxRange ?? mortarWep.optimalRange ?? 36.0;
          const effMaxRange = (isDeployed && mortarWep.deploy?.rangeBonus)
            ? baseMax + mortarWep.deploy.rangeBonus
            : baseMax;
          const minR = mortarWep.minRange ?? 6.0;
          const minBand = minR + 2.0;
          const maxBand = Math.max(minBand + 4.0, effMaxRange - 3.0);
          const td = Math.hypot(target.x - bot.x, target.z - bot.z);
          if (td > effMaxRange) {
            mortarBlockedOrFar = true;
          } else if (td >= minR && weapons?.computeMortarArc) {
            const mOrigin = worldRenderer?.getBotMuzzleOrigin?.(bot) ?? computeBotMuzzleOrigin(bot);
            const aimDx = target.x - mOrigin.x;
            const aimDz = target.z - mOrigin.z;
            const aimL = Math.hypot(aimDx, aimDz) || 1;
            const arcCheck = weapons.computeMortarArc(
              mOrigin,
              { x: aimDx / aimL, y: 0.45, z: aimDz / aimL },
              mortarWep,
              { shooter: bot, targetPos: { x: target.x, y: target.y ?? 0, z: target.z }, grid: arena?.grid },
            );
            if (arcCheck?.blockedByObstacle) mortarBlockedOrFar = true;
          }
          if (td < minBand) {
            const awayAngle = Math.atan2(bot.x - target.x, bot.z - target.z);
            const retreatSpot = findWalkableAround(bot.x, bot.z, awayAngle, 3.2, getBotCollisionRadius(bot), [0, 0.7, -0.7, 1.35, -1.35]);
            if (retreatSpot) {
              stepAutonomousMove(bot, retreatSpot.x, retreatSpot.z, dt, 1.0, allBots);
            } else {
              bot.isMoving = false;
              bot.actualSpeed = 0;
            }
            handledMortarBand = true;
          } else if (td <= maxBand && !mortarBlockedOrFar) {
            bot.isMoving = false;
            bot.actualSpeed = 0;
            handledMortarBand = true;
          }
        }

        if (handledMortarBand) {
          // Stay inside mortar firing band or back out cleanly
        } else if (intent.holdPosition || intent.actionCmd === 'A_WAIT') {
          bot.isMoving = false;
          bot.actualSpeed = 0;
        } else {
          const speedMult = intent.speedMult ?? 1.0;
          const path = bot.aiPath;
          const arrivalR = Math.max(0.55, getBotCollisionRadius(bot) * 0.85);
          let wp = null;
          if (Array.isArray(path) && path.length > 0) {
            while (bot.aiPathIdx < path.length) {
              const cand = path[bot.aiPathIdx];
              if (Math.hypot(cand.x - bot.x, cand.z - bot.z) < arrivalR) {
                bot.aiPathIdx += 1;
              } else {
                wp = cand;
                break;
              }
            }
          }
          if (wp) {
            stepAutonomousMove(bot, wp.x, wp.z, dt, speedMult, allBots);
          } else if (Number.isFinite(intent.moveX) && Number.isFinite(intent.moveZ)) {
            stepAutonomousMove(bot, intent.moveX, intent.moveZ, dt, speedMult, allBots);
          } else {
            bot.isMoving = false;
            bot.actualSpeed = 0;
          }
        }

        if (bot.goal && Math.hypot(bot.goal.x - bot.x, bot.goal.z - bot.z) < 1.2) {
          bot.goal = null;
        }
      } else if (bot.team === 'TEAM_RED') {
        // Gentle patrol sway for enemy bots when no botManager is attached
        if (!bot.homePos) bot.homePos = { x: bot.x, z: bot.z };
        const patrolX = bot.homePos.x + Math.sin(simTime * 0.55 + i) * 2.5;
        if (!target || Math.hypot(target.x - bot.x, target.z - bot.z) > 10) {
          stepAutonomousMove(bot, patrolX, bot.homePos.z, dt, 1.0, allBots);
        } else {
          bot.isMoving = false;
        }
      } else {
        bot.isMoving = false;
      }

      // Engage visible (or unobstructed indirect-arc mortar) target within weapon maxRange
      const isMortarTargetCheck = bot.chassisId === 'mortar' || bot.chassisId === 'heavy_mortar_walker';
      const activeFireDef = weapons?.resolveActiveWeaponDef?.(bot)?.def ?? activeWpnDef;
      const effWepMaxRange = (() => {
        if (!activeFireDef) return 40;
        const base = activeFireDef.maxRange ?? activeFireDef.optimalRange ?? 36;
        if ((bot.deployed || bot.stance === 'HALTEN') && activeFireDef.deploy?.rangeBonus) {
          return base + activeFireDef.deploy.rangeBonus;
        }
        return base;
      })();
      const tgtDistNow = target ? Math.hypot(target.x - bot.x, target.z - bot.z) : Infinity;
      const blockedByMortarCheck = isMortarTargetCheck && mortarBlockedOrFar;
      const skipFire = intent?.actionCmd === 'A_RETREAT'
        || Boolean(intent?.holdFire)
        || bot.roe === 'NICHT_SCHIESSEN'
        || blockedByMortarCheck
        || tgtDistNow > effWepMaxRange * 1.02;
      const turnRate = CHASSIS_TURN_RATES[bot.chassisId] ?? 6.5;
      if (!skipFire && target && target.hp > 0 && weapons?.fireWeapon) {
        const dx = target.x - bot.x;
        const dz = target.z - bot.z;
        const targetYaw = Math.atan2(-dx, -dz);
        let angleDiff = 0;
        if (TURRET_CHASSIS_SET.has(bot.chassisId)) {
          bot.turretYaw = rotateTowardsAngle(bot.turretYaw ?? bot.yaw ?? 0, targetYaw, turnRate * dt);
          angleDiff = Math.abs(normalizeAngle(targetYaw - bot.turretYaw));
        } else {
          const prevYaw = bot.yaw ?? 0;
          bot.yaw = rotateTowardsAngle(prevYaw, targetYaw, turnRate * dt);
          if (!bot.isMoving) {
            bot.turnRateVel = normalizeAngle(bot.yaw - prevYaw) / Math.max(dt, 1e-4);
          }
          angleDiff = Math.abs(normalizeAngle(targetYaw - bot.yaw));
        }
        const aimAligned = !AIM_LOCK_CHASSIS_SET.has(bot.chassisId) || angleDiff < 0.05;
        bot.aimAligned = aimAligned;
        const fireMode = intent?.params?.mode ?? (intent?.fireMode === 'SUPPRESS' ? 'Sperrfeuer' : 'Salve');
        const cdMin = fireMode === 'Sperrfeuer' ? 0.6 : fireMode === 'Einzelschuss' ? 1.3 : 0.95;
        const spread = fireMode === 'Sperrfeuer' ? 0.2 : fireMode === 'Einzelschuss' ? 0.08 : 0.14;
        bot.aiFireCd = (bot.aiFireCd ?? 0.9) - dt;
        if (aimAligned && bot.aiFireCd <= 0) {
          bot.aiFireCd = cdMin + activeRng.next() * 0.45;
          const muzzleOrigin = worldRenderer?.getBotMuzzleOrigin?.(bot) ?? computeBotMuzzleOrigin(bot);
          const targetIsDrone = target.chassisId === 'spotter_drone' || target.chassisId === 'cargo_drone' || target.chassisId === 'interceptor_drone';
          const targetY = targetIsDrone ? (target.y ?? 4.0) : (target.y ?? 0) + 0.9;
          const aimDx = target.x - muzzleOrigin.x;
          const aimDy = targetY - muzzleOrigin.y;
          const aimDz = target.z - muzzleOrigin.z;
          const useBotCenterDir = (aimDx * dx + aimDz * dz) <= 0;
          const dirX = useBotCenterDir ? dx : aimDx;
          const dirY = aimDy;
          const dirZ = useBotCenterDir ? dz : aimDz;
          const dist3D = Math.hypot(dirX, dirY, dirZ) || 1;
          weapons.fireWeapon(
            bot,
            muzzleOrigin,
            { x: dirX / dist3D, y: dirY / dist3D, z: dirZ / dist3D },
            {
              bots: allBots,
              enforceAimLock: true,
              spreadOverride: spread,
              damageMult: bot.team === 'TEAM_RED' ? 0.55 : 0.85,
              targetPos: isIndirectMortar ? { x: target.x, y: target.y ?? 0, z: target.z } : null,
              onDeath: (dead, killer) => (externalOnBotDeath ? externalOnBotDeath(dead, killer) : onBotDeath(dead, killer)),
              onBotDamaged: (hitBot, dmg) => {
                if (hitBot.ownerSlot !== undefined && hitBot.id === slots[hitBot.ownerSlot]?.activeBotId) {
                  onActiveBotDamaged(hitBot.ownerSlot, dmg);
                }
              },
            },
          );
        }
      } else if (TURRET_CHASSIS_SET.has(bot.chassisId)) {
        bot.turretYaw = rotateTowardsAngle(bot.turretYaw ?? bot.yaw ?? 0, bot.yaw ?? 0, turnRate * 0.7 * dt);
      }
    }
  }

  let externalOnBotDeath = null;

  function init(ctx = {}) {
    if (ctx.eventBus) activeBus = ctx.eventBus;
    if (ctx.weaponsSystem) weapons = ctx.weaponsSystem;
    if (ctx.worldRenderer) worldRenderer = ctx.worldRenderer;
    if (ctx.arena) arena = ctx.arena;
    if (ctx.botManager) activeBotManager = ctx.botManager;
    if (typeof ctx.emergencyEject === 'boolean') emergencyEject = ctx.emergencyEject;
    if (typeof ctx.killcamEnabled === 'boolean') killcamEnabled = ctx.killcamEnabled;
    if (ctx.rng) activeRng = ctx.rng;
    if (typeof ctx.aiEnabled === 'boolean') aiEnabled = ctx.aiEnabled;
    if (typeof ctx.onBotDeath === 'function') externalOnBotDeath = ctx.onBotDeath;
    slots = Array.from({ length: 6 }, (_, i) => createSlotState(i));
    simTime = 0;
    if (ctx.bots) setBots(ctx.bots);
    return api;
  }

  function update(dt = 0, ctx = {}) {
    simTime += dt;
    if (ctx.arena) arena = ctx.arena;
    if (ctx.bots) setBots(ctx.bots);
    if (ctx.botManager) activeBotManager = ctx.botManager;

    for (const bot of botsMap.values()) {
      bot.simTime = simTime;
      if ((bot.markedTimer ?? 0) > 0 && slots.every((s) => s.activeBotId !== bot.id)) {
        // markedTimer decremented inside autonomous loop too
      }
    }

    for (const st of slots) {
      if (st.commandToast) {
        st.commandToast.ttl -= dt;
        if (st.commandToast.ttl <= 0) st.commandToast = null;
      }
      if (st.alertOffer) {
        st.alertOffer.ttl -= dt;
        if (st.alertOffer.ttl <= 0) st.alertOffer = null;
      }

      if (st.phase === 'UPLINKING') {
        st.uplinkTimer -= dt;
        if (st.uplinkTimer <= 0) {
          const target = botsMap.get(st.uplinkTargetId);
          if (target && target.hp > 0 && target.ownerSlot === st.slotId) {
            st.activeBotId = target.id;
            st.uplinkCount += 1;
            activeBus?.emit(CORE_EVENTS.POSSESSION_SWITCH, { slot: st.slotId, botId: target.id, instant: false });
            activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'possession_switch' });
          }
          st.phase = 'ACTIVE';
          st.uplinkTargetId = '';
          st.uplinkTimer = 0;
          st.uplinkUnderFire = false;
        }
      } else if (st.phase === 'EJECTING') {
        st.ejectTimer -= dt;
        if (st.ejectTimer <= 0) {
          const target = botsMap.get(st.ejectTargetId) ?? findNearestOwnBot(st.slotId, { x: 0, z: 0 }, '');
          if (target) {
            st.activeBotId = target.id;
            st.phase = 'ACTIVE';
            activeBus?.emit(CORE_EVENTS.POSSESSION_SWITCH, { slot: st.slotId, botId: target.id, viaEject: true });
          } else {
            st.phase = 'DEFEATED';
            st.defeated = true;
          }
          st.ejectTimer = 0;
          st.ejectFromPos = null;
          st.ejectTargetId = '';
        }
      } else if (st.phase === 'REBOOTING') {
        st.rebootTimer -= dt;
        if (st.rebootTimer <= 0) {
          selectRebootTarget(st.rebootSelectedIdx, st.slotId);
        }
      }
    }

    updateAutonomousBots(dt);
  }

  function exportState() {
    return {
      simTime,
      emergencyEject,
      killcamEnabled,
      autoPossessionAlert,
      maxDirectCommands,
      forwardRelayTeams: Array.from(forwardRelayHeldByTeam),
      slots: slots.map((s) => ({ ...s })),
    };
  }

  function importState(saved) {
    if (!saved || typeof saved !== 'object') return;
    if (typeof saved.simTime === 'number') simTime = saved.simTime;
    if (typeof saved.emergencyEject === 'boolean') emergencyEject = saved.emergencyEject;
    if (typeof saved.killcamEnabled === 'boolean') killcamEnabled = saved.killcamEnabled;
    if (typeof saved.autoPossessionAlert === 'boolean') autoPossessionAlert = saved.autoPossessionAlert;
    if (saved.maxDirectCommands === 3 || saved.maxDirectCommands === 5) maxDirectCommands = saved.maxDirectCommands;
    forwardRelayHeldByTeam = new Set(Array.isArray(saved.forwardRelayTeams) ? saved.forwardRelayTeams : []);
    if (Array.isArray(saved.slots)) {
      for (let i = 0; i < Math.min(6, saved.slots.length); i += 1) {
        slots[i] = { ...createSlotState(i), ...saved.slots[i] };
      }
    }
  }

  function dispose() {
    botsMap.clear();
    forwardRelayHeldByTeam.clear();
    slots = Array.from({ length: 6 }, (_, i) => createSlotState(i));
    weapons = null;
    worldRenderer = null;
    arena = null;
    activeBotManager = null;
    simTime = 0;
  }

  const api = {
    init,
    update,
    exportState,
    importState,
    dispose,
    setBots,
    resetSlots,
    clearDefeated,
    setSpectatorMode,
    isSpectating,
    getActive,
    getSlotState: (slot = 0) => slots[slot] ? { ...slots[slot] } : null,
    getOwnLivingBots,
    getRadioRange,
    computeUplinkDuration,
    switchTo,
    onActiveBotDamaged,
    onBotDeath,
    selectRebootTarget,
    acceptAlertJump,
    triggerAlarmOffer,
    command,
    getFormationState,
    setEmergencyEject: (flag) => { emergencyEject = Boolean(flag); },
    setKillcamEnabled: (flag) => { killcamEnabled = Boolean(flag); },
    setForwardRelayHeld: (team, held) => {
      if (held) forwardRelayHeldByTeam.add(team);
      else forwardRelayHeldByTeam.delete(team);
    },
    setMaxDirectCommands: (count) => { maxDirectCommands = count === 3 ? 3 : 5; },
    setAiEnabled: (flag) => { aiEnabled = Boolean(flag); },
    setOnBotDeath: (cb) => { externalOnBotDeath = typeof cb === 'function' ? cb : null; },
    setArena: (nextArena) => { arena = nextArena; },
    SLOT_TO_TEAM,
    DIRECT_COMMANDS,
  };
  return api;
}

export const possessionController = createPossessionController();

export const init = (ctx) => possessionController.init(ctx);
export const update = (dt, ctx) => possessionController.update(dt, ctx);
export const exportState = () => possessionController.exportState();
export const importState = (s) => possessionController.importState(s);
export const dispose = () => possessionController.dispose();

export default possessionController;
