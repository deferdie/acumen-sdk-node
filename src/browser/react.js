import { useCallback, useMemo } from 'react';

/**
 * Memoized feedback handlers for a single trace (e.g. meal plan generation).
 *
 * @param {import('./index.js').AcumenLogsBrowserClient} client
 * @param {string|null|undefined} traceId
 */
export function useAcumenFeedback(client, traceId) {
  const recordFeedback = useCallback(
    (signal, extra = {}) => {
      if (!traceId) {
        return;
      }
      client.recordFeedback(traceId, signal, extra);
    },
    [client, traceId]
  );

  const accept = useCallback(
    (extra = {}) => {
      if (!traceId) {
        return;
      }
      client.trackAccept(traceId, extra);
    },
    [client, traceId]
  );

  const reject = useCallback(
    (extra = {}) => {
      if (!traceId) {
        return;
      }
      client.trackReject(traceId, extra);
    },
    [client, traceId]
  );

  const regenerate = useCallback(
    (extra = {}) => {
      if (!traceId) {
        return;
      }
      client.trackRegenerate(traceId, extra);
    },
    [client, traceId]
  );

  return useMemo(
    () => ({
      recordFeedback,
      accept,
      reject,
      regenerate,
    }),
    [recordFeedback, accept, reject, regenerate]
  );
}
