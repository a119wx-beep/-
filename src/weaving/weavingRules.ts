/**
 * Pure decoupled rules engine for the 3D Al-Ahsa Palm-Leaf Weaving Workshop (سف الخوص).
 *
 * Traditional plain checkerboard weave (التعشيق الحساوي):
 * - 4 fixed vertical warp strips (السداة: أعمدة 0..3)
 * - 4 movable horizontal weft strips (اللُّحمة: صفوف 0..3)
 * - Row 0 & Row 2 must use 'over-first'  (فوق - تحت - فوق - تحت)
 * - Row 1 & Row 3 must use 'under-first' (تحت - فوق - تحت - فوق)
 */

export type WeavePattern = 'over-first' | 'under-first';

export interface WeftStripState {
  id: string;
  label: string;
  colorVariant: 'natural' | 'palm-green' | 'golden' | 'palm-green-deep';
  pattern: WeavePattern;
  placedRow: number | null; // null means resting in the side tray
}

export type PlacementFeedbackTone = 'neutral' | 'success' | 'error' | 'complete';

export interface PlacementFeedback {
  tone: PlacementFeedbackTone;
  title: string;
  message: string;
  correctiveTip?: string;
}

export interface WeavingExerciseState {
  warpCount: number;
  rowCount: number;
  strips: WeftStripState[];
  selectedStripId: string | null;
  attempts: number;
  mistakes: number;
  completedCount: number;
  isComplete: boolean;
  lastErrorRow: number | null;
  feedback: PlacementFeedback;
}

export const REQUIRED_ROW_PATTERNS: readonly WeavePattern[] = [
  'over-first',
  'under-first',
  'over-first',
  'under-first',
];

export function getRequiredPatternForRow(rowIndex: number): WeavePattern | null {
  if (rowIndex < 0 || rowIndex >= REQUIRED_ROW_PATTERNS.length) return null;
  return REQUIRED_ROW_PATTERNS[rowIndex];
}

export function getPatternLabelAr(pattern: WeavePattern): string {
  return pattern === 'over-first'
    ? 'فوق ← تحت ← فوق ← تحت'
    : 'تحت ← فوق ← تحت ← فوق';
}

export function getPatternShortAr(pattern: WeavePattern): string {
  return pattern === 'over-first' ? 'يبدأ فوق السداة' : 'يبدأ تحت السداة';
}

/**
 * Returns the vertical offset sign (+1 = over warp, -1 = under warp)
 * for a given weft pattern at a specific warp column index.
 */
export function getCrossingSign(pattern: WeavePattern, warpCol: number): 1 | -1 {
  const isEvenCol = warpCol % 2 === 0;
  if (pattern === 'over-first') {
    return isEvenCol ? 1 : -1;
  }
  return isEvenCol ? -1 : 1;
}

export function createInitialWeavingState(): WeavingExerciseState {
  const strips: WeftStripState[] = [
    {
      id: 'weft-1',
      label: 'خوصة اللُّحمة ١',
      colorVariant: 'natural',
      pattern: 'over-first',
      placedRow: null,
    },
    {
      id: 'weft-2',
      label: 'خوصة اللُّحمة ٢',
      colorVariant: 'palm-green',
      pattern: 'over-first', // Intentionally starts matching row 0 so the learner discovers flipping for row 1!
      placedRow: null,
    },
    {
      id: 'weft-3',
      label: 'خوصة اللُّحمة ٣',
      colorVariant: 'golden',
      pattern: 'under-first', // Intentionally inverted so learner checks before placing in row 2
      placedRow: null,
    },
    {
      id: 'weft-4',
      label: 'خوصة اللُّحمة ٤',
      colorVariant: 'palm-green-deep',
      pattern: 'under-first',
      placedRow: null,
    },
  ];

  return {
    warpCount: 4,
    rowCount: 4,
    strips,
    selectedStripId: 'weft-1',
    attempts: 0,
    mistakes: 0,
    completedCount: 0,
    isComplete: false,
    lastErrorRow: null,
    feedback: {
      tone: 'neutral',
      title: 'ابدأ نسج السفّة الحساوية',
      message:
        'اسحب خوصة اللُّحمة إلى أحد المسارات الأربعة على النول، أو اختر الخوصة ثم اضغط المسار المستهدف. تذكّر أن كل صف يجب أن يعاكس الصف المجاور في نمط (فوق / تحت).',
    },
  };
}

