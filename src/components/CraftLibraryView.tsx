import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Box, Camera, Clock, Layers, Search, X } from 'lucide-react';
import {
  CRAFT_CATEGORIES,
  CRAFTS_CATALOG,
  filterCrafts,
  getCraftById,
  getCraftsByCategoryGrouped,
} from '../data/crafts';
import { calculateCraftProgress } from '../services/storageService';
import type {
  CraftCategory,
  CraftHierarchyRole,
  LearningProgressState,
  Workshop3DId,
} from '../types/heritage';
import { HeritageImage } from './HeritageImage';

interface CraftLibraryViewProps {
  progress: LearningProgressState;
  initialCategory?: CraftCategory | 'all';
  onOpenCraft: (craftId: string) => void;
  onOpen3DWorkshop: (workshopId: Workshop3DId) => void;
  onOpenLiveWorkshop: (craftId: string) => void;
}

const PRIMARY_COUNT = CRAFTS_CATALOG.filter((c) => c.hierarchyRole === 'primary').length;
const SUBSKILL_COUNT = CRAFTS_CATALOG.length - PRIMARY_COUNT;

const ROLE_FILTERS: { id: 'all' | 'primary' | 'subskill'; label: string }[] = [
  { id: 'all', label: `الكل (${CRAFTS_CATALOG.length})` },
  { id: 'primary', label: `الحرف الرئيسية (${PRIMARY_COUNT})` },
  { id: 'subskill', label: `التقنيات والتخصصات (${SUBSKILL_COUNT})` },
];

type AvailabilityFilter = 'all' | 'ready' | 'coming_soon' | 'has_3d';

const AVAILABILITY_FILTERS: { id: AvailabilityFilter; label: string }[] = [
  { id: 'all', label: 'جميع الحالات' },
  { id: 'ready', label: 'دروس جاهزة الآن' },
  { id: 'coming_soon', label: 'قريبًا (قيد الإعداد)' },
  { id: 'has_3d', label: 'تدعم ورش 3D' },
];

const WORKSHOP_LABELS: Record<Workshop3DId, string> = {
  'palm-weaving': 'ورشة الخوص 3D',
  'bisht-embroidery': 'ورشة البشت 3D',
  'pottery-wheel': 'ورشة الفخار 3D',
  woodworking: 'ورشة النجارة 3D',
};

