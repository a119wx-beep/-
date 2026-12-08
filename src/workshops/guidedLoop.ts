export type GuidedPhase = 'explain' | 'highlight' | 'demo' | 'repeat' | 'feedback';

export interface GuidedPhaseInfo {
  id: GuidedPhase;
  order: number;
  labelAr: string;
}

export const GUIDED_PHASES: GuidedPhaseInfo[] = [
  { id: 'explain', order: 1, labelAr: '١. شرح المعلّم' },
  { id: 'highlight', order: 2, labelAr: '٢. تحديد الأداة' },
  { id: 'demo', order: 3, labelAr: '٣. عرض توضيحي' },
  { id: 'repeat', order: 4, labelAr: '٤. دورك بالتطبيق' },
  { id: 'feedback', order: 5, labelAr: '٥. التقييم الفوري' },
];

export interface GuidedStepOutcome {
  phase: GuidedPhase;
  highlightedTargetId: string | null;
  demoPlaying: boolean;
  teacherMessageAr: string;
}

export interface GuidedWorkshopSnapshot extends GuidedStepOutcome {
  subtitleAr: string;
  targetLabelAr: string;
  isComplete: boolean;
}

export interface GuidedWorkshopCommands {
  highlightRecommended: () => void;
  playDemo: () => void;
  replayExplanation: () => void;
}

export function createInitialGuidedState(
  recommendedTargetId: string | null,
  teacherMessageAr: string,
): GuidedStepOutcome {
  return {
    phase: 'explain',
    highlightedTargetId: recommendedTargetId,
    demoPlaying: false,
    teacherMessageAr,
  };
}

export function enterHighlightPhase(
  targetId: string,
  targetLabelAr: string,
): GuidedStepOutcome {
  return {
    phase: 'highlight',
    highlightedTargetId: targetId,
    demoPlaying: false,
    teacherMessageAr: `ركّز على «${targetLabelAr}» المميّزة الآن في المشهد والأدوات، ثم اضغط «شاهد التوضيح» أو جرّب التطبيق مباشرة.`,
  };
}

export function enterDemoPhase(
  targetId: string,
  actionLabelAr: string,
): GuidedStepOutcome {
  return {
    phase: 'demo',
    highlightedTargetId: targetId,
    demoPlaying: true,
    teacherMessageAr: `شاهد كيف ينفّذ معلّم جذور حركة «${actionLabelAr}» أمامك في المجسّم ثلاثي الأبعاد...`,
  };
}

export function enterRepeatPhase(
  targetId: string,
  instructionAr: string,
): GuidedStepOutcome {
  return {
    phase: 'repeat',
    highlightedTargetId: targetId,
    demoPlaying: false,
    teacherMessageAr: `دورك الآن! كرّر نفس الخطوة: ${instructionAr}`,
  };
}

export function enterFeedbackPhase(
  success: boolean,
  feedbackMessageAr: string,
  nextTargetId: string | null,
): GuidedStepOutcome {
  return {
    phase: 'feedback',
    highlightedTargetId: success ? nextTargetId : null,
    demoPlaying: false,
    teacherMessageAr: feedbackMessageAr,
  };
}
