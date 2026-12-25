/**
 * TACTICAL WARFARE (v1.7-P1) — Fixed-Timestep Simulation Accumulator
 * Source: docs/specs/00_SPEC_CORE_ARCHITECTURE.md §4.10
 * Ensures simulation ticks run deterministically at FIXED_DT = 1/60s (maxSubSteps = 4).
 */

import { PERF_CONFIG } from '../config/unitsConfig.js';

export const FIXED_DT = 1 / PERF_CONFIG.fixedTickHz;
export const MAX_SUB_STEPS = PERF_CONFIG.maxSubSteps ?? 4;

export function createFixedStepAccumulator({
  fixedDt = FIXED_DT,
  maxSubSteps = MAX_SUB_STEPS,
  maxFrameDtSec = PERF_CONFIG.maxFrameDtSec,
} = {}) {
  let accumulator = 0;
  let totalSteps = 0;
  let simTime = 0;

  function advance(rawDtSec, stepFn, { frozen = false } = {}) {
    const frameDt = Number.isFinite(rawDtSec)
      ? Math.min(maxFrameDtSec, Math.max(0, rawDtSec))
      : 0;

    if (frozen) {
      accumulator = 0;
      return { frameDt, steps: 0, alpha: 0, simTime };
    }

    const maxAccum = fixedDt * maxSubSteps;
    accumulator = Math.min(maxAccum, accumulator + frameDt);

    let steps = 0;
    const eps = 1e-9;
    while (accumulator >= fixedDt - eps && steps < maxSubSteps) {
      accumulator = Math.max(0, accumulator - fixedDt);
      steps += 1;
      totalSteps += 1;
      simTime += fixedDt;
      if (typeof stepFn === 'function') {
        stepFn(fixedDt, totalSteps);
      }
    }

    const alpha = fixedDt > 0 ? Math.max(0, Math.min(1, accumulator / fixedDt)) : 0;
    return { frameDt, steps, alpha, simTime };
  }

  function reset() {
    accumulator = 0;
  }

  return {
    advance,
    reset,
    getFixedDt: () => fixedDt,
    getMaxSubSteps: () => maxSubSteps,
    getState: () => ({ accumulator, totalSteps, simTime, fixedDt, maxSubSteps }),
  };
}
