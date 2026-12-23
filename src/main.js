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
import { adaptiveSynthScore } from './audio/adaptiveSynthScore.js';
import { audioEngine } from './audio/audioEngine.js';
import { assetLoader } from './core/assetLoader.js';
import { eventBus } from './core/eventBus.js';
import { keybindManager } from './core/keybindManager.js';
import { state } from './core/state.js';
import { inputRouter } from './gameplay/inputRouter.js';
import { itemsSystem } from './gameplay/items.js';
import { botManager } from './gameplay/botManager.js';
import { commandPost } from './gameplay/commandPost.js';
import { playerController } from './gameplay/playerController.js';
import { possessionController } from './gameplay/possession.js';
import { replayRecorder } from './gameplay/replayRecorder.js';
import { sapperSystem } from './gameplay/sapperSystem.js';
import { weaponsSystem } from './gameplay/weapons.js';
import { wreckSystem } from './gameplay/wreckSystem.js';
import { backupVault } from './storage/backupVault.js';
import { saveManager } from './storage/saveManager.js';
import { devMode } from './tools/devMode.js';
import { combatHud } from './ui/combatHud.js';
import { uiManager } from './ui/ui.js';
import { arenaRegistry } from './world/arenaRegistry.js';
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

function createBotEntity({ id, name, chassisId, weaponId, team, ownerSlot, x, z, yaw }) {
  const stats = CHASSIS_STATS[chassisId] ?? CHASSIS_STATS.hunter;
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
    walkPhase: 0,
    hitFlashTimer: 0,
    markedTimer: 0,
    uplinkBoosterTimer: 0,
    directCommand: null,
    simTime: 0,
    lastHitAt: -10,
    godMode: false,
    infAmmo: false,
  };
  weaponsSystem.initBotWeapons(bot, weaponId ? [weaponId, ...stats.defaultWeapons.filter((w) => w !== weaponId)] : null);
  return bot;
}

