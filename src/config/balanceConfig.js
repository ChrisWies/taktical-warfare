/**
 * TACTICAL WARFARE (v1.7-P1) — Balance & System Config Barrel (Single Source of Truth)
 * Re-exports weaponsRegistry.js and the 5 focused sub-configs for 100% backward compatibility.
 * Sources:
 * - docs/specs/00_SPEC_CORE_ARCHITECTURE.md
 * - docs/specs/01A_SPEC_UNITS_WEAPONS_COMBAT.md
 * - docs/specs/01B_SPEC_CHIPS_AI_DATA.md
 * - docs/specs/01C_SPEC_WORLD_META_UI_AUDIO.md
 * Zero magic numbers allowed outside src/config/*.js.
 */

export {
  WEAPONS_REGISTRY,
  WEAPON_IDS,
  WEAPON_UPGRADE_CONFIG,
  getWeapon,
  getUpgradedWeaponStats,
} from './weaponsRegistry.js';

export * from './unitsConfig.js';
export * from './chipsConfig.js';
export * from './worldEnvConfig.js';
export * from './metaProgressionConfig.js';
export * from './uiAudioConfig.js';
