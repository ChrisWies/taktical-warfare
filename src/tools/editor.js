/**
 * TACTICAL WARFARE (v1.4-final) — Hybrid 2D-Grid + 3D Editors & Campaign Builder (P3)
 * Source: docs/specs/05_SPEC_UI_EDITORS_REPLAY.md §5
 * - 5.1 Testarena-Editor (.test.json, 20x20-40x40, Trockenlauf/Szenario/Live-Debug)
 * - 5.2 Sektor-Editor (.sector.json, Budget 25/60, max 40% traps, max 2 JAMMER, 2D-BFS TÜV)
 * - 5.3 Voll-Arena-Editor (.arena.json, 20x20-200x200, 5 XXL Macro Tools, 4 Tabs, Map-TÜV)
 * - 5.4 Campaign-Pack-Builder (.campaign.json, 3-5 scenarios, +150..400 Scrap)
 */

import {
  AIR_EVENTS_CONFIG,
  EDITOR_PREFABS_CATALOG,
  EXTREME_WEATHER_CONFIG,
  GROUND_EVENTS_CONFIG,
  SECTOR_BUDGET_CONFIG,
  SEASONS_CONFIG,
  STORAGE_KEYS,
} from '../config/balanceConfig.js';
import { AI_DOCTRINES } from '../gameplay/botManager.js';
import { TILE } from '../world/arenaRegistry.js';
import { bfsReachable, generateArena } from '../world/mazeGenerator.js';

const BLOCKING_TILES = new Set([
  TILE.WALL,
  TILE.HIGH_WALL,
  TILE.CORE_WALL,
  TILE.WATER,
  TILE.GATE,
  TILE.INVULNERABLE_GATE,
]);

function isWalkable(tile) {
  return !BLOCKING_TILES.has(tile);
}

/**
 * Checks whether a 3x3 vehicle-wide footprint centered at (cx, cz) is walkable.
 */
function isVehicleClear(grid, cx, cz) {
  const h = grid.length;
  const w = grid[0]?.length ?? 0;
  for (let dz = -1; dz <= 1; dz += 1) {
    for (let dx = -1; dx <= 1; dx += 1) {
      const nx = cx + dx;
      const nz = cz + dz;
      if (nx < 0 || nz < 0 || nx >= w || nz >= h) return false;
      if (!isWalkable(grid[nz][nx])) return false;
    }
  }
  return true;
}

/**
 * 2D-BFS Vehicle-Wide (>=3m) Path Check between start and target.
 */
export function hasVehicleWidePath(grid, start, target) {
  const h = grid.length;
  const w = grid[0]?.length ?? 0;
  if (h < 3 || w < 3) return false;
  const sx = Math.max(1, Math.min(w - 2, Math.floor(start.x)));
  const sz = Math.max(1, Math.min(h - 2, Math.floor(start.z)));
  const tx = Math.max(1, Math.min(w - 2, Math.floor(target.x)));
  const tz = Math.max(1, Math.min(h - 2, Math.floor(target.z)));
  if (!isVehicleClear(grid, sx, sz) || !isVehicleClear(grid, tx, tz)) return false;

  const visited = new Uint8Array(w * h);
  const queue = [[sx, sz]];
  visited[sz * w + sx] = 1;
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];

  while (queue.length > 0) {
    const [cx, cz] = queue.shift();
    if (cx === tx && cz === tz) return true;
    for (const [dx, dz] of dirs) {
      const nx = cx + dx;
      const nz = cz + dz;
      if (nx < 1 || nz < 1 || nx >= w - 1 || nz >= h - 1) continue;
      const idx = nz * w + nx;
      if (visited[idx]) continue;
      if (!isVehicleClear(grid, nx, nz)) continue;
      visited[idx] = 1;
      queue.push([nx, nz]);
    }
  }
  return false;
}

/**
 * Counts independent walkable paths (at least 2 separated lanes) from start to target.
 */
