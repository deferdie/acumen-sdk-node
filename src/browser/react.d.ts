import type { AcumenLogsBrowserClient } from './index.js';

export interface AcumenFeedbackHandlers {
  recordFeedback(signal: string, extra?: Record<string, unknown>): void;
  accept(extra?: Record<string, unknown>): void;
  reject(extra?: Record<string, unknown>): void;
  regenerate(extra?: Record<string, unknown>): void;
}

export function useAcumenFeedback(
  client: AcumenLogsBrowserClient,
  traceId: string | null | undefined
): AcumenFeedbackHandlers;
