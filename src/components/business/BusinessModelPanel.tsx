import { useState } from 'react';
import { BookOpen, Building2, Calculator, Info, Percent, Check } from 'lucide-react';
import { calculateProposedCommissionPreview } from '../../business/businessRules';

export function BusinessModelPanel() {
  const [sampleOrderSar, setSampleOrderSar] = useState<number>(8500);
  const [commissionRatePct, setCommissionRatePct] = useState<number>(8);

  const preview = calculateProposedCommissionPreview(sampleOrderSar, commissionRatePct);

  return (
    <div className="space-y-6">
      {/* Transparent framing banner */}
      <div className="bg-[#FCFBF8] border border-[#DDD4C2] rounded-lg px-4 py-3.5 flex items-start gap-2.5 text-xs text-[#35443C]">
        <Info className="w-4 h-4 text-[#966D28] shrink-0 mt-0.5" aria-hidden="true" />
        <p>
          <strong className="text-[#0F2E22]">توضيح مهم:</strong> يصف هذا القسم قنوات الإيرادات <strong>المقترحة</strong> لاستدامة منصة جُذور عند الإطلاق التجاري الكامل، ولا يمثل إيرادات محققة حالياً أو بوابة دفع مفعّلة في هذا الإصدار.
        </p>
      </div>

      {/* Two Primary Proposed Revenue Channels */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* A. Training Subscriptions */}
        <section className="bg-[#FCFBF8] border border-[#DDD4C2] rounded-lg p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-xs font-bold text-[#0F2E22]">
                <BookOpen className="w-4 h-4 text-[#966D28]" aria-hidden="true" />
                <span>القناة المقترحة أ</span>
              </span>
              <span className="text-[11px] font-semibold text-[#5B6B62]">نموذج مقترح</span>
            </div>

            <div>
              <h3 className="font-heritage text-2xl font-bold text-[#0F2E22]">
                اشتراكات التدريب (Training Subscriptions)
              </h3>
              <p className="text-sm text-[#35443C] mt-1.5 leading-relaxed">
                عضويات تعليمية اختيارية للمتعلمين والمهتمين بالتعمّق في حرف الأحساء، مع الإبقاء على المحتوى التعريفي الأساسي متاحاً للجميع.
              </p>
            </div>

            <div className="border-t border-[#EFE9DD] pt-4 space-y-2.5 text-xs text-[#17221D]">
              <p className="font-bold text-[#0F2E22]">ما تشمله الباقة التعليمية المقترحة:</p>
              <ul className="space-y-2">
                <li className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-[#156534] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>وصول موسّع إلى الدروس التطبيقية المتقدمة والورش التفاعلية ثلاثية الأبعاد.</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-[#156534] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>جلسات إرشاد إضافية مع معلّم جذور والورشة المباشرة بالكاميرا.</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-[#156534] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>أدوات تنظيم ملف الأعمال وتجهيز ملف التقديم لجهات الاعتماد الحرفي المستقلة.</span>
                </li>
              </ul>
            </div>
          </div>

          <div className="bg-[#F9F6F0] border border-[#EFE9DD] rounded-md p-3.5 text-xs text-[#35443C]">
            <p className="font-semibold text-[#0F2E22]">هيكل تسعير مقترح قابل للتخصيص</p>
            <p className="mt-1">
              باقة متعلم أساسية (مجانية) · باقة مسارات متقدمة شهرية/سنوية اختيارية عند تفعيل الاشتراكات مستقبلاً.
            </p>
          </div>
        </section>

        {/* B. Marketplace Commissions */}
        <section className="bg-[#FCFBF8] border border-[#DDD4C2] rounded-lg p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-xs font-bold text-[#0F2E22]">
                <Percent className="w-4 h-4 text-[#966D28]" aria-hidden="true" />
                <span>القناة المقترحة ب</span>
              </span>
              <span className="text-[11px] font-semibold text-[#5B6B62]">خاضعة للترتيبات التعاقدية</span>
            </div>

            <div>
              <h3 className="font-heritage text-2xl font-bold text-[#0F2E22]">
                عمولات السوق (Marketplace Commissions)
              </h3>
              <p className="text-sm text-[#35443C] mt-1.5 leading-relaxed">
                نسبة عمولة مرنة وقابلة للتهيئة تُحتسب مستقبلاً على الصفقات المكتملة عبر جُذور، وذلك بعد استكمال ترتيبات الدفع الإلكتروني والتعاقد الرسمي.
              </p>
            </div>

            {/* Interactive Configurable Commission Preview Calculator */}
            <div className="bg-[#F9F6F0] border border-[#DDD4C2] rounded-lg p-4 space-y-3.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#0F2E22]">
                <Calculator className="w-4 h-4 text-[#966D28]" aria-hidden="true" />
                <span>حاسبة توضيحية لنسبة العمولة القابلة للتهيئة</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <label className="space-y-1">
                  <span className="font-semibold text-[#35443C] block">
                    قيمة صفقة افتراضية (ر.س)
                  </span>
                  <input
                    type="number"
                    min={100}
                    max={500000}
                    step={100}
                    value={sampleOrderSar}
                    onChange={(e) => setSampleOrderSar(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full min-h-[38px] px-3 py-1.5 bg-[#FCFBF8] border border-[#DDD4C2] rounded-md tabular-nums font-semibold text-[#0F2E22]"
                  />
                </label>

                <label className="space-y-1">
                  <span className="font-semibold text-[#35443C] flex items-center justify-between">
                    <span>نسبة العمولة المقترحة</span>
                    <strong className="text-[#966D28] tabular-nums">{preview.commissionRatePct}%</strong>
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={20}
                    step={1}
                    value={commissionRatePct}
                    onChange={(e) => setCommissionRatePct(Number(e.target.value))}
                    className="w-full accent-[#0F2E22] cursor-pointer mt-2"
                  />
                </label>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#DDD4C2] text-xs tabular-nums">
                <div>
                  <span className="text-[#5B6B62] block">إجمالي الصفقة</span>
                  <strong className="text-sm text-[#0F2E22]">
                    {preview.grossSar.toLocaleString('ar-SA')} ر.س
                  </strong>
                </div>
                <div>
                  <span className="text-[#5B6B62] block">عمولة المنصة التقديرية</span>
                  <strong className="text-sm text-[#966D28]">
                    {preview.estimatedPlatformFeeSar.toLocaleString('ar-SA')} ر.س
                  </strong>
                </div>
                <div>
                  <span className="text-[#5B6B62] block">صافي الحرفي التقديري</span>
                  <strong className="text-sm text-[#156534]">
                    {preview.estimatedArtisanNetSar.toLocaleString('ar-SA')} ر.س
                  </strong>
                </div>
              </div>
            </div>
          </div>

          <p className="text-[11px] text-[#5B6B62]">
            تُطبَّق هذه النسبة مستقبلاً فقط على المعاملات التي تتم وفق اتفاقيات الدفع والتعاقد المعتمدة، ولا يتم خصم أي مبالغ في هذا العرض التوضيحي.
          </p>
        </section>
      </div>

      {/* Optional Future Tier: Merchant Business Subscription */}
      <section className="bg-[#F4EFE4] border border-[#DDD4C2] rounded-lg p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1.5 max-w-2xl">
          <div className="flex items-center gap-2 text-xs font-bold text-[#966D28]">
            <Building2 className="w-4 h-4" aria-hidden="true" />
            <span>مسار مستقبلي اختياري (مخطط له)</span>
          </div>
          <h3 className="font-heritage text-xl font-bold text-[#0F2E22]">
            اشتراك المتاجر والشركات (Merchant Business Subscription)
          </h3>
          <p className="text-xs sm:text-sm text-[#35443C] leading-relaxed">
            خيار مستقبلي للمتاجر، الفنادق، وشركات الهدايا المؤسسية التي تحتاج إلى إدارة طلبات توريد متكررة، متابعة متعددة الفروع، وتقارير طلب موسمية للحرف التراثية.
          </p>
        </div>

        <div className="border border-[#DDD4C2] bg-[#FCFBF8] rounded-md px-4 py-3 text-xs text-[#35443C] shrink-0 space-y-1">
          <p className="font-bold text-[#0F2E22]">حالة القناة</p>
          <p>مُجهّزة معمارياً للتفعيل لاحقاً</p>
          <p className="text-[11px] text-[#5B6B62]">بدون رسوم أو فواتير حالياً</p>
        </div>
      </section>
    </div>
  );
}
