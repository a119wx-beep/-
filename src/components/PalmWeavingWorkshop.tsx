import { useCallback, useEffect, useRef, useState, type MutableRefObject } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  Info,
  RotateCcw,
} from 'lucide-react';
import {
  attemptStripPlacement,
  createInitialWeavingState,
  flipStripPattern,
  getPatternShortAr,
  getWeavingHint,
  selectStrip,
  type WeavingExerciseState,
} from '../weaving/weavingRules';
import { PalmWeavingSceneController, type CameraPreset } from '../weaving/weavingScene';
import {
  createInitialGuidedState,
  enterDemoPhase,
  enterFeedbackPhase,
  enterHighlightPhase,
  enterRepeatPhase,
  type GuidedWorkshopCommands,
  type GuidedWorkshopSnapshot,
} from '../workshops/guidedLoop';
import { useJuthoorLiveSession } from '../live/useJuthoorLiveSession';

interface PalmWeavingWorkshopProps {
  previouslyCompleted: boolean;
  onWorkshopCompleted: (attempts: number) => void;
  onGuideSnapshot?: (snapshot: GuidedWorkshopSnapshot) => void;
  commandsRef?: MutableRefObject<GuidedWorkshopCommands | null>;
}

function playCraftTone(kind: 'success' | 'error' | 'complete') {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    const now = ctx.currentTime;
    if (kind === 'success') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.exponentialRampToValueAtTime(587.3, now + 0.14);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.start(now);
      osc.stop(now + 0.23);
    } else if (kind === 'complete') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.setValueAtTime(659.25, now + 0.1);
      osc.frequency.setValueAtTime(783.99, now + 0.2);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
      osc.start(now);
      osc.stop(now + 0.44);
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(210, now);
      osc.frequency.exponentialRampToValueAtTime(150, now + 0.16);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.start(now);
      osc.stop(now + 0.24);
    }
    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 600);
  } catch {
    // Gracefully skip audio if blocked by browser autoplay policy
  }
}

