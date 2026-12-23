import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import { CHIP_IDS, OVERCLOCK_SYNERGIES } from '../src/config/balanceConfig.js';
import {
  analyzeChipStack,
  BATTLEPLAN_TEMPLATES,
  battleplanChoreographer,
  CHIP_ERROR_BADGES,
  CHIP_ICON_PATHS,
  chipEditor,
  computeGhostPath6s,
  detectActiveOverclock,
  getChipIconSvg,
  getChipParamDefs,
  hasClusterCycle,
} from '../src/ui/chipEditor.js';

test('chips-sprite.svg and getChipIconSvg provide 62 unique crisp vector icons for all CHIP_IDS', () => {
  assert.equal(CHIP_IDS.length, 62);
  const spritePath = path.resolve(process.cwd(), 'public/icons/chips-sprite.svg');
  const spriteXml = fs.readFileSync(spritePath, 'utf8');

  // Preserve existing category & emblem symbols
  for (const sym of ['sensor', 'aktion', 'bedingung', 'funk', 'fehler', 'overclock', 'ace', 'blitz', 'totenkopf', 'zahnrad', 'schild', 'maulwurf', 'adler', 'stern', 'fadenkreuz']) {
    assert.ok(spriteXml.includes(`<symbol id="${sym}"`), `Missing legacy symbol ${sym}`);
  }

  const seenSvgPaths = new Set();
  const seenSpriteBodies = new Set();
  for (const id of CHIP_IDS) {
    assert.ok(CHIP_ICON_PATHS[id], `Missing CHIP_ICON_PATHS entry for ${id}`);
    assert.ok(!seenSvgPaths.has(CHIP_ICON_PATHS[id]), `Duplicate icon path for ${id}`);
    seenSvgPaths.add(CHIP_ICON_PATHS[id]);

    const svg = getChipIconSvg(id, { size: 20 });
    assert.ok(svg.startsWith('<svg ') && svg.includes('viewBox="0 0 24 24"') && svg.includes('stroke="currentColor"'), `Invalid SVG markup for ${id}`);

    const re = new RegExp(`<symbol id="${id}"[^>]*>([\\s\\S]*?)</symbol>`);
    const m = spriteXml.match(re);
    assert.ok(m, `Missing <symbol id="${id}"> in public/icons/chips-sprite.svg`);
    const body = m[1].trim();
    assert.ok(!seenSpriteBodies.has(body), `Duplicate sprite geometry for ${id}`);
    seenSpriteBodies.add(body);
  }
});

test('detectActiveOverclock detects all 4 OVERCLOCK_SYNERGIES including condition chips in slot.conditions', () => {
  const synergies = OVERCLOCK_SYNERGIES.synergies;
  assert.ok(synergies.ghost && synergies.engi && synergies.hunter && synergies.mole_sapper);

  // Hunter: S_COVER + C_IN_COVER + A_PEEK (condition attached to A_PEEK)
  const hunterRes = detectActiveOverclock([
    { chipId: 'S_COVER', conditions: [] },
    { chipId: 'A_PEEK', conditions: ['C_IN_COVER'] },
  ], { chassisId: 'hunter' });
  assert.ok(hunterRes.some((r) => r.key === 'hunter' && r.matchesChassis === true));

  // Ghost: S_OPTIMAL_RANGE + C_TARGET_MARKED + A_FIRE
  const ghostRes = detectActiveOverclock([
    { chipId: 'S_OPTIMAL_RANGE', conditions: [] },
    { chipId: 'A_FIRE', conditions: ['C_TARGET_MARKED'] },
  ], { chassisId: 'ghost' });
  assert.ok(ghostRes.some((r) => r.key === 'ghost' && r.matchesChassis === true));

  // Engi: S_ALLY + C_SHIELD_ACTIVE + A_HEAL
  const engiRes = detectActiveOverclock([
    { chipId: 'S_ALLY', conditions: [] },
    { chipId: 'A_HEAL', conditions: ['C_SHIELD_ACTIVE'] },
  ], { chassisId: 'engi' });
  assert.ok(engiRes.some((r) => r.key === 'engi' && r.matchesChassis === true));

  // Mole Sapper: A_BURROW + A_PLANT_C4
  const moleRes = detectActiveOverclock([
    { chipId: 'A_BURROW', conditions: [] },
    { chipId: 'A_PLANT_C4', conditions: [] },
  ], { chassisId: 'mole_sapper' });
  assert.ok(moleRes.some((r) => r.key === 'mole_sapper' && r.matchesChassis === true));
});

