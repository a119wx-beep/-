import { CRAFT_CATEGORIES } from '../data/crafts';
import type {
  ArtisanAvailabilityStatus,
  ArtisanProfile,
  ArtisanProposal,
  ArtisanVerificationStatus,
  BusinessDashboardMetrics,
  BusinessState,
  ConversionFunnelStep,
  CraftDemandStat,
  MerchantRequest,
  RecordedAgreement,
  RequestKind,
  RequestStatus,
  RequestValidationResult,
} from '../types/business';
import type { CraftItem, LearningProgressState } from '../types/heritage';

export const REQUEST_STATUS_ORDER: RequestStatus[] = [
  'draft',
  'published',
  'proposals_received',
  'accepted',
  'in_progress',
  'completed',
];

export const REQUEST_STATUS_META: Record<
  RequestStatus,
  { labelAr: string; labelEn: string; toneClass: string }
> = {
  draft: {
    labelAr: 'مسودة',
    labelEn: 'Draft',
    toneClass: 'text-[#5B6B62] bg-[#EFE9DD] border-[#DDD4C2]',
  },
  published: {
    labelAr: 'منشور',
    labelEn: 'Published',
    toneClass: 'text-[#0F2E22] bg-[#E8F1EC] border-[#B6D0C2]',
  },
  proposals_received: {
    labelAr: 'تم استلام عروض',
    labelEn: 'Proposals Received',
    toneClass: 'text-[#8A5A12] bg-[#FBF3E4] border-[#E5C98E]',
  },
  accepted: {
    labelAr: 'مقبول',
    labelEn: 'Accepted',
    toneClass: 'text-[#156534] bg-[#E7F6EC] border-[#A7DCBA]',
  },
  in_progress: {
    labelAr: 'قيد التنفيذ',
    labelEn: 'In Progress',
    toneClass: 'text-[#0F4C5C] bg-[#E6F3F6] border-[#A7D3DE]',
  },
  completed: {
    labelAr: 'مكتمل',
    labelEn: 'Completed',
    toneClass: 'text-[#0F2E22] bg-[#DDF0E4] border-[#8AC4A0]',
  },
};

export const REQUEST_KIND_LABELS: Record<RequestKind, string> = {
  custom_product: 'طلب منتج مخصص',
  supply_opportunity: 'فرصة توريد وتصنيع',
  collaboration: 'طلب تعاون تجاري',
};

export const VERIFICATION_LABELS: Record<
  ArtisanVerificationStatus,
  { labelAr: string; helperAr: string; isCertified: boolean }
> = {
  independently_verified: {
    labelAr: 'موثّق عبر جهة مستقلة',
    helperAr: 'تم التحقق من مؤهلات الحرفي عبر مراجعة أو سجل مستقل خارج التقييم الآلي.',
    isCertified: true,
  },
  verification_pending: {
    labelAr: 'التوثيق قيد المراجعة المستقلة',
    helperAr: 'تقدّم الحرفي بطلب اعتماد مستقل ولم يصدر قرار التوثيق بعد.',
    isCertified: false,
  },
  learner_not_certified: {
    labelAr: 'متدرب في جُذور — غير معتمد مهنياً بعد',
    helperAr: 'إتمام الدروس أو التمارين الذكية لا يمنح اعتماداً حرفياً تلقائياً.',
    isCertified: false,
  },
};

export const AVAILABILITY_LABELS: Record<ArtisanAvailabilityStatus, string> = {
  available: 'متاح للطلبات التجارية',
  limited: 'متاح بسعة محدودة',
  booked: 'مكتمل الحجز حالياً',
};

const ALLOWED_TRANSITIONS: Record<RequestStatus, RequestStatus[]> = {
  draft: ['published'],
  published: ['proposals_received', 'draft'],
  proposals_received: ['accepted'],
  accepted: ['in_progress'],
  in_progress: ['completed'],
  completed: [],
};

export function canTransitionRequestStatus(
  from: RequestStatus,
  to: RequestStatus,
): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to);
}

export function getNextStatusAction(
  status: RequestStatus,
): { nextStatus: RequestStatus; actionLabelAr: string } | null {
  switch (status) {
    case 'draft':
      return { nextStatus: 'published', actionLabelAr: 'نشر الطلب الآن' };
    case 'accepted':
      return { nextStatus: 'in_progress', actionLabelAr: 'بدء التنفيذ (قيد التنفيذ)' };
    case 'in_progress':
      return { nextStatus: 'completed', actionLabelAr: 'تأكيد التسليم وإغلاق الطلب (مكتمل)' };
    default:
      return null;
  }
}