export function countIndependentWalkablePaths(grid, start, target) {
  const h = grid.length;
  const w = grid[0]?.length ?? 0;
  const sx = Math.max(0, Math.min(w - 1, Math.floor(start.x)));
  const sz = Math.max(0, Math.min(h - 1, Math.floor(start.z)));
  const tx = Math.max(0, Math.min(w - 1, Math.floor(target.x)));
  const tz = Math.max(0, Math.min(h - 1, Math.floor(target.z)));
  const reach = bfsReachable(grid, sx, sz);
  if (!reach[tz]?.[tx]) return 0;

  // Check if blocking the upper half or lower half still leaves a valid path
  let upperPath = false;
  let lowerPath = false;
  const midZ = Math.floor(h / 2);

  const testSub = (allowZ) => {
    const vis = new Uint8Array(w * h);
    const q = [[sx, sz]];
    vis[sz * w + sx] = 1;
    while (q.length > 0) {
      const [cx, cz] = q.shift();
      if (cx === tx && cz === tz) return true;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cx + dx;
        const nz = cz + dz;
        if (nx < 0 || nz < 0 || nx >= w || nz >= h) continue;
        if (vis[nz * w + nx] || !isWalkable(grid[nz][nx])) continue;
        if (nx > 2 && nx < w - 3 && !allowZ(nz)) continue;
        vis[nz * w + nx] = 1;
        q.push([nx, nz]);
      }
    }
    return false;
  };

  upperPath = testSub((z) => z <= midZ);
  lowerPath = testSub((z) => z >= midZ);
  if (upperPath && lowerPath) return 2;
  return 1;
}

/**
 * 5.2 Sector Fairness-TÜV (2D-BFS + Budget + Max 40% Traps + Max 2 Jammer + Neutral Middle Zone).
 */
export function validateSectorFairness(sectorDoc) {
  const errors = [];
  const grid = sectorDoc?.grid ?? [];
  const h = grid.length;
  const w = grid[0]?.length ?? 0;
  if (h < 10 || w < 10) {
    return { ok: false, errors: ['Sektor-Grid zu klein (min 10x10).'], paths: 0, vehicleWide: false };
  }

  const sizeKey = w >= 90 ? 100 : 60;
  const maxBudget = SECTOR_BUDGET_CONFIG?.[sizeKey]?.budget ?? (sizeKey === 100 ? 60 : 25);
  const usedBudget = Number(sectorDoc.usedBudget ?? 0);
  if (usedBudget > maxBudget) {
    errors.push(`Budget überschritten (${usedBudget} / ${maxBudget}).`);
  }

  const trapRatio = Number(sectorDoc.trapRatio ?? 0);
  if (trapRatio > 0.4) {
    errors.push(`Max 40% unsichtbare Fallen erlaubt (aktuell ${Math.round(trapRatio * 100)}%).`);
  }

  let jammerCount = 0;
  for (let z = 0; z < h; z += 1) {
    for (let x = 0; x < w; x += 1) {
      if (grid[z][x] === TILE.JAMMER) jammerCount += 1;
    }
  }
  if (jammerCount > 2) {
    errors.push(`Max 2 TILE.JAMMER pro Sektor erlaubt (aktuell ${jammerCount}).`);
  }

  const relay = sectorDoc.relayPos ?? { x: 2, z: Math.floor(h / 2) };
  const midTarget = sectorDoc.middleZonePos ?? { x: w - 3, z: Math.floor(h / 2) };
  const paths = countIndependentWalkablePaths(grid, relay, midTarget);
  const vehicleWide = hasVehicleWidePath(grid, relay, midTarget);

  if (paths < 2) {
    errors.push(`TÜV fehlgeschlagen: Min. 2 begehbare Pfade vom Relais zur Mittelzone nötig (gefunden: ${paths}).`);
  }
  if (!vehicleWide) {
    errors.push('TÜV fehlgeschlagen: Min. 1 fahrzeugbreiter Pfad (>= 3m) nötig.');
  }

  return { ok: errors.length === 0, errors, paths, vehicleWide };
}

