/**
 * TACTICAL WARFARE (v1.4-final) — Smart Hover-Tooltips (Add-on 17 / P3)
 * Source: docs/specs/05_SPEC_UI_EDITORS_REPLAY.md §8
 * - 1 reused fixed DOM element (max-width: 280px)
 * - Auto viewport edge alignment
 * - Pauses under PointerLock
 * - Configurable delay (0ms | 300ms | 700ms | -1 off) & showProTips
 */

export function createTooltipManager() {
  let tooltipEl = null;
  let delayMs = 300;
  let showProTips = true;
  let hoverTimer = null;
  let activeTarget = null;
  let lastTipSignature = '';
  let initialized = false;
  const registry = new Map();

  function ensureNode() {
    if (typeof document === 'undefined') return null;
    if (tooltipEl) return tooltipEl;
    tooltipEl = document.createElement('div');
    tooltipEl.id = 'tw-smart-tooltip';
    tooltipEl.className = 'tw-tooltip';
    tooltipEl.hidden = true;
    document.body.appendChild(tooltipEl);
    return tooltipEl;
  }

  function isPointerLocked() {
    return typeof document !== 'undefined' && Boolean(document.pointerLockElement);
  }

  function positionAt(clientX, clientY) {
    if (!tooltipEl || typeof window === 'undefined') return;
    const pad = 12;
    const rect = tooltipEl.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    let left = clientX + pad;
    let top = clientY + pad;
    if (left + rect.width > vw - 8) left = Math.max(8, clientX - rect.width - pad);
    if (top + rect.height > vh - 8) top = Math.max(8, clientY - rect.height - pad);
    tooltipEl.style.left = `${left}px`;
    tooltipEl.style.top = `${top}px`;
  }

  function tipSignature(data) {
    if (!data) return '';
    return `${data.title ?? ''}|${data.shortDesc ?? ''}|${data.stats ?? ''}`;
  }

  function renderTooltip(data, clientX, clientY) {
    if (isPointerLocked() || delayMs < 0) return;
    const el = ensureNode();
    if (!el || !data) return;
    lastTipSignature = tipSignature(data);
    const statsLine = data.stats ? `<div class="tw-tooltip-stats">${data.stats}</div>` : '';
    const proTipLine = showProTips && data.proTip
      ? `<div class="tw-tooltip-protip">PRO-TIPP: ${data.proTip}</div>`
      : '';
    el.innerHTML = `
      <div class="tw-tooltip-head">
        <strong>${data.title ?? ''}</strong>
        <span class="tw-badge is-info">${data.category ?? 'INFO'}</span>
      </div>
      <div class="tw-tooltip-desc">${data.shortDesc ?? ''}</div>
      ${statsLine}
      ${proTipLine}
    `;
    el.hidden = false;
    positionAt(clientX, clientY);
  }

  function hide() {
    if (hoverTimer) {
      clearTimeout(hoverTimer);
      hoverTimer = null;
    }
    activeTarget = null;
    lastTipSignature = '';
    if (tooltipEl) tooltipEl.hidden = true;
  }

  function extractTooltipData(target) {
    if (target?.closest?.('[data-tip-ignore]')) return null;
    const el = target?.closest?.('[data-tip-id], [data-tip-title]');
    if (!el) return null;
    const id = el.getAttribute('data-tip-id');
    if (id && registry.has(id)) {
      return { el, data: registry.get(id) };
    }
    const title = el.getAttribute('data-tip-title');
    if (!title) return null;
    return {
      el,
      data: {
        title,
        category: el.getAttribute('data-tip-cat') || 'INFO',
        shortDesc: el.getAttribute('data-tip-desc') || '',
        stats: el.getAttribute('data-tip-stats') || '',
        proTip: el.getAttribute('data-tip-protip') || '',
      },
    };
  }

  function handlePointerMove(evt) {
    if (isPointerLocked() || delayMs < 0) {
      hide();
      return;
    }
    if (activeTarget && activeTarget.isConnected === false) {
      hide();
    }
    const hit = extractTooltipData(evt.target);
    if (!hit) {
      hide();
      return;
    }
    const nextSig = tipSignature(hit.data);
    if (activeTarget !== hit.el) {
      hide();
      activeTarget = hit.el;
      lastTipSignature = nextSig;
      const x = evt.clientX;
      const y = evt.clientY;
      if (delayMs === 0) {
        renderTooltip(hit.data, x, y);
      } else {
        hoverTimer = setTimeout(() => {
          renderTooltip(hit.data, x, y);
        }, delayMs);
      }
    } else if (tooltipEl && !tooltipEl.hidden) {
      if (nextSig !== lastTipSignature) {
        renderTooltip(hit.data, evt.clientX, evt.clientY);
      } else {
        positionAt(evt.clientX, evt.clientY);
      }
    }
  }

  return {
    init(ctx = {}) {
      delayMs = typeof ctx.delayMs === 'number' ? ctx.delayMs : 300;
      showProTips = ctx.showProTips !== undefined ? Boolean(ctx.showProTips) : true;
      ensureNode();
      if (typeof document !== 'undefined' && !initialized) {
        document.addEventListener('mousemove', handlePointerMove, { passive: true });
        document.addEventListener('pointerlockchange', () => {
          if (isPointerLocked()) hide();
        });
      }
      initialized = true;
    },

    registerItem(id, data) {
      if (id && data) registry.set(id, data);
    },

    setConfig({ delayMs: nextDelay, showProTips: nextProTips } = {}) {
      if (typeof nextDelay === 'number') delayMs = nextDelay;
      if (typeof nextProTips === 'boolean') showProTips = nextProTips;
      if (delayMs < 0) hide();
    },

    showImmediate(data, x = 24, y = 24) {
      renderTooltip(data, x, y);
    },

    hide,

    update() {},

    exportState() {
      return {
        initialized,
        delayMs,
        showProTips,
        registeredCount: registry.size,
        domNodeCount: tooltipEl ? 1 : 0,
      };
    },

    importState(snapshot) {
      if (!snapshot || typeof snapshot !== 'object') return;
      this.setConfig({
        delayMs: snapshot.delayMs,
        showProTips: snapshot.showProTips,
      });
    },

    dispose() {
      hide();
      if (tooltipEl && tooltipEl.parentNode) {
        tooltipEl.parentNode.removeChild(tooltipEl);
      }
      tooltipEl = null;
      registry.clear();
      initialized = false;
    },
  };
}

export const tooltipManager = createTooltipManager();
export const init = (ctx) => tooltipManager.init(ctx);
export const update = (dt, ctx) => tooltipManager.update(dt, ctx);
export const exportState = () => tooltipManager.exportState();
export const importState = (s) => tooltipManager.importState(s);
export const dispose = () => tooltipManager.dispose();
