import { useEffect, useState } from 'react';
import {
  BarChart3,
  Briefcase,
  Building2,
  ClipboardList,
  FolderKanban,
  Handshake,
  Image,
  PackagePlus,
  RotateCcw,
  Sparkles,
  Users,
} from 'lucide-react';
import {
  acceptProposalAndRecordAgreement,
  addProposalToRequest,
  transitionRequestStatus,
} from '../../business/businessRules';
import { FEATURED_DEMO_REQUEST_ID, createInitialBusinessSeed } from '../../data/businessSeed';
import {
  loadPersistedBusinessState,
  resetBusinessDemoState,
  savePersistedBusinessState,
} from '../../services/businessStorage';
import type {
  ArtisanProfile,
  ArtisanProposal,
  BusinessState,
  BusinessTabId,
  MerchantRequest,
  PersistenceMode,
  PortfolioWorkItem,
  RequestKind,
  RequestStatus,
} from '../../types/business';
import type { LearningProgressState } from '../../types/heritage';
import { ArtisanDirectoryPanel } from './ArtisanDirectoryPanel';
import { ArtisanPortfolioPanel } from './ArtisanPortfolioPanel';
import { BusinessModelPanel } from './BusinessModelPanel';
import { DataScienceDashboardPanel } from './DataScienceDashboardPanel';
import { MerchantRequestForm } from './MerchantRequestForm';
import { RequestsWorkflowPanel } from './RequestsWorkflowPanel';

interface BusinessOpportunitiesViewProps {
  progress: LearningProgressState;
  onOpenCraft: (craftId: string) => void;
  onAskTutorBusinessHelp: () => void;
}

const BUSINESS_TABS: { id: BusinessTabId; label: string; icon: typeof Users }[] = [
  { id: 'directory', label: 'دليل الحرفيين', icon: Users },
  { id: 'portfolios', label: 'أعمال الحرفيين', icon: Image },
  { id: 'custom-request', label: 'طلب منتج مخصص', icon: PackagePlus },
  { id: 'supply', label: 'فرص التوريد والتصنيع', icon: FolderKanban },
  { id: 'collaboration', label: 'طلب تعاون تجاري', icon: Handshake },
  { id: 'my-requests', label: 'طلباتي', icon: ClipboardList },
  { id: 'dashboard', label: 'لوحة البيانات', icon: BarChart3 },
  { id: 'business-model', label: 'نموذج العمل', icon: Building2 },
];