export function selectStrip(
  state: WeavingExerciseState,
  stripId: string,
): WeavingExerciseState {
  const target = state.strips.find((s) => s.id === stripId);
  if (!target || target.placedRow !== null) return state;

  return {
    ...state,
    selectedStripId: stripId,
    lastErrorRow: null,
    feedback: {
      tone: 'neutral',
      title: `تم تحديد ${target.label}`,
      message: `النمط الحالي للخوصة: «${getPatternLabelAr(target.pattern)}». يمكنك قلب اتجاهها أو وضعها في المسار المناسب على النول.`,
    },
  };
}

export function flipStripPattern(
  state: WeavingExerciseState,
  stripId?: string,
): WeavingExerciseState {
  const idToFlip = stripId ?? state.selectedStripId;
  if (!idToFlip) return state;

  const target = state.strips.find((s) => s.id === idToFlip);
  if (!target || target.placedRow !== null) return state;

  const nextPattern: WeavePattern =
    target.pattern === 'over-first' ? 'under-first' : 'over-first';

  const strips = state.strips.map((s) =>
    s.id === idToFlip ? { ...s, pattern: nextPattern } : s,
  );

  return {
    ...state,
    strips,
    lastErrorRow: null,
    feedback: {
      tone: 'neutral',
      title: `تم قلب اتجاه ${target.label}`,
      message: `أصبح نمط التمرير الآن: «${getPatternLabelAr(nextPattern)}». وجّه الخوصة إلى المسار المتوافق مع هذا التداخل.`,
    },
  };
}

export function getNextRecommendedRow(state: WeavingExerciseState): number | null {
  const occupied = new Set(
    state.strips.map((s) => s.placedRow).filter((r): r is number => r !== null),
  );
  for (let row = 0; row < state.rowCount; row += 1) {
    if (!occupied.has(row)) return row;
  }
  return null;
}

export function getWeavingHint(state: WeavingExerciseState): WeavingExerciseState {
  if (state.isComplete) return state;

  const nextRow = getNextRecommendedRow(state);
  if (nextRow === null) return state;

  const requiredPattern = getRequiredPatternForRow(nextRow)!;
  const activeStrip =
    state.strips.find((s) => s.id === state.selectedStripId && s.placedRow === null) ??
    state.strips.find((s) => s.placedRow === null);

  if (!activeStrip) return state;

  const needsFlip = activeStrip.pattern !== requiredPattern;
  const rowHuman = nextRow + 1;

  return {
    ...state,
    selectedStripId: activeStrip.id,
    feedback: {
      tone: 'neutral',
      title: `توجيه المعلم — المسار رقم ${rowHuman}`,
      message: needsFlip
        ? `المسار رقم ${rowHuman} يتطلب نمط «${getPatternShortAr(requiredPattern)}»، بينما ${activeStrip.label} مضبوطة حالياً على «${getPatternShortAr(activeStrip.pattern)}».`
        : `${activeStrip.label} جاهزة تماماً للمسار رقم ${rowHuman} لأنها مضبوطة على نمط «${getPatternShortAr(requiredPattern)}».`,
      correctiveTip: needsFlip
        ? 'اضغط زر «قلب اتجاه الخوصة» أولاً ثم ضعها في المسار رقم ' + rowHuman + '.'
        : 'اسحب الخوصة أو اضغط «تثبيت في المسار ' + rowHuman + '».',
    },
  };
}

