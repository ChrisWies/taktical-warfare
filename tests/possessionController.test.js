import assert from 'node:assert/strict';
import test from 'node:test';

import { CHASSIS_STATS, UPLINK_COOLDOWN_SEC } from '../src/config/balanceConfig.js';
import * as itemsModule from '../src/gameplay/items.js';
import * as playerControllerModule from '../src/gameplay/playerController.js';
import * as possessionModule from '../src/gameplay/possession.js';
import { createPossessionController } from '../src/gameplay/possession.js';
import * as weaponsModule from '../src/gameplay/weapons.js';
import * as combatHudModule from '../src/ui/combatHud.js';
import * as arenaRegistryModule from '../src/world/arenaRegistry.js';
import * as mazeGeneratorModule from '../src/world/mazeGenerator.js';
import * as textureAtlasModule from '../src/world/textureAtlas.js';
import * as worldRendererModule from '../src/world/worldRenderer.js';

function makeBot(id, chassisId, team, ownerSlot, x, z) {
  const stats = CHASSIS_STATS[chassisId] ?? CHASSIS_STATS.hunter;
  return {
    id,
    name: id,
    chassisId,
    team,
    ownerSlot,
    x,
    y: 0,
    z,
    yaw: 0,
    radius: stats.radius,
    hp: stats.hp,
    maxHp: stats.hp,
    markedTimer: 0,
    uplinkBoosterTimer: 0,
    simTime: 0,
    lastHitAt: -10,
    weaponStates: { PISTOL: { id: 'PISTOL', mag: 15, reserve: 60 } },
  };
}

test('6-slot PossessionController enforces ownership, radio range, 1.5s/2.5s/1.0s/0.5s timing, and Hit-Cancel', () => {
  const pc = createPossessionController();
  const blue1 = makeBot('b1', 'scout', 'TEAM_BLUE', 0, 10, 10);
  const blue2 = makeBot('b2', 'hunter', 'TEAM_BLUE', 0, 22, 10); // 12m away (<20m)
  const blueFar = makeBot('bfar', 'aegis', 'TEAM_BLUE', 0, 42, 10); // 32m away (>20m, no LOS stub)
  const slot1Bot = makeBot('s1', 'scout', 'TEAM_BLUE', 1, 12, 10); // same team, different ownerSlot!
  const red1 = makeBot('r1', 'hunter', 'TEAM_RED', 2, 14, 10);

  pc.init({ bots: [blue1, blue2, blueFar, slot1Bot, red1], aiEnabled: false });
  assert.equal(pc.switchTo('b1', 0, { instant: true }).ok, true);
  assert.equal(pc.switchTo('s1', 0).reason, 'not_owned_by_slot');
  assert.equal(pc.switchTo('r1', 0).reason, 'not_owned_by_slot');
  assert.equal(pc.switchTo('bfar', 0).reason, 'out_of_range_no_los');

  // Spotter drone expands radio range to 40m
  const drone = makeBot('d1', 'spotter_drone', 'TEAM_BLUE', 0, 11, 10);
  pc.setBots([blue1, blue2, blueFar, slot1Bot, red1, drone]);
  assert.equal(pc.getRadioRange(0), 40);
  assert.equal(pc.switchTo('bfar', 0).ok, true);

  // Normal uplink duration = 1.5s
  const startNorm = pc.switchTo('b2', 0);
  assert.equal(startNorm.duration, 1.5);
  // Instant Hit-Cancel on DMG > 0
  assert.equal(pc.onActiveBotDamaged(0, 5), true);
  assert.equal(pc.getSlotState(0).phase, 'ACTIVE');
  assert.equal(pc.getActive(0).id, 'b1');

  // Under fire (hit within 2.0s) -> 2.5s
  const startFire = pc.switchTo('b2', 0);
  assert.equal(startFire.duration, 2.5);
  assert.equal(startFire.underFire, true);
  pc.update(2.6);
  assert.equal(pc.getActive(0).id, 'b2');

  // Advance past post-switch UPLINK_COOLDOWN_SEC before next manual switch
  pc.update(UPLINK_COOLDOWN_SEC + 0.1);

  // FORWARD_RELAY held -> 1.0s
  pc.setForwardRelayHeld('TEAM_BLUE', true);
  assert.equal(pc.switchTo('b1', 0).duration, 1.0);
  pc.setForwardRelayHeld('TEAM_BLUE', false);

  // UPLINK_BOOSTER active -> 0.5s
  pc.getActive(0).uplinkBoosterTimer = 10.0;
  assert.equal(pc.switchTo('b1', 0).duration, 0.5);
  pc.dispose();
});

