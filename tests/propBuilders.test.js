import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

import {
  buildAutoTurret,
  buildDomeShield,
  buildEmpPylon,
  buildFlareOrb,
  buildForwardRelay,
  buildGroundSurgeRing,
  buildHangarScene,
  buildHeadlightCone,
  buildJammerProp,
  buildMine,
  buildSensorPylon,
  buildTilePrototypeGeometries,
  buildTowCable,
  buildWreckModel,
  createWeatherParticlePool,
  disposePropGroup,
  MINE_TYPES,
  propBuilders,
  triggerDomeImpactSpark,
  TROPHY_PEDESTAL_COUNT,
  updateGroundSurgeRing,
  updateTowCable,
} from '../src/world/models/propBuilders.js';
import { textureAtlas } from '../src/world/textureAtlas.js';
import { worldRenderer } from '../src/world/worldRenderer.js';
import { TILE } from '../src/world/arenaRegistry.js';

test('propBuilders satisfies Module Interface Contract and builds all props, mines, and VFX', () => {
  for (const fn of ['init', 'update', 'exportState', 'importState', 'dispose']) {
    assert.equal(typeof propBuilders[fn], 'function');
  }
  propBuilders.init({ preset: 'standard' });
  textureAtlas.init({ preset: 'standard' });

  const tileGeos = buildTilePrototypeGeometries(textureAtlas);
  for (const key of ['floor', 'wall', 'breachWall', 'lowWall', 'sill', 'windowPane', 'embrasure', 'crate', 'bush', 'mud', 'ice', 'gate', 'switchBox']) {
    assert.ok(tileGeos[key] instanceof THREE.BufferGeometry, `Missing tile geometry ${key}`);
    tileGeos[key].dispose();
  }

  // Dome Shield + impact spark
  const dome = buildDomeShield({ team: 'TEAM_BLUE', isAlly: true });
  assert.ok(dome.userData.domeMesh);
  assert.equal(dome.userData.impactMesh.visible, false);
  triggerDomeImpactSpark(dome, { x: 4, y: 1, z: 0 });
  assert.equal(dome.userData.impactMesh.visible, true);
  disposePropGroup(dome);

  // Jammer, Relay, Neutral objects
  for (const prop of [
    buildJammerProp(),
    buildForwardRelay({ team: 'TEAM_RED' }),
    buildAutoTurret({ team: 'TEAM_GOLD' }),
    buildEmpPylon(),
    buildSensorPylon({ isSeismicThumper: false }),
    buildSensorPylon({ isSeismicThumper: true }),
    buildWreckModel({ isLarge: true }),
    buildHeadlightCone(),
    buildFlareOrb(),
  ]) {
    assert.ok(prop instanceof THREE.Group);
    disposePropGroup(prop);
  }

  // All 6 mine types
  assert.equal(MINE_TYPES.length, 6);
  for (const mineType of MINE_TYPES) {
    const mine = buildMine(mineType);
    assert.ok(mine.userData.led);
    disposePropGroup(mine);
  }

  // TOW_CABLE catenary
  const cable = buildTowCable();
  updateTowCable(cable, { x: 0, y: 0, z: 0 }, { x: 6, y: 0, z: 0 });
  assert.equal(cable.userData.clampB.position.x, 6);
  disposePropGroup(cable);

  // GROUND_SURGE EMP ring (0 -> 45m)
  const surge = buildGroundSurgeRing();
  updateGroundSurgeRing(surge, 22.5);
  assert.equal(surge.userData.radius, 22.5);
  disposePropGroup(surge);

  // Weather particle pool
  const weather = createWeatherParticlePool('standard');
  assert.ok(weather.mesh instanceof THREE.InstancedMesh);
  assert.ok(weather.count > 0);
  weather.dispose();
});

test('buildHangarScene constructs squad platform, cranes, and 12 TROPHY_CABINET pedestals', () => {
  const hangar = buildHangarScene({ unlockedTrophies: 5, presetId: 'standard' });
  const cabinet = hangar.getObjectByName('TROPHY_CABINET');
  assert.ok(cabinet);
  for (let i = 1; i <= TROPHY_PEDESTAL_COUNT; i += 1) {
    assert.ok(cabinet.getObjectByName(`trophy_holo_${i}`), `Missing trophy_holo_${i}`);
  }
  assert.equal(hangar.userData.childUnits.length, 4);
  disposePropGroup(hangar);
});

test('worldRenderer renders BREACH_WALL, JAMMER, DOME_SHIELD, TOW_CABLE, Weather, Ground Surge, and Hangar', () => {
  textureAtlas.init({ preset: 'standard' });
  worldRenderer.init({ preset: 'standard', atlas: textureAtlas });

  const grid = Array.from({ length: 8 }, () => Array(8).fill(TILE.FLOOR));
  grid[2][2] = TILE.BREACH_WALL;
  grid[3][3] = TILE.JAMMER;
  grid[4][4] = TILE.BUSH;
  grid[5][5] = TILE.ICE;
  grid[6][6] = TILE.GATE;

  worldRenderer.loadArena({ id: 'prop_test', width: 8, height: 8, grid });
  worldRenderer.setSceneEntities({
    domes: [{ id: 'd1', x: 4, y: 0, z: 4, radius: 4.0, team: 'TEAM_BLUE', active: true }],
    towCables: [{ from: { x: 1, y: 0, z: 1 }, to: { x: 3, y: 0, z: 2 } }],
    localTeam: 'TEAM_BLUE',
  });
  worldRenderer.triggerDomeImpact('d1', { x: 8, y: 1, z: 4 });
  worldRenderer.triggerGroundSurge(4, 4);
  worldRenderer.setWeatherEffect('RAIN');
  worldRenderer.update(0.05);

  const propsGroup = worldRenderer.getScene().getObjectByName('tw_props');
  assert.ok(propsGroup.children.length >= 4);

  worldRenderer.setHangarMode(true, { unlockedTrophies: 4 });
  assert.ok(worldRenderer.getScene().getObjectByName('tw_hangar_scene'));
  worldRenderer.setHangarMode(false);
  assert.equal(worldRenderer.getScene().getObjectByName('tw_hangar_scene'), undefined);

  worldRenderer.dispose();
});
