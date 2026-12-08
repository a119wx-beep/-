export type BishtStageId = 'barisem-base' | 'hayla' | 'mukassar' | 'buruj';

export type BishtThreadType = 'barisem-silk' | 'zari-gold';

export type BishtZone = 'inner-seam' | 'outer-border' | 'crest-line';

export interface BishtStageDef {
  id: BishtStageId;
  order: number;
  title: string;
  requiredThread: BishtThreadType;
  requiredZone: BishtZone;
  instruction: string;
  artisanNote: string;
}

export const BISHT_STAGES: BishtStageDef[] = [
  {
    id: 'barisem-base',
    order: 1,
    title: 'التأسيس بخيط البريسم الحريري',
    requiredThread: 'barisem-silk',
    requiredZone: 'inner-seam',
    instruction:
      'اختر خيط البريسم الحريري ثم وجّه الإبرة إلى المسار الداخلي (حافة القماش) لتأسيس غرزة السراجة التي تتحمل وزن الزري.',
    artisanNote: 'لا نبدأ بخيط الزري المعدني مباشرة على الصوف حتى لا يتهدّل طرف المشلح.',
  },
  {
    id: 'hayla',
    order: 2,
    title: 'تطريز شريط الهيلة الذهبي',
    requiredThread: 'zari-gold',
    requiredZone: 'outer-border',
    instruction:
      'بدّل إلى خيط الزري الذهبي واضبط موضع الإبرة على الحافة الخارجية لبناء الشريط الذهبي الممتد (الهيلة).',
    artisanNote: 'ثبات زاوية الإبرة يجعل شريط الهيلة متجانس اللمعان دون فراغات.',
  },
  {
    id: 'mukassar',
    order: 3,
    title: 'تركيب صفوف المكسر المتدرجة',
    requiredThread: 'zari-gold',
    requiredZone: 'inner-seam',
    instruction:
      'أبقِ خيط الزري الذهبي مفعّلاً وانتقل إلى خط التماس الداخلي لإضافة صف المكسر الذي يمنح الحاشية عمقها.',
    artisanNote: 'المكسر يربط بين شريط الهيلة والنقش الهندسي العلوي بتوازن دقيق.',
  },
  {
    id: 'buruj',
    order: 4,
    title: 'تشكيل البروج المثلثة',
    requiredThread: 'zari-gold',
    requiredZone: 'crest-line',
    instruction:
      'استمر بخيط الزري الذهبي موجهاً الإبرة نحو خط البروج الداخلي لتطريز المثلثات الهرمية المميزة للبشت الحساوي.',
    artisanNote: 'تُختتم مرحلة البروج بتسوية الغرز بالبرداخ لإبراز النقشة النهائية.',
  },
];

export interface BishtSimulationState {
  currentStageIndex: number;
  completedStageIds: BishtStageId[];
  selectedThread: BishtThreadType;
  selectedZone: BishtZone;
  attempts: number;
  isComplete: boolean;
  feedback: {
    tone: 'neutral' | 'success' | 'error' | 'complete';
    title: string;
    message: string;
  };
}

export function createInitialBishtState(): BishtSimulationState {
  return {
    currentStageIndex: 0,
    completedStageIds: [],
    selectedThread: 'barisem-silk',
    selectedZone: 'inner-seam',
    attempts: 0,
    isComplete: false,
    feedback: {
      tone: 'neutral',
      title: 'المرحلة ١ من ٤: التأسيس بخيط البريسم',
      message: BISHT_STAGES[0].instruction,
    },
  };
}

