import { type FormEvent, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BadgeCheck,
  Calendar,
  CheckCircle2,
  FileCheck2,
  MessageSquare,
  Package,
  Plus,
  Send,
  ShieldAlert,
} from 'lucide-react';
import {
  REQUEST_KIND_LABELS,
  REQUEST_STATUS_META,
  REQUEST_STATUS_ORDER,
  VERIFICATION_LABELS,
  getNextStatusAction,
} from '../../business/businessRules';
import { getCraftById } from '../../data/crafts';
import type {
  ArtisanProfile,
  ArtisanProposal,
  MerchantRequest,
  RequestStatus,
} from '../../types/business';
import { HeritageImage } from '../HeritageImage';

interface RequestsWorkflowPanelProps {
  mode: 'supply' | 'my-requests';
  requests: MerchantRequest[];
  artisans: ArtisanProfile[];
  selectedRequestId: string | null;
  onSelectRequest: (id: string) => void;
  onCreateNewRequestClick: () => void;
  onTransitionStatus: (requestId: string, nextStatus: RequestStatus) => void;
  onSubmitProposal: (
    requestId: string,
    proposal: Omit<ArtisanProposal, 'id' | 'requestId' | 'submittedAt' | 'status'>,
  ) => void;
  onAcceptProposal: (requestId: string, proposalId: string, termsSummary: string) => void;
  onSendMessage: (
    requestId: string,
    payload: { senderRole: 'merchant' | 'artisan'; senderName: string; body: string },
  ) => void;
}

