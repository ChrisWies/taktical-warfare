/**
 * TACTICAL WARFARE (v1.9-ui) — AI Profile Card ("KI-Steckbrief") for .squad.json / .bot.json imports
 * Source: docs/specs/06_SPEC_MODES_MULTIPLAYER_META.md §9 (`STADIUM-GAGS-UI`)
 */

const OFFENSIVE_CHIPS = new Set([
  'A_FIRE', 'A_FLANK', 'A_GRENADE', 'A_OVERLOAD', 'A_PLANT_C4',
  'A_GROUND_SLAM', 'A_SAPPER_DETONATE', 'A_TAUNT', 'A_BURROW',
  'A_MINE', 'A_PLACE_MINE', 'A_BURROW_MINE', 'F_MARK', 'F_SYNC',
]);

const DEFENSIVE_CHIPS = new Set([
  'A_RETREAT', 'A_COVER', 'A_WAIT', 'A_SHIELD', 'A_HEAL',
  'A_RESUPPLY_ALLY', 'A_SMOKE_COVER', 'A_DOME_SHIELD',
  'A_TOW_OR_ESCORT', 'A_TOW_ALLY', 'A_RECOVER_CORE',
  'F_DISTRESS_BEACON', 'F_REQUEST_SUPPLY', 'F_REQUEST',
]);

const ARENA_TERRAIN_LABELS = Object.freeze({
  hex_fortress: 'Waben-Festung',
  bunker_courtyard: 'Bunker-Hof',
  semi_default: 'Semi-Arena',
  firing_range: 'Schießstand',
});

