import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { getCraftById } from '../data/crafts';
import { LiveAudioEngine } from './liveAudioEngine';
import { deriveMicStatus, type MicPermissionState, type MicStatus } from './micState';
import {
  applyTranscriptDelta,
  createInitialTranscriptState,
  finalizeTeacherTurn,
  type StreamingTranscriptState,
  type TranscriptItem,
} from './transcriptMerge';

export type TeacherAvatarState =
  | 'idle'
  | 'connecting'
  | 'listening'
  | 'thinking'
  | 'speaking'
  | 'error';

export type LiveMode = 'tutor' | 'live-workshop';

export type LiveTranscriptEntry = TranscriptItem;

export interface LiveSessionContextInfo {
  mode: LiveMode;
  craftId: string;
  stepTitle?: string;
  handDetected?: boolean;
  cameraActive?: boolean;
}

export interface LiveApiAvailability {
  loading: boolean;
  configured: boolean;
  statusMessage: string;
  liveModel: string;
}

interface StartSessionOptions extends Partial<LiveSessionContextInfo> {
  enableMic?: boolean;
  skipGreeting?: boolean;
  quietMicErrors?: boolean;
}

interface JuthoorLiveContextValue {
  availability: LiveApiAvailability;
  sessionStatus: 'disconnected' | 'connecting' | 'active' | 'error';
  teacherState: TeacherAvatarState;
  audioLevel: number;
  micPermission: MicPermissionState;
  micActive: boolean;
  micInputLevel: number;
  micMuted: boolean;
  micStatus: MicStatus;
  micStatusLabelAr: string;
  micStatusDetailAr: string;
  micErrorMessage: string | null;
  teacherMuted: boolean;
  errorMessage: string | null;
  transcripts: LiveTranscriptEntry[];
  lastTeacherUtterance: string;
  lastLiveReplySeq: number;
  activeContext: LiveSessionContextInfo;

  startSession: (opts?: StartSessionOptions) => Promise<void>;
  prepareStandbySession: (opts?: Partial<LiveSessionContextInfo>) => void;
  ensureMicListeningForDemo: (opts?: Partial<LiveSessionContextInfo>) => Promise<void>;
  endSession: () => void;
  toggleMicMute: () => void;
  toggleTeacherMute: () => void;
  enableMicrophone: (opts?: { quietHardwareErrors?: boolean }) => Promise<boolean>;
  activateVoiceAndListen: (opts?: Partial<LiveSessionContextInfo>) => Promise<void>;
  updateContext: (partial: Partial<LiveSessionContextInfo>) => void;
  sendVideoFrame: (jpegBase64: string) => void;
  sendCapturedInspection: (jpegBase64: string, prompt?: string) => void;
  sendTextTurn: (text: string) => Promise<void>;
  speakGuidedExplanation: (
    text: string,
    opts?: { sendToLiveIfConnected?: boolean; speakAloud?: boolean },
  ) => void;
  repeatLastExplanation: () => void;
}

const JuthoorLiveContext = createContext<JuthoorLiveContextValue | null>(null);

const WELCOME_TEACHER_LINE =
  '«يا هلا والله! حيّاك الله في جذور، وش ودّك تتعلم اليوم؟»';

function formatTime(): string {
  return new Date().toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' });
}

