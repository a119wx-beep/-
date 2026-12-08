import { useMemo, useState } from 'react';
import { BarChart3, CheckCircle2, Database, Layers, Package, TrendingUp, Users } from 'lucide-react';
import { computeBusinessDashboardMetrics } from '../../business/businessRules';
import { CRAFTS_CATALOG } from '../../data/crafts';
import type { BusinessState, PersistenceMode } from '../../types/business';
import type { LearningProgressState } from '../../types/heritage';

interface DataScienceDashboardPanelProps {
  progress: LearningProgressState;
  businessState: BusinessState;
  persistenceMode: PersistenceMode;
  onJumpToRequests: () => void;
}

export function DataScienceDashboardPanel({
  progress,
  businessState,
  persistenceMode,
  onJumpToRequests,
}: DataScienceDashboardPanelProps) {
  const [includeDemoSamples, setIncludeDemoSamples] = useState(true);

  const metrics = useMemo(
    () =>
      computeBusinessDashboardMetrics(CRAFTS_CATALOG, progress, businessState, {
        includeDemoSamples,
      }),
    [progress, businessState, includeDemoSamples],
  );

  const maxDemandQty = Math.max(
    1,
    ...metrics.merchantDemandByCraft.map((item) => item.totalQuantity),
  );
  const maxFunnelCount = Math.max(
    1,
    ...metrics.conversionFunnel.map((step) => step.count),
  );

  return (
    <div className="space-y-6">
      {/* Data Provenance & Filter Header */}
      <div className="bg-[#FCFBF8] border border-[#DDD4C2] rounded-lg p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-2.5 text-xs text-[#35443C]">
          <Database className="w-4 h-4 text-[#0F2E22] shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-0.5">
            <p className="font-bold text-[#0F2E22]">
              لوحة تحليل بيانات المنصة (مستمدة مباشرة من سجل التعلّم وطلبات الفرص التجارية المحفوظة)
            </p>
            <p>
              تُحسب مؤشرات التعلّم من تقدمك الفعلي في مكتبة الحرف والورش 3D، بينما تُحسب مؤشرات السوق من الطلبات والعروض المحفوظة (
              <span className="tabular-nums font-semibold text-[#0F2E22]">
                {metrics.liveUserRequestsCount} طلبات مضافة من المستخدم
              </span>{' '}
              ·{' '}
              <span className="tabular-nums">
                {metrics.demoSampleRequestsCount} نماذج توضيحية
              </span>{' '}
              · وضع الحفظ:{' '}
              {persistenceMode === 'server_json' ? 'خادم جُذور المحلي' : 'التخزين المحلي بالمتصفح'}). لا توجد أرقام مبيعات أو أبحاث سوق مختلقة.
            </p>
          </div>
        </div>

        <div className="inline-flex rounded-md border border-[#DDD4C2] bg-[#F9F6F0] p-1 shrink-0 text-xs">
          <button
            type="button"
            onClick={() => setIncludeDemoSamples(true)}
            className={`px-3 py-1.5 rounded font-semibold cursor-pointer whitespace-nowrap ${
              includeDemoSamples
                ? 'bg-[#0F2E22] text-[#FCFBF8]'
                : 'text-[#35443C] hover:text-[#0F2E22]'
            }`}
          >
            الكل (حية + نماذج توضيحية)
          </button>
          <button
            type="button"
            onClick={() => setIncludeDemoSamples(false)}
            className={`px-3 py-1.5 rounded font-semibold cursor-pointer whitespace-nowrap ${
              !includeDemoSamples
                ? 'bg-[#0F2E22] text-[#FCFBF8]'
                : 'text-[#35443C] hover:text-[#0F2E22]'
            }`}
          >
            البيانات المسجّلة فقط
          </button>
        </div>
      </div>

      {/* Primary KPI Strip (Single-Elevation Hairline Grid, Tabular Figures) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
        <div className="bg-[#FCFBF8] border border-[#DDD4C2] rounded-lg p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[#5B6B62]">
            <span>الكميات المطلوبة</span>
            <Package className="w-4 h-4 text-[#966D28]" aria-hidden="true" />
          </div>
          <p className="text-2xl font-bold text-[#0F2E22]">
            {metrics.totalRequestedUnits.toLocaleString('ar-SA')}
          </p>
          <p className="text-[11px] text-[#5B6B62]">
            قطعة عبر {metrics.totalRequests} طلبات تجارية
          </p>
        </div>

        <div className="bg-[#FCFBF8] border border-[#DDD4C2] rounded-lg p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[#5B6B62]">
            <span>تحويل الطلبات للاتفاق</span>
            <TrendingUp className="w-4 h-4 text-[#156534]" aria-hidden="true" />
          </div>
          <p className="text-2xl font-bold text-[#0F2E22]">{metrics.orderConversionPct}%</p>
          <p className="text-[11px] text-[#5B6B62]">
            {metrics.acceptedOrBeyondCount} مقبول/مكتمل · تغطية العروض {metrics.proposalCoveragePct}%
          </p>
        </div>

        <div className="bg-[#FCFBF8] border border-[#DDD4C2] rounded-lg p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[#5B6B62]">
            <span>مشاركة الحرفيين</span>
            <Users className="w-4 h-4 text-[#966D28]" aria-hidden="true" />
          </div>
          <p className="text-2xl font-bold text-[#0F2E22]">{metrics.totalArtisans}</p>
          <p className="text-[11px] text-[#5B6B62]">
            {metrics.independentlyVerifiedArtisans} موثّق مستقل · {metrics.learnerProfilesNotCertified} متدرب غير معتمد
          </p>
        </div>

        <div className="bg-[#FCFBF8] border border-[#DDD4C2] rounded-lg p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[#5B6B62]">
            <span>إتمام التدريب (بياناتك الحية)</span>
            <CheckCircle2 className="w-4 h-4 text-[#156534]" aria-hidden="true" />
          </div>
          <p className="text-2xl font-bold text-[#0F2E22]">{metrics.trainingCompletionPct}%</p>
          <p className="text-[11px] text-[#5B6B62]">
            {metrics.trainingCompletedSteps} من {metrics.trainingTotalSteps} خطوة · {metrics.completed3DWorkshopsCount} ورش 3D مكتملة
          </p>
        </div>
      </div>

      {/* Charts Row: Merchant Demand by Craft + Order Conversion Funnel */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Merchant Demand by Craft & Requested Quantities */}
        <section className="bg-[#FCFBF8] border border-[#DDD4C2] rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-[#EFE9DD] pb-3">
            <div>
              <h3 className="font-heritage text-xl font-bold text-[#0F2E22] flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-[#966D28]" aria-hidden="true" />
                <span>طلب التجار والكميات حسب الحرفة</span>
              </h3>
              <p className="text-xs text-[#5B6B62]">
                إجمالي الكميات المطلوبة وعدد الطلبات المسجّلة لكل حرفة أحسائية
              </p>
            </div>
          </div>

          {metrics.merchantDemandByCraft.length === 0 ? (
            <div className="py-8 text-center space-y-2.5">
              <p className="text-sm font-semibold text-[#0F2E22]">
                لا توجد طلبات تجارية مسجّلة ضمن هذا النطاق بعد
              </p>
              <p className="text-xs text-[#5B6B62]">
                أنشئ طلباً جديداً في «طلب منتج مخصص» أو فعّل عرض النماذج التوضيحية لمشاهدة التحليل.
              </p>
              <button
                type="button"
                onClick={onJumpToRequests}
                className="px-4 py-2 text-xs font-semibold bg-[#0F2E22] text-[#FCFBF8] rounded-md cursor-pointer"
              >
                عرض الطلبات والفرص
              </button>
            </div>
          ) : (
            <div className="space-y-3.5 tabular-nums">
              {metrics.merchantDemandByCraft.map((item) => {
                const widthPct = Math.max(8, Math.round((item.totalQuantity / maxDemandQty) * 100));
                return (
                  <div key={item.craftId} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs gap-2">
                      <span className="font-semibold text-[#0F2E22] truncate">
                        {item.craftName}
                      </span>
                      <span className="text-[#35443C] whitespace-nowrap">
                        <strong className="text-[#0F2E22]">
                          {item.totalQuantity.toLocaleString('ar-SA')} قطعة
                        </strong>{' '}
                        · {item.requestCount} طلب · متوسط {item.avgBudgetSar.toLocaleString('ar-SA')} ر.س
                      </span>
                    </div>
                    <div className="h-2.5 bg-[#EFE9DD] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#0F2E22] rounded-full transition-all"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Order Conversion Funnel across all 6 statuses */}
        <section className="bg-[#FCFBF8] border border-[#DDD4C2] rounded-lg p-5 space-y-4">
          <div className="border-b border-[#EFE9DD] pb-3">
            <h3 className="font-heritage text-xl font-bold text-[#0F2E22] flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#966D28]" aria-hidden="true" />
              <span>مسار تحويل الطلبات (Order Conversion Funnel)</span>
            </h3>
            <p className="text-xs text-[#5B6B62]">
              توزيع الطلبات عبر الحالات الست من المسودة وحتى الإتمام الفعلي
            </p>
          </div>

          <div className="space-y-3 tabular-nums">
            {metrics.conversionFunnel.map((step) => {
              const barPct =
                step.count === 0 ? 0 : Math.max(10, Math.round((step.count / maxFunnelCount) * 100));
              return (
                <div key={step.status} className="grid grid-cols-12 items-center gap-3 text-xs">
                  <span className="col-span-4 font-medium text-[#17221D] truncate">
                    {step.labelAr}
                  </span>
                  <div className="col-span-6 h-2.5 bg-[#EFE9DD] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#B88A3B] rounded-full transition-all"
                      style={{ width: `${barPct}%` }}
                    />
                  </div>
                  <span className="col-span-2 text-left font-semibold text-[#0F2E22] whitespace-nowrap">
                    {step.count} ({step.percentageOfTotal}%)
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Popular Crafts & Training Skill Completion Table */}
      <section className="bg-[#FCFBF8] border border-[#DDD4C2] rounded-lg overflow-hidden">
        <div className="p-5 border-b border-[#EFE9DD] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="font-heritage text-xl font-bold text-[#0F2E22]">
              الحرف الأكثر تفاعلاً · الالتحاق بالتدريب ومشاركة الحرفيين
            </h3>
            <p className="text-xs text-[#5B6B62]">
              ربط مباشر بين التعلّم الحرفي الفعلي (التسجيل وإتمام الخطوات) وبين الحرفيين والطلبات التجارية
            </p>
          </div>
          <span className="text-xs text-[#5B6B62] tabular-nums">
            حرف مسجّل بها نشاط تدريبي: <strong className="text-[#0F2E22]">{metrics.trainingEnrolledCrafts}</strong> من {CRAFTS_CATALOG.length}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-right">
            <thead className="bg-[#F4EFE4] text-[#35443C] border-b border-[#DDD4C2]">
              <tr>
                <th className="py-2.5 px-4 font-semibold">الحرفة</th>
                <th className="py-2.5 px-4 font-semibold">الفئة</th>
                <th className="py-2.5 px-4 font-semibold">مشاركة الحرفيين</th>
                <th className="py-2.5 px-4 font-semibold">طلبات التجار</th>
                <th className="py-2.5 px-4 font-semibold">الكميات المطلوبة</th>
                <th className="py-2.5 px-4 font-semibold">إتمام مهارات التدريب</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE9DD] tabular-nums">
              {metrics.popularCrafts.map((row) => (
                <tr key={row.craftId} className="hover:bg-[#F9F6F0]">
                  <td className="py-3 px-4 font-bold text-[#0F2E22]">{row.craftName}</td>
                  <td className="py-3 px-4 text-[#5B6B62]">{row.categoryLabel}</td>
                  <td className="py-3 px-4 text-[#17221D]">{row.participatingArtisansCount} حرفي</td>
                  <td className="py-3 px-4 text-[#17221D]">{row.requestCount} طلب</td>
                  <td className="py-3 px-4 font-semibold text-[#966D28]">
                    {row.totalQuantity.toLocaleString('ar-SA')} قطعة
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2">
                      <div className="w-20 h-2 bg-[#EFE9DD] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#156534] rounded-full"
                          style={{ width: `${row.completionRatePct}%` }}
                        />
                      </div>
                      <span className="text-[#35443C]">
                        {row.completedLessonsCount}/{row.totalLessonsCount} ({row.completionRatePct}%)
                      </span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