/**
 * 5.3 Full Arena Map-TÜV (20x20-200x200, deployment zones reachable + >= 3m vehicle path).
 */
export function validateArenaMap(arenaDoc) {
  const errors = [];
  const grid = arenaDoc?.grid ?? [];
  const h = grid.length;
  const w = grid[0]?.length ?? 0;
  if (w < 20 || h < 20 || w > 200 || h > 200) {
    errors.push(`Arena-Größe muss zwischen 20x20 und 200x200 liegen (aktuell ${w}x${h}).`);
  }
  const start = arenaDoc.startA ?? { x: 2, z: Math.floor(h / 2) };
  const end = arenaDoc.startB ?? { x: Math.max(2, w - 3), z: Math.floor(h / 2) };
  const reach = bfsReachable(grid, Math.floor(start.x), Math.floor(start.z));
  if (!reach[Math.floor(end.z)]?.[Math.floor(end.x)]) {
    errors.push('Map-TÜV: Aufstellungszonen sind nicht miteinander verbunden.');
  }
  const vehicleWide = hasVehicleWidePath(grid, start, end);
  if (!vehicleWide) {
    errors.push('Map-TÜV: Kein durchgehender fahrzeugbreiter Pfad (>= 3m) vorhanden.');
  }
  return { ok: errors.length === 0, errors, vehicleWide };
}

// 5.3 XXL Macro Tools
export function applyFloodFill(grid, startX, startZ, fillTile) {
  const h = grid.length;
  const w = grid[0]?.length ?? 0;
  if (startX < 0 || startZ < 0 || startX >= w || startZ >= h) return 0;
  const targetTile = grid[startZ][startX];
  if (targetTile === fillTile) return 0;
  const queue = [[startX, startZ]];
  let changed = 0;
  while (queue.length > 0) {
    const [cx, cz] = queue.shift();
    if (grid[cz][cx] !== targetTile) continue;
    grid[cz][cx] = fillTile;
    changed += 1;
    if (cx + 1 < w) queue.push([cx + 1, cz]);
    if (cx - 1 >= 0) queue.push([cx - 1, cz]);
    if (cz + 1 < h) queue.push([cx, cz + 1]);
    if (cz - 1 >= 0) queue.push([cx, cz - 1]);
  }
  return changed;
}

export function applyLineRoadBrush(grid, x0, z0, x1, z1, { roadWidth = 4, borderLowWall = false } = {}) {
  const h = grid.length;
  const w = grid[0]?.length ?? 0;
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(z1 - z0), 1);
  const half = Math.floor(roadWidth / 2);
  let painted = 0;
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const cx = Math.round(x0 + (x1 - x0) * t);
    const cz = Math.round(z0 + (z1 - z0) * t);
    for (let dz = -half; dz <= half; dz += 1) {
      for (let dx = -half; dx <= half; dx += 1) {
        const nx = cx + dx;
        const nz = cz + dz;
        if (nx < 0 || nz < 0 || nx >= w || nz >= h) continue;
        const isEdge = Math.abs(dx) === half || Math.abs(dz) === half;
        grid[nz][nx] = isEdge && borderLowWall ? TILE.LOW_WALL : TILE.FLOOR;
        painted += 1;
      }
    }
  }
  return painted;
}

export function rotateGrid90(matrix) {
  const h = matrix.length;
  const w = matrix[0]?.length ?? 0;
  const out = Array.from({ length: w }, () => new Array(h).fill(0));
  for (let z = 0; z < h; z += 1) {
    for (let x = 0; x < w; x += 1) {
      out[x][h - 1 - z] = matrix[z][x];
    }
  }
  return out;
}