export function PalmWeavingWorkshop({
  previouslyCompleted,
  onWorkshopCompleted,
  onGuideSnapshot,
  commandsRef,
}: PalmWeavingWorkshopProps) {
  const { speakGuidedExplanation } = useJuthoorLiveSession();
  const [exercise, setExercise] = useState<WeavingExerciseState>(() => createInitialWeavingState());
  const [dockExpanded, setDockExpanded] = useState(true);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('angled');
  const [guide, setGuide] = useState(() =>
    createInitialGuidedState(
      'row-0',
      'اختر خوصة اللحمة الأولى، وتأكد من اتجاه تعشيقها (فوق أو تحت السداة) ثم ثبّتها في المسار الفارغ.',
    ),
  );

  const mountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<PalmWeavingSceneController | null>(null);
  const exerciseRef = useRef(exercise);
  const onCompletedRef = useRef(onWorkshopCompleted);
  const onGuideRef = useRef(onGuideSnapshot);

  exerciseRef.current = exercise;
  onCompletedRef.current = onWorkshopCompleted;
  onGuideRef.current = onGuideSnapshot;

  const nextOpenRow = [0, 1, 2, 3].find(
    (r) => !exercise.strips.some((s) => s.placedRow === r),
  ) ?? 0;

  const handleSelectStrip = useCallback(
    (stripId: string) => {
      setExercise((prev) => selectStrip(prev, stripId));
      const idx = exerciseRef.current.strips.findIndex((s) => s.id === stripId) + 1;
      const msg = `اخترت خوصة ${idx}. راجع اتجاهها (فوق/تحت السداة) واسحبها إلى المسار المناسب أو اضغط زر المسار.`;
      setGuide((prev) => ({ ...prev, highlightedTargetId: stripId, teacherMessageAr: msg }));
      void speakGuidedExplanation(msg, { speakAloud: true });
    },
    [speakGuidedExplanation],
  );

  const handlePlaceStrip = useCallback(
    (stripId: string, targetRow: number | null) => {
      const result = attemptStripPlacement(exerciseRef.current, stripId, targetRow);
      setExercise(result.nextState);
      const nextFreeRow = [0, 1, 2, 3].find(
        (r) => !result.nextState.strips.some((s) => s.placedRow === r),
      );
      const outcome = enterFeedbackPhase(
        result.outcome === 'correct',
        `${result.nextState.feedback.title}: ${result.nextState.feedback.message}`,
        nextFreeRow !== undefined ? `row-${nextFreeRow}` : null,
      );
      setGuide(outcome);
      void speakGuidedExplanation(outcome.teacherMessageAr, { speakAloud: true });

      if (result.outcome === 'correct') {
        playCraftTone(result.nextState.isComplete ? 'complete' : 'success');
        if (result.nextState.isComplete) {
          onCompletedRef.current(result.nextState.attempts);
        }
      } else if (result.outcome === 'wrong-pattern' || result.outcome === 'occupied') {
        playCraftTone('error');
        if (targetRow !== null) {
          controllerRef.current?.triggerFeedbackPulse(targetRow, true);
        }
      }
    },
    [speakGuidedExplanation],
  );

  // Mount Three.js WebGLRenderer once; never tear down on React state updates
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const controller = new PalmWeavingSceneController(container, exerciseRef.current, {
      onSelectStrip: (stripId) => handleSelectStrip(stripId),
      onDropStrip: (stripId, targetRow) => handlePlaceStrip(stripId, targetRow),
    });
    controllerRef.current = controller;

    return () => {
      controller.dispose();
      controllerRef.current = null;
    };
  }, [handleSelectStrip, handlePlaceStrip]);

  // Sync React weaving state -> Three.js scene
  useEffect(() => {
    controllerRef.current?.syncState(exercise);
  }, [exercise]);

  useEffect(() => {
    const match = guide.highlightedTargetId?.match(/^row-(\d+)$/);
    controllerRef.current?.setGuidedHighlightRow(match ? Number(match[1]) : null);
  }, [guide.highlightedTargetId]);

  useEffect(() => {
    onGuideRef.current?.({
      ...guide,
      subtitleAr: `سف الخوص التفاعلي · ${exercise.completedCount} من ${exercise.rowCount} مسارات`,
      targetLabelAr: `المسار ${nextOpenRow + 1}`,
      isComplete: exercise.isComplete,
    });
  }, [exercise.completedCount, exercise.isComplete, exercise.rowCount, guide, nextOpenRow]);

  useEffect(() => {
    if (!commandsRef) return;
    commandsRef.current = {
      highlightRecommended: () => {
        setDockExpanded(true);
        const freeRow = [0, 1, 2, 3].find(
          (r) => !exerciseRef.current.strips.some((s) => s.placedRow === r),
        );
        if (freeRow === undefined) return;
        const outcome = enterHighlightPhase(`row-${freeRow}`, `المسار ${freeRow + 1}`);
        setGuide(outcome);
        void speakGuidedExplanation(outcome.teacherMessageAr, {
          speakAloud: true,
          sendToLiveIfConnected: true,
        });
      },
      playDemo: () => {
        setDockExpanded(true);
        const curr = exerciseRef.current;
        const freeRow = [0, 1, 2, 3].find((r) => !curr.strips.some((s) => s.placedRow === r));
        if (freeRow === undefined) return;
        const strip =
          curr.strips.find((s) => s.id === curr.selectedStripId && s.placedRow === null) ??
          curr.strips.find((s) => s.placedRow === null) ??
          null;
        const demoOutcome = enterDemoPhase(`row-${freeRow}`, `تمرير الخوصة في المسار ${freeRow + 1}`);
        setGuide(demoOutcome);
        void speakGuidedExplanation(demoOutcome.teacherMessageAr, {
          speakAloud: true,
          sendToLiveIfConnected: true,
        });
        controllerRef.current?.playDemoRowHint(freeRow, strip?.id ?? null, () => {
          const ruleLabel = freeRow % 2 === 0 ? 'فوق السداة أولاً' : 'تحت السداة أولاً';
          const repeatOutcome = enterRepeatPhase(
            `row-${freeRow}`,
            `اضبط الخوصة على نمط «${ruleLabel}» ثم ثبّتها في المسار ${freeRow + 1}.`,
          );
          setGuide(repeatOutcome);
        });
      },
      replayExplanation: () => {
        const freeRow = [0, 1, 2, 3].find(
          (r) => !exerciseRef.current.strips.some((s) => s.placedRow === r),
        );
        const ruleHint =
          freeRow === undefined
            ? 'أكملت جميع المسارات الأربعة بنجاح!'
            : freeRow % 2 === 0
              ? `المسار ${freeRow + 1} يبدأ بنمط فوق السداة لتثبيت التعشيق.`
              : `المسار ${freeRow + 1} يبدأ بنمط تحت السداة ليعاكس المسار السابق.`;
        setGuide(createInitialGuidedState(freeRow !== undefined ? `row-${freeRow}` : null, ruleHint));
        void speakGuidedExplanation(ruleHint, {
          speakAloud: true,
          sendToLiveIfConnected: true,
        });
      },
    };
    return () => {
      commandsRef.current = null;
    };
  }, [commandsRef, speakGuidedExplanation]);

  // Keyboard shortcuts (F = flip strip, H = toggle dock, 1-4 = place in row 1..4)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'h' || e.key === 'H') {
        setDockExpanded((prev) => !prev);
      } else if (e.key === 'f' || e.key === 'F') {
        setExercise((prev) => flipStripPattern(prev));
      } else if (['1', '2', '3', '4'].includes(e.key) && exerciseRef.current.selectedStripId) {
        handlePlaceStrip(exerciseRef.current.selectedStripId, Number(e.key) - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handlePlaceStrip]);

  const handleFlip = () => {
    setExercise((prev) => {
      const next = flipStripPattern(prev);
      const flipped = next.strips.find((s) => s.id === next.selectedStripId);
      if (flipped) {
        const msg = `عكست اتجاه الخوصة إلى نمط «${getPatternShortAr(flipped.pattern)}».`;
        setGuide((g) => ({ ...g, teacherMessageAr: msg }));
      }
      return next;
    });
  };

  const handleHint = () => {
    setExercise((prev) => getWeavingHint(prev));
  };

  const handleReset = () => {
    setExercise(createInitialWeavingState());
    setCameraPreset('angled');
    controllerRef.current?.setCameraPreset('angled');
    setGuide(
      createInitialGuidedState(
        'row-0',
        'اختر خوصة اللحمة الأولى، وتأكد من اتجاه تعشيقها ثم ثبّتها في المسار الفارغ.',
      ),
    );
  };

  const handleCameraPreset = (preset: CameraPreset) => {
    setCameraPreset(preset);
    controllerRef.current?.setCameraPreset(preset);
  };

  const selectedStrip = exercise.strips.find(
    (s) => s.id === exercise.selectedStripId && s.placedRow === null,
  );

  const feedbackStyles = {
    neutral: 'bg-[#0C2119]/95 border-[#D8B467]/40 text-[#FCFBF8]',
    success: 'bg-[#0F2E22]/95 border-[#22C55E]/60 text-[#FCFBF8]',
    complete: 'bg-[#143D2B]/95 border-[#D8B467] text-[#FCFBF8]',
    error: 'bg-[#3B1313]/95 border-[#EF4444]/75 text-[#FEF2F2]',
  }[exercise.feedback.tone];

  return (
    <section className="space-y-5">
      {/* Compact Workshop Header (above 3D viewport) */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-4 border-b border-[#DDD4C2]">
        <div>
          <p className="text-xs font-medium text-[#966D28] mb-1.5">
            ورشة جُذور ثلاثية الأبعاد · تمرين سف الخوص التفاعلي (Three.js)
          </p>
          <h2 className="font-heritage text-3xl sm:text-4xl font-bold text-[#0F2E22]">
            تطبيق التعشيق الحساوي: فوق وتحت السداة
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm text-[#35443C] tabular-nums">
          <span>
            الصفوف المكتملة:{' '}
            <strong className="text-[#0F2E22]">
              {exercise.completedCount} / {exercise.rowCount}
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            المحاولات: <strong className="text-[#0F2E22]">{exercise.attempts}</strong>
          </span>
          {previouslyCompleted && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-[#15803D]">مُنجَزة في تقدمك</span>
            </>
          )}
        </div>
      </div>

      {/* Main Unobstructed 3D Spatial Viewport */}
      <div
        data-testid="weaving-canvas-container"
        data-completed-count={exercise.completedCount}
        data-selected-strip={exercise.selectedStripId ?? ''}
        data-feedback-tone={exercise.feedback.tone}
        className="relative rounded-xl overflow-hidden border border-[#184231] bg-[#10271E] h-[440px] sm:h-[490px]"
      >
        {/* Dedicated isolated WebGL canvas container (zero sibling React HUD inside) */}
        <div ref={mountRef} className="w-full h-full" />

        {/* Top-Right Compact Feedback Banner (no backdrop-blur over WebGL, unobstructed center) */}
        <div
          role="status"
          aria-live="polite"
          data-testid="weaving-feedback-banner"
          className={`pointer-events-auto absolute top-4 right-4 left-4 sm:left-auto sm:max-w-lg rounded-lg border px-4 py-3 z-10 ${feedbackStyles}`}
        >
          <div className="flex items-start gap-2.5">
            {exercise.feedback.tone === 'error' ? (
              <AlertTriangle className="w-5 h-5 text-[#FCA5A5] shrink-0 mt-0.5" aria-hidden="true" />
            ) : exercise.feedback.tone === 'success' || exercise.feedback.tone === 'complete' ? (
              <CheckCircle2 className="w-5 h-5 text-[#D8B467] shrink-0 mt-0.5" aria-hidden="true" />
            ) : (
              <Info className="w-5 h-5 text-[#D8B467] shrink-0 mt-0.5" aria-hidden="true" />
            )}

            <div className="text-xs sm:text-sm leading-relaxed">
              <p className="font-semibold">{exercise.feedback.title}</p>
              <p className="text-[#E8EFEA] mt-0.5">{exercise.feedback.message}</p>
              {exercise.feedback.correctiveTip && (
                <p className="text-[#D8B467] font-medium mt-1">
                  {exercise.feedback.correctiveTip}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Unified Collapsible Bottom Control Dock (Zero Side-Panel Occlusion, No backdrop-blur) */}
        <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 w-[95%] max-w-[960px] z-20 flex flex-col items-center">
          <button
            type="button"
            onClick={() => setDockExpanded((prev) => !prev)}
            aria-expanded={dockExpanded}
            className="pointer-events-auto inline-flex items-center gap-1.5 px-4 py-1.5 rounded-t-md bg-[#0C2119]/95 border border-b-0 border-[#D8B467]/40 text-xs font-medium text-[#F9F6F0] hover:text-[#D8B467] transition-colors cursor-pointer whitespace-nowrap"
          >
            {dockExpanded ? (
              <>
                <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                <span>إخفاء لوحة التحكم</span>
              </>
            ) : (
              <>
                <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                <span>إظهار أدوات النسج</span>
              </>
            )}
          </button>

          {dockExpanded && (
            <div className="pointer-events-auto w-full bg-[#0C2119]/95 border border-[#D8B467]/40 rounded-lg p-3.5 sm:p-4 text-[#FCFBF8] space-y-3">
              {/* Row 1: Strip selection + Pattern Flip + Utility buttons */}
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="اختيار خوصة اللحمة">
                  {exercise.strips.map((strip, idx) => {
                    const placed = strip.placedRow !== null;
                    const selected = exercise.selectedStripId === strip.id && !placed;
                    return (
                      <button
                        key={strip.id}
                        type="button"
                        disabled={placed}
                        onClick={() => handleSelectStrip(strip.id)}
                        className={`min-h-[38px] px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-default ${
                          placed
                            ? 'bg-[#184231]/70 text-[#A7C4B5] line-through'
                            : selected
                              ? 'bg-[#B88A3B] text-[#FCFBF8] font-semibold'
                              : 'bg-[#184231] text-[#E8EFEA] hover:bg-[#235842]'
                        }`}
                      >
                        خوصة {idx + 1} {placed ? `(مسار ${strip.placedRow! + 1})` : ''}
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={!selectedStrip}
                    onClick={handleFlip}
                    className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 bg-[#D8B467] hover:bg-[#C69E4E] disabled:opacity-40 text-[#081C15] text-xs font-bold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      قلب اتجاه الخوصة
                      {selectedStrip ? ` (${getPatternShortAr(selectedStrip.pattern)})` : ''}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={handleHint}
                    disabled={exercise.isComplete}
                    className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 bg-[#184231] hover:bg-[#235842] disabled:opacity-40 text-[#FCFBF8] text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <HelpCircle className="w-3.5 h-3.5 text-[#D8B467]" aria-hidden="true" />
                    <span>توجيه المعلم</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleReset}
                    className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 bg-[#184231] hover:bg-[#235842] text-[#FCFBF8] text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>إعادة التمرين</span>
                  </button>
                </div>
              </div>

              {/* Row 2: Direct Row Placement Controls + Camera View Presets */}
              <div className="pt-2.5 border-t border-white/15 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs text-[#DDD4C2] ml-1">تثبيت في المسار (أو اسحب بالماوس):</span>
                  {[0, 1, 2, 3].map((rowIndex) => {
                    const isOccupied = exercise.strips.some((s) => s.placedRow === rowIndex);
                    const guidedRow =
                      !exercise.isComplete &&
                      !isOccupied &&
                      guide.highlightedTargetId === `row-${rowIndex}`;
                    return (
                      <button
                        key={rowIndex}
                        type="button"
                        disabled={!selectedStrip}
                        onClick={() => {
                          if (selectedStrip) {
                            handlePlaceStrip(selectedStrip.id, rowIndex);
                          }
                        }}
                        className={`min-h-[36px] px-3 py-1 rounded-md text-xs font-medium transition-all whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                          isOccupied
                            ? 'bg-[#143D2B] text-[#86EFAC] border border-[#22C55E]/40'
                            : 'bg-[#184231] hover:bg-[#B88A3B] text-[#FCFBF8]'
                        } ${guidedRow ? 'ring-2 ring-[#D8B467]' : ''}`}
                      >
                        المسار {rowIndex + 1} {isOccupied ? '✓' : ''}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-1" role="group" aria-label="زوايا الكاميرا">
                  {(
                    [
                      { id: 'angled', label: 'منظور الورشة' },
                      { id: 'top', label: 'منظور علوي' },
                      { id: 'side', label: 'منظور جانبي' },
                    ] as const
                  ).map((cam) => (
                    <button
                      key={cam.id}
                      type="button"
                      onClick={() => handleCameraPreset(cam.id)}
                      aria-pressed={cameraPreset === cam.id}
                      className={`min-h-[34px] px-2.5 py-1 rounded text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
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

      {/* Concise Weaving Rule Reference Below Stage */}
      <div className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs sm:text-sm text-[#35443C]">
        <div className="bg-[#FCFBF8] border border-[#DDD4C2] rounded-lg p-4">
          <p className="font-semibold text-[#0F2E22]">١. اسحب أو اختر الخوصة</p>
          <p className="mt-1 leading-relaxed">
            يمكنك سحب شرائح الخوص مباشرة من الصينية اليمنى إلى النول، أو استخدام أزرار التثبيت بالأسفل.
          </p>
        </div>
        <div className="bg-[#FCFBF8] border border-[#DDD4C2] rounded-lg p-4">
          <p className="font-semibold text-[#0F2E22]">٢. قاعدة التعشيق المتناوب</p>
          <p className="mt-1 leading-relaxed">
            المساران ١ و ٣ يبدآن بـ «فوق السداة»، بينما المساران ٢ و ٤ يعاكسانها بـ «تحت السداة» ليتماسك النسيج.
          </p>
        </div>
        <div className="bg-[#FCFBF8] border border-[#DDD4C2] rounded-lg p-4">
          <p className="font-semibold text-[#0F2E22]">٣. التفتيش ثلاثي الأبعاد</p>
          <p className="mt-1 leading-relaxed">
            دوّر المشهد بسحب الخلفية أو بدّل بين المنظور العلوي والجانبي لملاحظة تقوس الخوص فوق وتحت السداة.
          </p>
        </div>
      </div>
    </section>
  );
}
