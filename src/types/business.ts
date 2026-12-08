export type BusinessTabId =
  | 'directory'
  | 'portfolios'
  | 'custom-request'
  | 'supply'
  | 'collaboration'
  | 'my-requests'
  | 'dashboard'
  | 'business-model';

export type RequestKind =
  | 'custom_product'
  | 'supply_opportunity'
  | 'collaboration';

export type RequestStatus =
  | 'draft'
  | 'published'
  | 'proposals_received'
  | 'accepted'
  | 'in_progress'
  | 'completed';

/**
 * Verification is strictly separated from AI training progress.
 * Learners completing AI lessons or 3D workshops are NEVER auto-classified as certified artisans.
 */
export type ArtisanVerificationStatus =
  | 'independently_verified'
  | 'verification_pending'
  | 'learner_not_certified';

export type ArtisanAvailabilityStatus =
  | 'available'
  | 'limited'
  | 'booked';

export interface ArtisanProductExample {
  id: string;
  title: string;
  unitEstimateSar: number;
  minOrderQty: number;
  leadTimeDays: number;
}

export interface ArtisanProfile {
  id: string;
  name: string;
  cityArea: string;
  primaryCraftId: string;
  secondaryCraftIds: string[];
  headline: string;
  bio: string;
  avatarImage: string;
  skills: string[];
  learningAchievements: string[];
  verificationStatus: ArtisanVerificationStatus;
  /** Populated ONLY when verificationStatus === 'independently_verified' */
  independentVerificationAuthority?: string;
  independentVerificationRef?: string;
  independentVerifiedAt?: string;
  productionCapacityLabel?: string;
  monthlyUnitCapacity?: number;
  availability: ArtisanAvailabilityStatus;
  availabilityNote: string;
  productExamples: ArtisanProductExample[];
  contactChannelLabel: string;
  isDemoSample: boolean;
}

export interface PortfolioWorkItem {
  id: string;
  artisanId: string;
  craftId: string;
  title: string;
  description: string;
  imageUrl: string;
  dimensionsOrMaterials: string;
  productionTimeLabel: string;
  uploadedAt: string;
  isDemoSample: boolean;
}

export interface ArtisanProposal {
  id: string;
  requestId: string;
  artisanId: string;
  artisanName: string;
  artisanVerificationStatus: ArtisanVerificationStatus;
  unitPriceSar: number;
  totalPriceSar: number;
  deliveryDays: number;
  proposedCapacityNote: string;
  message: string;
  submittedAt: string;
  status: 'pending' | 'accepted' | 'declined';
  isDemoSample: boolean;
}

export interface RequestMessage {
  id: string;
  requestId: string;
  senderRole: 'merchant' | 'artisan';
  senderName: string;
  body: string;
  sentAt: string;
}

export interface RecordedAgreement {
  proposalId: string;
  artisanId: string;
  artisanName: string;
  agreedTotalSar: number;
  agreedQuantity: number;
  agreedDeliveryDate: string;
  summaryTerms: string;
  recordedAt: string;
  /** Always explicit: JUTHOOR records the non-binding agreement summary without processing payments */
  paymentSettlementNote: string;
}

export interface MerchantRequest {
  id: string;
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
  status: RequestStatus;
  targetArtisanId?: string;
  createdAt: string;
  updatedAt: string;
  proposals: ArtisanProposal[];
  messages: RequestMessage[];
  agreement?: RecordedAgreement;
  isDemoExample: boolean;
}

export interface BusinessState {
  schemaVersion: 1;
  updatedAt: string;
  artisans: ArtisanProfile[];
  portfolios: PortfolioWorkItem[];
  requests: MerchantRequest[];
}

export type PersistenceMode = 'server_json' | 'local_demo';

export interface RequestValidationResult {
  valid: boolean;
  errors: string[];
}

export interface CraftDemandStat {
  craftId: string;
  craftName: string;
  categoryLabel: string;
  requestCount: number;
  totalQuantity: number;
  avgBudgetSar: number;
  enrolledLearnersCount: number;
  completedLessonsCount: number;
  totalLessonsCount: number;
  completionRatePct: number;
  participatingArtisansCount: number;
}

export interface ConversionFunnelStep {
  status: RequestStatus;
  labelAr: string;
  count: number;
  percentageOfTotal: number;
}

export interface BusinessDashboardMetrics {
  totalRequests: number;
  liveUserRequestsCount: number;
  demoSampleRequestsCount: number;
  totalRequestedUnits: number;
  totalProposals: number;
  acceptedOrBeyondCount: number;
  completedCount: number;
  proposalCoveragePct: number;
  orderConversionPct: number;
  totalArtisans: number;
  independentlyVerifiedArtisans: number;
  learnerProfilesNotCertified: number;
  availableArtisansCount: number;
  totalPortfolioItems: number;
  trainingEnrolledCrafts: number;
  trainingCompletedSteps: number;
  trainingTotalSteps: number;
  trainingCompletionPct: number;
  completed3DWorkshopsCount: number;
  popularCrafts: CraftDemandStat[];
  merchantDemandByCraft: CraftDemandStat[];
  conversionFunnel: ConversionFunnelStep[];
}
