export type CraftCategory =
  | 'clothing-embroidery'
  | 'palm-crafts'
  | 'pottery-clay'
  | 'wood-crafts'
  | 'metal-crafts';

export type CraftHierarchyRole = 'primary' | 'technique' | 'specialization';

export type Workshop3DId =
  | 'palm-weaving'
  | 'bisht-embroidery'
  | 'pottery-wheel'
  | 'woodworking';

export type AppSection =
  | 'home'
  | 'library'
  | 'craft-detail'
  | 'workshops-3d'
  | 'ai-tutor'
  | 'live-workshop'
  | 'business-opportunities';

export interface LessonChapter {
  id: string;
  title: string;
  durationSec: number;
  summary: string;
  artisanTip: string;
  keyTerm: string;
  keyTermMeaning: string;
  visualDiagramType:
    | 'bisht-zari'
    | 'khous-weave'
    | 'pottery-wheel'
    | 'wood-carve'
    | 'dallah-hammer';
}

export interface LearningStep {
  id: string;
  order: number;
  title: string;
  durationLabel: string;
  instruction: string;
  checkpoint: string;
  sampleNote?: string;
}

export interface CraftItem {
  id: string;
  accessionCode: string;
  name: string;
  englishName: string;
  category: CraftCategory;
  categoryLabel: string;
  hierarchyRole: CraftHierarchyRole;
  hierarchyRoleLabel: string;
  parentCraftId?: string;
  relatedSubskillIds: string[];
  region: string;
  heritageReference: string;
  difficulty: 'مبتدئ' | 'متوسط' | 'متقدم';
  estimatedHours: string;
  shortDescription: string;
  heritageStory: string;
  learningObjectives: string[];
  imageUrl: string;
  imageAlt: string;
  materials: string[];
  tools: string[];
  lessonStatus: 'ready' | 'coming_soon';
  available3DWorkshopId: Workshop3DId | null;
  hasCameraTraining: boolean;
  isSampleContent: boolean;
  lessonTitle: string;
  lessonChapters: LessonChapter[];
  steps: LearningStep[];
}

export interface CraftProgressRecord {
  completedStepIds: string[];
  lastChapterId?: string;
  updatedAt: string;
}

export interface LearningProgressState {
  version: number;
  crafts: Record<string, CraftProgressRecord>;
  weaving3DCompleted: boolean;
  weaving3DBestAttempts: number | null;
  completedWorkshops3D: Workshop3DId[];
  liveSessionsCompleted: number;
  lastVisitedCraftId: string | null;
}

export interface UserSessionProfile {
  id: string;
  displayName: string;
  role: 'demo_learner' | 'authenticated_learner' | 'artisan';
  isDemoMode: boolean;
  persistenceMode: 'local_storage' | 'cloud_sync';
}