export function executeBishtStitch(state: BishtSimulationState): BishtSimulationState {
  if (state.isComplete) return state;
  const stage = BISHT_STAGES[state.currentStageIndex];
  const nextAttempts = state.attempts + 1;

  if (state.selectedThread !== stage.requiredThread) {
    const neededLabel =
      stage.requiredThread === 'barisem-silk' ? 'خيط البريسم الحريري' : 'خيط الزري الذهبي';
    return {
      ...state,
      attempts: nextAttempts,
      feedback: {
        tone: 'error',
        title: 'نوع الخيط غير مطابق لهذه المرحلة',
        message: `في مرحلة «${stage.title}» تحتاج أولاً إلى اختيار ${neededLabel} قبل تنفيذ الغرزة.`,
      },
    };
  }

  if (state.selectedZone !== stage.requiredZone) {
    const zoneNames: Record<BishtZone, string> = {
      'inner-seam': 'خط التماس الداخلي',
      'outer-border': 'الحافة الخارجية للشريط',
      'crest-line': 'خط البروج العلوي',
    };
    return {
      ...state,
      attempts: nextAttempts,
      feedback: {
        tone: 'error',
        title: 'موضع الإبرة بحاجة إلى تعديل',
        message: `أنت حالياً على ${zoneNames[state.selectedZone]}، بينما تتطلب هذه المرحلة توجيه الإبرة نحو ${zoneNames[stage.requiredZone]}.`,
      },
    };
  }

  const nextCompleted = [...state.completedStageIds, stage.id];
  const isFinished = nextCompleted.length === BISHT_STAGES.length;

  if (isFinished) {
    return {
      ...state,
      completedStageIds: nextCompleted,
      attempts: nextAttempts,
      isComplete: true,
      feedback: {
        tone: 'complete',
        title: 'اكتمل نموذج الحاشية الحساوية بنجاح',
        message:
          'أنجزت تسلسل التأسيس بالبريسم ثم الهيلة والمكسر والبروج. يمكنك تدوير المشهد لتفحص الغرز الذهبية أو إعادة المحاكاة.',
      },
    };
  }

  const nextStage = BISHT_STAGES[state.currentStageIndex + 1];
  return {
    ...state,
    currentStageIndex: state.currentStageIndex + 1,
    completedStageIds: nextCompleted,
    attempts: nextAttempts,
    feedback: {
      tone: 'success',
      title: `أحسنت! أُنجزت مرحلة: ${stage.title}`,
      message: `المرحلة التالية (${nextStage.order} من ٤): ${nextStage.instruction}`,
    },
  };
}

// =========================================================================
// Pottery Wheel Rules (Al-Ahsa Jahlah & Burmah shaping evaluation)
// =========================================================================

export type PotteryVesselPresetId = 'jahlah' | 'burmah';

export interface PotteryShapeParams {
  height: number; // 0.85 .. 1.85
  bellyRadius: number; // 0.45 .. 0.95
  neckRadius: number; // 0.22 .. 0.65
  rimFlare: number; // 0.0 .. 0.25
}

export interface PotteryPresetTarget {
  id: PotteryVesselPresetId;
  nameAr: string;
  descriptionAr: string;
  target: PotteryShapeParams;
  tolerances: PotteryShapeParams;
}

export const POTTERY_PRESETS: Record<PotteryVesselPresetId, PotteryPresetTarget> = {
  jahlah: {
    id: 'jahlah',
    nameAr: 'الجحلة الأحسائية (لتبريد الماء)',
    descriptionAr:
      'آنية تراثية ببطن متوسط الاتساع وعنق ملموم نسبياً وفوهة متوازنة تحفظ برودة الماء في المنازل الأحسائية.',
    target: {
      height: 1.48,
      bellyRadius: 0.72,
      neckRadius: 0.34,
      rimFlare: 0.11,
    },
    tolerances: {
      height: 0.18,
      bellyRadius: 0.12,
      neckRadius: 0.09,
      rimFlare: 0.07,
    },
  },
  burmah: {
    id: 'burmah',
    nameAr: 'البرمة الطينية (قدر الطبخ التقليدي)',
    descriptionAr:
      'إناء فخاري منخفض وواسع البطن بفتحة عريضة تتحمل حرارة الموقد وتسهل تقليب الطعام.',
    target: {
      height: 1.08,
      bellyRadius: 0.82,
      neckRadius: 0.52,
      rimFlare: 0.09,
    },
    tolerances: {
      height: 0.16,
      bellyRadius: 0.12,
      neckRadius: 0.09,
      rimFlare: 0.07,
    },
  },
};

export interface PotteryEvaluation {
  isMatch: boolean;
  accuracyPercent: number;
  guidanceAr: string;
}