export function attemptStripPlacement(
  state: WeavingExerciseState,
  stripId: string,
  targetRow: number | null,
): { nextState: WeavingExerciseState; outcome: 'correct' | 'wrong-pattern' | 'occupied' | 'outside' | 'invalid' } {
  const strip = state.strips.find((s) => s.id === stripId);
  if (!strip || strip.placedRow !== null) {
    return { nextState: state, outcome: 'invalid' };
  }

  // Dropped outside the 4 loom rows
  if (targetRow === null || targetRow < 0 || targetRow >= state.rowCount) {
    return {
      outcome: 'outside',
      nextState: {
        ...state,
        selectedStripId: stripId,
        lastErrorRow: null,
        feedback: {
          tone: 'error',
          title: 'الخوصة خارج نطاق النول',
          message:
            'أفلتَّ الخوصة خارج المسارات الأربعة. اسحبها مباشرة فوق أحد مسارات النول الخشبي لتتداخل مع السداة العمودية.',
          correctiveTip: 'يمكنك أيضاً تحديد الخوصة ثم الضغط على زر المسار المطلوب من لوحة التحكم.',
        },
      },
    };
  }

  // Row already occupied
  const occupiedBy = state.strips.find((s) => s.placedRow === targetRow);
  if (occupiedBy) {
    return {
      outcome: 'occupied',
      nextState: {
        ...state,
        selectedStripId: stripId,
        attempts: state.attempts + 1,
        mistakes: state.mistakes + 1,
        lastErrorRow: targetRow,
        feedback: {
          tone: 'error',
          title: `المسار رقم ${targetRow + 1} مشغول مسبقاً`,
          message: `${occupiedBy.label} مثبّتة بالفعل في المسار رقم ${targetRow + 1}. اختر مساراً فارغاً لإكمال السفّة.`,
          correctiveTip: 'ابحث عن المسار الفارغ المضاء بإطار ذهبي متقطع على النول.',
        },
      },
    };
  }

  const requiredPattern = getRequiredPatternForRow(targetRow)!;

  // Pattern mismatch (does not interlock with alternating over/under rule)
  if (strip.pattern !== requiredPattern) {
    const expectedShort = getPatternShortAr(requiredPattern);
    const actualShort = getPatternShortAr(strip.pattern);
    return {
      outcome: 'wrong-pattern',
      nextState: {
        ...state,
        selectedStripId: stripId,
        attempts: state.attempts + 1,
        mistakes: state.mistakes + 1,
        lastErrorRow: targetRow,
        feedback: {
          tone: 'error',
          title: `تداخل غير متماسك في المسار ${targetRow + 1}`,
          message: `حاولت وضع ${strip.label} بنمط «${actualShort}»، لكن المسار ${targetRow + 1} يحتاج إلى نمط «${expectedShort}» حتى يعاكس الصف المجاور ويتماسك السفيف دون أن ينفك.`,
          correctiveTip: 'اضغط «قلب اتجاه الخوصة» لعكس التموج ثم أعد وضعها في المسار نفسه.',
        },
      },
    };
  }

  // Correct placement!
  const nextStrips = state.strips.map((s) =>
    s.id === stripId ? { ...s, placedRow: targetRow } : s,
  );
  const completedCount = nextStrips.filter((s) => s.placedRow !== null).length;
  const isComplete = completedCount === state.rowCount;
  const nextUnplaced = nextStrips.find((s) => s.placedRow === null)?.id ?? null;

  return {
    outcome: 'correct',
    nextState: {
      ...state,
      strips: nextStrips,
      selectedStripId: nextUnplaced,
      attempts: state.attempts + 1,
      completedCount,
      isComplete,
      lastErrorRow: null,
      feedback: isComplete
        ? {
            tone: 'complete',
            title: 'أحسنت! اكتملت السفّة الحساوية بنجاح',
            message:
              'تشابكت جميع خوصات اللُّحمة الأربعة بتعاقب دقيق (فوق وتحت) مع السداة العمودية، تماماً كما يُنسج الخوص في ورش واحة الأحساء.',
            correctiveTip: 'تم تسجيل إنجاز ورشة الخوص ثلاثية الأبعاد في تقدمك المحلي.',
          }
        : {
            tone: 'success',
            title: `تثبيت صحيح في المسار ${targetRow + 1}`,
            message: `تعشّقت ${strip.label} بإحكام بنمط «${getPatternLabelAr(requiredPattern)}». تبقّى ${state.rowCount - completedCount} من المسارات لإتمام النسيج.`,
          },
    },
  };
}
