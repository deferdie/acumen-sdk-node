import { normalize } from './ResponseNormalizer.js';

class AcumenLogs {
  #monitorUrl() {
    return process.env.ACUMEN_LOGS_MONITOR_URL ?? null;
  }

  #tracesUrl() {
    const url = this.#monitorUrl();
    return url ? url.replace(/\/report$/, '/traces') : null;
  }

  #feedbackUrl(traceId) {
    const url = this.#monitorUrl();
    if (!url) return null;
    const base = url.replace(/\/report$/, '');
    return `${base}/traces/${traceId}/feedback`;
  }

  /**
   * Start a new workflow trace. Returns trace UUID or null.
   */
  async beginTrace(featureContext, extra = {}) {
    try {
      const url = this.#tracesUrl();
      if (!url) return null;

      const payload = {
        trace: Object.fromEntries(
          Object.entries({
            feature_context: featureContext,
            session_id: extra.session_id ?? null,
            user_id: extra.user_id ?? null,
            metadata: extra.metadata ?? null,
          }).filter(([, v]) => v != null)
        ),
      };

      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(5000),
      });

      if (!res.ok) return null;
      const data = await res.json();
      return data.trace_id ?? null;
    } catch {
      return null;
    }
  }

  /**
   * Log a span within an existing trace (fire-and-forget).
   */
  logSpan(traceId, spanName, response, error = null, extra = {}) {
    return this.logAiMonitor(extra.feature_context ?? spanName, response, error, {
      ...extra,
      trace_id: traceId,
      span: {
        name: spanName,
        kind: extra.kind ?? 'llm',
        ...(extra.span ?? {}),
      },
    });
  }

  /**
   * Record user feedback for a trace (fire-and-forget).
   */
  recordFeedback(traceId, signal, extra = {}) {
    try {
      const url = this.#feedbackUrl(traceId);
      if (!url) return;

      const payload = Object.fromEntries(
        Object.entries({
          signal,
          source: extra.source ?? 'explicit',
          reason_code: extra.reason_code ?? null,
          comment: extra.comment ?? null,
          metadata: extra.metadata ?? null,
        }).filter(([, v]) => v != null)
      );

      this.#send(url, payload);
    } catch {
      // Never let reporting affect the caller.
    }
  }

  logAiMonitor(featureContext, response, error = null, extra = {}) {
    try {
      const url = this.#monitorUrl();
      if (!url) return;

      const { provider, model, token_usage } = normalize(response);

      const payload = Object.fromEntries(
        Object.entries({
          trace_id: extra.trace_id ?? null,
          trace: extra.trace ?? null,
          span: extra.span ?? null,
          provider,
          model,
          token_usage,
          feature_context: featureContext,
          session_id: extra.session_id ?? null,
          user_id: extra.user_id ?? null,
          outcome: extra.outcome ?? null,
          latency_ms: extra.latency_ms ?? null,
          error: error ? { message: error.message } : null,
        }).filter(([, v]) => v != null)
      );

      this.#send(url, payload);
    } catch {
      // Never let reporting affect the caller.
    }
  }

  #send(url, payload) {
    fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(5000),
    }).catch(() => {});
  }
}

export default new AcumenLogs();