export function CraftLibraryView({
  progress,
  initialCategory = 'all',
  onOpenCraft,
  onOpen3DWorkshop,
  onOpenLiveWorkshop,
}: CraftLibraryViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<CraftCategory | 'all'>(initialCategory);
  const [selectedRole, setSelectedRole] = useState<'all' | 'primary' | 'subskill'>('all');
  const [availabilityFilter, setAvailabilityFilter] = useState<AvailabilityFilter>('all');
  const [groupedMode, setGroupedMode] = useState<boolean>(true);

  useEffect(() => {
    setSelectedCategory(initialCategory);
  }, [initialCategory]);

  const filteredCrafts = useMemo(() => {
    let base = filterCrafts(CRAFTS_CATALOG, searchQuery, selectedCategory);
    if (selectedRole === 'primary') {
      base = base.filter((c) => c.hierarchyRole === 'primary');
    } else if (selectedRole === 'subskill') {
      base = base.filter((c) => c.hierarchyRole !== ('primary' as CraftHierarchyRole));
    }

    if (availabilityFilter === 'ready') {
      base = base.filter((c) => c.lessonStatus === 'ready');
    } else if (availabilityFilter === 'coming_soon') {
      base = base.filter((c) => c.lessonStatus === 'coming_soon');
    } else if (availabilityFilter === 'has_3d') {
      base = base.filter((c) => Boolean(c.available3DWorkshopId));
    }
    return base;
  }, [searchQuery, selectedCategory, selectedRole, availabilityFilter]);

  const groupedSections = useMemo(
    () => getCraftsByCategoryGrouped(filteredCrafts),
    [filteredCrafts],
  );

  const handleResetFilters = () => {
    setSearchQuery('');
    setSelectedCategory('all');
    setSelectedRole('all');
    setAvailabilityFilter('all');
  };

  const renderCraftCard = (craft: (typeof CRAFTS_CATALOG)[number]) => {
    const stat = calculateCraftProgress(craft, progress);
    const parentCraft = craft.parentCraftId ? getCraftById(craft.parentCraftId) : undefined;
    const isComingSoon = craft.lessonStatus === 'coming_soon';

    return (
      <article
        key={craft.id}
        data-testid={`craft-card-${craft.id}`}
        className="bg-[#FCFBF8] border border-[#DDD4C2] rounded-lg overflow-hidden flex flex-col justify-between hover:border-[#B88A3B] transition-colors"
      >
        <div>
          <div className="relative aspect-[4/3] bg-[#EFE9DD] overflow-hidden">
            <HeritageImage
              src={craft.imageUrl}
              alt={craft.imageAlt}
              titleFallback={craft.name}
              className="w-full h-full object-cover"
              loading="lazy"
            />
            {isComingSoon && (
              <div className="absolute top-3 right-3 bg-[#0C2119]/92 border border-[#D8B467]/70 text-[#F9F6F0] px-2.5 py-1 rounded text-xs font-semibold flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#D8B467]" aria-hidden="true" />
                <span>قريبًا · سيتم إضافته</span>
              </div>
            )}
          </div>

          <div className="p-5 sm:p-6">
            {/* Clean unboxed metadata row */}
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#5B6B62]">
              <span className="font-mono tabular-nums text-[#0F2E22] font-semibold">
                {craft.accessionCode}
              </span>
              <span aria-hidden="true">·</span>
              <span>{craft.hierarchyRoleLabel}</span>
              <span aria-hidden="true">·</span>
              <span>{craft.difficulty}</span>
              <span aria-hidden="true">·</span>
              <span>{craft.estimatedHours}</span>
            </div>

            <h2 className="font-heritage text-2xl sm:text-[1.7rem] font-bold text-[#0F2E22] mt-2 leading-snug">
              {craft.name}
            </h2>

            <div className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-[#75531C]">
              <span>{craft.region}</span>
              {parentCraft && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>تابعة لحرفة: {parentCraft.name}</span>
                </>
              )}
            </div>

            <p className="mt-3 text-sm text-[#35443C] leading-relaxed line-clamp-3">
              {craft.shortDescription}
            </p>

            {/* Availability & Subskill Summary */}
            <div className="mt-4 pt-3 border-t border-[#EFE9DD] flex flex-wrap items-center justify-between gap-2 text-xs text-[#5B6B62]">
              <span>
                {isComingSoon
                  ? 'دروس مصوّرة: سيتم إضافته قريبًا'
                  : `الفصول التعليمية: ${craft.lessonChapters.length}`}
              </span>
              <div className="flex items-center gap-3">
                {craft.hasCameraTraining && (
                  <span className="inline-flex items-center gap-1 text-[#0F2E22] font-medium">
                    <Camera className="w-3.5 h-3.5 text-[#B88A3B]" aria-hidden="true" />
                    <span>تدريب مباشر</span>
                  </span>
                )}
                {craft.relatedSubskillIds.length > 0 && craft.hierarchyRole === 'primary' && (
                  <span>{craft.relatedSubskillIds.length} مهارات مرتبطة</span>
                )}
              </div>
            </div>

            {/* Progress bar */}
            <div className="mt-3">
              <div className="flex items-center justify-between text-xs text-[#5B6B62] mb-1.5 tabular-nums">
                <span>تقدم المسار</span>
                <span>
                  {stat.completedCount} من {stat.totalSteps} خطوات ({stat.percentage}%)
                </span>
              </div>
              <div className="h-1.5 bg-[#EFE9DD] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#B88A3B] transition-all duration-300"
                  style={{ width: `${stat.percentage}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        <div className="px-5 sm:px-6 py-4 bg-[#F9F6F0] border-t border-[#EFE9DD] flex flex-wrap items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={() => onOpenCraft(craft.id)}
            className="inline-flex items-center gap-2 min-h-[40px] text-sm font-semibold text-[#0F2E22] hover:text-[#966D28] transition-colors cursor-pointer"
          >
            <span>تفاصيل {craft.name}</span>
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          </button>

          <div className="flex items-center gap-2">
            {craft.available3DWorkshopId && (
              <button
                type="button"
                onClick={() => onOpen3DWorkshop(craft.available3DWorkshopId!)}
                aria-label={`فتح ${WORKSHOP_LABELS[craft.available3DWorkshopId]} لحرفة ${craft.name}`}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 bg-[#0F2E22] hover:bg-[#184231] text-[#FCFBF8] text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Box className="w-3.5 h-3.5 text-[#D8B467]" aria-hidden="true" />
                <span>ورشة 3D</span>
              </button>
            )}
            {craft.hasCameraTraining && (
              <button
                type="button"
                onClick={() => onOpenLiveWorkshop(craft.id)}
                aria-label={`تدرّب مع معلّم جذور على ${craft.name}`}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 bg-[#EFE9DD] hover:bg-[#DDD4C2] text-[#0F2E22] text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5 text-[#966D28]" aria-hidden="true" />
                <span>تدرّب مباشر</span>
              </button>
            )}
          </div>
        </div>
      </article>
    );
  };

  return (
    <section className="max-w-[1280px] mx-auto px-5 sm:px-8 py-10 sm:py-14 pb-20">
      {/* Header */}
      <div className="pb-6 border-b border-[#DDD4C2] flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div>
          <p className="text-xs font-medium text-[#966D28] mb-2">
            أرشيف الحرف الأحسائية الموسّع · وضع العرض التجريبي (٣٢ حرفة وتخصصاً عبر ٥ فئات)
          </p>
          <h1 className="font-heritage text-3xl sm:text-5xl font-bold text-[#0F2E22]">
            مكتبة الحرف التراثية
          </h1>
          <p className="mt-3 text-sm sm:text-base text-[#35443C] max-w-2xl leading-relaxed">
            دليل منظم يوثّق الحرف الرئيسية والتقنيات الفرعية وتخصصات المنتجات في واحة الأحساء:
            الملابس والتطريز، حرف النخيل، الفخار والطين، الحرف الخشبية، والحرف المعدنية.
          </p>
        </div>

        <div className="flex flex-col sm:items-end gap-2">
          <div
            data-testid="craft-count-summary"
            className="text-xs sm:text-sm text-[#5B6B62] tabular-nums whitespace-nowrap"
          >
            المعروض: <strong className="text-[#0F2E22]">{filteredCrafts.length}</strong> من{' '}
            {CRAFTS_CATALOG.length} حرفة وتخصص
          </div>
          <button
            type="button"
            onClick={() => setGroupedMode((prev) => !prev)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0F2E22] hover:text-[#966D28] transition-colors cursor-pointer"
          >
            <Layers className="w-3.5 h-3.5 text-[#B88A3B]" aria-hidden="true" />
            <span>{groupedMode ? 'عرض كشبكة موحدة' : 'عرض مصنّف حسب الفئات'}</span>
          </button>
        </div>
      </div>

      {/* Search & Hierarchy Filter */}
      <div className="mt-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-lg">
          <label htmlFor="craft-search-input" className="sr-only">
            ابحث عن حرفة أو تقنية تراثية
          </label>
          <Search
            className="w-4 h-4 text-[#5B6B62] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            id="craft-search-input"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث بالاسم، التقنية، أو الموقع (مثل: الزري، الجريد، القارة، الدلال)..."
            className="w-full min-h-[44px] bg-[#FCFBF8] border border-[#DDD4C2] rounded-md pr-10 pl-10 py-2.5 text-sm text-[#17221D] placeholder:text-[#5B6B62] focus:border-[#B88A3B]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="مسح نص البحث"
              className="absolute left-2.5 top-1/2 -translate-y-1/2 w-8 h-8 inline-flex items-center justify-center text-[#5B6B62] hover:text-[#0F2E22] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Hierarchy Filter */}
        <div
          role="group"
          aria-label="تصفية حسب مستوى الحرفة"
          className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#EFE9DD] border border-[#DDD4C2] rounded-lg"
        >
          {ROLE_FILTERS.map((role) => {
            const active = selectedRole === role.id;
            return (
              <button
                key={role.id}
                type="button"
                onClick={() => setSelectedRole(role.id)}
                aria-pressed={active}
                className={`min-h-[36px] px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#0F2E22] text-[#FCFBF8]'
                    : 'text-[#35443C] hover:text-[#0F2E22] hover:bg-[#FCFBF8]/70'
                }`}
              >
                {role.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Availability Status Filter */}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-[#5B6B62]">حالة المحتوى:</span>
        <div
          role="group"
          aria-label="تصفية حسب توفر الدروس"
          className="inline-flex flex-wrap items-center gap-1.5"
        >
          {AVAILABILITY_FILTERS.map((item) => {
            const active = availabilityFilter === item.id;
            return (
              <button
                key={item.id}
                type="button"
                data-testid={`availability-filter-${item.id}`}
                onClick={() => setAvailabilityFilter(item.id)}
                aria-pressed={active}
                className={`min-h-[32px] px-3 py-1 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#B88A3B] border-[#B88A3B] text-[#FCFBF8] font-semibold'
                    : 'bg-[#FCFBF8] border-[#DDD4C2] text-[#35443C] hover:border-[#B88A3B]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 5 Heritage Category Tabs */}
      <div
        role="group"
        aria-label="تصفية الحرف حسب التصنيف"
        className="mt-4 flex flex-wrap items-center gap-2 pb-4 border-b border-[#EFE9DD]"
      >
        <button
          type="button"
          onClick={() => setSelectedCategory('all')}
          aria-pressed={selectedCategory === 'all'}
          className={`min-h-[40px] px-4 py-2 text-xs sm:text-sm font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            selectedCategory === 'all'
              ? 'bg-[#0F2E22] border-[#0F2E22] text-[#FCFBF8]'
              : 'bg-[#FCFBF8] border-[#DDD4C2] text-[#35443C] hover:border-[#B88A3B] hover:text-[#0F2E22]'
          }`}
        >
          جميع الفئات ({CRAFTS_CATALOG.length})
        </button>

        {CRAFT_CATEGORIES.map((cat) => {
          const active = selectedCategory === cat.id;
          const catCount = CRAFTS_CATALOG.filter((c) => c.category === cat.id).length;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              aria-pressed={active}
              className={`min-h-[40px] px-4 py-2 text-xs sm:text-sm font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-[#0F2E22] border-[#0F2E22] text-[#FCFBF8]'
                  : 'bg-[#FCFBF8] border-[#DDD4C2] text-[#35443C] hover:border-[#B88A3B] hover:text-[#0F2E22]'
              }`}
            >
              {cat.label} ({catCount})
            </button>
          );
        })}
      </div>

      {/* Results Area */}
      {filteredCrafts.length === 0 ? (
        <div className="mt-12 bg-[#FCFBF8] border border-[#DDD4C2] rounded-lg p-10 text-center">
          <h2 className="font-heritage text-2xl font-bold text-[#0F2E22]">
            لم يتم العثور على حرفة مطابقة
          </h2>
          <p className="mt-2 text-sm text-[#5B6B62]">
            جرّب البحث بكلمة أخرى مثل «الزري»، «السلال»، «الدوغة»، «الأبواب»، أو أعد عرض جميع الحرف.
          </p>
          <button
            type="button"
            onClick={handleResetFilters}
            className="mt-5 min-h-[42px] px-5 py-2 bg-[#0F2E22] hover:bg-[#184231] text-[#FCFBF8] text-sm font-semibold rounded-md transition-colors cursor-pointer"
          >
            عرض جميع الحرف ({CRAFTS_CATALOG.length})
          </button>
        </div>
      ) : groupedMode ? (
        <div data-testid="craft-library-grid" className="mt-10 space-y-14">
          {groupedSections.map((group) => (
            <div key={group.id} data-testid={`category-section-${group.id}`}>
              <div className="pb-4 border-b border-[#DDD4C2] flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                <div>
                  <h2 className="font-heritage text-2xl sm:text-3xl font-bold text-[#0F2E22]">
                    {group.label}
                  </h2>
                  <p className="mt-1 text-xs sm:text-sm text-[#5B6B62] max-w-2xl">
                    {group.summary}
                  </p>
                </div>
                <span className="text-xs font-medium text-[#75531C] tabular-nums whitespace-nowrap">
                  {group.items.length} مسارات وتخصصات
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7 mt-6">
                {group.items.map(renderCraftCard)}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div
          data-testid="craft-library-grid"
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7 mt-8"
        >
          {filteredCrafts.map(renderCraftCard)}
        </div>
      )}
    </section>
  );
}
