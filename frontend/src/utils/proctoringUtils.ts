import type {
  ProctoringViolation,
  ViolationReviewStatus,
  ViolationSeverity,
  ViolationType,
} from '../types/proctoring';

export const MAX_SNAPSHOT_BYTES = 2 * 1024 * 1024;
export const AUDIO_SPIKE_RMS_THRESHOLD = 0.22;

export function buildSnapshotStoragePath(params: {
  examId: string;
  attemptId: string;
  fileId: string;
  ext: 'jpg' | 'png';
}): string {
  const safeId = params.fileId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || 'snap';
  return `snapshots/${params.examId}/${params.attemptId}/${safeId}.${params.ext}`;
}

export function computeRmsLevel(samples: ArrayLike<number>): number {
  if (samples.length === 0) return 0;
  let sumSq = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const sample = samples[i] ?? 0;
    sumSq += sample * sample;
  }
  return Math.sqrt(sumSq / samples.length);
}

export function shouldTriggerCooldown(params: {
  lastTriggeredMs: number | undefined;
  nowMs: number;
  cooldownMs: number;
}): boolean {
  if (params.lastTriggeredMs === undefined) return true;
  return params.nowMs - params.lastTriggeredMs >= params.cooldownMs;
}

export function validateTeacherActionMessage(
  raw: string,
  label: string
): { ok: true; value: string } | { ok: false; message: string } {
  const trimmed = raw.trim();
  if (trimmed.length < 3) {
    return { ok: false, message: `${label} must be at least 3 characters.` };
  }
  if (trimmed.length > 500) {
    return { ok: false, message: `${label} must be 500 characters or fewer.` };
  }
  return { ok: true, value: trimmed };
}

export function formatViolationType(type: ViolationType): string {
  switch (type) {
    case 'tab_hidden':
      return 'Tab switched';
    case 'window_blur':
      return 'Window focus lost';
    case 'fullscreen_exit':
      return 'Exited fullscreen';
    case 'copy_attempt':
      return 'Copy attempt';
    case 'paste_attempt':
      return 'Paste attempt';
    case 'camera_lost':
      return 'Camera lost';
    case 'mic_lost':
      return 'Microphone lost';
    case 'audio_spike':
      return 'Audio spike';
    case 'multi_face':
      return 'Multiple faces';
    case 'no_face':
      return 'No face visible';
    case 'object_detected':
      return 'Object flagged';
    case 'manual_flag':
      return 'Manual flag';
  }
}

export function formatSeverity(severity: ViolationSeverity): string {
  switch (severity) {
    case 'low':
      return 'Low';
    case 'medium':
      return 'Medium';
    case 'high':
      return 'High';
  }
}

export function formatReviewStatus(review: ViolationReviewStatus): string {
  switch (review) {
    case 'pending':
      return 'Pending review';
    case 'dismissed':
      return 'Dismissed';
    case 'confirmed':
      return 'Confirmed';
  }
}

export function filterProctoringViolations<
  T extends Pick<ProctoringViolation, 'review' | 'severity' | 'studentName' | 'studentEmail' | 'message'>,
>(
  alerts: readonly T[],
  filters: {
    review: 'all' | ViolationReviewStatus;
    severity: 'all' | ViolationSeverity;
    search: string;
  }
): T[] {
  const q = filters.search.trim().toLowerCase();
  return alerts.filter((alert) => {
    if (filters.review !== 'all' && alert.review !== filters.review) return false;
    if (filters.severity !== 'all' && alert.severity !== filters.severity) return false;
    if (q) {
      const hay = `${alert.studentName} ${alert.studentEmail} ${alert.message}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}
