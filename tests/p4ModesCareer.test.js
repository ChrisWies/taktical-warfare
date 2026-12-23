import test from 'node:test';
import assert from 'node:assert/strict';

import {
  CHASSIS_IDS,
  CHIP_IDS,
} from '../src/config/balanceConfig.js';
import { eventBus } from '../src/core/eventBus.js';
import { state } from '../src/core/state.js';
import { careerManager } from '../src/gameplay/careerManager.js';
import {
  BOOTCAMP_CAMPAIGN_10,
  CHALLENGES_CATALOG,
  HORDE_BASTION_WAVES,
  MISSIONS_CATALOG,
  evaluateMissionRank,
  modeManager,
} from '../src/gameplay/modeManager.js';

function assertContract(mod, label) {
  for (const fn of ['init', 'update', 'exportState', 'importState', 'dispose']) {
    assert.equal(typeof mod[fn], 'function', `${label} missing ${fn}()`);
  }
}

test('P4 runtime modules satisfy strict Module Interface Contract', () => {
  assertContract(modeManager, 'modeManager');
  assertContract(careerManager, 'careerManager');
});

test('P4 modeManager supports Bootcamp 10, Training Generator [0.92..1.08], 7 Missions + S/A/B/C, Horde Bastion 5 waves, Endless Survival Extract-or-Push, and 50v50 Mass Warfare', () => {
  eventBus.init();
  state.init({ eventBus });
  modeManager.init({ state, eventBus });

  assert.equal(BOOTCAMP_CAMPAIGN_10.length, 10);
  assert.equal(MISSIONS_CATALOG.length, 7);
  assert.equal(HORDE_BASTION_WAVES.length, 5);
  assert.equal(CHALLENGES_CATALOG.length, 10);

  // Bootcamp stage 10
  const bc10 = modeManager.startMode('bootcamp', { stage: 10 });
  assert.equal(bc10.mode, 'bootcamp');
  assert.equal(bc10.stage, 10);
  assert.ok(bc10.prompt.length > 0);

  // Training Generator PS matching
  const tr = modeManager.buildTrainingScenario({ focus: 'ANTI_TANK', size: 60, seed: 42, playerPower: 600 });
  assert.equal(tr.arenaSize, 60);
  assert.ok(tr.enemies.length >= 1);
  assert.ok(tr.enemyPower <= tr.targetPowerBand[1] + 250);

  // Mission rank evaluation
  assert.equal(evaluateMissionRank({ elapsedSec: 120, parTimeSec: 180, losses: 0, secondaryDone: true }), 'S');
  assert.equal(evaluateMissionRank({ elapsedSec: 200, parTimeSec: 180, losses: 1, secondaryDone: false }), 'A');
  assert.equal(evaluateMissionRank({ elapsedSec: 260, parTimeSec: 180, losses: 3, secondaryDone: false }), 'B');
  assert.equal(evaluateMissionRank({ elapsedSec: 400, parTimeSec: 180, losses: 4, secondaryDone: false }), 'C');

  // Horde Bastion 5 waves
  const hb = modeManager.startMode('horde_bastion');
  assert.equal(hb.phase, 'PREP');
  assert.equal(hb.buildPoints, 40);
  assert.equal(hb.relayHp, 900);
  modeManager.advanceWave();
  assert.equal(hb.wave, 2);
  assert.equal(hb.buildPoints, 55);

  // Endless Survival Extract-or-Push every 5 waves + Mutators
  const es = modeManager.startMode('endless_survival');
  for (let i = 0; i < 4; i += 1) modeManager.advanceWave();
  assert.equal(es.wave, 5);
  modeManager.advanceWave(); // hits wave 5 extract-or-push gate
  assert.equal(es.awaitingExtractDecision, true);
  modeManager.resolveExtractOrPush('PUSH');
  assert.equal(es.wave, 6);
  assert.ok(es.activeMutator !== null);

  // Mass Warfare 50v50
  const mw = modeManager.startMode('mass_warfare', { unitsPerSide: 50 });
  assert.equal(mw.playerChassisList.length, 50);
  assert.equal(mw.enemyChassisList.length, 50);

  const snap = modeManager.exportState();
  modeManager.dispose();
  modeManager.importState(snap);
  assert.equal(modeManager.getActiveSession().mode, 'mass_warfare');
});