export function stampPrefab(grid, prefabId, ox, oz, rotations = 0) {
  const prefab = EDITOR_PREFABS_CATALOG[prefabId];
  if (!prefab) return false;
  const pw = prefab.width ?? 8;
  const ph = prefab.height ?? 8;
  let mat = Array.from({ length: ph }, (_, z) =>
    Array.from({ length: pw }, (_, x) => (z === 0 || x === 0 || z === ph - 1 || x === pw - 1 ? TILE.LOW_WALL : TILE.FLOOR)),
  );
  for (let r = 0; r < (rotations % 4); r += 1) {
    mat = rotateGrid90(mat);
  }
  const gh = grid.length;
  const gw = grid[0]?.length ?? 0;
  for (let z = 0; z < mat.length; z += 1) {
    for (let x = 0; x < mat[z].length; x += 1) {
      const gx = ox + x;
      const gz = oz + z;
      if (gx >= 0 && gz >= 0 && gx < gw && gz < gh) {
        grid[gz][gx] = mat[z][x];
      }
    }
  }
  return true;
}

export function exportEditorDocument(kind, doc) {
  const ext = STORAGE_KEYS.EXPORT_EXTENSIONS[kind];
  if (!ext) throw new Error(`Unsupported editor export kind: ${kind}`);
  return {
    filename: `${(doc.name ?? kind).replace(/[^a-zA-Z0-9_-]+/g, '_')}${ext}`,
    json: JSON.stringify({ schemaVersion: STORAGE_KEYS.SCHEMA_VERSION, kind, ...doc }, null, 2),
  };
}

export function importEditorDocument(jsonText) {
  const parsed = JSON.parse(jsonText);
  if (!parsed || typeof parsed !== 'object' || !parsed.kind) {
    throw new Error('Ungültiges Editor-Dokument.');
  }
  return parsed;
}