export function evaluatePotteryShape(
  current: PotteryShapeParams,
  presetId: PotteryVesselPresetId,
): PotteryEvaluation {
  const preset = POTTERY_PRESETS[presetId];
  const { target, tolerances } = preset;

  const heightDiff = current.height - target.height;
  const bellyDiff = current.bellyRadius - target.bellyRadius;
  const neckDiff = current.neckRadius - target.neckRadius;
  const rimDiff = current.rimFlare - target.rimFlare;

  const normalizedErrors = [
    Math.abs(heightDiff) / tolerances.height,
    Math.abs(bellyDiff) / tolerances.bellyRadius,
    Math.abs(neckDiff) / tolerances.neckRadius,
    Math.abs(rimDiff) / tolerances.rimFlare,
  ];

  const avgNorm = normalizedErrors.reduce((a, b) => a + b, 0) / normalizedErrors.length;
  const accuracyPercent = Math.max(0, Math.min(100, Math.round(100 - avgNorm * 42)));
  const isMatch = normalizedErrors.every((err) => err <= 1);

  if (isMatch) {
    return {
      isMatch: true,
      accuracyPercent: Math.max(accuracyPercent, 90),
      guidanceAr: `تشكيل متوازن! أقربت أبعاد ${preset.nameAr} بنجاح. يمكنك إيقاف الدولاب ومعاينة النتيجة الافتراضية.`,
    };
  }

  const hints: string[] = [];
  if (Math.abs(heightDiff) > tolerances.height) {
    hints.push(heightDiff < 0 ? 'ارفع جدار الطين للأعلى قليلاً' : 'اخفض ارتفاع الإناء قليلاً');
  }
  if (Math.abs(bellyDiff) > tolerances.bellyRadius) {
    hints.push(bellyDiff < 0 ? 'وسّع استدارة البطن' : 'اضبط اتساع البطن للداخل');
  }
  if (Math.abs(neckDiff) > tolerances.neckRadius) {
    hints.push(neckDiff < 0 ? 'افتح قطر العنق قليلاً' : 'ضمّ العنق برفق نحو المركز');
  }
  if (Math.abs(rimDiff) > tolerances.rimFlare) {
    hints.push(rimDiff < 0 ? 'زد تفتح حافة الفوهة' : 'قلّل انحناء حافة الفوهة');
  }

  return {
    isMatch: false,
    accuracyPercent,
    guidanceAr: `لتقترب من أبعاد ${preset.nameAr}: ${hints.join('، ')}.`,
  };
}

// =========================================================================
// Woodworking Rules (Al-Ahsa Door & Rosette Carving Sequence)
// =========================================================================

export type WoodToolId = 'plane' | 'compass' | 'chisel' | 'mallet' | 'brass-stud';

export interface WoodToolDef {
  id: WoodToolId;
  nameAr: string;
  purposeAr: string;
  heritageNoteAr: string;
}

export const WOOD_TOOLS: WoodToolDef[] = [
  {
    id: 'plane',
    nameAr: 'المسحاج (الفارة)',
    purposeAr: 'تسوية سطح لوح الأثل أو الساج وإزالة الخشونة الأولية قبل الرسم.',
    heritageNoteAr: 'يعتمد النجار الحساوي على استقامة اللوح لضمان إحكام إغلاق الباب.',
  },
  {
    id: 'compass',
    nameAr: 'الفرجار الخشبي والمعدني',
    purposeAr: 'تخطيط الدوائر والنجمات والوردات الهندسية بدقة متناظرة.',
    heritageNoteAr: 'تستند زخارف أبواب الكوت والرفعة إلى تقسيم الدائرة والهندسة المتناظرة.',
  },
  {
    id: 'chisel',
    nameAr: 'الإزميل الحاد',
    purposeAr: 'حفر الأخاديد وتفريغ الزخارف الهندسية والخطوط البارزة في اللوح.',
    heritageNoteAr: 'يُمرّر الإزميل مع اتجاه ألياف الخشب لتفادي تكسر الحواف.',
  },
  {
    id: 'mallet',
    nameAr: 'المطرقة الخشبية (المدقّة)',
    purposeAr: 'دفع الإزميل بتوازن أو تثبيت اللسان الخشبي (التعشيق) داخل النقر.',
    heritageNoteAr: 'تُفضّل المطرقة الخشبية لأنها تحمي مقبض الإزميل من التلف.',
  },
  {
    id: 'brass-stud',
    nameAr: 'مسامير أبو قبة النحاسية',
    purposeAr: 'تثبيت العوارض وإضافة القباب النحاسية المميزة لواجهة الباب الأحسائي.',
    heritageNoteAr: 'تُرتّب المسامير في صفوف متوازية تعزز المتانة والجمال معاً.',
  },
];

export interface WoodStepDef {
  order: number;
  toolId: WoodToolId;
  titleAr: string;
  instructionAr: string;
  resultDetailAr: string;
}

