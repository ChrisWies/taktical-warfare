/**
 * TACTICAL WARFARE (v1.9-ui) — Contrast Crosshairs, Hitmarkers, Honeycomb Ammo/Formation HUD & Kill-Feed Helpers
 * Sources: docs/specs/05A_SPEC_UI_HUD_WORKSHOP_CODEX.md §10 & 08_SPEC_UI_THEME_AND_ICONS.md §10
 * Pure HTML/SVG builders — zero Three.js dependency, zero per-frame allocations/FPS loss.
 */

import { COMBAT_FEEDBACK_CONFIG } from '../config/balanceConfig.js';

export const CROSSHAIR_PRESET_IDS = Object.freeze([
  'assault',
  'shotgun',
  'sniper',
  'mortar',
  'tank',
  'drone',
]);

export const KILL_FEED_MAX_ENTRIES = COMBAT_FEEDBACK_CONFIG.killFeedMaxEntries ?? 4;
export const KILL_FEED_TTL_SEC = COMBAT_FEEDBACK_CONFIG.killFeedTtlSec ?? 4.5;

const OUTLINE_COLOR = COMBAT_FEEDBACK_CONFIG.crosshairColors?.outline ?? '#05080d';
const DRONE_CHASSIS = new Set(['spotter_drone', 'interceptor_drone', 'cargo_drone', 'CARGO_DRONE']);
const HEAVY_TANK_CHASSIS = new Set(['siege_tank', 'light_apc', 'heavy_mortar_walker']);