function spawnMatchEntities(arena) {
  const bots = [];
  const wrecks = [];
  const domes = [];
  const botMap = new Map();

  // Friendly TEAM_BLUE starter squad (ownerSlot: 0)
  for (let i = 0; i < STARTER_BOTS.length; i += 1) {
    const template = STARTER_BOTS[i];
    const sp = arena.friendlySpawns?.[i] ?? {
      x: arena.startZone.cx - 3 + i * 2.0,
      z: arena.startZone.cz,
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
    });
    bots.push(bot);
    botMap.set(bot.id, bot);
  }

  // Opponent TEAM_RED test bots (ownerSlot: 2)
  const enemyList = arena.enemySpawns ?? [];
  for (let i = 0; i < enemyList.length; i += 1) {
    const sp = enemyList[i];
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

  function loadArenaById(arenaId) {
    currentArena = arenaRegistry.getArena(arenaId, { seed: 1337 });
    worldRenderer.loadArena(currentArena);
    environmentSystem.init({ eventBus, worldRenderer, textureAtlas, arena: currentArena, season: environmentSystem.getSeason(), weather: environmentSystem.getWeather() });
    itemsSystem.init({ eventBus, worldRenderer, textureAtlas, arena: currentArena });
    weaponsSystem.setArena(currentArena);
    weaponsSystem.resetStats();
    wreckSystem.init({ eventBus });
    sapperSystem.init({ eventBus, arena: currentArena });
    botManager.init({ eventBus, arena: currentArena });
    commandPost.init({ eventBus });
    ({ bots, botMap, wrecks, domes } = spawnMatchEntities(currentArena));
    possessionController.setArena(currentArena);
    possessionController.setBots(botMap);
    possessionController.switchTo(bots[0].id, 0, { instant: true });
    playerController.setArena(currentArena);
    playerController.setLookAngles(bots[0].yaw ?? 0, 0);
    replayRecorder.startRecording({ arenaId: currentArena.id, title: `${currentArena.id} Gefecht` });
  }

  combatHud.init({
    statsOpen: false,
    onAction: async (action, payload) => {
      if (action === 'changeArena') loadArenaById(payload);
      if (action === 'changeWeapon') playerController.selectWeaponById(payload);
      if (action === 'toggleDevMode') devMode.toggle();
      if (action === 'toggleTopDown') playerController.setTopDownActive(!playerController.isTopDownActive());
      if (action === 'toggleEjectMode') {
        emergencyEject = !emergencyEject;
        possessionController.setEmergencyEject(emergencyEject);
      }
      if (action === 'selectReboot') possessionController.selectRebootTarget(payload, 0);
      if (action === 'exportBackup') {
        const result = await backupVault.createBackup({ compress: true });
        downloadBytes(result.filename, result.bytes);
      }
    },
  });

  let hangarOrbit = false;
  let matchTimeSec = 0;
  let soloPaused = false;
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
    onTacticalAction: (action, payload) => {
      if (action === 'goCode') {
        commandPost.triggerGoCode?.(payload?.code ?? 'GO_A');
        replayRecorder.recordEvent('GO_CODE', `Go-Code ${payload?.code ?? 'GO_A'} gezündet`, 'YELLOW');
        uiManager.showRadioLine(`FUNK: ${payload?.code ?? 'GO_A'} gezündet!`);
      } else if (action === 'ceasefire') {
        if (commandPost.isSimulationFrozen()) commandPost.readyToResumeCeasefire();
        else commandPost.requestCeasefire('TEAM_BLUE', 'Commander');
      } else if (action === 'chipOverride') {
        uiManager.showRadioLine(`FUNK: LIVE-CHIP-OVERRIDE ${payload?.actionId ?? 'A_FLANK'} aktiv`);
      } else if (action === 'cargoDrone') {
        replayRecorder.recordEvent('SUPPLY_DROP', 'CARGO_DRONE angefordert', 'BLUE');
        uiManager.showRadioLine(`FUNK: CARGO_DRONE (${payload?.lowFlight ? 'Tiefflug' : 'Hochflug'}) unterwegs`);
      } else if (action === 'reconSweep') {
        uiManager.showRadioLine('FUNK: RECON_SWEEP über Zielkorridor');
      }
    },
    onSetHangarMode: (flag) => {
      hangarOrbit = Boolean(flag);
      playerController.setTopDownActive(hangarOrbit);
    },
    onPauseSolo: (flag) => {
      soloPaused = Boolean(flag);
    },
  });

  // Expose lightweight debug hook for automated smoke inspection
  if (typeof window !== 'undefined') {
    window.__TW_DEBUG__ = {
      loadArena: loadArenaById,
      toggleStats: (flag) => combatHud.toggleStatsConsole(flag),
      toggleDevMode: () => devMode.toggle(),
      selectWeapon: (wId) => playerController.selectWeaponById(wId),
      ui: uiManager,
      getStats: () => ({
        arenaId: currentArena.id,
        botCount: bots.length,
        render: worldRenderer.getRenderStats(),
        weapons: weaponsSystem.getStats(),
        prefilterSavingsPct: weaponsSystem.getPrefilterSavingsPct(),
      }),
    };

    window.addEventListener('keydown', (evt) => {
      if (evt.code === 'KeyN' && !evt.ctrlKey && !evt.metaKey && !evt.altKey) {
        audioEngine.toggleMute();
      }
      if (evt.code === 'Tab') {
        evt.preventDefault();
        commandPost.setTabVisorOpen(true);
        uiManager.setTabVisorOpen(true);
      }
      if (evt.code === 'KeyP' && !evt.ctrlKey && !evt.metaKey && !evt.altKey) {
        if (commandPost.isSimulationFrozen()) commandPost.readyToResumeCeasefire();
        else commandPost.requestCeasefire('TEAM_BLUE', 'Commander');
      }
    });
    window.addEventListener('keyup', (evt) => {
      if (evt.code === 'Tab') {
        commandPost.setTabVisorOpen(false);
        uiManager.setTabVisorOpen(false);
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
      possessionController.update(simDt, { arena: currentArena, bots: botMap });
      playerController.update(simDt, { arena: currentArena, bots, domes });
      botManager.update(simDt, { arena: currentArena, bots, environmentSystem, itemsSystem, weaponsSystem });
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

      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
}

void bootstrap();
