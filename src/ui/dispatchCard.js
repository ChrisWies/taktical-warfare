/**
 * TACTICAL WARFARE (v1.4-final) — Victory Dispatch Card Offscreen 1200x675 PNG Exporter
 * Source: docs/specs/05_SPEC_UI_EDITORS_REPLAY.md §4
 * - 1200x675px Offscreen Canvas2D Renderer
 * - Header: TACTICAL WARFARE // EINSATZ-BERICHT
 * - Callsign#Tag, Commander Rank Badge, SQUAD_EMBLEM, MVP Showcase, Top-3 Stats
 * - Export filename: TW_DISPATCH_<YYYYMMDD_HHMM>.png
 */

import {
  BRANDING,
  COMMANDER_RANKS_TABLE,
  SQUAD_EMBLEM_CATALOG,
  STORAGE_KEYS,
} from '../config/balanceConfig.js';

export const DISPATCH_WIDTH = 1200;
export const DISPATCH_HEIGHT = 675;

function formatStamp(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}_${pad(date.getHours())}${pad(date.getMinutes())}`;
}

export function buildDispatchPayload(matchData = {}) {
  const emblem = matchData.squadEmblem ?? SQUAD_EMBLEM_CATALOG.defaultEmblem;
  const rank = COMMANDER_RANKS_TABLE.find((r) => r.id === (matchData.rankId ?? 1)) ?? COMMANDER_RANKS_TABLE[0];
  const mvp = matchData.mvpUnit ?? { name: 'HUNTER', chassisId: 'hunter', veteranRank: 3 };
  return {
    header: BRANDING.DISPATCH_CARD_HEADER,
    width: DISPATCH_WIDTH,
    height: DISPATCH_HEIGHT,
    callsign: `${matchData.callsign ?? 'Commander'}#${matchData.tag ?? '0421'}`,
    rankLabel: rank.title ?? rank.label ?? `RANG ${rank.id}`,
    emblem,
    mvpName: String(mvp.name ?? mvp.chassisId ?? 'HUNTER').toUpperCase(),
    stats: [
      { label: 'SCHADEN', value: String(Math.round(matchData.damageDealt ?? 1680)) },
      { label: 'AUSSCHALTUNGEN', value: String(matchData.kills ?? 4) },
      { label: 'DAUER / RANG', value: `${Math.round(matchData.durationSec ?? 184)}s · ${matchData.outcome ?? 'SIEG'}` },
    ],
    filename: `TW_DISPATCH_${formatStamp()}${STORAGE_KEYS.EXPORT_EXTENSIONS.dispatch}`,
  };
}

