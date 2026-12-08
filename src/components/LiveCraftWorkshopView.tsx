import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Box,
  Camera,
  CameraOff,
  Captions,
  CheckCircle2,
  Mic,
  MicOff,
  PhoneOff,
  Play,
  RefreshCw,
  RotateCcw,
  Save,
  Sparkles,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { CRAFTS_CATALOG, getCraftById } from '../data/crafts';
import { useJuthoorLiveSession } from '../live/useJuthoorLiveSession';
import type { LearningProgressState, Workshop3DId } from '../types/heritage';
import { MediaPipeHandTracker, type HandTrackingSummary } from '../vision/handTracker';
import { HeritageImage } from './HeritageImage';
import { TeacherAvatar } from './TeacherAvatar';

interface LiveCraftWorkshopViewProps {
  initialCraftId?: string;
  progress: LearningProgressState;
  onSaveSessionProgress: (craftId: string) => void;
  onOpen3DWorkshop: (workshopId: Workshop3DId) => void;
}

type CameraState = 'idle' | 'requesting' | 'active' | 'denied' | 'unavailable' | 'error';

export function LiveCraftWorkshopView({
  initialCraftId = 'saf-al-khous',
  progress,
  onSaveSessionProgress,
  onOpen3DWorkshop,
}: LiveCraftWorkshopViewProps) {
  const {
    availability,
    sessionStatus,
    teacherState,
    audioLevel,
    micPermission,
    micActive,
    micInputLevel,
    micMuted,
    micStatus,
    micStatusLabelAr,
    micStatusDetailAr,
    micErrorMessage,
    teacherMuted,
    errorMessage,
    transcripts,
    lastTeacherUtterance,
    startSession,
    endSession,
    toggleMicMute,
    toggleTeacherMute,
    activateVoiceAndListen,
    updateContext,
    sendVideoFrame,
    sendCapturedInspection,
    repeatLastExplanation,
  } = useJuthoorLiveSession();

  const [selectedCraftId, setSelectedCraftId] = useState(initialCraftId);
  const [selectedStepIndex, setSelectedStepIndex] = useState(0);
  const [cameraState, setCameraState] = useState<CameraState>('idle');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [showReference, setShowReference] = useState(false);
  const [showCaptions, setShowCaptions] = useState(true);
  const [capturedPreviewUrl, setCapturedPreviewUrl] = useState<string | null>(null);
  const [saveConfirmOpen, setSaveConfirmOpen] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [handSummary, setHandSummary] = useState<HandTrackingSummary>({
    status: 'idle',
    handsCount: 0,
    statusDetailAr: 'تتبع اليد بانتظار تشغيل الكاميرا.',
  });

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const trackerRef = useRef<MediaPipeHandTracker | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeCraft = getCraftById(selectedCraftId) ?? CRAFTS_CATALOG[0];
  const activeStep = activeCraft.steps[selectedStepIndex] ?? activeCraft.steps[0];

  useEffect(() => {
    setSelectedCraftId(initialCraftId);
    setSelectedStepIndex(0);
  }, [initialCraftId]);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraState('idle');
    updateContext({ cameraActive: false, handDetected: false });
  }, [updateContext]);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
      trackerRef.current?.dispose();
    };
  }, []);

  const startCamera = useCallback(
    async (requestedFacing: 'environment' | 'user' = facingMode) => {
      stopCamera();
      setCameraError(null);

      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices ||
        typeof navigator.mediaDevices.getUserMedia !== 'function'
      ) {
        setCameraState('unavailable');
        setCameraError(
          'واجهة الكاميرا غير مدعومة في هذه البيئة. يمكنك رفع صورة واضحة لعملك اليدوي ليعاينها معلّم جذور.',
        );
        return;
      }

      setCameraState('requesting');
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: requestedFacing },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setFacingMode(requestedFacing);
        setCameraState('active');
        updateContext({ mode: 'live-workshop', craftId: selectedCraftId, cameraActive: true });

        if (!trackerRef.current) {
          trackerRef.current = new MediaPipeHandTracker();
        }
        const mpState = await trackerRef.current.initialize();
        setHandSummary({
          status: mpState,
          handsCount: 0,
          statusDetailAr: trackerRef.current.getStatus().statusDetailAr,
        });
      } catch (err: unknown) {
        const name = err instanceof Error ? err.name : '';
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
          setCameraState('denied');
          setCameraError(
            'تم رفض إذن الكاميرا. فعّل الإذن من شريط المتصفح ثم اضغط إعادة المحاولة، أو ارفع صورة لعملك.',
          );
        } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
          setCameraState('unavailable');
          setCameraError(
            'لم يتم رصد كاميرا متصلة. يمكنك استخدام زر «رفع صورة للتحليل» ومناقشتها صوتياً مع معلّم جذور.',
          );
        } else {
          setCameraState('error');
          setCameraError('تعذّر تشغيل الكاميرا حالياً. تحقق من عدم استخدامها في تطبيق آخر.');
        }
      }
    },
    [facingMode, selectedCraftId, stopCamera, updateContext],
  );

  // Sync craft & step changes into active live session
  useEffect(() => {
    updateContext({
      mode: 'live-workshop',
      craftId: activeCraft.id,
      stepTitle: activeStep?.title,
      cameraActive: cameraState === 'active',
    });
  }, [activeCraft.id, activeStep?.title, cameraState, updateContext]);

  // 1 FPS camera sampler + MediaPipe hand landmark tracking loop while camera active
  useEffect(() => {
    if (cameraState !== 'active') return;

    const sampleCanvas = document.createElement('canvas');
    let lastFrameSentAt = 0;
    let lastHandFlag = false;

    const timer = window.setInterval(() => {
      const video = videoRef.current;
      const overlay = overlayCanvasRef.current;
      if (!video || video.readyState < 2) return;

      const w = video.videoWidth || 640;
      const h = video.videoHeight || 480;

      if (overlay) {
        if (overlay.width !== w || overlay.height !== h) {
          overlay.width = w;
          overlay.height = h;
        }
        if (trackerRef.current) {
          const summary = trackerRef.current.detectAndDraw(video, overlay, performance.now());
          setHandSummary(summary);
          const detected = summary.handsCount > 0;
          if (detected !== lastHandFlag) {
            lastHandFlag = detected;
            updateContext({ handDetected: detected });
          }
        }
      }

      // Send <= 1 FPS JPEG frame to Gemini Live when live session is active
      const now = Date.now();
      if (sessionStatus === 'active' && now - lastFrameSentAt >= 1000) {
        lastFrameSentAt = now;
        sampleCanvas.width = 640;
        sampleCanvas.height = Math.max(360, Math.round((640 * h) / w));
        const ctx = sampleCanvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(video, 0, 0, sampleCanvas.width, sampleCanvas.height);
          const dataUrl = sampleCanvas.toDataURL('image/jpeg', 0.65);
          const base64 = dataUrl.split(',')[1];
          if (base64) sendVideoFrame(base64);
        }
      }
    }, 250);

    return () => window.clearInterval(timer);
  }, [cameraState, sessionStatus, sendVideoFrame, updateContext]);

  const handleStartLiveWorkshop = async () => {
    await startSession({
      mode: 'live-workshop',
      craftId: activeCraft.id,
      stepTitle: activeStep?.title,
      cameraActive: cameraState === 'active',
      enableMic: true,
    });
    if (cameraState === 'idle') {
      void startCamera(facingMode);
    }
  };

  const handleMicAction = () => {
    if (micPermission === 'granted' && micActive) {
      toggleMicMute();
    } else {
      void activateVoiceAndListen({
        mode: 'live-workshop',
        craftId: activeCraft.id,
        stepTitle: activeStep?.title,
        cameraActive: cameraState === 'active',
      });
    }
  };

  const handleCaptureForAnalysis = () => {
    const video = videoRef.current;
    if (!video || cameraState !== 'active') return;
    const w = video.videoWidth || 1280;
    const h = video.videoHeight || 720;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, w, h);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
    setCapturedPreviewUrl(dataUrl);

    const base64 = dataUrl.split(',')[1];
    if (base64 && sessionStatus === 'active') {
      sendCapturedInspection(
        base64,
        `التقط المتعلم الآن صورة عالية الدقة ضمن حرفة «${activeCraft.name}» في خطوة «${activeStep?.title ?? 'التطبيق العملي'}». صف بصدق ما تراه في اللقطة فقط ووجّه المتعلم.`,
      );
    }
  };

  const handleUploadStillForTeacher = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      setCapturedPreviewUrl(dataUrl);
      const base64 = dataUrl.split(',')[1];
      if (base64 && sessionStatus === 'active') {
        sendCapturedInspection(
          base64,
          `رفع المتعلم صورة لعمله ضمن حرفة «${activeCraft.name}». صف بصدق ما يظهر في الصورة وقدّم ملاحظتك الحرفية.`,
        );
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleConfirmSaveProgress = () => {
    onSaveSessionProgress(activeCraft.id);
    setSaveConfirmOpen(false);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 4000);
  };

  return (
    <section className="max-w-[1380px] mx-auto px-4 sm:px-6 py-6 sm:py-8 pb-20">
      {/* Header Bar */}
      <div className="pb-5 border-b border-[#DDD4C2] flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#966D28] mb-1.5">
            الورشة المباشرة · تدريب عملي بالكاميرا مع معلّم جذور الحي
          </p>
          <h1 className="font-heritage text-3xl sm:text-4xl font-bold text-[#0F2E22]">
            الورشة المباشرة: {activeCraft.name}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm text-[#35443C]">
          <span>
            جلسات محفوظة: <strong className="text-[#0F2E22]">{progress.liveSessionsCompleted}</strong>
          </span>
          {activeCraft.available3DWorkshopId && (
            <button
              type="button"
              onClick={() => onOpen3DWorkshop(activeCraft.available3DWorkshopId!)}
              className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 bg-[#EFE9DD] hover:bg-[#DDD4C2] text-[#0F2E22] text-xs font-semibold rounded-md cursor-pointer"
            >
              <Box className="w-4 h-4 text-[#966D28]" aria-hidden="true" />
              <span>فتح العرض ثلاثي الأبعاد (الصوت متصل)</span>
            </button>
          )}
        </div>
      </div>

      {/* Context Selector Strip (Craft + Current Step) */}
      <div className="mt-4 bg-[#FCFBF8] border border-[#DDD4C2] rounded-lg p-3 sm:p-4 grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
        <div>
          <label htmlFor="live-craft-select" className="block text-xs font-semibold text-[#0F2E22] mb-1">
            الحرفة قيد التدريب
          </label>
          <select
            id="live-craft-select"
            value={activeCraft.id}
            onChange={(e) => {
              setSelectedCraftId(e.target.value);
              setSelectedStepIndex(0);
            }}
            className="w-full min-h-[40px] bg-[#F9F6F0] border border-[#DDD4C2] rounded-md px-3 py-1.5 text-xs sm:text-sm text-[#0F2E22]"
          >
            {CRAFTS_CATALOG.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.categoryLabel})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="live-step-select" className="block text-xs font-semibold text-[#0F2E22] mb-1">
            الخطوة التدريبية الحالية
          </label>
          <select
            id="live-step-select"
            value={selectedStepIndex}
            onChange={(e) => setSelectedStepIndex(Number(e.target.value))}
            className="w-full min-h-[40px] bg-[#F9F6F0] border border-[#DDD4C2] rounded-md px-3 py-1.5 text-xs sm:text-sm text-[#0F2E22]"
          >
            {activeCraft.steps.map((s, idx) => (
              <option key={s.id} value={idx}>
                خطوة {s.order}: {s.title}
              </option>
            ))}
          </select>
        </div>
      </div>

      {!availability.loading && !availability.configured && (
        <div
          role="status"
          className="mt-4 rounded-lg border border-[#D8B467] bg-[#FCFBF8] p-3.5 flex items-start gap-2.5 text-xs sm:text-sm text-[#35443C]"
        >
          <AlertCircle className="w-5 h-5 text-[#966D28] shrink-0 mt-0.5" aria-hidden="true" />
          <span>{availability.statusMessage}</span>
        </div>
      )}

      {(micErrorMessage || errorMessage) && (
        <div
          role="alert"
          className="mt-4 rounded-lg border border-[#EF4444]/60 bg-[#FEF2F2] p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm text-[#991B1B]"
        >
          <span>{micErrorMessage || errorMessage}</span>
          <button
            type="button"
            onClick={() => void handleStartLiveWorkshop()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#991B1B] text-white rounded text-xs font-semibold cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>إعادة الاتصال</span>
          </button>
        </div>
      )}

      {/* Mobile Compact Teacher Bar (keeps animated teacher + camera simultaneously visible on small screens) */}
      <div
        data-testid="live-mobile-teacher-pip"
        className="lg:hidden mt-4 rounded-xl border border-[#184231] bg-[#0F2E22] text-[#FCFBF8] p-2.5 flex items-center gap-3"
      >
        <div className="w-24 shrink-0">
          <TeacherAvatar
            state={teacherState}
            audioLevel={audioLevel}
            micStatus={micStatus}
            micInputLevel={micInputLevel}
            mini
          />
        </div>
        <div className="flex-1 min-w-0 space-y-2">
          <p className="text-[11px] font-semibold text-[#D8B467]">{micStatusLabelAr}</p>
          <p className="text-xs text-[#E8EFEA] line-clamp-2 leading-relaxed">
            {showCaptions ? lastTeacherUtterance : 'معلّم جذور جاهز لمتابعة عملك'}
          </p>
          <div className="flex flex-wrap items-center gap-1.5">
            {sessionStatus === 'disconnected' || sessionStatus === 'error' ? (
              <button
                type="button"
                onClick={() => void handleStartLiveWorkshop()}
                disabled={!availability.configured && !availability.loading}
                className="inline-flex items-center gap-1 min-h-[34px] px-3 py-1 bg-[#B88A3B] disabled:opacity-45 text-[#FCFBF8] text-xs font-semibold rounded cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                <span>بدء الجلسة</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={endSession}
                className="inline-flex items-center gap-1 min-h-[34px] px-3 py-1 bg-[#B91C1C] text-[#FCFBF8] text-xs font-semibold rounded cursor-pointer"
              >
                <PhoneOff className="w-3.5 h-3.5" aria-hidden="true" />
                <span>إنهاء</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleMicAction}
              className="min-h-[34px] px-2.5 py-1 bg-[#184231] text-xs rounded text-[#FCFBF8] cursor-pointer"
            >
              {micStatus === 'listening'
                ? 'كتم المايك'
                : micStatus === 'muted'
                  ? 'فك كتم'
                  : 'تحدث عبر المايك'}
            </button>
          </div>
        </div>
      </div>

      {/* Side-by-Side Workshop Workspace (RTL: First column = RIGHT = Learner Camera; Second column = LEFT = Juthoor Teacher) */}
      <div
        data-testid="live-workshop-grid"
        className="mt-4 lg:mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
      >
        {/* RIGHT PANEL (lg:col-span-7): Learner's Real Camera + MediaPipe Hand Tracking + Capture */}
        <div
          data-testid="live-camera-panel"
          className="lg:col-span-7 space-y-4"
        >
          <div className="relative rounded-xl overflow-hidden border border-[#184231] bg-[#0B1F17] aspect-[4/3] sm:aspect-[16/10] flex items-center justify-center">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className={`w-full h-full object-cover ${cameraState === 'active' ? 'block' : 'hidden'}`}
            />
            <canvas
              ref={overlayCanvasRef}
              className={`absolute inset-0 w-full h-full pointer-events-none ${
                cameraState === 'active' ? 'block' : 'hidden'
              }`}
            />

            {cameraState !== 'active' && (
              <div className="p-6 text-center max-w-md space-y-4">
                <div className="w-14 h-14 mx-auto rounded-full bg-[#184231] flex items-center justify-center text-[#D8B467]">
                  <Camera className="w-7 h-7" aria-hidden="true" />
                </div>
                <h2 className="font-heritage text-2xl font-bold text-[#FCFBF8]">
                  كاميرا المتعلم ومنصة العمل
                </h2>
                <p className="text-xs sm:text-sm text-[#DDD4C2] leading-relaxed">
                  {cameraError ||
                    'شغّل الكاميرا لعرض يديك وخامات الحرفة أمام معلّم جذور، مع تتبع محلي لحركة اليد وإمكانية التقاط صور عالية الدقة للتحليل.'}
                </p>

                <div className="flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => void startCamera(facingMode)}
                    className="inline-flex items-center gap-2 min-h-[42px] px-5 py-2 bg-[#B88A3B] hover:bg-[#966D28] text-[#FCFBF8] text-xs sm:text-sm font-semibold rounded-md cursor-pointer"
                  >
                    <Camera className="w-4 h-4" aria-hidden="true" />
                    <span>{cameraState === 'denied' ? 'إعادة طلب إذن الكاميرا' : 'تشغيل الكاميرا'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 bg-[#184231] hover:bg-[#235842] text-[#FCFBF8] text-xs sm:text-sm font-medium rounded-md cursor-pointer"
                  >
                    <Upload className="w-4 h-4 text-[#D8B467]" aria-hidden="true" />
                    <span>رفع صورة للتحليل</span>
                  </button>
                </div>
              </div>
            )}

            {/* MediaPipe Hand Tracking Status Strip */}
            <div className="absolute top-3 right-3 left-3 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
              <span className="bg-[#081C15]/85 border border-white/15 text-[#F9F6F0] px-3 py-1 rounded text-[11px]">
                {cameraState === 'active' ? handSummary.statusDetailAr : 'الكاميرا متوقفة'}
              </span>
              {sessionStatus === 'active' && cameraState === 'active' && (
                <span className="bg-[#143D2B]/90 border border-[#D8B467]/50 text-[#D8B467] px-2.5 py-1 rounded text-[11px] font-medium">
                  بث 1 إطار/ثانية للمعلّم
                </span>
              )}
            </div>

            {/* Optional Reference Example Overlay inside Camera Panel */}
            {showReference && (
              <div className="absolute bottom-3 right-3 left-3 sm:left-auto sm:w-80 bg-[#0C2119]/95 border border-[#D8B467] rounded-lg p-3 text-[#FCFBF8] z-20">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-xs font-bold text-[#D8B467]">
                    المثال المرجعي: {activeCraft.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowReference(false)}
                    aria-label="إغلاق المثال المرجعي"
                    className="text-[#DDD4C2] hover:text-white cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="aspect-[16/10] rounded overflow-hidden mb-2 bg-[#081C15]">
                  <HeritageImage
                    src={activeCraft.imageUrl}
                    alt={activeCraft.imageAlt}
                    titleFallback={activeCraft.name}
                    className="w-full h-full object-cover"
                  />
                </div>
                {activeStep && (
                  <p className="text-[11px] text-[#E8EFEA] leading-relaxed">
                    <strong>معيار الخطوة:</strong> {activeStep.checkpoint}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Camera Hardware & Capture Controls */}
          <div className="bg-[#FCFBF8] border border-[#DDD4C2] rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={
                  cameraState === 'active' ? stopCamera : () => void startCamera(facingMode)
                }
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-md border border-[#DDD4C2] bg-[#F9F6F0] hover:bg-[#EFE9DD] text-xs font-semibold text-[#0F2E22] cursor-pointer"
              >
                {cameraState === 'active' ? (
                  <>
                    <CameraOff className="w-4 h-4 text-[#B91C1C]" aria-hidden="true" />
                    <span>إيقاف الكاميرا</span>
                  </>
                ) : (
                  <>
                    <Camera className="w-4 h-4 text-[#0F2E22]" aria-hidden="true" />
                    <span>تشغيل الكاميرا</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() =>
                  void startCamera(facingMode === 'environment' ? 'user' : 'environment')
                }
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 rounded-md border border-[#DDD4C2] bg-[#FCFBF8] hover:bg-[#EFE9DD] text-xs font-medium text-[#35443C] cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>تبديل الكاميرا</span>
              </button>

              <button
                type="button"
                onClick={handleCaptureForAnalysis}
                disabled={cameraState !== 'active'}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-md bg-[#0F2E22] hover:bg-[#184231] disabled:opacity-40 text-[#FCFBF8] text-xs font-semibold cursor-pointer disabled:cursor-not-allowed"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#D8B467]" aria-hidden="true" />
                <span>التقاط صورة للتحليل</span>
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 rounded-md border border-[#DDD4C2] bg-[#FCFBF8] hover:bg-[#EFE9DD] text-xs font-medium text-[#0F2E22] cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5 text-[#966D28]" aria-hidden="true" />
                <span>رفع صورة</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleUploadStillForTeacher}
                className="hidden"
              />
            </div>

            <button
              type="button"
              onClick={() => setShowReference((r) => !r)}
              aria-pressed={showReference}
              className={`inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-md border text-xs font-semibold cursor-pointer ${
                showReference
                  ? 'bg-[#B88A3B] border-[#B88A3B] text-[#FCFBF8]'
                  : 'bg-[#FCFBF8] border-[#DDD4C2] text-[#0F2E22] hover:bg-[#EFE9DD]'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{showReference ? 'إخفاء المثال المرجعي' : 'عرض المثال المرجعي'}</span>
            </button>
          </div>

          {capturedPreviewUrl && (
            <div className="bg-[#FCFBF8] border border-[#DDD4C2] rounded-lg p-3 flex items-center gap-3">
              <img
                src={capturedPreviewUrl}
                alt="آخر لقطة ملتقطة للتحليل"
                className="w-24 h-16 object-cover rounded border border-[#DDD4C2]"
              />
              <div className="flex-1 text-xs text-[#35443C]">
                <p className="font-semibold text-[#0F2E22]">آخر لقطة ملتقطة للتحليل</p>
                <p className="mt-0.5">
                  {sessionStatus === 'active'
                    ? 'تم إرسالها إلى معلّم جذور الحي لمعاينتها وتقديم التوجيه.'
                    : 'ابدأ الجلسة الصوتية لإرسال اللقطات للمعلّم والحصول على تعليق مباشر.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCapturedPreviewUrl(null)}
                aria-label="إزالة معاينة اللقطة"
                className="text-xs text-[#5B6B62] hover:text-[#B91C1C] cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          )}
        </div>

        {/* LEFT PANEL (lg:col-span-5): Live Animated Juthoor Teacher + Voice Controls + Captions + Progress */}
        <div
          data-testid="live-teacher-panel"
          className="lg:col-span-5 space-y-4"
        >
          <div className="hidden lg:block">
            <TeacherAvatar
              state={teacherState}
              audioLevel={audioLevel}
              micStatus={micStatus}
              micInputLevel={micInputLevel}
              compact
              captionText={showCaptions ? lastTeacherUtterance : undefined}
            />
          </div>

          {/* Live Session & Audio Controls */}
          <div className="bg-[#FCFBF8] border border-[#DDD4C2] rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#EFE9DD]">
              <div>
                <p
                  data-testid="live-mic-status"
                  data-mic-status={micStatus}
                  className="text-xs font-semibold text-[#0F2E22]"
                >
                  حالة المايك: {micStatusLabelAr}
                </p>
                <p className="text-[11px] text-[#5B6B62] mt-0.5">{micStatusDetailAr}</p>
              </div>
              <div className="flex items-end gap-0.5 h-4" aria-hidden="true">
                {[0.25, 0.5, 0.85, 0.6, 0.35].map((scale, i) => (
                  <span
                    key={i}
                    className={`w-1 rounded-full transition-all duration-75 ${
                      micStatus === 'listening' ? 'bg-[#15803D]' : 'bg-[#C9C1B0]'
                    }`}
                    style={{
                      height: `${
                        micStatus === 'listening'
                          ? Math.max(4, Math.round(4 + micInputLevel * 12 * scale))
                          : 4
                      }px`,
                    }}
                  />
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {sessionStatus === 'disconnected' || sessionStatus === 'error' ? (
                <button
                  type="button"
                  onClick={() => void handleStartLiveWorkshop()}
                  disabled={!availability.configured && !availability.loading}
                  className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 bg-[#0F2E22] hover:bg-[#184231] disabled:opacity-45 text-[#FCFBF8] text-xs sm:text-sm font-semibold rounded-md cursor-pointer disabled:cursor-not-allowed"
                >
                  <Play className="w-4 h-4 text-[#D8B467]" aria-hidden="true" />
                  <span>بدء جلسة التدريب الحية</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={endSession}
                  className="inline-flex items-center gap-1.5 min-h-[42px] px-4 py-2 bg-[#B91C1C] hover:bg-[#991B1B] text-[#FCFBF8] text-xs sm:text-sm font-semibold rounded-md cursor-pointer"
                >
                  <PhoneOff className="w-4 h-4" aria-hidden="true" />
                  <span>إنهاء الجلسة</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleMicAction}
                aria-pressed={micMuted}
                className={`inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-md border text-xs font-medium cursor-pointer ${
                  micStatus === 'listening'
                    ? 'bg-[#15803D] border-[#15803D] text-[#FCFBF8]'
                    : micStatus === 'error'
                      ? 'bg-[#FEF2F2] border-[#EF4444]/60 text-[#991B1B]'
                      : 'border-[#DDD4C2] bg-[#F9F6F0] text-[#0F2E22]'
                }`}
              >
                {micStatus === 'muted' || micStatus === 'error' ? (
                  <MicOff className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Mic className="w-4 h-4" aria-hidden="true" />
                )}
                <span>
                  {micStatus === 'listening'
                    ? 'كتم المايك'
                    : micStatus === 'muted'
                      ? 'إلغاء كتم المايك'
                      : micStatus === 'error'
                        ? 'إعادة تفعيل المايك'
                        : 'تفعيل المايك والتحدث'}
                </span>
              </button>

              <button
                type="button"
                onClick={toggleTeacherMute}
                aria-pressed={teacherMuted}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-md border border-[#DDD4C2] bg-[#F9F6F0] text-xs font-medium text-[#0F2E22] cursor-pointer"
              >
                {teacherMuted ? (
                  <VolumeX className="w-4 h-4 text-[#B91C1C]" aria-hidden="true" />
                ) : (
                  <Volume2 className="w-4 h-4 text-[#966D28]" aria-hidden="true" />
                )}
                <span>{teacherMuted ? 'تفعيل المعلّم' : 'كتم المعلّم'}</span>
              </button>
            </div>

            <div className="pt-2.5 border-t border-[#EFE9DD] flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={repeatLastExplanation}
                  disabled={!lastTeacherUtterance}
                  className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded border border-[#DDD4C2] text-xs font-medium text-[#0F2E22] hover:bg-[#EFE9DD] disabled:opacity-40 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>إعادة الشرح</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowCaptions((p) => !p)}
                  aria-pressed={showCaptions}
                  className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded border border-[#DDD4C2] text-xs font-medium text-[#0F2E22] hover:bg-[#EFE9DD] cursor-pointer"
                >
                  <Captions className="w-3.5 h-3.5 text-[#966D28]" aria-hidden="true" />
                  <span>{showCaptions ? 'إخفاء النص' : 'إظهار النص'}</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setSaveConfirmOpen(true)}
                className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 py-1.5 rounded bg-[#B88A3B] hover:bg-[#966D28] text-[#FCFBF8] text-xs font-semibold cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" aria-hidden="true" />
                <span>حفظ تقدم الجلسة</span>
              </button>
            </div>

            {/* Consent confirmation for saving progress */}
            {saveConfirmOpen && (
              <div className="rounded-md border border-[#B88A3B] bg-[#F9F6F0] p-3 text-xs space-y-2">
                <p className="font-semibold text-[#0F2E22]">
                  تأكيد حفظ تقدم الجلسة في متصفحك لحرفة «{activeCraft.name}»؟
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleConfirmSaveProgress}
                    className="px-3 py-1.5 bg-[#0F2E22] text-white rounded font-semibold cursor-pointer"
                  >
                    نعم، احفظ التقدم
                  </button>
                  <button
                    type="button"
                    onClick={() => setSaveConfirmOpen(false)}
                    className="px-3 py-1.5 border border-[#DDD4C2] rounded text-[#35443C] cursor-pointer"
                  >
                    إلغاء
                  </button>
                </div>
              </div>
            )}

            {savedNotice && (
              <p className="flex items-center gap-1.5 text-xs font-semibold text-[#15803D]">
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                <span>تم حفظ تقدم الجلسة في سجل متصفحك بنجاح.</span>
              </p>
            )}
          </div>

          {/* Captions & Step Instruction Card */}
          <div className="bg-[#FCFBF8] border border-[#DDD4C2] rounded-xl p-4 space-y-3">
            <h2 className="font-heritage text-xl font-bold text-[#0F2E22]">
              الخطوة الحالية: {activeStep?.title}
            </h2>
            <p className="text-xs sm:text-sm text-[#35443C] leading-relaxed">
              {activeStep?.instruction}
            </p>
            {showCaptions && transcripts.length > 0 && (
              <div className="pt-3 border-t border-[#EFE9DD] max-h-36 overflow-y-auto space-y-1.5 text-xs">
                {transcripts.slice(-4).map((t) => (
                  <p key={t.id} className="text-[#35443C]">
                    <strong className="text-[#0F2E22]">
                      {t.role === 'user' ? 'أنت:' : 'المعلّم:'}
                    </strong>{' '}
                    {t.text}
                  </p>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
