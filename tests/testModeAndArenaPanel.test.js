import test from 'node:test';
import assert from 'node:assert/strict';

import { generateArena } from '../src/world/mazeGenerator.js';
import { createModeManager } from '../src/gameplay/modeManager.js';
import { createArenaTestPanel } from '../src/tools/arenaTestPanel.js';

test('Large arenas (200x200, 300x300, 400x400) generate cleanly with valid spawns', () => {
  for (const size of [200, 300, 400]) {
    const arena = generateArena({ mode: 'semi', size, seed: 4242 });
    assert.equal(arena.width, size);
    assert.equal(arena.height, size);
    assert.equal(arena.grid.length, size);
    assert.equal(arena.grid[0].length, size);
    assert.ok(arena.friendlySpawns.length >= 1);
    assert.ok(arena.enemySpawns.length >= 1);
  }
});

test('modeManager test_mode caps arenaSize at 200, defaults to hex_fortress, and does not auto-end sandbox', () => {
  let ended = false;
  const mm = createModeManager({
    eventBus: {
      emit: (evt) => {
        if (evt === 'MODE_MATCH_ENDED') ended = true;
      },
    },
  });
  mm.init({});
  const session = mm.startMode('test_mode', { arenaSize: 300, unitsPerSide: 25 });
  assert.equal(session.mode, 'test_mode');
  assert.equal(session.arenaSize, 200);
  assert.equal(session.arenaId, 'hex_fortress');
  assert.equal(session.playerChassisList.length, 25);
  assert.equal(session.enemyChassisList.length, 25);
  assert.equal(session.sandbox, true);

  // Explicit semi still works
  const semiSession = mm.startMode('test_mode', { arenaSize: 150, unitsPerSide: 5, layout: 'semi' });
  assert.equal(semiSession.arenaId, 'semi_default');
  assert.equal(semiSession.arenaSize, 150);

  // Even with 0 living enemies, sandbox match should not auto-end
  mm.update(5.0, { bots: [{ id: 'b1', team: 'TEAM_BLUE', hp: 100 }] });
  assert.equal(ended, false);
  assert.equal(session.completed, false);
});

test('arenaTestPanel satisfies Module Interface Contract and toggles open state', () => {
  const panel = createArenaTestPanel();
  assert.equal(typeof panel.init, 'function');
  assert.equal(typeof panel.update, 'function');
  assert.equal(typeof panel.exportState, 'function');
  assert.equal(typeof panel.importState, 'function');
  assert.equal(typeof panel.dispose, 'function');

  let lastOpen = null;
  panel.init({ onOpenChange: (flag) => { lastOpen = flag; } });
  assert.equal(panel.isOpen(), false);
  panel.toggle();
  assert.equal(panel.isOpen(), true);
  assert.equal(lastOpen, true);
  panel.setOpen(false);
  assert.equal(panel.isOpen(), false);
  assert.equal(lastOpen, false);
  panel.dispose();
});