export function BusinessOpportunitiesView({
  progress,
  onOpenCraft,
  onAskTutorBusinessHelp,
}: BusinessOpportunitiesViewProps) {
  const [activeTab, setActiveTab] = useState<BusinessTabId>('directory');
  const [businessState, setBusinessState] = useState<BusinessState>(() =>
    createInitialBusinessSeed(),
  );
  const [persistenceMode, setPersistenceMode] = useState<PersistenceMode>('local_demo');
  const [isLoaded, setIsLoaded] = useState(false);
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(
    FEATURED_DEMO_REQUEST_ID,
  );
  const [preselectedArtisan, setPreselectedArtisan] = useState<ArtisanProfile | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void loadPersistedBusinessState().then(({ state, mode }) => {
      if (!active) return;
      setBusinessState(state);
      setPersistenceMode(mode);
      setIsLoaded(true);
    });
    return () => {
      active = false;
    };
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 4500);
  };

  const commitBusinessState = (updater: (prev: BusinessState) => BusinessState) => {
    setBusinessState((prev) => {
      const next: BusinessState = {
        ...updater(prev),
        updatedAt: new Date().toISOString(),
      };
      void savePersistedBusinessState(next).then((mode) => {
        setPersistenceMode(mode);
      });
      return next;
    });
  };

  const handleRequestArtisan = (artisan: ArtisanProfile) => {
    setPreselectedArtisan(artisan);
    setActiveTab('custom-request');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAddPortfolioWork = (
    work: Omit<PortfolioWorkItem, 'id' | 'uploadedAt' | 'isDemoSample'>,
  ) => {
    const newItem: PortfolioWorkItem = {
      ...work,
      id: `port-user-${Date.now()}`,
      uploadedAt: new Date().toISOString(),
      isDemoSample: false,
    };
    commitBusinessState((prev) => ({
      ...prev,
      portfolios: [newItem, ...prev.portfolios],
    }));
    showToast('تم حفظ العمل الجديد في معرض أعمال الحرفيين.');
  };

  const handleCreateRequest = (payload: {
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
  }) => {
    const now = new Date().toISOString();
    const newRequest: MerchantRequest = {
      id: `req-user-${Date.now()}`,
      kind: payload.kind,
      title: payload.title,
      requesterName: payload.requesterName,
      organizationName: payload.organizationName,
      craftId: payload.craftId,
      productSummary: payload.productSummary,
      quantity: payload.quantity,
      specifications: payload.specifications,
      budgetSar: payload.budgetSar,
      requestedDeliveryDate: payload.requestedDeliveryDate,
      referenceImages: payload.referenceImages,
      status: payload.initialStatus,
      targetArtisanId: payload.targetArtisanId,
      createdAt: now,
      updatedAt: now,
      proposals: [],
      messages: [],
      isDemoExample: false,
    };

    commitBusinessState((prev) => ({
      ...prev,
      requests: [newRequest, ...prev.requests],
    }));
    setPreselectedArtisan(null);
    setSelectedRequestId(newRequest.id);
    setActiveTab('my-requests');
    showToast(
      payload.initialStatus === 'draft'
        ? 'تم حفظ الطلب كمسودة في «طلباتي».'
        : 'تم نشر الطلب بنجاح وأصبح جاهزاً لاستقبال عروض الحرفيين.',
    );
  };

  const handleTransitionStatus = (requestId: string, nextStatus: RequestStatus) => {
    commitBusinessState((prev) => ({
      ...prev,
      requests: prev.requests.map((req) =>
        req.id === requestId ? transitionRequestStatus(req, nextStatus) : req,
      ),
    }));
    showToast('تم تحديث حالة الطلب بنجاح.');
  };

  const handleSubmitProposal = (
    requestId: string,
    proposal: Omit<ArtisanProposal, 'id' | 'requestId' | 'submittedAt' | 'status'>,
  ) => {
    commitBusinessState((prev) => ({
      ...prev,
      requests: prev.requests.map((req) =>
        req.id === requestId ? addProposalToRequest(req, proposal) : req,
      ),
    }));
    showToast('تم استلام عرض الحرفي وإضافته لجدول المقارنة.');
  };

  const handleAcceptProposal = (
    requestId: string,
    proposalId: string,
    termsSummary: string,
  ) => {
    commitBusinessState((prev) => ({
      ...prev,
      requests: prev.requests.map((req) =>
        req.id === requestId
          ? acceptProposalAndRecordAgreement(req, proposalId, termsSummary)
          : req,
      ),
    }));
    showToast('تم قبول العرض وتسجيل ملخص الاتفاق المبدئي (دون تحصيل مالي).');
  };

  const handleSendMessage = (
    requestId: string,
    payload: { senderRole: 'merchant' | 'artisan'; senderName: string; body: string },
  ) => {
    const newMsg = {
      id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      requestId,
      senderRole: payload.senderRole,
      senderName: payload.senderName,
      body: payload.body,
      sentAt: new Date().toISOString(),
    };
    commitBusinessState((prev) => ({
      ...prev,
      requests: prev.requests.map((req) =>
        req.id === requestId
          ? {
              ...req,
              updatedAt: newMsg.sentAt,
              messages: [...req.messages, newMsg],
            }
          : req,
      ),
    }));
  };

  const handleOpenDemoExample = () => {
    setSelectedRequestId(FEATURED_DEMO_REQUEST_ID);
    setActiveTab('supply');
  };

  const handleResetDemo = async () => {
    const reset = await resetBusinessDemoState();
    setBusinessState(reset.state);
    setPersistenceMode(reset.mode);
    setSelectedRequestId(FEATURED_DEMO_REQUEST_ID);
    showToast('تمت استعادة الحالة التوضيحية الافتراضية لقسم الفرص التجارية.');
  };

  const featuredDemo = businessState.requests.find((r) => r.id === FEATURED_DEMO_REQUEST_ID);

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 pb-28 lg:pb-12">
      {/* Section Header */}
      <header className="bg-[#0F2E22] text-[#FCFBF8] rounded-xl border border-[#184231] p-6 sm:p-7 space-y-5">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-semibold text-[#D8B467] flex items-center gap-1.5">
              <Briefcase className="w-4 h-4" aria-hidden="true" />
              <span>فرص تجارية | جُذور للأعمال والحرفيين</span>
            </p>
            <h1 className="font-heritage text-3xl sm:text-4xl font-bold text-[#FCFBF8] leading-tight">
              ربط التعليم التراثي بفرص التصنيع والتوريد في الأحساء
            </h1>
            <p className="text-xs sm:text-sm text-[#DDD4C2] leading-relaxed">
              تصفّح دليل الحرفيين وأعمالهم الفعلية، أرسل طلبات منتجات مخصصة أو فرص توريد، قارن العروض وتواصل مباشرة، وتابع بيانات الطلب والتعلّم في مكان واحد.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onAskTutorBusinessHelp}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#184231] hover:bg-[#235943] text-[#FCFBF8] border border-[#D8B467]/40 rounded-md cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#D8B467]" aria-hidden="true" />
              <span>اسأل معلّم جذور عن خطوات الطلب</span>
            </button>
            <button
              type="button"
              onClick={() => void handleResetDemo()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-transparent hover:bg-[#184231] text-[#DDD4C2] border border-[#DDD4C2]/30 rounded-md cursor-pointer"
              title="استعادة النماذج التوضيحية الافتراضية"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>إعادة ضبط العرض التوضيحي</span>
            </button>
          </div>
        </div>

        {/* Featured 100-Piece Al-Ahsa Palm-Leaf Gift Shop Demo Banner */}
        {featuredDemo && (
          <div className="bg-[#184231] border border-[#D8B467]/40 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <p className="text-[11px] font-semibold text-[#D8B467]">
                نموذج توضيحي تفاعلي كامل · {persistenceMode === 'server_json' ? 'حفظ على الخادم المحلي' : 'وضع عرض محلي بالمتصفح'}
              </p>
              <p className="text-sm font-bold text-[#FCFBF8]">{featuredDemo.title}</p>
              <p className="text-xs text-[#DDD4C2]">
                جرّب مقارنة عروض الحرفيين ({featuredDemo.proposals.length} عروض)، المراسلة، تسجيل الاتفاق، وتتبع المراحل الست للطلب دون أي مدفوعات وهمية.
              </p>
            </div>
            <button
              type="button"
              onClick={handleOpenDemoExample}
              className="px-4 py-2.5 text-xs font-bold bg-[#D8B467] hover:bg-[#C6A052] text-[#081C15] rounded-md cursor-pointer whitespace-nowrap shrink-0"
            >
              افتح حالة الـ 100 قطعة خوص
            </button>
          </div>
        )}
      </header>

      {/* Live Toast Feedback */}
      {toastMessage && (
        <div
          role="status"
          className="bg-[#EBF5EE] border border-[#8AC4A0] text-[#0F2E22] rounded-lg px-4 py-3 text-xs sm:text-sm font-semibold"
        >
          {toastMessage}
        </div>
      )}

      {/* Sub-Navigation Tabs (All 6 requested areas + Dashboard + Business Model visible at a glance) */}
      <nav
        aria-label="أقسام الفرص التجارية"
        className="bg-[#FCFBF8] border border-[#DDD4C2] rounded-lg p-1.5"
      >
        <div className="flex flex-wrap items-center gap-1">
          {BUSINESS_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            const badgeCount =
              tab.id === 'my-requests'
                ? businessState.requests.length
                : tab.id === 'supply'
                  ? businessState.requests.filter((r) => r.status !== 'draft').length
                  : null;

            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                aria-current={active ? 'page' : undefined}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#0F2E22] text-[#FCFBF8]'
                    : 'text-[#35443C] hover:bg-[#EFE9DD] hover:text-[#0F2E22]'
                }`}
              >
                <Icon
                  className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-[#D8B467]' : 'text-[#966D28]'}`}
                  aria-hidden="true"
                />
                <span>{tab.label}</span>
                {badgeCount !== null && (
                  <span
                    className={`text-[11px] tabular-nums mr-0.5 ${
                      active ? 'text-[#D8B467]' : 'text-[#5B6B62]'
                    }`}
                  >
                    ({badgeCount})
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Active Sub-View */}
      {!isLoaded ? (
        <div className="bg-[#FCFBF8] border border-[#DDD4C2] rounded-lg p-10 text-center text-sm text-[#5B6B62]">
          جاري تحميل بيانات قسم الفرص التجارية...
        </div>
      ) : (
        <div>
          {activeTab === 'directory' && (
            <ArtisanDirectoryPanel
              artisans={businessState.artisans}
              portfolios={businessState.portfolios}
              onRequestArtisan={handleRequestArtisan}
              onOpenCraft={onOpenCraft}
            />
          )}

          {activeTab === 'portfolios' && (
            <ArtisanPortfolioPanel
              artisans={businessState.artisans}
              portfolios={businessState.portfolios}
              onAddPortfolioWork={handleAddPortfolioWork}
              onRequestArtisan={handleRequestArtisan}
            />
          )}

          {activeTab === 'custom-request' && (
            <MerchantRequestForm
              defaultKind="custom_product"
              preselectedArtisan={preselectedArtisan}
              artisans={businessState.artisans}
              onClearPreselectedArtisan={() => setPreselectedArtisan(null)}
              onCreateRequest={handleCreateRequest}
            />
          )}

          {activeTab === 'collaboration' && (
            <MerchantRequestForm
              defaultKind="collaboration"
              preselectedArtisan={preselectedArtisan}
              artisans={businessState.artisans}
              onClearPreselectedArtisan={() => setPreselectedArtisan(null)}
              onCreateRequest={handleCreateRequest}
            />
          )}

          {activeTab === 'supply' && (
            <RequestsWorkflowPanel
              mode="supply"
              requests={businessState.requests}
              artisans={businessState.artisans}
              selectedRequestId={selectedRequestId}
              onSelectRequest={setSelectedRequestId}
              onCreateNewRequestClick={() => setActiveTab('custom-request')}
              onTransitionStatus={handleTransitionStatus}
              onSubmitProposal={handleSubmitProposal}
              onAcceptProposal={handleAcceptProposal}
              onSendMessage={handleSendMessage}
            />
          )}

          {activeTab === 'my-requests' && (
            <RequestsWorkflowPanel
              mode="my-requests"
              requests={businessState.requests}
              artisans={businessState.artisans}
              selectedRequestId={selectedRequestId}
              onSelectRequest={setSelectedRequestId}
              onCreateNewRequestClick={() => setActiveTab('custom-request')}
              onTransitionStatus={handleTransitionStatus}
              onSubmitProposal={handleSubmitProposal}
              onAcceptProposal={handleAcceptProposal}
              onSendMessage={handleSendMessage}
            />
          )}

          {activeTab === 'dashboard' && (
            <DataScienceDashboardPanel
              progress={progress}
              businessState={businessState}
              persistenceMode={persistenceMode}
              onJumpToRequests={() => setActiveTab('supply')}
            />
          )}

          {activeTab === 'business-model' && <BusinessModelPanel />}
        </div>
      )}
    </div>
  );
}