test('P4 careerManager handles Tactical Contracts (3 Daily + 2 Weekly + Reroll + Claim), Ranks, Veteran Core Recovery, 12 Trophies, Blackbox, and Unit Roster Performance', () => {
  eventBus.init();
  state.init({
    eventBus,
    meta: {
      commanderProfile: { xp: 0, rankId: 1, rank: 'ROOKIE', totalWins: 0, bestSurvivalWave: 0 },
      squadState: {
        scrap: 100,
        arenaRating: 1200,
        roster: [
          { id: 'u1', name: 'Alpha-Hunter', chassisId: 'hunter', totalKills: 14, veteranRank: 2 },
        ],
        unlockedChassis: [],
        unlockedChips: [],
        unlockedSkins: [],
      },
      onboardingState: { bootcampCompleted: Array(10).fill(true).map((_, i) => i < 9), bootcampSkipped: false },
      activeContracts: { daily: [], weekly: [], lastDailyDate: '', lastWeeklyDate: '', lastRerollDate: '' },
      unlockedTrophies: [],
      battleLogChronicle: [],
      unitRosterStats: [],
    },
  });

  careerManager.init({ state, eventBus });
  const contracts = careerManager.ensureContracts();
  assert.equal(contracts.daily.length, 3);
  assert.equal(contracts.weekly.length, 2);

  // Reroll 1x free per day
  const r1 = careerManager.rerollDailyContract(contracts.daily[0].uid);
  assert.equal(r1.ok, true);
  const r2 = careerManager.rerollDailyContract(contracts.daily[1].uid);
  assert.equal(r2.ok, false);

  // Finalize Bootcamp Stage 10 win -> unlocks all 17 units & 62 chips, T_CAMPAIGN_HERO, T_FIRST_ACE, T_MASTER_CODER, Blackbox
  const summary = careerManager.finalizeMatch({
    mode: 'bootcamp',
    stage: 10,
    outcome: 'VICTORY',
    durationSec: 120,
    kills: 6,
    damageDealt: 1800,
    coresRecovered: 1,
    bossDefeated: true,
    enemyDoctrine: 'PHANTOM_ZELLE',
    overclockActive: true,
    unitStats: [
      { id: 'u1', name: 'Alpha-Hunter', chassisId: 'hunter', kills: 4, died: false, damageDealt: 1200, supportDone: 2 },
    ],
  });

  assert.equal(summary.unlockedAllTech, true);
  assert.ok(summary.scrapEarned > 0);
  assert.ok(summary.blackbox !== null);

  const meta = state.getSlice('meta');
  assert.equal(meta.squadState.unlockedChassis.length, CHASSIS_IDS.length);
  assert.equal(meta.squadState.unlockedChips.length, CHIP_IDS.length);
  assert.ok(meta.unlockedTrophies.includes('T_CAMPAIGN_HERO'));
  assert.ok(meta.unlockedTrophies.includes('T_FIRST_ACE'));
  assert.ok(meta.unlockedTrophies.includes('T_MASTER_CODER'));
  assert.equal(meta.battleLogChronicle.length, 1);

  const perf = careerManager.getUnitPerformanceList({ filter: 'ALL', sortBy: 'KILLS' });
  assert.equal(perf.length, 1);
  assert.equal(perf[0].kills, 4);

  // Claim completed daily contract
  const completedDaily = meta.activeContracts.daily.find((c) => c.completed && !c.claimed);
  assert.ok(completedDaily);
  const claimRes = careerManager.claimContract(completedDaily.uid);
  assert.equal(claimRes.ok, true);
});
