import assert from 'node:assert/strict';
import test from 'node:test';

import { CHASSIS_STATS } from '../src/config/balanceConfig.js';
import { createItemsSystem, P1_BASIS_ITEMS } from '../src/gameplay/items.js';
import { createWeaponsSystem, P1_BASIS_WEAPONS } from '../src/gameplay/weapons.js';
import { TILE } from '../src/world/arenaRegistry.js';

function makeGrid(w, h, fill = TILE.FLOOR) {
  const grid = Array.from({ length: h }, () => new Uint8Array(w).fill(fill));
  for (let x = 0; x < w; x += 1) {
    grid[0][x] = TILE.WALL;
    grid[h - 1][x] = TILE.WALL;
  }
  for (let z = 0; z < h; z += 1) {
    grid[z][0] = TILE.WALL;
    grid[z][w - 1] = TILE.WALL;
  }
  return { id: 'test', width: w, height: h, grid };
}

function makeBot(id, chassisId, team, x, z, yaw = 0, weaponId = 'PISTOL') {
  const stats = CHASSIS_STATS[chassisId];
  return {
    id,
    name: id,
    chassisId,
    team,
    ownerSlot: team === 'TEAM_BLUE' ? 0 : 2,
    x,
    y: 0,
    z,
    yaw,
    radius: stats.radius,
    hp: stats.hp,
    maxHp: stats.hp,
    shieldHits: 0,
    aegisShieldActive: chassisId === 'aegis',
    fragCount: 1,
    activeWeaponId: weaponId,
  };
}

test('P1 weapons registry covers 7 basis weapons and distance/cone prefilter culls >85%', () => {
  assert.deepEqual(P1_BASIS_WEAPONS, ['CLUB', 'PISTOL', 'SMG', 'BURST_RIFLE', 'MG', 'LASER', 'RAILGUN']);

  const wSys = createWeaponsSystem();
  const arena = makeGrid(60, 60);
  wSys.init({ arena });

  const candidates = [];
  for (let i = 0; i < 40; i += 1) {
    // 38 bots behind or far out of range
    candidates.push(makeBot(`far_${i}`, 'hunter', 'TEAM_RED', 10 + (i % 8) * 5, 50));
  }
  candidates.push(makeBot('target_front', 'hunter', 'TEAM_RED', 10.5, 8.5));

  const passed = wSys.prefilterTargets(
    { x: 10.5, y: 1.4, z: 16.5 },
    { x: 0, y: 0, z: -1 },
    candidates,
    20,
    Math.cos(0.45),
  );
  assert.equal(passed.length, 1);
  assert.equal(passed[0].id, 'target_front');
  assert.ok(wSys.getPrefilterSavingsPct() > 85, `Expected >85% savings, got ${wSys.getPrefilterSavingsPct()}%`);
  wSys.dispose();
});