function escapeHtml(raw) {
  return String(raw ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function hexPoints(cx, cy, r, flatTop = false) {
  const pts = [];
  for (let i = 0; i < 6; i += 1) {
    const angleDeg = flatTop ? (60 * i) : (60 * i - 30);
    const rad = (angleDeg * Math.PI) / 180;
    pts.push(`${(cx + r * Math.cos(rad)).toFixed(1)},${(cy + r * Math.sin(rad)).toFixed(1)}`);
  }
  return pts.join(' ');
}

function hexSegmentCoords(cx, cy, r, flatTop = false) {
  const verts = [];
  for (let i = 0; i < 6; i += 1) {
    const angleDeg = flatTop ? (60 * i) : (60 * i - 30);
    const rad = (angleDeg * Math.PI) / 180;
    verts.push([cx + r * Math.cos(rad), cy + r * Math.sin(rad)]);
  }
  const segs = [];
  for (let i = 0; i < 6; i += 1) {
    const [x1, y1] = verts[i];
    const [x2, y2] = verts[(i + 1) % 6];
    // Trim slightly from corners for crisp 6-segment bezel gaps
    const t = 0.09;
    segs.push({
      x1: (x1 + (x2 - x1) * t).toFixed(1),
      y1: (y1 + (y2 - y1) * t).toFixed(1),
      x2: (x2 - (x2 - x1) * t).toFixed(1),
      y2: (y2 - (y2 - y1) * t).toFixed(1),
    });
  }
  return segs;
}

function doubleStroke(markup, color, { barWidth = 3, outlineWidth = 7, linecap = 'square' } = {}) {
  return `<g fill="none" stroke-linecap="${linecap}" stroke-linejoin="round">`
    + `<g stroke="${OUTLINE_COLOR}" stroke-width="${outlineWidth}">${markup}</g>`
    + `<g stroke="${color}" stroke-width="${barWidth}">${markup}</g>`
    + `</g>`;
}

export function resolveCrosshairPresetId(chassisId = '', weaponId = '', isDrone = false) {
  const cId = String(chassisId ?? '');
  const wId = String(weaponId ?? '').toUpperCase();
  if (isDrone || DRONE_CHASSIS.has(cId)) return 'drone';
  if (wId === 'MORTAR' || wId === 'HEAVY_MORTAR') return 'mortar';
  if (wId === 'SNIPER_RIFLE' || wId === 'RAILGUN') return 'sniper';
  if (wId === 'SHOTGUN') return 'shotgun';
  if (wId === 'TANK_CANNON' || wId === 'ROCKET_LAUNCHER') return 'tank';
  if (HEAVY_TANK_CHASSIS.has(cId) && (wId.includes('CANNON') || wId.includes('ROCKET') || wId === '')) return 'tank';
  return 'assault';
}

export function renderCrosshairSvg(presetId = 'assault', opts = {}) {
  const color = opts.color ?? COMBAT_FEEDBACK_CONFIG.crosshairColors?.neutral ?? '#39FF14';
  const spread = Math.max(4, Math.min(11, Math.round(Number(opts.spreadPx ?? 6))));
  const tankMouseColor = opts.tankMouseColor ?? COMBAT_FEEDBACK_CONFIG.crosshairColors?.tankMouse ?? '#FFB300';
  const tankBarrelColor = opts.tankBarrelColor ?? COMBAT_FEEDBACK_CONFIG.crosshairColors?.tankBarrel ?? '#00E676';
  const tx = Number.isFinite(opts.tankOffsetX) ? Math.max(-8, Math.min(8, opts.tankOffsetX)) : 0;
  const ty = Number.isFinite(opts.tankOffsetY) ? Math.max(-8, Math.min(8, opts.tankOffsetY)) : 0;
  const c = 22;

  let body = '';
  if (presetId === 'shotgun') {
    const r = Math.min(16, Math.max(9, 8 + spread * 0.7));
    const outer = `<circle cx="${c}" cy="${c}" r="${r.toFixed(1)}" stroke-dasharray="14 8"/>`
      + `<line x1="${c}" y1="3" x2="${c}" y2="7"/>`
      + `<line x1="${c}" y1="37" x2="${c}" y2="41"/>`
      + `<line x1="3" y1="${c}" x2="7" y2="${c}"/>`
      + `<line x1="37" y1="${c}" x2="41" y2="${c}"/>`;
    body = doubleStroke(outer, color, { barWidth: 3, outlineWidth: 7, linecap: 'round' })
      + `<circle cx="${c}" cy="${c}" r="3.4" fill="${OUTLINE_COLOR}"/><circle cx="${c}" cy="${c}" r="1.8" fill="${color}"/>`;
  } else if (presetId === 'sniper') {
    const geom = `<polyline points="15,28 22,20 29,28"/>`
      + `<line x1="4" y1="${c}" x2="13" y2="${c}"/>`
      + `<line x1="31" y1="${c}" x2="40" y2="${c}"/>`
      + `<line x1="${c}" y1="4" x2="${c}" y2="12"/>`
      + `<line x1="16" y1="34" x2="28" y2="34"/>`;
    body = doubleStroke(geom, color, { barWidth: 3, outlineWidth: 7, linecap: 'square' });
  } else if (presetId === 'mortar') {
    const geom = `<path d="M9,14 Q22,5 35,14"/>`
      + `<line x1="${c}" y1="9" x2="${c}" y2="38"/>`
      + `<line x1="14" y1="18" x2="30" y2="18"/>`
      + `<line x1="16" y1="25" x2="28" y2="25"/>`
      + `<line x1="18" y1="32" x2="26" y2="32"/>`;
    body = doubleStroke(geom, color, { barWidth: 3, outlineWidth: 7, linecap: 'round' });
  } else if (presetId === 'tank') {
    const mouseGeom = `<polyline points="10,4 4,4 4,10"/>`
      + `<polyline points="34,4 40,4 40,10"/>`
      + `<polyline points="10,40 4,40 4,34"/>`
      + `<polyline points="34,40 40,40 40,34"/>`
      + `<line x1="4" y1="${c}" x2="11" y2="${c}"/>`
      + `<line x1="33" y1="${c}" x2="40" y2="${c}"/>`;
    const barrelGeom = `<line x1="${c + tx}" y1="${15 + ty}" x2="${c + tx}" y2="${19 + ty}"/>`
      + `<line x1="${c + tx}" y1="${25 + ty}" x2="${c + tx}" y2="${29 + ty}"/>`
      + `<line x1="${15 + tx}" y1="${c + ty}" x2="${19 + tx}" y2="${c + ty}"/>`
      + `<line x1="${25 + tx}" y1="${c + ty}" x2="${29 + tx}" y2="${c + ty}"/>`
      + `<circle cx="${c + tx}" cy="${c + ty}" r="1.4"/>`;
    body = doubleStroke(mouseGeom, tankMouseColor, { barWidth: 3, outlineWidth: 7, linecap: 'square' })
      + doubleStroke(barrelGeom, tankBarrelColor, { barWidth: 3, outlineWidth: 7, linecap: 'square' });
  } else if (presetId === 'drone') {
    const geom = `<polyline points="11,6 5,6 5,12"/>`
      + `<polyline points="33,6 39,6 39,12"/>`
      + `<polyline points="11,38 5,38 5,32"/>`
      + `<polyline points="33,38 39,38 39,32"/>`
      + `<polygon points="${c},15 29,${c} ${c},29 15,${c}"/>`;
    body = doubleStroke(geom, color, { barWidth: 3, outlineWidth: 7, linecap: 'square' });
  } else {
    const gap = Math.max(5, Math.min(10, spread));
    const len = 8;
    const geom = `<line x1="${c}" y1="${c - gap - len}" x2="${c}" y2="${c - gap}"/>`
      + `<line x1="${c}" y1="${c + gap}" x2="${c}" y2="${c + gap + len}"/>`
      + `<line x1="${c - gap - len}" y1="${c}" x2="${c - gap}" y2="${c}"/>`
      + `<line x1="${c + gap}" y1="${c}" x2="${c + gap + len}" y2="${c}"/>`;
    body = doubleStroke(geom, color, { barWidth: 3, outlineWidth: 7, linecap: 'square' })
      + `<circle cx="${c}" cy="${c}" r="3.4" fill="${OUTLINE_COLOR}"/><circle cx="${c}" cy="${c}" r="1.7" fill="${color}"/>`;
  }

  return `<svg class="tw-crosshair-svg" data-preset="${escapeHtml(presetId)}" viewBox="0 0 44 44" width="42" height="42" aria-hidden="true">${body}</svg>`;
}

export function renderHitMarkerSvg(kind = 'hit') {
  const colors = COMBAT_FEEDBACK_CONFIG.hitMarkerColors ?? {};
  const color = colors[kind] ?? colors.hit ?? '#FFD600';
  const innerX = `<line x1="10" y1="10" x2="17" y2="17"/>`
    + `<line x1="34" y1="10" x2="27" y2="17"/>`
    + `<line x1="10" y1="34" x2="17" y2="27"/>`
    + `<line x1="34" y1="34" x2="27" y2="27"/>`;
  const outerX = kind === 'kill'
    ? (`<line x1="4" y1="4" x2="11" y2="11"/>`
      + `<line x1="40" y1="4" x2="33" y2="11"/>`
      + `<line x1="4" y1="40" x2="11" y2="33"/>`
      + `<line x1="40" y1="40" x2="33" y2="33"/>`)
    : '';

  return `<svg class="tw-hitmarker-svg" data-kind="${escapeHtml(kind)}" viewBox="0 0 44 44" width="42" height="42" aria-hidden="true">${doubleStroke(innerX + outerX, color, { barWidth: 3, outlineWidth: 7, linecap: 'square' })}</svg>`;
}

export function renderHexAmmoClusterSvg({
  mag = 0,
  maxMag = 30,
  reserve = 0,
  infiniteAmmo = false,
  reloadTimer = 0,
  reloadDuration = 1.5,
  lowAmmo = false,
  isDrone = false,
  slotIndex = 1,
} = {}) {
  const safeMax = Math.max(1, Number(maxMag) || 1);
  const safeMag = Math.max(0, Number(mag) || 0);
  const ratio = infiniteAmmo ? 1 : Math.max(0, Math.min(1, safeMag / safeMax));
  const activeSegs = infiniteAmmo ? 6 : (safeMag > 0 ? Math.max(1, Math.ceil(ratio * 6)) : 0);
  const isReloading = Number(reloadTimer) > 0;
  const accent = isDrone
    ? '#38bdf8'
    : (isReloading || lowAmmo)
      ? '#FFD600'
      : safeMag <= 0 && !infiniteAmmo
        ? '#FF1744'
        : '#38bdf8';

  const mainCx = 86;
  const mainCy = 58;
  const mainR = 36;
  const segs = hexSegmentCoords(mainCx, mainCy, mainR - 4, false);
  const segMarkup = segs.map((s, idx) => {
    const on = idx < activeSegs;
    return `<line data-hex-seg="${idx}" x1="${s.x1}" y1="${s.y1}" x2="${s.x2}" y2="${s.y2}" stroke="${on ? accent : 'rgba(148,163,184,0.22)'}" stroke-width="4.2" stroke-linecap="round"/>`;
  }).join('');

  const ringPerimeter = 2 * Math.PI * 25;
  const safeReloadDur = Math.max(0.2, Number(reloadDuration) || 1.5);
  const reloadProgress = isReloading
    ? Math.max(0, Math.min(1, 1 - Number(reloadTimer) / safeReloadDur))
    : 0;
  const dashOffset = (ringPerimeter * (1 - reloadProgress)).toFixed(1);

  const mainLabel = isDrone
    ? 'DRN'
    : infiniteAmmo
      ? '∞'
      : isReloading
        ? `${Number(reloadTimer).toFixed(1)}s`
        : String(Math.round(safeMag));

  const resLabel = isDrone ? 'AI' : infiniteAmmo ? '∞' : String(Math.max(0, Math.round(Number(reserve) || 0)));

  return `<svg id="tw-hex-ammo-svg" class="tw-hex-ammo-svg" viewBox="0 0 132 104" width="132" height="104" aria-hidden="true">`
    // Upper satellite hex (Reserve)
    + `<polygon points="${hexPoints(38, 28, 22, false)}" fill="#05080d" stroke="rgba(148,163,184,0.55)" stroke-width="1.5"/>`
    + `<polygon points="${hexPoints(38, 28, 19, false)}" fill="none" stroke="rgba(56,189,248,0.28)" stroke-width="1"/>`
    + `<text x="38" y="23" text-anchor="middle" fill="#8b949e" font-size="7" font-family="var(--font-hud)" font-weight="700">RES</text>`
    + `<text x="38" y="36" text-anchor="middle" fill="#e6edf3" font-size="11" font-family="var(--font-num)" font-weight="700">${escapeHtml(resLabel)}</text>`
    // Lower/side satellite hex (Active Slot)
    + `<polygon points="${hexPoints(36, 74, 20, false)}" fill="#05080d" stroke="rgba(56,189,248,0.55)" stroke-width="1.5"/>`
    + `<text x="36" y="69" text-anchor="middle" fill="#8b949e" font-size="6.5" font-family="var(--font-hud)" font-weight="700">SLOT</text>`
    + `<text x="36" y="82" text-anchor="middle" fill="#38bdf8" font-size="11" font-family="var(--font-num)" font-weight="700">${escapeHtml(isDrone ? 'C' : String(slotIndex))}</text>`
    // Main honeycomb hex (Magazine + 6-segment rim + reload sweep)
    + `<polygon points="${hexPoints(mainCx, mainCy, mainR, false)}" fill="#05080d" stroke="${accent}" stroke-width="1.8"/>`
    + segMarkup
    + `<polygon data-hex-reload-ring="true" points="${hexPoints(mainCx, mainCy, 25, false)}" fill="none" stroke="${isReloading ? '#FFD600' : 'rgba(56,189,248,0.16)'}" stroke-width="${isReloading ? '2.8' : '1'}" stroke-dasharray="${ringPerimeter.toFixed(1)}" stroke-dashoffset="${isReloading ? dashOffset : '0'}" stroke-linecap="round"/>`
    + `<text x="${mainCx}" y="${mainCy - 8}" text-anchor="middle" fill="#8b949e" font-size="7" font-family="var(--font-hud)" font-weight="700">${isReloading ? 'RELOAD' : (isDrone ? 'MODE' : 'MAG')}</text>`
    + `<text x="${mainCx}" y="${mainCy + 10}" text-anchor="middle" fill="${isReloading ? '#FFD600' : '#f0f6fc'}" font-size="${isReloading ? '14' : '20'}" font-family="var(--font-num)" font-weight="700">${escapeHtml(mainLabel)}</text>`
    + `</svg>`;
}

export function renderHexFormationSvg(mode = 'AUTO', allyCount = 4) {
  const safeMode = String(mode ?? 'AUTO');
  const cx = 34;
  const cy = 34;
  const layouts = {
    AUTO: [[19, 20, '#38bdf8'], [49, 20, '#38bdf8'], [19, 48, '#38bdf8'], [49, 48, '#38bdf8']],
    FOLLOW: [[14, 34, '#38bdf8'], [23, 47, '#38bdf8'], [45, 47, '#38bdf8'], [54, 34, '#38bdf8']],
    COVER_ME: [[34, 15, '#39FF14'], [16, 34, '#39FF14'], [52, 34, '#39FF14'], [34, 53, '#39FF14']],
    WAIT: [[14, 34, '#FFD600'], [24, 34, '#FFD600'], [44, 34, '#FFD600'], [54, 34, '#FFD600']],
    RETREAT: [[16, 51, '#FF1744'], [27, 54, '#FF1744'], [41, 54, '#FF1744'], [52, 51, '#FF1744']],
    FLANK_LEFT: [[15, 19, '#38bdf8'], [14, 34, '#38bdf8'], [20, 49, '#38bdf8'], [28, 17, '#38bdf8']],
    FLANK_RIGHT: [[53, 19, '#38bdf8'], [54, 34, '#38bdf8'], [48, 49, '#38bdf8'], [40, 17, '#38bdf8']],
  };
  let botPts = layouts[safeMode];
  if (!botPts) {
    if (safeMode.startsWith('FLANK')) {
      botPts = safeMode.includes('LEFT') ? layouts.FLANK_LEFT : layouts.FLANK_RIGHT;
    } else {
      botPts = layouts.AUTO;
    }
  }
  const visibleCount = Math.max(0, Math.min(4, Number.isFinite(Number(allyCount)) ? Number(allyCount) : 4));
  const botHexes = botPts.slice(0, visibleCount > 0 ? visibleCount : 4).map(([bx, by, fill], idx) => (
    `<polygon class="tw-fhex-bot" data-bot-hex="${idx}" points="${hexPoints(bx, by, 5.8, false)}" fill="${fill}" stroke="#05080d" stroke-width="1.8"/>`
  )).join('');

  return `<polygon points="${hexPoints(cx, cy, 31, false)}" fill="#05080d" stroke="rgba(56,189,248,0.65)" stroke-width="1.6"/>`
    + `<polygon points="${hexPoints(cx, cy, 22, false)}" fill="none" stroke="rgba(148,163,184,0.28)" stroke-width="1" stroke-dasharray="3 2"/>`
    + botHexes
    + `<polygon class="tw-fhex-player" points="${hexPoints(cx, cy, 7.2, false)}" fill="#FFD600" stroke="#05080d" stroke-width="2"/>`;
}

export function renderKillFeedRowHtml(entry, fadeProgress = 0) {
  const killer = escapeHtml(entry?.shooterName ?? entry?.shooterId ?? 'ARENA');
  const victim = escapeHtml(entry?.targetName ?? entry?.targetId ?? 'BOT');
  const killerCls = entry?.shooterTeam === 'TEAM_RED'
    ? 'is-red'
    : entry?.shooterTeam === 'TEAM_GOLD'
      ? 'is-gold'
      : 'is-blue';
  const victimCls = entry?.targetTeam === 'TEAM_RED'
    ? 'is-red'
    : entry?.targetTeam === 'TEAM_GOLD'
      ? 'is-gold'
      : 'is-blue';
  const badge = entry?.isHeadshot
    ? '<span class="tw-kf-badge tw-kf-badge-headshot">⌖ HEADSHOT</span>'
    : entry?.isOverkill
      ? '<span class="tw-kf-badge tw-kf-badge-overkill">💥 OVERKILL</span>'
      : `<span class="tw-kf-weapon">${escapeHtml(entry?.weaponId ?? 'KILL')}</span>`;

  const remaining = Math.max(0, 1 - Math.max(0, Math.min(1, fadeProgress)));
  const opacity = remaining < 0.2 ? (remaining / 0.2).toFixed(2) : '1';
  return `<div class="tw-kf-row" style="opacity:${opacity};">`
    + `<span class="tw-kf-name ${killerCls}">[${killer}]</span>`
    + `${badge}`
    + `<span class="tw-kf-arrow">→</span>`
    + `<span class="tw-kf-name ${victimCls}">[${victim}]</span>`
    + `</div>`;
}
