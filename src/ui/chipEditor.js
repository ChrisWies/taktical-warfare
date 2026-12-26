/**
 * TACTICAL WARFARE (v1.4-final) — 3-Column Chip Editor (62 Individual Icons)
 * & Interactive Squad Battleplan Choreographer
 * Source: docs/specs/05_SPEC_UI_EDITORS_REPLAY.md §3 & §4
 */

import * as THREE from 'three';
import {
  calculatePowerScore,
  CHASSIS_STATS,
  CHIP_CATALOG,
  CHIP_CATEGORY_COLORS,
  CHIP_IDS,
  COLORBLIND_PALETTES,
  ENV_REFLEX_MODES,
  getDefaultChipStack,
  OVERCLOCK_SYNERGIES,
  PERF_CONFIG,
} from '../config/balanceConfig.js';
import { findPath2DBFS } from '../gameplay/aiWorker.js';
import { careerManager } from '../gameplay/careerManager.js';
import { TILE } from '../world/arenaRegistry.js';
import { buildUnitModel, disposeUnitGroup, updateUnitAnimation } from '../world/models/unitBuilders.js';
import { tooltipManager } from './tooltipManager.js';
import { computeUnitBoundingFraming } from './unitGalleryModal.js';

// =============================================================================
// 1. 62 UNIQUE VECTOR CHIP ICONS (synced with public/icons/chips-sprite.svg)
// =============================================================================

export const CHIP_ICON_PATHS = Object.freeze({
  // 15 SENSOR
  S_RADAR: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><line x1="12" y1="12" x2="18.5" y2="6.5"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/>',
  S_LOS: '<path d="M2 12s3.8-6 10-6 10 6 10 6-3.8 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="2.8"/><line x1="12" y1="3" x2="12" y2="5.5"/><line x1="12" y1="18.5" x2="12" y2="21"/>',
  S_HP: '<rect x="3" y="4" width="18" height="16" rx="2"/><polyline points="5,13 8.5,13 10.5,8.5 13.5,15.5 15.5,11 19,11"/>',
  S_AMMO: '<path d="M6 20V8l2-4 2 4v12H6z"/><path d="M14 20V8l2-4 2 4v12h-4z"/><line x1="4" y1="14" x2="20" y2="14"/>',
  S_THREAT: '<polygon points="12,3 21,19 3,19"/><line x1="12" y1="9" x2="12" y2="13.5"/><circle cx="12" cy="16.5" r="0.9" fill="currentColor"/>',
  S_COVER: '<path d="M3 19h18"/><rect x="4" y="11" width="16" height="8" rx="1"/><line x1="9" y1="11" x2="9" y2="19"/><line x1="15" y1="11" x2="15" y2="19"/><circle cx="12" cy="7" r="2.2"/>',
  S_OBJECTIVE: '<path d="M5 21V4h12l-2.5 4.5L17 13H5"/><circle cx="19" cy="19" r="2"/>',
  S_ALLY: '<circle cx="9" cy="8" r="3"/><path d="M3 19c0-3 2.7-5 6-5s6 2 6 5"/><line x1="18" y1="7" x2="18" y2="13"/><line x1="15" y1="10" x2="21" y2="10"/>',
  S_SOUND: '<polygon points="4,9 8,9 13,5 13,19 8,15 4,15"/><path d="M16 9a4 4 0 0 1 0 6"/><path d="M19 6a8 8 0 0 1 0 12"/>',
  S_DANGER_ZONE: '<circle cx="12" cy="12" r="8" stroke-dasharray="3 2"/><path d="M8.5 8.5l7 7M15.5 8.5l-7 7"/><circle cx="12" cy="12" r="2" fill="currentColor"/>',
  S_ROLE: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="10.5" r="2"/><line x1="13" y1="9" x2="18" y2="9"/><line x1="13" y1="13" x2="18" y2="13"/><path d="M6 16.5c.8-1.5 4.2-1.5 5 0"/>',
  S_CHOKEPOINT: '<path d="M3 4h6l2 8-2 8H3"/><path d="M21 4h-6l-2 8 2 8h6"/><line x1="12" y1="6" x2="12" y2="18" stroke-dasharray="2 2"/>',
  S_OPTIMAL_RANGE: '<line x1="3" y1="18" x2="21" y2="18"/><polyline points="6,15 3,18 6,21"/><polyline points="18,15 21,18 18,21"/><circle cx="12" cy="9" r="4"/><line x1="12" y1="5" x2="12" y2="13"/>',
  S_CROWD_COUNT: '<circle cx="12" cy="7" r="2.2"/><circle cx="6.5" cy="10" r="2"/><circle cx="17.5" cy="10" r="2"/><path d="M8.5 18c0-2 1.6-3.5 3.5-3.5s3.5 1.5 3.5 3.5"/><path d="M3 18c0-1.6 1.2-2.8 2.8-2.8"/><path d="M21 18c0-1.6-1.2-2.8-2.8-2.8"/>',
  S_SUPPRESSED: '<line x1="3" y1="5" x2="21" y2="5"/><line x1="3" y1="9" x2="17" y2="9"/><polyline points="14,7 17,9 14,11"/><path d="M5 20l4-6 3 3 3-3 4 6"/>',
  // 26 AKTION
  A_MOVE: '<polyline points="4,17 9,12 13,15 19,7"/><polyline points="14,7 19,7 19,12"/><circle cx="4" cy="17" r="1.5" fill="currentColor"/>',
  A_FIRE: '<circle cx="12" cy="12" r="7"/><line x1="12" y1="2" x2="12" y2="7"/><line x1="12" y1="17" x2="12" y2="22"/><line x1="2" y1="12" x2="7" y2="12"/><line x1="17" y1="12" x2="22" y2="12"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/>',
  A_WAIT: '<path d="M6 3h12M6 21h12M7 3c0 5 5 6 5 9s-5 4-5 9M17 3c0 5-5 6-5 9s5 4 5 9"/>',
  A_COVER: '<path d="M4 19V11l4-2h8l4 2v8"/><path d="M8 19v-5h8v5"/><line x1="2" y1="19" x2="22" y2="19"/>',
  A_PEEK: '<rect x="3" y="4" width="6" height="16"/><path d="M9 11h8"/><polyline points="14,8 17,11 14,14"/><circle cx="19" cy="11" r="2"/>',
  A_INTERACT: '<rect x="4" y="4" width="16" height="16" rx="2"/><circle cx="12" cy="12" r="3"/><path d="M12 6v2M12 16v2M6 12h2M16 12h2"/>',
  A_RETREAT: '<polyline points="10,7 5,12 10,17"/><line x1="5" y1="12" x2="18" y2="12"/><line x1="20" y1="6" x2="20" y2="18"/>',
  A_FLANK: '<path d="M5 19V9a5 5 0 0 1 5-5h9"/><polyline points="15,2 19,4 15,8"/><circle cx="11" cy="14" r="2.2"/>',
  A_MINE: '<ellipse cx="12" cy="15" rx="8" ry="4"/><line x1="12" y1="11" x2="12" y2="7"/><circle cx="12" cy="6" r="1.5" fill="currentColor"/><line x1="7" y1="13" x2="5" y2="10"/><line x1="17" y1="13" x2="19" y2="10"/>',
  A_GRENADE: '<circle cx="11" cy="14" r="6"/><path d="M11 8V5h4v3"/><path d="M15 5l3-2"/><line x1="7.5" y1="11.5" x2="14.5" y2="16.5"/>',
  A_SHIELD: '<path d="M12 3l7 3v5.5c0 4.6-3 8.1-7 9.5-4-1.4-7-4.9-7-9.5V6l7-3z"/><line x1="12" y1="7" x2="12" y2="17"/>',
  A_HEAL: '<rect x="4" y="4" width="16" height="16" rx="3"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/>',
  A_RESUPPLY_ALLY: '<rect x="3" y="8" width="18" height="12" rx="1.5"/><path d="M8 8V5h8v3"/><line x1="12" y1="11" x2="12" y2="17"/><polyline points="9.5,14.5 12,17 14.5,14.5"/>',
  A_TAUNT: '<path d="M4 10v4h3l6 4V6l-6 4H4z"/><path d="M17 9l3-2M17 12h4M17 15l3 2"/>',
  A_PLACE_MINE: '<line x1="12" y1="3" x2="12" y2="11"/><polyline points="9,8 12,11 15,8"/><ellipse cx="12" cy="17" rx="7" ry="3.2"/><circle cx="12" cy="15.5" r="1" fill="currentColor"/>',
  A_OVERLOAD: '<circle cx="12" cy="12" r="4"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4M4.9 4.9l2.8 2.8M16.3 16.3l2.8 2.8M19.1 4.9l-2.8 2.8M7.7 16.3l-2.8 2.8"/>',
  A_SMOKE_COVER: '<path d="M6 17a4 4 0 0 1-.5-7.9A5 5 0 0 1 15 7.5a4.5 4.5 0 0 1 3.5 9.5H6z"/><line x1="7" y1="20" x2="17" y2="20" stroke-dasharray="2 2"/>',
  A_TOW_OR_ESCORT: '<rect x="2" y="9" width="7" height="7" rx="1"/><rect x="15" y="9" width="7" height="7" rx="1"/><path d="M9 12.5c2 2 4 2 6 0"/>',
  A_DOME_SHIELD: '<path d="M3 18a9 9 0 0 1 18 0"/><path d="M7.5 18a4.5 4.5 0 0 1 9 0"/><line x1="2" y1="18" x2="22" y2="18"/><line x1="12" y1="9" x2="12" y2="18"/>',
  A_BURROW: '<polygon points="12,21 6,9 18,9"/><line x1="8" y1="12" x2="16" y2="12"/><line x1="9.5" y1="15.5" x2="14.5" y2="15.5"/><path d="M3 5h18" stroke-dasharray="3 2"/>',
  A_PLANT_C4: '<rect x="4" y="8" width="16" height="11" rx="1.5"/><circle cx="12" cy="13.5" r="3"/><polyline points="12,11.8 12,13.5 13.6,14.4"/><line x1="8" y1="8" x2="8" y2="4"/><line x1="16" y1="8" x2="16" y2="4"/>',
  A_BURROW_MINE: '<line x1="2" y1="11" x2="22" y2="11"/><polygon points="7,11 10,4 13,11"/><ellipse cx="14" cy="17" rx="5.5" ry="2.5"/><circle cx="14" cy="16" r="1" fill="currentColor"/>',
  A_SAPPER_DETONATE: '<polygon points="12,2 14.8,8.2 21.5,7 17,12 21.5,17 14.8,15.8 12,22 9.2,15.8 2.5,17 7,12 2.5,7 9.2,8.2"/>',
  A_GROUND_SLAM: '<line x1="12" y1="3" x2="12" y2="14"/><polyline points="8.5,10.5 12,14 15.5,10.5"/><ellipse cx="12" cy="17.5" rx="9" ry="3"/>',
  A_RECOVER_CORE: '<polygon points="12,3 19,7 19,15 12,19 5,15 5,7"/><circle cx="12" cy="11" r="2.2"/><line x1="12" y1="19" x2="12" y2="22"/>',
  A_TOW_ALLY: '<circle cx="5.5" cy="12" r="2.5"/><path d="M8 12h9"/><polyline points="14,8.5 17.5,12 14,15.5"/><rect x="18" y="8" width="4" height="8"/>',
  // 15 BEDINGUNG
  C_HP_BELOW: '<path d="M12 20s-7-4.5-7-9.5A4 4 0 0 1 12 8a4 4 0 0 1 7 2.5c0 5-7 9.5-7 9.5z"/><polyline points="9,12 12,15 15,12"/>',
  C_HP_ABOVE: '<path d="M12 20s-7-4.5-7-9.5A4 4 0 0 1 12 8a4 4 0 0 1 7 2.5c0 5-7 9.5-7 9.5z"/><polyline points="9,14 12,11 15,14"/>',
  C_NO_LOS: '<path d="M3 12s3.5-5.5 9-5.5c2 0 3.7.6 5.1 1.5M21 12s-3.5 5.5-9 5.5c-2 0-3.7-.6-5.1-1.5"/><line x1="4" y1="4" x2="20" y2="20"/>',
  C_HAS_LOS: '<path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="2.2" fill="currentColor"/><polyline points="17,5 19,7 22,3.5"/>',
  C_ENEMY_NEAR: '<circle cx="12" cy="12" r="8"/><polygon points="12,7 16,15 8,15"/><circle cx="12" cy="12.5" r="1" fill="currentColor"/>',
  C_NO_ENEMY: '<circle cx="12" cy="12" r="8"/><polyline points="8.5,12.2 11,14.8 16,9.4"/>',
  C_AMMO_LOW: '<rect x="6" y="4" width="12" height="16" rx="1.5"/><line x1="8" y1="15" x2="16" y2="15"/><line x1="12" y1="7" x2="12" y2="11"/><circle cx="12" cy="13" r="0.6" fill="currentColor"/>',
  C_AMMO_EMPTY: '<rect x="6" y="4" width="12" height="16" rx="1.5"/><line x1="3" y1="21" x2="21" y2="3"/>',
  C_TARGET_MARKED: '<polygon points="12,3 20,12 12,21 4,12"/><circle cx="12" cy="12" r="2.2" fill="currentColor"/>',
  C_ALLY_DOWN: '<path d="M5 19h14M8 15l8-8M16 15L8 7"/>',
  C_IN_COVER: '<path d="M4 18h16v-6H4v6z"/><path d="M9 12V7h6v5"/><polyline points="10,9.5 11.5,11 14,8"/>',
  C_UNDER_FIRE: '<polyline points="3,7 10,7 7,4"/><polyline points="21,17 14,17 17,20"/><polygon points="12,8 15,12 12,16 9,12"/>',
  C_SHIELD_ACTIVE: '<path d="M12 3l6.5 2.8V11c0 4.2-2.7 7.4-6.5 9-3.8-1.6-6.5-4.8-6.5-9V5.8L12 3z"/><polyline points="9,11.8 11.2,14 15.2,9.5"/>',
  C_LOW_VISIBILITY: '<path d="M4 9h16M2 13h14M6 17h15"/><circle cx="17" cy="6" r="2.2"/>',
  C_UNDERGROUND_NEAR: '<line x1="2" y1="8" x2="22" y2="8"/><path d="M4 15q4-4 8 0t8 0"/><path d="M6 19q3-3 6 0t6 0"/>',
  // 6 FUNK
  F_REPORT: '<rect x="4" y="3" width="16" height="14" rx="2"/><polyline points="8,17 8,21 12,17"/><line x1="8" y1="8" x2="16" y2="8"/><line x1="8" y1="12" x2="13" y2="12"/>',
  F_REQUEST: '<path d="M4 6h16v11H9l-5 4V6z"/><path d="M12 8.5v4"/><circle cx="12" cy="14.5" r="0.8" fill="currentColor"/>',
  F_MARK: '<path d="M12 21V11"/><circle cx="12" cy="8" r="3"/><path d="M6.5 4.5a8 8 0 0 0 0 7M17.5 4.5a8 8 0 0 1 0 7"/>',
  F_SYNC: '<path d="M20 11a8 8 0 0 0-14-5L4 8"/><polyline points="4,4 4,8 8,8"/><path d="M4 13a8 8 0 0 0 14 5l2-2"/><polyline points="20,20 20,16 16,16"/>',
  F_DISTRESS_BEACON: '<path d="M12 3v5M5.5 7l2.5 2.5M18.5 7L16 9.5"/><path d="M7 20l2.5-8h5l2.5 8H7z"/><polyline points="10,16 11.2,14 12.6,17.5 13.8,15.5"/>',
  F_REQUEST_SUPPLY: '<path d="M4 10a8 8 0 0 1 16 0H4z"/><line x1="6" y1="10" x2="10" y2="15"/><line x1="18" y1="10" x2="14" y2="15"/><rect x="8.5" y="15" width="7" height="6" rx="1"/>',
});

/**
 * Returns crisp inline SVG markup for any of the 62 chips.
 */
