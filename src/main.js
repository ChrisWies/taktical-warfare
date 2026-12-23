/**
 * TACTICAL WARFARE (v1.4-final) — Phase P1 Bootstrap
 * Wires P0 Core/Storage/Audio/DevMode with P1 3D World, TextureAtlas, ArenaRegistry,
 * MazeGenerator, Voxel-DDA Weapons, Items, 6-Slot PossessionController, PlayerController & HUD.
 */

import {
  BRANDING,
  CHASSIS_STATS,
  PERF_CONFIG,
  STARTER_BOTS,
} from './config/balanceConfig.js';
import { getWeapon } from './config/weaponsRegistry.js';
import { adaptiveSynthScore } from './audio/adaptiveSynthScore.js';
import { audioEngine } from './audio/audioEngine.js';
import { assetLoader } from './core/assetLoader.js';
import { eventBus } from './core/eventBus.js';
import { keybindManager } from './core/keybindManager.js';
import { state } from './core/state.js';
import { botManager } from './gameplay/botManager.js';
import { careerManager } from './gameplay/careerManager.js';
import { commandPost } from './gameplay/commandPost.js';
import { inputRouter } from './gameplay/inputRouter.js';
import { itemsSystem } from './gameplay/items.js';
import { modeManager } from './gameplay/modeManager.js';
import { playerController } from './gameplay/playerController.js';
import { possessionController } from './gameplay/possession.js';
import { replayRecorder } from './gameplay/replayRecorder.js';
import { sapperSystem } from './gameplay/sapperSystem.js';
import { weaponsSystem } from './gameplay/weapons.js';
import { wreckSystem } from './gameplay/wreckSystem.js';
import { backupVault } from './storage/backupVault.js';
import { saveManager } from './storage/saveManager.js';
import { arenaTestPanel } from './tools/arenaTestPanel.js';
import { devMode } from './tools/devMode.js';
import { combatHud } from './ui/combatHud.js';
import { uiManager } from './ui/ui.js';
import { arenaRegistry, TILE_PROPERTIES } from './world/arenaRegistry.js';
import { environmentSystem } from './world/environmentSystem.js';
import { textureAtlas } from './world/textureAtlas.js';
import { worldRenderer } from './world/worldRenderer.js';

