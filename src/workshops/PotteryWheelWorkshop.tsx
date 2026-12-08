import { useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Info,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import { PotteryWheelSceneController } from './potteryWheelScene';
import {
  evaluatePotteryShape,
  POTTERY_PRESETS,
  type PotteryShapeParams,
  type PotteryVesselPresetId,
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

const DIMENSION_LABELS: Record<keyof PotteryShapeParams, string> = {
  height: 'ارتفاع الجدار',
  bellyRadius: 'اتساع البطن',
  neckRadius: 'قطر العنق',
  rimFlare: 'تفتح الفوهة',
};

interface PotteryWheelWorkshopProps {
  previouslyCompleted: boolean;
  onWorkshopCompleted: () => void;
  onGuideSnapshot?: (snapshot: GuidedWorkshopSnapshot) => void;
  commandsRef?: MutableRefObject<GuidedWorkshopCommands | null>;
}

const INITIAL_CLAY_LUMP: PotteryShapeParams = {
  height: 0.96,
  bellyRadius: 0.54,
  neckRadius: 0.44,
  rimFlare: 0.03,
};

export function PotteryWheelWorkshop({
  previouslyCompleted,
  onWorkshopCompleted,
  onGuideSnapshot,
  commandsRef,
}: PotteryWheelWorkshopProps) {
  const { speakGuidedExplanation } = useJuthoorLiveSession();
  const [presetId, setPresetId] = useState<PotteryVesselPresetId>('jahlah');
  const [shape, setShape] = useState<PotteryShapeParams>(INITIAL_CLAY_LUMP);
  const [wheelSpinning, setWheelSpinning] = useState(true);
  const [stoppedWarning, setStoppedWarning] = useState(false);
  const [dockExpanded, setDockExpanded] = useState(true);
  const [hasCompletedOnce, setHasCompletedOnce] = useState(previouslyCompleted);
  const [guide, setGuide] = useState(() =>
    createInitialGuidedState('height', 'ابدأ بتشغيل الدولاب ثم اضبط ارتفاع الجدار واستدارة البطن لتقترب من الجحلة الحساوية.'),
  );

  const mountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<PotteryWheelSceneController | null>(null);
  const shapeRef = useRef(shape);
  shapeRef.current = shape;
  const presetIdRef = useRef(presetId);
  presetIdRef.current = presetId;
  const onCompletedRef = useRef(onWorkshopCompleted);
  onCompletedRef.current = onWorkshopCompleted;
  const onGuideRef = useRef(onGuideSnapshot);
  onGuideRef.current = onGuideSnapshot;

  const evaluation = useMemo(() => evaluatePotteryShape(shape, presetId), [shape, presetId]);
  const preset = POTTERY_PRESETS[presetId];

  const priorityDimension = useMemo((): keyof PotteryShapeParams => {
    const entries: Array<{ k: keyof PotteryShapeParams; err: number }> = [
      { k: 'height', err: Math.abs(shape.height - preset.target.height) / preset.tolerances.height },
      { k: 'bellyRadius', err: Math.abs(shape.bellyRadius - preset.target.bellyRadius) / preset.tolerances.bellyRadius },
      { k: 'neckRadius', err: Math.abs(shape.neckRadius - preset.target.neckRadius) / preset.tolerances.neckRadius },
      { k: 'rimFlare', err: Math.abs(shape.rimFlare - preset.target.rimFlare) / preset.tolerances.rimFlare },
    ];
    entries.sort((a, b) => b.err - a.err);
    return entries[0].k;
  }, [preset, shape]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;
    const ctrl = new PotteryWheelSceneController(container, shape, wheelSpinning);
    controllerRef.current = ctrl;
    return () => {
      ctrl.dispose();
      controllerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    controllerRef.current?.updateShape(shape);
  }, [shape]);

  useEffect(() => {
    controllerRef.current?.setWheelSpinning(wheelSpinning);
  }, [wheelSpinning]);

  useEffect(() => {
    if (evaluation.isMatch && !hasCompletedOnce) {
      setHasCompletedOnce(true);
      onCompletedRef.current();
      const outcome = enterFeedbackPhase(true, evaluation.guidanceAr, null);
      setGuide(outcome);
      void speakGuidedExplanation(outcome.teacherMessageAr, { speakAloud: true });
    } else if (evaluation.isMatch) {
      onCompletedRef.current();
    }
  }, [evaluation.guidanceAr, evaluation.isMatch, hasCompletedOnce, speakGuidedExplanation]);

  useEffect(() => {
    onGuideRef.current?.({
      ...guide,
      subtitleAr: `دولاب الفخار · ${preset.nameAr} (${evaluation.accuracyPercent}%)`,
      targetLabelAr: DIMENSION_LABELS[priorityDimension],
      isComplete: evaluation.isMatch,
    });
  }, [evaluation.accuracyPercent, evaluation.isMatch, guide, preset.nameAr, priorityDimension]);

  useEffect(() => {
    if (!commandsRef) return;
    commandsRef.current = {
      highlightRecommended: () => {
        setDockExpanded(true);
        const target = POTTERY_PRESETS[presetIdRef.current].target;
        const curr = shapeRef.current;
        const diffs: Array<[keyof PotteryShapeParams, number]> = [
          ['height', Math.abs(curr.height - target.height)],
          ['bellyRadius', Math.abs(curr.bellyRadius - target.bellyRadius)],
          ['neckRadius', Math.abs(curr.neckRadius - target.neckRadius)],
          ['rimFlare', Math.abs(curr.rimFlare - target.rimFlare)],
        ];
        diffs.sort((a, b) => b[1] - a[1]);
        const key = diffs[0][0];
        const outcome = enterHighlightPhase(key, DIMENSION_LABELS[key]);
        setGuide(outcome);
        void speakGuidedExplanation(outcome.teacherMessageAr, {
          speakAloud: true,
          sendToLiveIfConnected: true,
        });
      },
      playDemo: () => {
        setDockExpanded(true);
        const currentPreset = POTTERY_PRESETS[presetIdRef.current];
        const demoOutcome = enterDemoPhase(priorityDimension, `تشكيل ${currentPreset.nameAr}`);
        setGuide(demoOutcome);
        void speakGuidedExplanation(demoOutcome.teacherMessageAr, {
          speakAloud: true,
          sendToLiveIfConnected: true,
        });
        controllerRef.current?.playDemoShapePreview(shapeRef.current, currentPreset.target, () => {
          const repeatOutcome = enterRepeatPhase(
            priorityDimension,
            `حرّك منزلق «${DIMENSION_LABELS[priorityDimension]}» لتصل إلى نسبة التطابق المطلوبة.`,
          );
          setGuide(repeatOutcome);
        });
      },
      replayExplanation: () => {
        const msg = `${preset.nameAr}: ${evaluation.guidanceAr}`;
        setGuide(createInitialGuidedState(priorityDimension, msg));
        void speakGuidedExplanation(msg, {
          speakAloud: true,
          sendToLiveIfConnected: true,
        });
      },
    };
    return () => {
      commandsRef.current = null;
    };
  }, [commandsRef, evaluation.guidanceAr, preset.nameAr, priorityDimension, speakGuidedExplanation]);

  const updateDimension = (key: keyof PotteryShapeParams, value: number) => {
    if (!wheelSpinning) {
      setStoppedWarning(true);
      const outcome = enterFeedbackPhase(
        false,
        'الدولاب متوقف الآن! شغّل الدوران أولاً حتى ينتظم شكل الطين.',
        'wheel-toggle',
      );
      setGuide(outcome);
      return;
    }
    setStoppedWarning(false);
    const nextShape = { ...shape, [key]: value };
    setShape(nextShape);
    const nextEval = evaluatePotteryShape(nextShape, presetId);
    setGuide(enterFeedbackPhase(nextEval.isMatch, nextEval.guidanceAr, priorityDimension));
  };

  const applyTargetShapeQuick = () => {
    if (!wheelSpinning) {
      setStoppedWarning(true);
      return;
    }
    setStoppedWarning(false);
    setShape({ ...preset.target });
  };

  const handleReset = () => {
    setShape(INITIAL_CLAY_LUMP);
    setWheelSpinning(true);
    setStoppedWarning(false);
    controllerRef.current?.setCameraView('angled');
    setGuide(
      createInitialGuidedState(
        'height',
        'بدأنا بكتلة طين جديدة على الدولاب؛ عدّل الارتفاع ثم اتساع البطن للوصول إلى الجحلة.',
      ),
    );
  };

  return (
    <section className="space-y-5">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-4 border-b border-[#DDD4C2]">
        <div>
          <p className="text-xs font-medium text-[#966D28] mb-1.5">
            ورشة جُذور ثلاثية الأبعاد · فخار دوغة جبل القارة بالأحساء
          </p>
          <h2 className="font-heritage text-3xl sm:text-4xl font-bold text-[#0F2E22]">
            تشكيل الأواني الفخارية على الدولاب
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm text-[#35443C] tabular-nums">
          <span>
            التطابق الهندسي:{' '}
            <strong className="text-[#0F2E22]">{evaluation.accuracyPercent}%</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            حالة الدولاب:{' '}
            <strong className="text-[#0F2E22]">{wheelSpinning ? 'يدور' : 'متوقف للفحص'}</strong>
          </span>
          {(previouslyCompleted || hasCompletedOnce) && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-[#15803D]">مُنجَزة في تقدمك</span>
            </>
          )}
        </div>
      </div>

      {/* 3D Viewport */}
      <div
        data-testid="pottery-canvas-container"
        data-accuracy={evaluation.accuracyPercent}
        data-matched={evaluation.isMatch ? 'true' : 'false'}
        className="relative rounded-xl overflow-hidden border border-[#184231] bg-[#10271E] h-[440px] sm:h-[490px]"
      >
        <div ref={mountRef} className="w-full h-full" />

        {/* Feedback Banner */}
        <div
          role="status"
          aria-live="polite"
          data-testid="pottery-feedback-banner"
          className={`pointer-events-auto absolute top-4 right-4 left-4 sm:left-auto sm:max-w-lg rounded-lg border px-4 py-3 z-10 ${
            stoppedWarning
              ? 'bg-[#3B1313]/95 border-[#EF4444]/75 text-[#FEF2F2]'
              : evaluation.isMatch
                ? 'bg-[#143D2B]/95 border-[#D8B467] text-[#FCFBF8]'
                : 'bg-[#0C2119]/95 border-[#D8B467]/40 text-[#FCFBF8]'
          }`}
        >
          <div className="flex items-start gap-2.5">
            {evaluation.isMatch && !stoppedWarning ? (
              <CheckCircle2 className="w-5 h-5 text-[#D8B467] shrink-0 mt-0.5" aria-hidden="true" />
            ) : (
              <Info className="w-5 h-5 text-[#D8B467] shrink-0 mt-0.5" aria-hidden="true" />
            )}
            <div className="text-xs sm:text-sm leading-relaxed">
              <p className="font-semibold">
                {stoppedWarning
                  ? 'الدولاب متوقف عن الدوران'
                  : `${preset.nameAr} — التطابق ${evaluation.accuracyPercent}%`}
              </p>
              <p className="text-[#E8EFEA] mt-0.5">
                {stoppedWarning
                  ? 'شغّل دوران الدولاب أولاً قبل الضغط بيديك لتشكيل الطين بانتظام حول المركز.'
                  : evaluation.guidanceAr}
              </p>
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
                <span>إخفاء أدوات التشكيل</span>
              </>
            ) : (
              <>
                <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                <span>إظهار أدوات الدولاب</span>
              </>
            )}
          </button>

          {dockExpanded && (
            <div className="pointer-events-auto w-full bg-[#0C2119]/95 border border-[#D8B467]/40 rounded-lg p-3.5 sm:p-4 text-[#FCFBF8] space-y-3">
              {/* Row 1: Preset + Wheel Toggle + Camera */}
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="اختيار شكل الآنية المستهدف">
                  <span className="text-xs text-[#DDD4C2] ml-1">الهدف:</span>
                  {(['jahlah', 'burmah'] as const).map((id) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setPresetId(id)}
                      aria-pressed={presetId === id}
                      className={`min-h-[36px] px-3 py-1 rounded-md text-xs font-medium cursor-pointer ${
                        presetId === id
                          ? 'bg-[#B88A3B] text-[#FCFBF8] font-bold'
                          : 'bg-[#184231] text-[#E8EFEA] hover:bg-[#235842]'
                      }`}
                    >
                      {id === 'jahlah' ? 'الجحلة الحساوية' : 'البرمة الطينية'}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setStoppedWarning(false);
                      setWheelSpinning((s) => !s);
                    }}
                    className={`inline-flex items-center gap-1.5 min-h-[36px] px-3.5 py-1.5 rounded-md text-xs font-bold cursor-pointer ${
                      wheelSpinning
                        ? 'bg-[#D8B467] text-[#081C15]'
                        : 'bg-[#184231] text-[#FCFBF8] border border-[#D8B467]/40'
                    }`}
                  >
                    {wheelSpinning ? (
                      <>
                        <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>إيقاف الدولاب للفحص</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>تشغيل الدولاب</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={applyTargetShapeQuick}
                    className="min-h-[36px] px-3 py-1.5 bg-[#184231] hover:bg-[#235842] text-[#D8B467] text-xs font-medium rounded-md cursor-pointer"
                  >
                    معاينة الشكل القياسي
                  </button>

                  <button
                    type="button"
                    onClick={handleReset}
                    className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 bg-[#184231] hover:bg-[#235842] text-[#FCFBF8] text-xs font-medium rounded-md cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>كتلة طين جديدة</span>
                  </button>
                </div>
              </div>

              {/* Row 2: 4 Clay Deformation Sliders */}
              <div className="pt-2.5 border-t border-white/15 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                <label
                  className={`space-y-1 p-1.5 rounded-md transition-all ${
                    !evaluation.isMatch && guide.highlightedTargetId === 'height'
                      ? 'ring-2 ring-[#D8B467] bg-[#184231]/70'
                      : ''
                  }`}
                >
                  <div className="flex justify-between text-[#DDD4C2]">
                    <span>ارتفاع الجدار</span>
                    <span className="font-mono tabular-nums">{shape.height.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min={0.85}
                    max={1.8}
                    step={0.02}
                    value={shape.height}
                    onChange={(e) => updateDimension('height', Number(e.target.value))}
                    className="w-full accent-[#D8B467] cursor-pointer"
                  />
                </label>

                <label
                  className={`space-y-1 p-1.5 rounded-md transition-all ${
                    !evaluation.isMatch && guide.highlightedTargetId === 'bellyRadius'
                      ? 'ring-2 ring-[#D8B467] bg-[#184231]/70'
                      : ''
                  }`}
                >
                  <div className="flex justify-between text-[#DDD4C2]">
                    <span>اتساع البطن</span>
                    <span className="font-mono tabular-nums">{shape.bellyRadius.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min={0.46}
                    max={0.94}
                    step={0.02}
                    value={shape.bellyRadius}
                    onChange={(e) => updateDimension('bellyRadius', Number(e.target.value))}
                    className="w-full accent-[#D8B467] cursor-pointer"
                  />
                </label>

                <label
                  className={`space-y-1 p-1.5 rounded-md transition-all ${
                    !evaluation.isMatch && guide.highlightedTargetId === 'neckRadius'
                      ? 'ring-2 ring-[#D8B467] bg-[#184231]/70'
                      : ''
                  }`}
                >
                  <div className="flex justify-between text-[#DDD4C2]">
                    <span>قطر العنق</span>
                    <span className="font-mono tabular-nums">{shape.neckRadius.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min={0.24}
                    max={0.64}
                    step={0.02}
                    value={shape.neckRadius}
                    onChange={(e) => updateDimension('neckRadius', Number(e.target.value))}
                    className="w-full accent-[#D8B467] cursor-pointer"
                  />
                </label>

                <label
                  className={`space-y-1 p-1.5 rounded-md transition-all ${
                    !evaluation.isMatch && guide.highlightedTargetId === 'rimFlare'
                      ? 'ring-2 ring-[#D8B467] bg-[#184231]/70'
                      : ''
                  }`}
                >
                  <div className="flex justify-between text-[#DDD4C2]">
                    <span>تفتح الفوهة</span>
                    <span className="font-mono tabular-nums">{shape.rimFlare.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min={0.0}
                    max={0.24}
                    step={0.01}
                    value={shape.rimFlare}
                    onChange={(e) => updateDimension('rimFlare', Number(e.target.value))}
                    className="w-full accent-[#D8B467] cursor-pointer"
                  />
                </label>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Cultural description */}
      <div className="bg-[#FCFBF8] border border-[#DDD4C2] rounded-lg p-4 text-xs sm:text-sm text-[#35443C]">
        <strong className="text-[#0F2E22]">عن الآنية المختارة ({preset.nameAr}):</strong>{' '}
        {preset.descriptionAr}
      </div>
    </section>
  );
}