export function createEditorSystem() {
  let containerEl = null;
  let activeMode = 'arena'; // test | sector | arena | campaign
  let activeTab = 'tools'; // tools | env | rules | events | neutral
  let activeTool = 'pen'; // pen | box | circle | hex | road | flood | prefab | lasso
  let selectedTile = TILE.WALL;
  let symmetryMode = 'OFF'; // OFF | AXIS | POINT | HEX3
  let selectedPrefab = Object.keys(EDITOR_PREFABS_CATALOG)[0] ?? 'BUNKER_BASTION';
  let prefabRotation = 0;
  let grid = Array.from({ length: 40 }, () => new Array(40).fill(TILE.FLOOR));
  let testMode = 'Trockenlauf'; // Trockenlauf | Szenario | Live-Debug
  let testSpeed = 1;
  let campaignScenarios = [];
  let campaignRewardScrap = 250;
  let statusMsg = 'Bereit.';
  let ctxRef = {};
  let initialized = false;

  function drawGridCanvas() {
    const canvas = containerEl?.querySelector?.('#tw-editor-canvas');
    if (!canvas) return;
    const ctx2d = canvas.getContext('2d');
    if (!ctx2d) return;
    const h = grid.length;
    const w = grid[0]?.length ?? 1;
    const cw = canvas.width;
    const ch = canvas.height;
    const cellW = cw / w;
    const cellH = ch / h;
    ctx2d.fillStyle = '#090c10';
    ctx2d.fillRect(0, 0, cw, ch);
    for (let z = 0; z < h; z += 1) {
      for (let x = 0; x < w; x += 1) {
        const t = grid[z][x];
        ctx2d.fillStyle = t === TILE.FLOOR ? '#161b22' : t === TILE.WALL ? '#484f58' : t === TILE.LOW_WALL ? '#8b949e' : t === TILE.JAMMER ? '#a371f7' : t === TILE.BUSH ? '#238636' : '#00d8ff';
        ctx2d.fillRect(x * cellW, z * cellH, Math.ceil(cellW), Math.ceil(cellH));
      }
    }
  }

  function render() {
    if (!containerEl) return;
    containerEl.innerHTML = `
      <div class="tw-panel-header">
        <div class="tw-panel-title">ARENA-, SEKTOR-, TEST- &amp; KAMPAGNEN-EDITOREN</div>
        <div style="display:flex;gap:6px;">
          <button type="button" class="tw-btn tw-btn-ok" id="tw-ed-tuv">2D-BFS TÜV Prüfen</button>
          <button type="button" class="tw-btn tw-btn-primary" id="tw-ed-export">Export JSON</button>
          <button type="button" class="tw-btn" id="tw-ed-back">← Zurück</button>
        </div>
      </div>
      <div class="tw-tabs">
        <button type="button" class="tw-tab-btn${activeMode === 'test' ? ' is-active' : ''}" data-ed-mode="test">5.1 Testarena (.test.json)</button>
        <button type="button" class="tw-tab-btn${activeMode === 'sector' ? ' is-active' : ''}" data-ed-mode="sector">5.2 Sektor (.sector.json)</button>
        <button type="button" class="tw-tab-btn${activeMode === 'arena' ? ' is-active' : ''}" data-ed-mode="arena">5.3 Voll-Arena (.arena.json)</button>
        <button type="button" class="tw-tab-btn${activeMode === 'campaign' ? ' is-active' : ''}" data-ed-mode="campaign">5.4 Campaign-Pack (.campaign.json)</button>
      </div>
      ${activeMode === 'campaign' ? renderCampaignBuilder() : renderGridEditor()}
      <div class="tw-badge is-info" id="tw-ed-status">${statusMsg}</div>
    `;
    drawGridCanvas();
  }

  function renderCampaignBuilder() {
    return `
      <div class="tw-grid-2">
        <div class="tw-card">
          <strong>CAMPAIGN-PACK-BUILDER (3–5 Szenarien)</strong>
          <div style="display:flex;gap:6px;margin-top:6px;">
            <button type="button" class="tw-btn" id="tw-camp-add">+ Szenario hinzufügen</button>
            <span>Anzahl: ${campaignScenarios.length} / 5</span>
          </div>
          <label>Abschluss-Scrap (150–400):
            <input type="range" min="150" max="400" step="25" value="${campaignRewardScrap}" id="tw-camp-scrap" />
            <strong>${campaignRewardScrap} Scrap</strong>
          </label>
        </div>
        <div class="tw-card">
          <strong>SZENARIEN-LISTE</strong>
          ${campaignScenarios.map((s, i) => `<div>${i + 1}. ${s.arenaId} — ${s.doctrine} (${s.weather})</div>`).join('') || '<div class="tw-card-desc">Noch keine Szenarien verknüpft.</div>'}
        </div>
      </div>
    `;
  }

  function renderGridEditor() {
    return `
      <div class="tw-editor-layout">
        <div class="tw-chip-col">
          <strong>WERKZEUGE &amp; MAKROS</strong>
          <div style="display:flex;flex-wrap:wrap;gap:4px;">
            ${['pen', 'box', 'circle', 'hex', 'road', 'flood', 'prefab', 'lasso'].map((t) => `<button type="button" class="tw-tab-btn${activeTool === t ? ' is-active' : ''}" data-ed-tool="${t}">${t.toUpperCase()}</button>`).join('')}
          </div>
          <label>Tile:
            <select class="tw-select" id="tw-ed-tile">
              <option value="${TILE.FLOOR}">FLOOR</option>
              <option value="${TILE.WALL}" ${selectedTile === TILE.WALL ? 'selected' : ''}>WALL</option>
              <option value="${TILE.LOW_WALL}">LOW_WALL</option>
              <option value="${TILE.BUSH}">BUSH</option>
              <option value="${TILE.MUD}">MUD</option>
              <option value="${TILE.ICE}">ICE</option>
              <option value="${TILE.JAMMER}">JAMMER</option>
            </select>
          </label>
          <label>Symmetrie:
            <select class="tw-select" id="tw-ed-sym">
              ${['OFF', 'AXIS', 'POINT', 'HEX3'].map((s) => `<option value="${s}" ${symmetryMode === s ? 'selected' : ''}>${s}</option>`).join('')}
            </select>
          </label>
          <label>Prefab (R drehen):
            <select class="tw-select" id="tw-ed-prefab">
              ${Object.keys(EDITOR_PREFABS_CATALOG).map((k) => `<option value="${k}" ${selectedPrefab === k ? 'selected' : ''}>${k}</option>`).join('')}
            </select>
          </label>
          <button type="button" class="tw-btn" id="tw-ed-gen-base">Generate Base &amp; Edit</button>
          ${activeMode === 'test' ? `
            <div class="tw-card">
              <strong>Test-Modus</strong>
              <select class="tw-select" id="tw-ed-test-mode">
                ${['Trockenlauf', 'Szenario', 'Live-Debug'].map((m) => `<option value="${m}" ${testMode === m ? 'selected' : ''}>${m}</option>`).join('')}
              </select>
              <div>Zeitlupe: ${testSpeed}x</div>
            </div>
          ` : ''}
        </div>
        <div>
          <canvas id="tw-editor-canvas" class="tw-editor-canvas" width="520" height="460"></canvas>
        </div>
        <div class="tw-chip-col">
          <div class="tw-tabs">
            ${['tools', 'env', 'rules', 'events', 'neutral'].map((tb) => `<button type="button" class="tw-tab-btn${activeTab === tb ? ' is-active' : ''}" data-ed-tab="${tb}">${tb.toUpperCase()}</button>`).join('')}
          </div>
          ${renderRightTab()}
        </div>
      </div>
    `;
  }

  function renderRightTab() {
    if (activeTab === 'env') {
      return `
        <div class="tw-card">
          <strong>Umwelt &amp; Wetter</strong>
          <label>Saison: <select class="tw-select">${Object.keys(SEASONS_CONFIG).map((s) => `<option>${s}</option>`).join('')}</select></label>
          <label>Wetter: <select class="tw-select">${Object.keys(EXTREME_WEATHER_CONFIG).map((w) => `<option>${w}</option>`).join('')}</select></label>
        </div>
      `;
    }
    if (activeTab === 'rules') {
      return `<div class="tw-card"><strong>Match-Regeln</strong><div>ammoMultiplier: 0.5x | 1x | 3x | ∞</div><div>startHpScale: 50–200%</div></div>`;
    }
    if (activeTab === 'events') {
      return `<div class="tw-card"><strong>Air &amp; Ground Events</strong><div>Air: ${Object.keys(AIR_EVENTS_CONFIG).join(', ')}</div><div>Ground: ${Object.keys(GROUND_EVENTS_CONFIG).join(', ')}</div></div>`;
    }
    if (activeTab === 'neutral') {
      return `<div class="tw-card"><strong>Neutrale Objekte</strong><div>AUTO_TURRET, ROGUE_TANK, EMP_PYLON, FORWARD_RELAY</div></div>`;
    }
    return `<div class="tw-card"><strong>Grid: ${grid[0]?.length ?? 40}x${grid.length}</strong><div class="tw-card-desc">Klick auf Canvas zum Zeichnen. [R] dreht Prefabs.</div></div>`;
  }

  function bindEvents(el) {
    if (!el || el.__twEdBound) return;
    el.__twEdBound = true;

    el.addEventListener('click', (e) => {
      if (e.target.id === 'tw-ed-back') {
        ctxRef.onBack?.();
        return;
      }
      const modeBtn = e.target.closest?.('[data-ed-mode]');
      if (modeBtn) {
        activeMode = modeBtn.getAttribute('data-ed-mode');
        render();
        return;
      }
      const toolBtn = e.target.closest?.('[data-ed-tool]');
      if (toolBtn) {
        activeTool = toolBtn.getAttribute('data-ed-tool');
        render();
        return;
      }
      const tabBtn = e.target.closest?.('[data-ed-tab]');
      if (tabBtn) {
        activeTab = tabBtn.getAttribute('data-ed-tab');
        render();
        return;
      }
      if (e.target.id === 'tw-ed-gen-base') {
        const gen = generateArena({ width: grid[0]?.length ?? 40, height: grid.length, seed: Date.now() % 100000 });
        grid = gen.grid;
        statusMsg = 'Basis-Arena generiert.';
        render();
        return;
      }
      if (e.target.id === 'tw-ed-tuv') {
        const res = activeMode === 'sector'
          ? validateSectorFairness({ grid, usedBudget: 10, trapRatio: 0.1 })
          : validateArenaMap({ grid });
        statusMsg = res.ok ? 'TÜV BESTANDEN (2D-BFS OK)' : res.errors.join(' ');
        render();
        return;
      }
      if (e.target.id === 'tw-camp-add' && campaignScenarios.length < 5) {
        campaignScenarios.push({
          arenaId: `custom_${campaignScenarios.length + 1}`,
          doctrine: Object.keys(AI_DOCTRINES)[0] ?? 'BALANCED',
          weather: 'CLEAR',
        });
        render();
        return;
      }
      if (e.target.id === 'tw-ed-export') {
        const doc = activeMode === 'campaign'
          ? { name: 'custom_campaign', scenarios: campaignScenarios, rewardScrap: campaignRewardScrap }
          : { name: `custom_${activeMode}`, grid };
        const exported = exportEditorDocument(activeMode, doc);
        ctxRef.onDownloadText?.(exported.filename, exported.json);
        statusMsg = `Exportiert: ${exported.filename}`;
        render();
      }
    });

    el.addEventListener('change', (e) => {
      if (e.target.id === 'tw-ed-tile') selectedTile = parseInt(e.target.value, 10);
      if (e.target.id === 'tw-ed-sym') symmetryMode = e.target.value;
      if (e.target.id === 'tw-ed-prefab') selectedPrefab = e.target.value;
      if (e.target.id === 'tw-camp-scrap') {
        campaignRewardScrap = parseInt(e.target.value, 10);
        render();
      }
    });

    el.addEventListener('mousedown', (e) => {
      if (e.target.id !== 'tw-editor-canvas') return;
      const rect = e.target.getBoundingClientRect();
      const gx = Math.floor(((e.clientX - rect.left) / rect.width) * (grid[0]?.length ?? 40));
      const gz = Math.floor(((e.clientY - rect.top) / rect.height) * grid.length);
      if (activeTool === 'flood') applyFloodFill(grid, gx, gz, selectedTile);
      else if (activeTool === 'prefab') stampPrefab(grid, selectedPrefab, gx, gz, prefabRotation);
      else if (activeTool === 'road') applyLineRoadBrush(grid, Math.max(0, gx - 4), gz, Math.min((grid[0]?.length ?? 40) - 1, gx + 4), gz);
      else if (grid[gz]?.[gx] !== undefined) grid[gz][gx] = selectedTile;
      drawGridCanvas();
    });
  }

  return {
    init(ctx = {}) {
      ctxRef = ctx;
      containerEl = ctx.container ?? null;
      if (containerEl) {
        bindEvents(containerEl);
        render();
      }
      initialized = true;
    },
    mount(container) {
      containerEl = container;
      if (containerEl) {
        bindEvents(containerEl);
        render();
      }
    },
    update() {},
    exportState() {
      return { initialized, activeMode, activeTool, symmetryMode, gridWidth: grid[0]?.length ?? 0, gridHeight: grid.length };
    },
    importState(snapshot) {
      if (!snapshot || typeof snapshot !== 'object') return;
      if (snapshot.activeMode) activeMode = snapshot.activeMode;
      if (snapshot.activeTool) activeTool = snapshot.activeTool;
    },
    dispose() {
      containerEl = null;
      initialized = false;
    },
  };
}

export const editorSystem = createEditorSystem();
export const init = (ctx) => editorSystem.init(ctx);
export const update = (dt, ctx) => editorSystem.update(dt, ctx);
export const exportState = () => editorSystem.exportState();
export const importState = (s) => editorSystem.importState(s);
export const dispose = () => editorSystem.dispose();
