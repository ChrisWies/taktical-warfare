import assert from 'node:assert/strict';
import test from 'node:test';

import { createEventBus } from '../src/core/eventBus.js';
import { createStore } from '../src/core/state.js';
import {
  COMMAND_FRAME_KEYS,
  createCommandFrame,
  createInputRouter,
  normalizeMoveVec,
  validateCommandFrame,
} from '../src/gameplay/inputRouter.js';

test('CommandFrame schema contains exact 18 fields and normalizes diagonal moveVec', () => {
  assert.equal(COMMAND_FRAME_KEYS.length, 18);
  const frame = createCommandFrame({ moveVec: [1, 1], viewYawPitch: [1.5, -0.2], fire: true });
  const check = validateCommandFrame(frame);
  assert.equal(check.valid, true);
  assert.deepEqual(check.missingKeys, []);
  assert.deepEqual(check.extraKeys, []);

  const mag = Math.hypot(frame.moveVec[0], frame.moveVec[1]);
  assert.ok(Math.abs(mag - 1.0) < 1e-9);
  assert.deepEqual(normalizeMoveVec([0.5, 0]), [0.5, 0]);
});

test('OFFLINE mode dispatches immediately without mutating entity state', () => {
  const bus = createEventBus();
  const store = createStore(bus);
  store.getSlice('entities').bots.set('b1', { id: 'b1', hp: 100, x: 5, y: 5 });

  const router = createInputRouter({ bus });
  router.init({ eventBus: bus, netMode: 'OFFLINE', bindDomListeners: false });

  const received = [];
  router.onCommandFrame((frame) => received.push(frame));
  router.setControlInput({ moveVec: [1, 0], fire: true, sprint: true });
  router.queueOneShot({ reload: true, squadCmd: 'FOLLOW' });
  const out = router.stepFrame(1 / 60);

  assert.equal(received.length, 1);
  assert.equal(out.tick, 0);
  assert.equal(out.fire, true);
  assert.equal(out.reload, true);
  assert.equal(out.squadCmd, 'FOLLOW');

  // One-shot fields clear on next frame.
  const out2 = router.stepFrame(1 / 60);
  assert.equal(out2.tick, 1);
  assert.equal(out2.reload, false);
  assert.equal(out2.squadCmd, null);

  // InputRouter never directly mutates entities.
  assert.deepEqual(store.getSlice('entities').bots.get('b1'), { id: 'b1', hp: 100, x: 5, y: 5 });
  router.dispose();
});

test('HOST mode merges local + remote slot CommandFrames sorted by slotId', () => {
  const router = createInputRouter();
  router.init({ netMode: 'HOST', localSlot: 0, bindDomListeners: false });

  let hostBatch = null;
  router.onHostTickBatch((frames) => {
    hostBatch = frames;
  });

  router.ingestRemoteFrame({ slotId: 3, moveVec: [0, 1], fire: true });
  router.ingestRemoteFrame({ slotId: 1, moveVec: [-1, 0], squadCmd: 'WAIT' });
  router.setControlInput({ moveVec: [1, 0] });
  router.stepFrame(1 / 30);

  assert.ok(Array.isArray(hostBatch));
  assert.deepEqual(
    hostBatch.map((f) => f.slotId),
    [0, 1, 3],
  );
  assert.equal(hostBatch[1].squadCmd, 'WAIT');
  assert.equal(hostBatch[2].fire, true);
  router.dispose();
});

test('CLIENT mode queues outbound frames and maintains 50ms interpolation buffer', () => {
  const router = createInputRouter();
  router.init({ netMode: 'CLIENT', localSlot: 2, bindDomListeners: false });

  router.setControlInput({ moveVec: [0, 1], ads: true });
  router.stepFrame(1 / 30);
  router.stepFrame(1 / 30);

  const outbound = router.drainOutboundQueue();
  assert.equal(outbound.length, 2);
  assert.equal(outbound[0].slotId, 2);
  assert.equal(outbound[1].ads, true);
  assert.equal(router.drainOutboundQueue().length, 0);

  router.pushWorldDelta({ seq: 1 }, 1000);
  router.pushWorldDelta({ seq: 2 }, 1060);
  assert.deepEqual(router.getInterpolationSnapshot(1080), { seq: 1 });
  assert.deepEqual(router.getInterpolationSnapshot(1120), { seq: 2 });
  router.dispose();
});

test('WEGO mode locks real-time movement during PLANNING and flushes tabOrder batch on EXECUTION', () => {
  const bus = createEventBus();
  const audioKeys = [];
  bus.on('audio:play', (evt) => audioKeys.push(evt.key));

  const router = createInputRouter({ bus });
  router.init({ eventBus: bus, netMode: 'WEGO', bindDomListeners: false });

  let flushed = null;
  router.onWegoBatch((batch) => {
    flushed = batch;
  });

  router.setControlInput({ moveVec: [1, 1], fire: true, sprint: true });
  router.queueOneShot({ tabOrder: { type: 'GO_CODE', code: 'GO_A' } });
  const planningFrame = router.stepFrame(1);

  // Movement/fire locked during planning phase.
  assert.deepEqual(planningFrame.moveVec, [0, 0]);
  assert.equal(planningFrame.fire, false);
  assert.equal(planningFrame.sprint, false);
  assert.equal(router.getWegoOrderBatch().length, 1);

  router.queueOneShot({ tabOrder: { type: 'WAYPOINT', target: [12, 24] } });
  router.stepFrame(1);
  assert.equal(router.getWegoOrderBatch().length, 2);

  // Transition to EXECUTION emits wego_lock and flushes locked batch.
  const batch = router.setWegoPhase('EXECUTION');
  assert.equal(batch.length, 2);
  assert.deepEqual(flushed, batch);
  assert.ok(audioKeys.includes('wego_lock'));
  assert.equal(router.getWegoOrderBatch().length, 0);

  // During EXECUTION real-time frame flows normally.
  const execFrame = router.stepFrame(1);
  assert.equal(execFrame.fire, true);
  assert.ok(Math.hypot(execFrame.moveVec[0], execFrame.moveVec[1]) > 0.99);

  router.dispose();
  bus.dispose();
});

test('setActiveContext(TAB_VISOR) clears transient movement, fire, ads, sprint, crouch, and jump inputs', () => {
  const router = createInputRouter();
  router.init({ netMode: 'OFFLINE', bindDomListeners: false });
  router.setActiveContext('EGO');
  router.setControlInput({
    moveVec: [1, 1],
    viewYawPitch: [0.8, -0.2],
    sprint: true,
    crouch: true,
    jump: true,
    fire: true,
    ads: true,
    reload: true,
    interact: true,
  });

  router.setActiveContext('TAB_VISOR');
  assert.equal(router.getActiveContext(), 'TAB_VISOR');
  const cleared = router.stepFrame(1 / 60);
  assert.deepEqual(cleared.moveVec, [0, 0]);
  assert.equal(cleared.fire, false);
  assert.equal(cleared.ads, false);
  assert.equal(cleared.sprint, false);
  assert.equal(cleared.crouch, false);
  assert.equal(cleared.jump, false);
  assert.equal(cleared.reload, false);
  assert.equal(cleared.interact, false);
  assert.deepEqual(cleared.viewYawPitch, [0.8, -0.2]);

  router.setActiveContext('EGO');
  assert.equal(router.getActiveContext(), 'EGO');
  router.dispose();
});