export function createDispatchCard() {
  let initialized = false;
  let lastExport = null;

  function renderToOffscreenCanvas(payload) {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = DISPATCH_WIDTH;
    canvas.height = DISPATCH_HEIGHT;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    // Background Gradient + Blueprint Grid
    const grad = ctx.createLinearGradient(0, 0, DISPATCH_WIDTH, DISPATCH_HEIGHT);
    grad.addColorStop(0, '#0a0f17');
    grad.addColorStop(1, '#111b27');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, DISPATCH_WIDTH, DISPATCH_HEIGHT);

    ctx.strokeStyle = 'rgba(0, 216, 255, 0.08)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= DISPATCH_WIDTH; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, DISPATCH_HEIGHT);
      ctx.stroke();
    }
    for (let y = 0; y <= DISPATCH_HEIGHT; y += 48) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(DISPATCH_WIDTH, y);
      ctx.stroke();
    }

    // Frame border + top accent bar
    ctx.strokeStyle = '#00d8ff';
    ctx.lineWidth = 3;
    ctx.strokeRect(20, 20, DISPATCH_WIDTH - 40, DISPATCH_HEIGHT - 40);
    ctx.fillStyle = '#00d8ff';
    ctx.fillRect(20, 20, DISPATCH_WIDTH - 40, 6);

    // Header
    ctx.fillStyle = '#e6edf3';
    ctx.font = 'bold 34px monospace';
    ctx.fillText(payload.header, 54, 84);

    // Callsign + Rank
    ctx.fillStyle = '#ffd600';
    ctx.font = 'bold 26px monospace';
    ctx.fillText(`${payload.callsign}  ·  ${payload.rankLabel}`, 54, 134);

    // Squad Emblem Shield
    ctx.fillStyle = payload.emblem.primaryColor ?? '#2979ff';
    ctx.strokeStyle = payload.emblem.accentColor ?? '#ffd600';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(1060, 68);
    ctx.lineTo(1140, 68);
    ctx.lineTo(1140, 144);
    ctx.lineTo(1100, 180);
    ctx.lineTo(1060, 144);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = payload.emblem.accentColor ?? '#ffd600';
    ctx.font = 'bold 18px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(String(payload.emblem.iconId ?? 'TW').toUpperCase().slice(0, 5), 1100, 128);
    ctx.textAlign = 'left';

    // MVP Stylized Silhouette / Turret Frame
    ctx.fillStyle = 'rgba(22, 27, 34, 0.88)';
    ctx.strokeStyle = '#ffd600';
    ctx.lineWidth = 2;
    ctx.fillRect(54, 180, 460, 350);
    ctx.strokeRect(54, 180, 460, 350);
    ctx.fillStyle = '#00d8ff';
    ctx.font = 'bold 22px monospace';
    ctx.fillText(`MVP // KRIEGSHELD: ${payload.mvpName}`, 78, 224);

    // Stylized Tactical Hull Graphic
    ctx.fillStyle = '#2979ff';
    ctx.fillRect(174, 330, 220, 96);
    ctx.fillStyle = '#1c2430';
    ctx.fillRect(214, 290, 140, 70);
    ctx.fillStyle = '#ffd600';
    ctx.fillRect(354, 314, 100, 18);

    // Top-3 Stat Cards on Right
    payload.stats.forEach((st, idx) => {
      const y = 180 + idx * 124;
      ctx.fillStyle = 'rgba(22, 27, 34, 0.9)';
      ctx.strokeStyle = 'rgba(0, 216, 255, 0.5)';
      ctx.fillRect(554, y, 586, 104);
      ctx.strokeRect(554, y, 586, 104);
      ctx.fillStyle = '#8b949e';
      ctx.font = 'bold 18px monospace';
      ctx.fillText(st.label, 582, y + 38);
      ctx.fillStyle = '#e6edf3';
      ctx.font = 'bold 34px monospace';
      ctx.fillText(st.value, 582, y + 84);
    });

    // Footer
    ctx.fillStyle = '#8b949e';
    ctx.font = '16px monospace';
    ctx.fillText(`${BRANDING.GAME_TITLE} (${BRANDING.VERSION}) · ${payload.filename}`, 54, 622);

    return canvas;
  }

  return {
    init() {
      initialized = true;
    },

    exportDispatchCard(matchData = {}) {
      const payload = buildDispatchPayload(matchData);
      const canvas = renderToOffscreenCanvas(payload);
      let dataUrl = null;
      if (canvas && typeof canvas.toDataURL === 'function') {
        try {
          dataUrl = canvas.toDataURL('image/png');
        } catch {
          dataUrl = null;
        }
      }
      lastExport = {
        ...payload,
        dataUrl,
      };
      return lastExport;
    },

    update() {},

    exportState() {
      return {
        initialized,
        width: DISPATCH_WIDTH,
        height: DISPATCH_HEIGHT,
        lastFilename: lastExport?.filename ?? null,
      };
    },

    importState(snapshot) {
      if (!snapshot || typeof snapshot !== 'object') return;
      if (snapshot.lastFilename) {
        lastExport = { ...(lastExport ?? {}), filename: snapshot.lastFilename };
      }
    },

    dispose() {
      lastExport = null;
      initialized = false;
    },
  };
}

export const dispatchCard = createDispatchCard();
export const init = (ctx) => dispatchCard.init(ctx);
export const update = (dt) => dispatchCard.update(dt);
export const exportState = () => dispatchCard.exportState();
export const importState = (s) => dispatchCard.importState(s);
export const dispose = () => dispatchCard.dispose();
