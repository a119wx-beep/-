import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Box,
  Camera,
  Captions,
  Mic,
  MicOff,
  PhoneOff,
  Play,
  RefreshCw,
  RotateCcw,
  Send,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CRAFTS_CATALOG, getCraftById } from '../data/crafts';
import { useJuthoorLiveSession } from '../live/useJuthoorLiveSession';
import type { Workshop3DId } from '../types/heritage';
import { TeacherAvatar } from './TeacherAvatar';

interface AiTutorViewProps {
  initialCraftContext?: string;
  onOpenLiveWorkshop?: (craftId: string) => void;
  onOpen3DWorkshop?: (workshopId: Workshop3DId) => void;
}

const STARTER_PROMPTS: { label: string; craftId: string }[] = [
  {
    label: 'اشرح لي قاعدة فوق وتحت السداة في سف الخوص',
    craftId: 'saf-al-khous',
  },
  {
    label: 'ما الفرق بين الهيلة والبروج في البشت الحساوي؟',
    craftId: 'bisht-hasawi',
  },
  {
    label: 'كيف يُعدّ الطين في دوغة جبل القارة؟',
    craftId: 'pottery-alahsa',
  },
  {
    label: 'ما دور المسحاج ومسامير أبو قبة في النجارة الحساوية؟',
    craftId: 'carpentry-hasawi',
  },
  {
    label: 'كيف أكتب مواصفات طلب توريد ناجح في قسم الفرص التجارية؟',
    craftId: 'business-opportunities',
  },
];