function downloadBytes(filename, bytes) {
  if (typeof document === 'undefined' || typeof Blob === 'undefined' || typeof URL === 'undefined') return;
  const blob = new Blob([bytes], { type: 'application/octet-stream' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function normalizeWeaponId(wId) {
  return wId === 'RIFLE' ? 'BURST_RIFLE' : wId;
}

function cloneChipStack(stack) {
  if (!Array.isArray(stack)) return [];
  return stack
    .filter((slot) => slot && typeof slot === 'object' && slot.chipId)
    .map((slot) => ({
      chipId: slot.chipId,
      prio: Number.isFinite(Number(slot.prio)) ? Number(slot.prio) : 1,
      params: slot.params && typeof slot.params === 'object' ? { ...slot.params } : {},
      conditions: Array.isArray(slot.conditions) ? [...slot.conditions] : [],
      condParams: slot.condParams && typeof slot.condParams === 'object'
        ? Object.fromEntries(Object.entries(slot.condParams).map(([k, v]) => [k, v && typeof v === 'object' ? { ...v } : v]))
        : {},
      isAceReserve: Boolean(slot.isAceReserve),
      disabled: Boolean(slot.disabled),
    }));
}

function computeBotAmmoRatio(bot) {
  const states = bot?.weaponStates;
  if (!states || typeof states !== 'object') return 1;
  const activeId = bot.activeWeaponId;
  const st = activeId ? states[activeId] : Object.values(states)[0];
  if (!st) return 1;
  const wDef = getWeapon(st.id ?? activeId);
  if (!wDef || wDef.infiniteAmmo || !Number.isFinite(wDef.magSize)) return 1;
  const mag = Number(st.mag ?? 0);
  const reserve = Number(st.reserve ?? 0);
  const totalCur = Math.max(0, mag + (Number.isFinite(reserve) ? reserve : 0));
  const cap = Math.max(1, wDef.magSize + (Number.isFinite(wDef.maxReserve) ? wDef.maxReserve : 0));
  return Math.max(0, Math.min(1, totalCur / cap));
}

function createBotEntity({
  id,
  name,
  chassisId,
  weaponId,
  team,
  ownerSlot,
  x,
  z,
  yaw,
  chipStack = [],
  envReflex = 'AUTO_TACTICAL',
  weaponLv = 1,
  veteranStars = 0,
  roe = 'FEUER_FREI',
}) {
  const stats = CHASSIS_STATS[chassisId] ?? CHASSIS_STATS.hunter;
  const clonedChips = cloneChipStack(chipStack);
  const normalizedWeaponId = normalizeWeaponId(weaponId);
  const bot = {
    id,
    name,
    chassisId,
    team,
    ownerSlot,
    x,
    y: 0,
    z,
    yaw,
    pitch: 0,
    radius: stats.radius,
    hp: stats.hp,
    maxHp: stats.hp,
    shieldHits: 0,
    maxShieldHits: 0,
    fragCount: team === 'TEAM_BLUE' ? 1 : 0,
    aegisShieldActive: chassisId === 'aegis',
    isMoving: false,
    isPlayerControlled: false,
    walkPhase: 0,
    hitFlashTimer: 0,
    markedTimer: 0,
    uplinkBoosterTimer: 0,
    directCommand: null,
    simTime: 0,
    lastHitAt: -10,
    godMode: false,
    infAmmo: false,
    chipStack: clonedChips,
    chips: cloneChipStack(clonedChips),
    envReflex,
    weaponLv,
    veteranStars,
    roe,
    ammoRatio: 1,
    activeChipLabel: '',
  };
  weaponsSystem.initBotWeapons(
    bot,
    normalizedWeaponId ? [normalizedWeaponId, ...stats.defaultWeapons.filter((w) => w !== normalizedWeaponId)] : null,
  );
  return bot;
}

function spawnMatchEntities(arena, session = null) {
  const bots = [];
  const wrecks = [];
  const domes = [];
  const botMap = new Map();

  const roster = Array.isArray(state.getSlice('meta')?.squadState?.roster)
    ? state.getSlice('meta').squadState.roster
    : [];

  let blueTemplates;
  if (Array.isArray(session?.playerChassisList) && session.playerChassisList.length > 0) {
    const usedIndices = new Set();
    blueTemplates = session.playerChassisList.map((cid, idx) => {
      let rIdx = roster.findIndex((r, i) => !usedIndices.has(i) && r?.chassisId === cid);
      if (rIdx === -1) rIdx = roster.findIndex((r) => r?.chassisId === cid);
      if (rIdx !== -1) usedIndices.add(rIdx);
      const match = rIdx !== -1 ? roster[rIdx] : null;
      return {
        chassisId: cid,
        name: match?.name ?? `${cid.toUpperCase()} ${idx + 1}`,
        weaponId: normalizeWeaponId(match?.weaponId ?? null),
        weaponLv: match?.weaponLv ?? 1,
        veteranStars: match?.veteranStars ?? 0,
        chipStack: match?.chipStack ?? [],
        envReflex: match?.envReflex ?? 'AUTO_TACTICAL',
      };
    });
  } else if (roster.length > 0) {
    blueTemplates = roster.slice(0, 4).map((r) => ({
      chassisId: r.chassisId,
      name: r.name,
      weaponId: normalizeWeaponId(r.weaponId),
      weaponLv: r.weaponLv ?? 1,
      veteranStars: r.veteranStars ?? 0,
      chipStack: r.chipStack ?? [],
      envReflex: r.envReflex ?? 'AUTO_TACTICAL',
    }));
    const presentChassis = new Set(blueTemplates.map((t) => t.chassisId));
    for (const starter of STARTER_BOTS) {
      if (blueTemplates.length >= 4) break;
      if (!presentChassis.has(starter.chassisId)) {
        blueTemplates.push({ ...starter, chipStack: [], envReflex: 'AUTO_TACTICAL' });
        presentChassis.add(starter.chassisId);
      }
    }
  } else {
    blueTemplates = STARTER_BOTS;
  }

  for (let i = 0; i < blueTemplates.length; i += 1) {
    const template = blueTemplates[i];
    const sp = arena.friendlySpawns?.[i] ?? {
      x: (arena.startZone?.cx ?? 10) - 4 + (i % 8) * 1.8,
      z: (arena.startZone?.cz ?? 10) + Math.floor(i / 8) * 1.8,
      yaw: 0,
    };
    const bot = createBotEntity({
      id: `blue_${template.chassisId}_${i}`,
      name: template.name,
      chassisId: template.chassisId,
      weaponId: template.weaponId,
      team: 'TEAM_BLUE',
      ownerSlot: 0,
      x: sp.x,
      z: sp.z,
      yaw: sp.yaw,
      chipStack: template.chipStack ?? [],
      envReflex: template.envReflex ?? 'AUTO_TACTICAL',
      weaponLv: template.weaponLv ?? 1,
      veteranStars: template.veteranStars ?? 0,
    });
    bots.push(bot);
    botMap.set(bot.id, bot);
  }

  const enemyTemplates = Array.isArray(session?.enemyChassisList) && session.enemyChassisList.length > 0
    ? session.enemyChassisList.map((cid, i) => ({
        chassisId: cid,
        name: `Rot-${cid} ${i + 1}`,
        weaponId: null,
        x: arena.enemySpawns?.[i]?.x ?? (arena.width ? arena.width - 8 - (i % 8) * 1.8 : 28 - (i % 8) * 1.8),
        z: arena.enemySpawns?.[i]?.z ?? (8 + Math.floor(i / 8) * 1.8),
        yaw: arena.enemySpawns?.[i]?.yaw ?? Math.PI,
      }))
    : (arena.enemySpawns ?? []);

  for (let i = 0; i < enemyTemplates.length; i += 1) {
    const sp = enemyTemplates[i];
    const bot = createBotEntity({
      id: `red_${sp.chassisId}_${i}`,
      name: sp.name ?? `Rot-${sp.chassisId} ${i + 1}`,
      chassisId: sp.chassisId,
      weaponId: sp.weaponId,
      team: 'TEAM_RED',
      ownerSlot: 2,
      x: sp.x,
      z: sp.z,
      yaw: sp.yaw ?? Math.PI,
    });
    bots.push(bot);
    botMap.set(bot.id, bot);
  }

  state.updateSlice('entities', (prev) => ({ ...prev, bots: botMap }), 'p1_spawn');
  return { bots, botMap, wrecks, domes };
}

async function bootstrap() {
  if (typeof document !== 'undefined') {
    document.title = BRANDING.DOCUMENT_TITLE;
  }

  eventBus.init();
  saveManager.init();
  const profile = await saveManager.loadProfile();

  state.init({ eventBus, meta: profile });
  state.updateSlice('app', { screen: 'P1_COMBAT', phaseLabel: 'P1' }, 'bootstrap');

  keybindManager.init({ state, eventBus });
  assetLoader.init();
  await assetLoader.loadAll();

  adaptiveSynthScore.init({
    enabled: profile.userSettings.audio.adaptiveScore,
    musicVolume: profile.userSettings.audio.music,
    muted: profile.userSettings.audio.muted,
  });

  audioEngine.init({ assetLoader, eventBus, state, adaptiveSynthScore });
  void audioEngine.preloadSounds?.();
  inputRouter.init({ eventBus, keybindManager, netMode: 'OFFLINE', localSlot: 0 });
  backupVault.init({ saveManager, state, eventBus });
  devMode.init({ state, audioEngine, backupVault, eventBus });

  const canvas = typeof document !== 'undefined' ? document.getElementById('tw-viewport') : null;
  const preset = profile.userSettings?.graphics?.preset ?? 'standard';
  const colorblind = profile.userSettings?.graphics?.colorblind ?? 'STANDARD';

  arenaRegistry.init();
  textureAtlas.init({ preset, season: 'INDUSTRIAL', colorblind });

  let currentArena = arenaRegistry.getArena('bunker_courtyard');
  worldRenderer.init({ canvas, atlas: textureAtlas, assetLoader, arena: currentArena, preset });
  environmentSystem.init({ eventBus, worldRenderer, textureAtlas, arena: currentArena, season: 'INDUSTRIAL', weather: 'CLEAR' });
  itemsSystem.init({ eventBus, worldRenderer, textureAtlas, arena: currentArena });
  weaponsSystem.init({ eventBus, worldRenderer, itemsSystem, arena: currentArena });
  wreckSystem.init({ eventBus });
  sapperSystem.init({ eventBus, arena: currentArena });
  botManager.init({ eventBus, arena: currentArena });
  commandPost.init({ eventBus });

  let { bots, botMap, wrecks, domes } = spawnMatchEntities(currentArena);
  let emergencyEject = Boolean(profile.userSettings?.gameplay?.emergencyEject ?? true);

  possessionController.init({
    eventBus,
    weaponsSystem,
    worldRenderer,
    arena: currentArena,
    bots: botMap,
    emergencyEject,
    killcamEnabled: Boolean(profile.userSettings?.gameplay?.killcamEnabled ?? true),
  });
  possessionController.switchTo(bots[0].id, 0, { instant: true });

  playerController.init({
    eventBus,
    inputRouter,
    keybindManager,
    canvas,
    arena: currentArena,
    worldRenderer,
    weaponsSystem,
    itemsSystem,
    possessionController,
    localSlot: 0,
  });

  modeManager.init({ state, eventBus });
  careerManager.init({ state, eventBus });

  function loadArenaById(arenaId, session = null) {
    const arenaOpts = { seed: session?.seed ?? 1337 };
    if (Number.isFinite(session?.arenaSize)) arenaOpts.size = session.arenaSize;
    currentArena = arenaRegistry.getArena(arenaId, arenaOpts);
    worldRenderer.loadArena(currentArena);
    environmentSystem.init({
      eventBus,
      worldRenderer,
      textureAtlas,
      arena: currentArena,
      season: session?.season ?? environmentSystem.getSeason(),
      weather: session?.weather ?? environmentSystem.getWeather(),
    });
    itemsSystem.init({ eventBus, worldRenderer, textureAtlas, arena: currentArena });
    weaponsSystem.setArena(currentArena);
    weaponsSystem.resetStats();
    wreckSystem.init({ eventBus });
    sapperSystem.init({ eventBus, arena: currentArena });
    botManager.init({ eventBus, arena: currentArena });
    commandPost.init({ eventBus });
    ({ bots, botMap, wrecks, domes } = spawnMatchEntities(currentArena, session));
    possessionController.setArena(currentArena);
    possessionController.setBots(botMap);
    if (bots[0]) {
      possessionController.switchTo(bots[0].id, 0, { instant: true });
      playerController.setLookAngles(bots[0].yaw ?? 0, 0);
    }
    playerController.setArena(currentArena);
    uiManager.setBattleContext?.({ arena: currentArena, bots, activeBotId: bots[0]?.id ?? '' });
    replayRecorder.startRecording({ arenaId: currentArena.id, title: `${currentArena.id} · ${session?.mode ?? 'Gefecht'}` });
  }

  function startModeSession(modeId, options = {}) {
    const session = modeManager.startMode(modeId, options);
    loadArenaById(session.arenaId ?? 'bunker_courtyard', session);
    eventBus.emit('audio:play', { key: 'level_start' });
    if (session.prompt) {
      uiManager.showRadioLine(session.prompt);
    }
    return session;
  }

  let hangarOrbit = false;
  let matchTimeSec = 0;
  let soloPaused = false;
  let tabOpenedAtMs = 0;
  let wasPointerLockedBeforeTab = false;

  function syncCombatInputState() {
    const visorOpen = Boolean(commandPost.isTabVisorOpen?.());
    const quickChatOpen = Boolean(uiManager.isQuickChatOpen?.());
    const testPanelOpen = Boolean(arenaTestPanel.isOpen?.());
    const inCombat = uiManager.getCurrentLevel?.() === 3;
    const combatActive = inCombat && !visorOpen && !soloPaused && !quickChatOpen && !testPanelOpen;
    inputRouter.setActiveContext(visorOpen ? 'TAB_VISOR' : combatActive ? 'EGO' : 'MENU');
    playerController.setInputSuppressed(!combatActive);
    audioEngine.setMusicContext?.(inCombat ? 'combat' : 'menu');
    if (!combatActive && typeof document !== 'undefined' && document.pointerLockElement) {
      try {
        document.exitPointerLock?.();
      } catch {
        // Ignore pointer lock exit errors.
      }
    }
  }

  function openTabVisor() {
    if (uiManager.getCurrentLevel?.() !== 3 || soloPaused) return;
    wasPointerLockedBeforeTab = Boolean(typeof document !== 'undefined' && document.pointerLockElement);
    if (typeof document !== 'undefined' && document.pointerLockElement) {
      try {
        document.exitPointerLock?.();
      } catch {
        // Ignore pointer lock exit errors.
      }
    }
    tabOpenedAtMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    commandPost.setTabVisorOpen(true);
    uiManager.setBattleContext?.({
      arena: currentArena,
      bots,
      activeBotId: possessionController.getActive(0)?.id ?? '',
    });
    uiManager.setTabVisorOpen(true);
    syncCombatInputState();
  }

  function closeTabVisor({ relock = true } = {}) {
    commandPost.setTabVisorOpen(false);
    uiManager.setTabVisorOpen(false);
    syncCombatInputState();
    if (relock && wasPointerLockedBeforeTab && uiManager.getCurrentLevel?.() === 3 && !soloPaused && canvas?.requestPointerLock) {
      try {
        const res = canvas.requestPointerLock();
        if (res && typeof res.catch === 'function') res.catch(() => {});
      } catch {
        // Ignore rejected pointer lock requests without user gesture.
      }
    }
    wasPointerLockedBeforeTab = false;
  }

  function abortBattle() {
    soloPaused = false;
    wasPointerLockedBeforeTab = false;
    arenaTestPanel.setOpen(false);
    if (commandPost.isSimulationFrozen()) commandPost.readyToResumeCeasefire();
    commandPost.setTabVisorOpen(false);
    if (typeof document !== 'undefined' && document.pointerLockElement) {
      document.exitPointerLock?.();
    }
    replayRecorder.stopRecording();
    modeManager.abortMatch();
    uiManager.setTabVisorOpen(false);
    uiManager.setScreen(1);
    syncCombatInputState();
    uiManager.showRadioLine('Gefecht abgebrochen — zurück im Hangar.');
  }

  let testSpawnSeq = 1;
  const allChassisKeys = Object.keys(CHASSIS_STATS);

  function isWalkableCell(arena, gx, gz) {
    if (!arena?.grid) return false;
    if (gx < 1 || gz < 1 || gx >= (arena.width ?? 40) - 1 || gz >= (arena.height ?? 40) - 1) return false;
    if (arena.hexVoidMask?.[gz]?.[gx] === 1) return false;
    const t = arena.grid[gz]?.[gx];
    return Boolean(TILE_PROPERTIES[t]?.walkable);
  }

  function findWalkableNear(arena, x, z, maxRadius = 14) {
    const cx = Math.max(1, Math.min((arena.width ?? 40) - 2, Math.floor(x)));
    const cz = Math.max(1, Math.min((arena.height ?? 40) - 2, Math.floor(z)));
    if (isWalkableCell(arena, cx, cz)) return { x: cx + 0.5, z: cz + 0.5 };
    for (let r = 1; r <= maxRadius; r += 1) {
      for (let dz = -r; dz <= r; dz += 1) {
        for (let dx = -r; dx <= r; dx += 1) {
          if (Math.abs(dx) !== r && Math.abs(dz) !== r) continue;
          if (isWalkableCell(arena, cx + dx, cz + dz)) {
            return { x: cx + dx + 0.5, z: cz + dz + 0.5 };
          }
        }
      }
    }
    return null;
  }

  function findRandomWalkable(arena, avoidX = 0, avoidZ = 0, minDist = 6) {
    const w = arena?.width ?? 40;
    const h = arena?.height ?? 40;
    let fallback = null;
    for (let i = 0; i < 120; i += 1) {
      const gx = 2 + Math.floor(Math.random() * Math.max(1, w - 4));
      const gz = 2 + Math.floor(Math.random() * Math.max(1, h - 4));
      if (!isWalkableCell(arena, gx, gz)) continue;
      const wx = gx + 0.5;
      const wz = gz + 0.5;
      if (!fallback) fallback = { x: wx, z: wz };
      if (Math.hypot(wx - avoidX, wz - avoidZ) >= minDist) return { x: wx, z: wz };
    }
    return fallback;
  }

  function spawnTestUnit({ team, chassisId, x, z }) {
    const resolvedChassis = chassisId === 'random' || !CHASSIS_STATS[chassisId]
      ? allChassisKeys[Math.floor(Math.random() * allChassisKeys.length)]
      : chassisId;
    const pos = findWalkableNear(currentArena, x, z);
    if (!pos) return null;
    const idx = testSpawnSeq++;
    const stats = CHASSIS_STATS[resolvedChassis] ?? CHASSIS_STATS.scout;
    const isBlue = team === 'TEAM_BLUE';
    const cheats = playerController.getCheats();
    const bot = createBotEntity({
      id: `${isBlue ? 'blue' : 'red'}_test_${resolvedChassis}_${idx}`,
      name: `${isBlue ? 'Test' : 'Rot'}-${stats.name} #${idx}`,
      chassisId: resolvedChassis,
      team,
      ownerSlot: isBlue ? 0 : 2,
      x: pos.x,
      z: pos.z,
      yaw: isBlue ? 0 : Math.PI,
    });
    if (isBlue) {
      bot.godMode = Boolean(cheats.godMode);
      bot.infAmmo = Boolean(cheats.infAmmo);
    }
    bots.push(bot);
    botMap.set(bot.id, bot);
    possessionController.setBots(botMap);
    uiManager.setBattleContext?.({
      arena: currentArena,
      bots,
      activeBotId: possessionController.getActive(0)?.id ?? '',
    });
    return bot;
  }

  arenaTestPanel.init({
    getArena: () => currentArena,
    getBots: () => bots,
    getActiveBot: () => possessionController.getActive(0),
    getCheats: () => playerController.getCheats(),
    setCheat: (name, value) => {
      playerController.setCheat(name, value);
      for (const b of bots) {
        if (b.team === 'TEAM_BLUE') {
          if (name === 'godMode') b.godMode = Boolean(value);
          if (name === 'infAmmo') b.infAmmo = Boolean(value);
        }
      }
    },
    healAllAllies: () => {
      let count = 0;
      for (const b of bots) {
        if (b.team === 'TEAM_BLUE' && b.hp > 0) {
          b.hp = b.maxHp;
          count += 1;
        }
      }
      return count;
    },
    spawnEnemiesRandom: (chassisId, count = 1) => {
      const active = possessionController.getActive(0);
      const spawned = [];
      for (let i = 0; i < count; i += 1) {
        const pos = findRandomWalkable(currentArena, active?.x ?? 0, active?.z ?? 0, 8);
        if (!pos) continue;
        const bot = spawnTestUnit({ team: 'TEAM_RED', chassisId, x: pos.x, z: pos.z });
        if (bot) spawned.push(bot);
      }
      return spawned;
    },
    spawnEnemyAt: (chassisId, x, z) => spawnTestUnit({ team: 'TEAM_RED', chassisId, x, z }),
    spawnAllyAt: (chassisId, x, z) => spawnTestUnit({ team: 'TEAM_BLUE', chassisId, x, z }),
    spawnAllAllies: (chassisIds) => {
      const active = possessionController.getActive(0);
      const baseX = active?.x ?? (currentArena.startZone?.cx ?? 10);
      const baseZ = active?.z ?? (currentArena.startZone?.cz ?? 10);
      const added = [];
      for (let i = 0; i < chassisIds.length; i += 1) {
        const angle = (i / Math.max(1, chassisIds.length)) * Math.PI * 2;
        const r = 3 + Math.floor(i / 8) * 2.5;
        const bot = spawnTestUnit({
          team: 'TEAM_BLUE',
          chassisId: chassisIds[i],
          x: baseX + Math.cos(angle) * r,
          z: baseZ + Math.sin(angle) * r,
        });
        if (bot) added.push(bot);
      }
      return added;
    },
    clearEnemies: () => {
      let removed = 0;
      for (let i = bots.length - 1; i >= 0; i -= 1) {
        if (bots[i].team === 'TEAM_RED') {
          botMap.delete(bots[i].id);
          bots.splice(i, 1);
          removed += 1;
        }
      }
      possessionController.setBots(botMap);
      return removed;
    },
    possessBot: (botId) => {
      const res = possessionController.switchTo(botId, 0, { instant: true });
      const active = possessionController.getActive(0);
      if (active) {
        playerController.setLookAngles(active.yaw ?? 0, 0);
      }
      return res;
    },
    onOpenChange: () => syncCombatInputState(),
  });

  combatHud.init({
    statsOpen: false,
    onAction: async (action, payload) => {
      if (action === 'changeArena') loadArenaById(payload);
      if (action === 'changeWeapon') playerController.selectWeaponById(payload);
      if (action === 'toggleDevMode') devMode.toggle();
      if (action === 'toggleArenaTest') {
        arenaTestPanel.toggle();
        syncCombatInputState();
      }
      if (action === 'toggleTopDown') playerController.setTopDownActive(!playerController.isTopDownActive());
      if (action === 'toggleEjectMode') {
        emergencyEject = !emergencyEject;
        possessionController.setEmergencyEject(emergencyEject);
      }
      if (action === 'selectReboot') possessionController.selectRebootTarget(payload, 0);
      if (action === 'abortBattle') abortBattle();
      if (action === 'exportBackup') {
        const result = await backupVault.createBackup({ compress: true });
        downloadBytes(result.filename, result.bytes);
      }
    },
  });

  uiManager.init({
    state,
    saveManager,
    backupVault,
    keybindManager,
    audioEngine,
    currentArena,
    bots,
    onDownloadBytes: downloadBytes,
    onLoadArena: loadArenaById,
    onStartMode: startModeSession,
    onAbortBattle: abortBattle,
    onScreenChange: () => syncCombatInputState(),
    onOverlayStateChange: () => syncCombatInputState(),
    onCloseTabVisor: () => closeTabVisor({ relock: true }),
    onTacticalAction: (action, payload) => {
      if (action === 'clusterStance') {
        const cl = payload?.clusterId ?? 'ALPHA';
        const st = payload?.stance ?? 'VORSTOSS';
        for (const b of bots) {
          if (b.team === 'TEAM_BLUE' && b.hp > 0) b.stance = st;
        }
        uiManager.showRadioLine(`FUNK: Cluster ${cl} -> ${st}`);
      } else if (action === 'goCode') {
        const code = payload?.code ?? 'GO_A';
        commandPost.issueGoCode?.(null, code, environmentSystem);
        replayRecorder.recordEvent('GO_CODE', `Go-Code ${code} gezündet`, 'YELLOW');
        uiManager.showRadioLine(`FUNK: ${code} gezündet!`);
      } else if (action === 'ceasefire') {
        if (commandPost.isSimulationFrozen()) commandPost.readyToResumeCeasefire();
        else commandPost.requestCeasefire('TEAM_BLUE', 'Commander');
      } else if (action === 'chipOverride') {
        const chipId = payload?.actionId ?? 'A_FLANK';
        const activeAlly = bots.find((b) => b.team === 'TEAM_BLUE' && b.hp > 0);
        if (activeAlly) {
          commandPost.injectLiveChipOverride?.(activeAlly, chipId, environmentSystem);
        }
        for (const b of bots) {
          if (b.team === 'TEAM_BLUE' && b.hp > 0) {
            b.overrideChipSlot = { chipId, conditions: [] };
            b.overrideExpiresAt = matchTimeSec + 12.0;
          }
        }
        uiManager.showRadioLine(`FUNK: LIVE-CHIP-OVERRIDE ${chipId} aktiv (12s)`);
      } else if (action === 'ghostPing') {
        const target = possessionController.getActive(0) ?? bots[0];
        if (target) commandPost.sendGhostPing?.(target.x, target.z, environmentSystem);
        uiManager.showRadioLine('FUNK: GEISTER-PING gesendet');
      } else if (action === 'cargoDrone') {
        replayRecorder.recordEvent('SUPPLY_DROP', 'CARGO_DRONE angefordert', 'BLUE');
        uiManager.showRadioLine(`FUNK: CARGO_DRONE (${payload?.lowFlight ? 'Tiefflug' : 'Hochflug'}) unterwegs`);
      } else if (action === 'reconSweep') {
        uiManager.showRadioLine('FUNK: RECON_SWEEP über Zielkorridor');
      } else if (action === 'towRecover') {
        uiManager.showRadioLine('FUNK: BERGUNG / ABSCHLEPPEN zugewiesen');
      } else if (action === 'waypoint' && payload) {
        const wx = Math.round(payload.x ?? 0);
        const wz = Math.round(payload.z ?? 0);
        for (const b of bots) {
          if (b.team === 'TEAM_BLUE' && b.hp > 0) {
            b.goal = { x: payload.x, z: payload.z };
          }
        }
        uiManager.showRadioLine(`FUNK: Wegpunkt (${wx}, ${wz}) gesetzt`);
      }
    },
    onSetHangarMode: (flag) => {
      hangarOrbit = Boolean(flag);
      playerController.setTopDownActive(hangarOrbit);
    },
    onPauseSolo: (flag) => {
      soloPaused = Boolean(flag);
      syncCombatInputState();
    },
  });
  syncCombatInputState();

  eventBus.on('MODE_MATCH_ENDED', async ({ session, outcome }) => {
    eventBus.emit('audio:play', { key: outcome === 'VICTORY' ? 'victory' : 'defeat_death' });
    const ws = weaponsSystem.getStats();
    const savedReplay = replayRecorder.stopRecording();
    const summary = careerManager.finalizeMatch({
      mode: session?.mode ?? 'solo_std',
      stage: session?.stage,
      missionId: session?.missionId,
      parTimeSec: session?.mission?.parTimeSec ?? 180,
      missionScrap: session?.mission?.scrapReward ?? 160,
      challengeScrap: session?.challenge?.scrapReward ?? 150,
      wave: session?.wave ?? 1,
      scrapMultiplier: session?.scrapMultiplier ?? 1,
      outcome,
      durationSec: session?.elapsedSec ?? matchTimeSec,
      kills: ws.kills ?? 0,
      deaths: ws.deaths ?? 0,
      damageDealt: ws.damageDealt ?? 0,
      accuracyPct: ws.shotsFired > 0 ? Math.round((ws.shotsHit / ws.shotsFired) * 100) : 0,
      replayId: savedReplay?.id ?? null,
      arenaId: currentArena.id,
      unitStats: bots.filter((b) => b.team === 'TEAM_BLUE').map((b) => ({
        id: b.id,
        name: b.name,
        chassisId: b.chassisId,
        kills: b.kills ?? 0,
        died: b.hp <= 0,
        damageDealt: b.damageDealt ?? 0,
      })),
    });
    await saveManager.saveProfile(state.getSlice('meta'));
    uiManager.showPostMatchSummary(summary, {
      telemetry: ws,
      bots,
      matchResult: { outcome, durationSec: session?.elapsedSec ?? matchTimeSec },
      arenaId: currentArena.id,
      durationSec: session?.elapsedSec ?? matchTimeSec,
      kills: ws.kills ?? 0,
      damageDealt: ws.damageDealt ?? 0,
    });
  });

  // Expose lightweight debug hook for automated smoke inspection
  if (typeof window !== 'undefined') {
    window.__TW_DEBUG__ = {
      loadArena: loadArenaById,
      startMode: startModeSession,
      modeManager,
      careerManager,
      botManager,
      possessionController,
      toggleStats: (flag) => combatHud.toggleStatsConsole(flag),
      toggleDevMode: () => devMode.toggle(),
      selectWeapon: (wId) => playerController.selectWeaponById(wId),
      ui: uiManager,
      getBots: () => bots.map((b) => ({
        id: b.id,
        name: b.name,
        team: b.team,
        x: Number((b.x ?? 0).toFixed(2)),
        z: Number((b.z ?? 0).toFixed(2)),
        isMoving: Boolean(b.isMoving),
        chipCount: (b.chips ?? []).length,
        activeChipLabel: b.activeChipLabel ?? '',
      })),
      getStats: () => ({
        arenaId: currentArena.id,
        botCount: bots.length,
        render: worldRenderer.getRenderStats(),
        weapons: weaponsSystem.getStats(),
        prefilterSavingsPct: weaponsSystem.getPrefilterSavingsPct(),
      }),
    };

    window.addEventListener('keydown', (evt) => {
      if (evt.ctrlKey && !evt.altKey && !evt.metaKey && evt.code === 'KeyE' && uiManager.getCurrentLevel?.() === 3) {
        evt.preventDefault();
        if (!evt.repeat) {
          arenaTestPanel.toggle();
          syncCombatInputState();
        }
        return;
      }
      const targetTag = (evt.target?.tagName || '').toUpperCase();
      if (targetTag === 'INPUT' || targetTag === 'TEXTAREA' || targetTag === 'SELECT') return;
      if (evt.code === 'KeyN' && !evt.ctrlKey && !evt.metaKey && !evt.altKey) {
        audioEngine.toggleMute();
      }
      if (evt.code === 'Tab') {
        if (uiManager.getCurrentLevel?.() !== 3 || soloPaused) return;
        evt.preventDefault();
        if (evt.repeat) return;
        if (!commandPost.isTabVisorOpen()) openTabVisor();
        else closeTabVisor({ relock: true });
        return;
      }
      if (commandPost.isTabVisorOpen() && (evt.code === 'Digit1' || evt.code === 'Digit2' || evt.code === 'Digit3')) {
        evt.preventDefault();
        const code = evt.code === 'Digit1' ? 'GO_A' : evt.code === 'Digit2' ? 'GO_B' : 'GO_C';
        commandPost.issueGoCode?.(null, code, environmentSystem);
        replayRecorder.recordEvent('GO_CODE', `Go-Code ${code} gezündet`, 'YELLOW');
        uiManager.showRadioLine(`FUNK: ${code} gezündet!`);
        return;
      }
      if (evt.code === 'KeyP' && !evt.ctrlKey && !evt.metaKey && !evt.altKey && uiManager.getCurrentLevel?.() === 3) {
        if (commandPost.isSimulationFrozen()) commandPost.readyToResumeCeasefire();
        else commandPost.requestCeasefire('TEAM_BLUE', 'Commander');
      }
    });
    window.addEventListener('keyup', (evt) => {
      if (evt.code === 'Tab' && commandPost.isTabVisorOpen()) {
        const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
        if (nowMs - tabOpenedAtMs >= 260) {
          closeTabVisor({ relock: true });
        }
      }
    });
    window.addEventListener('blur', () => {
      if (commandPost.isTabVisorOpen()) {
        closeTabVisor({ relock: false });
      }
    });

    const handleBotDeath = (dead, killer) => {
      possessionController.onBotDeath(dead, killer);
      wreckSystem.createWreckFromBot(dead, { ammoRatio: dead?.ammoRatio ?? 0.5 });
      replayRecorder.recordEvent('BOT_DOWN', `${dead?.name ?? 'Einheit'} ausgefallen`, 'RED', { unitId: dead?.id });
    };

    let lastTs = performance.now();
    const tick = (now) => {
      const dt = Math.min(PERF_CONFIG.maxFrameDtSec, Math.max(0, (now - lastTs) / 1000));
      lastTs = now;

      commandPost.update(dt, { environmentSystem });
      const simDt = commandPost.isSimulationFrozen() || soloPaused ? 0 : dt;
      matchTimeSec += simDt;

      inputRouter.update(simDt);
      environmentSystem.update(simDt, { bots, itemsSystem });

      const activeBotBeforeTick = possessionController.getActive(0);
      const activeBotIdBeforeTick = activeBotBeforeTick?.id ?? '';
      for (const b of bots) {
        b.isPlayerControlled = b.id === activeBotIdBeforeTick;
        b.ammoRatio = computeBotAmmoRatio(b);
      }

      botManager.update(simDt, { arena: currentArena, bots, environmentSystem, itemsSystem, weaponsSystem });
      possessionController.update(simDt, { arena: currentArena, bots: botMap, botManager });
      playerController.update(simDt, { arena: currentArena, bots, domes });
      sapperSystem.update(simDt, { arena: currentArena, bots, environmentSystem });
      wreckSystem.update(simDt, { arena: currentArena, bots, environmentSystem });
      weaponsSystem.update(simDt, {
        arena: currentArena,
        bots,
        domes: itemsSystem.getActiveDomes(),
        onDeath: handleBotDeath,
      });
      itemsSystem.update(simDt, {
        arena: currentArena,
        bots,
        environmentSystem,
        onDamage: (bot, dmg, ownerId, pos, source) => {
          const owner = bots.find((b) => b.id === ownerId) ?? null;
          weaponsSystem.applyDamageToBot(bot, dmg, owner, pos, source, false, handleBotDeath);
          if (bot.id === possessionController.getActive(0)?.id) {
            playerController.notifyDamaged(dmg);
          }
        },
      });

      if (simDt > 0) {
        modeManager.update(simDt, { bots });
        replayRecorder.recordFrame(matchTimeSec, bots);
      }

      const activeBot = possessionController.getActive(0);
      worldRenderer.setSceneEntities({
        bots,
        drops: itemsSystem.getDrops(),
        wrecks: wreckSystem.getWrecks(),
        domes: itemsSystem.getActiveDomes(),
        localBotId: activeBot?.id ?? '',
        localTeam: 'TEAM_BLUE',
      });
      worldRenderer.update(dt);

      const weaponInfo = activeBot ? weaponsSystem.resolveActiveWeaponDef(activeBot) : null;
      const weaponStats = weaponsSystem.getStats();
      const energyNow = commandPost.getCommandEnergy?.() ?? 85;
      combatHud.update(dt, {
        arena: currentArena,
        activeBot,
        slotState: possessionController.getSlotState(0),
        ownBots: possessionController.getOwnLivingBots(0),
        allBots: bots,
        feedback: playerController.getHudFeedback(),
        activeWeaponDef: weaponInfo?.def ?? null,
        activeWeaponState: weaponInfo?.state ?? null,
        renderStats: worldRenderer.getRenderStats(),
        weaponStats,
        prefilterSavingsPct: weaponsSystem.getPrefilterSavingsPct(),
        cheats: playerController.getCheats(),
        emergencyEject,
        funkEnergy: energyNow,
      });

      uiManager.update(dt, {
        weaponStats,
        matchTimeSec,
        commandEnergy: energyNow,
        bots,
        activeBotId: activeBot?.id ?? '',
      });

      audioEngine.update(dt);
      devMode.update(dt, {
        raycastCount: weaponStats.raycastCount,
        botCount: bots.filter((b) => b.hp > 0).length,
        bots,
      });
      arenaTestPanel.update(dt);

      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
}

void bootstrap();
