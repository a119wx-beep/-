import { useMemo, useState } from 'react';
import {
  BadgeCheck,
  Briefcase,
  CheckCircle2,
  Clock,
  MapPin,
  Search,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import {
  AVAILABILITY_LABELS,
  VERIFICATION_LABELS,
  filterArtisans,
  isArtisanIndependentlyCertified,
} from '../../business/businessRules';
import { CRAFTS_CATALOG, getCraftById } from '../../data/crafts';
import type {
  ArtisanAvailabilityStatus,
  ArtisanProfile,
  PortfolioWorkItem,
} from '../../types/business';
import { HeritageImage } from '../HeritageImage';

interface ArtisanDirectoryPanelProps {
  artisans: ArtisanProfile[];
  portfolios: PortfolioWorkItem[];
  onRequestArtisan: (artisan: ArtisanProfile) => void;
  onOpenCraft: (craftId: string) => void;
}

export function ArtisanDirectoryPanel({
  artisans,
  portfolios,
  onRequestArtisan,
  onOpenCraft,
}: ArtisanDirectoryPanelProps) {
  const [query, setQuery] = useState('');
  const [craftFilter, setCraftFilter] = useState<string>('all');
  const [availabilityFilter, setAvailabilityFilter] = useState<ArtisanAvailabilityStatus | 'all'>('all');
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [selectedArtisan, setSelectedArtisan] = useState<ArtisanProfile | null>(null);

  const representedCraftIds = useMemo(() => {
    const ids = new Set<string>();
    for (const a of artisans) {
      ids.add(a.primaryCraftId);
      for (const s of a.secondaryCraftIds) ids.add(s);
    }
    return Array.from(ids);
  }, [artisans]);

  const filteredArtisans = useMemo(
    () =>
      filterArtisans(artisans, {
        query,
        craftId: craftFilter,
        availability: availabilityFilter,
        verifiedOnly,
      }),
    [artisans, query, craftFilter, availabilityFilter, verifiedOnly],
  );

  const selectedArtisanWorks = useMemo(() => {
    if (!selectedArtisan) return [];
    return portfolios.filter((p) => p.artisanId === selectedArtisan.id);
  }, [portfolios, selectedArtisan]);

  return (
    <div className="space-y-6">
      {/* Policy clarification line: never auto-certify learners via AI */}
      <div className="bg-[#FCFBF8] border border-[#DDD4C2] rounded-lg px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#35443C]">
        <div className="flex items-start gap-2">
          <BadgeCheck className="w-4 h-4 text-[#0F2E22] shrink-0 mt-0.5" aria-hidden="true" />
          <p>
            <strong className="text-[#0F2E22]">سياسة التوثيق المهني في جُذور:</strong> لا يُصنَّف المتدربون تلقائياً كحرفيين معتمدين بناءً على التقييمات الذكية أو إتمام الدروس فقط؛ وتظهر شارة الاعتماد المهني حصراً للحرفيين الموثّقين عبر جهة أو مراجعة مستقلة.
          </p>
        </div>
        <span className="text-[#5B6B62] whitespace-nowrap tabular-nums shrink-0">
          {filteredArtisans.length} من {artisans.length} ملف
        </span>
      </div>

      {/* Filter Bar */}
      <div className="bg-[#FCFBF8] border border-[#DDD4C2] rounded-lg p-4 grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
        <div className="md:col-span-4 relative">
          <Search
            className="w-4 h-4 text-[#5B6B62] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحث باسم الحرفي، المهارة، أو المنتج..."
            aria-label="البحث في دليل الحرفيين"
            className="w-full min-h-[40px] pr-9 pl-3 py-2 text-sm bg-[#F9F6F0] border border-[#DDD4C2] rounded-md text-[#17221D] placeholder:text-[#76847C] focus:outline-none focus:border-[#0F2E22]"
          />
        </div>

        <div className="md:col-span-3">
          <select
            value={craftFilter}
            onChange={(e) => setCraftFilter(e.target.value)}
            aria-label="تصفية حسب الحرفة"
            className="w-full min-h-[40px] px-3 py-2 text-sm bg-[#F9F6F0] border border-[#DDD4C2] rounded-md text-[#17221D] focus:outline-none focus:border-[#0F2E22]"
          >
            <option value="all">جميع الحرف ({representedCraftIds.length})</option>
            {representedCraftIds.map((craftId) => {
              const craft = getCraftById(craftId) ?? CRAFTS_CATALOG.find((c) => c.id === craftId);
              return (
                <option key={craftId} value={craftId}>
                  {craft ? craft.name : craftId}
                </option>
              );
            })}
          </select>
        </div>

        <div className="md:col-span-3">
          <select
            value={availabilityFilter}
            onChange={(e) =>
              setAvailabilityFilter(e.target.value as ArtisanAvailabilityStatus | 'all')
            }
            aria-label="تصفية حسب التوفر التجاري"
            className="w-full min-h-[40px] px-3 py-2 text-sm bg-[#F9F6F0] border border-[#DDD4C2] rounded-md text-[#17221D] focus:outline-none focus:border-[#0F2E22]"
          >
            <option value="all">جميع حالات التوفر</option>
            <option value="available">متاح للطلبات التجارية</option>
            <option value="limited">متاح بسعة محدودة</option>
            <option value="booked">مكتمل الحجز حالياً</option>
          </select>
        </div>

        <div className="md:col-span-2 flex items-center justify-end">
          <label className="inline-flex items-center gap-2 text-xs font-medium text-[#17221D] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={verifiedOnly}
              onChange={(e) => setVerifiedOnly(e.target.checked)}
              className="w-4 h-4 accent-[#0F2E22] rounded cursor-pointer"
            />
            <span>الموثّقون فقط</span>
          </label>
        </div>
      </div>

      {/* Artisan Cards Grid */}
      {filteredArtisans.length === 0 ? (
        <div className="bg-[#FCFBF8] border border-[#DDD4C2] rounded-lg p-10 text-center space-y-3">
          <p className="font-heritage text-xl font-bold text-[#0F2E22]">
            لا توجد ملفات مطابقة لمعايير التصفية الحالية
          </p>
          <p className="text-sm text-[#5B6B62]">
            جرّب إزالة أحد الفلاتر لعرض جميع الحرفيين والمتدربين المسجّلين في الدليل.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setCraftFilter('all');
              setAvailabilityFilter('all');
              setVerifiedOnly(false);
            }}
            className="px-4 py-2 text-sm font-semibold bg-[#0F2E22] text-[#FCFBF8] rounded-md hover:bg-[#184231] cursor-pointer"
          >
            إعادة ضبط التصفية
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredArtisans.map((artisan) => {
            const primaryCraft = getCraftById(artisan.primaryCraftId);
            const verified = isArtisanIndependentlyCertified(artisan);
            const verMeta = VERIFICATION_LABELS[artisan.verificationStatus];
            const worksCount = portfolios.filter((p) => p.artisanId === artisan.id).length;

            return (
              <article
                key={artisan.id}
                className="bg-[#FCFBF8] border border-[#DDD4C2] rounded-lg overflow-hidden flex flex-col justify-between hover:border-[#B88A3B] transition-colors"
              >
                <div>
                  {/* Top visual header */}
                  <div className="flex items-start gap-4 p-5 border-b border-[#EFE9DD]">
                    <div className="w-20 h-20 rounded-md overflow-hidden border border-[#DDD4C2] shrink-0">
                      <HeritageImage
                        src={artisan.avatarImage}
                        alt={artisan.name}
                        titleFallback={artisan.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="font-heritage text-xl font-bold text-[#0F2E22] leading-snug">
                            {artisan.name}
                          </h3>
                          <p className="text-xs text-[#5B6B62] flex items-center gap-1.5 mt-0.5">
                            <MapPin className="w-3.5 h-3.5 text-[#966D28] shrink-0" aria-hidden="true" />
                            <span>{artisan.cityArea}</span>
                            <span>·</span>
                            <span>{primaryCraft?.name ?? artisan.primaryCraftId}</span>
                          </p>
                        </div>
                        {artisan.isDemoSample && (
                          <span className="text-[11px] font-medium text-[#5B6B62] shrink-0">
                            نموذج توضيحي
                          </span>
                        )}
                      </div>

                      {/* Strict Verification Distinction */}
                      <div
                        className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                          verified ? 'text-[#156534]' : 'text-[#8A5A12]'
                        }`}
                      >
                        {verified ? (
                          <BadgeCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                        ) : (
                          <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
                        )}
                        <span>{verMeta.labelAr}</span>
                      </div>
                    </div>
                  </div>

                  {/* Details body */}
                  <div className="p-5 space-y-3.5 text-sm">
                    <p className="text-[#17221D] leading-relaxed">{artisan.headline}</p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs border-y border-[#EFE9DD] py-3">
                      <div>
                        <span className="text-[#5B6B62] block">التوفر التجاري</span>
                        <span className="font-semibold text-[#0F2E22] mt-0.5 block">
                          {AVAILABILITY_LABELS[artisan.availability]}
                        </span>
                      </div>
                      <div>
                        <span className="text-[#5B6B62] block">الطاقة الإنتاجية المصرّح بها</span>
                        <span className="font-semibold text-[#0F2E22] mt-0.5 block">
                          {artisan.productionCapacityLabel ?? 'حسب الاتفاق'}
                        </span>
                      </div>
                    </div>

                    {/* Skills & Learning Achievements */}
                    <div className="space-y-1.5 text-xs">
                      <p className="text-[#5B6B62] font-medium">
                        المهارات: <span className="text-[#17221D] font-normal">{artisan.skills.join(' · ')}</span>
                      </p>
                      {artisan.learningAchievements.length > 0 && (
                        <p className="text-[#5B6B62] font-medium">
                          إنجازات التعلّم:{' '}
                          <span className="text-[#35443C] font-normal">
                            {artisan.learningAchievements[0]}
                          </span>
                        </p>
                      )}
                      {verified && artisan.independentVerificationAuthority && (
                        <p className="text-[#156534] font-medium">
                          جهة الاعتماد المستقلة: {artisan.independentVerificationAuthority}
                          {artisan.independentVerificationRef ? ` (${artisan.independentVerificationRef})` : ''}
                        </p>
                      )}
                    </div>

                    {/* Product example preview */}
                    {artisan.productExamples[0] && (
                      <div className="bg-[#F9F6F0] border border-[#EFE9DD] rounded-md px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs">
                        <div className="min-w-0">
                          <span className="text-[#5B6B62] block">مثال منتج ({worksCount} أعمال بالمعرض)</span>
                          <span className="font-semibold text-[#0F2E22] block truncate">
                            {artisan.productExamples[0].title}
                          </span>
                        </div>
                        <div className="text-left shrink-0 tabular-nums">
                          <span className="font-bold text-[#966D28] block">
                            {artisan.productExamples[0].unitEstimateSar.toLocaleString('ar-SA')} ر.س
                          </span>
                          <span className="text-[#5B6B62]">
                            أدنى كمية: {artisan.productExamples[0].minOrderQty}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Footer Actions */}
                <div className="px-5 py-3.5 bg-[#F4EFE4] border-t border-[#DDD4C2] flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setSelectedArtisan(artisan)}
                    className="text-xs font-semibold text-[#0F2E22] hover:text-[#966D28] cursor-pointer py-1.5"
                  >
                    عرض الملف الكامل والأعمال
                  </button>
                  <button
                    type="button"
                    onClick={() => onRequestArtisan(artisan)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#0F2E22] hover:bg-[#184231] text-[#FCFBF8] rounded-md transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Briefcase className="w-3.5 h-3.5 text-[#D8B467]" aria-hidden="true" />
                    <span>{artisan.contactChannelLabel}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Artisan Full Profile Modal */}
      {selectedArtisan && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`ملف الحرفي ${selectedArtisan.name}`}
          className="fixed inset-0 z-50 bg-[#081C15]/60 flex items-center justify-center p-4"
        >
          <div className="bg-[#FCFBF8] border border-[#DDD4C2] rounded-xl max-w-3xl w-full max-h-[88vh] overflow-y-auto">
            <div className="sticky top-0 bg-[#0F2E22] text-[#FCFBF8] px-6 py-4 flex items-center justify-between gap-4 border-b border-[#184231]">
              <div>
                <h3 className="font-heritage text-2xl font-bold">{selectedArtisan.name}</h3>
                <p className="text-xs text-[#DDD4C2] mt-0.5">
                  {selectedArtisan.cityArea} · {getCraftById(selectedArtisan.primaryCraftId)?.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedArtisan(null)}
                aria-label="إغلاق ملف الحرفي"
                className="w-9 h-9 rounded-md bg-[#184231] hover:bg-[#235943] text-[#FCFBF8] inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-6">
              {/* Verification Box */}
              <div className="bg-[#F9F6F0] border border-[#DDD4C2] rounded-lg p-4 space-y-1.5">
                <div className="flex items-center gap-2 text-sm font-bold text-[#0F2E22]">
                  {isArtisanIndependentlyCertified(selectedArtisan) ? (
                    <BadgeCheck className="w-4 h-4 text-[#156534]" aria-hidden="true" />
                  ) : (
                    <ShieldAlert className="w-4 h-4 text-[#8A5A12]" aria-hidden="true" />
                  )}
                  <span>{VERIFICATION_LABELS[selectedArtisan.verificationStatus].labelAr}</span>
                </div>
                <p className="text-xs text-[#35443C]">
                  {VERIFICATION_LABELS[selectedArtisan.verificationStatus].helperAr}
                </p>
                {isArtisanIndependentlyCertified(selectedArtisan) &&
                  selectedArtisan.independentVerificationAuthority && (
                    <p className="text-xs text-[#156534] font-medium pt-1">
                      المرجع: {selectedArtisan.independentVerificationAuthority} · رقم التوثيق:{' '}
                      <span className="tabular-nums">{selectedArtisan.independentVerificationRef}</span> · تاريخ:{' '}
                      <span className="tabular-nums">{selectedArtisan.independentVerifiedAt}</span>
                    </p>
                  )}
              </div>

              {/* Bio & Capacity */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-sm">
                <div className="space-y-2">
                  <h4 className="font-heritage text-lg font-bold text-[#0F2E22]">نبذة والمهارات</h4>
                  <p className="text-[#35443C] leading-relaxed">{selectedArtisan.bio}</p>
                  <ul className="space-y-1 pt-1 text-xs text-[#17221D]">
                    {selectedArtisan.skills.map((skill) => (
                      <li key={skill} className="flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#0F2E22] shrink-0" aria-hidden="true" />
                        <span>{skill}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="space-y-2">
                  <h4 className="font-heritage text-lg font-bold text-[#0F2E22]">
                    الطاقة الإنتاجية وإنجازات التعلّم
                  </h4>
                  <p className="text-xs text-[#35443C]">
                    <strong className="text-[#0F2E22]">السعة:</strong>{' '}
                    {selectedArtisan.productionCapacityLabel ?? 'تُحدد حسب مواصفات الطلب'}
                  </p>
                  <p className="text-xs text-[#35443C]">
                    <strong className="text-[#0F2E22]">التوفر:</strong>{' '}
                    {selectedArtisan.availabilityNote}
                  </p>
                  <div className="pt-2 space-y-1">
                    {selectedArtisan.learningAchievements.map((ach) => (
                      <p key={ach} className="text-xs text-[#35443C] flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-[#B88A3B] shrink-0" aria-hidden="true" />
                        <span>{ach}</span>
                      </p>
                    ))}
                  </div>
                </div>
              </div>

              {/* Product Examples Table */}
              <div>
                <h4 className="font-heritage text-lg font-bold text-[#0F2E22] mb-2.5">
                  أمثلة المنتجات والأسعار التقديرية
                </h4>
                <div className="overflow-x-auto border border-[#DDD4C2] rounded-lg">
                  <table className="w-full text-xs text-right">
                    <thead className="bg-[#F4EFE4] text-[#35443C] border-b border-[#DDD4C2]">
                      <tr>
                        <th className="py-2.5 px-3 font-semibold">المنتج</th>
                        <th className="py-2.5 px-3 font-semibold">السعر التقديري / قطعة</th>
                        <th className="py-2.5 px-3 font-semibold">الحد الأدنى للطلب</th>
                        <th className="py-2.5 px-3 font-semibold">مدة التنفيذ المعتادة</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFE9DD] tabular-nums">
                      {selectedArtisan.productExamples.map((prod) => (
                        <tr key={prod.id}>
                          <td className="py-2.5 px-3 font-medium text-[#17221D]">{prod.title}</td>
                          <td className="py-2.5 px-3 font-semibold text-[#966D28]">
                            {prod.unitEstimateSar.toLocaleString('ar-SA')} ر.س
                          </td>
                          <td className="py-2.5 px-3 text-[#35443C]">{prod.minOrderQty} قطعة</td>
                          <td className="py-2.5 px-3 text-[#35443C]">
                            <span className="inline-flex items-center gap-1">
                              <Clock className="w-3.5 h-3.5 text-[#5B6B62]" aria-hidden="true" />
                              {prod.leadTimeDays} يوماً
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Uploaded Portfolio Items */}
              {selectedArtisanWorks.length > 0 && (
                <div>
                  <h4 className="font-heritage text-lg font-bold text-[#0F2E22] mb-2.5">
                    أعمال مرفوعة في المعرض ({selectedArtisanWorks.length})
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {selectedArtisanWorks.map((work) => (
                      <div
                        key={work.id}
                        className="border border-[#DDD4C2] rounded-lg overflow-hidden bg-[#F9F6F0]"
                      >
                        <div className="aspect-[16/10] overflow-hidden">
                          <HeritageImage
                            src={work.imageUrl}
                            alt={work.title}
                            titleFallback={work.title}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="p-3 space-y-1">
                          <p className="text-sm font-semibold text-[#0F2E22]">{work.title}</p>
                          <p className="text-xs text-[#5B6B62]">{work.dimensionsOrMaterials}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Modal Actions */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#DDD4C2]">
                <button
                  type="button"
                  onClick={() => {
                    const craftId = selectedArtisan.primaryCraftId;
                    setSelectedArtisan(null);
                    onOpenCraft(craftId);
                  }}
                  className="text-xs font-semibold text-[#0F2E22] underline underline-offset-4 hover:text-[#966D28] cursor-pointer"
                >
                  استكشاف مسار تعلّم {getCraftById(selectedArtisan.primaryCraftId)?.name}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = selectedArtisan;
                    setSelectedArtisan(null);
                    onRequestArtisan(target);
                  }}
                  className="px-5 py-2.5 text-sm font-semibold bg-[#0F2E22] hover:bg-[#184231] text-[#FCFBF8] rounded-md cursor-pointer"
                >
                  إرسال طلب منتج مخصص لهذا الحرفي
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
