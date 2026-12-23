import test from 'node:test';
import assert from 'node:assert/strict';

import { createBotManager } from '../src/gameplay/botManager.js';
import { createCommandPostSystem } from '../src/gameplay/commandPost.js';
import { createSapperSystem } from '../src/gameplay/sapperSystem.js';
import { createWreckSystem } from '../src/gameplay/wreckSystem.js';
import { createEnvironmentSystem } from '../src/world/environmentSystem.js';

test('CommandPost manages commandEnergy, relay latency, TAB visor actions, Sketch-Pen & Ceasefire', () => {
  const cp = createCommandPostSystem();
  cp.init();
  assert.equal(cp.getCommandEnergy(), 100);
  assert.equal(cp.getCommandLatencySec(), 0);

  // Relay <50% HP causes 1.5s command latency
  cp.applyRelayDamage(350);
  assert.equal(cp.getCommandLatencySec(), 1.5);

  const bot = { id: 'b1', x: 10, z: 10 };
  const ov = cp.injectLiveChipOverride(bot, 'A_FLANK');
  assert.equal(ov.ok, true);
  assert.equal(ov.delayedSec, 1.5);
  assert.equal(bot.overrideChipSlot, undefined); // delayed until 1.5s elapses

  cp.update(1.6);
  assert.equal(bot.overrideChipSlot.chipId, 'A_FLANK');

  // Sketch-pen alliance isolation & 20-point cap
  const pts = Array.from({ length: 25 }, (_, i) => ({ x: i, z: i }));
  const stroke = cp.addSketchStroke(pts, 'TEAM_BLUE');
  assert.equal(stroke.points.length, 20);
  assert.equal(cp.getSketchStrokesForTeam('TEAM_BLUE').length, 1);
  assert.equal(cp.getSketchStrokesForTeam('TEAM_RED').length, 0);

  // Tactical Ceasefire (2 quotas, freeze + 5s resume countdown)
  const cf = cp.requestCeasefire('TEAM_BLUE', 'Commander');
  assert.equal(cf.ok, true);
  assert.equal(cf.remainingQuota, 1);
  assert.equal(cp.isSimulationFrozen(), true);

  cp.readyToResumeCeasefire();
  cp.update(5.1);
  assert.equal(cp.isSimulationFrozen(), false);

  cp.dispose();
});

test('All 5 P2 runtime modules satisfy strict Module Interface Contract', () => {
  const modules = [
    createEnvironmentSystem(),
    createWreckSystem(),
    createSapperSystem(),
    createBotManager(),
    createCommandPostSystem(),
  ];
  for (const mod of modules) {
    for (const fn of ['init', 'update', 'exportState', 'importState', 'dispose']) {
      assert.equal(typeof mod[fn], 'function');
    }
    mod.init();
    mod.update(0.016);
    const snap = mod.exportState();
    assert.equal(typeof snap, 'object');
    mod.importState(snap);
    mod.dispose();
  }
});
