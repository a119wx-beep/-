import assert from 'node:assert/strict';
import test from 'node:test';
import { createInitialBusinessSeed, FEATURED_DEMO_REQUEST_ID } from '../data/businessSeed';
import { CRAFTS_CATALOG } from '../data/crafts';
import type { LearningProgressState } from '../types/heritage';
import {
  acceptProposalAndRecordAgreement,
  addProposalToRequest,
  calculateProposedCommissionPreview,
  canTransitionRequestStatus,
  computeBusinessDashboardMetrics,
  filterArtisans,
  isArtisanIndependentlyCertified,
  isSafeImageUrl,
  transitionRequestStatus,
  validateMerchantRequestDraft,
} from './businessRules';

test('verification policy never auto-certifies learners based only on AI lessons', () => {
  const seed = createInitialBusinessSeed();
  const learner = seed.artisans.find((a) => a.id === 'art-sara-al-mulhim-learner');
  const verifiedMaster = seed.artisans.find((a) => a.id === 'art-um-salman-khous');

  assert.ok(learner);
  assert.ok(verifiedMaster);
  assert.equal(isArtisanIndependentlyCertified(learner), false);
  assert.equal(isArtisanIndependentlyCertified(verifiedMaster), true);

  const verifiedOnly = filterArtisans(seed.artisans, {
    query: '',
    craftId: 'all',
    availability: 'all',
    verifiedOnly: true,
  });
  assert.equal(
    verifiedOnly.some((a) => a.id === learner.id),
    false,
  );
  assert.equal(
    verifiedOnly.some((a) => a.id === verifiedMaster.id),
    true,
  );
});

test('featured 100-piece Al-Ahsa palm-leaf gift shop demonstration workflow transitions end-to-end', () => {
  const seed = createInitialBusinessSeed();
  const demoReq = seed.requests.find((r) => r.id === FEATURED_DEMO_REQUEST_ID);
  assert.ok(demoReq);
  assert.equal(demoReq.quantity, 100);
  assert.equal(demoReq.craftId, 'saf-al-khous');
  assert.equal(demoReq.status, 'proposals_received');
  assert.equal(demoReq.isDemoExample, true);
  assert.ok(demoReq.proposals.length >= 2);

  // Accept first proposal and record non-binding agreement
  const accepted = acceptProposalAndRecordAgreement(
    demoReq,
    demoReq.proposals[0].id,
    'اتفاق على توريد 100 قطعة خوص مع عينة أولى خلال ٣ أيام.',
  );
  assert.equal(accepted.status, 'accepted');
  assert.ok(accepted.agreement);
  assert.equal(accepted.agreement.agreedQuantity, 100);
  assert.equal(accepted.proposals[0].status, 'accepted');
  assert.equal(accepted.proposals[1].status, 'declined');

  // Step through In Progress -> Completed
  const inProgress = transitionRequestStatus(accepted, 'in_progress');
  assert.equal(inProgress.status, 'in_progress');

  const completed = transitionRequestStatus(inProgress, 'completed');
  assert.equal(completed.status, 'completed');

  // Cannot skip backwards from completed
  assert.equal(canTransitionRequestStatus('completed', 'draft'), false);
  assert.throws(() => transitionRequestStatus(completed, 'draft'));
});

test('draft -> published -> proposal received transitions and validation work cleanly', () => {
  const invalid = validateMerchantRequestDraft({
    kind: 'custom_product',
    title: 'قصير',
    requesterName: '',
    organizationName: '',
    craftId: '',
    productSummary: '',
    quantity: 0,
    specifications: 'ناقص',
    budgetSar: -10,
    requestedDeliveryDate: '',
    referenceImages: ['javascript:alert(1)'],
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.length >= 5);
  assert.equal(isSafeImageUrl('javascript:alert(1)'), false);
  assert.equal(isSafeImageUrl('data:image/svg+xml;base64,PHN2Zz4='), false);
  assert.equal(isSafeImageUrl('/src/assets/images/craft_saf_khous_1796510335317.jpg'), true);

  const seed = createInitialBusinessSeed();
  const publishedReq = seed.requests.find((r) => r.status === 'published');
  assert.ok(publishedReq);

  const withProposal = addProposalToRequest(publishedReq, {
    artisanId: 'art-abdullah-al-gharash-pottery',
    artisanName: 'عبدالله الغراش',
    artisanVerificationStatus: 'independently_verified',
    unitPriceSar: 85,
    totalPriceSar: 5100,
    deliveryDays: 16,
    proposedCapacityNote: 'توريد كامل عبر دوغة القارة',
    message: 'جاهزون للتنفيذ خلال ١٦ يوماً.',
    isDemoSample: false,
  });
  assert.equal(withProposal.status, 'proposals_received');
  assert.equal(withProposal.proposals.length, 1);
});

test('proposed commission calculator computes accurate bounded preview figures', () => {
  const preview = calculateProposedCommissionPreview(8500, 8);
  assert.equal(preview.grossSar, 8500);
  assert.equal(preview.estimatedPlatformFeeSar, 680);
  assert.equal(preview.estimatedArtisanNetSar, 7820);

  const clamped = calculateProposedCommissionPreview(-500, 99);
  assert.equal(clamped.grossSar, 0);
  assert.equal(clamped.commissionRatePct, 25);
});

test('Data Science Dashboard metrics accurately aggregate live learning progress and merchant demand', () => {
  const seed = createInitialBusinessSeed();
  const progress: LearningProgressState = {
    version: 2,
    crafts: {
      'saf-al-khous': {
        completedStepIds: CRAFTS_CATALOG.find((c) => c.id === 'saf-al-khous')!
          .steps.slice(0, 2)
          .map((s) => s.id),
        updatedAt: '2026-04-15T09:00:00.000Z',
      },
    },
    completedWorkshops3D: ['palm-weaving'],
    weaving3DCompleted: true,
    weaving3DBestAttempts: 1,
    liveSessionsCompleted: 0,
    lastVisitedCraftId: 'saf-al-khous',
  };

  const withDemo = computeBusinessDashboardMetrics(CRAFTS_CATALOG, progress, seed, {
    includeDemoSamples: true,
  });
  assert.equal(withDemo.totalRequests, 3);
  assert.equal(withDemo.demoSampleRequestsCount, 3);
  assert.equal(withDemo.liveUserRequestsCount, 0);
  assert.equal(withDemo.totalRequestedUnits, 180);
  assert.equal(withDemo.trainingCompletedSteps, 2);
  assert.equal(withDemo.completed3DWorkshopsCount, 1);
  assert.equal(withDemo.merchantDemandByCraft[0].craftId, 'saf-al-khous');
  assert.equal(withDemo.merchantDemandByCraft[0].totalQuantity, 100);

  const liveOnly = computeBusinessDashboardMetrics(CRAFTS_CATALOG, progress, seed, {
    includeDemoSamples: false,
  });
  assert.equal(liveOnly.totalRequests, 0);
  assert.equal(liveOnly.totalRequestedUnits, 0);
  assert.equal(liveOnly.trainingCompletedSteps, 2);
});
