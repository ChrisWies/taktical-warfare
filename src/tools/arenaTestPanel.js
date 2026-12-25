/**
 * TACTICAL WARFARE (v1.4-final) — Arena Test-Fenster (Strg + E)
 * In-Arena Sandbox & QA-Steuerung:
 * - Unverwundbarkeit (God Mode) & Unendlich Munition
 * - Gegner zufällig oder auf bestimmter Position (X/Z oder Karten-Klick) spawnen
 * - Eigene Einheiten (alle Chassis) zum Squad hinzufügen & direkt übernehmen
 */

import { CHASSIS_STATS } from '../config/balanceConfig.js';
import { TILE } from '../world/arenaRegistry.js';

function getSortedChassis() {
  return Object.values(CHASSIS_STATS).sort((a, b) => (a.index ?? 99) - (b.index ?? 99));
}

export function createArenaTestPanel() {
  let ctxRef = {};
  let open = false;
  let panelEl = null;
  let mapCanvas = null;
  let statusText = 'Bereit. Klicke auf die Karte oder nutze die Buttons.';
  let selectedX = 10;
  let selectedZ = 10;
  let clickMode = 'spawn_enemy'; // 'spawn_enemy' | 'spawn_ally' | 'pick_pos'
  let refreshAccum = 0;

  function setStatus(msg) {
    statusText = msg;
    const el = panelEl?.querySelector('#tw-atest-status');
    if (el) el.textContent = msg;
  }

  function renderMap() {
    if (!open || !mapCanvas) return;
    const arena = ctxRef.getArena?.();
    if (!arena?.grid) return;
    const w = arena.width ?? arena.grid[0]?.length ?? 40;
    const h = arena.height ?? arena.grid.length ?? 40;
    const cw = mapCanvas.width;
    const ch = mapCanvas.height;
    const g = mapCanvas.getContext('2d');
    if (!g) return;

    g.fillStyle = '#090d12';
    g.fillRect(0, 0, cw, ch);

    const stepX = Math.max(1, Math.floor(w / cw));
    const stepZ = Math.max(1, Math.floor(h / ch));
    const scaleX = cw / w;
    const scaleZ = ch / h;

    for (let z = 0; z < h; z += stepZ) {
      const row = arena.grid[z];
      if (!row) continue;
      for (let x = 0; x < w; x += stepX) {
        if (arena.hexVoidMask?.[z]?.[x] === 1) continue;
        const t = row[x];
        if (t === TILE.WALL || t === TILE.HIGH_WALL || t === TILE.CORE_WALL) {
          g.fillStyle = '#475569';
        } else if (t === TILE.WATER) {
          g.fillStyle = '#1d4ed8';
        } else if (t === TILE.LOW_WALL || t === TILE.CRATE || t === TILE.SILL) {
          g.fillStyle = '#64748b';
        } else if (t === TILE.START_ZONE) {
          g.fillStyle = '#103b5c';
        } else if (t === TILE.EXTRACTION) {
          g.fillStyle = '#14532d';
        } else {
          g.fillStyle = '#161f2b';
        }
        g.fillRect(
          Math.floor(x * scaleX),
          Math.floor(z * scaleZ),
          Math.max(1, Math.ceil(stepX * scaleX)),
          Math.max(1, Math.ceil(stepZ * scaleZ)),
        );
      }
    }

    const bots = ctxRef.getBots?.() ?? [];
    const activeBot = ctxRef.getActiveBot?.();
    for (const b of bots) {
      if (!b || b.hp <= 0) continue;
      const px = b.x * scaleX;
      const pz = b.z * scaleZ;
      g.fillStyle = b.team === 'TEAM_BLUE' ? '#00d8ff' : '#ff3b5c';
      g.beginPath();
      g.arc(px, pz, b.id === activeBot?.id ? 4.2 : 2.6, 0, Math.PI * 2);
      g.fill();
      if (b.id === activeBot?.id) {
        g.strokeStyle = '#ffd600';
        g.lineWidth = 1.5;
        g.stroke();
      }
    }

    // Selected coordinate marker
    const sx = selectedX * scaleX;
    const sz = selectedZ * scaleZ;
    g.strokeStyle = '#ffd600';
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(sx - 6, sz);
    g.lineTo(sx + 6, sz);
    g.moveTo(sx, sz - 6);
    g.lineTo(sx, sz + 6);
    g.stroke();
  }

  function refreshContent() {
    if (!open || !panelEl) return;
    const cheats = ctxRef.getCheats?.() ?? {};
    const arena = ctxRef.getArena?.();
    const bots = ctxRef.getBots?.() ?? [];
    const activeBot = ctxRef.getActiveBot?.();

    const godBtn = panelEl.querySelector('#tw-atest-god');
    if (godBtn) {
      godBtn.textContent = `Unverwundbarkeit: ${cheats.godMode ? 'AN' : 'AUS'}`;
      godBtn.classList.toggle('tw-btn-ok', Boolean(cheats.godMode));
    }

    const ammoBtn = panelEl.querySelector('#tw-atest-ammo');
    if (ammoBtn) {
      ammoBtn.textContent = `Unendlich Munition: ${cheats.infAmmo ? 'AN' : 'AUS'}`;
      ammoBtn.classList.toggle('tw-btn-ok', Boolean(cheats.infAmmo));
    }

    const arenaMeta = panelEl.querySelector('#tw-atest-arena-meta');
    if (arenaMeta && arena) {
      const blueAlive = bots.filter((b) => b.team === 'TEAM_BLUE' && b.hp > 0).length;
      const redAlive = bots.filter((b) => b.team === 'TEAM_RED' && b.hp > 0).length;
      arenaMeta.textContent = `Arena: ${arena.width}x${arena.height} · Blau: ${blueAlive} · Rot: ${redAlive}`;
    }

    const allyListEl = panelEl.querySelector('#tw-atest-ally-list');
    if (allyListEl) {
      const allies = bots.filter((b) => b.team === 'TEAM_BLUE' && b.hp > 0);
      if (allies.length === 0) {
        allyListEl.innerHTML = '<div class="tw-muted">Keine lebenden eigenen Einheiten.</div>';
      } else {
        allyListEl.innerHTML = allies.slice(0, 24).map((b) => {
          const isAct = b.id === activeBot?.id;
          return `
            <div class="tw-atest-unit-row${isAct ? ' is-active' : ''}">
              <span>${b.name ?? b.id} <small>(${b.chassisId})</small></span>
              <button type="button" class="tw-btn${isAct ? ' tw-btn-primary' : ''}" data-atest-possess="${b.id}" style="padding:2px 6px;font-size:10px;">
                ${isAct ? 'AKTIV' : 'Übernehmen'}
              </button>
            </div>
          `;
        }).join('');
      }
    }

    renderMap();
  }

  function buildDom() {
    if (typeof document === 'undefined' || panelEl) return;
    const chassisOptions = getSortedChassis()
      .map((c) => `<option value="${c.id}">${c.index}. ${c.name} (${c.unitClass}, ${c.hp} HP)</option>`)
      .join('');

    const el = document.createElement('aside');
    el.id = 'tw-arena-test-panel';
    el.className = 'tw-arena-test-panel tw-panel';
    el.hidden = !open;
    el.innerHTML = `
      <div class="tw-atest-head">
        <strong style="color:var(--mark);">ARENA TEST-MODUS [Strg + E]</strong>
        <span id="tw-atest-arena-meta" class="tw-muted" style="font-size:10px;">Arena: —</span>
        <div style="display:flex;gap:6px;align-items:center;">
          <button type="button" class="tw-btn tw-btn-danger" id="tw-atest-abort" style="padding:2px 8px;font-size:10px;">TESTMODUS BEENDEN</button>
          <button type="button" class="tw-btn" id="tw-atest-close" style="padding:2px 8px;">X</button>
        </div>
      </div>

      <div class="tw-atest-cheats">
        <button type="button" class="tw-btn" id="tw-atest-god">Unverwundbarkeit: AUS</button>
        <button type="button" class="tw-btn" id="tw-atest-ammo">Unendlich Munition: AUS</button>
        <button type="button" class="tw-btn" id="tw-atest-heal-all">Alle eigenen heilen</button>
        <button type="button" class="tw-btn tw-btn-danger" id="tw-atest-clear-field">[FELD LEEREN (ALLE BOTS)]</button>
      </div>

      <div class="tw-atest-grid">
        <div class="tw-atest-col">
          <div class="tw-atest-sec-title">GEGNER SPAWNEN (ROT)</div>
          <label class="tw-atest-label">
            Gegner-Einheit
            <select id="tw-atest-enemy-chassis" class="tw-select">
              <option value="random">Zufälliges Chassis</option>
              ${chassisOptions}
            </select>
          </label>
          <div class="tw-atest-row">
            <label class="tw-atest-label" style="flex:1;">
              Anzahl
              <select id="tw-atest-enemy-count" class="tw-select">
                <option value="1">1</option>
                <option value="3">3</option>
                <option value="5">5</option>
                <option value="10">10</option>
                <option value="20">20</option>
                <option value="30">30</option>
                <option value="50">50</option>
              </select>
            </label>
            <button type="button" class="tw-btn tw-btn-danger" id="tw-atest-spawn-enemy-random" style="align-self:flex-end;">Zufällig</button>
            <button type="button" class="tw-btn" id="tw-atest-spawn-enemy-home" style="align-self:flex-end;">Gegner-Home</button>
          </div>
          <div class="tw-atest-row">
            <label class="tw-atest-label" style="flex:1;">
              X <input type="number" id="tw-atest-pos-x" class="tw-input" value="${selectedX}" min="1" max="398" step="1" />
            </label>
            <label class="tw-atest-label" style="flex:1;">
              Z <input type="number" id="tw-atest-pos-z" class="tw-input" value="${selectedZ}" min="1" max="398" step="1" />
            </label>
          </div>
          <div class="tw-atest-row">
            <button type="button" class="tw-btn" id="tw-atest-spawn-enemy-pos" style="flex:1;">Auf (X, Z) spawnen</button>
            <button type="button" class="tw-btn" id="tw-atest-spawn-enemy-front" style="flex:1;">Vor Spieler</button>
          </div>
          <button type="button" class="tw-btn" id="tw-atest-clear-enemies" style="margin-top:4px;">Alle Gegner entfernen</button>

          <div class="tw-atest-sec-title" style="margin-top:10px;">EIGENE EINHEITEN HINZUFÜGEN (BLAU)</div>
          <label class="tw-atest-label">
            Chassis auswählen
            <select id="tw-atest-ally-chassis" class="tw-select">
              <option value="random">Zufälliges Chassis</option>
              ${chassisOptions}
            </select>
          </label>
          <div class="tw-atest-row">
            <label class="tw-atest-label" style="flex:1;">
              Anzahl
              <select id="tw-atest-ally-count" class="tw-select">
                <option value="1">1</option>
                <option value="3">3</option>
                <option value="5">5</option>
                <option value="10">10</option>
                <option value="20">20</option>
                <option value="30">30</option>
                <option value="50">50</option>
              </select>
            </label>
            <button type="button" class="tw-btn tw-btn-primary" id="tw-atest-spawn-ally-random" style="align-self:flex-end;">Zufällig</button>
            <button type="button" class="tw-btn" id="tw-atest-spawn-ally-home" style="align-self:flex-end;">Home-Punkt</button>
          </div>
          <div class="tw-atest-row">
            <button type="button" class="tw-btn tw-btn-primary" id="tw-atest-add-ally-near" style="flex:1;">+ Bei mir</button>
            <button type="button" class="tw-btn" id="tw-atest-add-ally-pos" style="flex:1;">+ Auf (X, Z)</button>
          </div>
          <div class="tw-atest-row">
            <button type="button" class="tw-btn tw-btn-gold" id="tw-atest-add-all-allies" style="flex:1;">Alle je 1x</button>
            <button type="button" class="tw-btn" id="tw-atest-clear-allies" style="flex:1;">Alle eigenen entfernen</button>
          </div>

          <div class="tw-atest-sec-title" style="margin-top:10px;">MASSENSCHLACHT</div>
          <div class="tw-atest-row">
            <label class="tw-atest-label" style="flex:1;">
              Je Team
              <select id="tw-atest-mass-count" class="tw-select">
                <option value="5">5 vs 5</option>
                <option value="10">10 vs 10</option>
                <option value="20" selected>20 vs 20</option>
                <option value="30">30 vs 30</option>
                <option value="50">50 vs 50</option>
                <option value="100">100 vs 100</option>
              </select>
            </label>
            <label class="tw-atest-label" style="flex:1.4;">
              Aufstellung
              <select id="tw-atest-mass-placement" class="tw-select">
                <option value="random">Zufällig auf Schlachtfeld</option>
                <option value="home">Von Home-Punkten (Front vs. Front)</option>
              </select>
            </label>
          </div>
          <label class="tw-atest-check">
            <input type="checkbox" id="tw-atest-mass-clear" checked /> Feld vorher leeren
          </label>
          <button type="button" class="tw-btn tw-btn-gold" id="tw-atest-mass-battle" style="width:100%;margin-top:4px;">&gt;&gt; MASSENSCHLACHT STARTEN</button>
        </div>

        <div class="tw-atest-col">
          <div class="tw-atest-sec-title">SPIELFELD-KARTE (KLICK = SPAWN / POS)</div>
          <div class="tw-atest-row" style="margin-bottom:6px;">
            <select id="tw-atest-click-mode" class="tw-select" style="flex:1;">
              <option value="spawn_enemy">Klick: Gegner dort spawnen</option>
              <option value="spawn_ally">Klick: Eigene Einheit dort spawnen</option>
              <option value="pick_pos">Klick: Nur Position (X, Z) wählen</option>
            </select>
          </div>
          <canvas id="tw-atest-map" width="240" height="240" class="tw-atest-map"></canvas>
          <div class="tw-atest-sec-title" style="margin-top:8px;">EIGENE EINHEITEN (ÜBERNEHMEN)</div>
          <div id="tw-atest-ally-list" class="tw-atest-ally-list"></div>
        </div>
      </div>

      <div id="tw-atest-status" class="tw-atest-status">${statusText}</div>
    `;

    mapCanvas = el.querySelector('#tw-atest-map');

    el.addEventListener('click', (evt) => {
      const target = evt.target;
      if (target.id === 'tw-atest-close') {
        setOpen(false);
        return;
      }
      if (target.id === 'tw-atest-abort') {
        setOpen(false);
        ctxRef.onAbortBattle?.();
        return;
      }
      if (target.id === 'tw-atest-god') {
        const cheats = ctxRef.getCheats?.() ?? {};
        const next = !cheats.godMode;
        ctxRef.setCheat?.('godMode', next);
        setStatus(`Unverwundbarkeit ${next ? 'AKTIVIERT' : 'DEAKTIVIERT'}.`);
        refreshContent();
        return;
      }
      if (target.id === 'tw-atest-ammo') {
        const cheats = ctxRef.getCheats?.() ?? {};
        const next = !cheats.infAmmo;
        ctxRef.setCheat?.('infAmmo', next);
        setStatus(`Unendlich Munition ${next ? 'AKTIVIERT' : 'DEAKTIVIERT'}.`);
        refreshContent();
        return;
      }
      if (target.id === 'tw-atest-heal-all') {
        const count = ctxRef.healAllAllies?.() ?? 0;
        setStatus(`${count} eigene Einheit(en) voll geheilt.`);
        refreshContent();
        return;
      }
      if (target.id === 'tw-atest-clear-field') {
        const res = ctxRef.clearField?.() ?? {};
        const botCount = Number(res.bots ?? 0);
        const wreckCount = Number(res.wrecks ?? 0);
        const droneCount = Number(res.drones ?? 0);
        const projCount = Number(res.projectiles ?? 0);
        setStatus(`Feld geleert: ${botCount} Bot(s), ${wreckCount} Wrack(s), ${droneCount} Drohne(n), ${projCount} Projektil(e). Leitstand/Drohnen-Modus aktiv.`);
        refreshContent();
        return;
      }
      if (target.id === 'tw-atest-spawn-enemy-random') {
        const chassisId = el.querySelector('#tw-atest-enemy-chassis')?.value ?? 'random';
        const count = parseInt(el.querySelector('#tw-atest-enemy-count')?.value ?? '1', 10) || 1;
        const spawned = ctxRef.spawnEnemiesRandom?.(chassisId, count) ?? [];
        setStatus(`${spawned.length} Gegner zufällig gespawnt (${chassisId}).`);
        refreshContent();
        return;
      }
      if (target.id === 'tw-atest-spawn-enemy-home') {
        const chassisId = el.querySelector('#tw-atest-enemy-chassis')?.value ?? 'random';
        const count = parseInt(el.querySelector('#tw-atest-enemy-count')?.value ?? '1', 10) || 1;
        const spawned = ctxRef.spawnEnemiesHome?.(chassisId, count) ?? [];
        setStatus(`${spawned.length} Gegner an Gegner-Basis gespawnt.`);
        refreshContent();
        return;
      }
      if (target.id === 'tw-atest-spawn-enemy-pos') {
        const chassisId = el.querySelector('#tw-atest-enemy-chassis')?.value ?? 'random';
        const count = parseInt(el.querySelector('#tw-atest-enemy-count')?.value ?? '1', 10) || 1;
        const x = Number(el.querySelector('#tw-atest-pos-x')?.value ?? selectedX);
        const z = Number(el.querySelector('#tw-atest-pos-z')?.value ?? selectedZ);
        selectedX = x;
        selectedZ = z;
        const spawned = [];
        for (let i = 0; i < count; i += 1) {
          const bot = ctxRef.spawnEnemyAt?.(chassisId, x, z);
          if (bot) spawned.push(bot);
        }
        setStatus(spawned.length > 0 ? `${spawned.length} Gegner bei (${Math.round(spawned[0].x)}, ${Math.round(spawned[0].z)}) gespawnt.` : 'Position blockiert.');
        refreshContent();
        return;
      }
      if (target.id === 'tw-atest-spawn-enemy-front') {
        const chassisId = el.querySelector('#tw-atest-enemy-chassis')?.value ?? 'random';
        const active = ctxRef.getActiveBot?.();
        const yaw = active?.yaw ?? 0;
        const tx = (active?.x ?? 10) - Math.sin(yaw) * 7;
        const tz = (active?.z ?? 10) - Math.cos(yaw) * 7;
        const bot = ctxRef.spawnEnemyAt?.(chassisId, tx, tz);
        setStatus(bot ? `Gegner ${bot.name} vor Spieler gespawnt.` : 'Keine freie Stelle vor Spieler.');
        refreshContent();
        return;
      }
      if (target.id === 'tw-atest-clear-enemies') {
        const removed = ctxRef.clearEnemies?.() ?? 0;
        setStatus(`${removed} Gegner entfernt.`);
        refreshContent();
        return;
      }
      if (target.id === 'tw-atest-spawn-ally-random') {
        const chassisId = el.querySelector('#tw-atest-ally-chassis')?.value ?? 'random';
        const count = parseInt(el.querySelector('#tw-atest-ally-count')?.value ?? '1', 10) || 1;
        const spawned = ctxRef.spawnAlliesRandom?.(chassisId, count) ?? [];
        setStatus(`${spawned.length} eigene Einheit(en) zufällig gespawnt.`);
        refreshContent();
        return;
      }
      if (target.id === 'tw-atest-spawn-ally-home') {
        const chassisId = el.querySelector('#tw-atest-ally-chassis')?.value ?? 'random';
        const count = parseInt(el.querySelector('#tw-atest-ally-count')?.value ?? '1', 10) || 1;
        const spawned = ctxRef.spawnAlliesHome?.(chassisId, count) ?? [];
        setStatus(`${spawned.length} eigene Einheit(en) am Home-Punkt gespawnt.`);
        refreshContent();
        return;
      }
      if (target.id === 'tw-atest-add-ally-near') {
        const chassisId = el.querySelector('#tw-atest-ally-chassis')?.value ?? 'scout';
        const count = parseInt(el.querySelector('#tw-atest-ally-count')?.value ?? '1', 10) || 1;
        const active = ctxRef.getActiveBot?.();
        const spawned = [];
        for (let i = 0; i < count; i += 1) {
          const bot = ctxRef.spawnAllyAt?.(chassisId, (active?.x ?? 10) + 2, (active?.z ?? 10) + 2);
          if (bot) spawned.push(bot);
        }
        setStatus(spawned.length > 0 ? `${spawned.length} eigene Einheit(en) hinzugefügt.` : 'Kein freier Platz.');
        refreshContent();
        return;
      }
      if (target.id === 'tw-atest-add-ally-pos') {
        const chassisId = el.querySelector('#tw-atest-ally-chassis')?.value ?? 'scout';
        const count = parseInt(el.querySelector('#tw-atest-ally-count')?.value ?? '1', 10) || 1;
        const x = Number(el.querySelector('#tw-atest-pos-x')?.value ?? selectedX);
        const z = Number(el.querySelector('#tw-atest-pos-z')?.value ?? selectedZ);
        const spawned = [];
        for (let i = 0; i < count; i += 1) {
          const bot = ctxRef.spawnAllyAt?.(chassisId, x, z);
          if (bot) spawned.push(bot);
        }
        setStatus(spawned.length > 0 ? `${spawned.length} eigene Einheit(en) bei (${Math.round(spawned[0].x)}, ${Math.round(spawned[0].z)}) hinzugefügt.` : 'Position blockiert.');
        refreshContent();
        return;
      }
      if (target.id === 'tw-atest-add-all-allies') {
        const allIds = getSortedChassis().map((c) => c.id);
        const added = ctxRef.spawnAllAllies?.(allIds) ?? [];
        setStatus(`${added.length} Einheiten-Chassis zum Squad hinzugefügt!`);
        refreshContent();
        return;
      }
      if (target.id === 'tw-atest-clear-allies') {
        const removed = ctxRef.clearAllies?.() ?? 0;
        setStatus(`${removed} eigene Einheit(en) entfernt.`);
        refreshContent();
        return;
      }
      if (target.id === 'tw-atest-mass-battle') {
        const countPerSide = parseInt(el.querySelector('#tw-atest-mass-count')?.value ?? '20', 10) || 20;
        const placement = el.querySelector('#tw-atest-mass-placement')?.value ?? 'random';
        const clearExisting = Boolean(el.querySelector('#tw-atest-mass-clear')?.checked);
        const res = ctxRef.spawnMassBattle?.({ countPerSide, placement, clearExisting }) ?? { blue: 0, red: 0 };
        setStatus(`Massenschlacht gestartet: Blau ${res.blue} vs Rot ${res.red} (${placement === 'home' ? 'Home-Punkte' : 'Zufällig'}).`);
        refreshContent();
        return;
      }
      const possessBtn = target.closest?.('[data-atest-possess]');
      if (possessBtn) {
        const botId = possessBtn.getAttribute('data-atest-possess');
        ctxRef.possessBot?.(botId);
        setStatus(`Einheit ${botId} übernommen.`);
        refreshContent();
      }
    });

    el.addEventListener('change', (evt) => {
      if (evt.target.id === 'tw-atest-click-mode') {
        clickMode = evt.target.value;
      }
      if (evt.target.id === 'tw-atest-pos-x' || evt.target.id === 'tw-atest-pos-z') {
        selectedX = Number(el.querySelector('#tw-atest-pos-x')?.value ?? selectedX);
        selectedZ = Number(el.querySelector('#tw-atest-pos-z')?.value ?? selectedZ);
        renderMap();
      }
    });

    mapCanvas?.addEventListener('click', (evt) => {
      const arena = ctxRef.getArena?.();
      if (!arena || !mapCanvas) return;
      const rect = mapCanvas.getBoundingClientRect();
      const nx = Math.max(0, Math.min(1, (evt.clientX - rect.left) / Math.max(1, rect.width)));
      const nz = Math.max(0, Math.min(1, (evt.clientY - rect.top) / Math.max(1, rect.height)));
      const wx = Math.max(1, Math.min((arena.width ?? 40) - 2, Math.round(nx * (arena.width ?? 40))));
      const wz = Math.max(1, Math.min((arena.height ?? 40) - 2, Math.round(nz * (arena.height ?? 40))));
      selectedX = wx;
      selectedZ = wz;
      const xIn = el.querySelector('#tw-atest-pos-x');
      const zIn = el.querySelector('#tw-atest-pos-z');
      if (xIn) xIn.value = String(wx);
      if (zIn) zIn.value = String(wz);

      if (clickMode === 'spawn_enemy') {
        const chassisId = el.querySelector('#tw-atest-enemy-chassis')?.value ?? 'random';
        const bot = ctxRef.spawnEnemyAt?.(chassisId, wx + 0.5, wz + 0.5);
        setStatus(bot ? `Gegner ${bot.name} bei (${Math.round(bot.x)}, ${Math.round(bot.z)}) gespawnt.` : 'Position blockiert.');
      } else if (clickMode === 'spawn_ally') {
        const chassisId = el.querySelector('#tw-atest-ally-chassis')?.value ?? 'scout';
        const bot = ctxRef.spawnAllyAt?.(chassisId, wx + 0.5, wz + 0.5);
        setStatus(bot ? `Eigene Einheit ${bot.name} bei (${Math.round(bot.x)}, ${Math.round(bot.z)}) gespawnt.` : 'Position blockiert.');
      } else {
        setStatus(`Position (${wx}, ${wz}) gewählt.`);
      }
      refreshContent();
    });

    document.body.appendChild(el);
    panelEl = el;
  }

  function setOpen(flag) {
    const next = Boolean(flag);
    if (open === next) return;
    open = next;
    buildDom();
    if (panelEl) panelEl.hidden = !open;
    if (open) {
      const active = ctxRef.getActiveBot?.();
      if (active) {
        selectedX = Math.round(active.x);
        selectedZ = Math.round(active.z);
        const xIn = panelEl?.querySelector('#tw-atest-pos-x');
        const zIn = panelEl?.querySelector('#tw-atest-pos-z');
        if (xIn) xIn.value = String(selectedX);
        if (zIn) zIn.value = String(selectedZ);
      }
      refreshContent();
    }
    ctxRef.onOpenChange?.(open);
  }

  function toggle() {
    setOpen(!open);
    return open;
  }

  function init(ctx = {}) {
    ctxRef = ctx;
    buildDom();
  }

  function update(dt = 0) {
    if (!open) return;
    refreshAccum += dt;
    if (refreshAccum >= 0.25) {
      refreshAccum = 0;
      refreshContent();
    }
  }

  function exportState() {
    return { open, selectedX, selectedZ, clickMode };
  }

  function importState(saved) {
    if (!saved) return;
    selectedX = Number(saved.selectedX ?? selectedX);
    selectedZ = Number(saved.selectedZ ?? selectedZ);
    clickMode = saved.clickMode ?? clickMode;
    setOpen(Boolean(saved.open));
  }

  function dispose() {
    panelEl?.remove();
    panelEl = null;
    mapCanvas = null;
    open = false;
  }

  return {
    init,
    update,
    exportState,
    importState,
    dispose,
    setOpen,
    toggle,
    isOpen: () => open,
  };
}

export const arenaTestPanel = createArenaTestPanel();
export default arenaTestPanel;
