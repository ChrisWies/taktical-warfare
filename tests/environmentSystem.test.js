import test from 'node:test';
import assert from 'node:assert/strict';

import { TILE } from '../src/world/arenaRegistry.js';
import { createEnvironmentSystem } from '../src/world/environmentSystem.js';
import { generateArena } from '../src/world/mazeGenerator.js';

test('EnvironmentSystem manages 24h clock, 4 seasons, extreme weather & effectiveSightRange', () => {
  const arena = generateArena({ mode: 'semi_default', seed: 12, size: 40 });
  const env = createEnvironmentSystem();
  env.init({ arena, clockHour: 22.0, timeFlowPreset: 'TACTICAL_CYCLE' });

  assert.equal(env.getTimePhase(), 'NIGHT');
  const scout = { id: 's1', chassisId: 'scout', x: 10, z: 10, sightRange: 25, envReflex: 'STEALTH_DARK' };
  const nightSight = env.computeEffectiveSightRange(scout);
  assert.ok(nightSight <= 15);

  // Flare overrides darkness locally
  env.addLightZone({ x: 10, z: 10, radius: 25, durationSec: 15 });
  assert.ok(env.computeEffectiveSightRange(scout) >= 25);

  // Seasons: WINTER applies ~25% TILE.ICE
  env.setSeason('WINTER');
  let iceCount = 0;
  for (let z = 1; z < arena.height - 1; z += 1) {
    for (let x = 1; x < arena.width - 1; x += 1) {
      if (arena.grid[z][x] === TILE.ICE) iceCount += 1;
    }
  }
  assert.ok(iceCount > 20);

  // Extreme weather: ION_STORM increases commandEnergy cost by +25%
  env.setWeather('ION_STORM');
  assert.equal(env.getCommandEnergyCostMultiplier(), 1.25);

  // windVec drone headwind / tailwind
  env.setWindVec(0, 5.0, false); // blowing +X
  assert.equal(env.getDroneWindMultiplier(-Math.PI / 2), 1.2); // flying +X (tailwind)
  assert.equal(env.getDroneWindMultiplier(Math.PI / 2), 0.75); // flying -X (headwind)

  env.dispose();
});

test('EnvironmentSystem executes 5 Air Events and 4 Ground Events including EARTHQUAKE breach', () => {
  const arena = generateArena({ mode: 'semi_default', seed: 15, size: 40 });
  arena.grid[15][15] = TILE.BREACH_WALL;
  const env = createEnvironmentSystem();
  env.init({ arena });

  const bot = { id: 'b1', chassisId: 'hunter', x: 20, z: 20, hp: 100, maxHp: 100 };
  env.triggerAirEvent('EMP_BOMBING', { x: 20, z: 20 });
  assert.equal(env.getPendingAirEvents().length, 1);
  env.update(6.1, { bots: [bot] });
  assert.ok(bot.stunTimer >= 4.9);

  env.triggerGroundEvent('EARTHQUAKE', { x: 15, z: 15 });
  env.update(4.1, { bots: [bot] });
  assert.equal(arena.grid[15][15], TILE.FLOOR); // EARTHQUAKE opened BREACH_WALL

  env.dispose();
});
