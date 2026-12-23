import test from 'node:test';
import assert from 'node:assert/strict';

import { TILE } from '../src/world/arenaRegistry.js';
import {
  applyFloodFill,
  applyLineRoadBrush,
  exportEditorDocument,
  importEditorDocument,
  rotateGrid90,
  stampPrefab,
  validateArenaMap,
  validateSectorFairness,
  editorSystem,
} from '../src/tools/editor.js';
import { analyzeChipStack, CHIP_ERROR_BADGES, chipEditor } from '../src/ui/chipEditor.js';
import { hasClusterCycle, workshopView } from '../src/ui/workshopView.js';
import { MAIN_NAV_BUTTONS, uiManager } from '../src/ui/ui.js';
import { minimap } from '../src/ui/minimap.js';
import { settingsModal } from '../src/ui/settingsModal.js';
import { tooltipManager } from '../src/ui/tooltipManager.js';
import { fieldManualModal } from '../src/ui/fieldManualModal.js';

function makeOpenGrid(w, h) {
  return Array.from({ length: h }, () => new Array(w).fill(TILE.FLOOR));
}

test('P3 Sector Fairness-TÜV enforces >=2 walkable paths, >=3m vehicle path, max 2 JAMMER, max 40% traps, and budget', () => {
  const grid = makeOpenGrid(30, 30);
  const passRes = validateSectorFairness({ grid, usedBudget: 20, trapRatio: 0.25 });
  assert.equal(passRes.ok, true);
  assert.equal(passRes.paths, 2);
  assert.equal(passRes.vehicleWide, true);

  // Block middle with a wall except a 1-tile narrow gap -> fails vehicle-wide (>=3m) and >=2 paths
  const blocked = makeOpenGrid(30, 30);
  for (let z = 0; z < 30; z += 1) blocked[z][15] = TILE.WALL;
  blocked[15][15] = TILE.FLOOR;
  const narrowRes = validateSectorFairness({ grid: blocked, usedBudget: 10, trapRatio: 0.1 });
  assert.equal(narrowRes.ok, false);
  assert.equal(narrowRes.vehicleWide, false);

  // >2 JAMMERs fails
  const jamGrid = makeOpenGrid(30, 30);
  jamGrid[5][5] = TILE.JAMMER;
  jamGrid[6][6] = TILE.JAMMER;
  jamGrid[7][7] = TILE.JAMMER;
  const jamRes = validateSectorFairness({ grid: jamGrid, usedBudget: 10, trapRatio: 0.1 });
  assert.equal(jamRes.ok, false);
  assert.ok(jamRes.errors.some((e) => e.includes('JAMMER')));

  // >40% traps & budget overflow fails
  const trapRes = validateSectorFairness({ grid, usedBudget: 99, trapRatio: 0.5 });
  assert.equal(trapRes.ok, false);
  assert.ok(trapRes.errors.length >= 2);
});

test('P3 Full Arena Map-TÜV validates 20x20-200x200 bounds and >=3m vehicle path', () => {
  const small = makeOpenGrid(10, 10);
  assert.equal(validateArenaMap({ grid: small }).ok, false);

  const ok20 = makeOpenGrid(20, 20);
  assert.equal(validateArenaMap({ grid: ok20 }).ok, true);

  const ok200 = makeOpenGrid(200, 200);
  const res200 = validateArenaMap({ grid: ok200 });
  assert.equal(res200.ok, true);
  assert.equal(res200.vehicleWide, true);
});

test('P3 XXL Macro Tools (Flood-Fill, Line & Road Brush, Prefab Stamp, 90deg Rotate) and JSON roundtrip work', () => {
  const grid = makeOpenGrid(24, 24);
  const painted = applyLineRoadBrush(grid, 2, 12, 20, 12, { roadWidth: 4, borderLowWall: true });
  assert.ok(painted > 0);

  const stamped = stampPrefab(grid, 'BUNKER_BASTION', 2, 2, 1);
  assert.equal(stamped, true);

  const rotated = rotateGrid90([[1, 2], [3, 4]]);
  assert.deepEqual(rotated, [[3, 1], [4, 2]]);

  const floodGrid = makeOpenGrid(8, 8);
  const filled = applyFloodFill(floodGrid, 0, 0, TILE.BUSH);
  assert.equal(filled, 64);

  for (const kind of ['test', 'sector', 'arena', 'campaign']) {
    const exp = exportEditorDocument(kind, { name: `demo_${kind}`, grid: floodGrid });
    assert.ok(exp.filename.endsWith(`.${kind}.json`));
    const imp = importEditorDocument(exp.json);
    assert.equal(imp.kind, kind);
    assert.equal(imp.name, `demo_${kind}`);
  }
});

test('P3 UI Contracts: 5 Main Buttons, Chip Error Badges, Cluster Cycle Blocker, and Module Interface Contract', () => {
  assert.equal(MAIN_NAV_BUTTONS.length, 5);

  // Chip Error Badges
  const stack = [
    { chipId: 'A_COVER', conditions: [], telemetry: { fires: 10, ticks: 10 } },
    { chipId: 'A_FIRE', conditions: ['C_HP_BELOW_30', 'C_HP_ABOVE_70'], isAceReserve: true },
  ];
  const diag = analyzeChipStack(stack, { veteranStars: 1 });
  assert.ok(diag.get(0).includes(CHIP_ERROR_BADGES.ALWAYS_FIRED));
  assert.ok(diag.get(1).includes(CHIP_ERROR_BADGES.COND_NEVER_TRUE));
  assert.ok(diag.get(1).includes(CHIP_ERROR_BADGES.SHADOWED));
  assert.ok(diag.get(1).includes(CHIP_ERROR_BADGES.UNREACHABLE));

  // Cluster Cycle Blocker
  assert.equal(hasClusterCycle([{ from: 'C1', to: 'C2' }], { from: 'C2', to: 'C1' }), true);
  assert.equal(hasClusterCycle([{ from: 'C1', to: 'C2' }], { from: 'C2', to: 'C3' }), false);

  // Module Interface Contract for all 8 P3 modules
  const modules = [uiManager, minimap, chipEditor, workshopView, settingsModal, tooltipManager, fieldManualModal, editorSystem];
  for (const mod of modules) {
    assert.equal(typeof mod.init, 'function');
    assert.equal(typeof mod.update, 'function');
    assert.equal(typeof mod.exportState, 'function');
    assert.equal(typeof mod.importState, 'function');
    assert.equal(typeof mod.dispose, 'function');
    mod.init({});
    const st = mod.exportState();
    assert.equal(st.initialized, true);
    mod.importState(st);
    mod.dispose();
  }
});
