import { useCallback, useEffect, useRef, useState } from 'react';
import { uploadSnapshotAndRecordEvent } from '../../services/proctoringService';
import type { ViolationSeverity, ViolationType } from '../../types/proctoring';
import {
  AUDIO_SPIKE_RMS_THRESHOLD,
  computeRmsLevel,
  shouldTriggerCooldown,
} from '../../utils/proctoringUtils';

interface UseProctoringMonitorOptions {
  active: boolean;
  examId: string | undefined;
  attemptId: string | undefined;
  enableCamera: boolean;
  enableMic: boolean;
  waiveFullscreen?: boolean;
}

export interface ProctoringMonitorState {
  cameraState: 'off' | 'active' | 'denied';
  micState: 'off' | 'active' | 'denied';
  flaggedCount: number;
  lastNotice: string | null;
  videoRef: React.RefObject<HTMLVideoElement | null>;
}

const EVENT_COOLDOWN_MS = 15_000;
const AUDIO_CHECK_INTERVAL_MS = 1_500;

async function captureVideoSnapshot(video: HTMLVideoElement | null): Promise<Blob | null> {
  if (!video || video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) {
    return null;
  }
  const maxWidth = 480;
  const scale = Math.min(1, maxWidth / video.videoWidth);
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
  canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

  return new Promise<Blob | null>((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/jpeg', 0.72);
  });
}

/**
 * Local browser-only proctoring detector hook.
 * Zero external CDN requests; flags events only for manual teacher review.
 */
