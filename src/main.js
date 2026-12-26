/**
 * TACTICAL WARFARE (v1.4-final) — Phase P1 Bootstrap
 * Wires P0 Core/Storage/Audio/DevMode with P1 3D World, TextureAtlas, ArenaRegistry,
 * MazeGenerator, Voxel-DDA Weapons, Items, 6-Slot PossessionController, PlayerController & HUD.
 */

import {
  AEGIS_SHIELD_CONFIG,
  BRANDING,
  CHASSIS_STATS,
  HOME_ZONE_CONFIG,
  PERF_CONFIG,
  STARTER_BOTS,
  TEST_STARTING_SCRAP,
  getDefaultChipStack,
} from './config/balanceConfig.js';
import { getWeapon } from './config/weaponsRegistry.js';
import { adaptiveSynthScore } from './audio/adaptiveSynthScore.js';
import { audioEngine } from './audio/audioEngine.js';
import { assetLoader } from './core/assetLoader.js';
import { eventBus } from './core/eventBus.js';
import { FIXED_DT, MAX_SUB_STEPS, createFixedStepAccumulator } from './core/fixedStep.js';
import { simRng } from './core/rng.js';
import { keybindManager } from './core/keybindManager.js';
import { state } from './core/state.js';
import { botManager } from './gameplay/botManager.js';
import { careerManager } from './gameplay/careerManager.js';
import { commandPost } from './gameplay/commandPost.js';
import { inputRouter } from './gameplay/inputRouter.js';
import { itemsSystem } from './gameplay/items.js';
import { modeManager } from './gameplay/modeManager.js';
import { computeMenuFlyoverCameraPose, pickDroneAimedOwnBot, playerController } from './gameplay/playerController.js';
import { possessionController } from './gameplay/possession.js';
import { replayRecorder } from './gameplay/replayRecorder.js';
import { sapperSystem } from './gameplay/sapperSystem.js';
import {
  computeReachableMask,
  findClearSpawnNear,
  findHomeSpawn,
  findRandomClearSpawn,
  isSpawnSpotClear,
  spawnWaveBots,
} from './gameplay/spawnUtils.js';
import { aimDirFromYawPitch, weaponsSystem } from './gameplay/weapons.js';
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
    y: Number(stats.flightElevation) > 0 ? stats.flightElevation : 0,
    z,
    homePos: { x, z },
    yaw,
    pitch: 0,
    radius: stats.radius,
    hp: stats.hp,
    maxHp: stats.hp,
    shieldHits: 0,
    maxShieldHits: 0,
    fragCount: team === 'TEAM_BLUE' ? 1 : 0,
    aegisShieldActive: chassisId === 'aegis',
    aegisShieldMaxHp: chassisId === 'aegis' ? AEGIS_SHIELD_CONFIG.maxHp : 0,
    aegisShieldHp: chassisId === 'aegis' ? AEGIS_SHIELD_CONFIG.maxHp : 0,
    aegisShieldBroken: false,
    aegisShieldLastHitAt: -99,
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
        chipStack: Array.isArray(match?.chipStack) && match.chipStack.length > 0 ? match.chipStack : getDefaultChipStack(cid),
        envReflex: match?.envReflex ?? 'AUTO_TACTICAL',
      };
    });
  } else if (roster.length > 0) {
    blueTemplates = roster.slice(0, 5).map((r) => ({
      chassisId: r.chassisId,
      name: r.name,
      weaponId: normalizeWeaponId(r.weaponId),
      weaponLv: r.weaponLv ?? 1,
      veteranStars: r.veteranStars ?? 0,
      chipStack: Array.isArray(r.chipStack) && r.chipStack.length > 0 ? r.chipStack : getDefaultChipStack(r.chassisId),
      envReflex: r.envReflex ?? 'AUTO_TACTICAL',
    }));
    const presentChassis = new Set(blueTemplates.map((t) => t.chassisId));
    for (const starter of STARTER_BOTS) {
      if (blueTemplates.length >= 5) break;
      if (!presentChassis.has(starter.chassisId)) {
        blueTemplates.push({ ...starter, chipStack: getDefaultChipStack(starter.chassisId), envReflex: 'AUTO_TACTICAL' });
        presentChassis.add(starter.chassisId);
      }
    }
  } else {
    blueTemplates = STARTER_BOTS.map((s) => ({
      ...s,
      chipStack: getDefaultChipStack(s.chassisId),
      envReflex: 'AUTO_TACTICAL',
    }));
  }

  const reachable = computeReachableMask(arena);
  const resolveSpawnPos = (team, radius, preferred = null) => {
    if (preferred && Number.isFinite(preferred.x) && Number.isFinite(preferred.z)) {
      if (isSpawnSpotClear(arena, reachable, preferred.x, preferred.z, radius, bots, { minSepPad: 0.35 })) {
        return { x: preferred.x, z: preferred.z };
      }
      const near = findClearSpawnNear(arena, reachable, preferred.x, preferred.z, radius, bots, 28);
      if (near) return near;
    }
    return findHomeSpawn(arena, reachable, team, radius, bots)
      ?? findRandomClearSpawn(arena, reachable, radius, bots)
      ?? { x: arena.startZone?.cx ?? 10, z: arena.startZone?.cz ?? 10 };
  };

  for (let i = 0; i < blueTemplates.length; i += 1) {
    const template = blueTemplates[i];
    const radius = CHASSIS_STATS[template.chassisId]?.radius ?? 0.5;
    const preferred = arena.friendlySpawns?.[i] ?? null;
    const pos = resolveSpawnPos('TEAM_BLUE', radius, preferred);
    const bot = createBotEntity({
      id: `blue_${template.chassisId}_${i}`,
      name: template.name,
      chassisId: template.chassisId,
      weaponId: template.weaponId,
      team: 'TEAM_BLUE',
      ownerSlot: 0,
      x: pos.x,
      z: pos.z,
      yaw: preferred?.yaw ?? 0,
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
        x: arena.enemySpawns?.[i]?.x ?? null,
        z: arena.enemySpawns?.[i]?.z ?? null,
        yaw: arena.enemySpawns?.[i]?.yaw ?? Math.PI,
      }))
    : (arena.enemySpawns ?? []);

  for (let i = 0; i < enemyTemplates.length; i += 1) {
    const sp = enemyTemplates[i];
    const radius = CHASSIS_STATS[sp.chassisId]?.radius ?? 0.5;
    const preferred = Number.isFinite(sp.x) && Number.isFinite(sp.z) ? sp : null;
    const pos = resolveSpawnPos('TEAM_RED', radius, preferred);
    const bot = createBotEntity({
      id: `red_${sp.chassisId}_${i}`,
      name: sp.name ?? `Rot-${sp.chassisId} ${i + 1}`,
      chassisId: sp.chassisId,
      weaponId: sp.weaponId,
      team: 'TEAM_RED',
      ownerSlot: 2,
      x: pos.x,
      z: pos.z,
      yaw: sp.yaw ?? Math.PI,
      chipStack: getDefaultChipStack(sp.chassisId),
    });
    bots.push(bot);
    botMap.set(bot.id, bot);
  }

  state.updateSlice('entities', (prev) => ({ ...prev, bots: botMap }), 'p1_spawn');
  return { bots, botMap, wrecks, domes, reachable };
}

