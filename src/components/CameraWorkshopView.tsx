import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  CameraOff,
  Download,
  Image as ImageIcon,
  Info,
  RefreshCw,
  Trash2,
  Upload,
} from 'lucide-react';
import { CRAFTS_CATALOG } from '../data/crafts';
import {
  activeVisionAnalyzer,
  type CapturedCraftFrame,
  type VisionAssessmentResponse,
} from '../vision/assessmentPipeline';

type CameraPermissionState = 'idle' | 'requesting' | 'active' | 'denied' | 'unavailable' | 'error';

export function CameraWorkshopView() {
  const [cameraState, setCameraState] = useState<CameraPermissionState>('idle');
  const [cameraErrorDetail, setCameraErrorDetail] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [selectedCraftId, setSelectedCraftId] = useState<string>('saf-al-khous');
  const [capturedFrames, setCapturedFrames] = useState<CapturedCraftFrame[]>([]);
  const [activeInspection, setActiveInspection] = useState<VisionAssessmentResponse | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const readiness = activeVisionAnalyzer.getReadiness();

  const stopCameraStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  };

  useEffect(() => {
    return () => {
      stopCameraStream();
    };
  }, []);

  const startCamera = async (requestedFacing: 'environment' | 'user' = facingMode) => {
    stopCameraStream();
    setCameraErrorDetail(null);

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function'
    ) {
      setCameraState('unavailable');
      setCameraErrorDetail(
        'متصفحك الحالي أو بيئة العرض لا تدعم واجهة الكاميرا المباشرة (MediaDevices). يمكنك رفع صورة من جهازك أدناه لاختبار مسار الالتقاط.',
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
    } catch (err: unknown) {
      const name = err instanceof Error ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setCameraState('denied');
        setCameraErrorDetail(
          'تم رفض إذن الوصول إلى الكاميرا. يمكنك تفعيل الإذن من إعدادات المتصفح ثم المحاولة مجدداً، أو رفع صورة من جهازك.',
        );
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        setCameraState('unavailable');
        setCameraErrorDetail(
          'لم يتم العثور على كاميرا متصلة بهذا الجهاز. يمكنك استخدام خيار «رفع صورة محلية» لتجربة توثيق أعمالك اليدوية.',
        );
      } else {
        setCameraState('error');
        setCameraErrorDetail(
          'تعذّر تشغيل الكاميرا حالياً بسبب انشغالها بتطبيق آخر أو قيود بيئة التشغيل. جرّب إعادة المحاولة أو رفع صورة محلية.',
        );
      }
    }
  };

  const handleStopCamera = () => {
    stopCameraStream();
    setCameraState('idle');
    setCameraErrorDetail(null);
  };

  const handleFlipCamera = () => {
    const next = facingMode === 'environment' ? 'user' : 'environment';
    void startCamera(next);
  };

  const handleCapturePhoto = () => {
    const video = videoRef.current;
    if (!video || cameraState !== 'active') return;

    const width = video.videoWidth || 1280;
    const height = video.videoHeight || 720;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, width, height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);

    const frame: CapturedCraftFrame = {
      id: `cap-${Date.now()}`,
      dataUrl,
      width,
      height,
      mimeType: 'image/jpeg',
      capturedAt: new Date().toLocaleTimeString('ar-SA', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }),
      craftId: selectedCraftId,
      source: 'camera',
    };

    setCapturedFrames((prev) => [frame, ...prev]);
    setActiveInspection(null);
  };

  const handleUploadLocalImage = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;

      const img = new window.Image();
      img.onload = () => {
        const frame: CapturedCraftFrame = {
          id: `up-${Date.now()}`,
          dataUrl,
          width: img.naturalWidth,
          height: img.naturalHeight,
          mimeType: file.type || 'image/jpeg',
          capturedAt: new Date().toLocaleTimeString('ar-SA', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          }),
          craftId: selectedCraftId,
          source: 'upload',
        };
        setCapturedFrames((prev) => [frame, ...prev]);
        setActiveInspection(null);
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
    event.target.value = '';
  };

  const handleInspectReadiness = async (frame: CapturedCraftFrame) => {
    const response = await activeVisionAnalyzer.inspectCapturedFrame(frame);
    setActiveInspection(response);
  };

  const handleDownloadFrame = (frame: CapturedCraftFrame) => {
    const link = document.createElement('a');
    link.href = frame.dataUrl;
    link.download = `juthoor-${frame.craftId}-${frame.id}.jpg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleDeleteFrame = (id: string) => {
    setCapturedFrames((prev) => prev.filter((f) => f.id !== id));
    if (activeInspection?.frameId === id) {
      setActiveInspection(null);
    }
  };

  return (
    <section className="max-w-[1280px] mx-auto px-5 sm:px-8 py-10 pb-20">
      {/* Header */}
      <div className="pb-6 border-b border-[#DDD4C2] flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#966D28] mb-2.5">
            ورشة الكاميرا · التقاط حي وتجهيز معماري للرؤية الحاسوبية
          </p>
          <h1 className="font-heritage text-3xl sm:text-5xl font-bold text-[#0F2E22]">
            ورشة الكاميرا وتوثيق التطبيق
          </h1>
          <p className="mt-3 text-sm sm:text-base text-[#35443C] max-w-2xl leading-relaxed">
            التقط صوراً واضحة لأعمالك اليدوية عبر كاميرا جهازك مع إدارة حقيقية للأذونات. هذا المسار
            مهيّأ معمارياً لدمج تتبع اليد عبر MediaPipe والتقييم البصري التلقائي في المرحلة القادمة.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <label htmlFor="camera-craft-select" className="text-xs font-medium text-[#5B6B62]">
            الحرفة المصوَّرة:
          </label>
          <select
            id="camera-craft-select"
            value={selectedCraftId}
            onChange={(e) => setSelectedCraftId(e.target.value)}
            className="min-h-[40px] bg-[#FCFBF8] border border-[#DDD4C2] rounded-md px-3 py-1.5 text-sm text-[#0F2E22] cursor-pointer"
          >
            {CRAFTS_CATALOG.map((craft) => (
              <option key={craft.id} value={craft.id}>
                {craft.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main Two-Column Workshop Grid */}
      <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Live Camera Preview & Controls */}
        <div className="lg:col-span-7 space-y-4">
          <div
            data-testid="camera-preview-stage"
            data-camera-state={cameraState}
            className="relative aspect-[16/10] bg-[#081C15] rounded-xl overflow-hidden border border-[#184231] flex items-center justify-center"
          >
            <video
              ref={videoRef}
              playsInline
              muted
              className={`w-full h-full object-cover ${cameraState === 'active' ? 'block' : 'hidden'}`}
            />

            {/* Framing Guide Overlay when camera is live */}
            {cameraState === 'active' && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-6 border border-dashed border-[#D8B467]/70 rounded-lg"
              >
                <span className="absolute top-2 right-3 text-[11px] bg-[#081C15]/80 text-[#F9F6F0] px-2 py-0.5 rounded">
                  ضع القطعة الحرفية داخل الإطار تحت إضاءة واضحة
                </span>
              </div>
            )}

            {/* Idle / Requesting / Denied / Unavailable States */}
            {cameraState !== 'active' && (
              <div className="p-6 sm:p-8 text-center max-w-md text-[#FCFBF8]">
                <div className="w-12 h-12 mx-auto rounded-lg bg-[#184231] border border-[#D8B467]/40 flex items-center justify-center mb-4">
                  {cameraState === 'denied' || cameraState === 'unavailable' || cameraState === 'error' ? (
                    <CameraOff className="w-6 h-6 text-[#D8B467]" aria-hidden="true" />
                  ) : (
                    <Camera className="w-6 h-6 text-[#D8B467]" aria-hidden="true" />
                  )}
                </div>

                <h2 className="font-heritage text-2xl font-bold">
                  {cameraState === 'idle' && 'معاينة الكاميرا جاهزة للتشغيل'}
                  {cameraState === 'requesting' && 'بانتظار موافقة المتصفح على إذن الكاميرا...'}
                  {cameraState === 'denied' && 'تم رفض إذن الكاميرا'}
                  {cameraState === 'unavailable' && 'لا تتوفر كاميرا متصلة'}
                  {cameraState === 'error' && 'تعذّر تشغيل الكاميرا'}
                </h2>

                <p className="mt-2 text-xs sm:text-sm text-[#DDD4C2] leading-relaxed">
                  {cameraErrorDetail ||
                    'اضغط «تشغيل الكاميرا» لطلب الإذن من المتصفح وعرض البث المباشر. لا يتم رفع أي صورة تلقائياً خارج جهازك.'}
                </p>
              </div>
            )}
          </div>

          {/* Primary Camera Controls */}
          <div className="flex flex-wrap items-center gap-3">
            {cameraState !== 'active' ? (
              <button
                type="button"
                onClick={() => void startCamera(facingMode)}
                disabled={cameraState === 'requesting'}
                className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 bg-[#0F2E22] hover:bg-[#184231] disabled:opacity-50 text-[#FCFBF8] text-sm font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Camera className="w-4 h-4 text-[#D8B467]" aria-hidden="true" />
                <span>{cameraState === 'requesting' ? 'جارٍ طلب الإذن...' : 'تشغيل الكاميرا'}</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleCapturePhoto}
                  className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 bg-[#B88A3B] hover:bg-[#966D28] text-[#FCFBF8] text-sm font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Camera className="w-4 h-4" aria-hidden="true" />
                  <span>التقاط صورة</span>
                </button>

                <button
                  type="button"
                  onClick={handleFlipCamera}
                  className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 bg-[#FCFBF8] hover:bg-[#EFE9DD] border border-[#DDD4C2] text-[#0F2E22] text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" aria-hidden="true" />
                  <span>تبديل العدسة</span>
                </button>

                <button
                  type="button"
                  onClick={handleStopCamera}
                  className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 bg-[#FCFBF8] hover:bg-[#FEF2F2] border border-[#DDD4C2] text-[#991B1B] text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <CameraOff className="w-4 h-4" aria-hidden="true" />
                  <span>إيقاف الكاميرا</span>
                </button>
              </>
            )}

            {/* Honest Local Upload Option for devices without a webcam */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleUploadLocalImage}
              className="hidden"
              id="camera-local-upload"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 bg-[#FCFBF8] hover:bg-[#EFE9DD] border border-[#DDD4C2] text-[#0F2E22] text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Upload className="w-4 h-4 text-[#B88A3B]" aria-hidden="true" />
              <span>رفع صورة محلية للتجربة</span>
            </button>
          </div>
        </div>

        {/* Phase-2 Vision Architecture Transparency Panel */}
        <aside className="lg:col-span-5 bg-[#FCFBF8] border border-[#DDD4C2] rounded-lg p-6 space-y-5">
          <div>
            <p className="text-xs font-medium text-[#966D28]">الربط المعياري للمرحلة القادمة</p>
            <h2 className="font-heritage text-2xl font-bold text-[#0F2E22] mt-1">
              جاهزية MediaPipe والتقييم البصري
            </h2>
            <p className="mt-2 text-sm text-[#35443C] leading-relaxed">
              صُممت هذه الورشة بواجهة برمجية معزولة لتسهيل دمج تتبع اليدين وتقييم دقة الغرز والنسج
              لاحقاً دون إعادة بناء التطبيق.
            </p>
          </div>

          <dl className="divide-y divide-[#EFE9DD] text-xs sm:text-sm">
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-[#5B6B62]">إدارة أذونات الكاميرا والالتقاط</dt>
              <dd className="font-semibold text-[#15803D]">
                {readiness.cameraCaptureOperational ? 'مفعّلة الآن' : 'غير متاحة'}
              </dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-[#5B6B62]">تتبع اليدين (MediaPipe)</dt>
              <dd className="font-medium text-[#78350F]">مخطط للمرحلة الثانية</dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-[#5B6B62]">نموذج تقييم جودة الحرفة</dt>
              <dd className="font-medium text-[#78350F]">مخطط للمرحلة الثانية</dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-[#5B6B62]">نقطة التكامل البرمجية</dt>
              <dd className="font-mono text-xs text-[#0F2E22]" dir="ltr">
                CraftVisionAnalyzer
              </dd>
            </div>
          </dl>

          <div className="bg-[#F9F6F0] border border-[#DDD4C2] rounded-md p-4 text-xs text-[#35443C] flex items-start gap-2.5 leading-relaxed">
            <Info className="w-4 h-4 text-[#B88A3B] shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              حرصاً على المصداقية التعليمية، لا يولّد هذا الإصدار درجات تقييم وهمية للصور الملتقطة.
              تُحفظ اللقطات محلياً في جلستك فقط ويمكنك تنزيلها أو اختبار تمريرها لواجهة الربط أدناه.
            </span>
          </div>

          {activeInspection && (
            <div
              role="status"
              data-testid="vision-pipeline-response"
              className="bg-[#FEF3C7] border border-[#D97706]/50 text-[#78350F] rounded-md p-4 text-xs sm:text-sm space-y-2"
            >
              <div className="flex items-center gap-2 font-semibold">
                <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>استجابة واجهة التكامل ({activeInspection.phase})</span>
              </div>
              <p className="leading-relaxed">{activeInspection.messageAr}</p>
              <p className="font-mono text-xs tabular-nums">
                الأبعاد الموثقة: {activeInspection.verifiedMetadata.width} ×{' '}
                {activeInspection.verifiedMetadata.height} px · {activeInspection.verifiedMetadata.mimeType}
              </p>
            </div>
          )}
        </aside>
      </div>

      {/* Captured Images Gallery */}
      <div className="mt-12 pt-8 border-t border-[#DDD4C2]">
        <div className="flex items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="font-heritage text-2xl sm:text-3xl font-bold text-[#0F2E22]">
              الصور الملتقطة في هذه الجلسة
            </h2>
            <p className="text-xs sm:text-sm text-[#5B6B62] mt-1">
              يمكنك تنزيل أي لقطة أو التحقق من جاهزية تمريرها إلى وحدة التحليل البصري.
            </p>
          </div>
          <span className="text-xs sm:text-sm text-[#5B6B62] tabular-nums">
            العدد: <strong className="text-[#0F2E22]">{capturedFrames.length}</strong>
          </span>
        </div>

        {capturedFrames.length === 0 ? (
          <div className="bg-[#FCFBF8] border border-[#DDD4C2] rounded-lg p-8 text-center text-sm text-[#5B6B62]">
            <ImageIcon className="w-7 h-7 text-[#B88A3B] mx-auto mb-2.5" aria-hidden="true" />
            <p>لم تُلتقط أي صور بعد. شغّل الكاميرا واضغط «التقاط صورة» أو ارفع صورة محلية للتجربة.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {capturedFrames.map((frame) => {
              const craftName =
                CRAFTS_CATALOG.find((c) => c.id === frame.craftId)?.name ?? frame.craftId;
              return (
                <article
                  key={frame.id}
                  className="bg-[#FCFBF8] border border-[#DDD4C2] rounded-lg overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    <div className="aspect-[16/10] bg-[#081C15]">
                      <img
                        src={frame.dataUrl}
                        alt={`لقطة عمل يدوي لحرفة ${craftName}`}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="p-4 text-xs text-[#5B6B62] space-y-1">
                      <p className="text-sm font-semibold text-[#0F2E22]">{craftName}</p>
                      <p className="tabular-nums">
                        {frame.width} × {frame.height} px · {frame.capturedAt} ·{' '}
                        {frame.source === 'camera' ? 'التقاط كاميرا' : 'صورة محلية'}
                      </p>
                    </div>
                  </div>

                  <div className="px-4 py-3 bg-[#F9F6F0] border-t border-[#EFE9DD] flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => void handleInspectReadiness(frame)}
                      className="text-xs font-semibold text-[#0F2E22] hover:text-[#966D28] transition-colors cursor-pointer min-h-[36px]"
                    >
                      فحص جاهزية المرحلة القادمة
                    </button>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleDownloadFrame(frame)}
                        aria-label={`تنزيل صورة ${craftName}`}
                        className="w-9 h-9 inline-flex items-center justify-center rounded-md border border-[#DDD4C2] bg-[#FCFBF8] hover:bg-[#EFE9DD] text-[#0F2E22] cursor-pointer"
                      >
                        <Download className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteFrame(frame.id)}
                        aria-label={`حذف صورة ${craftName}`}
                        className="w-9 h-9 inline-flex items-center justify-center rounded-md border border-[#DDD4C2] bg-[#FCFBF8] hover:bg-[#FEF2F2] text-[#991B1B] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