export const WOOD_STEPS: WoodStepDef[] = [
  {
    order: 1,
    toolId: 'plane',
    titleAr: '١. تسوية وجه اللوح بالمسحاج',
    instructionAr: 'اختر «المسحاج» واضغط لتنفيذ خطوة الكشط والتسوية على اللوح الخشبي.',
    resultDetailAr: 'أصبح سطح اللوح مصقولاً ومستعداً لاستقبال التخطيط الهندسي.',
  },
  {
    order: 2,
    toolId: 'compass',
    titleAr: '٢. تخطيط الوردة الهندسية بالفرجار',
    instructionAr: 'اختر «الفرجار» لرسم الدائرة المركزية ومحيط الزخرفة على اللوح.',
    resultDetailAr: 'ظهرت خطوط التوجيه الهندسية بدقة في منتصف الضلفة.',
  },
  {
    order: 3,
    toolId: 'chisel',
    titleAr: '٣. حفر النقش البارز بالإزميل',
    instructionAr: 'استخدم «الإزميل الحاد» لحفر تجويف الوردة والإطار الطولي.',
    resultDetailAr: 'تشكلت النقوش الغائرة والبارزة بوضوح في قلب الخشب.',
  },
  {
    order: 4,
    toolId: 'mallet',
    titleAr: '٤. تثبيت العارضة الخشبية بالمطرقة',
    instructionAr: 'استخدم «المطرقة الخشبية» لتثبيت العارضة العرضية بإحكام.',
    resultDetailAr: 'ثُبّتت العارضة الداعمة على طول الضلفة دون مسامير حديدية ظاهرة.',
  },
  {
    order: 5,
    toolId: 'brass-stud',
    titleAr: '٥. ترصيع مسامير أبو قبة النحاسية',
    instructionAr: 'اختر «مسامير أبو قبة النحاسية» لإكمال المظهر الأحسائي الأصيل.',
    resultDetailAr: 'اكتمل اللوح التراثي بالزخرفة المحفورة وقباب النحاس اللامعة.',
  },
];

export interface WoodSimulationState {
  completedStepCount: number; // 0 .. 5
  selectedToolId: WoodToolId;
  inspectedToolId: WoodToolId;
  attempts: number;
  isComplete: boolean;
  feedback: {
    tone: 'neutral' | 'success' | 'error' | 'complete';
    title: string;
    message: string;
  };
}

export function createInitialWoodState(): WoodSimulationState {
  return {
    completedStepCount: 0,
    selectedToolId: 'plane',
    inspectedToolId: 'plane',
    attempts: 0,
    isComplete: false,
    feedback: {
      tone: 'neutral',
      title: WOOD_STEPS[0].titleAr,
      message: WOOD_STEPS[0].instructionAr,
    },
  };
}

export function applyWoodworkingTool(state: WoodSimulationState): WoodSimulationState {
  if (state.isComplete) return state;
  const expectedStep = WOOD_STEPS[state.completedStepCount];
  const nextAttempts = state.attempts + 1;

  if (state.selectedToolId !== expectedStep.toolId) {
    const selectedTool = WOOD_TOOLS.find((t) => t.id === state.selectedToolId);
    const neededTool = WOOD_TOOLS.find((t) => t.id === expectedStep.toolId);
    return {
      ...state,
      attempts: nextAttempts,
      feedback: {
        tone: 'error',
        title: 'ترتيب الأداة غير مناسب لهذه الخطوة',
        message: `اخترت «${selectedTool?.nameAr ?? ''}» بينما تتطلب خطوة «${expectedStep.titleAr}» استخدام «${neededTool?.nameAr ?? ''}» أولاً.`,
      },
    };
  }

  const nextCompleted = state.completedStepCount + 1;
  const isFinished = nextCompleted >= WOOD_STEPS.length;

  if (isFinished) {
    return {
      ...state,
      completedStepCount: nextCompleted,
      attempts: nextAttempts,
      isComplete: true,
      feedback: {
        tone: 'complete',
        title: 'اكتمل تشكيل القطعة الخشبية الحساوية',
        message:
          'نجحت في إتمام التسوية والتخطيط والحفر والتثبيت والترصيع النحاسي. دوّر المجسم لمعاينة النتيجة.',
      },
    };
  }

  const nextStep = WOOD_STEPS[nextCompleted];
  return {
    ...state,
    completedStepCount: nextCompleted,
    attempts: nextAttempts,
    feedback: {
      tone: 'success',
      title: expectedStep.resultDetailAr,
      message: `الخطوة التالية — ${nextStep.titleAr}: ${nextStep.instructionAr}`,
    },
  };
}
