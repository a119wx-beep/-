import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Box,
  Camera,
  Check,
  Clock,
  HelpCircle,
  MessageSquareText,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import { getCraftById } from '../data/crafts';
import { useJuthoorLiveSession } from '../live/useJuthoorLiveSession';
import { calculateCraftProgress } from '../services/storageService';
import type {
  CraftItem,
  LearningProgressState,
  LessonChapter,
  Workshop3DId,
} from '../types/heritage';
import { HeritageImage } from './HeritageImage';
import { LessonViewer } from './LessonViewer';
import { TeacherSidePanel } from './TeacherSidePanel';

interface CraftDetailViewProps {
  craft: CraftItem;
  progress: LearningProgressState;
  onBackToLibrary: () => void;
  onOpenCraft: (craftId: string) => void;
  onToggleStep: (craftId: string, stepId: string) => void;
  onChapterVisit: (craftId: string, chapterId: string) => void;
  onResetCraftProgress: (craftId: string) => void;
  onOpen3DWorkshop: (workshopId: Workshop3DId) => void;
  onAskTutorAboutCraft: (craftId: string) => void;
  onOpenLiveWorkshop: (craftId: string) => void;
}

const WORKSHOP_TITLES: Record<Workshop3DId, string> = {
  'palm-weaving': 'ابدأ ورشة الخوص 3D',
  'bisht-embroidery': 'ابدأ ورشة تطريز البشت 3D',
  'pottery-wheel': 'ابدأ ورشة الفخار 3D',
  woodworking: 'ابدأ ورشة النجارة 3D',
};