export function AiTutorView({
  initialCraftContext = 'saf-al-khous',
  onOpenLiveWorkshop,
  onOpen3DWorkshop,
}: AiTutorViewProps) {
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
    activeContext,
    startSession,
    endSession,
    toggleMicMute,
    toggleTeacherMute,
    activateVoiceAndListen,
    updateContext,
    sendTextTurn,
    repeatLastExplanation,
  } = useJuthoorLiveSession();

  const [selectedCraftId, setSelectedCraftId] = useState(
    initialCraftContext === 'general' ? 'saf-al-khous' : initialCraftContext,
  );
  const [showCaptions, setShowCaptions] = useState(true);
  const [textInput, setTextInput] = useState('');
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);
  const autoStartedRef = useRef(false);

  useEffect(() => {
    const resolved = initialCraftContext === 'general' ? 'saf-al-khous' : initialCraftContext;
    setSelectedCraftId(resolved);
    updateContext({ mode: 'tutor', craftId: resolved });
  }, [initialCraftContext, updateContext]);

  useEffect(() => {
    if (!autoStartedRef.current && availability.configured && sessionStatus === 'disconnected') {
      autoStartedRef.current = true;
      void (async () => {
        let canAutoMic = false;
        try {
          if (navigator.permissions?.query) {
            const status = await navigator.permissions.query({
              name: 'microphone' as PermissionName,
            });
            canAutoMic = status.state === 'granted';
          }
        } catch {
          canAutoMic = false;
        }
        await startSession({
          mode: 'tutor',
          craftId: selectedCraftId,
          enableMic: canAutoMic,
          quietMicErrors: true,
        });
      })();
    }
  }, [availability.configured, sessionStatus, selectedCraftId, startSession]);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [transcripts]);

  const activeCraft = getCraftById(selectedCraftId) ?? CRAFTS_CATALOG[0];

  const handleStartLiveCall = () => {
    void startSession({
      mode: 'tutor',
      craftId: selectedCraftId,
      enableMic: true,
    });
  };

  const handleMicAction = () => {
    if (micPermission === 'granted' && micActive) {
      toggleMicMute();
    } else {
      void activateVoiceAndListen({
        mode: 'tutor',
        craftId: selectedCraftId,
      });
    }
  };

  const handleCraftSwitch = (craftId: string) => {
    setSelectedCraftId(craftId);
    updateContext({ mode: 'tutor', craftId });
  };

  const handleStarterPrompt = (prompt: { label: string; craftId: string }) => {
    setSelectedCraftId(prompt.craftId);
    updateContext({ mode: 'tutor', craftId: prompt.craftId });
    void sendTextTurn(prompt.label);
  };

  const handleTextSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!textInput.trim()) return;
    const msg = textInput.trim();
    setTextInput('');
    void sendTextTurn(msg);
  };

  const micPillStyles = {
    listening: 'bg-[#E8EFEA] border-[#15803D]/40 text-[#14532D]',
    speaking: 'bg-[#F9F1DF] border-[#B88A3B]/50 text-[#75531C]',
    muted: 'bg-[#EFE9DD] border-[#DDD4C2] text-[#35443C]',
    error: 'bg-[#FEF2F2] border-[#EF4444]/50 text-[#991B1B]',
    ready: 'bg-[#F9F6F0] border-[#DDD4C2] text-[#35443C]',
  }[micStatus];

  return (
    <section className="max-w-[1240px] mx-auto px-5 sm:px-8 py-8 sm:py-12 pb-20">
      {/* Header */}
      <div className="pb-6 border-b border-[#DDD4C2] flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#966D28] mb-2">
            المعلّم الصوتي التفاعلي · Gemini Live API ({availability.liveModel})
          </p>
          <h1 className="font-heritage text-3xl sm:text-5xl font-bold text-[#0F2E22]">
            معلّم جذور الحساوي
          </h1>
          <p className="mt-2.5 text-sm sm:text-base text-[#35443C] max-w-2xl leading-relaxed">
            «يا هلا والله! حيّاك الله في جذور، وش ودّك تتعلم اليوم؟» — حاور المعلّم صوتياً مع تفاعل
            بصري حي ونصوص مساعدة للمصطلحات الحساوية.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {onOpenLiveWorkshop && (
            <button
              type="button"
              onClick={() => onOpenLiveWorkshop(activeCraft.id)}
              className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 bg-[#0F2E22] hover:bg-[#184231] text-[#FCFBF8] text-xs sm:text-sm font-semibold rounded-md transition-colors cursor-pointer"
            >
              <Camera className="w-4 h-4 text-[#D8B467]" aria-hidden="true" />
              <span>انتقل للورشة المباشرة بالكاميرا</span>
            </button>
          )}
          {activeCraft.available3DWorkshopId && onOpen3DWorkshop && (
            <button
              type="button"
              onClick={() => onOpen3DWorkshop(activeCraft.available3DWorkshopId!)}
              className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 border border-[#DDD4C2] hover:bg-[#EFE9DD] text-[#0F2E22] text-xs sm:text-sm font-medium rounded-md transition-colors cursor-pointer"
            >
              <Box className="w-4 h-4 text-[#966D28]" aria-hidden="true" />
              <span>افتح ورشة {activeCraft.name} 3D</span>
            </button>
          )}
        </div>
      </div>

      {/* Availability / Error Notices */}
      {!availability.loading && !availability.configured && (
        <div
          role="status"
          className="mt-5 rounded-lg border border-[#D8B467] bg-[#FCFBF8] p-4 flex items-start gap-3 text-sm text-[#35443C]"
        >
          <AlertCircle className="w-5 h-5 text-[#966D28] shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p className="font-semibold text-[#0F2E22]">خدمة Gemini Live غير مفعّلة في الخادم</p>
            <p className="mt-1">{availability.statusMessage}</p>
          </div>
        </div>
      )}

      {(micErrorMessage || errorMessage) && (
        <div
          role="alert"
          className="mt-5 rounded-lg border border-[#EF4444]/60 bg-[#FEF2F2] p-4 flex flex-wrap items-center justify-between gap-3 text-sm text-[#991B1B]"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{micErrorMessage || errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={handleStartLiveCall}
            className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 py-1.5 bg-[#991B1B] text-white text-xs font-semibold rounded-md cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>إعادة المحاولة</span>
          </button>
        </div>
      )}

      {/* Main Two-Column Video Call & Dialogue Layout */}
      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        {/* Left/Primary Stage: Animated Saudi Teacher & Voice Controls */}
        <div className="lg:col-span-7 space-y-4">
          <TeacherAvatar
            state={teacherState}
            audioLevel={audioLevel}
            micStatus={micStatus}
            micInputLevel={micInputLevel}
            captionText={showCaptions ? lastTeacherUtterance : undefined}
          />

          {/* Honest Microphone State & Energy Strip */}
          <div className="bg-[#FCFBF8] border border-[#DDD4C2] rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#EFE9DD]">
              <div className="flex items-center gap-2.5">
                <span
                  data-testid="tutor-mic-status"
                  data-mic-status={micStatus}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded border text-xs font-semibold ${micPillStyles}`}
                >
                  <span
                    className={`w-2 h-2 rounded-full ${
                      micStatus === 'listening'
                        ? 'bg-[#15803D] animate-pulse'
                        : micStatus === 'speaking'
                          ? 'bg-[#B88A3B] animate-pulse'
                          : micStatus === 'error'
                            ? 'bg-[#DC2626]'
                            : 'bg-[#7A8A80]'
                    }`}
                    aria-hidden="true"
                  />
                  <span>{micStatusLabelAr}</span>
                </span>
                <span className="text-xs text-[#5B6B62]">{micStatusDetailAr}</span>
              </div>

              <div className="flex items-end gap-1 h-4" aria-hidden="true">
                {[0.25, 0.5, 0.85, 0.6, 0.35].map((scale, i) => {
                  const showMicLevel =
                    micStatus === 'listening' ||
                    (micStatus === 'speaking' && micPermission === 'granted' && micActive && !micMuted);
                  return (
                    <span
                      key={i}
                      className={`w-1 rounded-full transition-all duration-75 ${
                        showMicLevel ? 'bg-[#15803D]' : 'bg-[#C9C1B0]'
                      }`}
                      style={{
                        height: `${
                          showMicLevel
                            ? Math.max(4, Math.round(4 + micInputLevel * 12 * scale))
                            : 4
                        }px`,
                      }}
                    />
                  );
                })}
              </div>
            </div>

            {/* Primary Call & Audio Controls Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {sessionStatus === 'disconnected' || sessionStatus === 'error' ? (
                  <button
                    type="button"
                    onClick={handleStartLiveCall}
                    disabled={!availability.configured && !availability.loading}
                    className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 bg-[#0F2E22] hover:bg-[#184231] disabled:opacity-50 text-[#FCFBF8] text-sm font-semibold rounded-md transition-colors cursor-pointer disabled:cursor-not-allowed"
                  >
                    <Play className="w-4 h-4 text-[#D8B467]" aria-hidden="true" />
                    <span>ابدأ الجلسة الصوتية الحية</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={endSession}
                    className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 bg-[#B91C1C] hover:bg-[#991B1B] text-[#FCFBF8] text-sm font-semibold rounded-md transition-colors cursor-pointer"
                  >
                    <PhoneOff className="w-4 h-4" aria-hidden="true" />
                    <span>إنهاء الجلسة</span>
                  </button>
                )}

                <button
                  type="button"
                  data-testid="tutor-mic-toggle"
                  onClick={handleMicAction}
                  className={`inline-flex items-center gap-2 min-h-[42px] px-3.5 py-2 rounded-md border text-xs sm:text-sm font-medium cursor-pointer transition-colors ${
                    micPermission === 'granted' && micActive && !micMuted
                      ? 'bg-[#15803D] border-[#15803D] text-[#FCFBF8]'
                      : micStatus === 'error'
                        ? 'bg-[#FEF2F2] border-[#EF4444]/60 text-[#991B1B]'
                        : 'bg-[#EFE9DD] border-[#DDD4C2] text-[#0F2E22] hover:bg-[#DDD4C2]'
                  }`}
                >
                  {micStatus === 'muted' || micStatus === 'error' ? (
                    <MicOff className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Mic className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>
                    {micPermission === 'granted' && micActive && !micMuted
                      ? 'كتم الميكروفون'
                      : micStatus === 'muted'
                        ? 'إلغاء كتم الميكروفون'
                        : micStatus === 'error'
                          ? 'إعادة تفعيل الميكروفون'
                          : 'تفعيل الميكروفون والتحدث'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={toggleTeacherMute}
                  aria-pressed={teacherMuted}
                  className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-md border border-[#DDD4C2] bg-[#FCFBF8] hover:bg-[#EFE9DD] text-xs sm:text-sm font-medium text-[#0F2E22] cursor-pointer"
                >
                  {teacherMuted ? (
                    <VolumeX className="w-4 h-4 text-[#B91C1C]" aria-hidden="true" />
                  ) : (
                    <Volume2 className="w-4 h-4 text-[#966D28]" aria-hidden="true" />
                  )}
                  <span>{teacherMuted ? 'تشغيل صوت المعلّم' : 'كتم المعلّم'}</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={repeatLastExplanation}
                  disabled={!lastTeacherUtterance}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-md border border-[#DDD4C2] text-xs font-medium text-[#0F2E22] hover:bg-[#EFE9DD] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>أعد الشرح</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowCaptions((p) => !p)}
                  aria-pressed={showCaptions}
                  className={`inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-md border text-xs font-medium cursor-pointer ${
                    showCaptions
                      ? 'bg-[#0F2E22] border-[#0F2E22] text-[#FCFBF8]'
                      : 'bg-[#FCFBF8] border-[#DDD4C2] text-[#35443C]'
                  }`}
                >
                  <Captions className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>النص الفوري</span>
                </button>
              </div>
            </div>
          </div>

          {micPermission === 'denied' && (
            <p className="text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-md px-3.5 py-2.5">
              تم رفض إذن الميكروفون في المتصفح. يمكنك تفعيل الإذن من أيقونة القفل بشريط العنوان أو
              استخدام حقل الإرسال النصي بجانب الجلسة لإرسال أسئلتك وسماع رد المعلّم.
            </p>
          )}
        </div>

        {/* Right Rail: Craft Focus, Live Captions History & Accessible Input */}
        <div className="lg:col-span-5 bg-[#FCFBF8] border border-[#DDD4C2] rounded-xl flex flex-col h-[560px]">
          <div className="p-4 border-b border-[#EFE9DD] space-y-3">
            <label htmlFor="tutor-craft-select" className="block text-xs font-semibold text-[#0F2E22]">
              موضوع الحوار الحالي (
              {selectedCraftId === 'business-opportunities'
                ? 'الفرص التجارية والطلبات'
                : activeContext.craftId === selectedCraftId
                  ? activeCraft.name
                  : ''}
              )
            </label>
            <select
              id="tutor-craft-select"
              value={selectedCraftId}
              onChange={(e) => handleCraftSwitch(e.target.value)}
              className="w-full min-h-[42px] bg-[#F9F6F0] border border-[#DDD4C2] rounded-md px-3 py-2 text-sm text-[#0F2E22]"
            >
              <option value="business-opportunities">
                قسم الفرص التجارية — إرشاد الطلبات ومقارنة العروض
              </option>
              {CRAFTS_CATALOG.map((craft) => (
                <option key={craft.id} value={craft.id}>
                  {craft.name} ({craft.categoryLabel})
                </option>
              ))}
            </select>
          </div>

          {/* Starter Spoken/Text Prompts */}
          <div className="px-4 py-3 border-b border-[#EFE9DD] bg-[#F9F6F0]">
            <p className="text-[11px] font-semibold text-[#75531C] mb-2">أسئلة سريعة للمعلّم:</p>
            <div className="flex flex-wrap gap-1.5">
              {STARTER_PROMPTS.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => handleStarterPrompt(item)}
                  className="text-right text-[11px] px-2.5 py-1.5 rounded bg-[#FCFBF8] border border-[#DDD4C2] hover:border-[#B88A3B] text-[#0F2E22] transition-colors cursor-pointer"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {/* Live Transcript / Captions Log */}
          <div
            data-testid="live-transcript-log"
            className="flex-1 overflow-y-auto p-4 space-y-3"
          >
            {transcripts.map((entry) => (
              <div
                key={entry.id}
                className={`rounded-lg px-3.5 py-2.5 text-xs sm:text-sm leading-relaxed ${
                  entry.role === 'user'
                    ? 'bg-[#0F2E22] text-[#FCFBF8] mr-6'
                    : 'bg-[#EFE9DD] text-[#17221D] ml-6'
                }`}
              >
                <div className="flex items-center justify-between text-[11px] opacity-75 mb-1">
                  <span className="font-semibold">
                    {entry.role === 'user' ? 'أنت' : 'معلّم جذور'}
                  </span>
                  <span>{entry.timestamp}</span>
                </div>
                <p>{entry.text}</p>
              </div>
            ))}

            {micStatus === 'listening' ? (
              <div className="rounded-lg border border-[#15803D]/35 bg-[#E8EFEA] px-3 py-2 text-[11px] text-[#14532D] flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#15803D] animate-pulse shrink-0" />
                <span>الميكروفون مفتوح — تحدّث الآن وسيُكتب كلامك هنا ويرد عليك المعلّم مباشرة.</span>
              </div>
            ) : (
              micStatus === 'ready' &&
              availability.configured && (
                <button
                  type="button"
                  onClick={handleMicAction}
                  className="w-full rounded-lg border border-[#15803D]/40 bg-[#E8EFEA] hover:bg-[#DCE7E0] px-3.5 py-2.5 text-xs font-semibold text-[#14532D] flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <Mic className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>اضغط لتفعيل الميكروفون والتحدث بالصوت مع المعلّم</span>
                </button>
              )
            )}
            <div ref={transcriptEndRef} />
          </div>

          {/* Optional Written Question Bar (for mute/noisy rooms or accessibility) */}
          <form
            onSubmit={handleTextSubmit}
            className="p-3 border-t border-[#DDD4C2] bg-[#F9F6F0] flex items-center gap-2"
          >
            <label htmlFor="tutor-caption-input" className="sr-only">
              أرسل سؤالاً مكتوباً إلى معلّم جذور
            </label>
            <input
              id="tutor-caption-input"
              type="text"
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              placeholder="أو اكتب سؤالك هنا للمعلّم..."
              className="flex-1 min-h-[40px] bg-[#FCFBF8] border border-[#DDD4C2] rounded-md px-3 py-2 text-xs sm:text-sm text-[#17221D]"
            />
            <button
              type="submit"
              disabled={!textInput.trim()}
              aria-label="إرسال الرسالة إلى معلّم جذور"
              className="inline-flex items-center justify-center min-h-[40px] px-4 bg-[#B88A3B] hover:bg-[#966D28] disabled:opacity-40 text-[#FCFBF8] rounded-md text-xs font-semibold cursor-pointer disabled:cursor-not-allowed"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}