export function useProctoringMonitor(
  options: UseProctoringMonitorOptions
): ProctoringMonitorState {
  const { active, examId, attemptId, enableCamera, enableMic, waiveFullscreen = false } = options;

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const lastFiredRef = useRef<Map<ViolationType, number>>(new Map());
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioTimerRef = useRef<number | null>(null);

  const [cameraState, setCameraState] = useState<'off' | 'active' | 'denied'>('off');
  const [micState, setMicState] = useState<'off' | 'active' | 'denied'>('off');
  const [flaggedCount, setFlaggedCount] = useState(0);
  const [lastNotice, setLastNotice] = useState<string | null>(null);

  const emitEvent = useCallback(
    async (
      type: ViolationType,
      message: string,
      options?: { severity?: ViolationSeverity; withSnapshot?: boolean }
    ) => {
      if (!active || !examId || !attemptId) return;
      const nowMs = Date.now();
      const canFire = shouldTriggerCooldown({
        lastTriggeredMs: lastFiredRef.current.get(type),
        nowMs,
        cooldownMs: EVENT_COOLDOWN_MS,
      });
      if (!canFire) return;
      lastFiredRef.current.set(type, nowMs);

      setFlaggedCount((n) => n + 1);
      setLastNotice(message);

      try {
        const snapshotBlob = options?.withSnapshot
          ? await captureVideoSnapshot(videoRef.current)
          : null;
        await uploadSnapshotAndRecordEvent({
          examId,
          attemptId,
          type,
          severity: options?.severity,
          message,
          snapshotBlob,
        });
      } catch {
        // Keep the exam flow uninterrupted if a single flag report fails transiently.
      }
    },
    [active, examId, attemptId]
  );

  // Browser focus, visibility, fullscreen, and clipboard detectors.
  useEffect(() => {
    if (!active) return;

    const handleVisibility = () => {
      if (document.hidden) {
        void emitEvent('tab_hidden', 'Student switched away from the exam tab.', {
          severity: 'medium',
          withSnapshot: true,
        });
      }
    };

    const handleBlur = () => {
      if (!document.hidden) {
        void emitEvent('window_blur', 'Exam window lost focus.', {
          severity: 'low',
        });
      }
    };

    const handleFullscreenChange = () => {
      if (!document.fullscreenElement) {
        void emitEvent('fullscreen_exit', 'Student exited fullscreen mode.', {
          severity: 'medium',
          withSnapshot: true,
        });
      }
    };

    const handleCopy = () => {
      void emitEvent('copy_attempt', 'Copy action detected on the exam page.', {
        severity: 'low',
      });
    };

    const handlePaste = () => {
      void emitEvent('paste_attempt', 'Paste action detected on the exam page.', {
        severity: 'low',
      });
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('blur', handleBlur);
    if (!waiveFullscreen) {
      document.addEventListener('fullscreenchange', handleFullscreenChange);
    }
    document.addEventListener('copy', handleCopy);
    document.addEventListener('paste', handlePaste);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('blur', handleBlur);
      if (!waiveFullscreen) {
        document.removeEventListener('fullscreenchange', handleFullscreenChange);
      }
      document.removeEventListener('copy', handleCopy);
      document.removeEventListener('paste', handlePaste);
    };
  }, [active, emitEvent, waiveFullscreen]);

  // Local camera & microphone availability + RMS audio spike detector.
  useEffect(() => {
    if (!active || (!enableCamera && !enableMic)) {
      setCameraState('off');
      setMicState('off');
      return;
    }

    let cancelled = false;

    const setupMedia = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        if (enableCamera) setCameraState('denied');
        if (enableMic) setMicState('denied');
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: enableCamera ? { width: { ideal: 640 }, height: { ideal: 480 } } : false,
          audio: enableMic,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;

        const videoTrack = stream.getVideoTracks()[0];
        if (videoTrack) {
          setCameraState('active');
          if (videoRef.current) {
            videoRef.current.srcObject = stream;
          }
          videoTrack.addEventListener('ended', () => {
            setCameraState('denied');
            void emitEvent('camera_lost', 'Camera stream ended during the exam.', {
              severity: 'high',
            });
          });
        } else if (enableCamera) {
          setCameraState('denied');
        }

        const audioTrack = stream.getAudioTracks()[0];
        if (audioTrack) {
          setMicState('active');
          audioTrack.addEventListener('ended', () => {
            setMicState('denied');
            void emitEvent('mic_lost', 'Microphone stream ended during the exam.', {
              severity: 'medium',
            });
          });

          const AudioCtx =
            window.AudioContext ||
            (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
          if (AudioCtx) {
            const ctx = new AudioCtx();
            audioCtxRef.current = ctx;
            const source = ctx.createMediaStreamSource(new MediaStream([audioTrack]));
            const analyser = ctx.createAnalyser();
            analyser.fftSize = 512;
            source.connect(analyser);
            const buffer = new Float32Array(analyser.fftSize);

            audioTimerRef.current = window.setInterval(() => {
              analyser.getFloatTimeDomainData(buffer);
              const rms = computeRmsLevel(buffer);
              if (rms >= AUDIO_SPIKE_RMS_THRESHOLD) {
                void emitEvent('audio_spike', 'Sustained microphone audio spike detected.', {
                  severity: 'medium',
                  withSnapshot: true,
                });
              }
            }, AUDIO_CHECK_INTERVAL_MS);
          }
        } else if (enableMic) {
          setMicState('denied');
        }
      } catch {
        if (enableCamera) {
          setCameraState('denied');
          void emitEvent('camera_lost', 'Camera permission denied or unavailable.', {
            severity: 'high',
          });
        }
        if (enableMic) {
          setMicState('denied');
          void emitEvent('mic_lost', 'Microphone permission denied or unavailable.', {
            severity: 'medium',
          });
        }
      }
    };

    void setupMedia();

    return () => {
      cancelled = true;
      if (audioTimerRef.current !== null) {
        window.clearInterval(audioTimerRef.current);
        audioTimerRef.current = null;
      }
      if (audioCtxRef.current) {
        void audioCtxRef.current.close();
        audioCtxRef.current = null;
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, [active, enableCamera, enableMic, emitEvent]);

  return { cameraState, micState, flaggedCount, lastNotice, videoRef };
}
