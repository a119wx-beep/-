import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Box, CheckCircle2, Eye, Play, RotateCcw } from 'lucide-react';
import { PalmWeavingWorkshop } from './PalmWeavingWorkshop';
import { HeritageImage } from './HeritageImage';
import { TeacherSidePanel } from './TeacherSidePanel';
import { useJuthoorLiveSession } from '../live/useJuthoorLiveSession';
import type { LearningProgressState, Workshop3DId } from '../types/heritage';
import { BishtEmbroideryWorkshop } from '../workshops/BishtEmbroideryWorkshop';
import { PotteryWheelWorkshop } from '../workshops/PotteryWheelWorkshop';
import { WoodworkingWorkshop } from '../workshops/WoodworkingWorkshop';
import {
  GUIDED_PHASES,
  type GuidedWorkshopCommands,
  type GuidedWorkshopSnapshot,
} from '../workshops/guidedLoop';

interface WorkshopsHubViewProps {
  selectedWorkshop: Workshop3DId | null;
  progress: LearningProgressState;
  onSelectWorkshop: (id: Workshop3DId | null) => void;
  onCompleteWorkshop: (id: Workshop3DId, attempts?: number) => void;
  onOpenCraftDetail: (craftId: string) => void;
}

interface WorkshopCardDef {
  id: Workshop3DId;
  craftId: string;
  code: string;
  title: string;
  subtitle: string;
  description: string;
  imageUrl: string;
  interactionsSummary: string;
}

const WORKSHOPS_CATALOG: WorkshopCardDef[] = [
  {
    id: 'palm-weaving',
    craftId: 'saf-al-khous',
    code: '3D-01',
    title: 'ورشة سف الخوص ثلاثية الأبعاد',
    subtitle: 'تعشيق سعف النخيل (فوق وتحت السداة)',
    description:
      'اسحب وحرّك شرائح الخوص الأربع واقلب اتجاه تعشيقها لتكوين ضفيرة حساوية متماسكة مع كشف فوري للأخطاء.',
    imageUrl: '/src/assets/images/craft_saf_khous_1796510335317.jpg',
    interactionsSummary: 'سحب وإفلات · قلب الاتجاه · كشف التعشيق',
  },
  {
    id: 'bisht-embroidery',
    craftId: 'bisht-hasawi',
    code: '3D-02',
    title: 'ورشة تطريز البشت الحساوي 3D',
    subtitle: 'غرز البريسم والهيلة والمكسر والبروج',
    description:
      'تدرّب على توجيه الإبرة المعدنية واختيار خيط البريسم أو الزري الذهبي بالترتيب الصحيح لبناء حاشية البشت.',
    imageUrl: '/src/assets/images/craft_bisht_hasawi_1796510334090.jpg',
    interactionsSummary: 'اختيار الخيط · موضع الإبرة · مراحل التطريز',
  },
  {
    id: 'pottery-wheel',
    craftId: 'pottery-alahsa',
    code: '3D-03',
    title: 'ورشة الفخار التقليدي على الدولاب 3D',
    subtitle: 'تشكيل الجحلة والبرمة الأحسائية',
    description:
      'شغّل دوران الدولاب وتحكم تفاعلياً في ارتفاع جدار الطين واستدارة البطن وقطر العنق للوصول إلى أبعاد الآنية التراثية.',
    imageUrl: '/src/assets/images/craft_pottery_alahsa_1796510335665.jpg',
    interactionsSummary: 'دوران الدولاب · نحت ديناميكي · مقارنة التطابق',
  },
  {
    id: 'woodworking',
    craftId: 'carpentry-hasawi',
    code: '3D-04',
    title: 'ورشة النجارة التقليدية 3D',
    subtitle: 'المسحاج والفرجار والإزميل ومسامير أبو قبة',
    description:
      'استكشف أدوات النجار الحساوي وطبّقها بالترتيب لتسوية لوح الباب وحفر الوردة الهندسية وترصيع مسامير النحاس.',
    imageUrl: '/src/assets/images/craft_carpentry_hasawi_1796510337859.jpg',
    interactionsSummary: 'استكشاف الأدوات · تسلسل النحت · النتيجة النهائية',
  },
];

