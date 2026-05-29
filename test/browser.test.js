import { describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildFeedbackUrl,
  buildFeedbackPayload,
  resolveFeedbackRequest,
  createAcumenLogsClient,
} from '../src/browser/AcumenLogsBrowser.js';

const MONITOR_URL = 'https://app.acumenlogs.com/api/monitor/abc-123/report';
const TRACE_ID = '550e8400-e29b-41d4-a716-446655440000';

describe('buildFeedbackUrl', () => {
  it('builds trace feedback URL from monitor report URL', () => {
    assert.equal(
      buildFeedbackUrl(MONITOR_URL, TRACE_ID),
      'https://app.acumenlogs.com/api/monitor/abc-123/traces/550e8400-e29b-41d4-a716-446655440000/feedback'
    );
  });

  it('returns null when monitor URL does not end with /report', () => {
    assert.equal(buildFeedbackUrl('https://example.com/api/monitor/x', TRACE_ID), null);
  });

  it('returns null when trace id is missing', () => {
    assert.equal(buildFeedbackUrl(MONITOR_URL, ''), null);
  });
});

describe('buildFeedbackPayload', () => {
  it('direct mode omits trace_id from body', () => {
    assert.deepEqual(buildFeedbackPayload(TRACE_ID, 'accepted', { source: 'explicit' }), {
      signal: 'accepted',
      source: 'explicit',
    });
  });

  it('proxy mode includes trace_id by default', () => {
    assert.deepEqual(
      buildFeedbackPayload(TRACE_ID, 'rejected', { reason_code: 'not_helpful' }, { forProxy: true }),
      {
        trace_id: TRACE_ID,
        signal: 'rejected',
        source: 'explicit',
        reason_code: 'not_helpful',
      }
    );
  });

  it('proxy mode uses custom mapFeedbackBody', () => {
    const body = buildFeedbackPayload(
      TRACE_ID,
      'accepted',
      { comment: 'great' },
      {
        forProxy: true,
        mapFeedbackBody: (traceId, signal, extra) => ({
          traceId,
          rating: signal,
          note: extra.comment,
        }),
      }
    );

    assert.deepEqual(body, {
      traceId: TRACE_ID,
      rating: 'accepted',
      note: 'great',
    });
  });
});

describe('resolveFeedbackRequest', () => {
  it('prefers proxy feedbackUrl when set', () => {
    assert.deepEqual(
      resolveFeedbackRequest({ feedbackUrl: '/api/acumen/feedback', monitorUrl: MONITOR_URL }, TRACE_ID),
      { url: '/api/acumen/feedback', proxy: true }
    );
  });

  it('falls back to direct monitor URL', () => {
    assert.deepEqual(resolveFeedbackRequest({ monitorUrl: MONITOR_URL }, TRACE_ID), {
      url: buildFeedbackUrl(MONITOR_URL, TRACE_ID),
      proxy: false,
    });
  });
});

describe('createAcumenLogsClient', () => {
  it('posts to direct feedback URL with keepalive and no trace_id in body', async () => {
    const calls = [];
    const fetchImpl = mock.fn(async (url, init) => {
      calls.push({ url, init });
      return { ok: true };
    });

    const client = createAcumenLogsClient({ monitorUrl: MONITOR_URL, fetchImpl });
    client.trackAccept(TRACE_ID);

    await new Promise((resolve) => setTimeout(resolve, 0));

    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, buildFeedbackUrl(MONITOR_URL, TRACE_ID));
    assert.equal(calls[0].init.method, 'POST');
    assert.equal(calls[0].init.keepalive, true);
    assert.deepEqual(JSON.parse(calls[0].init.body), {
      signal: 'accepted',
      source: 'explicit',
    });
  });

  it('posts to proxy URL with trace_id in body', async () => {
    const calls = [];
    const fetchImpl = mock.fn(async (url, init) => {
      calls.push({ url, init });
      return { ok: true };
    });

    const client = createAcumenLogsClient({
      feedbackUrl: '/api/acumen/feedback',
      fetchImpl,
    });
    client.trackRegenerate(TRACE_ID);

    await new Promise((resolve) => setTimeout(resolve, 0));

    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, '/api/acumen/feedback');
    assert.deepEqual(JSON.parse(calls[0].init.body), {
      trace_id: TRACE_ID,
      signal: 'regenerate',
      source: 'implicit',
      reason_code: 'regenerate',
    });
  });

  it('swallows fetch errors', async () => {
    const fetchImpl = mock.fn(async () => {
      throw new Error('network');
    });

    const client = createAcumenLogsClient({ monitorUrl: MONITOR_URL, fetchImpl });

    assert.doesNotThrow(() => client.recordFeedback(TRACE_ID, 'accepted'));
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.equal(fetchImpl.mock.calls.length, 1);
  });

  it('no-ops when trace id is missing', async () => {
    const fetchImpl = mock.fn(async () => ({ ok: true }));
    const client = createAcumenLogsClient({ monitorUrl: MONITOR_URL, fetchImpl });

    client.trackAccept('');
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.equal(fetchImpl.mock.calls.length, 0);
  });
});
