import { ArrowLeft, BookOpen, Box, Camera, Mic } from 'lucide-react';
import { CRAFT_CATEGORIES, CRAFTS_CATALOG, HERO_IMAGE_URL, getCraftById } from '../data/crafts';
import { useJuthoorLiveSession } from '../live/useJuthoorLiveSession';
import { calculateCraftProgress, calculateOverallProgress } from '../services/storageService';
import type {
  AppSection,
  CraftCategory,
  LearningProgressState,
  UserSessionProfile,
  Workshop3DId,
} from '../types/heritage';
import { HeritageImage } from './HeritageImage';

interface HomeViewProps {
  progress: LearningProgressState;
  session: UserSessionProfile;
  onNavigate: (section: AppSection) => void;
  onOpenCraft: (craftId: string) => void;
  onBrowseCategory: (category: CraftCategory) => void;
  onOpen3DWorkshop: (workshopId: Workshop3DId) => void;
}

export function HomeView({
  progress,
  session,
  onNavigate,
  onOpenCraft,
  onBrowseCategory,
  onOpen3DWorkshop,
}: HomeViewProps) {
  const { activateVoiceAndListen } = useJuthoorLiveSession();
  const overall = calculateOverallProgress(CRAFTS_CATALOG, progress);
  const featuredCraft = getCraftById('saf-al-khous') ?? CRAFTS_CATALOG[0];
  const primaryCraftIds = ['bisht-hasawi', 'pottery-alahsa', 'carpentry-hasawi', 'metalwork-hasawi'];
  const secondaryCrafts = primaryCraftIds
    .map((id) => getCraftById(id))
    .filter((c): c is NonNullable<typeof c> => Boolean(c));

  return (
    <div className="pb-20">
      {/* Hero Exhibition Marquee */}
      <section className="relative bg-[#0F2E22] text-[#FCFBF8] overflow-hidden">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            {/* Editorial Copy Column */}
            <div className="lg:col-span-6 flex flex-col justify-between py-2">
              <div>
                <p className="text-xs font-medium tracking-wide text-[#D8B467] mb-5">
                  جُذور · JUTHOOR AI · واحة الأحساء، المملكة العربية السعودية
                </p>

                <h1 className="font-heritage text-4xl sm:text-5xl lg:text-[3.5rem] font-bold leading-[1.34] text-[#FCFBF8] text-balance">
                  «صنعة أهلنا.. نعلّمها للجيل الجاي»
                </h1>

                <p className="mt-5 text-base sm:text-lg text-[#E8EFEA] leading-relaxed max-w-xl">
                  منصة تعليمية تفاعلية لحفظ ٣٢ حرفة وتخصصاً من تراث الأحساء، عبر ٤ ورش محاكاة ثلاثية
                  الأبعاد، ومعلّم صوتي حي بالزي السعودي، وورشة تدريب مباشر بالكاميرا.
                </p>
              </div>

              <div className="mt-8 space-y-6">
                <div className="flex flex-wrap items-center gap-3.5">
                  <button
                    type="button"
                    onClick={() => onNavigate('library')}
                    className="inline-flex items-center justify-center gap-2 min-h-[46px] px-6 py-3 bg-[#B88A3B] hover:bg-[#966D28] text-[#FCFBF8] text-sm font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>استكشف مكتبة الحرف</span>
                    <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onNavigate('workshops-3d')}
                    className="inline-flex items-center justify-center gap-2 min-h-[46px] px-5 py-3 bg-transparent hover:bg-[#184231] text-[#FCFBF8] border border-[#D8B467]/50 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>الورش ثلاثية الأبعاد (٤)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onNavigate('live-workshop')}
                    className="inline-flex items-center justify-center gap-2 min-h-[46px] px-5 py-3 bg-[#184231] hover:bg-[#235842] text-[#FCFBF8] text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Camera className="w-4 h-4 text-[#D8B467]" aria-hidden="true" />
                    <span>الورشة المباشرة</span>
                  </button>
                </div>

                {/* Clear Demo Mode Notice */}
                {session.isDemoMode && (
                  <div className="pt-4 border-t border-white/15 text-xs sm:text-sm text-[#DDD4C2] leading-relaxed">
                    <span className="font-semibold text-[#D8B467]">وضع العرض التجريبي متاح فوراً:</span>{' '}
                    تصفح الدروس النموذجية وتدرّب في الورش ثلاثية الأبعاد دون تسجيل دخول؛ يُحفظ تقدمك تلقائياً على جهازك.
                  </div>
                )}
              </div>
            </div>

            {/* Hero Cultural Photography */}
            <div className="lg:col-span-6">
              <figure className="h-full flex flex-col">
                <div className="relative overflow-hidden rounded-lg border border-white/15 bg-[#081C15] aspect-[16/10] lg:aspect-auto lg:h-full min-h-[280px]">
                  <HeritageImage
                    src={HERO_IMAGE_URL}
                    alt="فناء ورشة حرفية تراثية في واحة الأحساء تحت ظلال النخيل مع البشت الحساوي وسلال الخوص والفخار"
                    titleFallback="واحة الأحساء — أرشيف الحرف"
                    className="w-full h-full object-cover"
                  />
                  <div
                    className="absolute inset-0 bg-gradient-to-t from-[#081C15]/75 via-[#081C15]/15 to-transparent pointer-events-none"
                    aria-hidden="true"
                  />
                  <figcaption className="absolute bottom-0 right-0 left-0 p-4 sm:p-5 text-xs sm:text-sm text-[#F9F6F0]">
                    توثيق بصري لروح ورش الأحساء: سعف النخيل، نسيج البشت، فخار جبل القارة، والنحاسيات.
                  </figcaption>
                </div>
              </figure>
            </div>
          </div>
        </div>
      </section>

      {/* Operational Heritage Utility Strip */}
      <section aria-label="ملخص التقدم والمنصة" className="bg-[#EFE9DD] border-b border-[#DDD4C2]">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3 text-xs sm:text-sm text-[#35443C]">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>٣٢ حرفة وتخصصاً عبر ٥ فئات</span>
            <span aria-hidden="true">·</span>
            <span>٤ ورش محاكاة ثلاثية الأبعاد</span>
            <span aria-hidden="true">·</span>
            <span>حفظ التقدم عبر المتصفح</span>
          </div>

          <div className="flex flex-wrap items-center gap-4 tabular-nums">
            <span>
              التقدم الكلي:{' '}
              <strong className="text-[#0F2E22]">
                {overall.completedSteps} / {overall.totalSteps} خطوة ({overall.percentage}%)
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              الورش المنجزة:{' '}
              <strong className="text-[#0F2E22]">
                {progress.completedWorkshops3D.length} / 4
              </strong>
            </span>
          </div>
        </div>
      </section>

      {/* Three Interactive Learning Pillars */}
      <section className="max-w-[1280px] mx-auto px-5 sm:px-8 pt-14">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#DDD4C2]">
          <div>
            <p className="text-xs font-medium text-[#966D28] mb-2.5">مسارات التعلم التفاعلي</p>
            <h2 className="font-heritage text-3xl sm:text-4xl font-bold text-[#0F2E22]">
              ورش جُذور الرقمية
            </h2>
          </div>
          <p className="text-sm text-[#5B6B62] max-w-md">
            تجربة متكاملة تجمع بين التطبيق ثلاثي الأبعاد، الحوار الصوتي الحي مع معلّم جذور، والتدريب
            المباشر عبر الكاميرا.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-8">
          {/* Pillar 1: 4 3D Workshops */}
          <article className="bg-[#FCFBF8] border border-[#DDD4C2] rounded-lg p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between text-xs text-[#5B6B62] mb-4">
                <span>٠١ · ٤ ورش محاكاة 3D</span>
                <Box className="w-5 h-5 text-[#B88A3B]" aria-hidden="true" />
              </div>
              <h3 className="font-heritage text-2xl font-bold text-[#0F2E22]">
                الورش الحرفية ثلاثية الأبعاد
              </h3>
              <p className="mt-3 text-sm text-[#35443C] leading-relaxed">
                تدرّب تفاعلياً في ٤ ورش متخصصة: سف الخوص، تطريز البشت الحساوي بالزري، تشكيل الفخار
                على الدولاب، ونقش وتشكيل الخشب.
              </p>
            </div>
            <div className="mt-6 pt-4 border-t border-[#EFE9DD]">
              <button
                type="button"
                onClick={() => onNavigate('workshops-3d')}
                className="inline-flex items-center gap-2 text-sm font-semibold text-[#0F2E22] hover:text-[#966D28] transition-colors cursor-pointer min-h-[40px]"
              >
                <span>دخول اختيار الورش 3D</span>
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </article>

          {/* Pillar 2: Live Animated AI Teacher */}
          <article className="bg-[#FCFBF8] border border-[#DDD4C2] rounded-lg p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between text-xs text-[#5B6B62] mb-4">
                <span>٠٢ · معلّم صوتي حي ومتحرك</span>
                <Mic className="w-5 h-5 text-[#B88A3B]" aria-hidden="true" />
              </div>
              <h3 className="font-heritage text-2xl font-bold text-[#0F2E22]">
                معلّم جذور الحساوي
              </h3>
              <p className="mt-3 text-sm text-[#35443C] leading-relaxed">
                حاور معلّم جذور صوتياً وجهاً لوجه بالزي السعودي، مع نطق مباشر، تفاعل متزامن مع حركة
                الشفاه، وترجمة نصية فورية للمصطلحات الحساوية.
              </p>
            </div>
            <div className="mt-6 pt-4 border-t border-[#EFE9DD]">
              <button
                type="button"
                onClick={() => {
                  void activateVoiceAndListen({ mode: 'tutor', craftId: 'saf-al-khous' });
                  onNavigate('ai-tutor');
                }}
                className="inline-flex items-center gap-2 text-sm font-semibold text-[#0F2E22] hover:text-[#966D28] transition-colors cursor-pointer min-h-[40px]"
              >
                <span>تحدّث مع معلّم جذور</span>
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </article>

          {/* Pillar 3: Live Craft Workshop (Camera + Teacher) */}
          <article className="bg-[#FCFBF8] border border-[#DDD4C2] rounded-lg p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between text-xs text-[#5B6B62] mb-4">
                <span>٠٣ · تدريب بصري وصوتي متزامن</span>
                <Camera className="w-5 h-5 text-[#B88A3B]" aria-hidden="true" />
              </div>
              <h3 className="font-heritage text-2xl font-bold text-[#0F2E22]">
                الورشة المباشرة بالكاميرا
              </h3>
              <p className="mt-3 text-sm text-[#35443C] leading-relaxed">
                افتح كاميرتك بجانب معلّم جذور مع تتبع محلي لحركة اليد والتقاط لقطات دقيقة ليوجّهك
                أثناء العمل على الحرفة خطوة بخطوة.
              </p>
            </div>
            <div className="mt-6 pt-4 border-t border-[#EFE9DD]">
              <button
                type="button"
                onClick={() => onNavigate('live-workshop')}
                className="inline-flex items-center gap-2 text-sm font-semibold text-[#0F2E22] hover:text-[#966D28] transition-colors cursor-pointer min-h-[40px]"
              >
                <span>ابدأ الورشة المباشرة</span>
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </article>
        </div>
      </section>

      {/* 5 Craft Categories Quick Explorer */}
      <section className="max-w-[1280px] mx-auto px-5 sm:px-8 pt-14">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#DDD4C2]">
          <div>
            <p className="text-xs font-medium text-[#966D28] mb-2">التصنيف التراثي الشامل</p>
            <h2 className="font-heritage text-3xl font-bold text-[#0F2E22]">
              فئات حرف الأحساء الخمس
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('library')}
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#0F2E22] hover:text-[#966D28] transition-colors cursor-pointer"
          >
            <span>تصفح ٣٢ حرفة وتخصصاً</span>
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mt-6">
          {CRAFT_CATEGORIES.map((cat) => {
            const count = CRAFTS_CATALOG.filter((c) => c.category === cat.id).length;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => onBrowseCategory(cat.id)}
                className="text-right bg-[#FCFBF8] border border-[#DDD4C2] hover:border-[#B88A3B] rounded-lg p-5 transition-colors flex flex-col justify-between cursor-pointer"
              >
                <div>
                  <span className="text-xs font-mono text-[#966D28] tabular-nums">
                    {count} تخصصات
                  </span>
                  <h3 className="font-heritage text-xl font-bold text-[#0F2E22] mt-1">
                    {cat.label}
                  </h3>
                  <p className="mt-2 text-xs text-[#5B6B62] leading-relaxed line-clamp-3">
                    {cat.summary}
                  </p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#0F2E22]">
                  <span>استعراض الفئة</span>
                  <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Curated Al-Ahsa Primary Crafts Exhibition */}
      <section className="max-w-[1280px] mx-auto px-5 sm:px-8 pt-14">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#DDD4C2]">
          <div>
            <p className="text-xs font-medium text-[#966D28] mb-2.5">نماذج تطبيقية جاهزة للدراسة</p>
            <h2 className="font-heritage text-3xl sm:text-4xl font-bold text-[#0F2E22]">
              الحرف الرئيسية في واحة الأحساء
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('library')}
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#0F2E22] hover:text-[#966D28] transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
          >
            <span>عرض المكتبة كاملة</span>
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Lead Featured Craft (سف الخوص) */}
        <article className="mt-8 bg-[#FCFBF8] border border-[#DDD4C2] rounded-lg overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-6 aspect-[4/3] lg:aspect-auto min-h-[260px] bg-[#EFE9DD]">
            <HeritageImage
              src={featuredCraft.imageUrl}
              alt={featuredCraft.imageAlt}
              titleFallback={featuredCraft.name}
              className="w-full h-full object-cover"
            />
          </div>
          <div className="lg:col-span-6 p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#5B6B62]">
                <span className="font-mono tabular-nums">{featuredCraft.accessionCode}</span>
                <span aria-hidden="true">·</span>
                <span>{featuredCraft.region}</span>
                <span aria-hidden="true">·</span>
                <span>محتوى تدريبي نموذجي</span>
              </div>
              <h3 className="font-heritage text-3xl font-bold text-[#0F2E22] mt-3">
                {featuredCraft.name}
              </h3>
              <p className="mt-3 text-sm sm:text-base text-[#35443C] leading-relaxed">
                {featuredCraft.heritageStory}
              </p>
            </div>

            <div className="mt-6 pt-5 border-t border-[#EFE9DD] flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => onOpenCraft(featuredCraft.id)}
                  className="inline-flex items-center gap-2 min-h-[42px] px-5 py-2 bg-[#0F2E22] hover:bg-[#184231] text-[#FCFBF8] text-sm font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <BookOpen className="w-4 h-4" aria-hidden="true" />
                  <span>افتح الدرس</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpen3DWorkshop('palm-weaving')}
                  className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 border border-[#DDD4C2] hover:bg-[#EFE9DD] text-[#0F2E22] text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>ورشة الخوص 3D</span>
                </button>
              </div>
              <span className="text-xs text-[#5B6B62] tabular-nums">
                التقدم: {calculateCraftProgress(featuredCraft, progress).percentage}%
              </span>
            </div>
          </div>
        </article>

        {/* Remaining 4 Primary Crafts Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mt-6">
          {secondaryCrafts.map((craft) => {
            const stat = calculateCraftProgress(craft, progress);
            return (
              <article
                key={craft.id}
                className="bg-[#FCFBF8] border border-[#DDD4C2] rounded-lg overflow-hidden flex flex-col justify-between group"
              >
                <div>
                  <div className="aspect-[4/3] bg-[#EFE9DD] overflow-hidden">
                    <HeritageImage
                      src={craft.imageUrl}
                      alt={craft.imageAlt}
                      titleFallback={craft.name}
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      loading="lazy"
                    />
                  </div>
                  <div className="p-5">
                    <div className="text-xs text-[#5B6B62] flex items-center gap-2">
                      <span className="font-mono tabular-nums">{craft.accessionCode}</span>
                      <span aria-hidden="true">·</span>
                      <span>{craft.categoryLabel}</span>
                    </div>
                    <h3 className="font-heritage text-2xl font-bold text-[#0F2E22] mt-2">
                      {craft.name}
                    </h3>
                    <p className="mt-2 text-sm text-[#35443C] leading-relaxed line-clamp-3">
                      {craft.shortDescription}
                    </p>
                  </div>
                </div>

                <div className="px-5 pb-5 pt-3 border-t border-[#EFE9DD] flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenCraft(craft.id)}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0F2E22] hover:text-[#966D28] transition-colors cursor-pointer min-h-[40px]"
                  >
                    <span>تصفح الحرفة</span>
                    <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <span className="text-xs text-[#5B6B62] tabular-nums">
                    {stat.completedCount}/{stat.totalSteps}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