export function getChipIconSvg(chipId, { size = 18, className = 'tw-icon' } = {}) {
  const inner = CHIP_ICON_PATHS[chipId] ?? CHIP_ICON_PATHS.S_RADAR;
  return `<svg class="${className}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
}

// =============================================================================
// 2. STRUCTURED PARAMETER SCHEMAS (ONLY Steppers & Selects — NO Free-Text)
// =============================================================================

const CHIP_PARAM_SCHEMAS = Object.freeze({
  S_RADAR: [
    { key: 'rangeM', label: 'Reichweite', type: 'stepper', defaultVal: 20, min: 10, max: 30, step: 10, unit: 'm' },
    { key: 'filter', label: 'Filter', type: 'select', defaultVal: 'Feind', options: ['Feind', 'Freund', 'Ziel', 'Gefahr'] },
  ],
  S_THREAT: [
    { key: 'rangeM', label: 'Radius', type: 'stepper', defaultVal: 10, min: 5, max: 15, step: 5, unit: 'm' },
  ],
  S_COVER: [
    { key: 'rangeM', label: 'Suchradius', type: 'stepper', defaultVal: 10, min: 5, max: 10, step: 5, unit: 'm' },
  ],
  S_OBJECTIVE: [
    { key: 'target', label: 'Zieltyp', type: 'select', defaultVal: 'Relais', options: ['Relais', 'Extraktion', 'Pedestal', 'Schott', 'Resupply'] },
  ],
  S_ALLY: [
    { key: 'rangeM', label: 'Scan-Radius', type: 'stepper', defaultVal: 15, min: 5, max: 30, step: 5, unit: 'm' },
    { key: 'filter', label: 'Bedarf', type: 'select', defaultVal: 'Reparatur', options: ['Reparatur', 'Ammo', 'Beliebig'] },
  ],
  S_SOUND: [
    { key: 'rangeM', label: 'Hörweite', type: 'stepper', defaultVal: 15, min: 10, max: 25, step: 5, unit: 'm' },
  ],
  S_ROLE: [
    { key: 'role', label: 'Cluster-Rolle', type: 'select', defaultVal: 'front', options: ['front', 'mid', 'back', 'flank'] },
  ],
  S_CROWD_COUNT: [
    { key: 'minEnemies', label: 'Min. Feinde', type: 'stepper', defaultVal: 3, min: 2, max: 5, step: 1, unit: '' },
    { key: 'rangeM', label: 'Radius', type: 'stepper', defaultVal: 10, min: 5, max: 15, step: 5, unit: 'm' },
  ],
  A_MOVE: [
    { key: 'tempo', label: 'Tempo', type: 'select', defaultVal: 'Normal', options: ['Vorsichtig', 'Normal', 'Sprint'] },
  ],
  A_FIRE: [
    { key: 'mode', label: 'Feuermodus', type: 'select', defaultVal: 'Salve', options: ['Einzelschuss', 'Salve', 'Sperrfeuer'] },
  ],
  A_WAIT: [
    { key: 'durationSec', label: 'Dauer', type: 'stepper', defaultVal: 5, min: 3, max: 10, step: 1, unit: 's' },
  ],
  A_PEEK: [
    { key: 'peekSec', label: 'Peek-Zeit', type: 'stepper', defaultVal: 1, min: 1, max: 2, step: 1, unit: 's' },
  ],
  A_RETREAT: [
    { key: 'distM', label: 'Distanz', type: 'stepper', defaultVal: 5, min: 5, max: 10, step: 5, unit: 'm' },
  ],
  A_FLANK: [
    { key: 'side', label: 'Richtung', type: 'select', defaultVal: 'links', options: ['links', 'rechts'] },
    { key: 'distM', label: 'Bogenweite', type: 'stepper', defaultVal: 10, min: 6, max: 16, step: 2, unit: 'm' },
  ],
  A_MINE: [
    { key: 'mineType', label: 'Minentyp', type: 'select', defaultVal: 'MINE_PROX', options: ['MINE_PROX', 'MINE_C4'] },
  ],
  A_TOW_OR_ESCORT: [
    { key: 'distM', label: 'Eskort-Abstand', type: 'stepper', defaultVal: 3, min: 2, max: 6, step: 1, unit: 'm' },
  ],
  A_BURROW: [
    { key: 'rangeM', label: 'Tunnel-Reichweite', type: 'stepper', defaultVal: 18, min: 12, max: 26, step: 2, unit: 'm' },
  ],
  A_BURROW_MINE: [
    { key: 'mineType', label: 'Hinterhalt-Mine', type: 'select', defaultVal: 'MINE_GLUE', options: ['MINE_GLUE', 'MINE_PROX'] },
  ],
  C_HP_BELOW: [
    { key: 'thresholdPct', label: 'HP unter', type: 'stepper', defaultVal: 40, min: 20, max: 60, step: 5, unit: '%' },
  ],
  C_HP_ABOVE: [
    { key: 'thresholdPct', label: 'HP über', type: 'stepper', defaultVal: 60, min: 40, max: 80, step: 10, unit: '%' },
  ],
  C_ENEMY_NEAR: [
    { key: 'rangeM', label: 'Distanz', type: 'stepper', defaultVal: 10, min: 5, max: 15, step: 5, unit: 'm' },
  ],
  C_NO_ENEMY: [
    { key: 'rangeM', label: 'Sicherheitsradius', type: 'stepper', defaultVal: 10, min: 10, max: 20, step: 10, unit: 'm' },
  ],
  C_AMMO_LOW: [
    { key: 'thresholdPct', label: 'Munition unter', type: 'stepper', defaultVal: 25, min: 25, max: 50, step: 25, unit: '%' },
  ],
  F_REPORT: [
    { key: 'topic', label: 'Meldung', type: 'select', defaultVal: 'Feindkontakt', options: ['Feindkontakt', 'Position', 'HP kritisch'] },
  ],
  F_REQUEST: [
    { key: 'topic', label: 'Anforderung', type: 'select', defaultVal: 'Deckung', options: ['Deckung', 'Feuer', 'Ammo', 'Reparatur'] },
  ],
  F_SYNC: [
    { key: 'waitRangeM', label: 'Sammel-Radius', type: 'stepper', defaultVal: 10, min: 5, max: 15, step: 5, unit: 'm' },
  ],
});

const CHIP_COMPAT_NOTES = Object.freeze({
  A_SHIELD: ['aegis'],
  A_HEAL: ['engi'],
  A_RESUPPLY_ALLY: ['mule'],
  A_PLACE_MINE: ['mine_dog'],
  A_OVERLOAD: ['juggernaut'],
  A_BURROW: ['mole_sapper'],
  A_PLANT_C4: ['mole_sapper'],
  A_BURROW_MINE: ['mole_sapper'],
  A_SAPPER_DETONATE: ['mole_sapper'],
  A_GROUND_SLAM: ['juggernaut', 'siege_tank'],
  A_RECOVER_CORE: ['engi', 'mule'],
  A_TOW_ALLY: ['light_apc', 'siege_tank', 'mule'],
});

export function getChipParamDefs(chipId) {
  return CHIP_PARAM_SCHEMAS[chipId] ?? [];
}

function getDefaultParams(chipId) {
  const out = {};
  for (const d of getChipParamDefs(chipId)) {
    out[d.key] = d.defaultVal;
  }
  return out;
}

// =============================================================================
// 3. DIAGNOSTICS, ORDER STAGE RULES & OVERCLOCK SYNERGY DETECTION
// =============================================================================

export const CHIP_STAGE_ORDER = Object.freeze({
  SENSOR: 0,
  BEDINGUNG: 1,
  AKTION: 2,
  FUNK: 2,
});

export const CHIP_CATEGORY_ORDER = Object.freeze(['SENSOR', 'BEDINGUNG', 'AKTION', 'FUNK']);

export function isChipCompatibleWithChassis(chipId, chassisId) {
  const def = CHIP_CATALOG[chipId];
  if (!def) return false;
  if (!chassisId) return true;
  if (Array.isArray(def.forbiddenChassis) && def.forbiddenChassis.includes(chassisId)) return false;
  if (Array.isArray(def.allowedChassis) && def.allowedChassis.length > 0 && !def.allowedChassis.includes(chassisId)) {
    return false;
  }
  return true;
}

export const CHIP_ERROR_BADGES = Object.freeze({
  NEVER_FIRED: { key: 'NEVER_FIRED', code: '!', cls: 'tw-err-never', label: 'Nie gefeuert' },
  ALWAYS_FIRED: { key: 'ALWAYS_FIRED', code: '!!', cls: 'tw-err-always', label: 'Feuert ständig' },
  COND_NEVER_TRUE: { key: 'COND_NEVER_TRUE', code: '?', cls: 'tw-err-cond', label: 'Bedingung nie wahr' },
  SHADOWED: { key: 'SHADOWED', code: '↓', cls: 'tw-err-shadow', label: 'Von höherer Prio überschattet' },
  UNREACHABLE: { key: 'UNREACHABLE', code: 'X', cls: 'tw-err-unreach', label: 'Unerreichbar' },
  INVALID_ORDER: { key: 'INVALID_ORDER', code: 'ORD', cls: 'tw-err-unreach', label: 'Falsche Chip-Reihenfolge (SENSOR → BEDINGUNG → AKTION/FUNK)' },
  ORPHAN_WITHOUT_ACTION: { key: 'ORPHAN_WITHOUT_ACTION', code: '∅', cls: 'tw-err-never', label: 'Sensor/Bedingung ohne Aktion in dieser Zeile' },
  COMPETING_ACTIONS: { key: 'COMPETING_ACTIONS', code: '⚔', cls: 'tw-err-always', label: 'Konkurrierende Aktionen in derselben Zeile' },
  CHASSIS_INCOMPATIBLE: { key: 'CHASSIS_INCOMPATIBLE', code: 'CHS', cls: 'tw-err-unreach', label: 'Nicht kompatibel mit diesem Chassis' },
});

const CHIP_ERROR_SOLUTIONS = Object.freeze({
  NEVER_FIRED: 'Lockere die Bedingungen dieser Zeile (z. B. größere Reichweite oder höhere HP-Schwelle) oder schiebe die Zeile höher.',
  ALWAYS_FIRED: 'Ergänze eine Bedingung (z. B. C_ENEMY_NEAR, C_HAS_LOS oder C_HP_BELOW), damit diese Aktion nicht jeden Tick feuert.',
  COND_NEVER_TRUE: 'Entferne widersprüchliche Bedingungen (z. B. C_NO_LOS + C_HAS_LOS, C_ENEMY_NEAR + C_NO_ENEMY oder HP_BELOW <= HP_ABOVE).',
  SHADOWED: 'Gib der darüberliegenden Prioritätszeile eine Bedingung oder verschiebe diese Zeile über die unbedingte Aktion.',
  UNREACHABLE: 'Prüfe die Chip-ID oder verschiebe den Chip aus dem [ACE-RESERVE-SLOT] (erst ab 3 Veteran-Sternen aktiv) in PRIO 1–5.',
  INVALID_ORDER: 'Halte die Reihenfolge SENSOR → BEDINGUNG → AKTION/FUNK innerhalb jeder Prioritätszeile ein.',
  ORPHAN_WITHOUT_ACTION: 'Füge dieser Zeile mindestens einen AKTION- oder FUNK-Chip hinzu (z. B. A_FIRE, A_MOVE oder F_MARK).',
  COMPETING_ACTIONS: 'Nutze maximal 1 AKTION-Chip pro Prioritätszeile und lege weitere Aktionen in eine eigene Prioritätszeile.',
  CHASSIS_INCOMPATIBLE: 'Entferne den inkompatiblen Chip oder wähle einen für dieses Chassis zugelassenen Ersatz-Chip.',
  BUDGET: 'Entferne teure Chips oder tausche gegen günstigere Varianten (0–1 PT), bis das Command-Budget eingehalten ist.',
});

const CHIP_ERROR_CODE_TO_KEY = Object.freeze(
  Object.fromEntries(Object.values(CHIP_ERROR_BADGES).map((b) => [b.code, b.key])),
);

export function getChipErrorSolution(err) {
  const key = err?.key || CHIP_ERROR_CODE_TO_KEY[String(err?.code ?? '')] || '';
  if (key && CHIP_ERROR_SOLUTIONS[key]) return CHIP_ERROR_SOLUTIONS[key];
  const rawCode = String(err?.code ?? '').toUpperCase();
  if (rawCode.includes('BUDGET')) return CHIP_ERROR_SOLUTIONS.BUDGET;
  if (rawCode.includes('ACE')) return CHIP_ERROR_SOLUTIONS.UNREACHABLE;
  if (rawCode.includes('NO_ACTION') || rawCode.includes('NO_MOVE')) return CHIP_ERROR_SOLUTIONS.ORPHAN_WITHOUT_ACTION;
  return 'Prüfe Reihenfolge (SENSOR → BEDINGUNG → AKTION/FUNK), Chassis-Kompatibilität und Bedingungen dieser Zeile.';
}

/**
 * Pure deterministic static analyzer for a bot's chip stack (returns Map<slotIndex, badge[]>).
 */
export function analyzeChipStack(stack = [], bot = {}) {
  const diagnostics = new Map();
  const rowGroups = new Map();

  for (let i = 0; i < stack.length; i += 1) {
    const slot = stack[i];
    const def = CHIP_CATALOG[slot?.chipId];
    const errs = [];
    if (!def) {
      errs.push(CHIP_ERROR_BADGES.UNREACHABLE);
      diagnostics.set(i, errs);
      continue;
    }

    const rowKey = slot.isAceReserve
      ? 'ACE'
      : (Number.isFinite(Number(slot.prio)) ? `PRIO_${Math.round(Number(slot.prio))}` : `SLOT_${i}`);
    if (!rowGroups.has(rowKey)) rowGroups.set(rowKey, []);
    rowGroups.get(rowKey).push({ i, slot, def });

    const conds = Array.isArray(slot.conditions) ? slot.conditions : [];
    const hasConflict =
      (conds.includes('C_HP_BELOW_30') && conds.includes('C_HP_ABOVE_70')) ||
      (conds.includes('C_NO_LOS') && conds.includes('C_HAS_LOS')) ||
      (conds.includes('C_ENEMY_NEAR') && conds.includes('C_NO_ENEMY')) ||
      (conds.includes('C_HP_BELOW') && conds.includes('C_HP_ABOVE') &&
        Number(slot.condParams?.C_HP_BELOW?.thresholdPct ?? 40) <= Number(slot.condParams?.C_HP_ABOVE?.thresholdPct ?? 60));

    if (hasConflict) {
      errs.push(CHIP_ERROR_BADGES.COND_NEVER_TRUE);
    }

    // Telemetry-based checks
    if (slot.telemetry?.fires === 0 && slot.telemetry?.ticks > 20) {
      errs.push(CHIP_ERROR_BADGES.NEVER_FIRED);
    }
    if (slot.telemetry?.fires > 0 && slot.telemetry?.fires === slot.telemetry?.ticks) {
      errs.push(CHIP_ERROR_BADGES.ALWAYS_FIRED);
    }

    // Unreachable if requires Ace slot without 3-star veteran
    if (slot.isAceReserve && (bot?.veteranStars ?? 0) < 3) {
      errs.push(CHIP_ERROR_BADGES.UNREACHABLE);
    }

    // Chassis compatibility check
    if (bot?.chassisId && !isChipCompatibleWithChassis(slot.chipId, bot.chassisId)) {
      errs.push(CHIP_ERROR_BADGES.CHASSIS_INCOMPATIBLE);
    }

    diagnostics.set(i, errs);
  }

  // Row-level checks: shadowing (per-row), stage ordering, orphan sensors/conditions, competing actions
  let unconditionalActionRowSeen = false;
  for (const entries of rowGroups.values()) {
    let maxStageSeen = -1;
    let hasActionOrFunk = false;
    const actionIndices = [];

    if (unconditionalActionRowSeen) {
      for (const { i, def } of entries) {
        if (def.category === 'AKTION' || def.category === 'FUNK') {
          const arr = diagnostics.get(i) ?? [];
          if (!arr.includes(CHIP_ERROR_BADGES.SHADOWED)) arr.push(CHIP_ERROR_BADGES.SHADOWED);
          diagnostics.set(i, arr);
        }
      }
    }

    for (const { i, def } of entries) {
      const stage = CHIP_STAGE_ORDER[def.category] ?? 0;
      if (stage < maxStageSeen) {
        const arr = diagnostics.get(i) ?? [];
        if (!arr.includes(CHIP_ERROR_BADGES.INVALID_ORDER)) arr.push(CHIP_ERROR_BADGES.INVALID_ORDER);
        diagnostics.set(i, arr);
      } else {
        maxStageSeen = stage;
      }
      if (def.category === 'AKTION' || def.category === 'FUNK') hasActionOrFunk = true;
      if (def.category === 'AKTION') actionIndices.push(i);
    }

    const rowHasGate = entries.some(({ slot, def }) => (
      def.category === 'SENSOR'
      || def.category === 'BEDINGUNG'
      || (Array.isArray(slot.conditions) && slot.conditions.length > 0)
    ));
    const rowHasAction = entries.some(({ def }) => def.category === 'AKTION');
    if (!rowHasGate && rowHasAction) {
      unconditionalActionRowSeen = true;
    }

    if (!hasActionOrFunk) {
      for (const { i, def } of entries) {
        if (def.category === 'SENSOR' || def.category === 'BEDINGUNG') {
          const arr = diagnostics.get(i) ?? [];
          if (!arr.includes(CHIP_ERROR_BADGES.ORPHAN_WITHOUT_ACTION)) arr.push(CHIP_ERROR_BADGES.ORPHAN_WITHOUT_ACTION);
          diagnostics.set(i, arr);
        }
      }
    }

    if (actionIndices.length >= 2) {
      for (const idx of actionIndices) {
        const arr = diagnostics.get(idx) ?? [];
        if (!arr.includes(CHIP_ERROR_BADGES.COMPETING_ACTIONS)) arr.push(CHIP_ERROR_BADGES.COMPETING_ACTIONS);
        diagnostics.set(idx, arr);
      }
    }
  }

  return diagnostics;
}

/**
 * Checks OVERCLOCK_SYNERGIES.synergies across both slot.chipId AND slot.conditions[].
 */
export function detectActiveOverclock(stack = [], bot = {}) {
  const ids = new Set();
  for (const slot of stack ?? []) {
    if (slot?.chipId) ids.add(slot.chipId);
    if (Array.isArray(slot?.conditions)) {
      for (const cid of slot.conditions) {
        if (cid) ids.add(cid);
      }
    }
  }

  const table = OVERCLOCK_SYNERGIES.synergies ?? OVERCLOCK_SYNERGIES;
  const matches = [];
  for (const [key, syn] of Object.entries(table)) {
    const reqs = syn?.chips ?? syn?.requiredChips ?? [];
    if (Array.isArray(reqs) && reqs.length > 0 && reqs.every((c) => ids.has(c))) {
      const matchesChassis = !bot?.chassisId || bot.chassisId === key;
      matches.push({
        key,
        chassisId: key,
        chips: [...reqs],
        effect: syn.effect ?? `+${Math.round((OVERCLOCK_SYNERGIES.specializationBonus ?? 0.1) * 100)}%`,
        matchesChassis,
      });
    }
  }
  matches.sort((a, b) => Number(b.matchesChassis) - Number(a.matchesChassis));
  return matches;
}

function renderSegmentedBudgetBar(used, max) {
  const totalSegs = Math.max(8, Math.min(16, max || 10));
  const filled = Math.min(totalSegs, Math.round((used / Math.max(1, max)) * totalSegs));
  const over = used > max;
  let html = '<span class="tw-stat-bar">';
  for (let i = 0; i < totalSegs; i += 1) {
    const cls = i < filled ? (over ? 'tw-stat-seg is-danger' : 'tw-stat-seg is-gold') : 'tw-stat-seg';
    html += `<span class="${cls}"></span>`;
  }
  html += '</span>';
  return html;
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// =============================================================================
// 4. 5 FIXED PRIORITY ROWS & PURE MULTI-CHIP STACK HELPERS
// =============================================================================

export const MAX_CHIPS_PER_ROW = 6;

export const PRIORITY_ROWS = Object.freeze([
  Object.freeze({ prio: 5, targetKey: 'PRIO_5', label: 'PRIO 5', role: 'Überleben / Notfall' }),
  Object.freeze({ prio: 4, targetKey: 'PRIO_4', label: 'PRIO 4', role: 'Akute Bedrohung / Kampf' }),
  Object.freeze({ prio: 3, targetKey: 'PRIO_3', label: 'PRIO 3', role: 'Mission / Ziel / Schott' }),
  Object.freeze({ prio: 2, targetKey: 'PRIO_2', label: 'PRIO 2', role: 'Support / Nachschub / Bergung' }),
  Object.freeze({ prio: 1, targetKey: 'PRIO_1', label: 'PRIO 1', role: 'Erkundung / Standard' }),
]);

function parseTargetKey(targetKey = 'PRIO_5') {
  if (targetKey === 'ACE') return { isAceReserve: true, prio: 5, targetKey: 'ACE' };
  const m = /^PRIO_([1-5])$/.exec(String(targetKey));
  const prio = m ? parseInt(m[1], 10) : 5;
  return { isAceReserve: false, prio, targetKey: `PRIO_${prio}` };
}

function getTargetLabel(targetKey) {
  if (targetKey === 'ACE') return 'ACE';
  const { prio } = parseTargetKey(targetKey);
  return `PRIO ${prio}`;
}

function slotMatchesTarget(slot, targetKey) {
  if (!slot) return false;
  if (targetKey === 'ACE') return Boolean(slot.isAceReserve);
  const { prio } = parseTargetKey(targetKey);
  return !slot.isAceReserve && Number(slot.prio) === prio;
}

const CANONICAL_CATEGORY_SORT = Object.freeze({
  SENSOR: 0,
  BEDINGUNG: 1,
  AKTION: 2,
  FUNK: 3,
});

export function normalizeBotChipStack(bot) {
  if (!bot) return [];
  if (!Array.isArray(bot.chipStack)) bot.chipStack = [];
  if (!bot.envReflex) bot.envReflex = 'AUTO_TACTICAL';

  let regularIdx = 0;
  const wrapped = bot.chipStack
    .filter((slot) => slot && typeof slot === 'object' && slot.chipId)
    .map((slot, origIdx) => {
      const isAceReserve = Boolean(slot.isAceReserve);
      const rawPrio = slot.prio;
      const numPrio = Number(rawPrio);
      let prio;
      if (rawPrio !== undefined && rawPrio !== null && Number.isFinite(numPrio) && numPrio >= 1 && numPrio <= 5) {
        prio = Math.round(numPrio);
      } else {
        prio = isAceReserve ? 5 : Math.max(1, 5 - regularIdx);
      }
      if (!isAceReserve) regularIdx += 1;

      slot.isAceReserve = isAceReserve;
      slot.prio = prio;
      if (!slot.params || typeof slot.params !== 'object') slot.params = getDefaultParams(slot.chipId);
      if (!Array.isArray(slot.conditions)) slot.conditions = [];
      if (!slot.condParams || typeof slot.condParams !== 'object') slot.condParams = {};
      return { slot, origIdx };
    });

  wrapped.sort((a, b) => {
    if (a.slot.isAceReserve !== b.slot.isAceReserve) {
      return a.slot.isAceReserve ? 1 : -1;
    }
    if (!a.slot.isAceReserve && a.slot.prio !== b.slot.prio) {
      return b.slot.prio - a.slot.prio;
    }
    const catA = CHIP_CATALOG[a.slot.chipId]?.category ?? 'SENSOR';
    const catB = CHIP_CATALOG[b.slot.chipId]?.category ?? 'SENSOR';
    const sortA = CANONICAL_CATEGORY_SORT[catA] ?? 9;
    const sortB = CANONICAL_CATEGORY_SORT[catB] ?? 9;
    if (sortA !== sortB) return sortA - sortB;
    return a.origIdx - b.origIdx;
  });

  bot.chipStack.splice(0, bot.chipStack.length, ...wrapped.map((w) => w.slot));
  return bot.chipStack;
}

export function getRowEntries(stack = [], targetKey = 'PRIO_5') {
  const out = [];
  for (let i = 0; i < stack.length; i += 1) {
    if (slotMatchesTarget(stack[i], targetKey)) {
      out.push({ slot: stack[i], idx: i });
    }
  }
  return out;
}

export function countRowChips(stack = [], targetKey = 'PRIO_5') {
  return getRowEntries(stack, targetKey).reduce(
    (sum, { slot }) => sum + 1 + (Array.isArray(slot.conditions) ? slot.conditions.length : 0),
    0,
  );
}

export function rowContainsChip(stack = [], targetKey = 'PRIO_5', chipId = '') {
  if (!chipId) return false;
  return getRowEntries(stack, targetKey).some(
    ({ slot }) => slot.chipId === chipId || (Array.isArray(slot.conditions) && slot.conditions.includes(chipId)),
  );
}

export function getRowStageState(stack = [], targetKey = 'PRIO_5') {
  const target = parseTargetKey(targetKey);
  const entries = getRowEntries(stack, target.targetKey);
  let hasSensor = false;
  let hasCondition = false;
  let hasAction = false;
  let hasFunk = false;
  let maxStage = -1;
  let mainCount = 0;
  let count = 0;

  for (const { slot } of entries) {
    const cat = CHIP_CATALOG[slot?.chipId]?.category;
    const conds = Array.isArray(slot?.conditions) ? slot.conditions : [];
    count += 1 + conds.length;
    if (cat === 'SENSOR') {
      hasSensor = true;
      mainCount += 1;
      maxStage = Math.max(maxStage, 0);
    } else if (cat === 'BEDINGUNG') {
      hasCondition = true;
      maxStage = Math.max(maxStage, 1);
    } else if (cat === 'AKTION') {
      hasAction = true;
      mainCount += 1;
      maxStage = Math.max(maxStage, 2);
    } else if (cat === 'FUNK') {
      hasFunk = true;
      mainCount += 1;
      maxStage = Math.max(maxStage, 2);
    }
    if (conds.length > 0) {
      hasCondition = true;
      if (maxStage < 1) maxStage = 1;
    }
  }

  let allowedCategories;
  if (!target.isAceReserve && count >= MAX_CHIPS_PER_ROW) {
    allowedCategories = [];
  } else if (target.isAceReserve && mainCount >= 1) {
    allowedCategories = maxStage <= 1 ? ['BEDINGUNG'] : [];
  } else if (maxStage <= 0) {
    allowedCategories = ['SENSOR', 'BEDINGUNG', 'AKTION', 'FUNK'];
  } else if (maxStage === 1) {
    allowedCategories = ['BEDINGUNG', 'AKTION', 'FUNK'];
  } else if (hasAction && hasFunk) {
    allowedCategories = [];
  } else if (hasAction) {
    allowedCategories = ['FUNK'];
  } else if (hasFunk) {
    allowedCategories = ['AKTION'];
  } else {
    allowedCategories = ['AKTION', 'FUNK'];
  }

  return {
    maxStage,
    hasSensor,
    hasCondition,
    hasAction,
    hasFunk,
    count,
    mainCount,
    allowedCategories,
  };
}

export function canInsertChipIntoRow(bot, chipId, targetKey = 'PRIO_5', options = {}) {
  const { unlockedChips = null, checkChassis = true, checkOrder = true } = options ?? {};
  const def = CHIP_CATALOG[chipId];
  if (!def) return { allowed: false, reason: 'unknown_chip', message: `Unbekannter Chip: ${chipId}` };
  if (unlockedChips && !unlockedChips.has(chipId)) {
    return { allowed: false, reason: 'locked', message: `Chip gesperrt (${def.unlock ?? 'Shop'})` };
  }
  if (checkChassis && bot?.chassisId && !isChipCompatibleWithChassis(chipId, bot.chassisId)) {
    return {
      allowed: false,
      reason: 'incompatible_chassis',
      message: `${chipId} ist nicht kompatibel mit ${String(bot.chassisId).toUpperCase()}.`,
    };
  }
  const stack = Array.isArray(bot?.chipStack) ? bot.chipStack : [];
  const target = parseTargetKey(targetKey);
  const lbl = getTargetLabel(target.targetKey);

  if (rowContainsChip(stack, target.targetKey, chipId)) {
    return { allowed: false, reason: 'duplicate_in_row', message: `${chipId} ist bereits in ${lbl}.` };
  }

  const stageState = getRowStageState(stack, target.targetKey);
  if (target.isAceReserve && def.category !== 'BEDINGUNG' && stageState.mainCount >= 1) {
    return { allowed: false, reason: 'ace_full', message: 'Im [ACE-RESERVE-SLOT] ist maximal 1 Haupt-Chip erlaubt.' };
  }
  if (!target.isAceReserve && stageState.count >= MAX_CHIPS_PER_ROW) {
    return { allowed: false, reason: 'row_full', message: `${lbl} ist voll (max. ${MAX_CHIPS_PER_ROW} Chips).` };
  }

  if (checkOrder) {
    const chipStage = CHIP_STAGE_ORDER[def.category] ?? 0;
    if (chipStage < stageState.maxStage) {
      return {
        allowed: false,
        reason: 'invalid_order',
        message: `Reihenfolge: SENSOR → BEDINGUNG → AKTION/FUNK (${def.category} nach Stufe ${stageState.maxStage} nicht erlaubt).`,
      };
    }
    if (def.category === 'AKTION' && stageState.hasAction) {
      return {
        allowed: false,
        reason: 'competing_action',
        message: `In ${lbl} ist bereits ein AKTION-Chip vorhanden.`,
      };
    }
    if (def.category === 'FUNK' && stageState.hasFunk) {
      return {
        allowed: false,
        reason: 'competing_funk',
        message: `In ${lbl} ist bereits ein FUNK-Chip vorhanden.`,
      };
    }
  }

  return { allowed: true, reason: 'ok', message: '' };
}

export function getInsertableChipsForRow(bot, targetKey = 'PRIO_5', options = {}) {
  return CHIP_IDS.filter((id) => canInsertChipIntoRow(bot, id, targetKey, options).allowed);
}

export function getInsertableCategoriesForRow(bot, targetKey = 'PRIO_5', options = {}) {
  const insertable = getInsertableChipsForRow(bot, targetKey, options);
  const present = new Set(insertable.map((id) => CHIP_CATALOG[id]?.category).filter(Boolean));
  return CHIP_CATEGORY_ORDER.filter((cat) => present.has(cat));
}

function formatParamSummary(chipId, params = {}) {
  const schema = getChipParamDefs(chipId);
  if (schema.length === 0) return '';
  return schema
    .map((p) => `${params?.[p.key] ?? p.defaultVal}${p.unit ?? ''}`)
    .join(' · ');
}

export function describePriorityRowLogic(stack = [], targetKey = 'PRIO_5', rowMeta = null) {
  const target = parseTargetKey(targetKey);
  const meta = rowMeta ?? PRIORITY_ROWS.find((r) => r.targetKey === target.targetKey) ?? {
    label: target.isAceReserve ? 'ACE-RESERVE' : getTargetLabel(target.targetKey),
    role: target.isAceReserve ? '3-Sterne-Veteran Bonus (+1 PT)' : 'Prioritätszeile',
  };
  const entries = getRowEntries(stack, target.targetKey);
  const title = `${meta.label} (${meta.role})`;
  if (entries.length === 0) {
    return {
      title,
      category: 'ZEILE',
      shortDesc: 'LEER — WIRD ÜBERSPRUNGEN',
      stats: `0/${MAX_CHIPS_PER_ROW} CHIPS · 0 PT`,
      proTip: 'REIHENFOLGE: SENSOR → BEDINGUNG → AKTION/FUNK',
    };
  }

  const sensors = [];
  const conds = [];
  const actions = [];
  let totalPts = 0;
  let chipCount = 0;

  for (const { slot } of entries) {
    const def = CHIP_CATALOG[slot.chipId];
    const cat = def?.category;
    const pSum = formatParamSummary(slot.chipId, slot.params);
    const label = pSum ? `${slot.chipId} (${pSum})` : slot.chipId;
    totalPts += def?.points ?? 0;
    chipCount += 1;

    if (cat === 'SENSOR') sensors.push(label);
    else if (cat === 'BEDINGUNG') conds.push(label);
    else actions.push(label);

    for (const cid of slot.conditions ?? []) {
      const cDef = CHIP_CATALOG[cid];
      const cpSum = formatParamSummary(cid, slot.condParams?.[cid]);
      conds.push(cpSum ? `${cid} (${cpSum})` : cid);
      totalPts += cDef?.points ?? 0;
      chipCount += 1;
    }
  }

  const sTxt = sensors.join(' + ');
  const cTxt = conds.join(' & ');
  const aTxt = actions.join(' + ');
  let shortDesc;
  if (actions.length === 0) {
    const lead = [sTxt, cTxt].filter(Boolean).join(' MIT ');
    shortDesc = `WENN ${lead} → (KEINE AKTION — WARTET AUF AKTION/FUNK)`;
  } else if (sensors.length > 0 && conds.length > 0) {
    shortDesc = `WENN ${sTxt} MIT ${cTxt} → ${aTxt}`;
  } else if (sensors.length > 0) {
    shortDesc = `WENN ${sTxt} → ${aTxt}`;
  } else if (conds.length > 0) {
    shortDesc = `WENN ${cTxt} → ${aTxt}`;
  } else {
    shortDesc = `IMMER → ${aTxt}`;
  }

  const stageState = getRowStageState(stack, target.targetKey);
  const allowedHint = stageState.allowedCategories.join(' / ');
  return {
    title,
    category: target.isAceReserve ? 'ACE' : 'PRIO',
    shortDesc,
    stats: `${chipCount}/${MAX_CHIPS_PER_ROW} CHIPS · ${totalPts} PT`,
    proTip: `NÄCHSTE ERLAUBTE CHIPS: ${allowedHint}`,
  };
}

export function addChipToPriorityRow(bot, chipId, targetKey = 'PRIO_5', options = {}) {
  if (!bot) return { ok: false, reason: 'no_bot', message: 'Kein Bot ausgewählt.' };
  const def = CHIP_CATALOG[chipId];
  if (!def) return { ok: false, reason: 'unknown_chip', message: `Unbekannter Chip: ${chipId}` };
  const {
    unlockedChips = null,
    preferredSlotIdx = null,
    params = null,
    enforceOrder = true,
    enforceChassis = false,
  } = options ?? {};

  normalizeBotChipStack(bot);
  const target = parseTargetKey(targetKey);
  const check = canInsertChipIntoRow(bot, chipId, target.targetKey, {
    unlockedChips,
    checkChassis: Boolean(enforceChassis),
    checkOrder: Boolean(enforceOrder),
  });
  if (!check.allowed) {
    return { ok: false, reason: check.reason, message: check.message };
  }

  const rowEntries = getRowEntries(bot.chipStack, target.targetKey);

  if (def.category === 'BEDINGUNG') {
    let hostEntry = null;
    if (preferredSlotIdx !== null && preferredSlotIdx !== undefined) {
      const cand = rowEntries.find((e) => e.idx === preferredSlotIdx);
      if (cand && ['AKTION', 'FUNK'].includes(CHIP_CATALOG[cand.slot.chipId]?.category)) {
        hostEntry = cand;
      }
    }
    if (!hostEntry) {
      hostEntry = rowEntries.find((e) => ['AKTION', 'FUNK'].includes(CHIP_CATALOG[e.slot.chipId]?.category)) ?? null;
    }
    if (!hostEntry) {
      hostEntry = rowEntries.find((e) => CHIP_CATALOG[e.slot.chipId]?.category === 'SENSOR') ?? null;
    }

    if (hostEntry) {
      const hostSlot = hostEntry.slot;
      hostSlot.conditions = hostSlot.conditions ?? [];
      hostSlot.condParams = hostSlot.condParams ?? {};
      hostSlot.conditions.push(chipId);
      hostSlot.condParams[chipId] = params ? { ...params } : getDefaultParams(chipId);
      const condIdx = hostSlot.conditions.length - 1;
      normalizeBotChipStack(bot);
      return {
        ok: true,
        targetKey: target.targetKey,
        slotIdx: bot.chipStack.indexOf(hostSlot),
        condIdx,
        chipId,
      };
    }

    const standaloneSlot = {
      chipId,
      prio: target.prio,
      params: params ? { ...params } : getDefaultParams(chipId),
      conditions: [],
      condParams: {},
      isAceReserve: target.isAceReserve,
    };
    bot.chipStack.push(standaloneSlot);
    normalizeBotChipStack(bot);
    return {
      ok: true,
      targetKey: target.targetKey,
      slotIdx: bot.chipStack.indexOf(standaloneSlot),
      condIdx: null,
      chipId,
    };
  }

  // SENSOR / AKTION / FUNK
  const newSlot = {
    chipId,
    prio: target.prio,
    params: params ? { ...params } : getDefaultParams(chipId),
    conditions: [],
    condParams: {},
    isAceReserve: target.isAceReserve,
  };

  if (def.category === 'AKTION' || def.category === 'FUNK') {
    const toRemove = new Set();
    for (const { slot } of rowEntries) {
      const sCat = CHIP_CATALOG[slot.chipId]?.category;
      if (sCat === 'BEDINGUNG') {
        if (!newSlot.conditions.includes(slot.chipId)) {
          newSlot.conditions.push(slot.chipId);
          newSlot.condParams[slot.chipId] = slot.params ? { ...slot.params } : getDefaultParams(slot.chipId);
        }
        toRemove.add(slot);
      } else if (sCat === 'SENSOR' && Array.isArray(slot.conditions) && slot.conditions.length > 0) {
        for (const cid of slot.conditions) {
          if (!newSlot.conditions.includes(cid)) {
            newSlot.conditions.push(cid);
            newSlot.condParams[cid] = slot.condParams?.[cid] ? { ...slot.condParams[cid] } : getDefaultParams(cid);
          }
        }
        slot.conditions = [];
        slot.condParams = {};
      }
    }
    if (toRemove.size > 0) {
      bot.chipStack = bot.chipStack.filter((s) => !toRemove.has(s));
    }
  }

  bot.chipStack.push(newSlot);
  normalizeBotChipStack(bot);
  return {
    ok: true,
    targetKey: target.targetKey,
    slotIdx: bot.chipStack.indexOf(newSlot),
    condIdx: null,
    chipId,
  };
}

export function removeChipFromStack(bot, slotIdx, condIdx = null) {
  if (!bot || !Array.isArray(bot.chipStack) || slotIdx < 0 || slotIdx >= bot.chipStack.length) {
    return { ok: false, reason: 'invalid_slot' };
  }
  const slot = bot.chipStack[slotIdx];
  if (condIdx !== null && condIdx !== undefined && Number.isInteger(condIdx)) {
    if (!Array.isArray(slot.conditions) || condIdx < 0 || condIdx >= slot.conditions.length) {
      return { ok: false, reason: 'invalid_cond' };
    }
    const [removedCid] = slot.conditions.splice(condIdx, 1);
    if (slot.condParams && removedCid in slot.condParams) {
      delete slot.condParams[removedCid];
    }
    normalizeBotChipStack(bot);
    return { ok: true, removedChipId: removedCid, slotIdx };
  }

  const [removed] = bot.chipStack.splice(slotIdx, 1);
  const targetKey = removed.isAceReserve ? 'ACE' : `PRIO_${removed.prio ?? 5}`;
  const attached = Array.isArray(removed.conditions) ? removed.conditions : [];
  if (attached.length > 0) {
    const sameRowEntries = getRowEntries(bot.chipStack, targetKey);
    const nextAction = sameRowEntries.find((e) => ['AKTION', 'FUNK'].includes(CHIP_CATALOG[e.slot.chipId]?.category));
    if (nextAction) {
      nextAction.slot.conditions = nextAction.slot.conditions ?? [];
      nextAction.slot.condParams = nextAction.slot.condParams ?? {};
      for (const cid of attached) {
        if (!nextAction.slot.conditions.includes(cid)) {
          nextAction.slot.conditions.push(cid);
          nextAction.slot.condParams[cid] = removed.condParams?.[cid]
            ? { ...removed.condParams[cid] }
            : getDefaultParams(cid);
        }
      }
    } else {
      for (const cid of attached) {
        bot.chipStack.push({
          chipId: cid,
          prio: removed.prio ?? 5,
          params: removed.condParams?.[cid] ? { ...removed.condParams[cid] } : getDefaultParams(cid),
          conditions: [],
          condParams: {},
          isAceReserve: Boolean(removed.isAceReserve),
        });
      }
    }
  }
  normalizeBotChipStack(bot);
  return { ok: true, removedChipId: removed.chipId };
}

export function popLastChipFromPriorityRow(bot, targetKey = 'PRIO_5') {
  if (!bot || !Array.isArray(bot.chipStack)) return { ok: false, reason: 'invalid_bot', remainingCount: 0 };
  normalizeBotChipStack(bot);
  const entries = getRowEntries(bot.chipStack, targetKey);
  if (entries.length === 0) return { ok: false, reason: 'empty_row', remainingCount: 0 };

  // LIFO order respects canonical stage: remove AKTION/FUNK first, then attached/standalone BEDINGUNG, then SENSOR
  const actionOrFunkEntries = entries.filter((e) => {
    const cat = CHIP_CATALOG[e.slot.chipId]?.category;
    return cat === 'AKTION' || cat === 'FUNK';
  });
  let res;
  if (actionOrFunkEntries.length > 0) {
    const lastEntry = actionOrFunkEntries[actionOrFunkEntries.length - 1];
    res = removeChipFromStack(bot, lastEntry.idx, null);
  } else {
    const sensorWithCond = [...entries].reverse().find(
      (e) => CHIP_CATALOG[e.slot.chipId]?.category === 'SENSOR' && Array.isArray(e.slot.conditions) && e.slot.conditions.length > 0,
    );
    if (sensorWithCond) {
      res = removeChipFromStack(bot, sensorWithCond.idx, sensorWithCond.slot.conditions.length - 1);
    } else {
      const standaloneCondEntries = entries.filter((e) => CHIP_CATALOG[e.slot.chipId]?.category === 'BEDINGUNG');
      if (standaloneCondEntries.length > 0) {
        const lastCond = standaloneCondEntries[standaloneCondEntries.length - 1];
        res = removeChipFromStack(bot, lastCond.idx, null);
      } else {
        const lastSensor = entries[entries.length - 1];
        res = removeChipFromStack(bot, lastSensor.idx, null);
      }
    }
  }

  return {
    ...res,
    remainingCount: countRowChips(bot.chipStack, targetKey),
  };
}

export function clearPriorityRow(bot, targetKey = 'PRIO_5') {
  if (!bot || !Array.isArray(bot.chipStack)) return { ok: false, removedCount: 0 };
  const before = bot.chipStack.length;
  bot.chipStack = bot.chipStack.filter((s) => !slotMatchesTarget(s, targetKey));
  normalizeBotChipStack(bot);
  return { ok: true, removedCount: before - bot.chipStack.length };
}

export function swapPriorityRows(bot, prioA, prioB) {
  if (!bot || !Array.isArray(bot.chipStack)) return false;
  const a = Number(prioA);
  const b = Number(prioB);
  if (!Number.isInteger(a) || !Number.isInteger(b) || a < 1 || a > 5 || b < 1 || b > 5 || a === b) return false;
  normalizeBotChipStack(bot);
  for (const slot of bot.chipStack) {
    if (slot.isAceReserve) continue;
    if (slot.prio === a) slot.prio = b;
    else if (slot.prio === b) slot.prio = a;
  }
  normalizeBotChipStack(bot);
  return true;
}

export function moveChipToPriorityRow(bot, fromSlotIdx, fromCondIdx, targetKey) {
  if (!bot || !Array.isArray(bot.chipStack) || fromSlotIdx < 0 || fromSlotIdx >= bot.chipStack.length) {
    return { ok: false, reason: 'invalid_slot', message: 'Ungültiger Slot.' };
  }
  normalizeBotChipStack(bot);
  const srcSlot = bot.chipStack[fromSlotIdx];
  if (!srcSlot) return { ok: false, reason: 'invalid_slot', message: 'Ungültiger Slot.' };

  const target = parseTargetKey(targetKey);
  const srcTargetKey = srcSlot.isAceReserve ? 'ACE' : `PRIO_${srcSlot.prio}`;
  if (srcTargetKey === target.targetKey) {
    return { ok: true, targetKey: target.targetKey, slotIdx: fromSlotIdx, condIdx: fromCondIdx ?? null, unchanged: true };
  }

  // Move single attached condition tag
  if (fromCondIdx !== null && fromCondIdx !== undefined && Number.isInteger(fromCondIdx)) {
    const cid = srcSlot.conditions?.[fromCondIdx];
    if (!cid) return { ok: false, reason: 'invalid_cond', message: 'Bedingung nicht gefunden.' };
    if (rowContainsChip(bot.chipStack, target.targetKey, cid)) {
      return { ok: false, reason: 'duplicate_in_row', message: `${cid} ist bereits in ${getTargetLabel(target.targetKey)}.` };
    }
    if (!target.isAceReserve && countRowChips(bot.chipStack, target.targetKey) >= MAX_CHIPS_PER_ROW) {
      return { ok: false, reason: 'row_full', message: `${getTargetLabel(target.targetKey)} ist voll (max. ${MAX_CHIPS_PER_ROW} Chips).` };
    }
    const savedParams = srcSlot.condParams?.[cid] ? { ...srcSlot.condParams[cid] } : getDefaultParams(cid);
    removeChipFromStack(bot, fromSlotIdx, fromCondIdx);
    return addChipToPriorityRow(bot, cid, target.targetKey, { params: savedParams });
  }

  // Move slot (preserving params, conditions, condParams)
  const srcDef = CHIP_CATALOG[srcSlot.chipId];
  if (rowContainsChip(bot.chipStack, target.targetKey, srcSlot.chipId)) {
    return { ok: false, reason: 'duplicate_in_row', message: `${srcSlot.chipId} ist bereits in ${getTargetLabel(target.targetKey)}.` };
  }

  const attached = Array.isArray(srcSlot.conditions) ? [...srcSlot.conditions] : [];
  const rowEntries = getRowEntries(bot.chipStack, target.targetKey);
  if (target.isAceReserve && srcDef?.category !== 'BEDINGUNG') {
    const mainAceCount = rowEntries.filter((e) => CHIP_CATALOG[e.slot.chipId]?.category !== 'BEDINGUNG').length;
    if (mainAceCount >= 1) {
      return { ok: false, reason: 'ace_full', message: 'Im [ACE-RESERVE-SLOT] ist maximal 1 Haupt-Chip erlaubt.' };
    }
  } else if (!target.isAceReserve) {
    const newCount = countRowChips(bot.chipStack, target.targetKey) + 1 + attached.length;
    if (newCount > MAX_CHIPS_PER_ROW) {
      return { ok: false, reason: 'row_full', message: `${getTargetLabel(target.targetKey)} hat nicht genug Platz (max. ${MAX_CHIPS_PER_ROW} Chips).` };
    }
  }

  // If moving a standalone BEDINGUNG chip, delegate cleanly so it attaches to any AKTION/FUNK in target row
  if (srcDef?.category === 'BEDINGUNG') {
    const savedParams = srcSlot.params ? { ...srcSlot.params } : getDefaultParams(srcSlot.chipId);
    bot.chipStack.splice(fromSlotIdx, 1);
    normalizeBotChipStack(bot);
    return addChipToPriorityRow(bot, srcSlot.chipId, target.targetKey, { params: savedParams });
  }

  srcSlot.isAceReserve = target.isAceReserve;
  srcSlot.prio = target.prio;

  // If moving an AKTION/FUNK chip into a row with standalone BEDINGUNG chips, adopt them
  if (srcDef?.category === 'AKTION' || srcDef?.category === 'FUNK') {
    const toRemove = new Set();
    for (const { slot } of rowEntries) {
      if (CHIP_CATALOG[slot.chipId]?.category === 'BEDINGUNG') {
        if (!srcSlot.conditions.includes(slot.chipId)) {
          srcSlot.conditions.push(slot.chipId);
          srcSlot.condParams[slot.chipId] = slot.params ? { ...slot.params } : getDefaultParams(slot.chipId);
        }
        toRemove.add(slot);
      }
    }
    if (toRemove.size > 0) {
      bot.chipStack = bot.chipStack.filter((s) => !toRemove.has(s));
    }
  }

  normalizeBotChipStack(bot);
  return {
    ok: true,
    targetKey: target.targetKey,
    slotIdx: bot.chipStack.indexOf(srcSlot),
    condIdx: null,
    chipId: srcSlot.chipId,
  };
}

// =============================================================================
// 4B. 3-COLUMN CHIP EDITOR
// =============================================================================

export function resetBotChipsToDefaults(bot) {
  if (!bot) return [];
  const defaults = getDefaultChipStack(bot.chassisId);
  bot.chipStack = Array.isArray(defaults)
    ? defaults.map((slot) => ({
        ...slot,
        conditions: Array.isArray(slot.conditions) ? [...slot.conditions] : [],
        params: slot.params ? { ...slot.params } : {},
        ...(slot.condParams
          ? {
              condParams: Object.fromEntries(
                Object.entries(slot.condParams).map(([k, v]) => [k, { ...v }]),
              ),
            }
          : {}),
      }))
    : [];
  normalizeBotChipStack(bot);
  return bot.chipStack;
}

export function createChipEditor() {
  let containerEl = null;
  let botRef = null;
  let unlockedChips = new Set(CHIP_IDS);
  let categoryFilter = 'SENSOR';
  let searchQuery = '';
  let selectedTarget = 'PRIO_5';
  let selectedSlotIdx = -1;
  let selectedCondIdx = null;
  let previewLibChipId = null;
  let dragSlotIdx = null;
  let dragCondRef = null; // { slotIdx, condIdx }
  let dragLibChipId = null;
  let onChange = null;
  let onSave = null;
  let onBack = null;
  let scrapAmount = 0;
  let powerScore = 0;
  let combatLocked = false;
  let initialized = false;
  let saveFlashMsg = '';
  let botsList = [];
  let infoRowKey = null;
  let validationDetailOpen = false;
  let explainModalOpen = false;

  // Live 3D Hologram Preview state
  let holoRenderer = null;
  let holoScene = null;
  let holoCamera = null;
  let holoModel = null;
  let holoChassisId = null;
  let holoRaf = null;
  let holoCanvasRef = null;

  function ensureBotDefaults(bot) {
    if (!bot) return;
    if ((!Array.isArray(bot.chipStack) || bot.chipStack.length === 0) && bot.chassisId) {
      const defaults = getDefaultChipStack(bot.chassisId);
      if (Array.isArray(defaults) && defaults.length > 0) {
        bot.chipStack = defaults.map((slot) => ({
          ...slot,
          conditions: Array.isArray(slot.conditions) ? [...slot.conditions] : [],
          params: slot.params ? { ...slot.params } : {},
          ...(slot.condParams ? { condParams: { ...slot.condParams } } : {}),
        }));
      }
    }
    normalizeBotChipStack(bot);
    if (selectedSlotIdx >= bot.chipStack.length) {
      selectedSlotIdx = bot.chipStack.length - 1;
      selectedCondIdx = null;
    }
    if (selectedSlotIdx >= 0 && selectedCondIdx !== null) {
      const conds = bot.chipStack[selectedSlotIdx]?.conditions ?? [];
      if (selectedCondIdx >= conds.length) selectedCondIdx = null;
    }
  }

  function getPointBudget(bot) {
    const base = bot?.chipPointBudget ?? 10;
    const aceBonus = (bot?.veteranStars ?? 0) >= 3 ? 1 : 0;
    return { max: base + aceBonus, aceBonus };
  }

  function getUsedPoints(stack) {
    return (stack ?? []).reduce((sum, slot) => {
      const def = CHIP_CATALOG[slot?.chipId];
      const condPts = (slot?.conditions ?? []).reduce((cs, cid) => cs + (CHIP_CATALOG[cid]?.points ?? 0), 0);
      return sum + (def?.points ?? 0) + condPts;
    }, 0);
  }

  function countErrors(diagnostics) {
    let n = 0;
    for (const arr of diagnostics.values()) n += arr.length;
    return n;
  }

  function disposeHologram() {
    if (holoRaf && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(holoRaf);
      holoRaf = null;
    }
    if (holoModel) {
      holoScene?.remove(holoModel);
      disposeUnitGroup(holoModel);
      holoModel = null;
      holoChassisId = null;
    }
    if (holoRenderer) {
      holoRenderer.dispose?.();
      holoRenderer = null;
    }
    holoScene = null;
    holoCamera = null;
    holoCanvasRef = null;
  }

  function draw2DHologramFallback(canvas, chassisId) {
    const ctx = canvas.getContext?.('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#090f17';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(0, 216, 255, 0.14)';
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 20) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let y = 0; y < h; y += 20) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }
    ctx.strokeStyle = '#00D8FF';
    ctx.lineWidth = 2;
    const cx = w * 0.5;
    ctx.strokeRect(cx - 22, 42, 44, 48);
    ctx.strokeRect(cx - 12, 22, 24, 18);
    ctx.fillStyle = '#FFD600';
    ctx.fillRect(cx - 8, 28, 16, 4);
    ctx.strokeRect(cx - 18, 92, 12, 34);
    ctx.strokeRect(cx + 6, 92, 12, 34);
    ctx.fillStyle = '#00D8FF';
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`HOLO // ${String(chassisId || 'hunter').toUpperCase()}`, cx, h - 8);
  }

  function mountHologramPreview() {
    const canvas = containerEl?.querySelector?.('#tw-chip-hologram-canvas');
    if (!canvas || !botRef) return;
    const chassisId = botRef.chassisId ?? 'hunter';

    if (holoCanvasRef === canvas && holoChassisId === chassisId && holoRenderer) return;
    disposeHologram();
    holoCanvasRef = canvas;
    holoChassisId = chassisId;

    const canWebGL = typeof window !== 'undefined' && typeof WebGLRenderingContext !== 'undefined';
    if (!canWebGL) {
      draw2DHologramFallback(canvas, chassisId);
      return;
    }

    try {
      const w = Math.max(120, canvas.clientWidth || canvas.width || 260);
      const h = Math.max(90, canvas.clientHeight || canvas.height || 145);
      const aspect = w / Math.max(1, h);
      holoRenderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
      holoRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      holoRenderer.setSize(w, h, false);
      holoScene = new THREE.Scene();
      holoCamera = new THREE.PerspectiveCamera(40, aspect, 0.1, 60);

      holoScene.add(new THREE.AmbientLight(0xdbeafe, 1.0));
      holoScene.add(new THREE.HemisphereLight(0x88e8ff, 0x162230, 1.1));
      const keyLight = new THREE.DirectionalLight(0xffffff, 1.35);
      keyLight.position.set(3, 6, 4);
      holoScene.add(keyLight);
      const rimLight = new THREE.DirectionalLight(0x66b8ff, 0.65);
      rimLight.position.set(-4, 2, -4);
      holoScene.add(rimLight);

      holoModel = buildUnitModel(chassisId, {
        team: 'TEAM_BLUE',
        palette: COLORBLIND_PALETTES.STANDARD,
        presetId: 'standard',
        veteranRank: botRef.veteranStars ?? 0,
        hideSearchlightCone: true,
      });
      updateUnitAnimation(holoModel, {
        chassisId,
        isMoving: false,
        hoverHeight: 0,
        lowFlight: false,
        timeSec: 0,
        aegisShieldActive: chassisId === 'aegis',
      }, 0);
      const framing = computeUnitBoundingFraming(holoModel, 40, aspect);
      holoModel.position.sub(framing.center);
      const dist = framing.dist * 0.90;
      const pitch = 0.24;
      holoCamera.position.set(0, Math.sin(pitch) * dist, Math.cos(pitch) * dist);
      holoCamera.lookAt(0, 0, 0);
      holoScene.add(holoModel);

      let holoAnimTime = 0;
      let lastTs = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const baseSpeed = Math.max(1.5, CHASSIS_STATS[chassisId]?.speed ?? 1.5);
      const spin = (now) => {
        if (!holoRenderer || !holoScene || !holoCamera || !holoModel) return;
        const ts = typeof now === 'number' ? now : (typeof performance !== 'undefined' ? performance.now() : Date.now());
        const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
        lastTs = ts;
        holoAnimTime += dt;
        updateUnitAnimation(holoModel, {
          chassisId,
          isMoving: true,
          actualSpeed: baseSpeed,
          moveSpeed: baseSpeed,
          walkPhase: holoAnimTime * 7.5,
          timeSec: holoAnimTime,
          yaw: 0,
          turretYaw: Math.sin(holoAnimTime * 0.8) * 0.5,
          hoverHeight: 0,
          lowFlight: false,
          aegisShieldActive: chassisId === 'aegis',
        }, dt);
        holoModel.rotation.y += dt * 0.75;
        holoRenderer.render(holoScene, holoCamera);
        holoRaf = requestAnimationFrame(spin);
      };
      holoRaf = requestAnimationFrame(spin);
    } catch {
      disposeHologram();
      draw2DHologramFallback(canvas, chassisId);
    }
  }

  function renderParamControls(paramsObj, def) {
    const schema = getChipParamDefs(def.id);
    if (schema.length === 0) {
      return `<div class="tw-card-desc">${escapeHtml(def.params || 'Keine konfigurierbaren Parameter.')}</div>`;
    }
    return schema.map((p) => {
      const current = paramsObj?.[p.key] ?? p.defaultVal;
      if (p.type === 'stepper') {
        return `
          <div style="display:flex;justify-content:space-between;align-items:center;margin-top:6px;">
            <span>${escapeHtml(p.label)}</span>
            <div style="display:flex;align-items:center;gap:6px;">
              <button type="button" class="tw-btn" data-step="${p.key}:-${p.step}:${p.min}:${p.max}" ${combatLocked ? 'disabled' : ''}>-</button>
              <strong style="min-width:44px;text-align:center;">${current}${p.unit}</strong>
              <button type="button" class="tw-btn" data-step="${p.key}:${p.step}:${p.min}:${p.max}" ${combatLocked ? 'disabled' : ''}>+</button>
            </div>
          </div>
        `;
      }
      return `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:6px;">
          <span>${escapeHtml(p.label)}</span>
          <select class="tw-select" data-param-select="${p.key}" ${combatLocked ? 'disabled' : ''}>
            ${p.options.map((opt) => `<option value="${escapeHtml(opt)}" ${String(current) === String(opt) ? 'selected' : ''}>${escapeHtml(opt)}</option>`).join('')}
          </select>
        </div>
      `;
    }).join('');
  }

  function renderRowChips(entries, diagnostics, targetKey) {
    if (entries.length === 0) {
      return `<div class="tw-prio-empty">Leer — Zeile wählen &amp; links &quot;+&quot; klicken oder Chip hierher ziehen.</div>`;
    }

    const mainEntries = entries.filter((e) => CHIP_CATALOG[e.slot.chipId]?.category !== 'BEDINGUNG');
    const standaloneConds = entries.filter((e) => CHIP_CATALOG[e.slot.chipId]?.category === 'BEDINGUNG');
    const attachedConds = [];
    for (const { slot, idx } of entries) {
      const conds = Array.isArray(slot.conditions) ? slot.conditions : [];
      for (let cIdx = 0; cIdx < conds.length; cIdx += 1) {
        attachedConds.push({ cid: conds[cIdx], slotIdx: idx, cIdx, ownerId: slot.chipId, params: slot.condParams?.[conds[cIdx]] ?? {} });
      }
    }

    const mainHtml = mainEntries.map(({ slot, idx }) => {
      const def = CHIP_CATALOG[slot.chipId];
      const color = CHIP_CATEGORY_COLORS[def?.category] ?? '#00D8FF';
      const errs = diagnostics.get(idx) ?? [];
      const isSelected = selectedSlotIdx === idx && selectedCondIdx === null;
      const summary = formatParamSummary(slot.chipId, slot.params);
      return `
        <div class="tw-row-chip-pill${isSelected ? ' is-selected' : ''}"
             draggable="${!combatLocked}" data-drag-slot="${idx}" data-select-chip="${idx}"
             data-cat="${def?.category ?? 'SENSOR'}" style="border-left-color:${color};"
             title="Klicken zum Bearbeiten oder in andere Zeile ziehen">
          <span class="tw-chip-icon-box" style="width:20px;height:20px;color:${color};border-color:${color};background:${color}18;">
            ${getChipIconSvg(slot.chipId, { size: 13 })}
          </span>
          <span class="tw-row-chip-label">
            <strong>${slot.chipId}</strong>
            <span class="tw-row-chip-meta">${def?.points ?? 0} PT${summary ? ` · ${escapeHtml(summary)}` : ''}</span>
          </span>
          ${errs.map((er) => `<span class="tw-err-badge ${er.cls}" title="${escapeHtml(er.label)}">${er.code}</span>`).join('')}
          <button type="button" class="tw-row-chip-del" data-remove-slot="${idx}" title="Nur ${slot.chipId} entfernen" ${combatLocked ? 'disabled' : ''}>×</button>
        </div>
      `;
    }).join('');

    const condTagsHtml = [
      ...attachedConds.map((c) => {
        const isSelected = selectedSlotIdx === c.slotIdx && selectedCondIdx === c.cIdx;
        const summary = formatParamSummary(c.cid, c.params);
        return `
          <div class="tw-chip-tag-cond tw-row-cond-pill${isSelected ? ' is-selected' : ''}"
               draggable="${!combatLocked}" data-drag-cond="${c.slotIdx}:${c.cIdx}" data-select-cond="${c.slotIdx}:${c.cIdx}"
               title="Bedingung für ${escapeHtml(c.ownerId)} — klicken für Parameter">
            <span style="display:inline-flex;align-items:center;gap:4px;">
              ${getChipIconSvg(c.cid, { size: 12 })}
              <strong>IF ${c.cid}</strong>${summary ? ` <span class="tw-row-chip-meta">${escapeHtml(summary)}</span>` : ''}
            </span>
            <button type="button" class="tw-row-chip-del" data-remove-cond="${c.slotIdx}:${c.cIdx}" title="Nur ${c.cid} entfernen" ${combatLocked ? 'disabled' : ''}>×</button>
          </div>
        `;
      }),
      ...standaloneConds.map(({ slot, idx }) => {
        const isSelected = selectedSlotIdx === idx && selectedCondIdx === null;
        const summary = formatParamSummary(slot.chipId, slot.params);
        return `
          <div class="tw-chip-tag-cond tw-row-cond-pill${isSelected ? ' is-selected' : ''}"
               draggable="${!combatLocked}" data-drag-slot="${idx}" data-select-chip="${idx}"
               title="Bedingung vorgemerkt — wird beim Hinzufügen einer Aktion in ${getTargetLabel(targetKey)} automatisch verknüpft">
            <span style="display:inline-flex;align-items:center;gap:4px;">
              ${getChipIconSvg(slot.chipId, { size: 12 })}
              <strong>IF ${slot.chipId}</strong>${summary ? ` <span class="tw-row-chip-meta">${escapeHtml(summary)}</span>` : ''}
              <span class="tw-row-chip-meta">(wartet auf Aktion)</span>
            </span>
            <button type="button" class="tw-row-chip-del" data-remove-slot="${idx}" title="Nur ${slot.chipId} entfernen" ${combatLocked ? 'disabled' : ''}>×</button>
          </div>
        `;
      }),
    ].join('');

    return `
      ${mainHtml ? `<div class="tw-row-chips">${mainHtml}</div>` : ''}
      ${condTagsHtml ? `<div class="tw-row-conds">${condTagsHtml}</div>` : ''}
    `;
  }

  function render() {
    if (!containerEl || !botRef) return;
    ensureBotDefaults(botRef);
    const stack = botRef.chipStack;
    const { max, aceBonus } = getPointBudget(botRef);
    const used = getUsedPoints(stack);
    const diagnostics = analyzeChipStack(stack, botRef);
    const totalErrors = countErrors(diagnostics);
    const overclocks = detectActiveOverclock(stack, botRef);
    const activeOc = overclocks.find((o) => o.matchesChassis) ?? overclocks[0] ?? null;

    const q = searchQuery.trim().toLowerCase();
    const insertableIds = getInsertableChipsForRow(botRef, selectedTarget, {
      unlockedChips,
      checkChassis: true,
      checkOrder: true,
    });
    const availableCategories = getInsertableCategoriesForRow(botRef, selectedTarget, {
      unlockedChips,
      checkChassis: true,
      checkOrder: true,
    });
    if (availableCategories.length === 0) {
      categoryFilter = null;
    } else if (!availableCategories.includes(categoryFilter)) {
      categoryFilter = availableCategories[0];
    }
    const chipInsertChecks = new Map();
    const filteredLib = !categoryFilter
      ? []
      : insertableIds.filter((id) => {
        const c = CHIP_CATALOG[id];
        if (!c || c.category !== categoryFilter) return false;
        if (q && !id.toLowerCase().includes(q) && !(c.shortDesc ?? '').toLowerCase().includes(q)) return false;
        chipInsertChecks.set(id, { allowed: true, reason: 'ok', message: '' });
        return true;
      });

    const activeTargetLabel = getTargetLabel(selectedTarget);

    // Resolve inspector subject (installed condition, installed main chip, or library preview)
    const selectedSlot = selectedSlotIdx >= 0 ? (stack[selectedSlotIdx] ?? null) : null;
    const inspectingCond = selectedSlot && selectedCondIdx !== null
      ? (selectedSlot.conditions?.[selectedCondIdx] ?? null)
      : null;
    const inspectedChipId = inspectingCond ?? selectedSlot?.chipId ?? previewLibChipId ?? null;
    const inspectedDef = inspectedChipId ? CHIP_CATALOG[inspectedChipId] : null;
    const inspectedParams = inspectingCond
      ? (selectedSlot.condParams?.[inspectingCond] ?? getDefaultParams(inspectingCond))
      : selectedSlot
        ? (selectedSlot.params ?? getDefaultParams(selectedSlot.chipId))
        : null;
    const inspectedErrs = selectedSlot && !inspectingCond ? (diagnostics.get(selectedSlotIdx) ?? []) : [];
    const selectedSlotRowKey = selectedSlot
      ? (selectedSlot.isAceReserve ? 'ACE' : `PRIO_${selectedSlot.prio}`)
      : null;
    const inspectedInsertCheck = inspectedDef && !selectedSlot
      ? canInsertChipIntoRow(botRef, inspectedDef.id, selectedTarget, {
        unlockedChips,
        checkChassis: true,
        checkOrder: true,
      })
      : { allowed: true, reason: 'ok', message: '' };

    const stats = CHASSIS_STATS[botRef.chassisId] ?? CHASSIS_STATS.hunter;
    const computedPower = powerScore || calculatePowerScore({
      chassisId: botRef.chassisId ?? 'hunter',
      weaponUpgradeLv: botRef.weaponLv ?? 1,
      chipCostTotal: used,
    });
    const compat = CHIP_COMPAT_NOTES[inspectedDef?.id] ?? ['Alle Chassis'];

    const catTabs = availableCategories.map((cat) => ({
      id: cat,
      label: cat,
      color: CHIP_CATEGORY_COLORS[cat] ?? '#E6EDF3',
    }));

    const budgetWarn = used > max
      ? `<div class="tw-badge is-warn" style="justify-content:center;">Achtung: Command-Budget überschritten (${used}/${max} PT)</div>`
      : '';
    const hasValidationIssues = totalErrors > 0 || used > max;

    const aceEntries = getRowEntries(stack, 'ACE');
    const aceRowTip = describePriorityRowLogic(stack, 'ACE', {
      label: 'ACE-RESERVE-SLOT',
      role: '3-Sterne-Veteran Bonus (+1 PT)',
    });
    const availableBots = botsList.length > 0 ? botsList : (botRef ? [botRef] : []);

    const explainCounts = {
      SENSOR: CHIP_IDS.filter((id) => CHIP_CATALOG[id].category === 'SENSOR').length,
      BEDINGUNG: CHIP_IDS.filter((id) => CHIP_CATALOG[id].category === 'BEDINGUNG').length,
      AKTION: CHIP_IDS.filter((id) => CHIP_CATALOG[id].category === 'AKTION').length,
      FUNK: CHIP_IDS.filter((id) => CHIP_CATALOG[id].category === 'FUNK').length,
    };
    const explainSamples = {
      SENSOR: ['S_HP', 'S_ENEMY_NEAR', 'S_COVER_NEAR'],
      BEDINGUNG: ['C_HP_BELOW', 'C_RANGE_LT', 'C_LOS_CLEAR'],
      AKTION: ['A_FIRE', 'A_RETREAT', 'A_COVER'],
      FUNK: ['F_DISTRESS_BEACON', 'F_MARK_TARGET', 'F_FOCUS_FIRE'],
    };

    containerEl.innerHTML = `
      <div class="tw-panel tw-chip-header" style="margin-bottom:10px;display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;">
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
          ${onBack ? '<button type="button" class="tw-btn" id="tw-chip-back">← Zurück</button>' : ''}
          <div>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <div style="font-size:13px;font-weight:800;letter-spacing:0.06em;color:var(--cyan);">
                BOT-PROFIL: ${escapeHtml((botRef.chassisId ?? 'HUNTER').toUpperCase())} ${escapeHtml(botRef.version ?? 'v1.2')}
              </div>
              <select class="tw-select" id="tw-chip-bot-select" aria-label="Bot auswählen" style="padding:3px 8px;font-size:11px;">
                ${availableBots.map((b, i) => `
                  <option value="${escapeHtml(b.id ?? String(i))}" ${(b.id && b.id === botRef.id) || b === botRef ? 'selected' : ''}>
                    ${escapeHtml(b.name ?? `Bot ${i + 1}`)} (${escapeHtml(String(b.chassisId ?? 'scout').toUpperCase())})
                  </option>
                `).join('')}
              </select>
            </div>
            <div style="font-size:10px;color:var(--muted);">${escapeHtml(botRef.name ?? 'Bot')} · Sterne: ${'★'.repeat(botRef.veteranStars ?? 0) || '—'}</div>
          </div>
          <div class="tw-overclock-banner${activeOc ? ' is-active' : ''}">
            <svg class="tw-icon"><use href="/icons/chips-sprite.svg#overclock"></use></svg>
            <span>CHIP-OVERCLOCK SYNERGIE (+10% SPEZIALISIERUNGS-BONUS)${activeOc ? ` · ${escapeHtml(activeOc.effect)}` : ''}</span>
          </div>
        </div>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <button type="button" class="tw-btn tw-btn-gold" id="tw-chip-explain-btn" data-tip-ignore="true" title="Chip-Anleitung öffnen">[? CHIP EXPLAIN]</button>
          <div style="display:flex;align-items:center;gap:6px;">
            <span style="font-size:10px;color:var(--muted);">COMMAND-BUDGET</span>
            ${renderSegmentedBudgetBar(used, max)}
            <span class="tw-badge tw-num ${used > max ? 'is-danger' : 'is-mark'}">${used}/${max}${aceBonus ? ' (+1 ACE)' : ''} PT</span>
          </div>
          <span class="tw-badge tw-num is-ok">SCRAP: ${scrapAmount}</span>
          <span class="tw-badge tw-num is-info">POWER-SCORE: ${computedPower}</span>
          ${combatLocked ? '<span class="tw-badge is-danger">IM KAMPF GESPERRT</span>' : ''}
        </div>
      </div>

      <div class="tw-chip-editor">
        <!-- Spalte 1: CHIP-BIBLIOTHEK (nur aktuell einfügbare Kategorien & Chips für die gewählte Zeile) -->
        <div class="tw-panel tw-chip-col">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
            <strong>CHIP-BIBLIOTHEK (<span class="tw-num">${filteredLib.length}/${CHIP_IDS.length}</span>)</strong>
          </div>
          <div class="tw-target-bar">
            <span class="tw-target-label">Einfügen in:</span>
            ${PRIORITY_ROWS.map((r) => `
              <button type="button" class="tw-target-pill${selectedTarget === r.targetKey ? ' is-active' : ''}" data-select-target="${r.targetKey}" title="${escapeHtml(r.role)}">P${r.prio}</button>
            `).join('')}
            <button type="button" class="tw-target-pill is-ace${selectedTarget === 'ACE' ? ' is-active' : ''}" data-select-target="ACE" title="3-Sterne-Veteran Bonus-Slot">ACE</button>
          </div>
          <div class="tw-chip-stage-hint">
            ${availableCategories.length === 0
              ? `${escapeHtml(activeTargetLabel)} · KEINE WEITEREN CHIPS EINFÜGBAR — ERST MIT [X] LÖSCHEN`
              : `${escapeHtml(activeTargetLabel)} · VERFÜGBAR: ${escapeHtml(availableCategories.join(' / '))}`}
          </div>
          <input type="search" class="tw-input" id="tw-chip-search" placeholder="Chips durchsuchen..." value="${escapeHtml(searchQuery)}" />
          ${catTabs.length > 0 ? `
          <div class="tw-tab-bar" style="padding-bottom:6px;gap:4px;">
            ${catTabs.map((t) => `
              <button type="button" class="tw-tab-btn${categoryFilter === t.id ? ' is-active' : ''}" data-lib-cat="${t.id}" style="font-size:10px;padding:3px 7px;border-bottom:2px solid ${t.color};">${t.label}</button>
            `).join('')}
          </div>
          ` : ''}
          <div style="display:flex;flex-direction:column;gap:5px;">
            ${availableCategories.length === 0
              ? `<div class="tw-prio-empty">Keine weiteren Chips in ${escapeHtml(activeTargetLabel)} einfügbar — erst einen Chip mit [X] entfernen.</div>`
              : filteredLib.length === 0
                ? `<div class="tw-prio-empty">Keine einfügbaren Chips in diesem Filter für ${escapeHtml(activeTargetLabel)} (${escapeHtml(availableCategories.join(' / '))} · Chassis: ${escapeHtml(String(botRef.chassisId ?? 'hunter').toUpperCase())}).</div>`
                : filteredLib.map((id) => {
                  const c = CHIP_CATALOG[id];
                  const isUnlocked = unlockedChips.has(id);
                  const color = CHIP_CATEGORY_COLORS[c.category] ?? '#00D8FF';
                  const check = chipInsertChecks.get(id) ?? { allowed: true, message: '' };
                  const blocked = !check.allowed;
                  return `
                    <div class="tw-chip-item${previewLibChipId === id && !selectedSlot ? ' is-selected' : ''}${blocked ? ' is-stage-blocked' : ''}"
                         draggable="${isUnlocked && !combatLocked && !blocked}" data-lib-chip="${id}" data-cat="${c.category}" data-preview-chip="${id}"
                         data-tip-title="${c.id}" data-tip-cat="${c.category}" data-tip-desc="${escapeHtml(c.shortDesc)}"
                         data-tip-stats="${c.points} PT | Unlock: ${escapeHtml(c.unlock)}" data-tip-protip="${escapeHtml(blocked ? check.message : (c.proTip ?? ''))}"
                         style="${isUnlocked ? '' : 'opacity:0.45;'}">
                      <div style="display:flex;align-items:center;gap:8px;min-width:0;flex:1;">
                        <span class="tw-chip-icon-box" style="color:${color};border-color:${color};background:${color}18;">
                          ${getChipIconSvg(id, { size: 17 })}
                        </span>
                        <div style="overflow:hidden;min-width:0;">
                          <div style="display:flex;align-items:center;gap:5px;">
                            <strong style="font-size:11px;white-space:nowrap;">${id}</strong>
                            <span class="tw-badge tw-num" style="padding:1px 4px;font-size:9px;color:${color};border-color:${color};">${c.points} PT</span>
                          </div>
                          <div style="font-size:10px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(c.shortDesc)}</div>
                        </div>
                      </div>
                      <button type="button" class="tw-btn" data-add-chip="${id}" title="${escapeHtml(blocked ? check.message : `In ${activeTargetLabel} einfügen`)}" style="padding:3px 7px;" ${!isUnlocked || combatLocked || blocked ? 'disabled' : ''}>+</button>
                    </div>
                  `;
                }).join('')}
          </div>
        </div>

        <!-- Spalte 2: 5 FESTE PRIORITÄTS-ZEILEN (PRIO 5 -> 1) -->
        <div class="tw-panel tw-chip-col">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">
            <strong>PRIORITÄTEN-STAPEL (PRIO 5 → 1)</strong>
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
              <button type="button" class="tw-btn" id="tw-chip-reset-defaults" data-tip-ignore="true" title="Alle Slots auf Standard-IQ-Chips dieses Chassis zurücksetzen" style="padding:3px 8px;font-size:10px;" ${combatLocked ? 'disabled' : ''}>[STANDARD]</button>
              <label style="font-size:10px;display:flex;align-items:center;gap:5px;">
                0-Pkt-Umwelt-Reflex:
                <select class="tw-select" id="tw-chip-env-reflex" style="padding:3px 6px;font-size:10px;" ${combatLocked ? 'disabled' : ''}>
                  ${Object.keys(ENV_REFLEX_MODES).map((m) => `<option value="${m}" ${botRef.envReflex === m ? 'selected' : ''}>${m}</option>`).join('')}
                </select>
              </label>
            </div>
          </div>
          <div style="font-size:10px;color:var(--muted);">
            Reihenfolge je Zeile: <strong>SENSOR → BEDINGUNG → AKTION / FUNK</strong>. <strong>[X]</strong> entfernt jeweils den letzten Chip (LIFO).
          </div>

          <div class="tw-prio-rows">
            ${PRIORITY_ROWS.map((row) => {
              const entries = getRowEntries(stack, row.targetKey);
              const count = countRowChips(stack, row.targetKey);
              const isActive = selectedTarget === row.targetKey;
              const rowTip = describePriorityRowLogic(stack, row.targetKey, row);
              return `
                <div class="tw-prio-row${isActive ? ' is-active' : ''}" data-prio-row="${row.targetKey}"
                     data-tip-title="${escapeHtml(rowTip.title)}"
                     data-tip-cat="${escapeHtml(rowTip.category)}"
                     data-tip-desc="${escapeHtml(rowTip.shortDesc)}"
                     data-tip-stats="${escapeHtml(rowTip.stats)}"
                     data-tip-protip="${escapeHtml(rowTip.proTip)}">
                  <div class="tw-prio-row-head">
                    <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;min-width:0;">
                      <span class="tw-badge ${isActive ? 'is-info' : 'is-mark'}" style="font-weight:700;">${row.label}</span>
                      <span class="tw-prio-role">${escapeHtml(row.role)}</span>
                      <span class="tw-badge tw-num">${count}/${MAX_CHIPS_PER_ROW}</span>
                      ${isActive ? '<span class="tw-badge is-ok" style="padding:1px 5px;font-size:9px;">AKTIV</span>' : ''}
                    </div>
                    <div style="display:flex;gap:3px;flex-shrink:0;">
                      <button type="button" class="tw-btn" data-swap-prio="${row.prio}:${row.prio + 1}" title="Mit PRIO ${row.prio + 1} tauschen" style="padding:2px 6px;" ${row.prio >= 5 || combatLocked ? 'disabled' : ''}>↑</button>
                      <button type="button" class="tw-btn" data-swap-prio="${row.prio}:${row.prio - 1}" title="Mit PRIO ${row.prio - 1} tauschen" style="padding:2px 6px;" ${row.prio <= 1 || combatLocked ? 'disabled' : ''}>↓</button>
                      <button type="button" class="tw-btn tw-btn-danger" data-pop-row="${row.targetKey}" title="Letzten Chip aus ${row.label} entfernen (LIFO)" style="padding:2px 7px;font-size:10px;" ${entries.length === 0 || combatLocked ? 'disabled' : ''}>X</button>
                      <button type="button" class="tw-btn${infoRowKey === row.targetKey ? ' tw-btn-primary' : ''}" data-prio-info="${row.targetKey}" data-tip-ignore="true" aria-label="Chip-Erklärung &amp; Gesamtverhalten anzeigen" style="padding:2px 6px;font-size:10px;">?</button>
                    </div>
                  </div>
                  <div class="tw-prio-row-body">
                    ${renderRowChips(entries, diagnostics, row.targetKey)}
                  </div>
                </div>
              `;
            }).join('')}
          </div>

          <div class="tw-ace-reserve-box tw-prio-row${selectedTarget === 'ACE' ? ' is-active' : ''}" data-prio-row="ACE"
               data-tip-title="${escapeHtml(aceRowTip.title)}"
               data-tip-cat="${escapeHtml(aceRowTip.category)}"
               data-tip-desc="${escapeHtml(aceRowTip.shortDesc)}"
               data-tip-stats="${escapeHtml(aceRowTip.stats)}"
               data-tip-protip="${escapeHtml(aceRowTip.proTip)}">
            <div class="tw-prio-row-head" style="margin-bottom:4px;">
              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                <span class="tw-badge is-mark">[ACE-RESERVE-SLOT]</span>
                <span style="font-size:10px;color:var(--muted);">3-Sterne-Veteran Bonus (+1 PT)</span>
                ${selectedTarget === 'ACE' ? '<span class="tw-badge is-ok" style="padding:1px 5px;font-size:9px;">AKTIV</span>' : ''}
              </div>
              <button type="button" class="tw-btn tw-btn-danger" data-pop-row="ACE" title="Letzten Chip aus ACE-RESERVE entfernen (LIFO)" style="padding:2px 7px;font-size:10px;" ${aceEntries.length === 0 || combatLocked ? 'disabled' : ''}>X</button>
            </div>
            <div class="tw-prio-row-body">
              ${aceEntries.length === 0
                ? '<div class="tw-prio-empty">Kein Chip im Ace-Reserve-Slot — ACE wählen oder Chip hierher ziehen.</div>'
                : renderRowChips(aceEntries, diagnostics, 'ACE')}
            </div>
          </div>
        </div>

        <!-- Spalte 3: CHIP INSPECTOR & PREVIEW -->
        <div class="tw-panel tw-chip-col">
          <div class="tw-hologram-box">
            <div class="tw-hologram-head">CHIP INSPECTOR &amp; PREVIEW</div>
            <canvas id="tw-chip-hologram-canvas" width="260" height="145" style="width:100%;height:145px;display:block;"></canvas>
            <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:4px;font-size:10px;margin-top:6px;">
              <span class="tw-badge tw-num is-ok">HP: ${stats.hp}</span>
              <span class="tw-badge tw-num is-info">SPEED: ${stats.speed}</span>
              <span class="tw-badge tw-num">SIGHT: ${stats.sightRange}m</span>
              <span class="tw-badge is-mark">GADGET: ${escapeHtml(botRef.gadgetId ?? 'NONE')}</span>
            </div>
          </div>

          ${infoRowKey ? (() => {
            const rowMeta = PRIORITY_ROWS.find((r) => r.targetKey === infoRowKey);
            const rowEnts = getRowEntries(stack, infoRowKey);
            const behaviorLines = PRIORITY_ROWS.map((r) => {
              const tip = describePriorityRowLogic(stack, r.targetKey, r);
              return `• ${r.label}: ${tip.shortDesc}`;
            });
            return `
              <div class="tw-card" style="border-left:3px solid #00d8ff;padding:8px;display:flex;flex-direction:column;gap:6px;">
                <div style="display:flex;justify-content:space-between;align-items:center;">
                  <strong style="color:#00d8ff;font-size:12px;">${escapeHtml(rowMeta?.label ?? infoRowKey)} — CHIP-ERKLÄRUNG</strong>
                  <button type="button" class="tw-btn" data-prio-info="${infoRowKey}" style="padding:1px 6px;font-size:10px;">✕</button>
                </div>
                ${rowEnts.length === 0
                  ? '<div class="tw-muted" style="font-size:11px;">Diese Prioritätszeile ist aktuell leer.</div>'
                  : rowEnts.map(({ slot }) => {
                    const cDef = CHIP_CATALOG[slot.chipId];
                    return `<div style="font-size:11px;"><strong>${escapeHtml(slot.chipId)}:</strong> ${escapeHtml(cDef?.shortDesc ?? '—')}</div>`;
                  }).join('')}
                <div style="border-top:1px solid rgba(255,255,255,0.1);padding-top:6px;margin-top:2px;">
                  <strong style="color:#ffd600;font-size:11px;">GESAMTVERHALTEN DES BOTS (PRIO 5 → 1):</strong>
                  <div style="display:flex;flex-direction:column;gap:3px;margin-top:4px;font-size:10px;color:#c9d1d9;">
                    ${behaviorLines.map((line) => `<div>${escapeHtml(line)}</div>`).join('')}
                  </div>
                </div>
              </div>
            `;
          })() : ''}

          ${!inspectedDef ? '<div class="tw-card-desc">Wähle einen Chip im Stapel oder links in der Bibliothek für Details &amp; Parameter.</div>' : `
            <div class="tw-card">
              <div style="display:flex;align-items:center;gap:8px;">
                <span class="tw-chip-icon-box" style="color:${CHIP_CATEGORY_COLORS[inspectedDef.category] ?? '#00D8FF'};border-color:${CHIP_CATEGORY_COLORS[inspectedDef.category] ?? '#00D8FF'};">
                  ${getChipIconSvg(inspectedDef.id, { size: 18 })}
                </span>
                <div>
                  <div class="tw-card-title">${inspectedDef.id}${inspectingCond ? ' (BEDINGUNG)' : ''}</div>
                  <span class="tw-badge">${inspectedDef.category} · ${inspectedDef.points} PT${selectedSlotRowKey ? ` · ${getTargetLabel(selectedSlotRowKey)}` : ''}</span>
                </div>
              </div>
              <div class="tw-card-desc">${escapeHtml(inspectedDef.shortDesc)}</div>
              <div style="font-size:10px;color:var(--mark);">PRO-TIPP: ${escapeHtml(inspectedDef.proTip ?? '—')}</div>
              ${!selectedSlot ? `
                <button type="button" class="tw-btn tw-btn-primary" data-add-chip="${inspectedDef.id}" ${!unlockedChips.has(inspectedDef.id) || combatLocked || rowContainsChip(stack, selectedTarget, inspectedDef.id) || !inspectedInsertCheck.allowed ? 'disabled' : ''}>
                  [+ IN ${activeTargetLabel} EINFÜGEN]
                </button>
              ` : ''}
            </div>

            ${selectedSlot ? `
              <div class="tw-card">
                <strong>Parameter (Stepper / Dropdown)</strong>
                ${renderParamControls(inspectedParams, inspectedDef)}
                <div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px;">
                  <span>Prioritäts-Zeile</span>
                  <select class="tw-select" id="tw-slot-prio-select" ${combatLocked ? 'disabled' : ''}>
                    ${PRIORITY_ROWS.map((r) => `<option value="${r.targetKey}" ${selectedSlotRowKey === r.targetKey ? 'selected' : ''}>${r.label}</option>`).join('')}
                    <option value="ACE" ${selectedSlotRowKey === 'ACE' ? 'selected' : ''}>ACE-RESERVE</option>
                  </select>
                </div>
                ${!inspectingCond ? `
                  <label style="margin-top:6px;font-size:10px;display:flex;align-items:center;gap:6px;">
                    <input type="checkbox" id="tw-slot-ace-toggle" ${selectedSlot.isAceReserve ? 'checked' : ''} ${combatLocked ? 'disabled' : ''} />
                    [ACE-RESERVE-SLOT] (3-Sterne-Veteran)
                  </label>
                ` : ''}
              </div>
            ` : ''}

            <div class="tw-card">
              <strong>Kompatibilität</strong>
              <div style="display:flex;gap:4px;flex-wrap:wrap;">
                ${compat.map((c) => `<span class="tw-badge is-info">${escapeHtml(c)}</span>`).join('')}
              </div>
              ${inspectedErrs.length > 0 ? `<div style="display:flex;flex-direction:column;gap:3px;margin-top:4px;">${inspectedErrs.map((er) => `<span class="tw-badge is-danger">${escapeHtml(er.code)} — ${escapeHtml(er.label)}</span>`).join('')}</div>` : ''}
            </div>
          `}

          ${budgetWarn}
          <button type="button" id="tw-chip-validation-badge" class="tw-badge ${hasValidationIssues ? 'is-danger' : 'is-ok'}" style="justify-content:center;padding:6px;font-weight:700;width:100%;cursor:${hasValidationIssues ? 'pointer' : 'default'};">
            ${!hasValidationIssues ? 'STACK VALIDATED - 0 ERRORS' : `${totalErrors + (used > max ? 1 : 0)} VALIDATION ERROR(S) — KLICKEN FÜR LÖSUNG`}
          </button>
          ${validationDetailOpen && hasValidationIssues ? (() => {
            const allErrs = [];
            if (used > max) {
              allErrs.push({
                code: 'BUDGET',
                key: 'BUDGET',
                label: `Command-Budget überschritten (${used}/${max} PT)`,
              });
            }
            for (const arr of diagnostics.values()) {
              for (const er of arr) allErrs.push(er);
            }
            return `
              <div class="tw-card" style="border-left:3px solid #ff3d00;padding:8px;display:flex;flex-direction:column;gap:6px;">
                <strong style="color:#ff5c77;font-size:11px;">FEHLER- &amp; LÖSUNGS-ERKLÄRUNG</strong>
                ${allErrs.map((er) => {
                  const solution = getChipErrorSolution(er);
                  return `
                    <div style="font-size:10px;border-bottom:1px solid rgba(255,255,255,0.08);padding-bottom:4px;">
                      <div style="color:#ff8a80;font-weight:700;">${escapeHtml(er?.code || 'FEHLER')}: ${escapeHtml(er?.label || 'Unstimmige Chip-Kombination')}</div>
                      <div style="color:#c9d1d9;">Lösung: ${escapeHtml(solution)}</div>
                    </div>
                  `;
                }).join('')}
              </div>
            `;
          })() : ''}
          ${saveFlashMsg ? `<div class="tw-badge is-info" style="justify-content:center;">${escapeHtml(saveFlashMsg)}</div>` : ''}
          <button type="button" class="tw-btn tw-btn-primary" id="tw-chip-save" style="padding:8px;" ${combatLocked ? 'disabled' : ''}>[ÄNDERUNGEN SPEICHERN]</button>
        </div>
      </div>

      ${explainModalOpen ? `
        <div id="tw-chip-explain-modal" class="tw-modal-backdrop" role="dialog" aria-modal="true" aria-label="Chip Explain Guide">
          <div class="tw-modal-box tw-panel" style="max-width:760px;background:#05080d;border-color:var(--mark);">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:10px;">
              <div>
                <h2 style="margin:0;color:var(--mark);font-size:20px;">CHIP EXPLAIN — KOMPLETTE 62-CHIP-REFERENZ</h2>
                <div class="tw-badge is-warn" style="margin-top:6px;">PLATZHALTER — VOLLSTÄNDIGE ANLEITUNG IN VORBEREITUNG</div>
              </div>
              <button type="button" class="tw-btn tw-btn-danger" id="tw-chip-explain-close">SCHLIESSEN [ESC]</button>
            </div>
            <div class="tw-card" style="background:#05080d;margin-bottom:10px;">
              <strong style="color:var(--cyan);">VERBINDLICHE REIHENFOLGE PRO ZEILE</strong>
              <div style="margin-top:6px;display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
                <span class="tw-badge is-info">1. SENSOR</span>
                <span>→</span>
                <span class="tw-badge is-warn">2. BEDINGUNG</span>
                <span>→</span>
                <span class="tw-badge is-ok">3. AKTION</span>
                <span>/</span>
                <span class="tw-badge is-radio">3. FUNK</span>
              </div>
              <div class="tw-card-desc" style="margin-top:6px;">
                Diese Seite wird in der nächsten Welle mit allen ${CHIP_IDS.length} Chip-Icons, Detail-Erklärungen, Parametern und Taktik-Beispielen ausgebaut.
              </div>
            </div>
            <div class="tw-card-grid" style="margin-bottom:10px;">
              ${(['SENSOR', 'BEDINGUNG', 'AKTION', 'FUNK']).map((cat) => {
                const col = CHIP_CATEGORY_COLORS[cat] ?? '#00D8FF';
                return `
                  <div class="tw-card" style="background:#05080d;border-left:3px solid ${col};">
                    <div style="display:flex;justify-content:space-between;align-items:center;">
                      <strong style="color:${col};">${cat}</strong>
                      <span class="tw-badge tw-num">${explainCounts[cat]} CHIPS</span>
                    </div>
                    <div style="display:flex;gap:6px;margin-top:6px;flex-wrap:wrap;">
                      ${explainSamples[cat].map((cid) => `
                        <span class="tw-badge" style="border-color:${col};color:${col};">
                          ${getChipIconSvg(cid, { size: 13 })} ${cid}
                        </span>
                      `).join('')}
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
            <div class="tw-card" style="background:#05080d;">
              <strong style="color:var(--ok);">BEISPIEL-KETTEN</strong>
              <div style="display:flex;flex-direction:column;gap:5px;margin-top:6px;font-size:12px;">
                <div>• <span class="tw-badge is-info">S_HP</span> → <span class="tw-badge is-warn">C_HP_BELOW (35%)</span> → <span class="tw-badge is-ok">A_RETREAT</span></div>
                <div>• <span class="tw-badge is-info">S_ENEMY_NEAR</span> → <span class="tw-badge is-warn">C_RANGE_LT (12M)</span> → <span class="tw-badge is-ok">A_FIRE</span></div>
                <div>• <span class="tw-badge is-info">S_ENEMY_NEAR</span> → <span class="tw-badge is-radio">F_MARK_TARGET</span></div>
              </div>
            </div>
          </div>
        </div>
      ` : ''}
    `;

    mountHologramPreview();
  }

  function handleAddChip(chipId, targetKey = selectedTarget) {
    if (!botRef || combatLocked) return;
    const preferred = selectedSlotIdx >= 0 ? selectedSlotIdx : null;
    const res = addChipToPriorityRow(botRef, chipId, targetKey, {
      unlockedChips,
      preferredSlotIdx: preferred,
      enforceOrder: true,
      enforceChassis: true,
    });
    if (!res.ok) {
      saveFlashMsg = res.message ?? 'Chip konnte nicht hinzugefügt werden.';
      render();
      return;
    }
    selectedTarget = res.targetKey;
    selectedSlotIdx = res.slotIdx;
    selectedCondIdx = res.condIdx ?? null;
    previewLibChipId = null;
    saveFlashMsg = '';
    onChange?.(botRef);
    render();
  }

  function getActiveInspectorTarget() {
    if (!botRef || selectedSlotIdx < 0) return null;
    const slot = botRef.chipStack[selectedSlotIdx];
    if (!slot) return null;
    if (selectedCondIdx !== null) {
      const cid = slot.conditions?.[selectedCondIdx];
      if (!cid) return null;
      slot.condParams = slot.condParams ?? {};
      slot.condParams[cid] = slot.condParams[cid] ?? getDefaultParams(cid);
      return { chipId: cid, params: slot.condParams[cid] };
    }
    slot.params = slot.params ?? getDefaultParams(slot.chipId);
    return { chipId: slot.chipId, params: slot.params };
  }

  function bindEvents(el) {
    if (!el || el.__twChipBound) return;
    el.__twChipBound = true;

    el.addEventListener('click', async (e) => {
      if (e.target.closest?.('#tw-chip-back')) {
        onBack?.();
        return;
      }
      if (e.target.closest?.('#tw-chip-save')) {
        await (onSave?.(botRef) ?? onChange?.(botRef));
        saveFlashMsg = 'Gespeichert';
        render();
        return;
      }
      if (e.target.closest?.('#tw-chip-explain-btn')) {
        explainModalOpen = true;
        render();
        return;
      }
      if (e.target.closest?.('#tw-chip-explain-close') || e.target?.id === 'tw-chip-explain-modal') {
        explainModalOpen = false;
        render();
        return;
      }
      if (e.target.closest?.('#tw-chip-validation-badge')) {
        validationDetailOpen = !validationDetailOpen;
        render();
        return;
      }
      if (e.target.closest?.('#tw-chip-reset-defaults') && !combatLocked && botRef) {
        tooltipManager.hide();
        resetBotChipsToDefaults(botRef);
        selectedSlotIdx = -1;
        selectedCondIdx = null;
        previewLibChipId = null;
        infoRowKey = null;
        validationDetailOpen = false;
        saveFlashMsg = 'Standard-IQ-Chips wiederhergestellt';
        onChange?.(botRef);
        render();
        return;
      }
      const infoBtn = e.target.closest?.('[data-prio-info]');
      if (infoBtn) {
        e.stopPropagation();
        tooltipManager.hide();
        const rk = infoBtn.getAttribute('data-prio-info');
        infoRowKey = infoRowKey === rk ? null : rk;
        render();
        return;
      }
      const targetBtn = e.target.closest?.('[data-select-target]');
      if (targetBtn) {
        selectedTarget = targetBtn.getAttribute('data-select-target');
        saveFlashMsg = '';
        render();
        return;
      }
      const catBtn = e.target.closest?.('[data-lib-cat]');
      if (catBtn) {
        categoryFilter = catBtn.getAttribute('data-lib-cat');
        render();
        return;
      }
      const addBtn = e.target.closest?.('[data-add-chip]');
      if (addBtn && !combatLocked && botRef) {
        e.stopPropagation();
        handleAddChip(addBtn.getAttribute('data-add-chip'), selectedTarget);
        return;
      }
      const previewItem = e.target.closest?.('[data-preview-chip]');
      if (previewItem) {
        previewLibChipId = previewItem.getAttribute('data-preview-chip');
        selectedSlotIdx = -1;
        selectedCondIdx = null;
        saveFlashMsg = '';
        render();
        return;
      }
      const remCond = e.target.closest?.('[data-remove-cond]');
      if (remCond && !combatLocked && botRef) {
        e.stopPropagation();
        const [sIdx, cIdx] = remCond.getAttribute('data-remove-cond').split(':').map(Number);
        removeChipFromStack(botRef, sIdx, cIdx);
        if (selectedSlotIdx === sIdx && selectedCondIdx === cIdx) selectedCondIdx = null;
        saveFlashMsg = '';
        onChange?.(botRef);
        render();
        return;
      }
      const remSlot = e.target.closest?.('[data-remove-slot]');
      if (remSlot && !combatLocked && botRef) {
        e.stopPropagation();
        const idx = parseInt(remSlot.getAttribute('data-remove-slot'), 10);
        removeChipFromStack(botRef, idx, null);
        selectedCondIdx = null;
        selectedSlotIdx = botRef.chipStack.length > 0 ? Math.min(idx, botRef.chipStack.length - 1) : -1;
        saveFlashMsg = '';
        onChange?.(botRef);
        render();
        return;
      }
      const swapBtn = e.target.closest?.('[data-swap-prio]');
      if (swapBtn && !combatLocked && botRef) {
        e.stopPropagation();
        const [a, b] = swapBtn.getAttribute('data-swap-prio').split(':').map(Number);
        if (swapPriorityRows(botRef, a, b)) {
          selectedTarget = `PRIO_${b}`;
          selectedSlotIdx = -1;
          selectedCondIdx = null;
          saveFlashMsg = `PRIO ${a} ↔ PRIO ${b} getauscht`;
          onChange?.(botRef);
          render();
        }
        return;
      }
      const popBtn = e.target.closest?.('[data-pop-row]');
      if (popBtn && !combatLocked && botRef) {
        e.stopPropagation();
        const rk = popBtn.getAttribute('data-pop-row');
        const removed = popLastChipFromPriorityRow(botRef, rk);
        const remaining = getRowEntries(botRef.chipStack, rk);
        selectedSlotIdx = remaining.length > 0 ? remaining[remaining.length - 1].idx : -1;
        selectedCondIdx = null;
        saveFlashMsg = removed?.ok ? `${removed.removedChipId} aus ${getTargetLabel(rk)} entfernt` : '';
        onChange?.(botRef);
        render();
        return;
      }
      const stepBtn = e.target.closest?.('[data-step]');
      if (stepBtn && !combatLocked) {
        const [key, deltaStr, minStr, maxStr] = stepBtn.getAttribute('data-step').split(':');
        const active = getActiveInspectorTarget();
        if (active) {
          const cur = Number(active.params[key] ?? getDefaultParams(active.chipId)[key] ?? 0);
          const next = Math.round((cur + parseFloat(deltaStr)) * 100) / 100;
          const minV = minStr !== undefined ? parseFloat(minStr) : -Infinity;
          const maxV = maxStr !== undefined ? parseFloat(maxStr) : Infinity;
          active.params[key] = Math.max(minV, Math.min(maxV, next));
          onChange?.(botRef);
          render();
        }
        return;
      }
      const condPill = e.target.closest?.('[data-select-cond]');
      if (condPill && botRef) {
        e.stopPropagation();
        const [sIdx, cIdx] = condPill.getAttribute('data-select-cond').split(':').map(Number);
        selectedSlotIdx = sIdx;
        selectedCondIdx = cIdx;
        previewLibChipId = null;
        const sl = botRef.chipStack[sIdx];
        if (sl) selectedTarget = sl.isAceReserve ? 'ACE' : `PRIO_${sl.prio}`;
        saveFlashMsg = '';
        render();
        return;
      }
      const chipPill = e.target.closest?.('[data-select-chip]');
      if (chipPill && botRef) {
        e.stopPropagation();
        const sIdx = parseInt(chipPill.getAttribute('data-select-chip'), 10);
        selectedSlotIdx = sIdx;
        selectedCondIdx = null;
        previewLibChipId = null;
        const sl = botRef.chipStack[sIdx];
        if (sl) selectedTarget = sl.isAceReserve ? 'ACE' : `PRIO_${sl.prio}`;
        saveFlashMsg = '';
        render();
        return;
      }
      const prioRow = e.target.closest?.('[data-prio-row]');
      if (prioRow) {
        selectedTarget = prioRow.getAttribute('data-prio-row');
        saveFlashMsg = '';
        render();
      }
    });

    el.addEventListener('dblclick', (e) => {
      const previewItem = e.target.closest?.('[data-preview-chip]');
      if (previewItem && !combatLocked && botRef) {
        handleAddChip(previewItem.getAttribute('data-preview-chip'), selectedTarget);
      }
    });

    el.addEventListener('input', (e) => {
      if (e.target.id === 'tw-chip-search') {
        searchQuery = e.target.value;
        const pos = e.target.selectionStart;
        render();
        const nextInput = el.querySelector('#tw-chip-search');
        if (nextInput) {
          nextInput.focus();
          try { nextInput.setSelectionRange(pos, pos); } catch { /* ignore */ }
        }
      }
    });

    el.addEventListener('change', (e) => {
      if (e.target.id === 'tw-chip-bot-select') {
        const val = e.target.value;
        const available = botsList.length > 0 ? botsList : (botRef ? [botRef] : []);
        const nextBot = available.find((b, i) => (b.id ?? String(i)) === val) ?? available[0];
        if (nextBot && nextBot !== botRef) {
          botRef = nextBot;
          ensureBotDefaults(botRef);
          selectedSlotIdx = botRef.chipStack?.length > 0 ? 0 : -1;
          selectedCondIdx = null;
          previewLibChipId = null;
          infoRowKey = null;
          validationDetailOpen = false;
          saveFlashMsg = '';
          render();
        }
        return;
      }
      if (e.target.id === 'tw-chip-env-reflex' && botRef && !combatLocked) {
        botRef.envReflex = e.target.value;
        onChange?.(botRef);
      }
      if (e.target.id === 'tw-slot-ace-toggle' && botRef && !combatLocked && selectedSlotIdx >= 0) {
        const nextKey = e.target.checked ? 'ACE' : (selectedTarget === 'ACE' ? 'PRIO_5' : selectedTarget);
        const res = moveChipToPriorityRow(botRef, selectedSlotIdx, null, nextKey);
        if (!res.ok) {
          saveFlashMsg = res.message ?? 'Konnte Slot nicht verschieben.';
        } else {
          selectedTarget = res.targetKey;
          selectedSlotIdx = res.slotIdx;
          selectedCondIdx = null;
          saveFlashMsg = '';
          onChange?.(botRef);
        }
        render();
        return;
      }
      if (e.target.id === 'tw-slot-prio-select' && botRef && !combatLocked && selectedSlotIdx >= 0) {
        const res = moveChipToPriorityRow(botRef, selectedSlotIdx, selectedCondIdx, e.target.value);
        if (!res.ok) {
          saveFlashMsg = res.message ?? 'Konnte Chip nicht verschieben.';
        } else {
          selectedTarget = res.targetKey;
          selectedSlotIdx = res.slotIdx;
          selectedCondIdx = res.condIdx ?? null;
          saveFlashMsg = '';
          onChange?.(botRef);
        }
        render();
        return;
      }
      const pSel = e.target.getAttribute?.('data-param-select');
      if (pSel && botRef && !combatLocked) {
        const active = getActiveInspectorTarget();
        if (active) {
          active.params[pSel] = e.target.value;
          onChange?.(botRef);
          render();
        }
      }
    });

    el.addEventListener('dragstart', (e) => {
      const lib = e.target.closest?.('[data-lib-chip]');
      if (lib) {
        dragLibChipId = lib.getAttribute('data-lib-chip');
        dragSlotIdx = null;
        dragCondRef = null;
        return;
      }
      const condEl = e.target.closest?.('[data-drag-cond]');
      if (condEl) {
        const [sIdx, cIdx] = condEl.getAttribute('data-drag-cond').split(':').map(Number);
        dragCondRef = { slotIdx: sIdx, condIdx: cIdx };
        dragSlotIdx = null;
        dragLibChipId = null;
        return;
      }
      const slotEl = e.target.closest?.('[data-drag-slot]');
      if (slotEl) {
        dragSlotIdx = parseInt(slotEl.getAttribute('data-drag-slot'), 10);
        dragCondRef = null;
        dragLibChipId = null;
      }
    });
    el.addEventListener('dragover', (e) => {
      if (dragSlotIdx !== null || dragCondRef !== null || dragLibChipId !== null) {
        const row = e.target.closest?.('[data-prio-row]');
        if (row) {
          e.preventDefault();
          el.querySelectorAll('.tw-prio-row.is-drag-over').forEach((n) => n.classList.remove('is-drag-over'));
          row.classList.add('is-drag-over');
        }
      }
    });
    el.addEventListener('dragleave', (e) => {
      const row = e.target.closest?.('[data-prio-row]');
      if (row && !row.contains(e.relatedTarget)) {
        row.classList.remove('is-drag-over');
      }
    });
    el.addEventListener('dragend', () => {
      el.querySelectorAll('.tw-prio-row.is-drag-over').forEach((n) => n.classList.remove('is-drag-over'));
      dragLibChipId = null;
      dragSlotIdx = null;
      dragCondRef = null;
    });
    el.addEventListener('drop', (e) => {
      el.querySelectorAll('.tw-prio-row.is-drag-over').forEach((n) => n.classList.remove('is-drag-over'));
      if (combatLocked || !botRef) return;
      const row = e.target.closest?.('[data-prio-row]');
      if (!row) return;
      const targetKey = row.getAttribute('data-prio-row');
      e.preventDefault();

      if (dragLibChipId) {
        handleAddChip(dragLibChipId, targetKey);
        dragLibChipId = null;
        return;
      }
      if (dragCondRef) {
        const res = moveChipToPriorityRow(botRef, dragCondRef.slotIdx, dragCondRef.condIdx, targetKey);
        dragCondRef = null;
        if (!res.ok) saveFlashMsg = res.message ?? 'Konnte Bedingung nicht verschieben.';
        else {
          selectedTarget = res.targetKey;
          selectedSlotIdx = res.slotIdx;
          selectedCondIdx = res.condIdx ?? null;
          saveFlashMsg = '';
          onChange?.(botRef);
        }
        render();
        return;
      }
      if (dragSlotIdx !== null) {
        const res = moveChipToPriorityRow(botRef, dragSlotIdx, null, targetKey);
        dragSlotIdx = null;
        if (!res.ok) saveFlashMsg = res.message ?? 'Konnte Chip nicht verschieben.';
        else {
          selectedTarget = res.targetKey;
          selectedSlotIdx = res.slotIdx;
          selectedCondIdx = null;
          saveFlashMsg = '';
          onChange?.(botRef);
        }
        render();
      }
    });
  }

  return {
    init(ctx = {}) {
      containerEl = ctx.container ?? null;
      botRef = ctx.bot ?? null;
      const roster = careerManager?.getState?.()?.squadState?.roster;
      botsList = Array.isArray(ctx.bots) && ctx.bots.length > 0
        ? ctx.bots
        : (Array.isArray(roster) && roster.length > 0 ? roster : (botRef ? [botRef] : []));
      infoRowKey = null;
      validationDetailOpen = false;
      explainModalOpen = false;
      if (Array.isArray(ctx.unlockedChips)) unlockedChips = new Set(ctx.unlockedChips);
      combatLocked = Boolean(ctx.combatLocked);
      onChange = ctx.onChange ?? null;
      onSave = ctx.onSave ?? null;
      onBack = ctx.onBack ?? null;
      scrapAmount = ctx.scrap ?? 0;
      powerScore = ctx.powerScore ?? 0;
      saveFlashMsg = '';
      if (botRef) {
        ensureBotDefaults(botRef);
        selectedSlotIdx = botRef.chipStack.length > 0 ? 0 : -1;
        selectedCondIdx = null;
      }
      if (containerEl) {
        bindEvents(containerEl);
        render();
      }
      initialized = true;
    },
    setBot(bot, unlockedList) {
      botRef = bot;
      if (Array.isArray(unlockedList)) unlockedChips = new Set(unlockedList);
      if (botRef) {
        ensureBotDefaults(botRef);
        selectedSlotIdx = botRef.chipStack.length > 0 ? 0 : -1;
      } else {
        selectedSlotIdx = -1;
      }
      selectedCondIdx = null;
      previewLibChipId = null;
      saveFlashMsg = '';
      render();
    },
    setCombatLocked(locked) {
      combatLocked = Boolean(locked);
      render();
    },
    isExplainOpen: () => explainModalOpen,
    closeExplain: () => {
      explainModalOpen = false;
      render();
    },
    render,
    update() {},
    exportState() {
      return {
        initialized,
        selectedTarget,
        selectedSlotIdx,
        selectedCondIdx,
        categoryFilter,
        searchQuery,
        combatLocked,
        stackLength: botRef?.chipStack?.length ?? 0,
      };
    },
    importState(snapshot) {
      if (!snapshot || typeof snapshot !== 'object') return;
      if (typeof snapshot.selectedTarget === 'string') selectedTarget = snapshot.selectedTarget;
      if (typeof snapshot.selectedSlotIdx === 'number') selectedSlotIdx = snapshot.selectedSlotIdx;
      if (snapshot.selectedCondIdx === null || typeof snapshot.selectedCondIdx === 'number') {
        selectedCondIdx = snapshot.selectedCondIdx;
      }
      if (snapshot.categoryFilter && snapshot.categoryFilter !== 'ALL') categoryFilter = snapshot.categoryFilter;
      if (typeof snapshot.searchQuery === 'string') searchQuery = snapshot.searchQuery;
    },
    dispose() {
      disposeHologram();
      containerEl = null;
      botRef = null;
      initialized = false;
    },
  };
}

// =============================================================================
// 5. INTERACTIVE SQUAD BATTLEPLAN CHOREOGRAPHER (A1–H8 + 6.0s BFS Ghost-Path)
// =============================================================================

export const BATTLEPLAN_TEMPLATES = Object.freeze({
  Speerspitze: Object.freeze({ formationRotation: 0, initialHeading: 0, roe: 'FEUER_FREI', role: 'Lead', pendulumMode: false }),
  'Geist-Flanke': Object.freeze({ formationRotation: 90, initialHeading: 45, roe: 'FEUER_ERWIDERN', role: 'Flanking', pendulumMode: false }),
  Feuerschutz: Object.freeze({ formationRotation: 0, initialHeading: 0, roe: 'SPERRFEUER', role: 'Support', pendulumMode: false }),
  'Pendel-Logistik': Object.freeze({ formationRotation: 180, initialHeading: 0, roe: 'FEUER_ERWIDERN', role: 'Support', pendulumMode: true }),
});

const DEFAULT_COVER_TILES = Object.freeze([
  { x: 2, z: 3, type: 'LOW_WALL' },
  { x: 3, z: 3, type: 'HIGH_WALL' },
  { x: 4, z: 3, type: 'BREACH_WALL' },
  { x: 5, z: 3, type: 'LOW_WALL' },
]);

const DEFAULT_HOSTILE_VECTORS = Object.freeze([
  { fromX: 2.5, fromZ: 0.7, toX: 2.5, toZ: 2.4 },
  { fromX: 5.5, fromZ: 0.7, toX: 5.0, toZ: 2.4 },
]);

const TRAP_RADII = Object.freeze({
  MINE_PROX: 1.0,
  MINE_GLUE: 1.35,
  SEISMIC_THUMPER: 1.85,
});

export function hasClusterCycle(links = [], nextLink = null) {
  const all = nextLink ? [...links, nextLink] : [...links];
  const adj = new Map();
  for (const l of all) {
    const from = l?.from ?? l?.fromId;
    const to = l?.to ?? l?.toId;
    if (!from || !to) continue;
    if (!adj.has(from)) adj.set(from, []);
    adj.get(from).push(to);
  }
  const visited = new Set();
  const stack = new Set();
  function dfs(node) {
    if (stack.has(node)) return true;
    if (visited.has(node)) return false;
    visited.add(node);
    stack.add(node);
    for (const n of adj.get(node) ?? []) {
      if (dfs(n)) return true;
    }
    stack.delete(node);
    return false;
  }
  for (const k of adj.keys()) {
    if (dfs(k)) return true;
  }
  return false;
}

/**
 * Computes the 6.0s pre-battle Ghost-Path using 2D-BFS (`findPath2DBFS`) respecting walls
 * and the cluster's `initialHeading` (-45°, 0°, +45°).
 */
export function computeGhostPath6s(cluster, obstacles = DEFAULT_COVER_TILES, gridSize = 8) {
  const grid = new Uint8Array(gridSize * gridSize);
  for (const obs of obstacles ?? []) {
    const gx = Math.floor(obs.x);
    const gz = Math.floor(obs.z);
    if (gx >= 0 && gz >= 0 && gx < gridSize && gz < gridSize) {
      grid[gz * gridSize + gx] = obs.type === 'HIGH_WALL'
        ? TILE.HIGH_WALL
        : obs.type === 'BREACH_WALL'
          ? TILE.BREACH_WALL
          : TILE.LOW_WALL;
    }
  }

  const startX = Math.max(0.5, Math.min(gridSize - 0.5, cluster?.x ?? 3.5));
  const startZ = Math.max(0.5, Math.min(gridSize - 0.5, cluster?.z ?? 6.5));
  const headingRad = ((cluster?.initialHeading ?? 0) * Math.PI) / 180;
  const targetX = Math.max(0.5, Math.min(gridSize - 0.5, startX + Math.sin(headingRad) * 4.5));
  const targetZ = Math.max(0.5, Math.min(gridSize - 0.5, startZ - Math.cos(headingRad) * 4.5));

  const bfsSteps = findPath2DBFS(grid, gridSize, gridSize, startX, startZ, targetX, targetZ);
  const path = [{ x: startX, z: startZ, t: 0 }];
  const maxSteps = Math.max(1, bfsSteps.length);
  for (let i = 0; i < bfsSteps.length; i += 1) {
    path.push({
      x: bfsSteps[i].x,
      z: bfsSteps[i].z,
      t: Number((((i + 1) / maxSteps) * 6.0).toFixed(2)),
    });
  }
  return path;
}

function createDefaultClusters() {
  return [
    {
      id: 'ALPHA',
      label: 'CLUSTER ALPHA: SPEARHEAD',
      role: 'Lead',
      units: ['aegis', 'hunter'],
      powerScore: 280,
      chipChain: 'C_ENEMY_DETECTED -> A_DOME_SHIELD -> A_FIRE',
      x: 3.5,
      z: 6.5,
      formationRotation: 0,
      initialHeading: 0,
      goCode: 'GO_A',
      roe: 'FEUER_FREI',
      gadgets: ['DOME_SHIELD'],
      pendulumMode: false,
    },
    {
      id: 'BRAVO',
      label: 'CLUSTER BRAVO: GHOST-FLANK',
      role: 'Flanking',
      units: ['ghost', 'scout'],
      powerScore: 235,
      chipChain: 'C_NO_LOS -> A_FLANK -> A_FIRE',
      x: 6.5,
      z: 6.5,
      formationRotation: 90,
      initialHeading: -45,
      goCode: 'GO_B',
      roe: 'FEUER_ERWIDERN',
      gadgets: ['SENSOR_PYLON'],
      pendulumMode: false,
    },
    {
      id: 'CHARLIE',
      label: 'CLUSTER CHARLIE: MULE-LOGISTICS',
      role: 'Support',
      units: ['mule', 'engi'],
      powerScore: 190,
      chipChain: 'C_AMMO_LOW -> A_RESUPPLY_ALLY',
      x: 1.5,
      z: 6.5,
      formationRotation: 180,
      initialHeading: 0,
      goCode: 'GO_C',
      roe: 'FEUER_ERWIDERN',
      gadgets: ['REPAIR_NANITES'],
      pendulumMode: true,
    },
  ];
}

function createDefaultLinks() {
  return [
    { from: 'ALPHA', to: 'BRAVO', type: 'TETHER', label: 'TETHER 20m' },
    { from: 'ALPHA', to: 'CHARLIE', type: 'TRIGGER', label: 'TRIGGER: C_AMMO_LOW -> A_RESUPPLY_ALLY' },
    { from: 'BRAVO', to: 'CHARLIE', type: 'FALLBACK', label: 'FALLBACK' },
  ];
}

export function createBattleplanChoreographer() {
  let containerEl = null;
  let canvasEl = null;
  let metaRef = null;
  let clusters = createDefaultClusters();
  let links = createDefaultLinks();
  let coverTiles = DEFAULT_COVER_TILES.map((t) => ({ ...t }));
  let traps = [
    { x: 3.5, z: 4.5, type: 'MINE_PROX', radius: TRAP_RADII.MINE_PROX },
    { x: 5.5, z: 4.5, type: 'MINE_GLUE', radius: TRAP_RADII.MINE_GLUE },
  ];
  let selectedClusterId = 'ALPHA';
  let linkModeType = null; // null | 'TETHER' | 'TRIGGER' | 'FALLBACK'
  let linkMessage = '';
  let draggingClusterId = null;
  let timelineSec = 0;
  let isPlaying = false;
  let playRaf = null;
  let lastFrameTs = 0;
  let onSave = null;
  let onTestRun = null;
  let onExportJson = null;
  let initialized = false;

  const GRID_SIZE = 8;

  function getSelectedCluster() {
    return clusters.find((c) => c.id === selectedClusterId) ?? clusters[0] ?? null;
  }

  function persistToMeta() {
    if (!metaRef) return;
    metaRef.clusterState = metaRef.clusterState ?? {};
    metaRef.clusterState.clusters = structuredClone(clusters);
    metaRef.clusterState.clusterLinks = structuredClone(links);
    metaRef.clusterState.traps = structuredClone(traps);
  }

  function buildBattleplanJson() {
    return JSON.stringify({
      schema: 'tactical_warfare.battleplan.v1.4',
      gridSize: GRID_SIZE,
      clusters,
      clusterLinks: links,
      coverTiles,
      traps,
    }, null, 2);
  }

  function gridToCanvas(gx, gz, w, h) {
    const pad = 26;
    const cw = (w - pad * 2) / GRID_SIZE;
    const ch = (h - pad * 2) / GRID_SIZE;
    return { x: pad + gx * cw, y: pad + gz * ch, cw, ch, pad };
  }

  function canvasToGrid(cx, cy, w, h) {
    const pad = 26;
    const cw = (w - pad * 2) / GRID_SIZE;
    const ch = (h - pad * 2) / GRID_SIZE;
    return {
      x: Math.max(0.5, Math.min(GRID_SIZE - 0.5, Math.floor((cx - pad) / cw) + 0.5)),
      z: Math.max(5.5, Math.min(GRID_SIZE - 0.5, Math.floor((cy - pad) / ch) + 0.5)),
    };
  }

  function samplePathAtTime(path, sec) {
    if (!path || path.length === 0) return { x: 0, z: 0 };
    if (sec <= 0) return path[0];
    if (sec >= path[path.length - 1].t) return path[path.length - 1];
    for (let i = 0; i < path.length - 1; i += 1) {
      const a = path[i];
      const b = path[i + 1];
      if (sec >= a.t && sec <= b.t) {
        const f = (sec - a.t) / Math.max(0.001, b.t - a.t);
        return { x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f };
      }
    }
    return path[path.length - 1];
  }

  function drawCanvas() {
    if (!canvasEl) return;
    const ctx = canvasEl.getContext?.('2d');
    if (!ctx) return;
    const w = canvasEl.width;
    const h = canvasEl.height;
    const pad = 26;
    const cw = (w - pad * 2) / GRID_SIZE;
    const ch = (h - pad * 2) / GRID_SIZE;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#090c10';
    ctx.fillRect(0, 0, w, h);

    // Deployment Zone highlight (rows 6-8 / indices 5..7)
    ctx.fillStyle = 'rgba(0, 216, 255, 0.08)';
    ctx.fillRect(pad, pad + 5 * ch, GRID_SIZE * cw, 3 * ch);
    ctx.fillStyle = 'rgba(0, 216, 255, 0.55)';
    ctx.font = 'bold 9px monospace';
    ctx.fillText('DEPLOYMENT ZONE', pad + 6, pad + 5 * ch + 11);

    // Tactical A1–H8 Grid
    ctx.strokeStyle = 'rgba(48, 54, 61, 0.9)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= GRID_SIZE; i += 1) {
      const x = pad + i * cw;
      const y = pad + i * ch;
      ctx.beginPath(); ctx.moveTo(x, pad); ctx.lineTo(x, h - pad); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(pad, y); ctx.lineTo(w - pad, y); ctx.stroke();
    }
    ctx.fillStyle = '#8b949e';
    ctx.font = '10px monospace';
    ctx.textAlign = 'center';
    for (let i = 0; i < GRID_SIZE; i += 1) {
      ctx.fillText(String.fromCharCode(65 + i), pad + (i + 0.5) * cw, 16);
      ctx.fillText(String(i + 1), 13, pad + (i + 0.5) * ch + 3);
    }

    // Cover Tiles (LOW_WALL, HIGH_WALL, BREACH_WALL)
    for (const tile of coverTiles) {
      const x = pad + tile.x * cw;
      const y = pad + tile.z * ch;
      ctx.fillStyle = tile.type === 'HIGH_WALL' ? '#4a5565' : tile.type === 'BREACH_WALL' ? '#c62828' : '#303b4a';
      ctx.fillRect(x + 2, y + 2, cw - 4, ch - 4);
      ctx.strokeStyle = tile.type === 'BREACH_WALL' ? '#ff8a80' : '#8b949e';
      ctx.strokeRect(x + 2, y + 2, cw - 4, ch - 4);
      ctx.fillStyle = '#e6edf3';
      ctx.font = '8px monospace';
      ctx.fillText(tile.type === 'HIGH_WALL' ? 'HIGH' : tile.type === 'BREACH_WALL' ? 'BRCH' : 'LOW', x + cw * 0.5, y + ch * 0.55);
    }

    // Traps / Mines with radius circles
    for (const trap of traps) {
      const p = gridToCanvas(trap.x, trap.z, w, h);
      const color = trap.type === 'SEISMIC_THUMPER' ? '#FFD600' : trap.type === 'MINE_GLUE' ? '#FFB300' : '#FF3D00';
      ctx.save();
      ctx.strokeStyle = color;
      ctx.setLineDash([4, 3]);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, trap.radius * cw * 0.65, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Hostile Vectors (Red)
    ctx.strokeStyle = '#FF3D00';
    ctx.lineWidth = 2;
    for (const hv of DEFAULT_HOSTILE_VECTORS) {
      const a = gridToCanvas(hv.fromX, hv.fromZ, w, h);
      const b = gridToCanvas(hv.toX, hv.toZ, w, h);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      ctx.fillStyle = '#FF3D00';
      ctx.beginPath(); ctx.moveTo(b.x, b.y + 4); ctx.lineTo(b.x - 4, b.y - 4); ctx.lineTo(b.x + 4, b.y - 4); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#FF3D00';
    ctx.font = 'bold 9px monospace';
    ctx.fillText('HOSTILE VECTORS', w * 0.5, pad + 11);

    // Dependency Arrows (clusterLinks[])
    for (const link of links) {
      const fromC = clusters.find((c) => c.id === (link.from ?? link.fromId));
      const toC = clusters.find((c) => c.id === (link.to ?? link.toId));
      if (!fromC || !toC) continue;
      const a = gridToCanvas(fromC.x, fromC.z, w, h);
      const b = gridToCanvas(toC.x, toC.z, w, h);
      ctx.save();
      if (link.type === 'TETHER') {
        ctx.strokeStyle = '#00D8FF';
        ctx.setLineDash([]);
      } else if (link.type === 'TRIGGER') {
        ctx.strokeStyle = '#FFC400';
        ctx.setLineDash([6, 4]);
      } else {
        ctx.strokeStyle = '#D500F9';
        ctx.setLineDash([3, 3]);
      }
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      ctx.restore();

      const mx = (a.x + b.x) * 0.5;
      const my = (a.y + b.y) * 0.5;
      const lbl = link.label ?? link.type;
      ctx.fillStyle = 'rgba(13, 17, 23, 0.9)';
      ctx.fillRect(mx - 42, my - 7, 84, 14);
      ctx.fillStyle = link.type === 'TETHER' ? '#00D8FF' : link.type === 'TRIGGER' ? '#FFC400' : '#D500F9';
      ctx.font = '8px monospace';
      ctx.fillText(lbl.slice(0, 18), mx, my + 3);
    }

    // 6.0s BFS Ghost-Paths + Cluster Markers + Heading Vector Arrows
    for (const cl of clusters) {
      const path = computeGhostPath6s(cl, coverTiles, GRID_SIZE);
      ctx.save();
      ctx.strokeStyle = cl.id === selectedClusterId ? 'rgba(0, 230, 118, 0.85)' : 'rgba(0, 216, 255, 0.45)';
      ctx.setLineDash([4, 3]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      path.forEach((pt, idx) => {
        const p = gridToCanvas(pt.x, pt.z, w, h);
        if (idx === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.stroke();
      ctx.restore();

      // Animated position along timeline (0.0s .. 10.0s)
      const simPos = timelineSec > 0 ? samplePathAtTime(path, Math.min(6.0, timelineSec)) : cl;
      const sp = gridToCanvas(simPos.x, simPos.z, w, h);
      const headingRad = ((cl.initialHeading ?? 0) * Math.PI) / 180;

      // Glowing initialHeading arrow
      ctx.strokeStyle = '#00E676';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(sp.x, sp.y);
      ctx.lineTo(sp.x + Math.sin(headingRad) * 26, sp.y - Math.cos(headingRad) * 26);
      ctx.stroke();

      // Cluster node circle
      ctx.fillStyle = cl.id === selectedClusterId ? '#2979FF' : '#161b22';
      ctx.strokeStyle = cl.id === selectedClusterId ? '#FFD600' : '#00D8FF';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 9px monospace';
      ctx.fillText(cl.id.slice(0, 5), sp.x, sp.y + 3);
      if (cl.pendulumMode) {
        ctx.fillStyle = '#D500F9';
        ctx.font = '7px monospace';
        ctx.fillText('PENDEL', sp.x, sp.y + 21);
      }
    }
  }

  function stopPlayback() {
    isPlaying = false;
    if (playRaf && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(playRaf);
      playRaf = null;
    }
  }

  function stepPlayback(ts) {
    if (!isPlaying) return;
    const dt = lastFrameTs ? Math.min(0.1, (ts - lastFrameTs) / 1000) : 0.016;
    lastFrameTs = ts;
    timelineSec += dt;
    if (timelineSec > 10.0) timelineSec = 0;
    const slider = containerEl?.querySelector?.('#tw-bp-time-slider');
    const lbl = containerEl?.querySelector?.('#tw-bp-time-val');
    if (slider) slider.value = timelineSec.toFixed(1);
    if (lbl) lbl.textContent = `${timelineSec.toFixed(1)}s`;
    drawCanvas();
    playRaf = requestAnimationFrame(stepPlayback);
  }

  function render() {
    if (!containerEl) return;
    const sel = getSelectedCluster();
    const goCodes = ['GO_A', 'GO_B', 'GO_C'];
    const roes = ['FEUER_ERWIDERN', 'FEUER_FREI', 'SPERRFEUER'];
    const gadgetOptions = ['DOME_SHIELD', 'REPAIR_NANITES', 'SENSOR_PYLON', 'SEISMIC_THUMPER'];

    containerEl.innerHTML = `
      <div class="tw-bp-layout">
        <!-- Linke Spalte: SQUAD ROSTER & CHIP SLOTS -->
        <div class="tw-panel tw-bp-col">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong>SQUAD ROSTER &amp; CHIP SLOTS (${clusters.length}/${PERF_CONFIG.maxSavedClusters})</strong>
            <button type="button" class="tw-btn" id="tw-bp-add-cluster" ${clusters.length >= PERF_CONFIG.maxSavedClusters ? 'disabled' : ''}>+ CLUSTER</button>
          </div>
          <div style="display:flex;flex-direction:column;gap:6px;">
            ${clusters.map((cl) => `
              <div class="tw-bp-cluster-card${cl.id === selectedClusterId ? ' is-selected' : ''}" data-bp-cluster="${cl.id}">
                <div style="display:flex;justify-content:space-between;align-items:center;">
                  <strong style="font-size:11px;">${escapeHtml(cl.label)}</strong>
                  <span class="tw-badge ${cl.role === 'Lead' ? 'is-mark' : cl.role === 'Flanking' ? 'is-info' : 'is-ok'}">${escapeHtml(cl.role)}</span>
                </div>
                <div style="display:flex;justify-content:space-between;align-items:center;font-size:10px;color:var(--muted);">
                  <span>${cl.units.join(' + ').toUpperCase()}</span>
                  <span class="tw-badge">${cl.powerScore ?? 200} PS · ${cl.goCode}</span>
                </div>
                <div style="font-size:9px;color:var(--cyan);font-family:var(--font-mono);">${escapeHtml(cl.chipChain)}</div>
              </div>
            `).join('')}
          </div>
        </div>

        <!-- Mittlere Spalte: TACTICAL DEPLOYMENT CHOREOGRAPHER (A1–H8 + 0.0s..10.0s Timeline) -->
        <div class="tw-panel tw-bp-col" style="align-items:center;">
          <div style="width:100%;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">
            <strong>TACTICAL DEPLOYMENT CHOREOGRAPHER (A1–H8)</strong>
            <div style="display:flex;gap:4px;">
              <button type="button" class="tw-btn${linkModeType === 'TETHER' ? ' tw-btn-primary' : ''}" data-bp-linkmode="TETHER">TETHER</button>
              <button type="button" class="tw-btn${linkModeType === 'TRIGGER' ? ' tw-btn-gold' : ''}" data-bp-linkmode="TRIGGER">TRIGGER</button>
              <button type="button" class="tw-btn${linkModeType === 'FALLBACK' ? ' is-active' : ''}" data-bp-linkmode="FALLBACK">FALLBACK</button>
            </div>
          </div>
          ${linkMessage ? `<div class="tw-badge ${linkMessage.includes('blockiert') ? 'is-danger' : 'is-info'}" style="width:100%;">${escapeHtml(linkMessage)}</div>` : ''}
          <canvas id="tw-bp-canvas" width="500" height="390" style="width:100%;max-width:500px;border:1px solid var(--border);background:#090c10;cursor:crosshair;"></canvas>
          <div class="tw-bp-timeline" style="width:100%;">
            <button type="button" class="tw-btn tw-btn-primary" id="tw-bp-play">${isPlaying ? '❚❚ PAUSE' : '▶ PLAY 6.0s'}</button>
            <input type="range" id="tw-bp-time-slider" min="0" max="10" step="0.1" value="${timelineSec.toFixed(1)}" style="flex:1;" />
            <span class="tw-badge is-mark" id="tw-bp-time-val">${timelineSec.toFixed(1)}s</span>
          </div>
        </div>

        <!-- Rechte Spalte: CLUSTER CONTROLS & TEMPLATES -->
        <div class="tw-panel tw-bp-col">
          <strong>CLUSTER CONTROLS &amp; TEMPLATES</strong>
          ${!sel ? '' : `
            <div class="tw-card" style="padding:8px;">
              <div style="font-size:10px;color:var(--muted);">FORMATION ROTATION</div>
              <div style="display:flex;gap:4px;">
                ${[0, 90, 180, 270].map((deg) => `<button type="button" class="tw-btn${sel.formationRotation === deg ? ' tw-btn-primary' : ''}" data-bp-rot="${deg}">${deg}°</button>`).join('')}
              </div>
              <div style="font-size:10px;color:var(--muted);margin-top:6px;">INITIAL HEADING</div>
              <div style="display:flex;gap:4px;">
                ${[[-45, '-45° Links'], [0, '0° Mitte'], [45, '+45° Rechts']].map(([deg, lbl]) => `<button type="button" class="tw-btn${sel.initialHeading === deg ? ' tw-btn-ok' : ''}" data-bp-head="${deg}">${lbl}</button>`).join('')}
              </div>
            </div>

            <div class="tw-card" style="padding:8px;">
              <div style="font-size:10px;color:var(--muted);">4 EIN-KLICK-SCHABLONEN</div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px;">
                ${Object.keys(BATTLEPLAN_TEMPLATES).map((name) => `<button type="button" class="tw-btn" data-bp-tpl="${name}">${name}</button>`).join('')}
              </div>
            </div>

            <div class="tw-card" style="padding:8px;">
              <div style="font-size:10px;color:var(--muted);">GO-CODE SYNCHRONIZATION</div>
              <div style="display:flex;gap:4px;">
                ${goCodes.map((gc) => `<button type="button" class="tw-btn${sel.goCode === gc ? ' tw-btn-gold' : ''}" data-bp-go="${gc}">${gc}</button>`).join('')}
              </div>
              <div style="font-size:10px;color:var(--muted);margin-top:6px;">RULES OF ENGAGEMENT</div>
              <div style="display:flex;flex-wrap:wrap;gap:4px;">
                ${roes.map((r) => `<button type="button" class="tw-btn${sel.roe === r ? ' tw-btn-primary' : ''}" data-bp-roe="${r}" style="font-size:9px;">${r}</button>`).join('')}
              </div>
            </div>

            <div class="tw-card" style="padding:8px;">
              <div style="font-size:10px;color:var(--muted);">GADGETS &amp; FALLEN</div>
              <div style="display:flex;flex-wrap:wrap;gap:4px;">
                ${gadgetOptions.map((g) => `<button type="button" class="tw-btn${sel.gadgets?.includes(g) ? ' tw-btn-ok' : ''}" data-bp-gadget="${g}" style="font-size:9px;">${g}</button>`).join('')}
              </div>
            </div>
          `}
          <div style="display:flex;flex-direction:column;gap:6px;margin-top:auto;">
            <button type="button" class="tw-btn tw-btn-ok" id="tw-bp-test">[TEST RUN IN ARENA]</button>
            <button type="button" class="tw-btn tw-btn-primary" id="tw-bp-save">[SAVE BATTLEPLAN]</button>
            <button type="button" class="tw-btn" id="tw-bp-export">[EXPORT .JSON]</button>
          </div>
        </div>
      </div>
    `;

    canvasEl = containerEl.querySelector('#tw-bp-canvas');
    drawCanvas();
  }

  function bindEvents(el) {
    if (!el || el.__twBpBound) return;
    el.__twBpBound = true;

    el.addEventListener('click', (e) => {
      const clCard = e.target.closest?.('[data-bp-cluster]');
      if (clCard) {
        const clickedId = clCard.getAttribute('data-bp-cluster');
        if (linkModeType && clickedId !== selectedClusterId) {
          const candidate = { from: selectedClusterId, to: clickedId, type: linkModeType, label: `${linkModeType} ${selectedClusterId}→${clickedId}` };
          if (hasClusterCycle(links, candidate)) {
            linkMessage = `Zirkelbezug blockiert: ${selectedClusterId} → ${clickedId} (${linkModeType})!`;
          } else {
            links.push(candidate);
            linkMessage = `Link erstellt: ${selectedClusterId} → ${clickedId} (${linkModeType})`;
            persistToMeta();
          }
          linkModeType = null;
        } else {
          selectedClusterId = clickedId;
        }
        render();
        return;
      }

      const lm = e.target.closest?.('[data-bp-linkmode]');
      if (lm) {
        const mode = lm.getAttribute('data-bp-linkmode');
        linkModeType = linkModeType === mode ? null : mode;
        linkMessage = linkModeType ? `Ziel-Cluster für ${linkModeType} anklicken...` : '';
        render();
        return;
      }

      if (e.target.id === 'tw-bp-add-cluster' && clusters.length < PERF_CONFIG.maxSavedClusters) {
        const nextNum = clusters.length + 1;
        const newId = `C${nextNum}`;
        clusters.push({
          id: newId,
          label: `CLUSTER ${nextNum}`,
          role: 'Flanking',
          units: ['hunter'],
          powerScore: 135,
          chipChain: 'S_RADAR -> A_FIRE',
          x: Math.min(7.5, 1.5 + (clusters.length % 4) * 1.8),
          z: 6.5,
          formationRotation: 0,
          initialHeading: 0,
          goCode: 'GO_A',
          roe: 'FEUER_ERWIDERN',
          gadgets: [],
          pendulumMode: false,
        });
        selectedClusterId = newId;
        persistToMeta();
        render();
        return;
      }

      const rotBtn = e.target.closest?.('[data-bp-rot]');
      if (rotBtn) {
        const sel = getSelectedCluster();
        if (sel) sel.formationRotation = parseInt(rotBtn.getAttribute('data-bp-rot'), 10);
        persistToMeta();
        render();
        return;
      }

      const headBtn = e.target.closest?.('[data-bp-head]');
      if (headBtn) {
        const sel = getSelectedCluster();
        if (sel) sel.initialHeading = parseInt(headBtn.getAttribute('data-bp-head'), 10);
        persistToMeta();
        render();
        return;
      }

      const tplBtn = e.target.closest?.('[data-bp-tpl]');
      if (tplBtn) {
        const tplName = tplBtn.getAttribute('data-bp-tpl');
        const tpl = BATTLEPLAN_TEMPLATES[tplName];
        const sel = getSelectedCluster();
        if (sel && tpl) {
          sel.formationRotation = tpl.formationRotation;
          sel.initialHeading = tpl.initialHeading;
          sel.roe = tpl.roe;
          sel.role = tpl.role;
          sel.pendulumMode = Boolean(tpl.pendulumMode);
          linkMessage = `Schablone "${tplName}" angewendet`;
        }
        persistToMeta();
        render();
        return;
      }

      const goBtn = e.target.closest?.('[data-bp-go]');
      if (goBtn) {
        const sel = getSelectedCluster();
        if (sel) sel.goCode = goBtn.getAttribute('data-bp-go');
        persistToMeta();
        render();
        return;
      }

      const roeBtn = e.target.closest?.('[data-bp-roe]');
      if (roeBtn) {
        const sel = getSelectedCluster();
        if (sel) sel.roe = roeBtn.getAttribute('data-bp-roe');
        persistToMeta();
        render();
        return;
      }

      const gadBtn = e.target.closest?.('[data-bp-gadget]');
      if (gadBtn) {
        const sel = getSelectedCluster();
        const gid = gadBtn.getAttribute('data-bp-gadget');
        if (sel) {
          sel.gadgets = sel.gadgets ?? [];
          if (sel.gadgets.includes(gid)) sel.gadgets = sel.gadgets.filter((x) => x !== gid);
          else sel.gadgets.push(gid);
        }
        persistToMeta();
        render();
        return;
      }

      if (e.target.id === 'tw-bp-play') {
        if (isPlaying) {
          stopPlayback();
        } else {
          isPlaying = true;
          lastFrameTs = 0;
          playRaf = requestAnimationFrame(stepPlayback);
        }
        render();
        return;
      }

      if (e.target.id === 'tw-bp-test') {
        onTestRun?.();
        return;
      }

      if (e.target.id === 'tw-bp-save') {
        persistToMeta();
        onSave?.({ clusters, clusterLinks: links, traps });
        linkMessage = 'Battleplan gespeichert';
        render();
        return;
      }

      if (e.target.id === 'tw-bp-export') {
        onExportJson?.('squad.battleplan.json', buildBattleplanJson());
      }
    });

    el.addEventListener('input', (e) => {
      if (e.target.id === 'tw-bp-time-slider') {
        timelineSec = parseFloat(e.target.value) || 0;
        const lbl = el.querySelector('#tw-bp-time-val');
        if (lbl) lbl.textContent = `${timelineSec.toFixed(1)}s`;
        drawCanvas();
      }
    });

    el.addEventListener('mousedown', (e) => {
      if (e.target.id !== 'tw-bp-canvas' || !canvasEl) return;
      const rect = canvasEl.getBoundingClientRect();
      const cx = ((e.clientX - rect.left) / rect.width) * canvasEl.width;
      const cy = ((e.clientY - rect.top) / rect.height) * canvasEl.height;
      for (const cl of clusters) {
        const p = gridToCanvas(cl.x, cl.z, canvasEl.width, canvasEl.height);
        if (Math.hypot(p.x - cx, p.y - cy) <= 18) {
          draggingClusterId = cl.id;
          selectedClusterId = cl.id;
          return;
        }
      }
    });

    el.addEventListener('mousemove', (e) => {
      if (!draggingClusterId || !canvasEl) return;
      const rect = canvasEl.getBoundingClientRect();
      const cx = ((e.clientX - rect.left) / rect.width) * canvasEl.width;
      const cy = ((e.clientY - rect.top) / rect.height) * canvasEl.height;
      const g = canvasToGrid(cx, cy, canvasEl.width, canvasEl.height);
      const cl = clusters.find((c) => c.id === draggingClusterId);
      if (cl) {
        cl.x = g.x;
        cl.z = g.z;
        drawCanvas();
      }
    });

    el.addEventListener('mouseup', () => {
      if (draggingClusterId) {
        draggingClusterId = null;
        persistToMeta();
      }
    });
  }

  return {
    init(ctx = {}) {
      containerEl = ctx.container ?? null;
      metaRef = ctx.meta ?? null;
      onSave = ctx.onSave ?? null;
      onTestRun = ctx.onTestRun ?? null;
      onExportJson = ctx.onExportJson ?? null;
      if (Array.isArray(metaRef?.clusterState?.clusters) && metaRef.clusterState.clusters.length > 0) {
        clusters = structuredClone(metaRef.clusterState.clusters);
      }
      if (Array.isArray(metaRef?.clusterState?.clusterLinks)) {
        links = structuredClone(metaRef.clusterState.clusterLinks);
      }
      selectedClusterId = clusters[0]?.id ?? 'ALPHA';
      if (containerEl) {
        bindEvents(containerEl);
        render();
      }
      initialized = true;
    },
    addLink(candidate) {
      if (hasClusterCycle(links, candidate)) return { ok: false, reason: 'CYCLE' };
      links.push(candidate);
      persistToMeta();
      return { ok: true };
    },
    applyTemplate(clusterId, templateName) {
      const tpl = BATTLEPLAN_TEMPLATES[templateName];
      const cl = clusters.find((c) => c.id === clusterId);
      if (!tpl || !cl) return false;
      cl.formationRotation = tpl.formationRotation;
      cl.initialHeading = tpl.initialHeading;
      cl.roe = tpl.roe;
      cl.role = tpl.role;
      cl.pendulumMode = Boolean(tpl.pendulumMode);
      return true;
    },
    getClusters: () => clusters,
    getLinks: () => links,
    exportBattleplanJson: buildBattleplanJson,
    render,
    update(dt = 0) {
      if (isPlaying && !playRaf) {
        timelineSec = (timelineSec + dt) % 10.0;
        drawCanvas();
      }
    },
    exportState() {
      return {
        initialized,
        selectedClusterId,
        clusterCount: clusters.length,
        linkCount: links.length,
        timelineSec,
        isPlaying,
      };
    },
    importState(snapshot) {
      if (!snapshot || typeof snapshot !== 'object') return;
      if (snapshot.selectedClusterId) selectedClusterId = snapshot.selectedClusterId;
      if (typeof snapshot.timelineSec === 'number') timelineSec = snapshot.timelineSec;
    },
    dispose() {
      stopPlayback();
      containerEl = null;
      canvasEl = null;
      initialized = false;
    },
  };
}

export const chipEditor = createChipEditor();
export const battleplanChoreographer = createBattleplanChoreographer();

export const init = (ctx) => chipEditor.init(ctx);
export const update = (dt, ctx) => chipEditor.update(dt, ctx);
export const exportState = () => chipEditor.exportState();
export const importState = (s) => chipEditor.importState(s);
export const dispose = () => chipEditor.dispose();
