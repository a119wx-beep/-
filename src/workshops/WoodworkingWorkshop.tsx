import { useCallback, useEffect, useRef, useState, type MutableRefObject } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Hammer,
  Info,
  RotateCcw,
} from 'lucide-react';
import { WoodworkingSceneController } from './woodworkingScene';
import {
  applyWoodworkingTool,
  createInitialWoodState,
  WOOD_STEPS,
  WOOD_TOOLS,
  type WoodSimulationState,
  type WoodToolId,
} from './workshopRules';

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

interface WoodworkingWorkshopProps {
  previouslyCompleted: boolean;
  onWorkshopCompleted: (attempts: number) => void;
  onGuideSnapshot?: (snapshot: GuidedWorkshopSnapshot) => void;
  commandsRef?: MutableRefObject<GuidedWorkshopCommands | null>;
}

export function WoodworkingWorkshop({
  previouslyCompleted,
  onWorkshopCompleted,
  onGuideSnapshot,
  commandsRef,
}: WoodworkingWorkshopProps) {
  const { speakGuidedExplanation } = useJuthoorLiveSession();
  const [sim, setSim] = useState<WoodSimulationState>(() => createInitialWoodState());
  const [dockExpanded, setDockExpanded] = useState(true);
  const [cameraView, setCameraView] = useState<'angled' | 'top' | 'detail'>('angled');
  const [guide, setGuide] = useState(() =>
    createInitialGuidedState(WOOD_STEPS[0].toolId, WOOD_STEPS[0].instructionAr),
  );

  const mountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<WoodworkingSceneController | null>(null);
  const simRef = useRef(sim);
  simRef.current = sim;
  const onCompletedRef = useRef(onWorkshopCompleted);
  onCompletedRef.current = onWorkshopCompleted;
  const onGuideRef = useRef(onGuideSnapshot);
  onGuideRef.current = onGuideSnapshot;

  const currentExpectedStep = WOOD_STEPS[sim.completedStepCount] ?? WOOD_STEPS[WOOD_STEPS.length - 1];
  const recommendedTool = WOOD_TOOLS.find((t) => t.id === currentExpectedStep.toolId) ?? WOOD_TOOLS[0];

  const handleApplyTool = useCallback(() => {
    const prev = simRef.current;
    const next = applyWoodworkingTool(prev);
    setSim(next);
    const nextStep = WOOD_STEPS[next.completedStepCount] ?? null;
    const outcome = enterFeedbackPhase(
      next.feedback.tone === 'success' || next.feedback.tone === 'complete',
      `${next.feedback.title}: ${next.feedback.message}`,
      nextStep ? nextStep.toolId : null,
    );
    setGuide(outcome);
    void speakGuidedExplanation(outcome.teacherMessageAr, { speakAloud: true });
    if (next.isComplete && !prev.isComplete) {
      onCompletedRef.current(next.attempts);
    }
  }, [speakGuidedExplanation]);

  const handleSelectTool = useCallback(
    (toolId: WoodToolId) => {
      const toolDef = WOOD_TOOLS.find((t) => t.id === toolId);
      setSim((prev) => ({
        ...prev,
        selectedToolId: toolId,
        inspectedToolId: toolId,
      }));
      if (toolDef) {
        const msg = `${toolDef.nameAr}: ${toolDef.purposeAr} ${toolDef.heritageNoteAr}`;
        setGuide((prev) => ({
          ...prev,
          highlightedTargetId: toolId,
          teacherMessageAr: msg,
        }));
        void speakGuidedExplanation(msg, { speakAloud: true });
      }
    },
    [speakGuidedExplanation],
  );

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;
    const ctrl = new WoodworkingSceneController(container, simRef.current, {
      onSelectTool: (toolId) => handleSelectTool(toolId),
      onApplyOnPlank: () => handleApplyTool(),
    });
    controllerRef.current = ctrl;
    return () => {
      ctrl.dispose();
      controllerRef.current = null;
    };
  }, [handleApplyTool, handleSelectTool]);

  useEffect(() => {
    controllerRef.current?.syncState(sim);
  }, [sim]);

  useEffect(() => {
    controllerRef.current?.setHighlightedTool(
      (guide.highlightedTargetId as WoodToolId | null) ?? null,
    );
  }, [guide.highlightedTargetId]);

  useEffect(() => {
    onGuideRef.current?.({
      ...guide,
      subtitleAr: `النجارة التراثية · المرحلة ${Math.min(sim.completedStepCount + 1, WOOD_STEPS.length)} من ${WOOD_STEPS.length}`,
      targetLabelAr: recommendedTool.nameAr,
      isComplete: sim.isComplete,
    });
  }, [guide, recommendedTool.nameAr, sim.completedStepCount, sim.isComplete]);

  useEffect(() => {
    if (!commandsRef) return;
    commandsRef.current = {
      highlightRecommended: () => {
        const expected = WOOD_STEPS[simRef.current.completedStepCount];
        if (!expected) return;
        const tool = WOOD_TOOLS.find((t) => t.id === expected.toolId);
        setDockExpanded(true);
        const outcome = enterHighlightPhase(expected.toolId, tool?.nameAr ?? expected.titleAr);
        setGuide(outcome);
        void speakGuidedExplanation(outcome.teacherMessageAr, {
          speakAloud: true,
          sendToLiveIfConnected: true,
        });
      },
      playDemo: () => {
        const expected = WOOD_STEPS[simRef.current.completedStepCount];
        if (!expected) return;
        const tool = WOOD_TOOLS.find((t) => t.id === expected.toolId);
        setDockExpanded(true);
        const demoOutcome = enterDemoPhase(expected.toolId, tool?.nameAr ?? expected.titleAr);
        setGuide(demoOutcome);
        void speakGuidedExplanation(demoOutcome.teacherMessageAr, {
          speakAloud: true,
          sendToLiveIfConnected: true,
        });
        controllerRef.current?.playToolDemo(expected.toolId, () => {
          const repeatOutcome = enterRepeatPhase(expected.toolId, expected.instructionAr);
          setGuide(repeatOutcome);
        });
      },
      replayExplanation: () => {
        const expected = WOOD_STEPS[simRef.current.completedStepCount];
        if (!expected) return;
        const nextMsg = `${expected.titleAr}: ${expected.instructionAr}`;
        setGuide(createInitialGuidedState(expected.toolId, nextMsg));
        void speakGuidedExplanation(nextMsg, {
          speakAloud: true,
          sendToLiveIfConnected: true,
        });
      },
    };
    return () => {
      commandsRef.current = null;
    };
  }, [commandsRef, speakGuidedExplanation]);

  const handleReset = () => {
    const resetSim = createInitialWoodState();
    setSim(resetSim);
    setCameraView('angled');
    controllerRef.current?.setCameraView('angled');
    setGuide(createInitialGuidedState(WOOD_STEPS[0].toolId, WOOD_STEPS[0].instructionAr));
  };

  const handleCameraView = (view: 'angled' | 'top' | 'detail') => {
    setCameraView(view);
    controllerRef.current?.setCameraView(view);
  };

  const inspectedTool = WOOD_TOOLS.find((t) => t.id === sim.inspectedToolId) ?? WOOD_TOOLS[0];
  const feedbackStyle = {
    neutral: 'bg-[#0C2119]/95 border-[#D8B467]/40 text-[#FCFBF8]',
    success: 'bg-[#0F2E22]/95 border-[#22C55E]/60 text-[#FCFBF8]',
    complete: 'bg-[#143D2B]/95 border-[#D8B467] text-[#FCFBF8]',
    error: 'bg-[#3B1313]/95 border-[#EF4444]/75 text-[#FEF2F2]',
  }[sim.feedback.tone];

  return (
    <section className="space-y-5">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-4 border-b border-[#DDD4C2]">
        <div>
          <p className="text-xs font-medium text-[#966D28] mb-1.5">
            ورشة جُذور ثلاثية الأبعاد · نجارة الأبواب والزخارف الحساوية
          </p>
          <h2 className="font-heritage text-3xl sm:text-4xl font-bold text-[#0F2E22]">
            النجارة التقليدية ونحت الوردة الهندسية
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm text-[#35443C] tabular-nums">
          <span>
            المراحل المنجزة:{' '}
            <strong className="text-[#0F2E22]">
              {sim.completedStepCount} / {WOOD_STEPS.length}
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

      {/* 3D Viewport */}
      <div
        data-testid="wood-canvas-container"
        data-completed-steps={sim.completedStepCount}
        data-feedback-tone={sim.feedback.tone}
        className="relative rounded-xl overflow-hidden border border-[#184231] bg-[#10271E] h-[440px] sm:h-[490px]"
      >
        <div ref={mountRef} className="w-full h-full" />

        {/* Feedback Banner */}
        <div
          role="status"
          aria-live="polite"
          data-testid="wood-feedback-banner"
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
            </div>
          </div>
        </div>

        {/* Bottom Dock */}
        <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 w-[95%] max-w-[960px] z-20 flex flex-col items-center">
          <button
            type="button"
            onClick={() => setDockExpanded((p) => !p)}
            aria-expanded={dockExpanded}
            className="pointer-events-auto inline-flex items-center gap-1.5 px-4 py-1.5 rounded-t-md bg-[#0C2119]/95 border border-b-0 border-[#D8B467]/40 text-xs font-medium text-[#F9F6F0] hover:text-[#D8B467] cursor-pointer"
          >
            {dockExpanded ? (
              <>
                <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                <span>إخفاء طاولة الأدوات</span>
              </>
            ) : (
              <>
                <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                <span>إظهار أدوات النجارة</span>
              </>
            )}
          </button>

          {dockExpanded && (
            <div className="pointer-events-auto w-full bg-[#0C2119]/95 border border-[#D8B467]/40 rounded-lg p-3.5 sm:p-4 text-[#FCFBF8] space-y-3">
              {/* Tool Selection Row */}
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="أدوات النجارة التراثية">
                  {WOOD_TOOLS.map((tool) => {
                    const selected = sim.selectedToolId === tool.id;
                    const guidedHighlighted =
                      !sim.isComplete && guide.highlightedTargetId === tool.id;
                    return (
                      <button
                        key={tool.id}
                        type="button"
                        onClick={() => handleSelectTool(tool.id)}
                        aria-pressed={selected}
                        data-guided-highlight={guidedHighlighted ? 'true' : 'false'}
                        className={`min-h-[36px] px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-all ${
                          selected
                            ? 'bg-[#D8B467] text-[#081C15] font-bold'
                            : 'bg-[#184231] text-[#E8EFEA] hover:bg-[#235842]'
                        } ${
                          guidedHighlighted && !selected
                            ? 'ring-2 ring-[#D8B467] ring-offset-1 ring-offset-[#0C2119]'
                            : ''
                        }`}
                      >
                        {tool.nameAr}
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={sim.isComplete}
                    onClick={handleApplyTool}
                    className="inline-flex items-center gap-1.5 min-h-[38px] px-4 py-1.5 bg-[#B88A3B] hover:bg-[#966D28] disabled:opacity-40 text-[#FCFBF8] text-xs font-bold rounded-md cursor-pointer disabled:cursor-not-allowed"
                  >
                    <Hammer className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>تطبيق الأداة على اللوح</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleReset}
                    className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 bg-[#184231] hover:bg-[#235842] text-[#FCFBF8] text-xs font-medium rounded-md cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>إعادة البدء</span>
                  </button>
                </div>
              </div>

              {/* Inspected tool info + Camera presets */}
              <div className="pt-2.5 border-t border-white/15 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <p className="text-[#E8EFEA]">
                  <strong className="text-[#D8B467]">{inspectedTool.nameAr}:</strong>{' '}
                  {inspectedTool.purposeAr} — <span className="text-[#DDD4C2]">{inspectedTool.heritageNoteAr}</span>
                </p>

                <div className="flex items-center gap-1 shrink-0" role="group" aria-label="زوايا الكاميرا">
                  {(
                    [
                      { id: 'angled', label: 'منظور الورشة' },
                      { id: 'detail', label: 'تقريب النقش' },
                      { id: 'top', label: 'منظور علوي' },
                    ] as const
                  ).map((cam) => (
                    <button
                      key={cam.id}
                      type="button"
                      onClick={() => handleCameraView(cam.id)}
                      aria-pressed={cameraView === cam.id}
                      className={`min-h-[34px] px-2.5 py-1 rounded text-xs cursor-pointer ${
                        cameraView === cam.id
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

      {/* Step sequence grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
        {WOOD_STEPS.map((st, idx) => {
          const done = idx < sim.completedStepCount;
          const active = !sim.isComplete && idx === sim.completedStepCount;
          return (
            <div
              key={st.order}
              className={`rounded-lg border p-3.5 ${
                done
                  ? 'bg-[#E8EFEA] border-[#235842]/50 text-[#0F2E22]'
                  : active
                    ? 'bg-[#FCFBF8] border-[#B88A3B] text-[#0F2E22]'
                    : 'bg-[#FCFBF8] border-[#DDD4C2] text-[#5B6B62]'
              }`}
            >
              <p className="font-semibold text-[#966D28]">
                {done ? 'مكتملة ✓' : active ? 'الخطوة الحالية' : `الخطوة ${st.order}`}
              </p>
              <p className="font-heritage text-base font-bold text-[#0F2E22] mt-1">{st.titleAr}</p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
