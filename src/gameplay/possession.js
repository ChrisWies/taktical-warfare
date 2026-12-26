/**
 * TACTICAL WARFARE (v1.8-stage3) — 6-Slot PossessionController & Direct Commands
 * Source: docs/specs/03_SPEC_GAMEPLAY_POSSESSION.md §3 & §4
 * Enforces ownerSlot[0..5] protection, LOS/<20m radio range, 1.5s/2.5s/1.0s/0.5s uplink,
 * Hit-Cancel on DMG > 0, Last-Stand 12m F_MARK, 2.5s Killcam beam, 0.8s Eject / 1.0s Re-Boot,
 * Alarm-Jump [SPACE], Prio-5 emergency refusal over direct commands, and formation state.
 * Autonomous bot AI & locomotion are exclusively owned by src/gameplay/botManager.js.
 */

import { CORE_ITEMS, HOME_ZONE_CONFIG, UPLINK_COOLDOWN_SEC } from '../config/balanceConfig.js';
import { getWeapon } from '../config/weaponsRegistry.js';
import { CORE_EVENTS, eventBus as defaultEventBus } from '../core/eventBus.js';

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

export function hasPrio5Emergency(bot) {
  if (!bot) return null;
  if (bot.overloadActive) return 'Overload aktiv';
  if (bot.maxHp > 0 && bot.hp / bot.maxHp < HOME_ZONE_CONFIG.prio5HpThreshold) return 'HP kritisch (<20%)';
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
    uplinkCooldownTimer: 0,
    uplinkCooldownMax: UPLINK_COOLDOWN_SEC,
    _uplinkBypassCooldown: false,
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
} = {}) {
  let activeBus = bus;
  let botsMap = new Map();
  let slots = Array.from({ length: 6 }, (_, i) => createSlotState(i));
  let weapons = null;
  let worldRenderer = null;
  let arena = null;
  let simTime = 0;
  let emergencyEject = true;
  let killcamEnabled = true;
  let autoPossessionAlert = true;
  let testMode = false;
  let forwardRelayHeldByTeam = new Set();
  let maxDirectCommands = 5;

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

  function getActiveBotIds() {
    return new Set(slots.map((s) => s.activeBotId).filter(Boolean));
  }

  function resetSlots() {
    slots = Array.from({ length: 6 }, (_, i) => createSlotState(i));
    simTime = 0;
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

  function switchTo(botId, slot = 0, {
    instant = false,
    manualSwitch = false,
    isInitialSpawn = false,
    bypassCooldown = false,
    testMode: callTestMode = false,
  } = {}) {
    const st = slots[slot];
    if (!st) return { ok: false, reason: 'invalid_slot' };
    if (st.defeated && !st.spectating) return { ok: false, reason: 'invalid_slot' };
    const target = botsMap.get(botId);
    if (!target || target.hp <= 0) return { ok: false, reason: 'target_dead_or_missing' };
    if (target.ownerSlot !== slot) return { ok: false, reason: 'not_owned_by_slot' };
    if (target.id === st.activeBotId && st.phase === 'ACTIVE' && !st.spectating) return { ok: false, reason: 'already_active' };

    const isExempt = Boolean(isInitialSpawn || bypassCooldown || callTestMode || testMode);
    const isRegularManual = !instant || Boolean(manualSwitch);
    if (isRegularManual && !isExempt && (st.uplinkCooldownTimer ?? 0) > 0) {
      const rem = Number(st.uplinkCooldownTimer.toFixed(2));
      st.commandToast = { text: `UPLINK-COOLDOWN: ${rem.toFixed(1)}s`, ttl: 1.5 };
      return { ok: false, reason: 'uplink_cooldown', cooldownRemaining: rem };
    }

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
      st._uplinkBypassCooldown = false;
      if (manualSwitch && !isExempt) {
        st.uplinkCooldownTimer = UPLINK_COOLDOWN_SEC;
      }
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
    st._uplinkBypassCooldown = isExempt;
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

  function init(ctx = {}) {
    if (ctx.eventBus) activeBus = ctx.eventBus;
    if (ctx.weaponsSystem) weapons = ctx.weaponsSystem;
    if (ctx.worldRenderer) worldRenderer = ctx.worldRenderer;
    if (ctx.arena) arena = ctx.arena;
    if (typeof ctx.emergencyEject === 'boolean') emergencyEject = ctx.emergencyEject;
    if (typeof ctx.killcamEnabled === 'boolean') killcamEnabled = ctx.killcamEnabled;
    if (typeof ctx.testMode === 'boolean') testMode = ctx.testMode;
    slots = Array.from({ length: 6 }, (_, i) => createSlotState(i));
    simTime = 0;
    if (ctx.bots) setBots(ctx.bots);
    return api;
  }

  function update(dt = 0, ctx = {}) {
    simTime += dt;
    if (ctx.arena) arena = ctx.arena;
    if (ctx.bots) setBots(ctx.bots);

    const activeIds = getActiveBotIds();
    for (const bot of botsMap.values()) {
      bot.simTime = simTime;
      if (activeIds.has(bot.id) && (bot.markedTimer ?? 0) > 0) {
        bot.markedTimer = Math.max(0, bot.markedTimer - dt);
      }
    }

    for (const st of slots) {
      if ((st.uplinkCooldownTimer ?? 0) > 0) {
        st.uplinkCooldownTimer = Math.max(0, st.uplinkCooldownTimer - dt);
      }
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
            if (!testMode && !st._uplinkBypassCooldown) {
              st.uplinkCooldownTimer = UPLINK_COOLDOWN_SEC;
            }
            activeBus?.emit(CORE_EVENTS.POSSESSION_SWITCH, { slot: st.slotId, botId: target.id, instant: false });
            activeBus?.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'possession_switch' });
          }
          st.phase = 'ACTIVE';
          st.uplinkTargetId = '';
          st.uplinkTimer = 0;
          st.uplinkUnderFire = false;
          st._uplinkBypassCooldown = false;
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

  }

  function exportState() {
    return {
      simTime,
      emergencyEject,
      killcamEnabled,
      autoPossessionAlert,
      testMode,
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
    if (typeof saved.testMode === 'boolean') testMode = saved.testMode;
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
    simTime = 0;
    testMode = false;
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
    getActiveBotIds,
    getSlotState: (slot = 0) => slots[slot] ? { ...slots[slot] } : null,
    getOwnLivingBots,
    getRadioRange,
    computeUplinkDuration,
    switchTo,
    onActiveBotDamaged,
    hasPrio5Emergency,
    onBotDeath,
    selectRebootTarget,
    acceptAlertJump,
    triggerAlarmOffer,
    command,
    getFormationState,
    setEmergencyEject: (flag) => { emergencyEject = Boolean(flag); },
    setKillcamEnabled: (flag) => { killcamEnabled = Boolean(flag); },
    setTestMode: (flag) => { testMode = Boolean(flag); },
    setForwardRelayHeld: (team, held) => {
      if (held) forwardRelayHeldByTeam.add(team);
      else forwardRelayHeldByTeam.delete(team);
    },
    setMaxDirectCommands: (count) => { maxDirectCommands = count === 3 ? 3 : 5; },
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
