import { useState } from 'react';
import { ChevronDown, ChevronUp, MessageSquareText, Mic, MicOff, Minimize2, Sparkles } from 'lucide-react';
import { getCraftById } from '../data/crafts';
import { useJuthoorLiveSession } from '../live/useJuthoorLiveSession';
import type { AppSection } from '../types/heritage';
import { TeacherAvatar } from './TeacherAvatar';
import { TeacherSidePanel } from './TeacherSidePanel';

interface PersistentTeacherCompanionProps {
  activeSection: AppSection;
  activeCraftId: string;
  is3DWorkshopActive: boolean;
  onOpenTutorView: () => void;
}

const SECTION_CONTEXT_TIPS: Record<AppSection, { title: string; message: string }> = {
  home: {
    title: 'مرحباً بك في جُذور الأحساء',
    message:
      '«يا هلا والله! حيّاك الله في جذور، وش ودّك تتعلم اليوم؟» اختر حرفة من المكتبة أو ادخل إحدى الورش ثلاثية الأبعاد.',
  },
  library: {
    title: 'تصفّح مكتبة الحرف الأحسائية',
    message:
      'يمكنك البحث باسم الحرفة أو تصفية ٣٢ حرفة وتخصصاً عبر الفئات الخمس، وسأرافقك داخل كل درس وورشة.',
  },
  'craft-detail': {
    title: 'إرشاد الدرس التفاعلي',
    message:
      'أنا بجانبك أثناء متابعة الدرس لشرح المصطلحات الحساوية أو الإجابة عن أي خطوة.',
  },
  'workshops-3d': {
    title: 'اختيار الورشة ثلاثية الأبعاد',
    message:
      'اختر ورشة الخوص أو البشت أو الفخار أو النجارة، وسأرشدك خطوة بخطوة في العرض العملي.',
  },
  'ai-tutor': {
    title: 'جلسة معلّم جذور الحية',
    message: 'أنا معك الآن في جلسة الحوار المباشر.',
  },
  'live-workshop': {
    title: 'الورشة المباشرة بالكاميرا',
    message: 'افتح الكاميرا لأشاهد يديك وأقدّم لك التوجيه المباشر.',
  },
  'business-opportunities': {
    title: 'إرشاد الفرص التجارية والطلبات',
    message:
      'أساعدك هنا في فهم دليل الحرفيين، تعبئة طلب منتج مخصص أو فرصة توريد، ومقارنة العروض؛ دون إبرام عقود قانونية أو معالجة مدفوعات.',
  },
};

