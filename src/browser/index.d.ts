export interface AcumenLogsBrowserConfig {
  monitorUrl?: string;
  feedbackUrl?: string;
  mapFeedbackBody?: (traceId: string, signal: string, extra: Record<string, unknown>) => Record<string, unknown>;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

export interface AcumenLogsBrowserClient {
  recordFeedback(traceId: string, signal: string, extra?: Record<string, unknown>): void;
  trackAccept(traceId: string, extra?: Record<string, unknown>): void;
  trackReject(traceId: string, extra?: Record<string, unknown>): void;
  trackRegenerate(traceId: string, extra?: Record<string, unknown>): void;
}

export function createAcumenLogsClient(config?: AcumenLogsBrowserConfig): AcumenLogsBrowserClient;

export function buildFeedbackUrl(monitorUrl: string, traceId: string): string | null;

export function buildFeedbackPayload(
  traceId: string,
  signal: string,
  extra?: Record<string, unknown>,
  options?: {
    forProxy?: boolean;
    mapFeedbackBody?: (traceId: string, signal: string, extra: Record<string, unknown>) => Record<string, unknown>;
  }
): Record<string, unknown>;

export function resolveFeedbackRequest(
  config: Pick<AcumenLogsBrowserConfig, 'monitorUrl' | 'feedbackUrl'>,
  traceId: string
): { url: string; proxy: boolean } | null;
