import { useCallback, useEffect, useRef, useState, type MutableRefObject } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Info,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import {
  BISHT_STAGES,
  createInitialBishtState,
  executeBishtStitch,
  type BishtSimulationState,
  type BishtThreadType,
  type BishtZone,
} from './workshopRules';
import {
  BishtEmbroiderySceneController,
  type BishtCameraPreset,
} from './bishtEmbroideryScene';

import {
  createInitialGuidedState,
  enterDemoPhase,
  enterFeedbackPhase,
  enterHighlightPhase,
  enterRepeatPhase,
  type GuidedWorkshopCommands,
  type GuidedWorkshopSnapshot,
} from './guidedLoop';
import { useJuthoorLiveSession } from '../live/useJuthoorLiveSession';

const ZONE_LABELS: Record<BishtZone, string> = {
  'outer-border': 'الحافة الخارجية',
  'inner-seam': 'التماس الداخلي',
  'crest-line': 'خط البروج',
};

interface BishtEmbroideryWorkshopProps {
  previouslyCompleted: boolean;
  onWorkshopCompleted: (attempts: number) => void;
  onGuideSnapshot?: (snapshot: GuidedWorkshopSnapshot) => void;
  commandsRef?: MutableRefObject<GuidedWorkshopCommands | null>;
}

