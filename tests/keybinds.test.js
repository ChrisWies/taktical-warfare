import assert from 'node:assert/strict';
import test from 'node:test';

import { createEventBus } from '../src/core/eventBus.js';
import { createKeybindManager } from '../src/core/keybindManager.js';
import { createStore } from '../src/core/state.js';

function setupKeybinds() {
  const bus = createEventBus();
  const store = createStore(bus);
  store.init({ eventBus: bus });
  const km = createKeybindManager({ stateStore: store, bus });
  km.init({ state: store, eventBus: bus });
  return { km, store, bus };
}

test('DEFAULT preset has zero intra-context keybind conflicts', () => {
  const { km } = setupKeybinds();
  assert.deepEqual(km.findPresetConflicts('DEFAULT'), []);
  assert.equal(km.getLabel('RELOAD'), 'R');
  assert.equal(km.getLabel('INTERACT'), 'E');
  assert.equal(km.getLabel('POSSESSION_UPLINK'), 'F');
  assert.equal(km.getLabel('TACTICAL_VISOR'), 'TAB');
  assert.equal(km.getLabel('DEV_MODE'), 'F2');
  km.dispose();
});

test('LEGACY_CMD preset applies Q/E/R/F/G mappings cleanly', () => {
  const { km } = setupKeybinds();
  const res = km.applyPreset('LEGACY_CMD');
  assert.equal(res.ok, true);
  assert.equal(km.getPreset(), 'LEGACY_CMD');
  assert.equal(km.getLabel('RELOAD'), 'SHIFT+R');
  assert.equal(km.getLabel('INTERACT'), 'F');
  assert.equal(km.getLabel('POSSESSION_UPLINK'), 'B');
  assert.equal(km.getLabel('CMD_FOLLOW'), 'E');
  assert.equal(km.getLabel('CMD_COVER_ME'), 'R');
  assert.equal(km.getLabel('TOP_DOWN_SNIPPET'), 'V');
  km.dispose();
});

test('touchpadMode switches SMART_PING primary binding to KeyY', () => {
  const { km } = setupKeybinds();
  assert.equal(km.getBinding('SMART_PING').primary, 'MouseMiddle');
  assert.equal(km.getLabel('SMART_PING'), 'MMB');

  km.setTouchpadMode(true);
  assert.equal(km.isTouchpadMode(), true);
  assert.equal(km.getBinding('SMART_PING').primary, 'KeyY');
  assert.equal(km.getLabel('SMART_PING'), 'Y');

  km.resetToDefault();
  assert.equal(km.isTouchpadMode(), false);
  assert.equal(km.getBinding('SMART_PING').primary, 'MouseMiddle');
  km.dispose();
});

test('rebind rejects intra-context conflicts and allows cross-context reuse', () => {
  const { km } = setupKeybinds();

  // Conflict within EGO context (KeyR already bound to RELOAD).
  const bad = km.rebind('INTERACT', 'KeyR');
  assert.equal(bad.ok, false);
  assert.equal(bad.reason, 'CONFLICT');
  assert.ok(bad.conflicts.some((c) => c.actionId === 'RELOAD'));

  // Reserved GLOBAL key conflict.
  const reserved = km.rebind('INTERACT', 'Escape');
  assert.equal(reserved.ok, false);
  assert.equal(reserved.reason, 'CONFLICT');

  // Cross-context reuse allowed: Digit4 is in REBOOT, safe to bind to EGO action INTERACT.
  const ok = km.rebind('INTERACT', 'Digit4');
  assert.equal(ok.ok, true);
  assert.equal(km.getLabel('INTERACT'), '4');
  assert.equal(km.isActionTriggered('INTERACT', 'Digit4', 'EGO'), true);
  assert.equal(km.isActionTriggered('INTERACT', 'Digit4', 'REBOOT'), false);

  km.resetToDefault();
  assert.equal(km.getLabel('INTERACT'), 'E');
  km.dispose();
});