test('onBotDeath triggers Last-Stand 12m F_MARK, 0.8s Eject, 1.0s Re-Boot, and last-unit defeat', () => {
  const pc = createPossessionController();
  const b1 = makeBot('b1', 'scout', 'TEAM_BLUE', 0, 10, 10);
  const b2 = makeBot('b2', 'hunter', 'TEAM_BLUE', 0, 14, 10);
  const enemyNear = makeBot('eNear', 'hunter', 'TEAM_RED', 2, 18, 10); // 8m
  const enemyFar = makeBot('eFar', 'hunter', 'TEAM_RED', 2, 30, 10); // 20m

  pc.init({ bots: [b1, b2, enemyNear, enemyFar], emergencyEject: true, aiEnabled: false });
  pc.switchTo('b1', 0, { instant: true });

  b1.hp = 0;
  const deathRes = pc.onBotDeath(b1, enemyNear);
  assert.equal(deathRes.mode, 'EJECTING');
  assert.equal(deathRes.duration, 0.8);
  assert.ok(enemyNear.markedTimer > 0, 'Enemy within 12m must be F_MARKed');
  assert.equal(enemyFar.markedTimer, 0, 'Enemy outside 12m must NOT be marked');
  pc.update(0.85);
  assert.equal(pc.getActive(0).id, 'b2');

  // Re-Boot mode test (1.0s)
  const b3 = makeBot('b3', 'aegis', 'TEAM_BLUE', 0, 16, 10);
  pc.setBots([b2, b3, enemyNear]);
  pc.setEmergencyEject(false);
  b2.hp = 0;
  const rbRes = pc.onBotDeath(b2, enemyNear);
  assert.equal(rbRes.mode, 'REBOOTING');
  assert.equal(rbRes.duration, 1.0);
  pc.selectRebootTarget(0, 0);
  assert.equal(pc.getActive(0).id, 'b3');

  // Last unit dies -> immediate defeat
  b3.hp = 0;
  const lastRes = pc.onBotDeath(b3, enemyNear);
  assert.equal(lastRes.defeated, true);
  assert.equal(pc.getSlotState(0).defeated, true);
  pc.dispose();
});

test('5 Direct Commands obey Prio-5 emergency refusal rule', () => {
  const pc = createPossessionController();
  const lead = makeBot('lead', 'scout', 'TEAM_BLUE', 0, 10, 10);
  const allyOk = makeBot('ok', 'hunter', 'TEAM_BLUE', 0, 12, 10);
  const allyEmpty = makeBot('empty', 'hunter', 'TEAM_BLUE', 0, 13, 10);
  allyEmpty.weaponStates.PISTOL.mag = 0;
  allyEmpty.weaponStates.PISTOL.reserve = 0;

  pc.init({ bots: [lead, allyOk, allyEmpty], aiEnabled: false });
  pc.switchTo('lead', 0, { instant: true });

  for (const cmd of ['WAIT', 'FOLLOW', 'COVER_ME', 'FLANK_LEFT', 'FLANK_RIGHT', 'RETREAT']) {
    const res = pc.command(cmd, {}, 0);
    assert.deepEqual(res.accepted, ['ok']);
    assert.equal(res.blocked.length, 1);
    assert.equal(res.blocked[0].botId, 'empty');
    assert.ok(res.blocked[0].message.includes('Befehl blockiert'));
  }
  assert.equal(allyOk.directCommand.type, 'RETREAT');
  pc.dispose();
});

test('All P1 runtime modules satisfy strict Module Interface Contract', () => {
  const required = ['init', 'update', 'exportState', 'importState', 'dispose'];
  const modules = [
    ['textureAtlas', textureAtlasModule],
    ['arenaRegistry', arenaRegistryModule],
    ['mazeGenerator', mazeGeneratorModule],
    ['worldRenderer', worldRendererModule],
    ['weapons', weaponsModule],
    ['items', itemsModule],
    ['possession', possessionModule],
    ['playerController', playerControllerModule],
    ['combatHud', combatHudModule],
  ];
  for (const [name, mod] of modules) {
    for (const fnName of required) {
      assert.equal(typeof mod[fnName], 'function', `${name} missing ${fnName}()`);
    }
  }
});

test('playerController.setInputSuppressed(true) blocks movement and firing until disabled', () => {
  const pc = possessionModule.createPossessionController();
  const bot = makeBot('p1', 'hunter', 'TEAM_BLUE', 0, 10, 10);
  pc.init({ bots: [bot], aiEnabled: false });
  pc.switchTo('p1', 0, { instant: true });

  const router = {
    resetCalls: 0,
    resetTransientInput() { this.resetCalls += 1; },
    getLatestFrame: () => ({ moveVec: [1, 0], fire: true, sprint: true }),
    setControlInput: () => {},
  };
  let fireCalls = 0;
  const weaponsStub = {
    fireWeapon: () => { fireCalls += 1; return { fired: true, hits: [] }; },
    resolveActiveWeaponDef: () => null,
  };
  const ctrl = playerControllerModule.createPlayerController({ router });
  ctrl.init({
    inputRouter: router,
    weaponsSystem: weaponsStub,
    possessionController: pc,
    arena: { width: 30, height: 30, grid: Array.from({ length: 30 }, () => new Array(30).fill(0)) },
    bindDomListeners: false,
  });

  ctrl.setInputSuppressed(true);
  assert.equal(ctrl.isInputSuppressed(), true);
  assert.equal(router.resetCalls, 1);
  assert.equal(ctrl.exportState().inputSuppressed, true);

  ctrl.update(0.1, { bots: [bot], allowUnlockedFire: true });
  assert.equal(bot.x, 10);
  assert.equal(bot.z, 10);
  assert.equal(fireCalls, 0);

  ctrl.setInputSuppressed(false);
  assert.equal(ctrl.isInputSuppressed(), false);
  ctrl.update(0.1, { bots: [bot], allowUnlockedFire: true });
  assert.ok(bot.x > 10, 'Bot should move again once input suppression is disabled');
  assert.equal(fireCalls, 1);

  ctrl.dispose();
  pc.dispose();
});
