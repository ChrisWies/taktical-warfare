/**
 * TACTICAL WARFARE v1.9-p2a — PRE-P5-Welle Paket 2A Regression Tests
 * 1. #3 endless_survival wave transitions, Wave-5 Extract/Push dialog & horde_bastion INTERMISSION guard
 * 2. #6 Drone LMB direct jump (normal + test mode, running + paused) & distance-adaptive picking cone
 * 3. #23 Player mortar targeting clamp (rect & hex arenas, house roofs y=3.0, wind clamp, no sky float)
 * 4. #24 Auto-reload on empty magazine + reserve (player & all AI bots incl. scout), manual [R], EMERGENCY_PISTOL
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import { CHASSIS_STATS, getDefaultChipStack, UPLINK_COOLDOWN_SEC } from '../src/config/balanceConfig.js';
import { getWeapon } from '../src/config/weaponsRegistry.js';
import { CORE_EVENTS, createEventBus } from '../src/core/eventBus.js';
import { createRng } from '../src/core/rng.js';
import { createBotManager } from '../src/gameplay/botManager.js';
import { createInputRouter } from '../src/gameplay/inputRouter.js';
import { createItemsSystem } from '../src/gameplay/items.js';
import { createModeManager } from '../src/gameplay/modeManager.js';
import { pickDroneAimedOwnBot, createPlayerController } from '../src/gameplay/playerController.js';
import { createPossessionController } from '../src/gameplay/possession.js';
import {
  clampMortarTargetToArena,
  createWeaponsSystem,
  getMortarSurfaceY,
  isPointInsidePlayableArena,
} from '../src/gameplay/weapons.js';
import { arenaRegistry, TILE } from '../src/world/arenaRegistry.js';

function makeBot(id, chassisId, team, x, z, overrides = {}) {
  const stats = CHASSIS_STATS[chassisId] ?? CHASSIS_STATS.scout;
  const stack = overrides.chipStack ?? getDefaultChipStack(chassisId);
  return {
    id,
    name: id,
    chassisId,
    team,
    ownerSlot: team === 'TEAM_BLUE' ? 0 : 2,
    x,
    y: Number(stats.flightElevation) > 0 ? stats.flightElevation : 0,
    z,
    yaw: 0,
    pitch: 0,
    turretYaw: 0,
    radius: stats.radius,
    hp: stats.hp,
    maxHp: stats.hp,
    ammoRatio: 1,
    homePos: { x, z },
    lastHitAt: -10,
    roe: 'FEUER_FREI',
    isPlayerControlled: false,
    isMoving: false,
    chipStack: stack.map((s) => ({ ...s, conditions: [...(s.conditions ?? [])], params: { ...(s.params ?? {}) } })),
    chips: stack.map((s) => ({ ...s, conditions: [...(s.conditions ?? [])], params: { ...(s.params ?? {}) } })),
    ...overrides,
  };
}

function makeRectArenaWithHouse(w = 50, h = 50) {
  const grid = Array.from({ length: h }, (_, z) =>
    Array.from({ length: w }, (__, x) => (x === 0 || z === 0 || x === w - 1 || z === h - 1 ? TILE.WALL : TILE.FLOOR)),
  );
  const ceilingMask = Array.from({ length: h }, () => new Uint8Array(w));
  // House in center: x=22..27, z=22..27 (roofed at y=3.0)
  for (let z = 22; z <= 27; z += 1) {
    for (let x = 22; x <= 27; x += 1) {
      grid[z][x] = TILE.CEILING;
      ceilingMask[z][x] = 1;
    }
  }
  return {
    id: 'p2a_rect_house',
    mode: 'semi',
    shape: 'rect',
    width: w,
    height: h,
    grid,
    ceilingMask,
    startZone: { cx: 25, cz: 44, x0: 20, z0: 41, x1: 30, z1: 47, radius: 5 },
    extractionPoint: { x: 25, z: 5 },
  };
}

test('v1.9-p2a #3: endless_survival transitions waves without premature VICTORY, triggers Wave-5 Extract/Push dialog & emits VICTORY on EXTRACT; horde_bastion INTERMISSION does not cascade', () => {
  const bus = createEventBus();
  const mm = createModeManager();
  mm.init({ eventBus: bus });

  const cleared = [];
  const spawned = [];
  const ended = [];
  const extractPrompts = [];
  bus.on('MODE_WAVE_CLEARED', (e) => cleared.push(e));
  bus.on('MODE_WAVE_SPAWN', (e) => spawned.push(e));
  bus.on('MODE_MATCH_ENDED', (e) => ended.push(e));
  bus.on('MODE_EXTRACT_PROMPT', (e) => extractPrompts.push(e));

  const blueOnly = [makeBot('b1', 'hunter', 'TEAM_BLUE', 25, 42)];

  // Start endless_survival via UI alias 'endless_siege'
  const session = mm.startMode('endless_siege');
  assert.equal(session.mode, 'endless_survival');
  assert.equal(session.waveIntermissionSec, 0);

  // Clear Wave 1 -> MUST emit MODE_WAVE_CLEARED, start 4s intermission, NEVER VICTORY
  mm.update(2.0, { bots: blueOnly });
  assert.equal(session.completed, false, 'endless_survival must not finish after Wave 1');
  assert.equal(ended.length, 0, 'MODE_MATCH_ENDED must not fire after Wave 1');
  assert.equal(session.waveIntermissionSec, 4.0);
  assert.equal(cleared.length, 1);
  assert.equal(cleared[0].wave, 1);
  assert.equal(cleared[0].isExtractGate, false);

  // Complete Wave 1->2 intermission -> spawns Wave 2
  mm.update(4.1, { bots: blueOnly });
  assert.equal(session.wave, 2);
  assert.equal(spawned.at(-1)?.wave, 2);

  // Advance Waves 2..4 -> Wave 5 without premature VICTORY
  for (let expectedNext = 3; expectedNext <= 5; expectedNext += 1) {
    mm.update(0.5, { bots: blueOnly });
    assert.equal(session.completed, false);
    assert.equal(ended.length, 0);
    mm.update(4.1, { bots: blueOnly });
    assert.equal(session.wave, expectedNext);
    assert.equal(spawned.at(-1)?.wave, expectedNext);
  }

  // Clear Wave 5 -> intermission flagged isExtractGate -> emits MODE_EXTRACT_PROMPT
  mm.update(0.5, { bots: blueOnly });
  assert.equal(cleared.at(-1)?.wave, 5);
  assert.equal(cleared.at(-1)?.isExtractGate, true);
  mm.update(4.1, { bots: blueOnly });
  assert.equal(session.awaitingExtractDecision, true);
  assert.equal(session.completed, false);
  assert.equal(extractPrompts.length, 1);
  assert.equal(extractPrompts[0].wave, 5);
  assert.equal(extractPrompts[0].nextWave, 6);
  assert.ok(extractPrompts[0].nextMutator);
  assert.equal(ended.length, 0, 'Wave 5 gate must wait for user EXTRACT/PUSH decision');

  // PUSH continues into Wave 6 with mutator & wave spawn
  const pushed = mm.resolveExtractOrPush('PUSH');
  assert.equal(pushed.wave, 6);
  assert.equal(pushed.awaitingExtractDecision, false);
  assert.ok(pushed.activeMutator);
  assert.equal(spawned.at(-1)?.wave, 6);
  assert.equal(ended.length, 0);

  // Reaching Wave 10 Extract gate and choosing EXTRACT emits MODE_MATCH_ENDED (VICTORY)
  for (let i = 0; i < 4; i += 1) mm.advanceWave();
  assert.equal(session.wave, 10);
  mm.advanceWave();
  assert.equal(session.awaitingExtractDecision, true);
  assert.equal(extractPrompts.length, 2);
  const extracted = mm.resolveExtractOrPush('EXTRACT');
  assert.equal(extracted.extracted, true);
  assert.equal(extracted.completed, true);
  assert.equal(extracted.outcome, 'VICTORY');
  assert.equal(ended.length, 1);
  assert.equal(ended[0].outcome, 'VICTORY');

  // horde_bastion INTERMISSION must NOT cascade W2->W3->W4->W5->VICTORY
  const hEnded = [];
  const hBus = createEventBus();
  hBus.on('MODE_MATCH_ENDED', (e) => hEnded.push(e));
  const hMm = createModeManager();
  hMm.init({ eventBus: hBus });
  const hSess = hMm.startMode('horde_bastion');
  hSess.phase = 'WAVE';
  hSess.phaseTimerSec = 0;
  hMm.update(2.0, { bots: blueOnly });
  assert.equal(hSess.wave, 2);
  assert.equal(hSess.phase, 'INTERMISSION');
  for (let i = 0; i < 20; i += 1) {
    hMm.update(0.5, { bots: blueOnly });
  }
  assert.equal(hSess.wave, 2, 'horde_bastion must stay in Wave 2 during 30s INTERMISSION');
  assert.equal(hSess.phase, 'INTERMISSION');
  assert.equal(hSess.completed, false);
  assert.equal(hEnded.length, 0);

  // Verify UI & main.js wiring for Extract/Push modal
  const uiSrc = fs.readFileSync('src/ui/ui.js', 'utf8');
  const mainSrc = fs.readFileSync('src/main.js', 'utf8');
  assert.match(uiSrc, /showExtractOrPushModal/);
  assert.match(uiSrc, /id="tw-extract-btn"/);
  assert.match(uiSrc, /id="tw-push-btn"/);
  assert.match(mainSrc, /eventBus\.on\('MODE_EXTRACT_PROMPT'/);
  assert.match(mainSrc, /modeManager\.resolveExtractOrPush/);
});

test('v1.9-p2a #6: drone LMB direct jump works in normal & test modes (running & paused) with angular picking cone', () => {
  const groundAlly = makeBot('ally_ground', 'hunter', 'TEAM_BLUE', 20, 20, { y: 0 });
  const flyingAlly = makeBot('ally_drone', 'spotter_drone', 'TEAM_BLUE', 30, 20, { y: 4.0 });
  const enemy = makeBot('enemy_1', 'hunter', 'TEAM_RED', 20, 19, { y: 0 });
  const deadAlly = makeBot('ally_dead', 'scout', 'TEAM_BLUE', 15, 20, { hp: 0 });
  const edgeAlly = makeBot('ally_edge', 'scout', 'TEAM_BLUE', 20.6, 16, { y: 0 });
  const bots = [groundAlly, flyingAlly, enemy, deadAlly, edgeAlly];

  // High altitude drone looking down toward groundAlly (slightly off-center within cone)
  const dirToGround = { x: 0.4, y: -39.1, z: -20 };
  const pickedGround = pickDroneAimedOwnBot({
    camPos: { x: 20, y: 40, z: 40 },
    camDir: dirToGround,
    bots,
    localSlot: 0,
  });
  assert.equal(pickedGround?.id, 'ally_ground', 'Angular cone should pick own ground bot reliably from high altitude');

  // Flying own drone at y=4.0 is pickable
  const pickedFlying = pickDroneAimedOwnBot({
    camPos: { x: 30, y: 12, z: 34 },
    camDir: { x: 0.1, y: -8, z: -14 },
    bots,
    localSlot: 0,
  });
  assert.equal(pickedFlying?.id, 'ally_drone', 'Should pick flying own spotter_drone at y=4.0');

  // Dead or enemy bots are never picked
  assert.equal(
    pickDroneAimedOwnBot({
      camPos: { x: 15, y: 10, z: 28 },
      camDir: { x: 0, y: -9, z: -8 },
      bots: [enemy, deadAlly],
      localSlot: 0,
    }),
    null,
  );

  // Direct jump in setDroneMode(false, { targetBotId }) works both running and frozen and clears fire
  const bus = createEventBus();
  const switches = [];
  bus.on(CORE_EVENTS.POSSESSION_SWITCH, (e) => switches.push(e));
  const arena = makeRectArenaWithHouse(50, 50);
  const wSys = createWeaponsSystem({ bus, rng: createRng(5) });
  wSys.init({ arena });
  wSys.initBotWeapons(groundAlly);
  wSys.initBotWeapons(flyingAlly);

  const poss = createPossessionController({ bus, rng: createRng(5) });
  poss.init({ arena, weaponsSystem: wSys, bots: [groundAlly, flyingAlly] });
  poss.switchTo(groundAlly.id, 0, { instant: true });

  const router = createInputRouter({ bus });
  const pc = createPlayerController({ bus, router });
  pc.init({
    arena,
    possessionController: poss,
    weaponsSystem: wSys,
    worldRenderer: { setCameraTransform: () => {}, setRicochetPreview: () => {}, clearMortarPreview: () => {} },
    bindDomListeners: false,
  });

  // Running drone mode -> direct jump into flyingAlly
  switches.length = 0;
  pc.setDroneMode(true);
  router.setControlInput({ fire: true });
  const jumpRunning = pc.setDroneMode(false, { targetBotId: flyingAlly.id });
  assert.equal(jumpRunning.ok, true);
  assert.equal(pc.isDroneMode(), false);
  assert.equal(poss.getActive(0)?.id, flyingAlly.id);
  assert.equal(switches.length, 1, 'Direct jump should emit exactly one POSSESSION_SWITCH');
  router.update(1 / 60);
  assert.equal(router.getLatestFrame().fire, false, 'LMB jump click must clear fire input');

  // Advance past post-switch UPLINK_COOLDOWN_SEC before second manual jump
  poss.update(UPLINK_COOLDOWN_SEC + 0.1);

  // Paused/frozen drone mode -> direct jump into groundAlly resumes immediately
  pc.setDroneMode(true);
  pc.setDroneFrozen(true);
  const jumpPaused = pc.setDroneMode(false, { targetBotId: groundAlly.id });
  assert.equal(jumpPaused.ok, true);
  assert.equal(pc.isDroneMode(), false);
  assert.equal(pc.isDroneFrozen(), false);
  assert.equal(poss.getActive(0)?.id, groundAlly.id);

  // Confirm main.js no longer gates drone jump or inspectedBot behind isTest/isPaused
  const mainSrc = fs.readFileSync('src/main.js', 'utf8');
  assert.doesNotMatch(mainSrc, /if \(!isTest \|\| !playerController\.isDroneMode\(\) \|\| !isPaused/);
  assert.match(mainSrc, /if \(playerController\.isDroneMode\(\)\)/);
  assert.match(mainSrc, /setDroneMode\(false,\s*\{\s*targetBotId:\s*botId\s*\}\)/);
});

test('v1.9-p2a #23: player mortar target strictly stays inside rect & hex arenas, hits house roofs, clears over houses, and clamps wind drift', () => {
  const rectArena = makeRectArenaWithHouse(50, 50);
  const wSys = createWeaponsSystem({ rng: createRng(11) });
  wSys.init({ arena: rectArena });
  const mortarBot = makeBot('pm', 'mortar', 'TEAM_BLUE', 25, 44);
  wSys.initBotWeapons(mortarBot);
  const mDef = getWeapon('MORTAR');

  // 1. Aim past north outer wall / high sky pitch in rect arena
  const pastWallArc = wSys.computeMortarArc(
    { x: 25, y: 1.55, z: 44 },
    { x: 0, y: Math.sin(1.4), z: -Math.cos(1.4) },
    mDef,
    { shooter: mortarBot, arena: rectArena, rangeMeters: 50, clampToArena: true },
  );
  assert.equal(isPointInsidePlayableArena(rectArena, pastWallArc.impactPos.x, pastWallArc.impactPos.z, 0.3), true);
  assert.equal(pastWallArc.impactPos.y, 0, 'Clamped open-floor mortar target must sit on ground, not float in sky');

  // 2. Aiming past wall with explicit far targetPos
  const clampedTarget = clampMortarTargetToArena({ x: 25, z: 44 }, { x: 25, z: -30 }, rectArena);
  assert.equal(clampedTarget.clamped, true);
  assert.equal(isPointInsidePlayableArena(rectArena, clampedTarget.x, clampedTarget.z, 0.3), true);

  // 3. Aiming from outside onto house roof (x=25, z=25 -> CEILING y=3.0)
  assert.equal(getMortarSurfaceY(rectArena, 25, 25), 3.0);
  const roofArc = wSys.computeMortarArc(
    { x: 25, y: 1.55, z: 44 },
    { x: 0, y: 0.25, z: -1 },
    mDef,
    { shooter: mortarBot, arena: rectArena, targetPos: { x: 25, y: 0, z: 25 }, clampToArena: true },
  );
  assert.equal(roofArc.impactPos.y, 3.0, 'Mortar aimed at house roof must land on roof y=3.0');
  assert.equal(roofArc.blockedByObstacle, false, 'House roof target must be hittable');

  // 4. Firing over the house from south (z=44) to floor north of house (z=12) clears roof cleanly
  const overHouseArc = wSys.computeMortarArc(
    { x: 25, y: 1.55, z: 44 },
    { x: 0, y: 0.25, z: -1 },
    mDef,
    { shooter: mortarBot, arena: rectArena, targetPos: { x: 25, y: 0, z: 12 }, clampToArena: true },
  );
  assert.equal(overHouseArc.impactPos.y, 0, 'Mortar aimed beyond house must land on floor y=0');
  assert.equal(overHouseArc.blockedByObstacle, false, 'Mortar arc should clear house roof');

  // 5. Firing from INSIDE under the roof still flags blockedByObstacle
  const insideArc = wSys.computeMortarArc(
    { x: 25, y: 1.4, z: 25 },
    { x: 0, y: 0.45, z: -1 },
    mDef,
    { shooter: mortarBot, arena: rectArena, targetPos: { x: 25, y: 0, z: 10 }, clampToArena: true },
  );
  assert.equal(insideArc.blockedByObstacle, true, 'Mortar fired from under ceiling must remain blockedByObstacle');

  // 6. Strong wind cannot push fired projectile impact outside arena
  mortarBot.isPlayerControlled = true;
  wSys.fireWeapon(mortarBot, { x: 25, y: 1.55, z: 44 }, { x: 0, y: 0.3, z: -1 }, {
    arena: rectArena,
    bots: [mortarBot],
    targetPos: { x: 25, y: 0, z: 4 },
    clampToArena: true,
    windVec: { x: -40, z: -40 },
  });
  const projs = wSys.getActiveProjectiles();
  assert.equal(projs.length, 1);
  assert.equal(isPointInsidePlayableArena(rectArena, projs[0].impactPos.x, projs[0].impactPos.z, 0.3), true);

  // 7. Hex arena perimeter & hexVoidMask clamping
  arenaRegistry.init();
  const hexArena = arenaRegistry.getArena('hex_fortress', { seed: 42 });
  wSys.setArena(hexArena);
  const hexCornerArc = wSys.computeMortarArc(
    { x: hexArena.startZone.cx, y: 1.55, z: hexArena.startZone.cz },
    { x: -1, y: 0.85, z: -1 },
    mDef,
    { shooter: mortarBot, arena: hexArena, rangeMeters: 50, clampToArena: true },
  );
  assert.equal(isPointInsidePlayableArena(hexArena, hexCornerArc.impactPos.x, hexCornerArc.impactPos.z, 0.3), true);
  assert.notEqual(
    hexArena.hexVoidMask?.[Math.floor(hexCornerArc.impactPos.z)]?.[Math.floor(hexCornerArc.impactPos.x)],
    1,
    'Hex mortar target must never fall inside hexVoidMask',
  );
  assert.ok(hexCornerArc.impactPos.y === 0 || hexCornerArc.impactPos.y === 3.0);
});

test('v1.9-p2a #24: auto-reload triggers for player and all AI bots (incl. scout), manual [R] and EMERGENCY_PISTOL remain intact', () => {
  const bus = createEventBus();
  const audioEvents = [];
  bus.on(CORE_EVENTS.AUDIO_PLAY, (a) => audioEvents.push(a.key));
  const arena = makeRectArenaWithHouse(50, 50);
  const wSys = createWeaponsSystem({ bus, rng: createRng(17) });
  const items = createItemsSystem({ bus });
  items.init({ arena });
  wSys.init({ arena, itemsSystem: items });

  // 1. Player empties SMG / PISTOL / BURST_RIFLE / SNIPER_RIFLE / MORTAR -> immediate auto-reload & refill
  for (const wId of ['SMG', 'PISTOL', 'BURST_RIFLE', 'SNIPER_RIFLE', 'MORTAR']) {
    const def = getWeapon(wId);
    const player = makeBot(`p_${wId}`, 'hunter', 'TEAM_BLUE', 10, 10, { isPlayerControlled: true });
    wSys.initBotWeapons(player, [wId]);
    player.weaponStates[wId].mag = 1;
    player.weaponStates[wId].reserve = def.magSize;
    audioEvents.length = 0;
    const res = wSys.fireWeapon(player, { x: 10, y: 1.4, z: 10 }, { x: 0, y: 0, z: -1 }, { bots: [player] });
    assert.equal(res.fired, true, `${wId} final shot should fire`);
    assert.equal(player.weaponStates[wId].mag, 0);
    assert.equal(player.weaponStates[wId].reloadTimer, def.reloadSec, `${wId} must start auto-reload immediately`);
    assert.ok(audioEvents.includes('weapon_reload_start'), 'Player auto-reload should play reload start SFX');

    wSys.update(def.reloadSec + 0.05, { arena, bots: [player] });
    assert.equal(player.weaponStates[wId].mag, def.magSize, `${wId} should refill after reload`);
    assert.equal(player.weaponStates[wId].reserve, 0);
  }

  // 2. Manual [R] reloads partial magazine
  const manualBot = makeBot('p_man', 'scout', 'TEAM_BLUE', 10, 10, { isPlayerControlled: true });
  wSys.initBotWeapons(manualBot, ['SMG']);
  manualBot.weaponStates.SMG.mag = 10;
  manualBot.weaponStates.SMG.reserve = 60;
  assert.equal(wSys.startReload(manualBot), true);
  assert.equal(manualBot.weaponStates.SMG.reloadTimer, getWeapon('SMG').reloadSec);
  wSys.update(1.5, { arena, bots: [manualBot] });
  assert.equal(manualBot.weaponStates.SMG.mag, 30);
  assert.equal(manualBot.weaponStates.SMG.reserve, 40);

  // 3. AI bots (incl. scout SMG & PISTOL, hunter, aegis, ghost, siege_tank) auto-reload via updateBotWeapons even without enemy LOS
  const aiSpecs = [
    ['scout_smg', 'scout', 'SMG'],
    ['scout_pistol', 'scout', 'PISTOL'],
    ['hunter_br', 'hunter', 'BURST_RIFLE'],
    ['aegis_smg', 'aegis', 'SMG'],
    ['ghost_sr', 'ghost', 'SNIPER_RIFLE'],
    ['tank_cn', 'siege_tank', 'TANK_CANNON'],
  ];
  audioEvents.length = 0;
  for (const [id, cid, wId] of aiSpecs) {
    const aiBot = makeBot(id, cid, 'TEAM_BLUE', 10, 10, { isPlayerControlled: false });
    wSys.initBotWeapons(aiBot, [wId]);
    aiBot.weaponStates[wId].mag = 0;
    aiBot.weaponStates[wId].reserve = getWeapon(wId).magSize;
    aiBot.weaponStates[wId].reloadTimer = 0;

    wSys.update(0.05, { arena, bots: [aiBot] });
    assert.ok(aiBot.weaponStates[wId].reloadTimer > 0, `${id} (${wId}) must auto-reload automatically`);

    wSys.update(getWeapon(wId).reloadSec + 0.05, { arena, bots: [aiBot] });
    assert.equal(aiBot.weaponStates[wId].mag, getWeapon(wId).magSize, `${id} (${wId}) mag must be refilled`);
  }
  assert.equal(audioEvents.includes('weapon_reload_start'), false, 'AI auto-reload must not spam player reload SFX');

  // 4. AI scout fires in botManager and auto-reloads without wasting extra aiFireCd after reload
  const bm = createBotManager({ bus, rng: createRng(21) });
  bm.init({ arena, weaponsSystem: wSys });
  const scout = makeBot('bm_scout', 'scout', 'TEAM_BLUE', 20, 40, { aiFireCd: 0 });
  const enemy = makeBot('bm_red', 'hunter', 'TEAM_RED', 20, 34);
  wSys.initBotWeapons(scout, ['SMG']);
  wSys.initBotWeapons(enemy);
  scout.weaponStates.SMG.mag = 0;
  scout.weaponStates.SMG.reserve = 30;
  bm.update(0.25, { arena, bots: [scout, enemy], weaponsSystem: wSys });
  assert.ok(scout.weaponStates.SMG.reloadTimer > 0, 'botManager must start reload for empty AI scout with reserve');
  assert.equal(scout.aiFireCd, 0, 'botManager must keep aiFireCd ready while reloading');

  // 5. Empty mag + 0 reserve still falls back to EMERGENCY_PISTOL
  const dryBot = makeBot('dry_scout', 'scout', 'TEAM_BLUE', 10, 10, { isPlayerControlled: true });
  wSys.initBotWeapons(dryBot, ['SMG']);
  dryBot.weaponStates.SMG.mag = 0;
  dryBot.weaponStates.SMG.reserve = 0;
  const dryRes = wSys.fireWeapon(dryBot, { x: 10, y: 1.4, z: 10 }, { x: 0, y: 0, z: -1 }, { bots: [dryBot] });
  assert.equal(dryRes.weaponId, 'EMERGENCY_PISTOL');
  assert.equal(dryRes.isFallback, true);

  // 6. Resupply from empty (Mule/AMMO_BOX) clears fallback and allows ammo usage
  items.applyItemToBot(dryBot, 'AMMO_BOX');
  assert.equal(dryBot.usingEmergencyPistol, false);
  assert.ok(dryBot.weaponStates.SMG.mag > 0);
});
