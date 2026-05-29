const DEFAULT_TIMEOUT_MS = 5000;

/**
 * Build the Acumen feedback URL from a monitor report URL and trace id.
 *
 * @param {string} monitorUrl e.g. https://app.acumenlogs.com/api/monitor/{uuid}/report
 * @param {string} traceId
 * @returns {string|null}
 */
export function buildFeedbackUrl(monitorUrl, traceId) {
  if (!monitorUrl || !traceId) {
    return null;
  }

  const base = monitorUrl.replace(/\/report$/, '');
  if (!base || base === monitorUrl) {
    return null;
  }

  return `${base}/traces/${traceId}/feedback`;
}

/**
 * @param {string} traceId
 * @param {string} signal
 * @param {object} extra
 * @param {{ forProxy?: boolean, mapFeedbackBody?: (traceId: string, signal: string, extra: object) => object }} [options]
 */
export function buildFeedbackPayload(traceId, signal, extra = {}, options = {}) {
  const { forProxy = false, mapFeedbackBody } = options;

  const body = {
    signal,
    source: extra.source ?? 'explicit',
    reason_code: extra.reason_code ?? null,
    comment: extra.comment ?? null,
    metadata: extra.metadata ?? null,
  };

  const filtered = Object.fromEntries(
    Object.entries(body).filter(([, value]) => value != null)
  );

  if (!forProxy) {
    return filtered;
  }

  if (typeof mapFeedbackBody === 'function') {
    return mapFeedbackBody(traceId, signal, extra);
  }

  return { trace_id: traceId, ...filtered };
}

/**
 * Resolve request target for feedback: direct Acumen URL or customer proxy URL.
 *
 * @param {{ monitorUrl?: string, feedbackUrl?: string }} config
 * @param {string} traceId
 */
export function resolveFeedbackRequest(config, traceId) {
  if (config.feedbackUrl) {
    return { url: config.feedbackUrl, proxy: true };
  }

  if (config.monitorUrl) {
    const url = buildFeedbackUrl(config.monitorUrl, traceId);
    return url ? { url, proxy: false } : null;
  }

  return null;
}

/**
 * @typedef {object} AcumenLogsBrowserClient
 * @property {(traceId: string, signal: string, extra?: object) => void} recordFeedback
 * @property {(traceId: string, extra?: object) => void} trackAccept
 * @property {(traceId: string, extra?: object) => void} trackReject
 * @property {(traceId: string, extra?: object) => void} trackRegenerate
 */

/**
 * Create a browser client for AI monitoring feedback (accept / reject / regenerate).
 *
 * @param {object} config
 * @param {string} [config.monitorUrl] Direct mode — full monitor report URL from dashboard
 * @param {string} [config.feedbackUrl] Proxy mode — customer backend endpoint
 * @param {((traceId: string, signal: string, extra: object) => object)} [config.mapFeedbackBody]
 * @param {typeof fetch} [config.fetchImpl]
 * @param {number} [config.timeoutMs]
 * @returns {AcumenLogsBrowserClient}
 */
export function createAcumenLogsClient(config = {}) {
  const fetchImpl = config.fetchImpl ?? globalThis.fetch;
  const timeoutMs = config.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const mapFeedbackBody = config.mapFeedbackBody;

  function sendFeedback(traceId, signal, extra = {}) {
    if (!traceId || !signal) {
      return;
    }

    try {
      const target = resolveFeedbackRequest(config, traceId);
      if (!target?.url) {
        return;
      }

      const payload = buildFeedbackPayload(traceId, signal, extra, {
        forProxy: target.proxy,
        mapFeedbackBody,
      });

      const init = {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        keepalive: true,
      };

      if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
        init.signal = AbortSignal.timeout(timeoutMs);
      }

      fetchImpl(target.url, init).catch(() => {});
    } catch {
      // Never let reporting affect the caller.
    }
  }

  return {
    recordFeedback(traceId, signal, extra = {}) {
      sendFeedback(traceId, signal, extra);
    },

    trackAccept(traceId, extra = {}) {
      sendFeedback(traceId, 'accepted', { source: 'explicit', ...extra });
    },

    trackReject(traceId, extra = {}) {
      sendFeedback(traceId, 'rejected', { source: 'explicit', ...extra });
    },

    trackRegenerate(traceId, extra = {}) {
      sendFeedback(traceId, 'regenerate', {
        source: 'implicit',
        reason_code: extra.reason_code ?? 'regenerate',
        ...extra,
      });
    },
  };
}
