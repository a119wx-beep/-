import { type ChangeEvent, type FormEvent, useMemo, useState } from 'react';
import { BadgeCheck, ImagePlus, Plus, Upload, X } from 'lucide-react';
import { isArtisanIndependentlyCertified } from '../../business/businessRules';
import { CRAFTS_CATALOG, getCraftById } from '../../data/crafts';
import { compressImageFileToDataUrl } from '../../services/businessStorage';
import type { ArtisanProfile, PortfolioWorkItem } from '../../types/business';
import { HeritageImage } from '../HeritageImage';

interface ArtisanPortfolioPanelProps {
  artisans: ArtisanProfile[];
  portfolios: PortfolioWorkItem[];
  onAddPortfolioWork: (work: Omit<PortfolioWorkItem, 'id' | 'uploadedAt' | 'isDemoSample'>) => void;
  onRequestArtisan: (artisan: ArtisanProfile) => void;
}

export function ArtisanPortfolioPanel({
  artisans,
  portfolios,
  onAddPortfolioWork,
  onRequestArtisan,
}: ArtisanPortfolioPanelProps) {
  const [craftFilter, setCraftFilter] = useState<string>('all');
  const [artisanFilter, setArtisanFilter] = useState<string>('all');
  const [showUploadForm, setShowUploadForm] = useState(false);

  // Upload form state
  const [artisanId, setArtisanId] = useState<string>(artisans[0]?.id ?? '');
  const [craftId, setCraftId] = useState<string>('saf-al-khous');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dimensionsOrMaterials, setDimensionsOrMaterials] = useState('');
  const [productionTimeLabel, setProductionTimeLabel] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isCompressing, setIsCompressing] = useState(false);

  const artisanMap = useMemo(
    () => new Map(artisans.map((a) => [a.id, a])),
    [artisans],
  );

  const filteredWorks = useMemo(() => {
    return portfolios.filter((item) => {
      if (craftFilter !== 'all' && item.craftId !== craftFilter) return false;
      if (artisanFilter !== 'all' && item.artisanId !== artisanFilter) return false;
      return true;
    });
  }, [portfolios, craftFilter, artisanFilter]);

  const handleImageSelect = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    setIsCompressing(true);
    try {
      const dataUrl = await compressImageFileToDataUrl(file);
      setImageUrl(dataUrl);
    } catch (err: unknown) {
      setUploadError(err instanceof Error ? err.message : 'تعذّر تحميل الصورة.');
    } finally {
      setIsCompressing(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setUploadError(null);
    if (!artisanId) {
      setUploadError('يرجى اختيار الحرفي أو المتدرب صاحب العمل.');
      return;
    }
    if (title.trim().length < 4) {
      setUploadError('يرجى كتابة عنوان واضح للعمل الحرفي.');
      return;
    }
    if (description.trim().length < 8) {
      setUploadError('يرجى إضافة وصف موجز لخامة العمل وتفاصيله.');
      return;
    }
    if (!imageUrl) {
      setUploadError('يرجى رفع صورة فعلية للعمل الحرفي قبل الحفظ.');
      return;
    }

    onAddPortfolioWork({
      artisanId,
      craftId,
      title: title.trim(),
      description: description.trim(),
      imageUrl,
      dimensionsOrMaterials: dimensionsOrMaterials.trim() || 'خامات تراثية أحسائية طبيعية',
      productionTimeLabel: productionTimeLabel.trim() || 'حسب الكمية المطلوبة',
    });

    setTitle('');
    setDescription('');
    setDimensionsOrMaterials('');
    setProductionTimeLabel('');
    setImageUrl('');
    setShowUploadForm(false);
  };

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="bg-[#FCFBF8] border border-[#DDD4C2] rounded-lg p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <select
            value={craftFilter}
            onChange={(e) => setCraftFilter(e.target.value)}
            aria-label="تصفية الأعمال حسب الحرفة"
            className="min-h-[40px] px-3 py-2 text-sm bg-[#F9F6F0] border border-[#DDD4C2] rounded-md text-[#17221D]"
          >
            <option value="all">جميع الحرف ({portfolios.length} عمل)</option>
            {CRAFTS_CATALOG.map((craft) => (
              <option key={craft.id} value={craft.id}>
                {craft.name}
              </option>
            ))}
          </select>

          <select
            value={artisanFilter}
            onChange={(e) => setArtisanFilter(e.target.value)}
            aria-label="تصفية الأعمال حسب الحرفي"
            className="min-h-[40px] px-3 py-2 text-sm bg-[#F9F6F0] border border-[#DDD4C2] rounded-md text-[#17221D]"
          >
            <option value="all">جميع الحرفيين</option>
            {artisans.map((artisan) => (
              <option key={artisan.id} value={artisan.id}>
                {artisan.name}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={() => setShowUploadForm((prev) => !prev)}
          className="inline-flex items-center justify-center gap-2 min-h-[40px] px-4 py-2 text-sm font-semibold bg-[#0F2E22] hover:bg-[#184231] text-[#FCFBF8] rounded-md cursor-pointer whitespace-nowrap"
        >
          {showUploadForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4 text-[#D8B467]" />}
          <span>{showUploadForm ? 'إغلاق نموذج الرفع' : 'رفع عمل جديد للمعرض'}</span>
        </button>
      </div>

      {/* Functional Upload Portfolio Item Form */}
      {showUploadForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-[#FCFBF8] border border-[#B88A3B] rounded-lg p-5 space-y-4"
        >
          <div>
            <h3 className="font-heritage text-xl font-bold text-[#0F2E22]">
              رفع عمل فعلي إلى معرض أعمال الحرفيين
            </h3>
            <p className="text-xs text-[#5B6B62] mt-0.5">
              تُحفظ الأعمال المرفوعة وتُربط بملف الحرفي مباشرة ليتمكن التجار من معاينتها وطلب منتجات مماثلة.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="block space-y-1 text-xs font-semibold text-[#17221D]">
              <span>الحرفي / المتدرب</span>
              <select
                value={artisanId}
                onChange={(e) => setArtisanId(e.target.value)}
                className="w-full min-h-[40px] px-3 py-2 text-sm font-normal bg-[#F9F6F0] border border-[#DDD4C2] rounded-md"
              >
                {artisans.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({getCraftById(a.primaryCraftId)?.name})
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1 text-xs font-semibold text-[#17221D]">
              <span>الحرفة التراثية</span>
              <select
                value={craftId}
                onChange={(e) => setCraftId(e.target.value)}
                className="w-full min-h-[40px] px-3 py-2 text-sm font-normal bg-[#F9F6F0] border border-[#DDD4C2] rounded-md"
              >
                {CRAFTS_CATALOG.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1 text-xs font-semibold text-[#17221D]">
              <span>عنوان العمل الحرفي</span>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="مثال: سلة هدايا خوصية بجديلة ملونة"
                className="w-full min-h-[40px] px-3 py-2 text-sm font-normal bg-[#F9F6F0] border border-[#DDD4C2] rounded-md"
              />
            </label>

            <label className="block space-y-1 text-xs font-semibold text-[#17221D]">
              <span>الخامات والمقاسات</span>
              <input
                type="text"
                value={dimensionsOrMaterials}
                onChange={(e) => setDimensionsOrMaterials(e.target.value)}
                placeholder="مثال: خوص طبيعي · ٢٠ × ٢٠ سم"
                className="w-full min-h-[40px] px-3 py-2 text-sm font-normal bg-[#F9F6F0] border border-[#DDD4C2] rounded-md"
              />
            </label>

            <label className="block space-y-1 text-xs font-semibold text-[#17221D] md:col-span-2">
              <span>وصف العمل</span>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="صف خطوات التشطيب والاستخدام التجاري المناسب لهذه القطعة..."
                className="w-full px-3 py-2 text-sm font-normal bg-[#F9F6F0] border border-[#DDD4C2] rounded-md"
              />
            </label>

            <label className="block space-y-1 text-xs font-semibold text-[#17221D]">
              <span>مدة التنفيذ التقديرية</span>
              <input
                type="text"
                value={productionTimeLabel}
                onChange={(e) => setProductionTimeLabel(e.target.value)}
                placeholder="مثال: ١٢ يوماً لكل ٥٠ قطعة"
                className="w-full min-h-[40px] px-3 py-2 text-sm font-normal bg-[#F9F6F0] border border-[#DDD4C2] rounded-md"
              />
            </label>

            <div className="space-y-1">
              <span className="block text-xs font-semibold text-[#17221D]">صورة العمل (PNG / JPG / WebP)</span>
              <label className="flex items-center justify-center gap-2 min-h-[40px] px-3 py-2 text-xs font-semibold bg-[#F4EFE4] hover:bg-[#EFE9DD] border border-dashed border-[#B88A3B] rounded-md text-[#0F2E22] cursor-pointer">
                <Upload className="w-4 h-4 text-[#966D28]" aria-hidden="true" />
                <span>{isCompressing ? 'جاري تجهيز الصورة...' : imageUrl ? 'تم إرفاق الصورة — استبدال' : 'اختر صورة العمل من جهازك'}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleImageSelect}
                  className="sr-only"
                />
              </label>
            </div>
          </div>

          {imageUrl && (
            <div className="flex items-center gap-3 bg-[#F9F6F0] border border-[#DDD4C2] rounded-md p-2.5">
              <img src={imageUrl} alt="معاينة العمل" className="w-16 h-16 rounded object-cover" />
              <div className="text-xs text-[#35443C]">
                <p className="font-semibold text-[#0F2E22]">معاينة الصورة المرفوعة جاهزة</p>
                <button
                  type="button"
                  onClick={() => setImageUrl('')}
                  className="text-[#991B1B] underline mt-0.5 cursor-pointer"
                >
                  إزالة الصورة
                </button>
              </div>
            </div>
          )}

          {uploadError && (
            <p role="alert" className="text-xs font-medium text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-md px-3 py-2">
              {uploadError}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setShowUploadForm(false)}
              className="px-4 py-2 text-xs font-semibold text-[#35443C] hover:text-[#0F2E22] cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold bg-[#0F2E22] hover:bg-[#184231] text-[#FCFBF8] rounded-md cursor-pointer"
            >
              <ImagePlus className="w-4 h-4 text-[#D8B467]" aria-hidden="true" />
              <span>حفظ في معرض الأعمال</span>
            </button>
          </div>
        </form>
      )}

      {/* Portfolio Grid */}
      {filteredWorks.length === 0 ? (
        <div className="bg-[#FCFBF8] border border-[#DDD4C2] rounded-lg p-10 text-center space-y-2">
          <p className="font-heritage text-xl font-bold text-[#0F2E22]">
            لا توجد أعمال مرفوعة ضمن هذه التصفية
          </p>
          <p className="text-sm text-[#5B6B62]">
            يمكنك رفع عمل جديد من الزر أعلاه أو عرض جميع الحرف.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredWorks.map((work) => {
            const artisan = artisanMap.get(work.artisanId);
            const craft = getCraftById(work.craftId);
            const verified = artisan ? isArtisanIndependentlyCertified(artisan) : false;

            return (
              <article
                key={work.id}
                className="bg-[#FCFBF8] border border-[#DDD4C2] rounded-lg overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <div className="aspect-[16/10] bg-[#EFE9DD] overflow-hidden relative">
                    <HeritageImage
                      src={work.imageUrl}
                      alt={work.title}
                      titleFallback={work.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[#5B6B62]">
                      <span>{craft?.name ?? work.craftId}</span>
                      <span className="tabular-nums">
                        {work.isDemoSample ? 'عينة توضيحية' : `رُفع ${work.uploadedAt.slice(0, 10)}`}
                      </span>
                    </div>
                    <h3 className="font-heritage text-lg font-bold text-[#0F2E22] leading-snug">
                      {work.title}
                    </h3>
                    <p className="text-xs text-[#35443C] leading-relaxed">{work.description}</p>
                    <p className="text-[11px] text-[#5B6B62] pt-1">
                      {work.dimensionsOrMaterials} · {work.productionTimeLabel}
                    </p>
                  </div>
                </div>

                {artisan && (
                  <div className="px-4 py-3 bg-[#F4EFE4] border-t border-[#DDD4C2] flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#0F2E22] truncate flex items-center gap-1">
                        <span>{artisan.name}</span>
                        {verified && (
                          <BadgeCheck
                            className="w-3.5 h-3.5 text-[#156534] shrink-0"
                            aria-label="حرفي موثّق عبر جهة مستقلة"
                          />
                        )}
                      </p>
                      <p className="text-[11px] text-[#5B6B62] truncate">
                        {verified ? 'موثّق عبر جهة مستقلة' : 'غير معتمد مهنياً بعد'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRequestArtisan(artisan)}
                      className="px-3 py-1.5 text-xs font-semibold bg-[#0F2E22] hover:bg-[#184231] text-[#FCFBF8] rounded-md cursor-pointer whitespace-nowrap"
                    >
                      اطلب مثله
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