export function WorkshopsHubView({
  selectedWorkshop,
  progress,
  onSelectWorkshop,
  onCompleteWorkshop,
  onOpenCraftDetail,
}: WorkshopsHubViewProps) {
  const {
    availability,
    prepareStandbySession,
    ensureMicListeningForDemo,
  } = useJuthoorLiveSession();
  const [guideSnapshot, setGuideSnapshot] = useState<GuidedWorkshopSnapshot | null>(null);
  const commandsRef = useRef<GuidedWorkshopCommands | null>(null);

  const handleGuideSnapshot = useCallback((snapshot: GuidedWorkshopSnapshot) => {
    setGuideSnapshot(snapshot);
  }, []);

  const selectedMeta = selectedWorkshop
    ? WORKSHOPS_CATALOG.find((w) => w.id === selectedWorkshop)
    : undefined;

  useEffect(() => {
    if (selectedMeta && availability.configured) {
      prepareStandbySession({
        mode: 'tutor',
        craftId: selectedMeta.craftId,
        stepTitle: selectedMeta.subtitle,
      });
    }
  }, [availability.configured, prepareStandbySession, selectedMeta]);

  // Active workshop view (only 1 Three.js canvas mounted at a time)
  if (selectedWorkshop) {
    const activeMeta = WORKSHOPS_CATALOG.find((w) => w.id === selectedWorkshop);
    const isCompleted = progress.completedWorkshops3D.includes(selectedWorkshop);
    const activePhase = guideSnapshot?.phase ?? 'explain';

    const handleTriggerDemo = () => {
      void ensureMicListeningForDemo({
        mode: 'tutor',
        craftId: activeMeta?.craftId ?? 'saf-al-khous',
        stepTitle: guideSnapshot?.subtitleAr || activeMeta?.subtitle,
      });
      commandsRef.current?.playDemo();
    };

    const handleTriggerHighlight = () => {
      void ensureMicListeningForDemo({
        mode: 'tutor',
        craftId: activeMeta?.craftId ?? 'saf-al-khous',
        stepTitle: guideSnapshot?.subtitleAr || activeMeta?.subtitle,
      });
      commandsRef.current?.highlightRecommended();
    };

    const handleTriggerReplay = () => {
      void ensureMicListeningForDemo({
        mode: 'tutor',
        craftId: activeMeta?.craftId ?? 'saf-al-khous',
        stepTitle: guideSnapshot?.subtitleAr || activeMeta?.subtitle,
      });
      commandsRef.current?.replayExplanation();
    };

    return (
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6 sm:py-8 pb-16">
        {/* Workshop Navigation & Quick Switcher Strip */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6 pb-4 border-b border-[#DDD4C2]">
          <button
            type="button"
            onClick={() => onSelectWorkshop(null)}
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#0F2E22] hover:text-[#966D28] transition-colors cursor-pointer min-h-[40px]"
          >
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
            <span>العودة إلى قائمة الورش ثلاثية الأبعاد (٤)</span>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            {WORKSHOPS_CATALOG.map((w) => (
              <button
                key={w.id}
                type="button"
                onClick={() => onSelectWorkshop(w.id)}
                aria-pressed={w.id === selectedWorkshop}
                className={`min-h-[36px] px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  w.id === selectedWorkshop
                    ? 'bg-[#0F2E22] text-[#FCFBF8]'
                    : 'bg-[#EFE9DD] text-[#35443C] hover:bg-[#DDD4C2]'
                }`}
              >
                {w.code} · {w.title.replace(' 3D', '').replace('ورشة ', '')}
              </button>
            ))}

            {activeMeta && (
              <button
                type="button"
                onClick={() => onOpenCraftDetail(activeMeta.craftId)}
                className="min-h-[36px] px-3 py-1.5 rounded-md text-xs font-medium border border-[#DDD4C2] text-[#0F2E22] hover:bg-[#EFE9DD] cursor-pointer"
              >
                درس الحرفة النظري
              </button>
            )}
          </div>
        </div>

        {/* RTL 12-Col Layout: Column 1 (RIGHT in RTL) = Guided Teacher, Column 2 (LEFT) = 3D Workshop */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-4 lg:sticky lg:top-20 order-2 lg:order-1">
            <TeacherSidePanel
              title="مدرّب الورشة التفاعلي"
              contextSubtitle={guideSnapshot?.subtitleAr || activeMeta?.subtitle}
              guidanceText={guideSnapshot?.teacherMessageAr}
              extraActions={
                <div
                  data-testid="guided-practice-controls"
                  data-guided-phase={activePhase}
                  className="bg-[#F9F6F0] border border-[#DDD4C2] rounded-lg p-3 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-[#0F2E22]">
                      مسار التدريب الموجّه (٥ خطوات)
                    </span>
                    {guideSnapshot?.targetLabelAr && !guideSnapshot.isComplete && (
                      <span className="text-[11px] font-semibold text-[#966D28]">
                        المطلوب: {guideSnapshot.targetLabelAr}
                      </span>
                    )}
                  </div>

                  {/* 5 Guided Phase Pills */}
                  <div className="flex flex-wrap gap-1">
                    {GUIDED_PHASES.map((ph) => {
                      const isCurrent = ph.id === activePhase;
                      return (
                        <span
                          key={ph.id}
                          className={`px-2 py-0.5 rounded text-[10px] font-semibold transition-colors ${
                            isCurrent
                              ? 'bg-[#0F2E22] text-[#D8B467]'
                              : 'bg-[#EFE9DD] text-[#5B6B62]'
                          }`}
                        >
                          {ph.labelAr}
                        </span>
                      );
                    })}
                  </div>

                  {/* Interactive Teacher Demonstration Actions */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-1.5 pt-1">
                    <button
                      type="button"
                      data-testid="workshop-demo-btn"
                      disabled={guideSnapshot?.isComplete || guideSnapshot?.demoPlaying}
                      onClick={handleTriggerDemo}
                      className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-md bg-[#B88A3B] hover:bg-[#966D28] disabled:opacity-45 text-[#FCFBF8] text-xs font-bold cursor-pointer disabled:cursor-not-allowed"
                    >
                      <Play className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {guideSnapshot?.demoPlaying
                          ? 'جارٍ عرض الحركة ثلاثية الأبعاد...'
                          : 'شاهد التوضيح العملي (Demo)'}
                      </span>
                    </button>

                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        data-testid="workshop-highlight-btn"
                        disabled={guideSnapshot?.isComplete}
                        onClick={handleTriggerHighlight}
                        className="inline-flex items-center justify-center gap-1 min-h-[36px] px-2.5 py-1.5 rounded-md border border-[#DDD4C2] bg-[#FCFBF8] hover:bg-[#EFE9DD] disabled:opacity-45 text-[#0F2E22] text-xs font-semibold cursor-pointer disabled:cursor-not-allowed"
                      >
                        <Eye className="w-3.5 h-3.5 text-[#966D28]" aria-hidden="true" />
                        <span>تحديد الأداة</span>
                      </button>

                      <button
                        type="button"
                        data-testid="workshop-replay-btn"
                        onClick={handleTriggerReplay}
                        className="inline-flex items-center justify-center gap-1 min-h-[36px] px-2.5 py-1.5 rounded-md border border-[#DDD4C2] bg-[#FCFBF8] hover:bg-[#EFE9DD] text-[#0F2E22] text-xs font-semibold cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5 text-[#966D28]" aria-hidden="true" />
                        <span>إعادة الشرح</span>
                      </button>
                    </div>
                  </div>
                </div>
              }
            />
          </div>

          <div className="lg:col-span-8 order-1 lg:order-2 min-w-0">
            {selectedWorkshop === 'palm-weaving' && (
              <PalmWeavingWorkshop
                previouslyCompleted={progress.weaving3DCompleted}
                onWorkshopCompleted={(attempts) => onCompleteWorkshop('palm-weaving', attempts)}
                onGuideSnapshot={handleGuideSnapshot}
                commandsRef={commandsRef}
              />
            )}

            {selectedWorkshop === 'bisht-embroidery' && (
              <BishtEmbroideryWorkshop
                previouslyCompleted={isCompleted}
                onWorkshopCompleted={(attempts) => onCompleteWorkshop('bisht-embroidery', attempts)}
                onGuideSnapshot={handleGuideSnapshot}
                commandsRef={commandsRef}
              />
            )}

            {selectedWorkshop === 'pottery-wheel' && (
              <PotteryWheelWorkshop
                previouslyCompleted={isCompleted}
                onWorkshopCompleted={() => onCompleteWorkshop('pottery-wheel')}
                onGuideSnapshot={handleGuideSnapshot}
                commandsRef={commandsRef}
              />
            )}

            {selectedWorkshop === 'woodworking' && (
              <WoodworkingWorkshop
                previouslyCompleted={isCompleted}
                onWorkshopCompleted={(attempts) => onCompleteWorkshop('woodworking', attempts)}
                onGuideSnapshot={handleGuideSnapshot}
                commandsRef={commandsRef}
              />
            )}
          </div>
        </div>
      </div>
    );
  }

  // Selector Screen (No simultaneous WebGL canvases)
  return (
    <section className="max-w-[1280px] mx-auto px-5 sm:px-8 py-10 sm:py-14 pb-20">
      <div className="pb-6 border-b border-[#DDD4C2] flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#966D28] mb-2">
            محاكاة تفاعلية بتقنية Three.js · ٤ ورش حرفية من واحة الأحساء
          </p>
          <h1 className="font-heritage text-3xl sm:text-5xl font-bold text-[#0F2E22]">
            الورش الحرفية ثلاثية الأبعاد
          </h1>
          <p className="mt-3 text-sm sm:text-base text-[#35443C] max-w-2xl leading-relaxed">
            اختر الورشة التي ترغب بالتدرب عليها. تتيح كل ورشة تدوير المشهد ثلاثي الأبعاد، تطبيق
            الأدوات والخامات يدوياً، واستقبال توجيهات تصحيحية فورية باللغة العربية.
          </p>
        </div>

        <div className="text-xs sm:text-sm text-[#5B6B62] tabular-nums whitespace-nowrap">
          الورش المكتملة:{' '}
          <strong className="text-[#0F2E22]">{progress.completedWorkshops3D.length} / 4</strong>
        </div>
      </div>

      <div data-testid="workshops-3d-grid" className="grid grid-cols-1 md:grid-cols-2 gap-7 mt-8">
        {WORKSHOPS_CATALOG.map((workshop) => {
          const completed = progress.completedWorkshops3D.includes(workshop.id);
          return (
            <article
              key={workshop.id}
              data-testid={`workshop-card-${workshop.id}`}
              className="bg-[#FCFBF8] border border-[#DDD4C2] hover:border-[#B88A3B] rounded-xl overflow-hidden flex flex-col justify-between transition-colors"
            >
              <div>
                <div className="relative aspect-[16/10] bg-[#081C15] overflow-hidden">
                  <HeritageImage
                    src={workshop.imageUrl}
                    alt={workshop.title}
                    titleFallback={workshop.title}
                    className="w-full h-full object-cover opacity-90"
                  />
                  <div
                    className="absolute inset-0 bg-gradient-to-t from-[#081C15]/80 via-[#081C15]/20 to-transparent"
                    aria-hidden="true"
                  />
                  <div className="absolute bottom-3 right-4 left-4 flex items-center justify-between text-xs text-[#F9F6F0]">
                    <span className="font-mono text-[#D8B467] font-semibold">
                      {workshop.code} · Three.js
                    </span>
                    {completed && (
                      <span className="inline-flex items-center gap-1 text-[#86EFAC] font-semibold">
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>مكتملة</span>
                      </span>
                    )}
                  </div>
                </div>

                <div className="p-6">
                  <p className="text-xs text-[#966D28] font-medium">{workshop.subtitle}</p>
                  <h2 className="font-heritage text-2xl sm:text-3xl font-bold text-[#0F2E22] mt-1">
                    {workshop.title}
                  </h2>
                  <p className="mt-3 text-sm text-[#35443C] leading-relaxed">
                    {workshop.description}
                  </p>
                  <p className="mt-4 pt-3 border-t border-[#EFE9DD] text-xs text-[#5B6B62]">
                    <strong className="text-[#0F2E22]">عناصر التفاعل:</strong>{' '}
                    {workshop.interactionsSummary}
                  </p>
                </div>
              </div>

              <div className="px-6 py-4 bg-[#F9F6F0] border-t border-[#EFE9DD] flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => onSelectWorkshop(workshop.id)}
                  className="inline-flex items-center gap-2 min-h-[42px] px-5 py-2 bg-[#0F2E22] hover:bg-[#184231] text-[#FCFBF8] text-sm font-semibold rounded-md transition-colors cursor-pointer"
                >
                  <Box className="w-4 h-4 text-[#D8B467]" aria-hidden="true" />
                  <span>فتح الورشة ثلاثية الأبعاد</span>
                  <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={() => onOpenCraftDetail(workshop.craftId)}
                  className="text-xs font-medium text-[#5B6B62] hover:text-[#0F2E22] cursor-pointer"
                >
                  الدرس النظري
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