export function CraftDetailView({
  craft,
  progress,
  onBackToLibrary,
  onOpenCraft,
  onToggleStep,
  onChapterVisit,
  onResetCraftProgress,
  onOpen3DWorkshop,
  onAskTutorAboutCraft,
  onOpenLiveWorkshop,
}: CraftDetailViewProps) {
  const {
    speakGuidedExplanation,
    sendTextTurn,
    updateContext,
    lastTeacherUtterance,
  } = useJuthoorLiveSession();

  const stat = calculateCraftProgress(craft, progress);
  const completedIds = new Set(progress.crafts[craft.id]?.completedStepIds ?? []);
  const lastChapterId = progress.crafts[craft.id]?.lastChapterId;
  const parentCraft = craft.parentCraftId ? getCraftById(craft.parentCraftId) : undefined;
  const relatedCrafts = craft.relatedSubskillIds
    .map((id) => getCraftById(id))
    .filter((item): item is CraftItem => Boolean(item));

  const [lessonPlaying, setLessonPlaying] = useState(false);
  const [activeChapter, setActiveChapter] = useState<LessonChapter | undefined>(
    () =>
      craft.lessonChapters.find((c) => c.id === lastChapterId) ??
      craft.lessonChapters[0],
  );
  const [teacherExplanation, setTeacherExplanation] = useState<string>('');

  useEffect(() => {
    const ch =
      craft.lessonChapters.find((c) => c.id === lastChapterId) ??
      craft.lessonChapters[0];
    setActiveChapter(ch);
    setLessonPlaying(false);
    const intro = ch
      ? `في هذا الفصل «${ch.title}»، ركّز على مصطلح «${ch.keyTerm}»: ${ch.artisanTip}`
      : `نستعرض معاً مسار «${craft.name}»: ${craft.shortDescription}`;
    setTeacherExplanation(intro);
    updateContext({
      mode: 'tutor',
      craftId: craft.id,
      stepTitle: ch?.title ?? craft.steps[0]?.title,
    });
  }, [craft.id, craft.name, craft.shortDescription, craft.lessonChapters, craft.steps, lastChapterId, updateContext]);

  const activeStepTopic = activeChapter?.title ?? craft.steps[0]?.title ?? craft.name;

  const handleReplayExplanation = () => {
    const explanation = activeChapter
      ? `أعيد لك شرح «${activeChapter.title}»: ${activeChapter.summary} وتذكّر وصية الحرفي: ${activeChapter.artisanTip}`
      : `أعيد لك ملخص حرفة «${craft.name}»: ${craft.shortDescription}`;
    setTeacherExplanation(explanation);
    speakGuidedExplanation(explanation, { sendToLiveIfConnected: true });
  };

  const handlePauseAndExplain = () => {
    setLessonPlaying(false);
    const explanation = activeChapter
      ? `تم إيقاف الدرس مؤقتاً عند «${activeChapter.title}». أهم ما تنتبه له هنا هو «${activeChapter.keyTerm}»: ${activeChapter.keyTermMeaning}. ${activeChapter.artisanTip}`
      : `توقفنا لشرح الخطوة الأساسية في «${craft.name}»: ${craft.steps[0]?.instruction ?? craft.shortDescription}`;
    setTeacherExplanation(explanation);
    speakGuidedExplanation(explanation, { sendToLiveIfConnected: true });
  };

  const handleContinueLesson = () => {
    setLessonPlaying(true);
    const cue = `أحسنت! نواصل الدرس الآن عند «${activeStepTopic}». راقب تفاصيل الحركة بانتباه وأخبرني متى احتجت للتوقف.`;
    setTeacherExplanation(cue);
    speakGuidedExplanation(cue, { sendToLiveIfConnected: false });
  };

  const handleAskAboutCurrentStep = () => {
    const prompt = `اشرح لي بمزيد من التفصيل خطوة «${activeStepTopic}» ضمن حرفة «${craft.name}» وما الخطأ الشائع الذي أتجنبه؟`;
    setTeacherExplanation(`سؤالك عن «${activeStepTopic}»: جارٍ تحضير التوضيح التفصيلي...`);
    void sendTextTurn(prompt).then(() => {
      setTeacherExplanation('');
    });
  };

  return (
    <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-8 sm:py-12 pb-20">
      {/* Breadcrumb Back Action */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-[#DDD4C2]">
        <div className="flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={onBackToLibrary}
            className="inline-flex items-center gap-2 text-sm font-medium text-[#35443C] hover:text-[#0F2E22] transition-colors cursor-pointer min-h-[40px]"
          >
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
            <span>العودة إلى مكتبة الحرف</span>
          </button>

          {parentCraft && (
            <button
              type="button"
              onClick={() => onOpenCraft(parentCraft.id)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#966D28] hover:text-[#0F2E22] transition-colors cursor-pointer"
            >
              <span>الحرفة الرئيسية: {parentCraft.name}</span>
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#5B6B62]">
          <span className="font-mono tabular-nums">{craft.accessionCode}</span>
          <span aria-hidden="true">·</span>
          <span>{craft.categoryLabel}</span>
          <span aria-hidden="true">·</span>
          <span>{craft.hierarchyRoleLabel}</span>
          <span aria-hidden="true">·</span>
          <span>{craft.region}</span>
        </div>
      </div>

      {/* Craft Editorial Title & Direct Actions */}
      <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7">
          <h1 className="font-heritage text-4xl sm:text-5xl font-bold text-[#0F2E22]">
            {craft.name}
          </h1>
          <p className="mt-3 text-base sm:text-lg text-[#35443C] leading-relaxed max-w-3xl">
            {craft.heritageStory}
          </p>
          <p className="mt-3 text-xs sm:text-sm text-[#75531C]">
            <strong>المرجع التراثي:</strong> {craft.heritageReference}
          </p>
        </div>

        <div className="lg:col-span-5 flex flex-wrap lg:justify-end gap-3">
          <button
            type="button"
            onClick={() => onOpenLiveWorkshop(craft.id)}
            className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 bg-[#0F2E22] hover:bg-[#184231] text-[#FCFBF8] text-sm font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Camera className="w-4 h-4 text-[#D8B467]" aria-hidden="true" />
            <span>تدرّب مع معلّم جذور</span>
          </button>

          {craft.available3DWorkshopId && (
            <button
              type="button"
              onClick={() => onOpen3DWorkshop(craft.available3DWorkshopId!)}
              className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 bg-[#B88A3B] hover:bg-[#966D28] text-[#FCFBF8] text-sm font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Box className="w-4 h-4" aria-hidden="true" />
              <span>{WORKSHOP_TITLES[craft.available3DWorkshopId]}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onAskTutorAboutCraft(craft.id)}
            className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 bg-[#FCFBF8] hover:bg-[#EFE9DD] text-[#0F2E22] border border-[#DDD4C2] text-sm font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <MessageSquareText className="w-4 h-4 text-[#B88A3B]" aria-hidden="true" />
            <span>تحدث مع المعلّم الذكي</span>
          </button>
        </div>
      </div>

      {/* Video Lesson + Visible Right-Side Juthoor Teacher Panel (RTL: col 1 = RIGHT, col 2 = LEFT) */}
      <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-4">
          <TeacherSidePanel
            title="معلّم الدرس الحرفي"
            contextSubtitle={`الخطوة الحالية: ${activeStepTopic}`}
            guidanceText={teacherExplanation || lastTeacherUtterance}
            onOpenFullTutor={() => onAskTutorAboutCraft(craft.id)}
            extraActions={
              <div
                data-testid="lesson-teacher-controls"
                className="grid grid-cols-2 gap-2 pt-1"
              >
                <button
                  type="button"
                  onClick={handleReplayExplanation}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-2.5 py-1.5 rounded-md bg-[#EFE9DD] hover:bg-[#DDD4C2] text-[#0F2E22] text-xs font-semibold cursor-pointer transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-[#966D28]" aria-hidden="true" />
                  <span>إعادة الشرح</span>
                </button>

                <button
                  type="button"
                  onClick={handleAskAboutCurrentStep}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-2.5 py-1.5 rounded-md bg-[#EFE9DD] hover:bg-[#DDD4C2] text-[#0F2E22] text-xs font-semibold cursor-pointer transition-colors"
                >
                  <HelpCircle className="w-3.5 h-3.5 text-[#966D28]" aria-hidden="true" />
                  <span>اسأل عن الخطوة</span>
                </button>

                {craft.lessonStatus === 'ready' && craft.lessonChapters.length > 0 && (
                  <>
                    <button
                      type="button"
                      onClick={handlePauseAndExplain}
                      className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-2.5 py-1.5 rounded-md bg-[#0F2E22] hover:bg-[#184231] text-[#FCFBF8] text-xs font-semibold cursor-pointer transition-colors"
                    >
                      <Pause className="w-3.5 h-3.5 text-[#D8B467]" aria-hidden="true" />
                      <span>إيقاف مؤقت والشرح</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleContinueLesson}
                      className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-2.5 py-1.5 rounded-md bg-[#B88A3B] hover:bg-[#966D28] text-[#FCFBF8] text-xs font-semibold cursor-pointer transition-colors"
                    >
                      <Play className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>متابعة الدرس</span>
                    </button>
                  </>
                )}
              </div>
            }
          />
        </div>

        <div className="lg:col-span-8">
          {craft.lessonStatus === 'ready' && craft.lessonChapters.length > 0 ? (
            <LessonViewer
              craft={craft}
              initialChapterId={lastChapterId}
              isPlaying={lessonPlaying}
              onPlayingChange={setLessonPlaying}
              onChapterChange={(chapterId) => onChapterVisit(craft.id, chapterId)}
              onActiveChapterChange={(ch) => {
                setActiveChapter(ch);
                setTeacherExplanation(
                  `في فصل «${ch.title}»: ${ch.artisanTip} (${ch.keyTerm}: ${ch.keyTermMeaning})`,
                );
                updateContext({ mode: 'tutor', craftId: craft.id, stepTitle: ch.title });
              }}
            />
          ) : (
            <div
              data-testid="lesson-coming-soon-panel"
              className="bg-[#0F2E22] text-[#FCFBF8] rounded-lg border border-[#184231] overflow-hidden grid grid-cols-1 md:grid-cols-12"
            >
              <div className="md:col-span-5 relative min-h-[220px] bg-[#081C15]">
                <HeritageImage
                  src={craft.imageUrl}
                  alt={craft.imageAlt}
                  titleFallback={craft.name}
                  className="w-full h-full object-cover opacity-85"
                />
                <div
                  className="absolute inset-0 bg-gradient-to-t from-[#081C15]/90 via-[#081C15]/30 to-transparent"
                  aria-hidden="true"
                />
                <div className="absolute bottom-4 right-4 left-4 flex items-center gap-2 text-xs text-[#D8B467] font-semibold">
                  <Clock className="w-4 h-4" aria-hidden="true" />
                  <span>قريبًا — الدروس المصوّرة قيد التوثيق الميداني</span>
                </div>
              </div>
              <div className="md:col-span-7 p-6 flex flex-col justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-[#D8B467]">سيتم إضافته قريبًا</p>
                  <h2 className="font-heritage text-2xl sm:text-3xl font-bold mt-1">
                    {craft.lessonTitle}
                  </h2>
                  <p className="mt-3 text-sm text-[#E8EFEA] leading-relaxed">
                    هذا المسار التخصصي موثق ضمن مكتبة جُذور للأحساء، وفصول الفيديو التفصيلية الخاصة به
                    سيتم إضافتها قريبًا. يمكنك البدء بدراسة الأهداف والخطوات أو سؤال معلّم جذور المرافق
                    مباشرة بجانب البطاقة.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-white/15">
                  <button
                    type="button"
                    onClick={handleAskAboutCurrentStep}
                    className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 bg-[#B88A3B] hover:bg-[#966D28] text-[#FCFBF8] text-xs sm:text-sm font-semibold rounded-md transition-colors cursor-pointer"
                  >
                    <MessageSquareText className="w-4 h-4" aria-hidden="true" />
                    <span>اسأل معلّم جذور عن {craft.name}</span>
                  </button>
                  {parentCraft && (
                    <button
                      type="button"
                      onClick={() => onOpenCraft(parentCraft.id)}
                      className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 bg-white/10 hover:bg-white/20 text-[#FCFBF8] text-xs sm:text-sm font-medium rounded-md transition-colors cursor-pointer"
                    >
                      <span>دروس الحرفة الأم ({parentCraft.name})</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Main Content Split: Structured Learning Objectives & Steps (8 cols) + Metadata Rail (4 cols) */}
      <div className="mt-12 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <div className="lg:col-span-8 space-y-10">
          {/* Learning Objectives */}
          {craft.learningObjectives.length > 0 && (
            <section className="bg-[#FCFBF8] border border-[#DDD4C2] rounded-lg p-6">
              <h2 className="font-heritage text-2xl font-bold text-[#0F2E22]">
                أهداف التعلم والمهارات المستهدفة
              </h2>
              <ul className="mt-4 space-y-2.5 text-sm text-[#35443C]">
                {craft.learningObjectives.map((obj) => (
                  <li key={obj} className="flex items-start gap-2.5">
                    <span className="text-[#B88A3B] font-bold mt-0.5" aria-hidden="true">
                      •
                    </span>
                    <span>{obj}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Structured Learning Steps & LocalStorage Progress */}
          <section>
            <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-[#DDD4C2]">
              <div>
                <h2 className="font-heritage text-3xl font-bold text-[#0F2E22]">
                  خطوات التعلم والتطبيق
                </h2>
                <p className="text-sm text-[#5B6B62] mt-1">
                  اضغط على كل خطوة بعد إنجازها؛ يتم حفظ تقدمك تلقائياً في متصفحك.
                </p>
              </div>

              <div className="flex items-center gap-4">
                <span
                  data-testid="craft-progress-summary"
                  className="text-sm font-semibold text-[#0F2E22] tabular-nums"
                >
                  {stat.completedCount} / {stat.totalSteps} مكتمل ({stat.percentage}%)
                </span>
                {stat.completedCount > 0 && (
                  <button
                    type="button"
                    onClick={() => onResetCraftProgress(craft.id)}
                    className="inline-flex items-center gap-1.5 text-xs text-[#5B6B62] hover:text-[#B91C1C] transition-colors cursor-pointer min-h-[36px]"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>إعادة ضبط</span>
                  </button>
                )}
              </div>
            </div>

            <div className="mt-4 h-2 bg-[#EFE9DD] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#0F2E22] transition-all duration-300"
                style={{ width: `${stat.percentage}%` }}
              />
            </div>

            <ol className="mt-6 space-y-4">
              {craft.steps.map((step) => {
                const completed = completedIds.has(step.id);
                return (
                  <li
                    key={step.id}
                    className={`rounded-lg border p-5 sm:p-6 transition-colors ${
                      completed
                        ? 'bg-[#E8EFEA]/60 border-[#235842]/40'
                        : 'bg-[#FCFBF8] border-[#DDD4C2]'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                      <div className="space-y-2 flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#5B6B62]">
                          <span className="font-mono font-semibold text-[#966D28]">
                            الخطوة ٠{step.order}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{step.durationLabel}</span>
                          {completed && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-semibold text-[#15803D]">مكتملة</span>
                            </>
                          )}
                        </div>

                        <h3 className="font-heritage text-2xl font-bold text-[#0F2E22]">
                          {step.title}
                        </h3>

                        <p className="text-sm text-[#35443C] leading-relaxed">{step.instruction}</p>

                        <p className="text-xs text-[#5B6B62] pt-2 border-t border-[#EFE9DD]">
                          <strong className="text-[#0F2E22]">معيار التحقق:</strong> {step.checkpoint}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => onToggleStep(craft.id, step.id)}
                        aria-pressed={completed}
                        aria-label={
                          completed
                            ? `إلغاء إتمام الخطوة ${step.order}: ${step.title}`
                            : `تحديد الخطوة ${step.order} كمكتملة: ${step.title}`
                        }
                        className={`inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2 rounded-md text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          completed
                            ? 'bg-[#15803D] hover:bg-[#166534] text-[#FCFBF8]'
                            : 'bg-[#0F2E22] hover:bg-[#184231] text-[#FCFBF8]'
                        }`}
                      >
                        <Check className="w-4 h-4" aria-hidden="true" />
                        <span>{completed ? 'تم الإنجاز' : 'إتمام الخطوة'}</span>
                      </button>
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>

          {/* Related Techniques / Subskills */}
          {relatedCrafts.length > 0 && (
            <section className="pt-4 border-t border-[#DDD4C2]">
              <h2 className="font-heritage text-2xl font-bold text-[#0F2E22]">
                تقنيات وتخصصات مرتبطة بهذا المسار
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
                {relatedCrafts.map((rel) => (
                  <button
                    key={rel.id}
                    type="button"
                    onClick={() => onOpenCraft(rel.id)}
                    className="text-right bg-[#FCFBF8] border border-[#DDD4C2] hover:border-[#B88A3B] rounded-lg p-4 transition-colors cursor-pointer flex items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-xs text-[#75531C]">
                        {rel.accessionCode} · {rel.hierarchyRoleLabel}
                        {rel.lessonStatus === 'coming_soon' ? ' · قريبًا' : ''}
                      </p>
                      <p className="font-heritage text-xl font-bold text-[#0F2E22] mt-0.5">
                        {rel.name}
                      </p>
                    </div>
                    <ArrowLeft className="w-4 h-4 text-[#966D28] shrink-0" aria-hidden="true" />
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Museum Accession Metadata Rail */}
        <aside className="lg:col-span-4 bg-[#FCFBF8] border border-[#DDD4C2] rounded-lg p-6 space-y-6">
          <div>
            <h2 className="font-heritage text-2xl font-bold text-[#0F2E22] pb-3 border-b border-[#EFE9DD]">
              بطاقة الحرفة التراثية
            </h2>

            <dl className="mt-4 divide-y divide-[#EFE9DD] text-sm">
              <div className="py-3 flex justify-between gap-4">
                <dt className="text-[#5B6B62]">الرمز الأرشيفي</dt>
                <dd className="font-mono font-medium text-[#0F2E22]">{craft.accessionCode}</dd>
              </div>
              <div className="py-3 flex justify-between gap-4">
                <dt className="text-[#5B6B62]">الفئة الرئيسية</dt>
                <dd className="font-medium text-[#0F2E22] text-left">{craft.categoryLabel}</dd>
              </div>
              <div className="py-3 flex justify-between gap-4">
                <dt className="text-[#5B6B62]">التصنيف البنيوي</dt>
                <dd className="font-medium text-[#0F2E22]">{craft.hierarchyRoleLabel}</dd>
              </div>
              <div className="py-3 flex justify-between gap-4">
                <dt className="text-[#5B6B62]">الموقع في الأحساء</dt>
                <dd className="font-medium text-[#0F2E22] text-left">{craft.region}</dd>
              </div>
              <div className="py-3 flex justify-between gap-4">
                <dt className="text-[#5B6B62]">المستوى</dt>
                <dd className="font-medium text-[#0F2E22]">{craft.difficulty}</dd>
              </div>
              <div className="py-3 flex justify-between gap-4">
                <dt className="text-[#5B6B62]">المدة التقديرية</dt>
                <dd className="font-medium text-[#0F2E22]">{craft.estimatedHours}</dd>
              </div>
            </dl>
          </div>

          <div className="pt-4 border-t border-[#EFE9DD]">
            <h3 className="text-sm font-semibold text-[#0F2E22] mb-2.5">الخامات التقليدية</h3>
            <ul className="space-y-1.5 text-sm text-[#35443C]">
              {craft.materials.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <span className="text-[#B88A3B] mt-0.5" aria-hidden="true">
                    •
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="pt-4 border-t border-[#EFE9DD]">
            <h3 className="text-sm font-semibold text-[#0F2E22] mb-2.5">أدوات الحرفي</h3>
            <ul className="space-y-1.5 text-sm text-[#35443C]">
              {craft.tools.map((tool) => (
                <li key={tool} className="flex items-start gap-2">
                  <span className="text-[#B88A3B] mt-0.5" aria-hidden="true">
                    •
                  </span>
                  <span>{tool}</span>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
