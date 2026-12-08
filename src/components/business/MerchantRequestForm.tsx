import { type ChangeEvent, useEffect, useState } from 'react';
import { Calendar, FileText, Save, Send, Trash2, Upload } from 'lucide-react';
import {
  REQUEST_KIND_LABELS,
  validateMerchantRequestDraft,
} from '../../business/businessRules';
import { CRAFTS_CATALOG, getCraftById } from '../../data/crafts';
import { compressImageFileToDataUrl } from '../../services/businessStorage';
import type { ArtisanProfile, RequestKind, RequestStatus } from '../../types/business';

interface MerchantRequestFormProps {
  defaultKind: RequestKind;
  preselectedArtisan?: ArtisanProfile | null;
  artisans: ArtisanProfile[];
  onClearPreselectedArtisan?: () => void;
  onCreateRequest: (payload: {
    kind: RequestKind;
    title: string;
    requesterName: string;
    organizationName: string;
    craftId: string;
    productSummary: string;
    quantity: number;
    specifications: string;
    budgetSar: number;
    requestedDeliveryDate: string;
    referenceImages: string[];
    targetArtisanId?: string;
    initialStatus: Extract<RequestStatus, 'draft' | 'published'>;
  }) => void;
}

const DEFAULT_DELIVERY_DATE = '2026-07-01';