export function BishtEmbroideryWorkshop({
  previouslyCompleted,
  onWorkshopCompleted,
  onGuideSnapshot,
  commandsRef,
}: BishtEmbroideryWorkshopProps) {
  const { speakGuidedExplanation } = useJuthoorLiveSession();
  const [sim, setSim] = useState<BishtSimulationState>(() => createInitialBishtState());
  const [dockExpanded, setDockExpanded] = useState(true);
  const [cameraPreset, setCameraPreset] = useState<BishtCameraPreset>('angled');
  const [guide, setGuide] = useState(() =>
    createInitialGuidedState(BISHT_STAGES[0].requiredZone, BISHT_STAGES[0].instruction),
  );

  const mountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<BishtEmbroiderySceneController | null>(null);
  const simRef = useRef(sim);
  simRef.current = sim;
  const onCompletedRef = useRef(onWorkshopCompleted);
  onCompletedRef.current = onWorkshopCompleted;
  const onGuideRef = useRef(onGuideSnapshot);
  onGuideRef.current = onGuideSnapshot;

  const handleSelectZone = useCallback(
    (zone: BishtZone) => {
      setSim((prev) => ({ ...prev, selectedZone: zone }));
      const msg = `وجّهت الإبرة الآن نحو ${ZONE_LABELS[zone]}. تأكد من مطابقة نوع الخيط ثم نفّذ الغرزة.`;
      setGuide((prev) => ({ ...prev, highlightedTargetId: zone, teacherMessageAr: msg }));
      void speakGuidedExplanation(msg, { speakAloud: true });
    },
    [speakGuidedExplanation],
  );

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;
    const ctrl = new BishtEmbroiderySceneController(container, sim, {
      onSelectZone: (zone) => handleSelectZone(zone),
    });
    controllerRef.current = ctrl;
    return () => {
      ctrl.dispose();
      controllerRef.current = null;
    };
    // Mount WebGL once
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handleSelectZone]);

  useEffect(() => {
    controllerRef.current?.syncState(sim);
  }, [sim]);

  useEffect(() => {
    const z = guide.highlightedTargetId;
    const isZone = z === 'inner-seam' || z === 'outer-border' || z === 'crest-line';
    controllerRef.current?.setHighlightedZone(isZone ? z : null);
  }, [guide.highlightedTargetId]);

  const currentStage = BISHT_STAGES[sim.currentStageIndex] ?? BISHT_STAGES[0];

  useEffect(() => {
    onGuideRef.current?.({
      ...guide,
      subtitleAr: `تطريز الزري الحساوي · المرحلة ${currentStage.order} من ${BISHT_STAGES.length}`,
      targetLabelAr: ZONE_LABELS[currentStage.requiredZone],
      isComplete: sim.isComplete,
    });
  }, [currentStage.order, currentStage.requiredZone, guide, sim.isComplete]);

  useEffect(() => {
    if (!commandsRef) return;
    commandsRef.current = {
      highlightRecommended: () => {
        const st = BISHT_STAGES[simRef.current.currentStageIndex];
        if (!st) return;
        setDockExpanded(true);
        const outcome = enterHighlightPhase(st.requiredZone, ZONE_LABELS[st.requiredZone]);
        setGuide(outcome);
        void speakGuidedExplanation(outcome.teacherMessageAr, {
          speakAloud: true,
          sendToLiveIfConnected: true,
        });
      },
      playDemo: () => {
        const st = BISHT_STAGES[simRef.current.currentStageIndex];
        if (!st) return;
        setDockExpanded(true);
        const demoOutcome = enterDemoPhase(st.requiredZone, st.title);
        setGuide(demoOutcome);
        void speakGuidedExplanation(demoOutcome.teacherMessageAr, {
          speakAloud: true,
          sendToLiveIfConnected: true,
        });
        controllerRef.current?.playDemoStitchMotion(st.requiredZone, () => {
          const repeatOutcome = enterRepeatPhase(st.requiredZone, st.instruction);
          setGuide(repeatOutcome);
        });
      },
      replayExplanation: () => {
        const st = BISHT_STAGES[simRef.current.currentStageIndex];
        if (!st) return;
        const msg = `${st.title}: ${st.instruction}`;
        setGuide(createInitialGuidedState(st.requiredZone, msg));
        void speakGuidedExplanation(msg, {
          speakAloud: true,
          sendToLiveIfConnected: true,
        });
      },
    };
    return () => {
      commandsRef.current = null;
    };
  }, [commandsRef, speakGuidedExplanation]);

  const handleSelectThread = (thread: BishtThreadType) => {
    setSim((prev) => ({ ...prev, selectedThread: thread }));
    const label = thread === 'barisem-silk' ? 'خيط البريسم الحريري (للتأسيس)' : 'خيط الزري الذهبي (للهيلة والمكسر والبروج)';
    const msg = `اخترت ${label}.`;
    setGuide((prev) => ({ ...prev, highlightedTargetId: thread, teacherMessageAr: msg }));
    void speakGuidedExplanation(msg, { speakAloud: true });
  };

  const handleExecuteStitch = () => {
    const prev = simRef.current;
    const next = executeBishtStitch(prev);
    setSim(next);
    const nextStage = BISHT_STAGES[next.currentStageIndex];
    controllerRef.current?.playStitchMotion(next.feedback.tone === 'error');
    const outcome = enterFeedbackPhase(
      next.feedback.tone === 'success' || next.feedback.tone === 'complete',
      `${next.feedback.title}: ${next.feedback.message}`,
      next.isComplete ? null : nextStage.requiredZone,
    );
    setGuide(outcome);
    void speakGuidedExplanation(outcome.teacherMessageAr, { speakAloud: true });
    if (next.isComplete && !prev.isComplete) {
      onCompletedRef.current(next.attempts);
    }
  };

  const handleReset = () => {
    setSim(createInitialBishtState());
    setCameraPreset('angled');
    controllerRef.current?.setCameraPreset('angled');
    setGuide(createInitialGuidedState(BISHT_STAGES[0].requiredZone, BISHT_STAGES[0].instruction));
  };

  const handleCameraPreset = (preset: BishtCameraPreset) => {
    setCameraPreset(preset);
    controllerRef.current?.setCameraPreset(preset);
  };
  const feedbackStyle = {
    neutral: 'bg-[#0C2119]/95 border-[#D8B467]/40 text-[#FCFBF8]',
    success: 'bg-[#0F2E22]/95 border-[#22C55E]/60 text-[#FCFBF8]',
    complete: 'bg-[#143D2B]/95 border-[#D8B467] text-[#FCFBF8]',
    error: 'bg-[#3B1313]/95 border-[#EF4444]/75 text-[#FEF2F2]',
  }[sim.feedback.tone];

  return (
    <section className="space-y-5">
      {/* Compact Workshop Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-4 border-b border-[#DDD4C2]">
        <div>
          <p className="text-xs font-medium text-[#966D28] mb-1.5">
            ورشة جُذور ثلاثية الأبعاد · محاكاة تعليمية مبسطة لتطريز البشت الحساوي
          </p>
          <h2 className="font-heritage text-3xl sm:text-4xl font-bold text-[#0F2E22]">
            تطريز الزري على حاشية البشت الحساوي
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm text-[#35443C] tabular-nums">
          <span>
            المراحل المنجزة:{' '}
            <strong className="text-[#0F2E22]">
              {sim.completedStageIds.length} / {BISHT_STAGES.length}
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            المحاولات: <strong className="text-[#0F2E22]">{sim.attempts}</strong>
          </span>
          {previouslyCompleted && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-[#15803D]">مُنجَزة في تقدمك</span>
            </>
          )}
        </div>
      </div>

      {/* Honest Educational Simulation Disclaimer */}
      <div className="bg-[#EFE9DD] border border-[#DDD4C2] rounded-lg px-4 py-3 text-xs sm:text-sm text-[#35443C]">
        <strong className="text-[#0F2E22]">ملاحظة تعليمية:</strong> هذه المحاكاة التفاعلية تشرح
        ترتيب غرز التأسيس والهيلة والمكسر والبروج وتمرنك على مواضع الإبرة والخيط، ولا تغني عن
        التدريب الميداني تحت إشراف حِرَفيّ متمرّس لنيل الإتقان المهني الكامل.
      </div>

      {/* 3D Viewport */}
      <div
        data-testid="bisht-canvas-container"
        data-completed-stages={sim.completedStageIds.length}
        data-feedback-tone={sim.feedback.tone}
        className="relative rounded-xl overflow-hidden border border-[#184231] bg-[#10271E] h-[440px] sm:h-[490px]"
      >
        <div ref={mountRef} className="w-full h-full" />

        {/* Feedback Banner */}
        <div
          role="status"
          aria-live="polite"
          data-testid="bisht-feedback-banner"
          className={`pointer-events-auto absolute top-4 right-4 left-4 sm:left-auto sm:max-w-lg rounded-lg border px-4 py-3 z-10 ${feedbackStyle}`}
        >
          <div className="flex items-start gap-2.5">
            {sim.feedback.tone === 'error' ? (
              <AlertTriangle className="w-5 h-5 text-[#FCA5A5] shrink-0 mt-0.5" aria-hidden="true" />
            ) : sim.feedback.tone === 'success' || sim.feedback.tone === 'complete' ? (
              <CheckCircle2 className="w-5 h-5 text-[#D8B467] shrink-0 mt-0.5" aria-hidden="true" />
            ) : (
              <Info className="w-5 h-5 text-[#D8B467] shrink-0 mt-0.5" aria-hidden="true" />
            )}
            <div className="text-xs sm:text-sm leading-relaxed">
              <p className="font-semibold">{sim.feedback.title}</p>
              <p className="text-[#E8EFEA] mt-0.5">{sim.feedback.message}</p>
              {!sim.isComplete && (
                <p className="text-[#D8B467] text-xs mt-1">{currentStage.artisanNote}</p>
              )}
            </div>
          </div>
        </div>

        {/* Collapsible Control Dock */}
        <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 w-[95%] max-w-[940px] z-20 flex flex-col items-center">
          <button
            type="button"
            onClick={() => setDockExpanded((p) => !p)}
            aria-expanded={dockExpanded}
            className="pointer-events-auto inline-flex items-center gap-1.5 px-4 py-1.5 rounded-t-md bg-[#0C2119]/95 border border-b-0 border-[#D8B467]/40 text-xs font-medium text-[#F9F6F0] hover:text-[#D8B467] cursor-pointer"
          >
            {dockExpanded ? (
              <>
                <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                <span>إخفاء أدوات التطريز</span>
              </>
            ) : (
              <>
                <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                <span>إظهار أدوات التطريز</span>
              </>
            )}
          </button>

          {dockExpanded && (
            <div className="pointer-events-auto w-full bg-[#0C2119]/95 border border-[#D8B467]/40 rounded-lg p-3.5 sm:p-4 text-[#FCFBF8] space-y-3">
              {/* Row 1: Thread selection + Zone position */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="اختيار نوع الخيط">
                  <span className="text-xs text-[#DDD4C2] ml-1">١. نوع الخيط:</span>
                  <button
                    type="button"
                    onClick={() => handleSelectThread('barisem-silk')}
                    aria-pressed={sim.selectedThread === 'barisem-silk'}
                    className={`min-h-[36px] px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-all ${
                      sim.selectedThread === 'barisem-silk'
                        ? 'bg-[#F4ECD8] text-[#0F2E22] font-bold'
                        : 'bg-[#184231] text-[#E8EFEA] hover:bg-[#235842]'
                    } ${
                      !sim.isComplete && currentStage.requiredThread === 'barisem-silk' && sim.selectedThread !== 'barisem-silk'
                        ? 'ring-2 ring-[#D8B467]'
                        : ''
                    }`}
                  >
                    خيط البريسم الحريري
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectThread('zari-gold')}
                    aria-pressed={sim.selectedThread === 'zari-gold'}
                    className={`min-h-[36px] px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-all ${
                      sim.selectedThread === 'zari-gold'
                        ? 'bg-[#D8B467] text-[#081C15] font-bold'
                        : 'bg-[#184231] text-[#E8EFEA] hover:bg-[#235842]'
                    } ${
                      !sim.isComplete && currentStage.requiredThread === 'zari-gold' && sim.selectedThread !== 'zari-gold'
                        ? 'ring-2 ring-[#D8B467]'
                        : ''
                    }`}
                  >
                    خيط الزري الذهبي
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="موضع الإبرة على الحاشية">
                  <span className="text-xs text-[#DDD4C2] ml-1">٢. موضع الإبرة:</span>
                  {(
                    [
                      { id: 'outer-border', label: 'الحافة الخارجية' },
                      { id: 'inner-seam', label: 'التماس الداخلي' },
                      { id: 'crest-line', label: 'خط البروج' },
                    ] as const
                  ).map((z) => {
                    const guided = !sim.isComplete && guide.highlightedTargetId === z.id;
                    return (
                      <button
                        key={z.id}
                        type="button"
                        onClick={() => handleSelectZone(z.id)}
                        aria-pressed={sim.selectedZone === z.id}
                        className={`min-h-[36px] px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-all ${
                          sim.selectedZone === z.id
                            ? 'bg-[#B88A3B] text-[#FCFBF8] font-bold'
                            : 'bg-[#184231] text-[#E8EFEA] hover:bg-[#235842]'
                        } ${guided && sim.selectedZone !== z.id ? 'ring-2 ring-[#D8B467]' : ''}`}
                      >
                        {z.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Row 2: Action & Camera presets */}
              <div className="pt-2.5 border-t border-white/15 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={sim.isComplete}
                    onClick={handleExecuteStitch}
                    className="inline-flex items-center gap-1.5 min-h-[38px] px-4 py-1.5 bg-[#D8B467] hover:bg-[#C69E4E] disabled:opacity-40 text-[#081C15] text-xs font-bold rounded-md cursor-pointer disabled:cursor-not-allowed"
                  >
                    <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>تنفيذ غرزة المرحلة ({currentStage.order}/4)</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleReset}
                    className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 bg-[#184231] hover:bg-[#235842] text-[#FCFBF8] text-xs font-medium rounded-md cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>إعادة التطريز</span>
                  </button>
                </div>

                <div className="flex items-center gap-1" role="group" aria-label="زوايا الكاميرا">
                  {(
                    [
                      { id: 'angled', label: 'منظور الورشة' },
                      { id: 'closeup', label: 'تقريب الحاشية' },
                      { id: 'top', label: 'منظور علوي' },
                    ] as const
                  ).map((cam) => (
                    <button
                      key={cam.id}
                      type="button"
                      onClick={() => handleCameraPreset(cam.id)}
                      aria-pressed={cameraPreset === cam.id}
                      className={`min-h-[34px] px-2.5 py-1 rounded text-xs cursor-pointer ${
                        cameraPreset === cam.id
                          ? 'bg-[#FCFBF8] text-[#0F2E22] font-semibold'
                          : 'text-[#DDD4C2] hover:bg-white/10'
                      }`}
                    >
                      {cam.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Stage Sequence Reference */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
        {BISHT_STAGES.map((stage) => {
          const done = sim.completedStageIds.includes(stage.id);
          const active = !sim.isComplete && BISHT_STAGES[sim.currentStageIndex]?.id === stage.id;
          return (
            <div
              key={stage.id}
              className={`rounded-lg border p-4 ${
                done
                  ? 'bg-[#E8EFEA] border-[#235842]/50 text-[#0F2E22]'
                  : active
                    ? 'bg-[#FCFBF8] border-[#B88A3B] text-[#0F2E22]'
                    : 'bg-[#FCFBF8] border-[#DDD4C2] text-[#5B6B62]'
              }`}
            >
              <p className="font-mono font-semibold text-[#966D28]">
                المرحلة {stage.order} {done ? '· مكتملة ✓' : active ? '· الحالية' : ''}
              </p>
              <p className="font-heritage text-lg font-bold text-[#0F2E22] mt-1">{stage.title}</p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