export function RequestsWorkflowPanel({
  mode,
  requests,
  artisans,
  selectedRequestId,
  onSelectRequest,
  onCreateNewRequestClick,
  onTransitionStatus,
  onSubmitProposal,
  onAcceptProposal,
  onSendMessage,
}: RequestsWorkflowPanelProps) {
  const [statusFilter, setStatusFilter] = useState<RequestStatus | 'all'>('all');
  const [showProposalForm, setShowProposalForm] = useState(false);

  // Proposal form state
  const [proposalArtisanId, setProposalArtisanId] = useState<string>(artisans[0]?.id ?? '');
  const [unitPriceInput, setUnitPriceInput] = useState<string>('80');
  const [deliveryDaysInput, setDeliveryDaysInput] = useState<string>('18');
  const [capacityNote, setCapacityNote] = useState('');
  const [proposalMessage, setProposalMessage] = useState('');
  const [proposalError, setProposalError] = useState<string | null>(null);

  // Agreement modal / confirmation state
  const [acceptingProposalId, setAcceptingProposalId] = useState<string | null>(null);
  const [agreementTerms, setAgreementTerms] = useState('');

  // Messaging state
  const [messageRole, setMessageRole] = useState<'merchant' | 'artisan'>('merchant');
  const [messageBody, setMessageBody] = useState('');

  const visibleRequests = useMemo(() => {
    return requests.filter((req) => {
      if (mode === 'supply' && req.status === 'draft') {
        return false;
      }
      if (statusFilter !== 'all' && req.status !== statusFilter) {
        return false;
      }
      return true;
    });
  }, [requests, mode, statusFilter]);

  const activeRequest = useMemo(() => {
    if (selectedRequestId) {
      const exact = visibleRequests.find((r) => r.id === selectedRequestId);
      if (exact) return exact;
    }
    return visibleRequests[0] ?? null;
  }, [visibleRequests, selectedRequestId]);

  const activeCraft = activeRequest ? getCraftById(activeRequest.craftId) : undefined;
  const nextAction = activeRequest ? getNextStatusAction(activeRequest.status) : null;

  const handleProposalSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!activeRequest) return;
    setProposalError(null);

    const artisan = artisans.find((a) => a.id === proposalArtisanId);
    const unitPrice = Number(unitPriceInput);
    const deliveryDays = Number(deliveryDaysInput);
    if (!artisan) {
      setProposalError('يرجى اختيار الحرفي مقدّم العرض.');
      return;
    }
    if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
      setProposalError('يرجى إدخال سعر وحدة صالح بالريال السعودي.');
      return;
    }
    if (!Number.isFinite(deliveryDays) || deliveryDays < 1) {
      setProposalError('يرجى تحديد مدة تنفيذ صالحة بالأيام.');
      return;
    }
    if (proposalMessage.trim().length < 6) {
      setProposalError('يرجى كتابة نبذة مختصرة عن خطة التنفيذ.');
      return;
    }

    onSubmitProposal(activeRequest.id, {
      artisanId: artisan.id,
      artisanName: artisan.name,
      artisanVerificationStatus: artisan.verificationStatus,
      unitPriceSar: Math.round(unitPrice),
      totalPriceSar: Math.round(unitPrice * activeRequest.quantity),
      deliveryDays: Math.round(deliveryDays),
      proposedCapacityNote:
        capacityNote.trim() || artisan.productionCapacityLabel || 'تنفيذ وفق الجدول المتفق عليه',
      message: proposalMessage.trim(),
      isDemoSample: false,
    });

    setCapacityNote('');
    setProposalMessage('');
    setShowProposalForm(false);
  };

  const handleSendMessageSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!activeRequest || !messageBody.trim()) return;
    const artisanSender =
      activeRequest.agreement?.artisanName ??
      activeRequest.proposals[0]?.artisanName ??
      artisans[0]?.name ??
      'الحرفي المشارك';

    onSendMessage(activeRequest.id, {
      senderRole: messageRole,
      senderName:
        messageRole === 'merchant'
          ? `${activeRequest.requesterName} (${activeRequest.organizationName})`
          : artisanSender,
      body: messageBody.trim(),
    });
    setMessageBody('');
  };

  const handleConfirmAcceptProposal = () => {
    if (!activeRequest || !acceptingProposalId) return;
    onAcceptProposal(activeRequest.id, acceptingProposalId, agreementTerms);
    setAcceptingProposalId(null);
    setAgreementTerms('');
  };

  return (
    <div className="space-y-5">
      {/* Top Status Filter Strip */}
      <div className="bg-[#FCFBF8] border border-[#DDD4C2] rounded-lg p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer transition-colors ${
              statusFilter === 'all'
                ? 'bg-[#0F2E22] text-[#FCFBF8]'
                : 'text-[#35443C] hover:bg-[#EFE9DD]'
            }`}
          >
            الكل ({requests.filter((r) => (mode === 'supply' ? r.status !== 'draft' : true)).length})
          </button>
          {REQUEST_STATUS_ORDER.filter((st) => (mode === 'supply' ? st !== 'draft' : true)).map(
            (st) => {
              const count = requests.filter((r) => r.status === st).length;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer transition-colors tabular-nums ${
                    statusFilter === st
                      ? 'bg-[#0F2E22] text-[#FCFBF8]'
                      : 'text-[#35443C] hover:bg-[#EFE9DD]'
                  }`}
                >
                  {REQUEST_STATUS_META[st].labelAr} ({count})
                </button>
              );
            },
          )}
        </div>

        <button
          type="button"
          onClick={onCreateNewRequestClick}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#0F2E22] hover:bg-[#184231] text-[#FCFBF8] rounded-md cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-3.5 h-3.5 text-[#D8B467]" aria-hidden="true" />
          <span>إنشاء طلب جديد</span>
        </button>
      </div>

      {visibleRequests.length === 0 ? (
        <div className="bg-[#FCFBF8] border border-[#DDD4C2] rounded-lg p-10 text-center space-y-3">
          <p className="font-heritage text-xl font-bold text-[#0F2E22]">
            لا توجد طلبات ضمن هذه الحالة حالياً
          </p>
          <p className="text-sm text-[#5B6B62]">
            يمكنك إنشاء طلب منتج مخصص أو فرصة توريد جديدة وستظهر هنا فوراً لمتابعة العروض والاتفاق.
          </p>
          <button
            type="button"
            onClick={onCreateNewRequestClick}
            className="px-5 py-2.5 text-sm font-semibold bg-[#0F2E22] text-[#FCFBF8] rounded-md hover:bg-[#184231] cursor-pointer"
          >
            إنشاء أول طلب تجاري
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* Request List Column */}
          <div className="xl:col-span-4 space-y-3">
            {visibleRequests.map((req) => {
              const craft = getCraftById(req.craftId);
              const selected = activeRequest?.id === req.id;
              const statusMeta = REQUEST_STATUS_META[req.status];

              return (
                <button
                  key={req.id}
                  type="button"
                  onClick={() => {
                    onSelectRequest(req.id);
                    setShowProposalForm(false);
                    setAcceptingProposalId(null);
                  }}
                  className={`w-full text-right p-4 rounded-lg border transition-colors cursor-pointer space-y-2 ${
                    selected
                      ? 'bg-[#FCFBF8] border-[#0F2E22] ring-1 ring-[#0F2E22]'
                      : 'bg-[#FCFBF8] border-[#DDD4C2] hover:border-[#B88A3B]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className={`px-2 py-0.5 rounded border font-semibold ${statusMeta.toneClass}`}>
                      {statusMeta.labelAr}
                    </span>
                    <span className="text-[#5B6B62]">
                      {req.isDemoExample ? 'نموذج توضيحي' : REQUEST_KIND_LABELS[req.kind]}
                    </span>
                  </div>

                  <h3 className="font-heritage text-base font-bold text-[#0F2E22] leading-snug">
                    {req.title}
                  </h3>

                  <p className="text-xs text-[#5B6B62] truncate">
                    {req.organizationName} · {craft?.name ?? req.craftId}
                  </p>

                  <div className="flex items-center justify-between text-xs pt-1 border-t border-[#EFE9DD] tabular-nums">
                    <span className="font-semibold text-[#17221D]">
                      {req.quantity.toLocaleString('ar-SA')} قطعة
                    </span>
                    <span className="font-semibold text-[#966D28]">
                      {req.budgetSar.toLocaleString('ar-SA')} ر.س
                    </span>
                    <span className="text-[#5B6B62]">{req.proposals.length} عروض</span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Active Request Detailed Workspace */}
          {activeRequest && (
            <div className="xl:col-span-8 bg-[#FCFBF8] border border-[#DDD4C2] rounded-lg overflow-hidden">
              {/* Top Request Header */}
              <div className="p-5 sm:p-6 border-b border-[#EFE9DD] space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span
                        className={`px-2.5 py-0.5 rounded border font-semibold ${
                          REQUEST_STATUS_META[activeRequest.status].toneClass
                        }`}
                      >
                        {REQUEST_STATUS_META[activeRequest.status].labelAr} (
                        {REQUEST_STATUS_META[activeRequest.status].labelEn})
                      </span>
                      <span className="text-[#5B6B62]">
                        {REQUEST_KIND_LABELS[activeRequest.kind]}
                      </span>
                      {activeRequest.isDemoExample && (
                        <span className="text-[#966D28] font-semibold">
                          · حالة توضيحية تفاعلية كاملة
                        </span>
                      )}
                    </div>
                    <h2 className="font-heritage text-2xl font-bold text-[#0F2E22]">
                      {activeRequest.title}
                    </h2>
                    <p className="text-xs text-[#5B6B62]">
                      مقدم الطلب: <strong className="text-[#17221D]">{activeRequest.requesterName}</strong> ·{' '}
                      {activeRequest.organizationName} · الحرفة:{' '}
                      <strong className="text-[#0F2E22]">{activeCraft?.name ?? activeRequest.craftId}</strong>
                    </p>
                  </div>

                  {nextAction && (
                    <button
                      type="button"
                      onClick={() => onTransitionStatus(activeRequest.id, nextAction.nextStatus)}
                      className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#0F2E22] hover:bg-[#184231] text-[#FCFBF8] rounded-md cursor-pointer shrink-0"
                    >
                      <ArrowLeft className="w-3.5 h-3.5 text-[#D8B467]" aria-hidden="true" />
                      <span>{nextAction.actionLabelAr}</span>
                    </button>
                  )}
                </div>

                {/* 6-Stage Lifecycle Bar */}
                <div
                  aria-label="مراحل حالة الطلب"
                  className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 pt-1"
                >
                  {REQUEST_STATUS_ORDER.map((st, idx) => {
                    const currentIdx = REQUEST_STATUS_ORDER.indexOf(activeRequest.status);
                    const reached = idx <= currentIdx;
                    const isCurrent = idx === currentIdx;
                    return (
                      <div
                        key={st}
                        className={`px-2 py-2 rounded border text-center text-[11px] ${
                          isCurrent
                            ? 'bg-[#0F2E22] text-[#FCFBF8] border-[#0F2E22] font-bold'
                            : reached
                              ? 'bg-[#E8F1EC] text-[#0F2E22] border-[#B6D0C2] font-medium'
                              : 'bg-[#F9F6F0] text-[#76847C] border-[#EFE9DD]'
                        }`}
                      >
                        <span className="block truncate">{REQUEST_STATUS_META[st].labelAr}</span>
                      </div>
                    );
                  })}
                </div>

                {/* Key Commercial Specs Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-[#F9F6F0] border border-[#EFE9DD] rounded-md p-3.5 text-xs tabular-nums">
                  <div>
                    <span className="text-[#5B6B62] block">الكمية المطلوبة</span>
                    <span className="text-sm font-bold text-[#0F2E22] inline-flex items-center gap-1 mt-0.5">
                      <Package className="w-3.5 h-3.5 text-[#966D28]" aria-hidden="true" />
                      {activeRequest.quantity.toLocaleString('ar-SA')} قطعة
                    </span>
                  </div>
                  <div>
                    <span className="text-[#5B6B62] block">الميزانية التقديرية</span>
                    <span className="text-sm font-bold text-[#966D28] mt-0.5 block">
                      {activeRequest.budgetSar.toLocaleString('ar-SA')} ر.س
                    </span>
                  </div>
                  <div>
                    <span className="text-[#5B6B62] block">موعد التسليم المطلوب</span>
                    <span className="text-sm font-bold text-[#0F2E22] inline-flex items-center gap-1 mt-0.5">
                      <Calendar className="w-3.5 h-3.5 text-[#966D28]" aria-hidden="true" />
                      {activeRequest.requestedDeliveryDate}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#5B6B62] block">العروض المستلمة</span>
                    <span className="text-sm font-bold text-[#0F2E22] mt-0.5 block">
                      {activeRequest.proposals.length} عروض
                    </span>
                  </div>
                </div>

                {/* Specifications & Reference Photos */}
                <div className="space-y-3 text-sm">
                  <div>
                    <h3 className="text-xs font-bold text-[#5B6B62] mb-1">
                      المواصفات المطلوبة
                    </h3>
                    <p className="text-[#17221D] leading-relaxed">{activeRequest.specifications}</p>
                  </div>

                  {activeRequest.referenceImages.length > 0 && (
                    <div>
                      <h3 className="text-xs font-bold text-[#5B6B62] mb-2">
                        الصور المرجعية المرفقة ({activeRequest.referenceImages.length})
                      </h3>
                      <div className="flex flex-wrap gap-3">
                        {activeRequest.referenceImages.map((img, i) => (
                          <div
                            key={`${img.slice(0, 20)}-${i}`}
                            className="w-32 h-24 rounded-md overflow-hidden border border-[#DDD4C2] bg-[#EFE9DD]"
                          >
                            <HeritageImage
                              src={img}
                              alt={`صورة مرجعية للطلب ${i + 1}`}
                              titleFallback={activeRequest.title}
                              className="w-full h-full object-cover"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Recorded Agreement Card (if accepted/in_progress/completed) */}
              {activeRequest.agreement && (
                <div className="p-5 sm:p-6 bg-[#EBF5EE] border-b border-[#B6D0C2] space-y-2.5">
                  <div className="flex items-center gap-2 text-[#0F2E22]">
                    <FileCheck2 className="w-5 h-5 text-[#156534]" aria-hidden="true" />
                    <h3 className="font-heritage text-xl font-bold">
                      ملخص الاتفاق المسجّل مع {activeRequest.agreement.artisanName}
                    </h3>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs tabular-nums">
                    <div>
                      <span className="text-[#35443C] block">القيمة التقديرية المتفق عليها</span>
                      <strong className="text-sm text-[#0F2E22]">
                        {activeRequest.agreement.agreedTotalSar.toLocaleString('ar-SA')} ر.س
                      </strong>
                    </div>
                    <div>
                      <span className="text-[#35443C] block">الكمية المتفق عليها</span>
                      <strong className="text-sm text-[#0F2E22]">
                        {activeRequest.agreement.agreedQuantity.toLocaleString('ar-SA')} قطعة
                      </strong>
                    </div>
                    <div>
                      <span className="text-[#35443C] block">تاريخ التسليم المستهدف</span>
                      <strong className="text-sm text-[#0F2E22]">
                        {activeRequest.agreement.agreedDeliveryDate}
                      </strong>
                    </div>
                  </div>
                  <p className="text-xs text-[#17221D] leading-relaxed">
                    <strong>بنود الاتفاق:</strong> {activeRequest.agreement.summaryTerms}
                  </p>
                  <p className="text-[11px] text-[#35443C] border-t border-[#B6D0C2] pt-2">
                    {activeRequest.agreement.paymentSettlementNote}
                  </p>
                </div>
              )}

              {/* Proposals Comparison & Submission Section */}
              <div className="p-5 sm:p-6 border-b border-[#EFE9DD] space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-heritage text-xl font-bold text-[#0F2E22]">
                      عروض الحرفيين والمقارنة ({activeRequest.proposals.length})
                    </h3>
                    <p className="text-xs text-[#5B6B62]">
                      قارن بين السعر الإجمالي، مدة التسليم، الطاقة الإنتاجية، وحالة التوثيق المستقل قبل تسجيل الاتفاق.
                    </p>
                  </div>

                  {(activeRequest.status === 'published' ||
                    activeRequest.status === 'proposals_received') && (
                    <button
                      type="button"
                      onClick={() => setShowProposalForm((prev) => !prev)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#F4EFE4] hover:bg-[#EFE9DD] border border-[#B88A3B] text-[#0F2E22] rounded-md cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5 text-[#966D28]" aria-hidden="true" />
                      <span>{showProposalForm ? 'إخفاء نموذج العرض' : 'تقديم عرض حرفي جديد'}</span>
                    </button>
                  )}
                </div>

                {/* Add Artisan Proposal Form */}
                {showProposalForm && (
                  <form
                    onSubmit={handleProposalSubmit}
                    className="bg-[#F9F6F0] border border-[#B88A3B] rounded-lg p-4 space-y-3"
                  >
                    <p className="text-xs font-bold text-[#0F2E22]">
                      إرسال عرض تنفيذ من أحد الحرفيين على هذا الطلب ({activeRequest.quantity} قطعة)
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <label className="block space-y-1 text-xs font-medium text-[#17221D]">
                        <span>الحرفي مقدّم العرض</span>
                        <select
                          value={proposalArtisanId}
                          onChange={(e) => setProposalArtisanId(e.target.value)}
                          className="w-full min-h-[38px] px-2.5 py-1.5 text-xs bg-[#FCFBF8] border border-[#DDD4C2] rounded-md"
                        >
                          {artisans.map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.name} ({VERIFICATION_LABELS[a.verificationStatus].labelAr})
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="block space-y-1 text-xs font-medium text-[#17221D]">
                        <span>سعر القطعة (ر.س)</span>
                        <input
                          type="number"
                          min={1}
                          value={unitPriceInput}
                          onChange={(e) => setUnitPriceInput(e.target.value)}
                          className="w-full min-h-[38px] px-2.5 py-1.5 text-xs tabular-nums bg-[#FCFBF8] border border-[#DDD4C2] rounded-md"
                        />
                      </label>

                      <label className="block space-y-1 text-xs font-medium text-[#17221D]">
                        <span>مدة التسليم (أيام)</span>
                        <input
                          type="number"
                          min={1}
                          value={deliveryDaysInput}
                          onChange={(e) => setDeliveryDaysInput(e.target.value)}
                          className="w-full min-h-[38px] px-2.5 py-1.5 text-xs tabular-nums bg-[#FCFBF8] border border-[#DDD4C2] rounded-md"
                        />
                      </label>

                      <label className="block space-y-1 text-xs font-medium text-[#17221D] sm:col-span-3">
                        <span>ملاحظة الطاقة الإنتاجية والدفعات</span>
                        <input
                          type="text"
                          value={capacityNote}
                          onChange={(e) => setCapacityNote(e.target.value)}
                          placeholder="مثال: تنفيذ كامل مع إرسال عينة فحص قبل الإنتاج"
                          className="w-full min-h-[38px] px-2.5 py-1.5 text-xs bg-[#FCFBF8] border border-[#DDD4C2] rounded-md"
                        />
                      </label>

                      <label className="block space-y-1 text-xs font-medium text-[#17221D] sm:col-span-3">
                        <span>رسالة الحرفي للتاجر</span>
                        <textarea
                          rows={2}
                          value={proposalMessage}
                          onChange={(e) => setProposalMessage(e.target.value)}
                          placeholder="تفاصيل الخامة وجودة التشطيب وموعد العينة الأولى..."
                          className="w-full px-2.5 py-1.5 text-xs bg-[#FCFBF8] border border-[#DDD4C2] rounded-md"
                        />
                      </label>
                    </div>

                    {proposalError && <p className="text-xs text-[#991B1B]">{proposalError}</p>}

                    <div className="flex items-center justify-between gap-3 pt-1">
                      <span className="text-xs text-[#5B6B62] tabular-nums">
                        الإجمالي التقديري:{' '}
                        <strong className="text-[#0F2E22]">
                          {(
                            Math.max(0, Number(unitPriceInput) || 0) * activeRequest.quantity
                          ).toLocaleString('ar-SA')}{' '}
                          ر.س
                        </strong>
                      </span>
                      <button
                        type="submit"
                        className="px-4 py-2 text-xs font-semibold bg-[#0F2E22] hover:bg-[#184231] text-[#FCFBF8] rounded-md cursor-pointer"
                      >
                        إرسال العرض
                      </button>
                    </div>
                  </form>
                )}

                {/* Side-by-Side Comparison Table */}
                {activeRequest.proposals.length === 0 ? (
                  <p className="text-xs text-[#5B6B62] bg-[#F9F6F0] border border-[#EFE9DD] rounded-md p-4">
                    {activeRequest.status === 'draft'
                      ? 'الطلب محفوظ كمسودة حالياً؛ اضغط «نشر الطلب الآن» لبدء استقبال عروض الحرفيين.'
                      : 'لم تصل عروض بعد على هذا الطلب. يمكنك الضغط على «تقديم عرض حرفي جديد» لتجربة استلام العروض ومقارنتها.'}
                  </p>
                ) : (
                  <div className="overflow-x-auto border border-[#DDD4C2] rounded-lg">
                    <table className="w-full text-xs text-right">
                      <thead className="bg-[#F4EFE4] text-[#35443C] border-b border-[#DDD4C2]">
                        <tr>
                          <th className="py-2.5 px-3 font-semibold">الحرفي وحالة التوثيق</th>
                          <th className="py-2.5 px-3 font-semibold">سعر القطعة</th>
                          <th className="py-2.5 px-3 font-semibold">الإجمالي</th>
                          <th className="py-2.5 px-3 font-semibold">مدة التسليم</th>
                          <th className="py-2.5 px-3 font-semibold">الطاقة والخطة</th>
                          <th className="py-2.5 px-3 font-semibold">الإجراء</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EFE9DD] tabular-nums">
                        {activeRequest.proposals.map((prop) => {
                          const isVerified =
                            prop.artisanVerificationStatus === 'independently_verified';
                          const isAccepted = prop.status === 'accepted';
                          return (
                            <tr
                              key={prop.id}
                              className={isAccepted ? 'bg-[#EBF5EE]' : 'hover:bg-[#F9F6F0]'}
                            >
                              <td className="py-3 px-3 align-top">
                                <p className="font-bold text-[#0F2E22]">{prop.artisanName}</p>
                                <p
                                  className={`text-[11px] inline-flex items-center gap-1 mt-0.5 ${
                                    isVerified ? 'text-[#156534]' : 'text-[#8A5A12]'
                                  }`}
                                >
                                  {isVerified ? (
                                    <BadgeCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                  ) : (
                                    <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                  )}
                                  <span>{VERIFICATION_LABELS[prop.artisanVerificationStatus].labelAr}</span>
                                </p>
                              </td>
                              <td className="py-3 px-3 align-top font-semibold text-[#17221D]">
                                {prop.unitPriceSar.toLocaleString('ar-SA')} ر.س
                              </td>
                              <td className="py-3 px-3 align-top font-bold text-[#966D28]">
                                {prop.totalPriceSar.toLocaleString('ar-SA')} ر.س
                              </td>
                              <td className="py-3 px-3 align-top text-[#17221D]">
                                {prop.deliveryDays} يوماً
                              </td>
                              <td className="py-3 px-3 align-top max-w-[230px]">
                                <p className="text-[#17221D]">{prop.proposedCapacityNote}</p>
                                <p className="text-[11px] text-[#5B6B62] mt-1">{prop.message}</p>
                              </td>
                              <td className="py-3 px-3 align-top whitespace-nowrap">
                                {isAccepted ? (
                                  <span className="inline-flex items-center gap-1 text-[#156534] font-bold">
                                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                                    <span>عرض مقبول</span>
                                  </span>
                                ) : prop.status === 'declined' ? (
                                  <span className="text-[#76847C]">غير مختار</span>
                                ) : activeRequest.status === 'proposals_received' ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setAcceptingProposalId(prop.id);
                                      setAgreementTerms(
                                        `توريد ${activeRequest.quantity} قطعة من ${activeCraft?.name ?? activeRequest.craftId} عبر ${prop.artisanName} بإجمالي تقديري ${prop.totalPriceSar} ر.س خلال ${prop.deliveryDays} يوماً مع اعتماد عينة أولية.`,
                                      );
                                    }}
                                    className="px-3 py-1.5 text-xs font-semibold bg-[#0F2E22] hover:bg-[#184231] text-[#FCFBF8] rounded-md cursor-pointer"
                                  >
                                    قبول وتسجيل الاتفاق
                                  </button>
                                ) : (
                                  <span className="text-[#5B6B62]">قيد المراجعة</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Confirm & Record Agreement Panel */}
                {acceptingProposalId && (
                  <div className="bg-[#FBF7EE] border border-[#B88A3B] rounded-lg p-4 space-y-3">
                    <h4 className="font-heritage text-lg font-bold text-[#0F2E22]">
                      تأكيد قبول العرض وتسجيل ملخص الاتفاق
                    </h4>
                    <p className="text-xs text-[#35443C]">
                      سيتم تحديث حالة الطلب إلى «مقبول (Accepted)» وتوثيق ملخص الاتفاق أدناه. لا تتم أي عمليات دفع مالي داخل هذا النموذج.
                    </p>
                    <textarea
                      rows={2}
                      value={agreementTerms}
                      onChange={(e) => setAgreementTerms(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-[#FCFBF8] border border-[#DDD4C2] rounded-md text-[#17221D]"
                    />
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setAcceptingProposalId(null)}
                        className="px-3 py-1.5 text-xs font-semibold text-[#5B6B62] hover:text-[#0F2E22] cursor-pointer"
                      >
                        إلغاء
                      </button>
                      <button
                        type="button"
                        onClick={handleConfirmAcceptProposal}
                        className="px-4 py-2 text-xs font-semibold bg-[#0F2E22] hover:bg-[#184231] text-[#FCFBF8] rounded-md cursor-pointer"
                      >
                        تأكيد وتسجيل الاتفاق
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Merchant <-> Artisan Communication Thread */}
              <div className="p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-heritage text-xl font-bold text-[#0F2E22] flex items-center gap-2">
                    <MessageSquare className="w-4 h-4 text-[#966D28]" aria-hidden="true" />
                    <span>المراسلات حول الطلب ({activeRequest.messages.length})</span>
                  </h3>
                  <div className="inline-flex rounded border border-[#DDD4C2] bg-[#F9F6F0] p-0.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setMessageRole('merchant')}
                      className={`px-2.5 py-1 rounded cursor-pointer font-semibold ${
                        messageRole === 'merchant'
                          ? 'bg-[#0F2E22] text-[#FCFBF8]'
                          : 'text-[#35443C]'
                      }`}
                    >
                      بصفة التاجر
                    </button>
                    <button
                      type="button"
                      onClick={() => setMessageRole('artisan')}
                      className={`px-2.5 py-1 rounded cursor-pointer font-semibold ${
                        messageRole === 'artisan'
                          ? 'bg-[#0F2E22] text-[#FCFBF8]'
                          : 'text-[#35443C]'
                      }`}
                    >
                      بصفة الحرفي
                    </button>
                  </div>
                </div>

                <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
                  {activeRequest.messages.length === 0 ? (
                    <p className="text-xs text-[#5B6B62] bg-[#F9F6F0] border border-[#EFE9DD] rounded-md p-3.5">
                      لا توجد رسائل بعد على هذا الطلب. ابدأ المحادثة للاستفسار عن العينات أو مواعيد التسليم.
                    </p>
                  ) : (
                    activeRequest.messages.map((msg) => (
                      <div
                        key={msg.id}
                        className={`p-3 rounded-lg border text-xs space-y-1 ${
                          msg.senderRole === 'merchant'
                            ? 'bg-[#F9F6F0] border-[#DDD4C2]'
                            : 'bg-[#EEF5F0] border-[#C5DDD0]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-[#0F2E22]">{msg.senderName}</span>
                          <span className="text-[10px] text-[#5B6B62] tabular-nums">
                            {msg.senderRole === 'merchant' ? 'التاجر' : 'الحرفي'} ·{' '}
                            {msg.sentAt.slice(0, 10)}
                          </span>
                        </div>
                        <p className="text-[#17221D] leading-relaxed">{msg.body}</p>
                      </div>
                    ))
                  )}
                </div>

                <form onSubmit={handleSendMessageSubmit} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={messageBody}
                    onChange={(e) => setMessageBody(e.target.value)}
                    placeholder={
                      messageRole === 'merchant'
                        ? 'اكتب استفساراً للحرفي حول العينات أو التغليف...'
                        : 'اكتب رداً من الحرفي حول التنفيذ أو الموعد...'
                    }
                    className="flex-1 min-h-[40px] px-3.5 py-2 text-xs sm:text-sm bg-[#F9F6F0] border border-[#DDD4C2] rounded-md text-[#17221D] focus:outline-none focus:border-[#0F2E22]"
                  />
                  <button
                    type="submit"
                    disabled={!messageBody.trim()}
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 text-xs font-semibold bg-[#0F2E22] hover:bg-[#184231] disabled:opacity-50 text-[#FCFBF8] rounded-md cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5 text-[#D8B467]" aria-hidden="true" />
                    <span>إرسال</span>
                  </button>
                </form>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