function escapeHtml(raw) {
  return String(raw ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function extractChipIds(chips = []) {
  const out = [];
  for (const item of Array.isArray(chips) ? chips : []) {
    if (typeof item === 'string') {
      out.push(item);
    } else if (item && typeof item === 'object') {
      const id = item.chipId ?? item.chip ?? item.id;
      if (typeof id === 'string') out.push(id);
    }
  }
  return out;
}

export function computeAggressionFromChips(chips = []) {
  const ids = extractChipIds(chips);
  let offensiveCount = 0;
  let defensiveCount = 0;
  for (const id of ids) {
    if (OFFENSIVE_CHIPS.has(id)) offensiveCount += 1;
    else if (DEFENSIVE_CHIPS.has(id)) defensiveCount += 1;
  }
  const relevant = offensiveCount + defensiveCount;
  const score = relevant === 0
    ? 50
    : Math.max(0, Math.min(100, Math.round((offensiveCount / relevant) * 100)));
  const label = score >= 80
    ? 'BERSERKER'
    : score >= 60
      ? 'OFFENSIV'
      : score >= 40
        ? 'AUSGEWOGEN'
        : 'DEFENSIV';
  return {
    score,
    label,
    offensiveCount,
    defensiveCount,
    totalChips: ids.length,
  };
}

export function inferPreferredEnvironment(payload = {}, chipIds = []) {
  const explicitTerrain = payload?.preferredTerrain
    ?? payload?.preferredArena
    ?? (payload?.recommendedArenaId ? (ARENA_TERRAIN_LABELS[payload.recommendedArenaId] ?? payload.recommendedArenaId) : null);
  const explicitWeather = payload?.preferredWeather ?? payload?.weather ?? null;

  let terrain = explicitTerrain ? String(explicitTerrain) : null;
  let weather = explicitWeather ? String(explicitWeather) : null;

  const has = (id) => chipIds.includes(id);
  if (!terrain) {
    if (has('A_BURROW') || has('S_CHOKEPOINT') || has('A_MINE') || has('A_PLACE_MINE')) {
      terrain = 'Bunker / Engpässe';
    } else if (has('S_OPTIMAL_RANGE') || has('C_TARGET_MARKED')) {
      terrain = 'Offene Wabe';
    } else if (has('C_LOW_VISIBILITY') || has('S_SOUND')) {
      terrain = 'Nacht-Sektor';
    } else {
      terrain = 'Allround-Arena';
    }
  }
  if (!weather) {
    if (has('C_LOW_VISIBILITY') || has('S_SOUND')) weather = 'Nacht / Nebel';
    else if (has('A_SMOKE_COVER')) weather = 'Rauch / Dämmerung';
    else weather = 'Allwetter / Standard';
  }
  return { terrain, weather };
}

export function isAiProfilePayload(payload, filename = '') {
  const lower = String(filename ?? '').toLowerCase();
  if (lower.endsWith('.squad.json') || lower.endsWith('.bot.json')) return true;
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return false;
  if (payload.type === 'squad' || payload.type === 'bot') return true;
  return Array.isArray(payload.roster)
    || Array.isArray(payload.bots)
    || Array.isArray(payload.units)
    || Array.isArray(payload.chipStack)
    || Array.isArray(payload.chips)
    || typeof payload.chassisId === 'string';
}

export function buildAiProfileCard(payload, filename = '') {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null;
  const lower = String(filename ?? '').toLowerCase();
  const isBot = lower.endsWith('.bot.json')
    || payload.type === 'bot'
    || (typeof payload.chassisId === 'string' && !Array.isArray(payload.roster) && !Array.isArray(payload.bots));
  const fileKind = isBot ? 'bot' : 'squad';

  const units = isBot
    ? [payload]
    : (Array.isArray(payload.roster) ? payload.roster
      : Array.isArray(payload.bots) ? payload.bots
        : Array.isArray(payload.units) ? payload.units : []);

  const allChipIds = [];
  if (Array.isArray(payload.chipStack)) allChipIds.push(...extractChipIds(payload.chipStack));
  if (Array.isArray(payload.chips)) allChipIds.push(...extractChipIds(payload.chips));
  for (const u of units) {
    if (!u || typeof u !== 'object') continue;
    allChipIds.push(...extractChipIds(u.chipStack ?? u.chips ?? []));
    if (typeof u.mainChip === 'string') allChipIds.push(u.mainChip);
  }

  const creator = String(
    payload.creator
    ?? payload.author
    ?? payload.commander
    ?? payload.callsign
    ?? 'Unbekannter Kommandant',
  );

  const rec = payload.record ?? payload.stats ?? {};
  const wins = Number.isFinite(Number(rec.wins ?? payload.wins)) ? Number(rec.wins ?? payload.wins) : null;
  const losses = Number.isFinite(Number(rec.losses ?? payload.losses)) ? Number(rec.losses ?? payload.losses) : null;
  let winLossLabel = 'Nicht hinterlegt';
  if (typeof payload.wl === 'string' && payload.wl.trim()) {
    winLossLabel = payload.wl.trim();
  } else if (wins !== null && losses !== null) {
    const total = wins + losses;
    const pct = total > 0 ? Math.round((wins / total) * 100) : 0;
    winLossLabel = `${wins} S / ${losses} N (${pct}%)`;
  }

  const aggro = computeAggressionFromChips(allChipIds);
  const env = inferPreferredEnvironment(payload, allChipIds);
  const chassisCounts = new Map();
  for (const u of units) {
    if (u?.chassisId) {
      const k = String(u.chassisId).toUpperCase();
      chassisCounts.set(k, (chassisCounts.get(k) ?? 0) + 1);
    }
  }
  const topChassis = [...chassisCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([k, n]) => (n > 1 ? `${n}x ${k}` : k))
    .join(' · ') || 'STANDARD';

  const title = String(
    payload.squadName
    ?? payload.name
    ?? (filename ? filename.replace(/\.(squad|bot)\.json$/i, '') : '')
    ?? (isBot ? 'Importierter Bot' : 'Importiertes Squad'),
  );

  return {
    fileKind,
    title,
    creator,
    winLossLabel,
    preferredTerrain: env.terrain,
    preferredWeather: env.weather,
    aggressionScore: aggro.score,
    aggressionLabel: aggro.label,
    offensiveChips: aggro.offensiveCount,
    defensiveChips: aggro.defensiveCount,
    totalChips: aggro.totalChips,
    unitCount: units.length,
    powerScore: Number.isFinite(Number(payload.powerScore)) ? Number(payload.powerScore) : null,
    topChassis,
  };
}

export function renderAiProfileCardHtml(card) {
  if (!card) return '';
  const score = Math.max(0, Math.min(100, Number(card.aggressionScore ?? 50)));
  const fillColor = score >= 80
    ? '#FF1744'
    : score >= 60
      ? '#FF6D00'
      : score >= 40
        ? '#38bdf8'
        : '#00E676';

  return `<div class="tw-panel tw-ai-profile-card" id="tw-ai-profile-card">`
    + `<div class="tw-ai-profile-head">`
    + `<div>`
    + `<span class="tw-badge is-info">${card.fileKind === 'bot' ? 'BOT-STECKBRIEF' : 'SQUAD-STECKBRIEF'}</span>`
    + `<strong class="tw-ai-profile-title">${escapeHtml(card.title)}</strong>`
    + `</div>`
    + `<span class="tw-badge" style="color:${fillColor};border-color:${fillColor};">${escapeHtml(card.aggressionLabel)} · ${score}%</span>`
    + `</div>`
    + `<div class="tw-ai-profile-grid">`
    + `<div><span class="tw-ai-lbl">ERSTELLER</span><strong>${escapeHtml(card.creator)}</strong></div>`
    + `<div><span class="tw-ai-lbl">W/L-BILANZ</span><strong class="tw-num">${escapeHtml(card.winLossLabel)}</strong></div>`
    + `<div><span class="tw-ai-lbl">TERRAIN</span><strong>${escapeHtml(card.preferredTerrain)}</strong></div>`
    + `<div><span class="tw-ai-lbl">WETTER</span><strong>${escapeHtml(card.preferredWeather)}</strong></div>`
    + `</div>`
    + `<div class="tw-aggro-row">`
    + `<span class="tw-ai-lbl">AGGRESSIONS-WERT (${card.offensiveChips} OFF / ${card.defensiveChips} DEF · ${card.totalChips} CHIPS)</span>`
    + `<div class="tw-aggro-meter"><div class="tw-aggro-fill" style="width:${score}%;background:${fillColor};"></div></div>`
    + `</div>`
    + `<div class="tw-ai-profile-foot">`
    + `<span class="tw-badge">${card.unitCount} EINHEIT${card.unitCount === 1 ? '' : 'EN'}</span>`
    + `<span class="tw-badge">${escapeHtml(card.topChassis)}</span>`
    + (card.powerScore !== null ? `<span class="tw-badge is-mark">${card.powerScore} PS</span>` : '')
    + `</div>`
    + `</div>`;
}