export function isSafeImageUrl(url: string): boolean {
  if (typeof url !== 'string' || !url.trim()) return false;
  const trimmed = url.trim();
  if (trimmed.startsWith('/src/assets/images/') && !trimmed.includes('..')) {
    return true;
  }
  if (/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) {
    return trimmed.length <= 750_000;
  }
  return false;
}

export interface NewMerchantRequestDraft {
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
}

export function validateMerchantRequestDraft(
  draft: NewMerchantRequestDraft,
): RequestValidationResult {
  const errors: string[] = [];
  if (!draft.title.trim() || draft.title.trim().length < 5) {
    errors.push('يرجى كتابة عنوان واضح للطلب (٥ أحرف على الأقل).');
  }
  if (!draft.requesterName.trim()) {
    errors.push('يرجى إدخال اسم مقدم الطلب أو مسؤول المتجر.');
  }
  if (!draft.craftId.trim()) {
    errors.push('يرجى اختيار الحرفة أو المنتج التراثي المطلوب.');
  }
  if (!Number.isFinite(draft.quantity) || draft.quantity < 1 || draft.quantity > 100000) {
    errors.push('يرجى تحديد كمية صحيحة (قطعة واحدة على الأقل).');
  }
  if (!Number.isFinite(draft.budgetSar) || draft.budgetSar <= 0) {
    errors.push('يرجى إدخال ميزانية تقديرية صالحة بالريال السعودي.');
  }
  if (!draft.specifications.trim() || draft.specifications.trim().length < 10) {
    errors.push('يرجى توضيح المواصفات المطلوبة (المقاسات، الخامات، أو تفاصيل التغليف).');
  }
  if (!draft.requestedDeliveryDate.trim()) {
    errors.push('يرجى تحديد تاريخ التسليم المطلوب.');
  }
  for (const img of draft.referenceImages) {
    if (!isSafeImageUrl(img)) {
      errors.push('إحدى الصور المرجعية بصيغة غير مدعومة؛ يرجى استخدام صور PNG أو JPG أو WebP.');
      break;
    }
  }
  return { valid: errors.length === 0, errors };
}

export function transitionRequestStatus(
  request: MerchantRequest,
  targetStatus: RequestStatus,
  nowIso: string = new Date().toISOString(),
): MerchantRequest {
  if (!canTransitionRequestStatus(request.status, targetStatus)) {
    throw new Error(`Invalid status transition from ${request.status} to ${targetStatus}`);
  }
  return {
    ...request,
    status: targetStatus,
    updatedAt: nowIso,
  };
}

