import type { AttemptStatus } from '../types/attempt';
import type { QuestionType } from '../types/exam';

export function computeClockOffsetMs(serverNowMs: number, clientNowMs: number): number {
  return serverNowMs - clientNowMs;
}

export function computeMidpointClockOffsetMs(
  serverNowMs: number,
  requestStartedMs: number,
  responseReceivedMs: number
): number {
  const clientMidpointMs = Math.round((requestStartedMs + responseReceivedMs) / 2);
  return serverNowMs - clientMidpointMs;
}

export function computeRemainingMs(params: {
  expiresAtMs: number;
  clientNowMs: number;
  clockOffsetMs: number;
}): number {
  const estimatedServerNow = params.clientNowMs + params.clockOffsetMs;
  return Math.max(0, params.expiresAtMs - estimatedServerNow);
}

export function formatCountdown(remainingMs: number): string {
  const totalSeconds = Math.max(0, Math.ceil(remainingMs / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (n: number) => String(n).padStart(2, '0');

  if (hours > 0) {
    return `${hours}:${pad(minutes)}:${pad(seconds)}`;
  }
  return `${pad(minutes)}:${pad(seconds)}`;
}

export function getTimerUrgency(remainingMs: number): 'normal' | 'warning' | 'critical' {
  if (remainingMs <= 60_000) return 'critical';
  if (remainingMs <= 5 * 60_000) return 'warning';
  return 'normal';
}

export function isResponseAnswered(params: {
  type: QuestionType;
  selectedOptionId: string | null;
  textAnswer: string;
}): boolean {
  if (params.type === 'mcq') {
    return Boolean(params.selectedOptionId && params.selectedOptionId.trim().length > 0);
  }
  return params.textAnswer.trim().length > 0;
}

export function formatAttemptStatus(status: AttemptStatus): string {
  switch (status) {
    case 'in_progress':
      return 'In progress';
    case 'submitted':
      return 'Submitted';
    case 'expired':
      return 'Expired';
    case 'terminated':
      return 'Terminated';
  }
}