test('Voxel-DDA distinguishes LOS vs projectile across WALL, LOW_WALL, WINDOW->SILL, CRATE, COLUMN_SPAWN->RESUPPLY', () => {
  const arena = makeGrid(20, 20);
  arena.grid[10][10] = TILE.LOW_WALL;
  arena.grid[8][10] = TILE.WINDOW;
  arena.grid[6][10] = TILE.CRATE;
  arena.grid[4][10] = TILE.COLUMN_SPAWN;

  const items = createItemsSystem();
  items.init({ arena });
  const wSys = createWeaponsSystem();
  wSys.init({ arena, itemsSystem: items });

  const shooter = makeBot('s', 'hunter', 'TEAM_BLUE', 10.5, 14.5, 0, 'CLUB');
  wSys.initBotWeapons(shooter, ['CLUB', 'PISTOL', 'SHOTGUN']);

  // LOW_WALL: LOS passes, projectile stops
  assert.equal(wSys.checkLineOfSight({ x: 10.5, y: 1.4, z: 12.5 }, { x: 10.5, y: 1.4, z: 9.5 }), true);
  const lwHit = wSys.castVoxelDDA({ x: 10.5, y: 0.7, z: 12.5 }, { x: 0, y: 0, z: -1 }, 10, { mode: 'projectile' });
  assert.equal(lwHit.hit, true);
  assert.equal(lwHit.tile, TILE.LOW_WALL);

  // SHOTGUN destroys LOW_WALL -> FLOOR
  wSys.ensureBotWeapon(shooter, 'SHOTGUN');
  wSys.fireWeapon(shooter, { x: 10.5, y: 0.7, z: 12.5 }, { x: 0, y: 0, z: -1 }, { spreadOverride: 0 });
  assert.equal(arena.grid[10][10], TILE.FLOOR);

  // Ensure WINDOW is intact before testing 1st-shot shatter (shotgun follow-up pellets can shatter windows behind cover!)
  arena.grid[8][10] = TILE.WINDOW;
  // WINDOW blocks LOS & 1st shot, shatters to SILL
  assert.equal(wSys.checkLineOfSight({ x: 10.5, y: 1.4, z: 9.5 }, { x: 10.5, y: 1.4, z: 7.5 }), false);
  wSys.ensureBotWeapon(shooter, 'PISTOL');
  wSys.fireWeapon(shooter, { x: 10.5, y: 1.4, z: 9.5 }, { x: 0, y: 0, z: -1 }, { spreadOverride: 0 });
  assert.equal(arena.grid[8][10], TILE.SILL);
  // After shatter, standing LOS & projectiles pass freely through SILL
  assert.equal(wSys.checkLineOfSight({ x: 10.5, y: 1.4, z: 9.5 }, { x: 10.5, y: 1.4, z: 7.5 }), true);
  const sillProj = wSys.castVoxelDDA({ x: 10.5, y: 1.4, z: 9.5 }, { x: 0, y: 0, z: -1 }, 1.9, { mode: 'projectile' });
  assert.equal(sillProj.hit, false);

  // CRATE broken instantly by CLUB + spawns loot
  wSys.ensureBotWeapon(shooter, 'CLUB');
  wSys.fireWeapon(shooter, { x: 10.5, y: 0.8, z: 7.5 }, { x: 0, y: 0, z: -1 }, { spreadOverride: 0 });
  assert.equal(arena.grid[6][10], TILE.FLOOR);
  assert.ok(items.getDrops().length >= 1, 'Breaking CRATE must spawn loot');

  // COLUMN_SPAWN destroyed by high-damage hits -> RESUPPLY
  wSys.ensureBotWeapon(shooter, 'RAILGUN');
  shooter.infAmmo = true;
  wSys.fireWeapon(shooter, { x: 10.5, y: 1.2, z: 5.5 }, { x: 0, y: 0, z: -1 }, { spreadOverride: 0 });
  shooter.weaponStates.RAILGUN.cooldown = 0;
  wSys.fireWeapon(shooter, { x: 10.5, y: 1.2, z: 5.5 }, { x: 0, y: 0, z: -1 }, { spreadOverride: 0 });
  assert.equal(arena.grid[4][10], TILE.RESUPPLY);

  wSys.dispose();
  items.dispose();
});

test('LASER supports 3x Ricochet preview and Self-Hit on bounces >= 1', () => {
  const arena = makeGrid(12, 12);
  const wSys = createWeaponsSystem();
  wSys.init({ arena });

  const shooter = makeBot('laser_bot', 'hunter', 'TEAM_BLUE', 5.5, 5.5, 0, 'LASER');
  wSys.initBotWeapons(shooter, ['LASER']);
  shooter.shieldHits = 0;

  // Preview reflects straight back off North wall (bounces = 3)
  const preview = wSys.computeRicochetPath({ x: 5.5, y: 1.4, z: 5.5 }, { x: 0, y: 0, z: -1 }, 40, 3);
  assert.equal(preview.segments.length, 4); // initial + 3 bounces

  const startHp = shooter.hp;
  const res = wSys.fireWeapon(shooter, { x: 5.5, y: 1.4, z: 5.5 }, { x: 0, y: 0, z: -1 }, {
    bots: [shooter],
    spreadOverride: 0,
  });
  assert.equal(res.fired, true);
  assert.ok(shooter.hp < startHp, 'Laser bounce >= 1 must trigger self-hit');
  assert.ok(res.hits.some((h) => h.selfHit === true));
  wSys.dispose();
});