test('getChipParamDefs exposes only stepper/select controls and analyzeChipStack flags contradictions', () => {
  for (const id of CHIP_IDS) {
    const defs = getChipParamDefs(id);
    for (const d of defs) {
      assert.ok(d.type === 'stepper' || d.type === 'select', `Invalid control type ${d.type} for ${id}`);
    }
  }
  const radarDefs = getChipParamDefs('S_RADAR');
  assert.ok(radarDefs.some((d) => d.key === 'rangeM' && d.type === 'stepper'));
  assert.ok(radarDefs.some((d) => d.key === 'filter' && d.type === 'select'));

  const diag = analyzeChipStack([
    { chipId: 'A_FIRE', conditions: ['C_NO_LOS', 'C_HAS_LOS'] },
    { chipId: 'A_MOVE', conditions: ['C_ENEMY_NEAR', 'C_NO_ENEMY'] },
  ], { veteranStars: 0 });
  assert.ok(diag.get(0).includes(CHIP_ERROR_BADGES.COND_NEVER_TRUE));
  assert.ok(diag.get(1).includes(CHIP_ERROR_BADGES.COND_NEVER_TRUE));
});

test('battleplanChoreographer satisfies Module Contract, templates, cycle blocker, 2D-BFS 6.0s ghost path & JSON export', () => {
  for (const fn of ['init', 'update', 'exportState', 'importState', 'dispose']) {
    assert.equal(typeof battleplanChoreographer[fn], 'function');
  }
  for (const fn of ['init', 'update', 'exportState', 'importState', 'dispose']) {
    assert.equal(typeof chipEditor[fn], 'function');
  }

  battleplanChoreographer.init({});
  const st = battleplanChoreographer.exportState();
  assert.equal(st.initialized, true);
  assert.equal(st.clusterCount, 3);

  // Templates
  assert.deepEqual(Object.keys(BATTLEPLAN_TEMPLATES), ['Speerspitze', 'Geist-Flanke', 'Feuerschutz', 'Pendel-Logistik']);
  assert.equal(battleplanChoreographer.applyTemplate('BRAVO', 'Pendel-Logistik'), true);
  const bravo = battleplanChoreographer.getClusters().find((c) => c.id === 'BRAVO');
  assert.equal(bravo.pendulumMode, true);
  assert.equal(bravo.formationRotation, 180);

  // Cycle blocker (default links form a valid DAG; adding CHARLIE->ALPHA must be blocked)
  assert.equal(hasClusterCycle(battleplanChoreographer.getLinks()), false);
  assert.equal(battleplanChoreographer.addLink({ from: 'CHARLIE', to: 'ALPHA', type: 'TRIGGER' }).ok, false);
  assert.equal(hasClusterCycle([{ from: 'A', to: 'B' }, { from: 'B', to: 'C' }], { from: 'C', to: 'A' }), true);
  assert.equal(hasClusterCycle([{ fromId: 'A', toId: 'B' }], { fromId: 'B', toId: 'C' }), false);

  // 2D-BFS 6.0s ghost path avoids walls
  const obstacles = [
    { x: 3, z: 4, type: 'HIGH_WALL' },
    { x: 4, z: 4, type: 'BREACH_WALL' },
  ];
  const path = computeGhostPath6s({ x: 3.5, z: 6.5, initialHeading: 0 }, obstacles, 8);
  assert.ok(path.length >= 2, 'BFS ghost path should contain multiple waypoints');
  assert.equal(path[0].t, 0);
  assert.equal(path[path.length - 1].t, 6);
  for (const pt of path) {
    const hitsWall = obstacles.some((o) => Math.floor(pt.x) === o.x && Math.floor(pt.z) === o.z);
    assert.equal(hitsWall, false, `Ghost path waypoint (${pt.x}, ${pt.z}) should not walk through wall`);
  }

  // Export JSON
  const json = battleplanChoreographer.exportBattleplanJson();
  const parsed = JSON.parse(json);
  assert.equal(parsed.schema, 'tactical_warfare.battleplan.v1.4');
  assert.ok(Array.isArray(parsed.clusters) && parsed.clusters.length === 3);
  assert.ok(Array.isArray(parsed.clusterLinks));

  battleplanChoreographer.importState(st);
  battleplanChoreographer.dispose();
});