export function addProposalToRequest(
  request: MerchantRequest,
  proposal: Omit<ArtisanProposal, 'id' | 'requestId' | 'submittedAt' | 'status'>,
  nowIso: string = new Date().toISOString(),
): MerchantRequest {
  if (request.status !== 'published' && request.status !== 'proposals_received') {
    throw new Error('لا يمكن إرسال عروض إلا للطلبات المنشورة أو التي تستقبل عروضاً.');
  }
  const newProposal: ArtisanProposal = {
    ...proposal,
    id: `prop-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    requestId: request.id,
    submittedAt: nowIso,
    status: 'pending',
  };
  return {
    ...request,
    status: 'proposals_received',
    updatedAt: nowIso,
    proposals: [...request.proposals, newProposal],
  };
}

export function acceptProposalAndRecordAgreement(
  request: MerchantRequest,
  proposalId: string,
  summaryTerms: string,
  nowIso: string = new Date().toISOString(),
): MerchantRequest {
  if (request.status !== 'proposals_received') {
    throw new Error('يجب استلام عروض قبل قبول أحدها وتسجيل الاتفاق.');
  }
  const chosen = request.proposals.find((p) => p.id === proposalId);
  if (!chosen) {
    throw new Error('العرض المحدد غير موجود.');
  }

  const updatedProposals: ArtisanProposal[] = request.proposals.map((p) => ({
    ...p,
    status: p.id === proposalId ? 'accepted' : 'declined',
  }));

  const agreement: RecordedAgreement = {
    proposalId: chosen.id,
    artisanId: chosen.artisanId,
    artisanName: chosen.artisanName,
    agreedTotalSar: chosen.totalPriceSar,
    agreedQuantity: request.quantity,
    agreedDeliveryDate: request.requestedDeliveryDate,
    summaryTerms:
      summaryTerms.trim() ||
      `اتفاق مبدئي على تنفيذ ${request.quantity} قطعة بقيمة تقديرية ${chosen.totalPriceSar} ر.س خلال ${chosen.deliveryDays} يوماً.`,
    recordedAt: nowIso,
    paymentSettlementNote:
      'سجل اتفاق توثيقي غير ملزم مالياً؛ لا تتم عمليات الدفع أو التحصيل المالي داخل هذا الوضع وتخضع للترتيبات التعاقدية المستقلة.',
  };

  return {
    ...request,
    status: 'accepted',
    updatedAt: nowIso,
    proposals: updatedProposals,
    agreement,
  };
}

export function filterArtisans(
  artisans: ArtisanProfile[],
  filters: {
    query: string;
    craftId: string;
    availability: ArtisanAvailabilityStatus | 'all';
    verifiedOnly: boolean;
  },
): ArtisanProfile[] {
  const q = filters.query.trim().toLowerCase();
  return artisans.filter((artisan) => {
    if (filters.verifiedOnly && artisan.verificationStatus !== 'independently_verified') {
      return false;
    }
    if (filters.availability !== 'all' && artisan.availability !== filters.availability) {
      return false;
    }
    if (
      filters.craftId !== 'all' &&
      artisan.primaryCraftId !== filters.craftId &&
      !artisan.secondaryCraftIds.includes(filters.craftId)
    ) {
      return false;
    }
    if (q) {
      const haystack = [
        artisan.name,
        artisan.cityArea,
        artisan.headline,
        artisan.bio,
        ...artisan.skills,
        ...artisan.productExamples.map((p) => p.title),
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

export function isArtisanIndependentlyCertified(artisan: ArtisanProfile): boolean {
  return (
    artisan.verificationStatus === 'independently_verified' &&
    Boolean(artisan.independentVerificationAuthority?.trim())
  );
}

/**
 * Pure illustrative preview for proposed Marketplace Commission model.
 * Explicitly NOT realized commercial revenue.
 */
export function calculateProposedCommissionPreview(
  orderAmountSar: number,
  commissionRatePct: number,
): {
  grossSar: number;
  commissionRatePct: number;
  estimatedPlatformFeeSar: number;
  estimatedArtisanNetSar: number;
} {
  const safeGross = Math.max(0, Number.isFinite(orderAmountSar) ? orderAmountSar : 0);
  const safeRate = Math.min(25, Math.max(0, Number.isFinite(commissionRatePct) ? commissionRatePct : 0));
  const estimatedPlatformFeeSar = Math.round((safeGross * safeRate) / 100);
  const estimatedArtisanNetSar = Math.max(0, Math.round(safeGross - estimatedPlatformFeeSar));
  return {
    grossSar: Math.round(safeGross),
    commissionRatePct: safeRate,
    estimatedPlatformFeeSar,
    estimatedArtisanNetSar,
  };
}

export function computeBusinessDashboardMetrics(
  crafts: CraftItem[],
  progress: LearningProgressState,
  businessState: BusinessState,
  options?: { includeDemoSamples?: boolean },
): BusinessDashboardMetrics {
  const includeDemo = options?.includeDemoSamples ?? true;
  const activeRequests = includeDemo
    ? businessState.requests
    : businessState.requests.filter((r) => !r.isDemoExample);
  const activeArtisans = includeDemo
    ? businessState.artisans
    : businessState.artisans.filter((a) => !a.isDemoSample);
  const activePortfolios = includeDemo
    ? businessState.portfolios
    : businessState.portfolios.filter((p) => !p.isDemoSample);

  const categoryTitleMap = new Map(CRAFT_CATEGORIES.map((c) => [c.id, c.label]));

  let trainingTotalSteps = 0;
  let trainingCompletedSteps = 0;
  let trainingEnrolledCrafts = 0;

  const craftStats: CraftDemandStat[] = crafts.map((craft) => {
    const craftRequests = activeRequests.filter((r) => r.craftId === craft.id);
    const totalQuantity = craftRequests.reduce((sum, r) => sum + r.quantity, 0);
    const totalBudget = craftRequests.reduce((sum, r) => sum + r.budgetSar, 0);
    const avgBudgetSar =
      craftRequests.length > 0 ? Math.round(totalBudget / craftRequests.length) : 0;

    const completedStepIds = progress.crafts[craft.id]?.completedStepIds ?? [];
    const totalLessonsCount = craft.steps.length;
    const completedLessonsCount = Math.min(completedStepIds.length, totalLessonsCount);
    const hasActivity =
      completedLessonsCount > 0 ||
      Boolean(progress.crafts[craft.id]?.lastChapterId) ||
      progress.lastVisitedCraftId === craft.id;

    trainingTotalSteps += totalLessonsCount;
    trainingCompletedSteps += completedLessonsCount;
    if (hasActivity) trainingEnrolledCrafts += 1;

    const participatingArtisansCount = activeArtisans.filter(
      (a) => a.primaryCraftId === craft.id || a.secondaryCraftIds.includes(craft.id),
    ).length;

    const completionRatePct =
      totalLessonsCount > 0 ? Math.round((completedLessonsCount / totalLessonsCount) * 100) : 0;

    return {
      craftId: craft.id,
      craftName: craft.name,
      categoryLabel: categoryTitleMap.get(craft.category) ?? craft.category,
      requestCount: craftRequests.length,
      totalQuantity,
      avgBudgetSar,
      enrolledLearnersCount: hasActivity ? 1 : 0,
      completedLessonsCount,
      totalLessonsCount,
      completionRatePct,
      participatingArtisansCount,
    };
  });

  const popularCrafts = [...craftStats]
    .sort((a, b) => {
      const scoreA =
        a.requestCount * 5 +
        a.participatingArtisansCount * 3 +
        a.completedLessonsCount * 2 +
        a.enrolledLearnersCount;
      const scoreB =
        b.requestCount * 5 +
        b.participatingArtisansCount * 3 +
        b.completedLessonsCount * 2 +
        b.enrolledLearnersCount;
      return scoreB - scoreA || b.totalQuantity - a.totalQuantity;
    })
    .slice(0, 6);

  const merchantDemandByCraft = craftStats
    .filter((c) => c.requestCount > 0)
    .sort((a, b) => b.totalQuantity - a.totalQuantity || b.requestCount - a.requestCount);

  const totalRequests = activeRequests.length;
  const liveUserRequestsCount = businessState.requests.filter((r) => !r.isDemoExample).length;
  const demoSampleRequestsCount = businessState.requests.filter((r) => r.isDemoExample).length;
  const totalRequestedUnits = activeRequests.reduce((sum, r) => sum + r.quantity, 0);
  const totalProposals = activeRequests.reduce((sum, r) => sum + r.proposals.length, 0);

  const requestsWithProposals = activeRequests.filter(
    (r) =>
      r.proposals.length > 0 ||
      r.status === 'proposals_received' ||
      r.status === 'accepted' ||
      r.status === 'in_progress' ||
      r.status === 'completed',
  ).length;

  const acceptedOrBeyondCount = activeRequests.filter(
    (r) => r.status === 'accepted' || r.status === 'in_progress' || r.status === 'completed',
  ).length;
  const completedCount = activeRequests.filter((r) => r.status === 'completed').length;

  const conversionFunnel: ConversionFunnelStep[] = REQUEST_STATUS_ORDER.map((status) => {
    const count = activeRequests.filter((r) => r.status === status).length;
    return {
      status,
      labelAr: REQUEST_STATUS_META[status].labelAr,
      count,
      percentageOfTotal: totalRequests > 0 ? Math.round((count / totalRequests) * 100) : 0,
    };
  });

  const independentlyVerifiedArtisans = activeArtisans.filter(isArtisanIndependentlyCertified).length;
  const learnerProfilesNotCertified = activeArtisans.filter(
    (a) => a.verificationStatus === 'learner_not_certified',
  ).length;
  const availableArtisansCount = activeArtisans.filter(
    (a) => a.availability === 'available' || a.availability === 'limited',
  ).length;

  return {
    totalRequests,
    liveUserRequestsCount,
    demoSampleRequestsCount,
    totalRequestedUnits,
    totalProposals,
    acceptedOrBeyondCount,
    completedCount,
    proposalCoveragePct:
      totalRequests > 0 ? Math.round((requestsWithProposals / totalRequests) * 100) : 0,
    orderConversionPct:
      totalRequests > 0 ? Math.round((acceptedOrBeyondCount / totalRequests) * 100) : 0,
    totalArtisans: activeArtisans.length,
    independentlyVerifiedArtisans,
    learnerProfilesNotCertified,
    availableArtisansCount,
    totalPortfolioItems: activePortfolios.length,
    trainingEnrolledCrafts,
    trainingCompletedSteps,
    trainingTotalSteps,
    trainingCompletionPct:
      trainingTotalSteps > 0 ? Math.round((trainingCompletedSteps / trainingTotalSteps) * 100) : 0,
    completed3DWorkshopsCount: progress.completedWorkshops3D.length,
    popularCrafts,
    merchantDemandByCraft,
    conversionFunnel,
  };
}