export function JuthoorLiveSessionProvider({ children }: { children: ReactNode }) {
  const [availability, setAvailability] = useState<LiveApiAvailability>({
    loading: true,
    configured: false,
    statusMessage: 'جارٍ التحقق من جاهزية معلّم جذور الحي...',
    liveModel: 'gemini-4-live',
  });

  const [sessionStatus, setSessionStatus] = useState<
    'disconnected' | 'connecting' | 'active' | 'error'
  >('disconnected');
  const [teacherState, setTeacherState] = useState<TeacherAvatarState>('idle');
  const [audioLevel, setAudioLevel] = useState(0);
  const [micPermission, setMicPermission] = useState<MicPermissionState>('idle');
  const [micActive, setMicActive] = useState(false);
  const [micInputLevel, setMicInputLevel] = useState(0);
  const [micMuted, setMicMuted] = useState(false);
  const [micErrorMessage, setMicErrorMessage] = useState<string | null>(null);
  const [teacherMuted, setTeacherMuted] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastLiveReplySeq, setLastLiveReplySeq] = useState(0);

  const initialTranscriptStateRef = useRef<StreamingTranscriptState | null>(null);
  if (!initialTranscriptStateRef.current) {
    initialTranscriptStateRef.current = createInitialTranscriptState(
      WELCOME_TEACHER_LINE,
      formatTime(),
    );
  }
  const transcriptStateRef = useRef<StreamingTranscriptState>(initialTranscriptStateRef.current);
  const [lastTeacherUtterance, setLastTeacherUtterance] = useState<string>(WELCOME_TEACHER_LINE);
  const [transcripts, setTranscripts] = useState<LiveTranscriptEntry[]>(
    initialTranscriptStateRef.current.items,
  );

  const [activeContext, setActiveContext] = useState<LiveSessionContextInfo>({
    mode: 'tutor',
    craftId: 'saf-al-khous',
    cameraActive: false,
    handDetected: false,
  });

  const wsRef = useRef<WebSocket | null>(null);
  const audioRef = useRef<LiveAudioEngine | null>(null);
  const activeContextRef = useRef(activeContext);
  const turnCompletePendingRef = useRef(true);
  const pendingLivePromptRef = useRef<string | null>(null);

  const narrationAbortRef = useRef<AbortController | null>(null);
  const narrationTokenRef = useRef(0);
  const lastSpokenRef = useRef<{ text: string; at: number } | null>(null);
  const voiceBargeInStreakRef = useRef(0);

  const micPermissionRef = useRef(micPermission);
  const micActiveRef = useRef(micActive);
  const micMutedRef = useRef(micMuted);
  const sessionStatusRef = useRef(sessionStatus);
  const teacherMutedRef = useRef(teacherMuted);
  const teacherStateRef = useRef(teacherState);
  const availabilityConfiguredRef = useRef(availability.configured);

  activeContextRef.current = activeContext;
  micPermissionRef.current = micPermission;
  micActiveRef.current = micActive;
  micMutedRef.current = micMuted;
  sessionStatusRef.current = sessionStatus;
  teacherMutedRef.current = teacherMuted;
  teacherStateRef.current = teacherState;
  availabilityConfiguredRef.current = availability.configured;

  const isMicActuallyListening = () =>
    micPermissionRef.current === 'granted' &&
    micActiveRef.current &&
    !micMutedRef.current &&
    sessionStatusRef.current === 'active';

  const getIdleOrListeningState = useCallback((): TeacherAvatarState => {
    return isMicActuallyListening() ? 'listening' : 'idle';
  }, []);

  const ensureAudioEngine = useCallback(() => {
    if (!audioRef.current) {
      audioRef.current = new LiveAudioEngine();
    }
    return audioRef.current;
  }, []);

  const stopAllNarration = useCallback(() => {
    narrationTokenRef.current += 1;
    if (narrationAbortRef.current) {
      narrationAbortRef.current.abort();
      narrationAbortRef.current = null;
    }
    audioRef.current?.interruptPlayback();
  }, []);

  // Query server capability status once on mount
  useEffect(() => {
    let mounted = true;
    fetch('/api/tutor/status')
      .then(async (res) => {
        if (!res.ok) throw new Error('status_failed');
        return (await res.json()) as {
          configured: boolean;
          statusMessage: string;
          liveModel?: string;
        };
      })
      .then((data) => {
        if (!mounted) return;
        setAvailability({
          loading: false,
          configured: Boolean(data.configured),
          statusMessage: data.statusMessage,
          liveModel: data.liveModel || 'gemini-4-live',
        });
      })
      .catch(() => {
        if (!mounted) return;
        setAvailability({
          loading: false,
          configured: false,
          statusMessage:
            'تعذّر الوصول إلى خادم معلّم جذور (/api/tutor/status). الواجهة جاهزة ويمكنك الاستفادة من الشرح التفاعلي الموجه.',
          liveModel: 'gemini-4-live',
        });
      });

    return () => {
      mounted = false;
    };
  }, []);

  // Unlock browser AudioContext seamlessly on first user gesture if an auto-started greeting queued audio
  useEffect(() => {
    const unlockOnGesture = () => {
      audioRef.current?.ensureOutputReady().catch(() => {});
    };
    window.addEventListener('pointerdown', unlockOnGesture, { passive: true });
    window.addEventListener('keydown', unlockOnGesture, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlockOnGesture);
      window.removeEventListener('keydown', unlockOnGesture);
    };
  }, []);

  // Poll real output frequency amplitude for avatar lip-sync ONLY when speaking
  useEffect(() => {
    if (teacherState !== 'speaking') {
      setAudioLevel(0);
      return;
    }
    const timer = window.setInterval(() => {
      const engine = audioRef.current;
      const engineLevel = engine ? engine.getOutputAmplitude() : 0;
      setAudioLevel(engineLevel);
    }, 55);
    return () => window.clearInterval(timer);
  }, [teacherState]);

  // Poll real microphone input amplitude ONLY when mic is actually capturing & unmuted
  useEffect(() => {
    if (!micActive || micMuted || micPermission !== 'granted') {
      setMicInputLevel(0);
      voiceBargeInStreakRef.current = 0;
      return;
    }
    const timer = window.setInterval(() => {
      const engine = audioRef.current;
      const level = engine ? engine.getInputAmplitude() : 0;
      setMicInputLevel(level);

      // If unified TTS narration (/api/tutor/speak) is active and learner speaks clearly, interrupt cleanly
      if ((narrationAbortRef.current || engine?.isActivelyPlayingAudio()) && level > 0.2) {
        if (narrationAbortRef.current) {
          voiceBargeInStreakRef.current += 1;
          if (voiceBargeInStreakRef.current >= 2) {
            voiceBargeInStreakRef.current = 0;
            stopAllNarration();
            setTeacherState(getIdleOrListeningState());
            const ws = wsRef.current;
            const wsAlive =
              ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING);
            if (!wsAlive && availabilityConfiguredRef.current) {
              void startSession({
                ...activeContextRef.current,
                enableMic: false,
                skipGreeting: true,
              });
            }
          }
        }
      } else {
        voiceBargeInStreakRef.current = 0;
      }
    }, 70);
    return () => window.clearInterval(timer);
  }, [getIdleOrListeningState, micActive, micMuted, micPermission, stopAllNarration]);

  const commitTranscriptState = useCallback((nextState: StreamingTranscriptState) => {
    transcriptStateRef.current = nextState;
    setTranscripts(nextState.items);
    setLastTeacherUtterance(nextState.lastTeacherUtterance);
  }, []);

  const appendOrMergeTranscript = useCallback(
    (role: 'user' | 'teacher', deltaText: string) => {
      if (!deltaText) return;
      const nextState = applyTranscriptDelta(
        transcriptStateRef.current,
        role,
        deltaText,
        Date.now(),
        formatTime(),
        (prefix) => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      );
      commitTranscriptState(nextState);
      if (role === 'teacher') {
        setLastLiveReplySeq((s) => s + 1);
      }
    },
    [commitTranscriptState],
  );

  const enableMicrophone = useCallback(
    async (opts?: { quietHardwareErrors?: boolean }): Promise<boolean> => {
      const engine = ensureAudioEngine();
      setMicErrorMessage(null);
      try {
        await engine.ensureOutputReady().catch(() => {});
        await engine.startMicrophone(
          (pcmBase64) => {
            const ws = wsRef.current;
            if (ws && ws.readyState === ws.OPEN && sessionStatusRef.current === 'active') {
              const preRoll = engine.drainPreRollFrames();
              for (const frame of preRoll) {
                ws.send(JSON.stringify({ type: 'audio', data: frame }));
              }
              ws.send(JSON.stringify({ type: 'audio', data: pcmBase64 }));
            } else {
              engine.pushPreRollFrame(pcmBase64);
            }
          },
          () => {
            micActiveRef.current = false;
            micPermissionRef.current = 'unavailable';
            setMicActive(false);
            setMicPermission('unavailable');
            setMicErrorMessage('انقطع اتصال الميكروفون. تأكد من توصيله ثم أعد المحاولة.');
            setTeacherState('idle');
          },
        );
        micPermissionRef.current = 'granted';
        micActiveRef.current = true;
        micMutedRef.current = false;
        setMicPermission('granted');
        setMicActive(true);
        setMicMuted(false);
        engine.setMicMuted(false);
        if (sessionStatusRef.current === 'active' && teacherStateRef.current !== 'speaking') {
          setTeacherState('listening');
        }
        return true;
      } catch (err: unknown) {
        const name = err instanceof Error ? err.name : '';
        micActiveRef.current = false;
        setMicActive(false);
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
          micPermissionRef.current = 'denied';
          setMicPermission('denied');
          if (!opts?.quietHardwareErrors) {
            setMicErrorMessage(
              'تم رفض إذن الميكروفون. افتح أذونات المتصفح في شريط العنوان واسمح بالوصول ثم اضغط إعادة المحاولة.',
            );
          }
        } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
          micPermissionRef.current = 'unavailable';
          setMicPermission('unavailable');
          if (!opts?.quietHardwareErrors) {
            setMicErrorMessage(
              'لم يُعثر على ميكروفون متصل في هذا الجهاز. يمكنك متابعة الحوار بالأسئلة السريعة أو الكتابة.',
            );
          }
        } else {
          micPermissionRef.current = 'unavailable';
          setMicPermission('unavailable');
          if (!opts?.quietHardwareErrors) {
            setMicErrorMessage(
              'تعذّر تشغيل الميكروفون في هذا المتصفح. يمكنك استخدام الأسئلة الجاهزة أو الكتابة مباشرة.',
            );
          }
        }
        return false;
      }
    },
    [ensureAudioEngine],
  );

  const endSession = useCallback(() => {
    stopAllNarration();
    pendingLivePromptRef.current = null;
    if (wsRef.current) {
      const oldWs = wsRef.current;
      wsRef.current = null;
      try {
        oldWs.close();
      } catch {
        // Ignore
      }
    }
    audioRef.current?.stopMicrophone();
    micActiveRef.current = false;
    setMicActive(false);
    setMicInputLevel(0);
    sessionStatusRef.current = 'disconnected';
    setSessionStatus('disconnected');
    setTeacherState('idle');
    setAudioLevel(0);
    commitTranscriptState(finalizeTeacherTurn(transcriptStateRef.current, false));
  }, [commitTranscriptState, stopAllNarration]);

  useEffect(() => {
    return () => {
      endSession();
      audioRef.current?.dispose();
      audioRef.current = null;
    };
  }, [endSession]);

  const startSession = useCallback(
    async (opts?: StartSessionOptions) => {
      stopAllNarration();
      const nextCtx: LiveSessionContextInfo = {
        ...activeContextRef.current,
        mode: opts?.mode ?? activeContextRef.current.mode,
        craftId: opts?.craftId ?? activeContextRef.current.craftId,
        stepTitle: opts?.stepTitle ?? activeContextRef.current.stepTitle,
        handDetected: opts?.handDetected ?? activeContextRef.current.handDetected,
        cameraActive: opts?.cameraActive ?? activeContextRef.current.cameraActive,
      };
      setActiveContext(nextCtx);
      activeContextRef.current = nextCtx;
      setErrorMessage(null);

      const engine = ensureAudioEngine();
      try {
        await engine.ensureOutputReady();
      } catch {
        // Deferred until user gesture unlocks Web Audio
      }

      if (wsRef.current) {
        const oldWs = wsRef.current;
        wsRef.current = null;
        try {
          oldWs.close();
        } catch {
          // Ignore
        }
      }

      sessionStatusRef.current = 'connecting';
      setSessionStatus('connecting');
      setTeacherState(opts?.skipGreeting ? 'idle' : 'connecting');
      commitTranscriptState(finalizeTeacherTurn(transcriptStateRef.current, false));

      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${window.location.host}/live`);
      wsRef.current = ws;

      ws.onopen = () => {
        if (wsRef.current !== ws) return;
        const craft = getCraftById(nextCtx.craftId);
        ws.send(
          JSON.stringify({
            type: 'start',
            skipGreeting: Boolean(opts?.skipGreeting),
            context: {
              mode: nextCtx.mode,
              craftId: nextCtx.craftId,
              craftName: craft?.name,
              lessonTitle: craft?.lessonTitle,
              stepTitle: nextCtx.stepTitle,
              heritageReference: craft?.heritageReference,
              cameraActive: Boolean(nextCtx.cameraActive),
              handDetected: Boolean(nextCtx.handDetected),
            },
          }),
        );
      };

      ws.onmessage = (event) => {
        if (wsRef.current !== ws) return;
        try {
          const msg = JSON.parse(event.data) as {
            type?: string;
            data?: string;
            text?: string;
            message?: string;
          };

          if (msg.type === 'ready') {
            setSessionStatus('active');
            sessionStatusRef.current = 'active';
            // Flush any pre-roll microphone audio captured during connection handshake
            const preRoll = engine.drainPreRollFrames();
            for (const frame of preRoll) {
              ws.send(JSON.stringify({ type: 'audio', data: frame }));
            }
            if (pendingLivePromptRef.current) {
              const queued = pendingLivePromptRef.current;
              pendingLivePromptRef.current = null;
              setTeacherState('thinking');
              ws.send(JSON.stringify({ type: 'text', text: queued }));
            } else if (opts?.skipGreeting) {
              setTeacherState(isMicActuallyListening() ? 'listening' : 'idle');
            } else {
              setTeacherState(isMicActuallyListening() ? 'listening' : 'thinking');
            }
          } else if (msg.type === 'audio' && typeof msg.data === 'string') {
            // Stop any separate /api/tutor/speak playback so Live voice never overlaps
            if (narrationAbortRef.current) {
              narrationTokenRef.current += 1;
              narrationAbortRef.current.abort();
              narrationAbortRef.current = null;
            }
            turnCompletePendingRef.current = false;
            setTeacherState('speaking');
            engine.playPcm24kChunk(msg.data, () => {
              if (turnCompletePendingRef.current) {
                setTeacherState(getIdleOrListeningState());
              }
            });
          } else if (msg.type === 'output_transcript' && typeof msg.text === 'string') {
            appendOrMergeTranscript('teacher', msg.text);
          } else if (msg.type === 'input_transcript' && typeof msg.text === 'string') {
            appendOrMergeTranscript('user', msg.text);
          } else if (msg.type === 'interrupted') {
            engine.interruptPlayback();
            commitTranscriptState(finalizeTeacherTurn(transcriptStateRef.current, true));
            setTeacherState(getIdleOrListeningState());
          } else if (msg.type === 'turn_complete') {
            turnCompletePendingRef.current = true;
            commitTranscriptState(finalizeTeacherTurn(transcriptStateRef.current, false));
            if (!engine.isActivelyPlayingAudio()) {
              setTeacherState(getIdleOrListeningState());
            }
          } else if (msg.type === 'error') {
            sessionStatusRef.current = 'error';
            setSessionStatus('error');
            setTeacherState('error');
            setErrorMessage(
              msg.message ||
                'تعذّر الاتصال بخدمة معلّم جذور الصوتية. يمكنك استخدام الإرسال النصي أو الإرشاد التفاعلي.',
            );
          } else if (msg.type === 'session_closed') {
            sessionStatusRef.current = 'disconnected';
            setSessionStatus('disconnected');
            setTeacherState('idle');
          }
        } catch {
          // Ignore malformed WS frame
        }
      };

      ws.onerror = () => {
        if (wsRef.current !== ws) return;
        sessionStatusRef.current = 'error';
        setSessionStatus('error');
        setTeacherState('error');
        setErrorMessage('تعذّر فتح اتصال WebSocket المباشر مع خادم معلّم جذور.');
      };

      ws.onclose = () => {
        if (wsRef.current === ws) {
          wsRef.current = null;
          setSessionStatus((prev) => {
            const next = prev === 'error' ? 'error' : 'disconnected';
            sessionStatusRef.current = next;
            return next;
          });
          setTeacherState((prev) => (prev === 'error' ? 'error' : 'idle'));
        }
      };

      if (opts?.enableMic !== false) {
        await enableMicrophone({ quietHardwareErrors: Boolean(opts?.quietMicErrors) });
      }
    },
    [
      appendOrMergeTranscript,
      commitTranscriptState,
      enableMicrophone,
      ensureAudioEngine,
      getIdleOrListeningState,
      stopAllNarration,
    ],
  );

  const updateContext = useCallback((partial: Partial<LiveSessionContextInfo>) => {
    const merged: LiveSessionContextInfo = {
      ...activeContextRef.current,
      ...partial,
    };
    activeContextRef.current = merged;
    setActiveContext(merged);

    const ws = wsRef.current;
    if (ws && ws.readyState === ws.OPEN) {
      const craft = getCraftById(merged.craftId);
      ws.send(
        JSON.stringify({
          type: 'context',
          context: {
            mode: merged.mode,
            craftId: merged.craftId,
            craftName: craft?.name,
            lessonTitle: craft?.lessonTitle,
            stepTitle: merged.stepTitle,
            heritageReference: craft?.heritageReference,
            cameraActive: Boolean(merged.cameraActive),
            handDetected: Boolean(merged.handDetected),
          },
        }),
      );
    }
  }, []);

  const prepareStandbySession = useCallback(
    (opts?: Partial<LiveSessionContextInfo>) => {
      if (!availabilityConfiguredRef.current) return;
      const ws = wsRef.current;
      const wsAlive =
        ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING);
      if (wsAlive || sessionStatusRef.current === 'active' || sessionStatusRef.current === 'connecting') {
        if (opts) updateContext(opts);
        return;
      }
      void startSession({
        ...opts,
        mode: opts?.mode ?? 'tutor',
        enableMic: false,
        skipGreeting: true,
      });
    },
    [startSession, updateContext],
  );

  const activateVoiceAndListen = useCallback(
    async (opts?: Partial<LiveSessionContextInfo>) => {
      const engine = ensureAudioEngine();
      try {
        await engine.ensureOutputReady();
      } catch {
        // Ignore
      }

      if (!availability.configured) {
        const granted = await enableMicrophone();
        if (granted) {
          setErrorMessage(
            'تم تفعيل الميكروفون، لكن خدمة الصوت السحابية (Gemini Live) غير مضبوطة حالياً؛ يمكنك استخدام الأسئلة السريعة أو الإدخال النصي.',
          );
        }
        return;
      }

      const ws = wsRef.current;
      const wsAlive =
        ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING);

      if (
        wsAlive &&
        (sessionStatusRef.current === 'active' || sessionStatusRef.current === 'connecting')
      ) {
        if (opts) updateContext(opts);
        if (micPermissionRef.current !== 'granted' || !micActiveRef.current) {
          await enableMicrophone();
        } else if (micMutedRef.current) {
          setMicMuted(false);
          micMutedRef.current = false;
          engine.setMicMuted(false);
          if (sessionStatusRef.current === 'active' && teacherStateRef.current !== 'speaking') {
            setTeacherState('listening');
          }
        }
        return;
      }

      await startSession({
        ...opts,
        enableMic: true,
      });
    },
    [availability.configured, enableMicrophone, ensureAudioEngine, startSession, updateContext],
  );

  const ensureMicListeningForDemo = useCallback(
    async (opts?: Partial<LiveSessionContextInfo>) => {
      const engine = ensureAudioEngine();
      try {
        await engine.ensureOutputReady();
      } catch {
        // Ignore
      }

      if (!availabilityConfiguredRef.current) return;

      const ws = wsRef.current;
      const wsAlive =
        ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING);

      if (!wsAlive && sessionStatusRef.current !== 'active' && sessionStatusRef.current !== 'connecting') {
        await startSession({
          ...opts,
          mode: opts?.mode ?? 'tutor',
          enableMic: micPermissionRef.current !== 'denied',
          skipGreeting: true,
          quietMicErrors: true,
        });
        return;
      }

      if (opts) updateContext(opts);
      if (
        micPermissionRef.current !== 'denied' &&
        (micPermissionRef.current !== 'granted' || !micActiveRef.current)
      ) {
        await enableMicrophone({ quietHardwareErrors: true });
      } else if (micMutedRef.current) {
        setMicMuted(false);
        micMutedRef.current = false;
        engine.setMicMuted(false);
      }
    },
    [enableMicrophone, ensureAudioEngine, startSession, updateContext],
  );

  const sendVideoFrame = useCallback((jpegBase64: string) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === ws.OPEN) {
      ws.send(JSON.stringify({ type: 'video', data: jpegBase64 }));
    }
  }, []);

  const sendCapturedInspection = useCallback((jpegBase64: string, prompt?: string) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === ws.OPEN) {
      setTeacherState('thinking');
      ws.send(JSON.stringify({ type: 'capture_inspect', data: jpegBase64, prompt }));
    }
  }, []);

  const playUnifiedTeacherSpeech = useCallback(
    async (trimmed: string) => {
      const token = ++narrationTokenRef.current;
      const controller = new AbortController();
      narrationAbortRef.current = controller;

      const engine = ensureAudioEngine();
      try {
        await engine.ensureOutputReady();
      } catch {
        // Ignore if autoplay blocked before user gesture
      }

      if (narrationTokenRef.current !== token || teacherMutedRef.current) {
        return;
      }

      setTeacherState('thinking');
      let streamCompleted = false;
      let playedAnyChunk = false;

      try {
        const res = await fetch('/api/tutor/speak', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: trimmed }),
          signal: controller.signal,
        });

        if (!res.ok || !res.body) {
          if (narrationTokenRef.current === token) {
            setTeacherState(getIdleOrListeningState());
          }
          return;
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let lineBuffer = '';

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          if (narrationTokenRef.current !== token || teacherMutedRef.current) {
            await reader.cancel().catch(() => {});
            break;
          }

          lineBuffer += decoder.decode(value, { stream: true });
          const lines = lineBuffer.split('\n');
          lineBuffer = lines.pop() ?? '';

          for (const line of lines) {
            const cleaned = line.trim();
            if (!cleaned) continue;
            try {
              const payload = JSON.parse(cleaned) as { pcm?: string; done?: boolean };
              if (payload.pcm && narrationTokenRef.current === token && !teacherMutedRef.current) {
                playedAnyChunk = true;
                setTeacherState('speaking');
                engine.playPcm24kChunk(payload.pcm, () => {
                  if (streamCompleted && narrationTokenRef.current === token) {
                    setTeacherState(getIdleOrListeningState());
                  }
                });
              }
            } catch {
              // Ignore malformed NDJSON chunk
            }
          }
        }

        streamCompleted = true;
        if (narrationTokenRef.current === token) {
          if (!playedAnyChunk || !engine.isActivelyPlayingAudio()) {
            setTeacherState(getIdleOrListeningState());
          }
        }
      } catch (err: unknown) {
        if (err instanceof Error && err.name === 'AbortError') {
          return;
        }
        if (narrationTokenRef.current === token) {
          setTeacherState(getIdleOrListeningState());
        }
      } finally {
        if (narrationAbortRef.current === controller) {
          narrationAbortRef.current = null;
        }
      }
    },
    [ensureAudioEngine, getIdleOrListeningState],
  );

  const speakGuidedExplanation = useCallback(
    (text: string, opts?: { sendToLiveIfConnected?: boolean; speakAloud?: boolean }) => {
      const trimmed = text.trim();
      if (!trimmed) return;

      const now = Date.now();
      if (
        lastSpokenRef.current &&
        lastSpokenRef.current.text === trimmed &&
        now - lastSpokenRef.current.at < 450
      ) {
        return;
      }
      lastSpokenRef.current = { text: trimmed, at: now };

      stopAllNarration();

      const shouldSpeakAloud = opts?.speakAloud !== false;
      const ws = wsRef.current;
      const livePrompt = `اقرأ واشرح هذه المعلومة للمتعلم بصوتك الحساوي الدافئ وبإيجاز واضح (جملة إلى جملتين دون مقدمات): ${trimmed}`;

      if (opts?.sendToLiveIfConnected && shouldSpeakAloud && !teacherMutedRef.current) {
        if (ws && ws.readyState === ws.OPEN && sessionStatusRef.current === 'active') {
          pendingLivePromptRef.current = null;
          setTeacherState('thinking');
          ws.send(JSON.stringify({ type: 'text', text: livePrompt }));
          return;
        }
        if (
          (ws && ws.readyState === WebSocket.CONNECTING) ||
          sessionStatusRef.current === 'connecting'
        ) {
          pendingLivePromptRef.current = livePrompt;
          const prev = transcriptStateRef.current;
          commitTranscriptState({
            ...prev,
            lastTeacherUtterance: trimmed,
          });
          setTeacherState('thinking');
          return;
        }
      }

      const prevState = transcriptStateRef.current;
      const last = prevState.items[prevState.items.length - 1];
      const nextItems =
        last && last.role === 'teacher' && last.text === trimmed
          ? prevState.items
          : [
              ...prevState.items.slice(-24),
              {
                id: `guide-${Date.now()}`,
                role: 'teacher' as const,
                text: trimmed,
                timestamp: formatTime(),
              },
            ];
      commitTranscriptState({
        ...finalizeTeacherTurn(prevState, false),
        items: nextItems,
        lastTeacherUtterance: trimmed,
      });

      if (!shouldSpeakAloud || teacherMutedRef.current) {
        setTeacherState(getIdleOrListeningState());
        return;
      }

      void playUnifiedTeacherSpeech(trimmed);
    },
    [commitTranscriptState, getIdleOrListeningState, playUnifiedTeacherSpeech, stopAllNarration],
  );

  const sendTextTurn = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      stopAllNarration();

      const prevState = transcriptStateRef.current;
      commitTranscriptState({
        ...finalizeTeacherTurn(prevState, false),
        activeUserBubbleId: null,
        userDraft: '',
        teacherRespondedSinceUser: false,
        forceNewUserTurn: false,
        items: [
          ...prevState.items.slice(-28),
          {
            id: `u-${Date.now()}`,
            role: 'user' as const,
            text: trimmed,
            timestamp: formatTime(),
          },
        ],
      });

      const ws = wsRef.current;
      if (ws && ws.readyState === ws.OPEN) {
        await ensureAudioEngine().ensureOutputReady().catch(() => {});
        setTeacherState('thinking');
        ws.send(JSON.stringify({ type: 'text', text: trimmed }));
        return;
      }

      setTeacherState('thinking');
      try {
        const res = await fetch('/api/tutor/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            craftContext: activeContextRef.current.craftId || 'general',
            messages: [{ role: 'user', content: trimmed }],
          }),
        });
        const data = (await res.json()) as { reply?: string; error?: string };
        if (!res.ok || !data.reply) {
          setErrorMessage(
            data.error || 'تعذّر الحصول على رد من الخادم حالياً. تأكد من ضبط GEMINI_API_KEY.',
          );
          setTeacherState('error');
          return;
        }
        speakGuidedExplanation(data.reply, { sendToLiveIfConnected: false });
      } catch {
        setErrorMessage('تعذّر الاتصال بالخادم لإرسال الرسالة.');
        setTeacherState('error');
      }
    },
    [commitTranscriptState, ensureAudioEngine, speakGuidedExplanation, stopAllNarration],
  );

  const repeatLastExplanation = useCallback(() => {
    const ws = wsRef.current;
    if (ws && ws.readyState === ws.OPEN) {
      stopAllNarration();
      setTeacherState('thinking');
      ws.send(
        JSON.stringify({
          type: 'text',
          text: 'أعد لو سمحت شرحك السابق باختصار ووضوح حتى أتأكد من تطبيقه بشكل صحيح.',
        }),
      );
    } else if (lastTeacherUtterance) {
      // Allow repeating even if triggered shortly after previous finish
      lastSpokenRef.current = null;
      speakGuidedExplanation(lastTeacherUtterance, { sendToLiveIfConnected: false });
    }
  }, [lastTeacherUtterance, speakGuidedExplanation, stopAllNarration]);

  const toggleMicMute = useCallback(() => {
    if (micPermissionRef.current !== 'granted' || !micActiveRef.current) {
      void activateVoiceAndListen();
      return;
    }
    setMicMuted((prev) => {
      const next = !prev;
      micMutedRef.current = next;
      audioRef.current?.setMicMuted(next);
      if (next) {
        setMicInputLevel(0);
        if (teacherStateRef.current === 'listening') {
          setTeacherState('idle');
        }
      } else if (sessionStatusRef.current === 'active' && teacherStateRef.current !== 'speaking') {
        setTeacherState('listening');
      }
      return next;
    });
  }, [activateVoiceAndListen]);

  const toggleTeacherMute = useCallback(() => {
    setTeacherMuted((prev) => {
      const next = !prev;
      teacherMutedRef.current = next;
      audioRef.current?.setOutputMuted(next);
      if (next) {
        stopAllNarration();
        if (teacherStateRef.current === 'speaking') {
          setTeacherState(getIdleOrListeningState());
        }
      }
      return next;
    });
  }, [getIdleOrListeningState, stopAllNarration]);

  const derivedMic = useMemo(
    () =>
      deriveMicStatus({
        micPermission,
        micActive,
        micMuted,
        teacherState,
        voiceServiceConfigured: availability.configured,
        sessionStatus,
        micErrorMessage,
      }),
    [
      availability.configured,
      micActive,
      micErrorMessage,
      micMuted,
      micPermission,
      sessionStatus,
      teacherState,
    ],
  );

  return (
    <JuthoorLiveContext.Provider
      value={{
        availability,
        sessionStatus,
        teacherState,
        audioLevel,
        micPermission,
        micActive,
        micInputLevel,
        micMuted,
        micStatus: derivedMic.status,
        micStatusLabelAr: derivedMic.labelAr,
        micStatusDetailAr: derivedMic.detailAr,
        micErrorMessage,
        teacherMuted,
        errorMessage,
        transcripts,
        lastTeacherUtterance,
        lastLiveReplySeq,
        activeContext,
        startSession,
        prepareStandbySession,
        ensureMicListeningForDemo,
        endSession,
        toggleMicMute,
        toggleTeacherMute,
        enableMicrophone,
        activateVoiceAndListen,
        updateContext,
        sendVideoFrame,
        sendCapturedInspection,
        sendTextTurn,
        speakGuidedExplanation,
        repeatLastExplanation,
      }}
    >
      {children}
    </JuthoorLiveContext.Provider>
  );
}

export function useJuthoorLiveSession() {
  const ctx = useContext(JuthoorLiveContext);
  if (!ctx) {
    throw new Error('useJuthoorLiveSession must be used inside JuthoorLiveSessionProvider');
  }
  return ctx;
}