test('RAILGUN pierces DOME_SHIELD (50% DMG, 0 mesh raycasts) and multiple bots; Aegis deflects 110° front', () => {
  const arena = makeGrid(30, 30);
  const wSys = createWeaponsSystem();
  wSys.init({ arena });

  const shooter = makeBot('rail_bot', 'hunter', 'TEAM_BLUE', 15.5, 22.5, 0, 'RAILGUN');
  wSys.initBotWeapons(shooter, ['RAILGUN', 'PISTOL']);
  const victim1 = makeBot('v1', 'hunter', 'TEAM_RED', 15.5, 13.5, Math.PI);
  const victim2 = makeBot('v2', 'hunter', 'TEAM_RED', 15.5, 9.5, Math.PI);
  const dome = { x: 15.5, y: 0, z: 16.5, radius: 4.0, team: 'TEAM_RED', active: true };

  // PISTOL blocked by DOME_SHIELD
  wSys.ensureBotWeapon(shooter, 'PISTOL');
  wSys.fireWeapon(shooter, { x: 15.5, y: 1.4, z: 22.5 }, { x: 0, y: 0, z: -1 }, {
    bots: [shooter, victim1, victim2],
    domes: [dome],
    spreadOverride: 0,
  });
  assert.equal(victim1.hp, CHASSIS_STATS.hunter.hp);
  assert.equal(wSys.getStats().domeBlocks, 1);

  // RAILGUN penetrates DOME_SHIELD (50% DMG = 33) and pierces both bots
  wSys.ensureBotWeapon(shooter, 'RAILGUN');
  wSys.fireWeapon(shooter, { x: 15.5, y: 1.4, z: 22.5 }, { x: 0, y: 0, z: -1 }, {
    bots: [shooter, victim1, victim2],
    domes: [dome],
    spreadOverride: 0,
  });
  assert.equal(victim1.hp, CHASSIS_STATS.hunter.hp - Math.round(65 * 0.5));
  assert.equal(victim2.hp, CHASSIS_STATS.hunter.hp - Math.round(65 * 0.5));

  // Aegis 110° front cone deflection vs rear full damage
  const aegis = makeBot('aegis_bot', 'aegis', 'TEAM_RED', 10.5, 10.5, 0); // facing -Z
  // Front shot coming from -Z moving +Z
  wSys.ensureBotWeapon(shooter, 'PISTOL');
  shooter.weaponStates.PISTOL.cooldown = 0;
  wSys.fireWeapon(shooter, { x: 10.5, y: 1.2, z: 6.5 }, { x: 0, y: 0, z: 1 }, {
    bots: [shooter, aegis],
    spreadOverride: 0,
  });
  assert.equal(aegis.hp, CHASSIS_STATS.aegis.hp, 'Front shot must be deflected by Aegis 110° shield');
  // Rear shot coming from +Z moving -Z
  shooter.weaponStates.PISTOL.cooldown = 0;
  wSys.fireWeapon(shooter, { x: 10.5, y: 1.2, z: 14.5 }, { x: 0, y: 0, z: -1 }, {
    bots: [shooter, aegis],
    spreadOverride: 0,
  });
  assert.equal(aegis.hp, CHASSIS_STATS.aegis.hp - 14, 'Rear shot must bypass Aegis shield');
  wSys.dispose();
});

test('ammo == 0 switches to EMERGENCY_PISTOL (5 DMG, 2.0s CD) and all 5 Basis-Items work', () => {
  assert.deepEqual(P1_BASIS_ITEMS, ['MEDKIT', 'AMMO_BOX', 'SHIELD_WEAK', 'SHIELD_STRONG', 'FRAG_GRENADE']);

  const arena = makeGrid(20, 20);
  arena.grid[10][12] = TILE.LOW_WALL;
  const items = createItemsSystem();
  items.init({ arena });
  const wSys = createWeaponsSystem();
  wSys.init({ arena, itemsSystem: items });

  const bot = makeBot('empty_bot', 'hunter', 'TEAM_BLUE', 10.5, 10.5, 0, 'PISTOL');
  wSys.initBotWeapons(bot, ['PISTOL']);
  bot.weaponStates.PISTOL.mag = 0;
  bot.weaponStates.PISTOL.reserve = 0;

  const target = makeBot('t', 'hunter', 'TEAM_RED', 10.5, 6.5, Math.PI);
  const res = wSys.fireWeapon(bot, { x: 10.5, y: 1.4, z: 10.5 }, { x: 0, y: 0, z: -1 }, {
    bots: [bot, target],
    spreadOverride: 0,
  });
  assert.equal(res.isFallback, true);
  assert.equal(res.weaponId, 'EMERGENCY_PISTOL');
  assert.equal(target.hp, CHASSIS_STATS.hunter.hp - 5); // 5 DMG
  // Immediate second fire blocked by 2.0s CD
  const res2 = wSys.fireWeapon(bot, { x: 10.5, y: 1.4, z: 10.5 }, { x: 0, y: 0, z: -1 }, {
    bots: [bot, target],
    spreadOverride: 0,
  });
  assert.equal(res2.fired, false);
  assert.equal(res2.reason, 'cooldown');

  // 5 Basis-Items
  bot.hp = 50;
  assert.equal(items.applyItemToBot(bot, 'MEDKIT').applied, true);
  assert.equal(bot.hp, 50 + Math.round(CHASSIS_STATS.hunter.hp * 0.3)); // +30% of maxHp
  assert.equal(items.applyItemToBot(bot, 'AMMO_BOX').applied, true);
  assert.equal(bot.usingEmergencyPistol, false);
  assert.ok(bot.weaponStates.PISTOL.mag > 0);
  assert.equal(items.applyItemToBot(bot, 'SHIELD_WEAK').shieldHits, 1);
  assert.equal(items.applyItemToBot(bot, 'SHIELD_STRONG').shieldHits, 3);
  assert.equal(items.applyItemToBot(bot, 'FRAG_GRENADE', 1).fragCount, 2);

  // Frag grenade detonates & destroys LOW_WALL
  const gren = items.throwFragGrenade(bot, { x: 1, y: 0.2, z: 0 });
  assert.ok(gren);
  items.detonateGrenade({ ...gren, x: 12.5, z: 10.5 }, [target]);
  assert.equal(arena.grid[10][12], TILE.FLOOR);

  wSys.dispose();
  items.dispose();
});