export function PersistentTeacherCompanion({
  activeSection,
  activeCraftId,
  is3DWorkshopActive,
  onOpenTutorView,
}: PersistentTeacherCompanionProps) {
  const {
    teacherState,
    audioLevel,
    micPermission,
    micActive,
    micInputLevel,
    micStatus,
    micStatusLabelAr,
    lastTeacherUtterance,
    activateVoiceAndListen,
    toggleMicMute,
  } = useJuthoorLiveSession();

  const [desktopMinimized, setDesktopMinimized] = useState(false);
  const [mobileExpanded, setMobileExpanded] = useState(false);

  // Full dedicated views already render TeacherAvatar prominently
  if (activeSection === 'ai-tutor' || activeSection === 'live-workshop') {
    return null;
  }

  // Inline side panels handle desktop on CraftDetail and active 3D workshops
  const hasInlineDesktopPanel =
    activeSection === 'craft-detail' || (activeSection === 'workshops-3d' && is3DWorkshopActive);

  const craft = getCraftById(activeCraftId);
  const tip = SECTION_CONTEXT_TIPS[activeSection];
  const contextLine =
    activeSection === 'craft-detail' && craft
      ? `الحرفة الحالية: ${craft.name}`
      : tip.title;

  const resolvedTutorCraftId =
    activeSection === 'business-opportunities' ? 'business-opportunities' : activeCraftId;

  const handleQuickMic = () => {
    if (micPermission === 'granted' && micActive) {
      toggleMicMute();
    } else {
      void activateVoiceAndListen({
        craftId: resolvedTutorCraftId,
        mode: 'tutor',
      });
    }
  };

  return (
    <>
      {/* DESKTOP: Sticky Visible Right-Side Companion Rail for Home / Library / 3D Hub */}
      {!hasInlineDesktopPanel && (
        <div
          data-testid="persistent-desktop-teacher"
          className="hidden lg:block shrink-0"
        >
          {desktopMinimized ? (
            <div className="sticky top-20 flex flex-col items-center gap-2 bg-[#0F2E22] text-[#FCFBF8] border border-[#184231] rounded-xl p-2.5 w-[74px]">
              <button
                type="button"
                onClick={() => setDesktopMinimized(false)}
                aria-label="إظهار لوحة معلّم جذور"
                className="w-14 cursor-pointer"
              >
                <TeacherAvatar
                  state={teacherState}
                  audioLevel={audioLevel}
                  micStatus={micStatus}
                  micInputLevel={micInputLevel}
                  mini
                />
              </button>
              <button
                type="button"
                onClick={() => setDesktopMinimized(false)}
                className="text-[10px] font-semibold text-[#D8B467] hover:text-white cursor-pointer text-center leading-tight"
              >
                افتح المعلّم
              </button>
            </div>
          ) : (
            <div className="sticky top-20 w-[296px] xl:w-[310px] space-y-2">
              <div className="flex items-center justify-between px-1">
                <span className="text-[11px] font-medium text-[#5B6B62]">المعلّم متاح دائماً</span>
                <button
                  type="button"
                  onClick={() => setDesktopMinimized(true)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0F2E22] hover:text-[#966D28] cursor-pointer"
                >
                  <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>تصغير المعلّم</span>
                </button>
              </div>
              <TeacherSidePanel
                title="معلّم جذور الأحسائي"
                contextSubtitle={contextLine}
                guidanceText={
                  lastTeacherUtterance !== '«يا هلا والله! حيّاك الله في جذور، وش ودّك تتعلم اليوم؟»'
                    ? lastTeacherUtterance
                    : tip.message
                }
                onOpenFullTutor={onOpenTutorView}
                extraActions={
                  <button
                    type="button"
                    onClick={() => {
                      void activateVoiceAndListen({ mode: 'tutor', craftId: resolvedTutorCraftId });
                      onOpenTutorView();
                    }}
                    className="w-full inline-flex items-center justify-center gap-2 min-h-[36px] px-3 py-1.5 bg-[#EFE9DD] hover:bg-[#DDD4C2] text-[#0F2E22] text-xs font-semibold rounded-md cursor-pointer transition-colors"
                  >
                    <MessageSquareText className="w-3.5 h-3.5 text-[#966D28]" aria-hidden="true" />
                    <span>افتح جلسة الحوار الكاملة</span>
                  </button>
                }
              />
            </div>
          )}
        </div>
      )}

      {/* MOBILE: Floating Picture-in-Picture (PiP) Bar + Expandable Panel */}
      <div
        data-testid="persistent-mobile-teacher-pip"
        className="lg:hidden fixed bottom-3 right-3 left-3 z-40"
      >
        {mobileExpanded ? (
          <div className="bg-[#FCFBF8] border-2 border-[#B88A3B] rounded-xl shadow-2xl p-3 max-h-[80vh] overflow-y-auto space-y-3">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#EFE9DD]">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#B88A3B]" aria-hidden="true" />
                <span className="font-heritage text-lg font-bold text-[#0F2E22]">
                  معلّم جذور المرافق
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileExpanded(false)}
                aria-label="تصغير نافذة معلّم جذور"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#EFE9DD] text-xs font-semibold text-[#0F2E22] cursor-pointer"
              >
                <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                <span>تصغير</span>
              </button>
            </div>

            <TeacherSidePanel
              title="إرشاد فوري"
              contextSubtitle={contextLine}
              guidanceText={tip.message}
              onOpenFullTutor={() => {
                setMobileExpanded(false);
                onOpenTutorView();
              }}
            />
          </div>
        ) : (
          <div className="bg-[#0F2E22] border border-[#D8B467]/60 text-[#FCFBF8] rounded-xl shadow-xl p-2 flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileExpanded(true)}
              aria-label="توسيع لوحة معلّم جذور"
              className="w-15 shrink-0 cursor-pointer"
            >
              <TeacherAvatar
                state={teacherState}
                audioLevel={audioLevel}
                micStatus={micStatus}
                micInputLevel={micInputLevel}
                mini
              />
            </button>

            <button
              type="button"
              onClick={() => setMobileExpanded(true)}
              className="flex-1 min-w-0 text-right cursor-pointer"
            >
              <p className="text-[11px] font-semibold text-[#D8B467] flex items-center gap-1">
                <span>معلّم جذور · {micStatusLabelAr}</span>
              </p>
              <p className="text-xs text-[#F9F6F0] line-clamp-1 mt-0.5">{tip.message}</p>
            </button>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleQuickMic}
                aria-label="التحكم في ميكروفون المعلّم"
                className={`w-10 h-10 rounded-lg inline-flex items-center justify-center cursor-pointer ${
                  micStatus === 'listening'
                    ? 'bg-[#15803D] text-white'
                    : micStatus === 'error'
                      ? 'bg-[#B91C1C] text-white'
                      : 'bg-[#B88A3B] text-[#081C15]'
                }`}
              >
                {micStatus === 'muted' || micStatus === 'error' ? (
                  <MicOff className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Mic className="w-4 h-4" aria-hidden="true" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setMobileExpanded(true)}
                aria-label="فتح تفاصيل المعلّم"
                className="w-9 h-10 rounded-lg bg-[#184231] text-[#FCFBF8] inline-flex items-center justify-center cursor-pointer"
              >
                <ChevronUp className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