async function bootstrap() {
  if (typeof document !== 'undefined') {
    document.title = BRANDING.DOCUMENT_TITLE;
  }

  eventBus.init();
  saveManager.init();
  const profile = await saveManager.loadProfile();
  const testerModeActive = Boolean(profile?.userSettings?.gameplay?.testerMode || profile?.userSettings?.gameplay?.testerUnlockAll);
  if (testerModeActive && profile?.squadState && (Number(profile.squadState.scrap) || 0) < TEST_STARTING_SCRAP) {
    profile.squadState.scrap = TEST_STARTING_SCRAP;
  }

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
  const handleTileChanged = (gx, gz, nextTile) => {
    botManager.notifyTileChanged?.(gx, gz, nextTile);
  };
  environmentSystem.init({ eventBus, worldRenderer, textureAtlas, arena: currentArena, season: 'INDUSTRIAL', weather: 'CLEAR', rng: simRng, onTileChanged: handleTileChanged });
  itemsSystem.init({ eventBus, worldRenderer, textureAtlas, arena: currentArena, rng: simRng, onTileChanged: handleTileChanged });
  weaponsSystem.init({ eventBus, worldRenderer, itemsSystem, arena: currentArena, rng: simRng, onTileChanged: handleTileChanged });
  wreckSystem.init({ eventBus });
  sapperSystem.init({ eventBus, arena: currentArena, onTileChanged: handleTileChanged });
  const crashingDrones = [];
  function notifyIfActivePlayerDamaged(hitBot, dmg, attackerPos = null) {
    if (!hitBot || !(dmg > 0)) return;
    const localActive = possessionController.getActive(0);
    if (localActive && hitBot.id === localActive.id) {
      playerController.notifyDamaged(dmg, attackerPos);
      return;
    }
    if (hitBot.ownerSlot !== undefined && hitBot.id === possessionController.getActive(hitBot.ownerSlot)?.id) {
      possessionController.onActiveBotDamaged?.(hitBot.ownerSlot, dmg);
    }
  }
  botManager.init({
    eventBus,
    arena: currentArena,
    weaponsSystem,
    worldRenderer,
    possessionController,
    rng: simRng,
    onTileChanged: handleTileChanged,
  });
  commandPost.init({ eventBus });

  let { bots, botMap, wrecks, domes, reachable: currentReachable } = spawnMatchEntities(currentArena);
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
  possessionController.switchTo(bots[0].id, 0, { instant: true, isInitialSpawn: true });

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
    onUserPointerUnlock: () => {
      if (
        uiManager.getCurrentLevel?.() === 3
        && !uiManager.hasBlockingModalOpen?.()
        && !arenaTestPanel.isOpen?.()
        && !envEditOpen
        && !combatHud.isWeaponWheelOpen?.()
        && !soloPaused
      ) {
        uiManager.openBattlePause?.();
      }
    },
    onDroneStateChange: () => {
      uiManager.setBattleContext?.({
        arena: currentArena,
        bots,
        activeBotId: possessionController.getActive(0)?.id ?? '',
      });
    },
  });

  modeManager.init({ state, eventBus });
  careerManager.init({ state, eventBus });

  function loadArenaById(arenaId, session = null) {
    const seed = session?.seed ?? 1337;
    simRng.reseed(seed);
    fixedStep.reset();
    const arenaOpts = {
      seed,
      symmetricHomeZones: Boolean(session?.mode && HOME_ZONE_CONFIG.symmetricModes.includes(session.mode)),
    };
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
      rng: simRng,
      onTileChanged: handleTileChanged,
    });
    itemsSystem.init({ eventBus, worldRenderer, textureAtlas, arena: currentArena, rng: simRng, onTileChanged: handleTileChanged });
    weaponsSystem.setArena(currentArena);
    weaponsSystem.resetStats();
    wreckSystem.init({ eventBus });
    sapperSystem.init({ eventBus, arena: currentArena, onTileChanged: handleTileChanged });
    crashingDrones.length = 0;
    botManager.init({
      eventBus,
      arena: currentArena,
      weaponsSystem,
      worldRenderer,
      possessionController,
      rng: simRng,
      onTileChanged: handleTileChanged,
    });
    commandPost.init({ eventBus });
    ({ bots, botMap, wrecks, domes, reachable: currentReachable } = spawnMatchEntities(currentArena, session));
    possessionController.resetSlots();
    possessionController.setTestMode?.(session?.mode === 'test_mode');
    possessionController.setArena(currentArena);
    possessionController.setBots(botMap);
    playerController.setArena(currentArena);
    playerController.setDroneFrozen(false);
    uiManager.closeExtractOrPushModal?.();
    soloPaused = false;
    if (session?.startAsSpectator) {
      playerController.setDroneMode(true);
    } else {
      playerController.setDroneMode(false);
      if (bots[0]) {
        possessionController.switchTo(bots[0].id, 0, { instant: true, isInitialSpawn: true });
        playerController.setLookAngles(bots[0].yaw ?? 0, 0);
      }
    }
    uiManager.setBattleContext?.({
      arena: currentArena,
      bots,
      activeBotId: possessionController.getActive(0)?.id ?? '',
    });
    replayRecorder.startRecording({ arenaId: currentArena.id, title: `${currentArena.id} · ${session?.mode ?? 'Gefecht'}` });
  }

  function startModeSession(modeId, options = {}) {
    hangarOrbit = false;
    playerController.setTopDownActive(false);
    worldRenderer.setHangarMode?.(false);
    const session = modeManager.startMode(modeId, options);
    loadArenaById(session.arenaId ?? 'bunker_courtyard', session);
    eventBus.emit('audio:play', { key: 'level_start' });
    if (session.prompt) {
      uiManager.showRadioLine(session.prompt);
    }
    return session;
  }

  const fixedStep = createFixedStepAccumulator({ fixedDt: FIXED_DT, maxSubSteps: MAX_SUB_STEPS });
  let hangarOrbit = false;
  let menuFlyoverTime = 0;
  let matchTimeSec = 0;
  let soloPaused = false;
  let envEditOpen = false;
  let lastRebooting = false;
  let tabOpenedAtMs = 0;
  let wasPointerLockedBeforeTab = false;
  let wasPointerLockedBeforeEnv = false;

  function syncCombatInputState() {
    const modalOpen = Boolean(uiManager.hasBlockingModalOpen?.());
    const testPanelOpen = Boolean(arenaTestPanel.isOpen?.());
    const weaponWheelOpen = Boolean(combatHud.isWeaponWheelOpen?.());
    const rebooting = possessionController.getSlotState?.(0)?.phase === 'REBOOTING';
    const visorOpen = Boolean(commandPost.isTabVisorOpen?.());
    const inCombat = uiManager.getCurrentLevel?.() === 3;
    const combatActive = inCombat && !modalOpen && !soloPaused && !envEditOpen && !testPanelOpen && !weaponWheelOpen && !rebooting;
    inputRouter.setActiveContext(visorOpen ? 'TAB_VISOR' : combatActive ? 'EGO' : 'MENU');
    playerController.setInputSuppressed(!combatActive);
    audioEngine.setMusicContext?.(inCombat ? 'combat' : 'menu');
    if (!combatActive) {
      playerController.releasePointerLockProgrammatically();
    }
  }

  function setEnvEditOpen(next, { relock = true } = {}) {
    const flag = Boolean(next);
    if (flag === envEditOpen) return;
    if (flag) {
      wasPointerLockedBeforeEnv = Boolean(typeof document !== 'undefined' && document.pointerLockElement);
      envEditOpen = true;
      playerController.releasePointerLockProgrammatically();
      syncCombatInputState();
      return;
    }
    envEditOpen = false;
    syncCombatInputState();
    if (relock && wasPointerLockedBeforeEnv && uiManager.getCurrentLevel?.() === 3 && !soloPaused && canvas?.requestPointerLock) {
      try {
        const res = canvas.requestPointerLock();
        if (res && typeof res.catch === 'function') res.catch(() => {});
      } catch {
        // Ignore rejected pointer lock requests without user gesture.
      }
    }
    wasPointerLockedBeforeEnv = false;
  }

  function openTabVisor() {
    if (uiManager.getCurrentLevel?.() !== 3 || soloPaused) return;
    wasPointerLockedBeforeTab = Boolean(typeof document !== 'undefined' && document.pointerLockElement);
    playerController.releasePointerLockProgrammatically();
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
    fixedStep.reset();
    soloPaused = false;
    envEditOpen = false;
    wasPointerLockedBeforeTab = false;
    wasPointerLockedBeforeEnv = false;
    playerController.setDroneFrozen(false);
    playerController.setDroneMode(false);
    uiManager.closeExtractOrPushModal?.();
    arenaTestPanel.setOpen(false);
    combatHud.toggleWeaponWheel?.(false);
    if (commandPost.isSimulationFrozen()) commandPost.readyToResumeCeasefire();
    commandPost.setTabVisorOpen(false);
    playerController.releasePointerLockProgrammatically();
    replayRecorder.stopRecording();
    modeManager.abortMatch();
    bots = [];
    botMap.clear();
    crashingDrones.length = 0;
    worldRenderer.setSceneEntities({ bots: [], drops: [], wrecks: [], domes: [] });
    hangarOrbit = false;
    menuFlyoverTime = 0;
    worldRenderer.setHangarMode?.(false);
    uiManager.setTabVisorOpen(false);
    uiManager.setScreen(1);
    syncCombatInputState();
    uiManager.showRadioLine('Gefecht abgebrochen — zurück im Hauptmenü.');
  }

  let testSpawnSeq = 1;
  const allChassisKeys = Object.keys(CHASSIS_STATS);

  function resolveChassisId(chassisId) {
    return chassisId === 'random' || !CHASSIS_STATS[chassisId]
      ? allChassisKeys[Math.floor(simRng.next() * allChassisKeys.length)]
      : chassisId;
  }

  function createAndRegisterTestBot({ team, resolvedChassis, pos }) {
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
      chipStack: getDefaultChipStack(resolvedChassis),
    });
    if (isBlue) {
      bot.godMode = Boolean(cheats.godMode);
      bot.infAmmo = Boolean(cheats.infAmmo);
      possessionController.clearDefeated(0);
    }
    bots.push(bot);
    botMap.set(bot.id, bot);
    return bot;
  }

  function syncAfterSpawnChange() {
    possessionController.setBots(botMap);
    uiManager.setBattleContext?.({
      arena: currentArena,
      bots,
      activeBotId: possessionController.getActive(0)?.id ?? '',
    });
  }

  function spawnTestUnit({ team, chassisId, x, z }) {
    const resolvedChassis = resolveChassisId(chassisId);
    const radius = CHASSIS_STATS[resolvedChassis]?.radius ?? 0.5;
    const pos = findClearSpawnNear(currentArena, currentReachable, x, z, radius, bots, 28);
    if (!pos) return null;
    const bot = createAndRegisterTestBot({ team, resolvedChassis, pos });
    syncAfterSpawnChange();
    return bot;
  }

  function spawnBatchRandom(team, chassisId, count = 1, { avoidActive = false } = {}) {
    const active = avoidActive ? possessionController.getActive(0) : null;
    const spawned = [];
    for (let i = 0; i < count; i += 1) {
      const resolvedChassis = resolveChassisId(chassisId);
      const radius = CHASSIS_STATS[resolvedChassis]?.radius ?? 0.5;
      const pos = findRandomClearSpawn(currentArena, currentReachable, radius, bots, {
        avoidX: active?.x ?? null,
        avoidZ: active?.z ?? null,
        minDist: active ? 8 : 0,
      });
      if (!pos) continue;
      spawned.push(createAndRegisterTestBot({ team, resolvedChassis, pos }));
    }
    syncAfterSpawnChange();
    return spawned;
  }

  function spawnBatchHome(team, chassisId, count = 1) {
    const spawned = [];
    for (let i = 0; i < count; i += 1) {
      const resolvedChassis = resolveChassisId(chassisId);
      const radius = CHASSIS_STATS[resolvedChassis]?.radius ?? 0.5;
      const pos = findHomeSpawn(currentArena, currentReachable, team, radius, bots);
      if (!pos) continue;
      spawned.push(createAndRegisterTestBot({ team, resolvedChassis, pos }));
    }
    syncAfterSpawnChange();
    return spawned;
  }

  function clearTeamBots(team) {
    let removed = 0;
    for (let i = bots.length - 1; i >= 0; i -= 1) {
      if (bots[i].team === team) {
        botMap.delete(bots[i].id);
        bots.splice(i, 1);
        removed += 1;
      }
    }
    crashingDrones.length = 0;
    syncAfterSpawnChange();
    return removed;
  }

  function clearField() {
    playerController.setDroneMode(true);
    const botCount = bots.length;
    const droneCount = crashingDrones.length;
    bots.length = 0;
    botMap.clear();
    crashingDrones.length = 0;
    const wreckCount = wreckSystem.clearWrecks?.() ?? 0;
    const projCount = weaponsSystem.clearProjectiles?.() ?? 0;
    possessionController.clearDefeated(0);
    possessionController.setBots(botMap);
    possessionController.setSpectatorMode(true, 0);
    possessionController.clearDefeated(0);
    worldRenderer.setSceneEntities({ bots: [], drops: [], wrecks: [], domes: [] });
    syncAfterSpawnChange();
    syncCombatInputState();
    return {
      bots: botCount,
      wrecks: wreckCount,
      drones: droneCount,
      projectiles: projCount,
    };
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
    spawnEnemiesRandom: (chassisId, count = 1) => spawnBatchRandom('TEAM_RED', chassisId, count, { avoidActive: true }),
    spawnEnemiesHome: (chassisId, count = 1) => spawnBatchHome('TEAM_RED', chassisId, count),
    spawnEnemyAt: (chassisId, x, z) => spawnTestUnit({ team: 'TEAM_RED', chassisId, x, z }),
    spawnAlliesRandom: (chassisId, count = 1) => spawnBatchRandom('TEAM_BLUE', chassisId, count),
    spawnAlliesHome: (chassisId, count = 1) => spawnBatchHome('TEAM_BLUE', chassisId, count),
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
    clearEnemies: () => clearTeamBots('TEAM_RED'),
    clearAllies: () => clearTeamBots('TEAM_BLUE'),
    clearField,
    spawnMassBattle: ({ countPerSide = 20, placement = 'random', clearExisting = true } = {}) => {
      const safeCount = Math.max(1, Math.min(100, Number(countPerSide) || 20));
      if (clearExisting) {
        bots.length = 0;
        botMap.clear();
        possessionController.clearDefeated(0);
      }
      const blueSpawned = placement === 'home'
        ? spawnBatchHome('TEAM_BLUE', 'random', safeCount)
        : spawnBatchRandom('TEAM_BLUE', 'random', safeCount);
      const redSpawned = placement === 'home'
        ? spawnBatchHome('TEAM_RED', 'random', safeCount)
        : spawnBatchRandom('TEAM_RED', 'random', safeCount);
      syncAfterSpawnChange();
      if (!playerController.isDroneMode() && !possessionController.getActive(0) && blueSpawned[0]) {
        possessionController.switchTo(blueSpawned[0].id, 0, { instant: true });
        playerController.setLookAngles(blueSpawned[0].yaw ?? 0, 0);
      }
      return { blue: blueSpawned.length, red: redSpawned.length };
    },
    possessBot: (botId) => {
      const res = possessionController.switchTo(botId, 0, { instant: true });
      if (res?.ok && playerController.isDroneMode()) {
        playerController.setDroneMode(false);
      }
      const active = possessionController.getActive(0);
      if (active) {
        playerController.setLookAngles(active.yaw ?? 0, 0);
      }
      return res;
    },
    onAbortBattle: () => abortBattle(),
    onOpenChange: () => syncCombatInputState(),
  });

  combatHud.init({
    eventBus,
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
      if (action === 'toggleCommanderMode') {
        const res = playerController.setDroneMode(!playerController.isDroneMode());
        if (res && res.ok === false) {
          uiManager.showRadioLine('Keine lebende Einheit zum Einsteigen verfügbar.');
        }
        syncCombatInputState();
      }
      if (action === 'toggleEjectMode') {
        emergencyEject = !emergencyEject;
        possessionController.setEmergencyEject(emergencyEject);
      }
      if (action === 'selectReboot') possessionController.selectRebootTarget(payload, 0);
      if (action === 'abortBattle') abortBattle();
      if (action === 'weaponWheelToggled') syncCombatInputState();
      if (action === 'envSetTime') {
        environmentSystem.setTimeOfDay(payload);
        environmentSystem.update(0.016, { bots: [], itemsSystem });
      }
      if (action === 'envToggleTimeFlow') {
        const curPreset = environmentSystem.exportState?.()?.timeFlowPreset ?? 'STATIC';
        environmentSystem.setTimeFlowPreset(curPreset === 'STATIC' ? 'TACTICAL_CYCLE' : 'STATIC');
        environmentSystem.update(0.016, { bots: [], itemsSystem });
      }
      if (action === 'envSetSeason') {
        environmentSystem.setSeason(payload);
        environmentSystem.update(0.016, { bots: [], itemsSystem });
      }
      if (action === 'envSetWeather') {
        environmentSystem.setWeather(payload);
        environmentSystem.update(0.016, { bots: [], itemsSystem });
      }
      if (action === 'envSetWind') {
        const curWind = environmentSystem.getWindVec();
        environmentSystem.setWindVec(curWind.angleRad ?? 0.3, payload, curWind.dynamic);
        environmentSystem.update(0.016, { bots: [], itemsSystem });
      }
      if (action === 'envTriggerEvent') {
        const active = possessionController.getActive(0);
        const dPos = playerController.isDroneMode() ? playerController.getDronePos() : null;
        const tx = dPos?.x ?? active?.x ?? (currentArena.width * 0.5);
        const tz = dPos?.z ?? active?.z ?? (currentArena.height * 0.5);
        if (payload === 'EARTHQUAKE' || payload === 'GROUND_SURGE') {
          environmentSystem.triggerGroundEvent(payload, { x: tx, z: tz });
        } else {
          environmentSystem.triggerAirEvent(payload, { x: tx, z: tz });
        }
        environmentSystem.update(0.016, { bots: [], itemsSystem });
      }
      if (action === 'exportBackup') {
        const result = await backupVault.createBackup({ compress: true });
        downloadBytes(result.filename, result.bytes);
      }
    },
  });

  function applyMenuBackgroundMode(wantsHangar) {
    const meta = state.getSlice('meta') ?? {};
    const bgPref = meta.userSettings?.graphics?.menuBackground ?? 'flyover';
    if (wantsHangar && bgPref === 'hangar') {
      const sq = meta.squadState ?? {};
      const unlockedTrophies = Math.max(0, Number(meta.trophyCabinet?.unlockedIds?.length ?? meta.commanderProfile?.unlockedTrophies ?? 3));
      worldRenderer.setHangarMode?.(true, {
        squad: sq.roster,
        emblem: sq.squadEmblem,
        unlockedTrophies,
      });
      hangarOrbit = true;
    } else {
      worldRenderer.setHangarMode?.(false);
      hangarOrbit = false;
    }
  }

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
    onSetHangarMode: (flag) => applyMenuBackgroundMode(flag),
    onPauseSolo: (flag) => {
      soloPaused = Boolean(flag);
      syncCombatInputState();
    },
    isArenaTestOpen: () => arenaTestPanel.isOpen?.(),
    onCloseArenaTest: () => {
      arenaTestPanel.setOpen(false);
      syncCombatInputState();
    },
    isEnvEditOpen: () => envEditOpen,
    onCloseEnvEdit: () => setEnvEditOpen(false, { relock: true }),
    isWeaponWheelOpen: () => combatHud.isWeaponWheelOpen?.(),
    onCloseWeaponWheel: () => combatHud.toggleWeaponWheel?.(false),
    isStatsConsoleOpen: () => combatHud.isStatsOpen?.(),
    onCloseStatsConsole: () => combatHud.toggleStatsConsole?.(false),
  });
  syncCombatInputState();

  eventBus.on('MODE_MATCH_ENDED', async ({ session, outcome }) => {
    playerController.setDroneFrozen(false);
    playerController.releasePointerLockProgrammatically();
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
    syncCombatInputState();
  });

  eventBus.on('MODE_WAVE_SPAWN', ({ mode, wave, enemies }) => {
    const spawned = spawnWaveBots({
      arena: currentArena,
      reachable: currentReachable,
      enemies,
      bots,
      botMap,
      mode,
      wave,
      getRadius: (cid) => CHASSIS_STATS[cid]?.radius ?? 0.5,
      createBot: ({ chassisId, index, pos, wave: w, hpScale }) => {
        const stats = CHASSIS_STATS[chassisId] ?? CHASSIS_STATS.scout;
        const bot = createBotEntity({
          id: `red_w${w}_${chassisId}_${index}_${bots.length}`,
          name: `W${w}-${stats.name} #${index + 1}`,
          chassisId,
          team: 'TEAM_RED',
          ownerSlot: 2,
          x: pos.x,
          z: pos.z,
          yaw: Math.PI,
          chipStack: getDefaultChipStack(chassisId),
        });
        if (hpScale > 1) {
          bot.maxHp = Math.round(bot.maxHp * hpScale);
          bot.hp = bot.maxHp;
        }
        return bot;
      },
    });
    if (spawned.length > 0) {
      state.updateSlice('entities', (prev) => ({ ...prev, bots: botMap }), 'wave_spawn');
      syncAfterSpawnChange();
      worldRenderer.setSceneEntities({
        bots,
        drops: itemsSystem.getDrops(),
        wrecks: wreckSystem.getWrecks(),
        domes: itemsSystem.getActiveDomes(),
        localBotId: possessionController.getActive(0)?.id ?? '',
        localTeam: 'TEAM_BLUE',
      });
      eventBus.emit('audio:play', { key: 'column_spawn' });
      uiManager.showRadioLine(`ALARM: Welle ${wave} (${spawned.length} Feinde) eingetroffen!`);
      replayRecorder.recordEvent('WAVE_SPAWN', `Welle ${wave}: ${spawned.length} Feinde`, 'RED', { mode, wave });
    }
  });

  eventBus.on('MODE_WAVE_CLEARED', ({ prompt }) => {
    if (prompt) uiManager.showRadioLine(prompt);
  });

  eventBus.on('MODE_EXTRACT_PROMPT', (payload) => {
    playerController.releasePointerLockProgrammatically();
    uiManager.showExtractOrPushModal?.(payload, (decision) => {
      const nextSession = modeManager.resolveExtractOrPush(decision);
      if (decision === 'PUSH') {
        if (nextSession?.prompt) uiManager.showRadioLine(nextSession.prompt);
        syncCombatInputState();
        if (uiManager.getCurrentLevel?.() === 3 && !soloPaused && canvas?.requestPointerLock) {
          try {
            const res = canvas.requestPointerLock();
            if (res && typeof res.catch === 'function') res.catch(() => {});
          } catch {
            // Ignore rejected pointer lock requests without user gesture.
          }
        }
      } else {
        syncCombatInputState();
      }
    });
    syncCombatInputState();
  });

  const resolveDroneCenterRay = () => {
    const camRay = worldRenderer.getCameraRay?.();
    if (camRay) return camRay;
    const st = playerController.exportState?.();
    const pos = playerController.getDronePos?.();
    if (!pos || !st) return null;
    return {
      origin: { x: pos.x, y: pos.y, z: pos.z },
      dir: aimDirFromYawPitch(st.yaw ?? 0, st.pitch ?? 0),
    };
  };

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
      if (evt.code === 'F4' && !evt.ctrlKey && !evt.metaKey && !evt.altKey && uiManager.getCurrentLevel?.() === 3 && modeManager.getActiveSession()?.mode === 'test_mode') {
        evt.preventDefault();
        if (!evt.repeat) {
          setEnvEditOpen(!envEditOpen, { relock: true });
        }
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
    let lastInspectedBot = null;
    window.addEventListener('mousedown', (evt) => {
      if (evt.button !== 0 || uiManager.getCurrentLevel?.() !== 3) return;
      if (!playerController.isDroneMode()) return;
      if (evt.target?.closest?.('button, input, select, textarea, a, label, .tw-toolbar, .tw-modal-backdrop, .tw-stats-console, .tw-dev-panel, #tw-env-left, #tw-env-right, #tw-arena-test-panel, #tw-weapon-wheel')) return;
      if (uiManager.hasBlockingModalOpen?.() || commandPost.isTabVisorOpen?.() || arenaTestPanel.isOpen?.() || envEditOpen || combatHud.isWeaponWheelOpen?.()) return;

      let picked = null;
      if (!playerController.isPointerLocked() && Number.isFinite(evt.clientX) && Number.isFinite(evt.clientY)) {
        const ptrRay = worldRenderer.getPointerRay?.(evt.clientX, evt.clientY);
        if (ptrRay) {
          picked = pickDroneAimedOwnBot({ camPos: ptrRay.origin, camDir: ptrRay.dir, bots, localSlot: 0 });
        }
      }
      if (!picked) {
        const centerRay = resolveDroneCenterRay();
        if (centerRay) {
          picked = pickDroneAimedOwnBot({ camPos: centerRay.origin, camDir: centerRay.dir, bots, localSlot: 0 });
        }
      }
      if (!picked) picked = lastInspectedBot;
      if (!picked?.id) return;

      const botId = picked.id;
      evt.preventDefault();
      inputRouter.setControlInput?.({ fire: false });
      playerController.setDroneFrozen(false);
      if (commandPost.isSimulationFrozen()) commandPost.readyToResumeCeasefire();
      soloPaused = false;
      const res = playerController.setDroneMode(false, { targetBotId: botId });
      if (res?.ok !== false) {
        const targetBot = bots.find((b) => b.id === botId);
        if (targetBot) playerController.setLookAngles(targetBot.yaw ?? 0, 0);
        uiManager.showRadioLine(`UPLINK: Direkt-Sprung in ${targetBot?.name ?? botId}`);
        syncCombatInputState();
        if (!playerController.isPointerLocked() && canvas?.requestPointerLock) {
          try {
            const pl = canvas.requestPointerLock();
            if (pl && typeof pl.catch === 'function') pl.catch(() => {});
          } catch {
            // Ignore rejected pointer lock requests without user gesture.
          }
        }
      } else {
        syncCombatInputState();
      }
    });

    window.addEventListener('blur', () => {
      if (commandPost.isTabVisorOpen()) {
        closeTabVisor({ relock: false });
      }
    });

    const handleBotDeath = (dead, killer) => {
      if (!dead || dead._deathHandled) return;
      dead._deathHandled = true;
      const cid = dead?.chassisId;
      const isFlyingDrone = cid === 'spotter_drone' || cid === 'interceptor_drone' || cid === 'cargo_drone' || cid === 'CARGO_DRONE';
      const isCrashingDrone = isFlyingDrone && (dead?.y ?? 0) > 0.4;
      if (isCrashingDrone) {
        dead.isCrashing = true;
        dead._explosionTriggered = true;
        dead.crashRot = { x: 0, y: dead.yaw ?? 0, z: 0 };
        crashingDrones.push({
          bot: dead,
          x: dead.x,
          y: dead.y,
          z: dead.z,
          vx: (simRng.next() - 0.5) * 3.0,
          vy: 1.4,
          vz: (simRng.next() - 0.5) * 3.0,
          spinX: (simRng.next() > 0.5 ? 1 : -1) * (4.5 + simRng.next() * 3.0),
          spinZ: (simRng.next() > 0.5 ? 1 : -1) * (5.5 + simRng.next() * 3.5),
          smokeAccum: 0,
          killer: killer ?? null,
          color: '#3a424d',
        });
      }
      possessionController.onBotDeath(dead, killer);
      if (!isCrashingDrone) {
        wreckSystem.createWreckFromBot(dead, { ammoRatio: dead?.ammoRatio ?? 0.5 });
      }
      replayRecorder.recordEvent('BOT_DOWN', `${dead?.name ?? 'Einheit'} ausgefallen`, 'RED', { unitId: dead?.id });
    };
    playerController.setOnBotDeath?.(handleBotDeath);

    let lastTs = performance.now();
    const tick = (now) => {
      const dt = Math.min(PERF_CONFIG.maxFrameDtSec, Math.max(0, (now - lastTs) / 1000));
      lastTs = now;

      commandPost.update(dt, { environmentSystem });
      const inCombatLevel = uiManager.getCurrentLevel?.() === 3;
      const simFrozen = !inCombatLevel || commandPost.isSimulationFrozen() || soloPaused || envEditOpen || playerController.isDroneFrozen() || Boolean(uiManager.isExtractModalOpen?.());

      const stepSimulation = (stepDt) => {
        matchTimeSec += stepDt;

        // #8 Drone crash physics (gravity=14, visible tumble, smoke+sparks trail -> ground breakup & AoE detonation)
        for (let i = crashingDrones.length - 1; i >= 0; i -= 1) {
          const cd = crashingDrones[i];
          cd.vy -= 14.0 * stepDt;
          cd.x += cd.vx * stepDt;
          cd.y += cd.vy * stepDt;
          cd.z += cd.vz * stepDt;
          if (cd.bot) {
            cd.bot.x = cd.x;
            cd.bot.y = Math.max(0.15, cd.y);
            cd.bot.z = cd.z;
            if (!cd.bot.crashRot) cd.bot.crashRot = { x: 0, y: cd.bot.yaw ?? 0, z: 0 };
            cd.bot.crashRot.x += cd.spinX * stepDt;
            cd.bot.crashRot.z += cd.spinZ * stepDt;
          }
          cd.smokeAccum += stepDt;
          if (cd.smokeAccum >= 0.07) {
            cd.smokeAccum = 0;
            worldRenderer?.spawnSmokeCloud?.({
              x: cd.x,
              y: Math.max(0.2, cd.y),
              z: cd.z,
              count: 1,
              color: '#2d333b',
              spread: 0.35,
              riseSpeed: 1.4,
              ttl: 1.2,
              size: 0.55,
            });
            worldRenderer?.spawnDebrisBurst?.({
              x: cd.x,
              y: Math.max(0.2, cd.y),
              z: cd.z,
              count: 2,
              color: '#ff8a00',
              speed: 2.6,
              size: 0.45,
              sinkAfterSec: 0.6,
            });
          }
          if (cd.y <= 0.18) {
            crashingDrones.splice(i, 1);
            if (cd.bot) {
              cd.bot.x = cd.x;
              cd.bot.y = 0;
              cd.bot.z = cd.z;
              cd.bot.isCrashing = false;
              wreckSystem.createWreckFromBot(cd.bot, { ammoRatio: cd.bot?.ammoRatio ?? 0.5 });
            }
            worldRenderer?.spawnBotExplosion?.({
              x: cd.x,
              y: 0.18,
              z: cd.z,
              radius: 1.5,
              chassisId: cd.bot?.chassisId,
              color: cd.color,
            });
            worldRenderer?.spawnDebrisBurst?.({
              x: cd.x,
              y: 0.25,
              z: cd.z,
              count: 14,
              color: '#45505e',
              speed: 5.5,
              size: 1.0,
              sinkAfterSec: 2.2,
            });
            eventBus.emit('audio:play', { key: 'breach_blast' });
            const crashOrigin = { x: cd.x, y: 0.2, z: cd.z };
            for (const b of bots) {
              if (!b || b.hp <= 0) continue;
              const d = Math.hypot(b.x - cd.x, b.z - cd.z);
              if (d <= 2.5) {
                const res = weaponsSystem.applyDamageToBot(b, 55, cd.killer, crashOrigin, 'DRONE_CRASH', false, handleBotDeath);
                if (res?.damage > 0) notifyIfActivePlayerDamaged(b, res.damage, crashOrigin);
              } else if (d <= 5.5) {
                const res = weaponsSystem.applyDamageToBot(b, 18, cd.killer, crashOrigin, 'DRONE_CRASH', false, handleBotDeath);
                if (res?.damage > 0) notifyIfActivePlayerDamaged(b, res.damage, crashOrigin);
              }
            }
          }
        }

        const rebootingNow = possessionController.getSlotState?.(0)?.phase === 'REBOOTING';
        if (rebootingNow !== lastRebooting) {
          lastRebooting = rebootingNow;
          syncCombatInputState();
        }

        inputRouter.update(stepDt);
        environmentSystem.update(stepDt, { bots, itemsSystem, onTileChanged: handleTileChanged });

        const activeBotBeforeTick = possessionController.getActive(0);
        const activeBotIdBeforeTick = activeBotBeforeTick?.id ?? '';
        for (const b of bots) {
          b.isPlayerControlled = b.id === activeBotIdBeforeTick;
          b.ammoRatio = computeBotAmmoRatio(b);
        }

        const liveDomes = itemsSystem.getActiveDomes();
        const tabVisorOpen = Boolean(commandPost.isTabVisorOpen?.());
        botManager.update(stepDt, {
          arena: currentArena,
          bots,
          environmentSystem,
          itemsSystem,
          sapperSystem,
          wreckSystem,
          domes: liveDomes,
          weaponsSystem,
          worldRenderer,
          possessionController,
          onBotDeath: handleBotDeath,
          onBotDamaged: notifyIfActivePlayerDamaged,
          onTileChanged: handleTileChanged,
        });
        possessionController.update(stepDt, { arena: currentArena, bots: botMap });
        playerController.update(stepDt, { arena: currentArena, bots, domes: liveDomes, tabVisorOpen, realDt: stepDt, onTileChanged: handleTileChanged });
        sapperSystem.update(stepDt, { arena: currentArena, bots, environmentSystem, onTileChanged: handleTileChanged });
        wreckSystem.update(stepDt, { arena: currentArena, bots, environmentSystem });
        weaponsSystem.update(stepDt, {
          arena: currentArena,
          bots,
          domes: liveDomes,
          onDeath: handleBotDeath,
          onBotDamaged: (hitBot, dmg, attackerPos, shooter) => {
            if (shooter?.id !== hitBot?.id) notifyIfActivePlayerDamaged(hitBot, dmg, attackerPos);
          },
          onTileChanged: handleTileChanged,
        });
        itemsSystem.update(stepDt, {
          arena: currentArena,
          bots,
          environmentSystem,
          simTime: matchTimeSec,
          onTileChanged: handleTileChanged,
          onDamage: (bot, dmg, ownerId, pos, source) => {
            const owner = bots.find((b) => b.id === ownerId) ?? null;
            const res = weaponsSystem.applyDamageToBot(bot, dmg, owner, pos, source, false, handleBotDeath);
            if (res?.damage > 0) {
              notifyIfActivePlayerDamaged(bot, res.damage, owner ?? pos);
            }
          },
        });

        modeManager.update(stepDt, { bots });
        replayRecorder.recordFrame(matchTimeSec, bots);
      };

      const netMode = modeManager.getActiveSession?.()?.netMode ?? 'OFFLINE';
      const simTimeScale = commandPost.getSimulationTimeScale?.(netMode) ?? 1.0;
      const liveDomesNow = itemsSystem.getActiveDomes();
      const tabVisorNow = Boolean(commandPost.isTabVisorOpen?.());
      const { steps } = fixedStep.advance(dt * simTimeScale, stepSimulation, { frozen: simFrozen });
      if (simFrozen) {
        if (envEditOpen) {
          environmentSystem.update(dt, { bots: [], itemsSystem, onTileChanged: handleTileChanged });
        }
        if (inCombatLevel) {
          playerController.update(0, { arena: currentArena, bots, domes: liveDomesNow, tabVisorOpen: tabVisorNow, realDt: dt, onTileChanged: handleTileChanged });
        }
      } else if (steps === 0) {
        playerController.update(0, { arena: currentArena, bots, domes: liveDomesNow, tabVisorOpen: tabVisorNow, realDt: 0, onTileChanged: handleTileChanged });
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
      if (!inCombatLevel) {
        menuFlyoverTime += dt;
        if (hangarOrbit) {
          const angle = menuFlyoverTime * 0.22;
          const camX = Math.sin(angle) * 9.5;
          const camY = 3.4;
          const camZ = -0.6 + Math.cos(angle) * 9.5;
          const dx = 0 - camX;
          const dy = 1.15 - camY;
          const dz = -0.6 - camZ;
          const yaw = Math.atan2(-dx, -dz);
          const pitch = Math.atan2(dy, Math.max(0.001, Math.hypot(dx, dz)));
          worldRenderer.setCameraTransform?.(camX, camY, camZ, yaw, pitch);
        } else {
          const pose = computeMenuFlyoverCameraPose({
            arenaW: currentArena?.width ?? 40,
            arenaH: currentArena?.height ?? 40,
            timeSec: menuFlyoverTime,
          });
          worldRenderer.setCameraTransform?.(pose.x, pose.y, pose.z, pose.yaw, pose.pitch);
        }
      }
      if (!uiManager.isUnitGalleryOpen?.()) {
        worldRenderer.update(dt);
      }

      const weaponInfo = activeBot ? weaponsSystem.resolveActiveWeaponDef(activeBot) : null;
      const weaponStats = weaponsSystem.getStats();
      const energyNow = commandPost.getCommandEnergy?.() ?? 85;
      const isTestMode = modeManager.getActiveSession()?.mode === 'test_mode';
      const dronePose = playerController.isDroneMode()
        ? { ...playerController.getDronePos(), yaw: playerController.exportState().yaw }
        : null;

      let inspectedBot = null;
      if (playerController.isDroneMode()) {
        const ray = resolveDroneCenterRay();
        inspectedBot = ray
          ? pickDroneAimedOwnBot({ camPos: ray.origin, camDir: ray.dir, bots, localSlot: 0 })
          : null;
      }
      lastInspectedBot = inspectedBot;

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
        isTestMode,
        activeSession: modeManager.getActiveSession?.() ?? null,
        envEditOpen,
        inspectedBot,
        dronePose,
        formation: possessionController.getFormationState?.(0) ?? null,
        envState: isTestMode ? environmentSystem.exportState() : null,
        userSettings: state.getSlice('meta')?.userSettings ?? null,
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