export function MerchantRequestForm({
  defaultKind,
  preselectedArtisan,
  artisans,
  onClearPreselectedArtisan,
  onCreateRequest,
}: MerchantRequestFormProps) {
  const [kind, setKind] = useState<RequestKind>(defaultKind);
  const [title, setTitle] = useState('');
  const [requesterName, setRequesterName] = useState('');
  const [organizationName, setOrganizationName] = useState('');
  const [craftId, setCraftId] = useState<string>(
    preselectedArtisan?.primaryCraftId ?? 'saf-al-khous',
  );
  const [targetArtisanId, setTargetArtisanId] = useState<string>(preselectedArtisan?.id ?? '');
  const [productSummary, setProductSummary] = useState('');
  const [quantity, setQuantity] = useState<string>('50');
  const [budgetSar, setBudgetSar] = useState<string>('4500');
  const [requestedDeliveryDate, setRequestedDeliveryDate] = useState<string>(DEFAULT_DELIVERY_DATE);
  const [specifications, setSpecifications] = useState('');
  const [referenceImages, setReferenceImages] = useState<string[]>([]);
  const [errors, setErrors] = useState<string[]>([]);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isCompressing, setIsCompressing] = useState(false);

  useEffect(() => {
    setKind(defaultKind);
  }, [defaultKind]);

  useEffect(() => {
    if (preselectedArtisan) {
      setCraftId(preselectedArtisan.primaryCraftId);
      setTargetArtisanId(preselectedArtisan.id);
      if (!title) {
        const craftName = getCraftById(preselectedArtisan.primaryCraftId)?.name ?? 'منتج تراثي';
        setTitle(`طلب منتج مخصص في ${craftName} عبر ${preselectedArtisan.name}`);
      }
    }
  }, [preselectedArtisan, title]);

  const handleImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []).slice(0, Math.max(0, 4 - referenceImages.length));
    if (files.length === 0) return;
    setUploadError(null);
    setIsCompressing(true);
    try {
      const encoded: string[] = [];
      for (const file of files) {
        const url = await compressImageFileToDataUrl(file);
        encoded.push(url);
      }
      setReferenceImages((prev) => [...prev, ...encoded].slice(0, 4));
    } catch (err: unknown) {
      setUploadError(err instanceof Error ? err.message : 'تعذّر معالجة الصور المرجعية.');
    } finally {
      setIsCompressing(false);
      e.target.value = '';
    }
  };

  const handleSubmitWithStatus = (initialStatus: 'draft' | 'published') => {
    const numericQty = Number(quantity);
    const numericBudget = Number(budgetSar);
    const draft = {
      kind,
      title: title.trim(),
      requesterName: requesterName.trim(),
      organizationName: organizationName.trim() || 'طلب تجاري مباشر',
      craftId,
      productSummary:
        productSummary.trim() ||
        `${getCraftById(craftId)?.name ?? craftId} (${numericQty} قطعة)`,
      quantity: numericQty,
      specifications: specifications.trim(),
      budgetSar: numericBudget,
      requestedDeliveryDate,
      referenceImages,
      targetArtisanId: targetArtisanId || undefined,
    };

    const validation = validateMerchantRequestDraft(draft);
    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    setErrors([]);
    onCreateRequest({
      ...draft,
      initialStatus,
    });
  };

  const isCollaboration = kind === 'collaboration';

  return (
    <div className="bg-[#FCFBF8] border border-[#DDD4C2] rounded-lg p-5 sm:p-6 space-y-5">
      <div className="border-b border-[#EFE9DD] pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-heritage text-2xl font-bold text-[#0F2E22]">
            {REQUEST_KIND_LABELS[kind]}
          </h2>
          <p className="text-xs sm:text-sm text-[#5B6B62] mt-1">
            {isCollaboration
              ? 'أنشئ طلب تعاون تجاري طويل الأمد مع الحرفيين (توريد متاجر، هدايا شركات، فعاليات تراثية، أو أركان عرض حية).'
              : 'حدّد الحرفة، الكمية، المواصفات، الميزانية التقديرية، وموعد التسليم، ثم احفظ الطلب كمسودة أو انشره لاستقبال عروض الحرفيين.'}
          </p>
        </div>

        {/* Request Kind Switcher */}
        <div className="inline-flex rounded-md border border-[#DDD4C2] bg-[#F9F6F0] p-1 shrink-0">
          {(['custom_product', 'supply_opportunity', 'collaboration'] as RequestKind[]).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setKind(k)}
              className={`px-3 py-1.5 text-xs font-semibold rounded transition-colors cursor-pointer whitespace-nowrap ${
                kind === k
                  ? 'bg-[#0F2E22] text-[#FCFBF8]'
                  : 'text-[#35443C] hover:text-[#0F2E22]'
              }`}
            >
              {k === 'custom_product'
                ? 'منتج مخصص'
                : k === 'supply_opportunity'
                  ? 'توريد وتصنيع'
                  : 'تعاون تجاري'}
            </button>
          ))}
        </div>
      </div>

      {preselectedArtisan && (
        <div className="bg-[#F4EFE4] border border-[#B88A3B]/60 rounded-md px-4 py-2.5 flex items-center justify-between gap-3 text-xs">
          <span>
            الطلب موجّه مبدئياً إلى الحرفي:{' '}
            <strong className="text-[#0F2E22]">{preselectedArtisan.name}</strong> (يمكن للحرفيين الآخرين تقديم عروضهم عند النشر العام).
          </span>
          {onClearPreselectedArtisan && (
            <button
              type="button"
              onClick={() => {
                setTargetArtisanId('');
                onClearPreselectedArtisan();
              }}
              className="text-[#966D28] font-semibold hover:underline cursor-pointer shrink-0"
            >
              إلغاء التخصيص
            </button>
          )}
        </div>
      )}

      {errors.length > 0 && (
        <div
          role="alert"
          className="bg-[#FEF2F2] border border-[#FECACA] rounded-md p-3.5 text-xs text-[#991B1B] space-y-1"
        >
          <p className="font-bold">يرجى استكمال الحقول التالية قبل المتابعة:</p>
          <ul className="list-disc pr-5 space-y-0.5">
            {errors.map((err) => (
              <li key={err}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <label className="block space-y-1.5 text-xs font-semibold text-[#17221D] md:col-span-2">
          <span>عنوان الطلب</span>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={
              isCollaboration
                ? 'مثال: شراكة توريد هدايا تراثية موسمية لمتجر في الأحساء'
                : 'مثال: تصنيع ٥٠ سلة هدايا من الخوص الأحسائي بتغليف خاص'
            }
            className="w-full min-h-[42px] px-3.5 py-2 text-sm font-normal bg-[#F9F6F0] border border-[#DDD4C2] rounded-md text-[#17221D] focus:outline-none focus:border-[#0F2E22]"
          />
        </label>

        <label className="block space-y-1.5 text-xs font-semibold text-[#17221D]">
          <span>اسم مقدم الطلب / المسؤول</span>
          <input
            type="text"
            value={requesterName}
            onChange={(e) => setRequesterName(e.target.value)}
            placeholder="مثال: سعد العتيبي"
            className="w-full min-h-[42px] px-3.5 py-2 text-sm font-normal bg-[#F9F6F0] border border-[#DDD4C2] rounded-md text-[#17221D] focus:outline-none focus:border-[#0F2E22]"
          />
        </label>

        <label className="block space-y-1.5 text-xs font-semibold text-[#17221D]">
          <span>اسم المتجر / الجهة (اختياري)</span>
          <input
            type="text"
            value={organizationName}
            onChange={(e) => setOrganizationName(e.target.value)}
            placeholder="مثال: متجر هدايا الواحة أو شركة ضيافة"
            className="w-full min-h-[42px] px-3.5 py-2 text-sm font-normal bg-[#F9F6F0] border border-[#DDD4C2] rounded-md text-[#17221D] focus:outline-none focus:border-[#0F2E22]"
          />
        </label>

        <label className="block space-y-1.5 text-xs font-semibold text-[#17221D]">
          <span>الحرفة أو التخصص المطلوب</span>
          <select
            value={craftId}
            onChange={(e) => setCraftId(e.target.value)}
            className="w-full min-h-[42px] px-3 py-2 text-sm font-normal bg-[#F9F6F0] border border-[#DDD4C2] rounded-md text-[#17221D] focus:outline-none focus:border-[#0F2E22]"
          >
            {CRAFTS_CATALOG.map((craft) => (
              <option key={craft.id} value={craft.id}>
                {craft.name} — {craft.categoryLabel}
              </option>
            ))}
          </select>
        </label>

        <label className="block space-y-1.5 text-xs font-semibold text-[#17221D]">
          <span>توجيه اختياري لحرفي محدد</span>
          <select
            value={targetArtisanId}
            onChange={(e) => setTargetArtisanId(e.target.value)}
            className="w-full min-h-[42px] px-3 py-2 text-sm font-normal bg-[#F9F6F0] border border-[#DDD4C2] rounded-md text-[#17221D] focus:outline-none focus:border-[#0F2E22]"
          >
            <option value="">مفتوح لجميع الحرفيين المناسبين</option>
            {artisans.map((artisan) => (
              <option key={artisan.id} value={artisan.id}>
                {artisan.name} ({getCraftById(artisan.primaryCraftId)?.name})
              </option>
            ))}
          </select>
        </label>

        <label className="block space-y-1.5 text-xs font-semibold text-[#17221D] md:col-span-2">
          <span>اسم المنتج أو نطاق التعاون</span>
          <input
            type="text"
            value={productSummary}
            onChange={(e) => setProductSummary(e.target.value)}
            placeholder="مثال: علب هدايا خوصية متوسطة بغطاء مضفور"
            className="w-full min-h-[42px] px-3.5 py-2 text-sm font-normal bg-[#F9F6F0] border border-[#DDD4C2] rounded-md text-[#17221D] focus:outline-none focus:border-[#0F2E22]"
          />
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 md:col-span-2">
          <label className="block space-y-1.5 text-xs font-semibold text-[#17221D]">
            <span>الكمية المطلوبة (قطعة)</span>
            <input
              type="number"
              min={1}
              max={100000}
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              className="w-full min-h-[42px] px-3.5 py-2 text-sm font-normal tabular-nums bg-[#F9F6F0] border border-[#DDD4C2] rounded-md text-[#17221D] focus:outline-none focus:border-[#0F2E22]"
            />
          </label>

          <label className="block space-y-1.5 text-xs font-semibold text-[#17221D]">
            <span>الميزانية التقديرية (ريال سعودي)</span>
            <input
              type="number"
              min={1}
              step={50}
              value={budgetSar}
              onChange={(e) => setBudgetSar(e.target.value)}
              className="w-full min-h-[42px] px-3.5 py-2 text-sm font-normal tabular-nums bg-[#F9F6F0] border border-[#DDD4C2] rounded-md text-[#17221D] focus:outline-none focus:border-[#0F2E22]"
            />
          </label>

          <label className="block space-y-1.5 text-xs font-semibold text-[#17221D]">
            <span className="inline-flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-[#966D28]" aria-hidden="true" />
              <span>تاريخ التسليم المطلوب</span>
            </span>
            <input
              type="date"
              value={requestedDeliveryDate}
              onChange={(e) => setRequestedDeliveryDate(e.target.value)}
              className="w-full min-h-[42px] px-3 py-2 text-sm font-normal tabular-nums bg-[#F9F6F0] border border-[#DDD4C2] rounded-md text-[#17221D] focus:outline-none focus:border-[#0F2E22]"
            />
          </label>
        </div>

        <label className="block space-y-1.5 text-xs font-semibold text-[#17221D] md:col-span-2">
          <span className="inline-flex items-center gap-1">
            <FileText className="w-3.5 h-3.5 text-[#966D28]" aria-hidden="true" />
            <span>المواصفات التفصيلية (المقاسات، الألوان، الخامات، التغليف)</span>
          </span>
          <textarea
            rows={4}
            value={specifications}
            onChange={(e) => setSpecifications(e.target.value)}
            placeholder="اذكر المقاسات المطلوبة، درجات الألوان، الحاجة لعينة أولى قبل الإنتاج، وأي متطلبات تعبئة أو تسليم..."
            className="w-full px-3.5 py-2.5 text-sm font-normal bg-[#F9F6F0] border border-[#DDD4C2] rounded-md text-[#17221D] focus:outline-none focus:border-[#0F2E22]"
          />
        </label>

        {/* Reference Images Upload */}
        <div className="md:col-span-2 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#17221D]">
              صور مرجعية للمنتج المطلوب (اختياري — حتى ٤ صور)
            </span>
            <span className="text-[11px] text-[#5B6B62] tabular-nums">
              {referenceImages.length} / 4
            </span>
          </div>

          <label className="flex items-center justify-center gap-2 min-h-[48px] px-4 py-3 text-xs font-semibold bg-[#F4EFE4] hover:bg-[#EFE9DD] border border-dashed border-[#B88A3B] rounded-md text-[#0F2E22] cursor-pointer transition-colors">
            <Upload className="w-4 h-4 text-[#966D28]" aria-hidden="true" />
            <span>
              {isCompressing
                ? 'جاري ضغط وتجهيز الصور المرجعية...'
                : 'ارفع صوراً مرجعية (PNG / JPG / WebP)'}
            </span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              multiple
              disabled={referenceImages.length >= 4 || isCompressing}
              onChange={handleImageUpload}
              className="sr-only"
            />
          </label>

          {uploadError && <p className="text-xs text-[#991B1B]">{uploadError}</p>}

          {referenceImages.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
              {referenceImages.map((src, index) => (
                <div
                  key={`${src.slice(0, 24)}-${index}`}
                  className="relative border border-[#DDD4C2] rounded-md overflow-hidden aspect-[4/3] bg-[#EFE9DD]"
                >
                  <img
                    src={src}
                    alt={`صورة مرجعية ${index + 1}`}
                    className="w-full h-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setReferenceImages((prev) => prev.filter((_, idx) => idx !== index))
                    }
                    aria-label="حذف الصورة المرجعية"
                    className="absolute top-1.5 left-1.5 w-7 h-7 rounded bg-[#081C15]/80 text-white inline-flex items-center justify-center hover:bg-[#991B1B] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Non-payment disclosure + Submit Actions */}
      <div className="pt-4 border-t border-[#EFE9DD] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-[11px] text-[#5B6B62]">
          ملاحظة: لا يتضمن إرسال الطلب أي تحصيل مالي؛ تُستقبل العروض وتُسجَّل الاتفاقات المبدئية فقط تمهيداً للتعاقد المستقل.
        </p>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => handleSubmitWithStatus('draft')}
            className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 text-xs sm:text-sm font-semibold text-[#0F2E22] bg-[#EFE9DD] hover:bg-[#DDD4C2] rounded-md cursor-pointer transition-colors"
          >
            <Save className="w-4 h-4 text-[#966D28]" aria-hidden="true" />
            <span>حفظ كمسودة (Draft)</span>
          </button>

          <button
            type="button"
            onClick={() => handleSubmitWithStatus('published')}
            className="inline-flex items-center gap-2 min-h-[42px] px-5 py-2 text-xs sm:text-sm font-semibold text-[#FCFBF8] bg-[#0F2E22] hover:bg-[#184231] rounded-md cursor-pointer transition-colors"
          >
            <Send className="w-4 h-4 text-[#D8B467]" aria-hidden="true" />
            <span>نشر الطلب الآن (Published)</span>
          </button>
        </div>
      </div>
    </div>
  );
}
