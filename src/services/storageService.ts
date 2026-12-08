import type { CraftItem, LearningProgressState, Workshop3DId } from '../types/heritage';

export const PROGRESS_STORAGE_KEY = 'juthoor_ai_progress_v1';

/**
 * Storage contract designed so Firebase Firestore can replace
 * LocalStorageProgressRepository in a later phase without rewriting UI components.
 */
export interface ProgressRepository {
  load(): LearningProgressState;
  save(state: LearningProgressState): void;
  clear(): void;
}

const VALID_WORKSHOP_IDS: readonly Workshop3DId[] = [
  'palm-weaving',
  'bisht-embroidery',
  'pottery-wheel',
  'woodworking',
];

export function createDefaultProgressState(): LearningProgressState {
  return {
    version: 2,
    crafts: {},
    weaving3DCompleted: false,
    weaving3DBestAttempts: null,
    completedWorkshops3D: [],
    liveSessionsCompleted: 0,
    lastVisitedCraftId: null,
  };
}

export function sanitizeProgressState(raw: unknown): LearningProgressState {
  const fallback = createDefaultProgressState();
  if (!raw || typeof raw !== 'object') return fallback;

  const candidate = raw as Partial<LearningProgressState>;
  const safeCrafts: LearningProgressState['crafts'] = {};

  if (candidate.crafts && typeof candidate.crafts === 'object') {
    for (const [craftId, record] of Object.entries(candidate.crafts)) {
      if (record && typeof record === 'object' && Array.isArray(record.completedStepIds)) {
        const uniqueSteps = Array.from(
          new Set(record.completedStepIds.filter((item): item is string => typeof item === 'string')),
        );
        safeCrafts[craftId] = {
          completedStepIds: uniqueSteps,
          lastChapterId: typeof record.lastChapterId === 'string' ? record.lastChapterId : undefined,
          updatedAt: typeof record.updatedAt === 'string' ? record.updatedAt : new Date().toISOString(),
        };
      }
    }
  }

  const rawWorkshops = Array.isArray(candidate.completedWorkshops3D)
    ? candidate.completedWorkshops3D.filter((id): id is Workshop3DId =>
        VALID_WORKSHOP_IDS.includes(id as Workshop3DId),
      )
    : [];

  const weaving3DCompleted = Boolean(candidate.weaving3DCompleted);
  if (weaving3DCompleted && !rawWorkshops.includes('palm-weaving')) {
    rawWorkshops.push('palm-weaving');
  }

  return {
    version: 2,
    crafts: safeCrafts,
    weaving3DCompleted,
    weaving3DBestAttempts:
      typeof candidate.weaving3DBestAttempts === 'number' && candidate.weaving3DBestAttempts > 0
        ? candidate.weaving3DBestAttempts
        : null,
    completedWorkshops3D: Array.from(new Set(rawWorkshops)),
    liveSessionsCompleted:
      typeof candidate.liveSessionsCompleted === 'number' && candidate.liveSessionsCompleted >= 0
        ? Math.floor(candidate.liveSessionsCompleted)
        : 0,
    lastVisitedCraftId:
      typeof candidate.lastVisitedCraftId === 'string' ? candidate.lastVisitedCraftId : null,
  };
}

export function toggleCraftStepCompletion(
  state: LearningProgressState,
  craftId: string,
  stepId: string,
  timestamp = new Date().toISOString(),
): LearningProgressState {
  const current = state.crafts[craftId] ?? {
    completedStepIds: [],
    updatedAt: timestamp,
  };

  const exists = current.completedStepIds.includes(stepId);
  const nextCompleted = exists
    ? current.completedStepIds.filter((id) => id !== stepId)
    : [...current.completedStepIds, stepId];

  return {
    ...state,
    lastVisitedCraftId: craftId,
    crafts: {
      ...state.crafts,
      [craftId]: {
        ...current,
        completedStepIds: nextCompleted,
        updatedAt: timestamp,
      },
    },
  };
}

export function recordCraftChapterVisit(
  state: LearningProgressState,
  craftId: string,
  chapterId: string,
  timestamp = new Date().toISOString(),
): LearningProgressState {
  const current = state.crafts[craftId] ?? {
    completedStepIds: [],
    updatedAt: timestamp,
  };

  return {
    ...state,
    lastVisitedCraftId: craftId,
    crafts: {
      ...state.crafts,
      [craftId]: {
        ...current,
        lastChapterId: chapterId,
        updatedAt: timestamp,
      },
    },
  };
}

export function markWorkshop3DCompleted(
  state: LearningProgressState,
  workshopId: Workshop3DId,
  attempts?: number,
  timestamp = new Date().toISOString(),
): LearningProgressState {
  const nextWorkshops = state.completedWorkshops3D.includes(workshopId)
    ? state.completedWorkshops3D
    : [...state.completedWorkshops3D, workshopId];

  if (workshopId === 'palm-weaving') {
    const safeAttempts = typeof attempts === 'number' && attempts > 0 ? attempts : 4;
    const bestAttempts =
      state.weaving3DBestAttempts === null
        ? safeAttempts
        : Math.min(state.weaving3DBestAttempts, safeAttempts);

    const khousRecord = state.crafts['saf-al-khous'] ?? {
      completedStepIds: [],
      updatedAt: timestamp,
    };
    const khousSteps = khousRecord.completedStepIds.includes('khous-step-4')
      ? khousRecord.completedStepIds
      : [...khousRecord.completedStepIds, 'khous-step-4'];

    return {
      ...state,
      weaving3DCompleted: true,
      weaving3DBestAttempts: bestAttempts,
      completedWorkshops3D: nextWorkshops,
      crafts: {
        ...state.crafts,
        'saf-al-khous': {
          ...khousRecord,
          completedStepIds: khousSteps,
          updatedAt: timestamp,
        },
      },
    };
  }

  return {
    ...state,
    completedWorkshops3D: nextWorkshops,
  };
}

export function markWeaving3DCompleted(
  state: LearningProgressState,
  attempts: number,
  timestamp = new Date().toISOString(),
): LearningProgressState {
  return markWorkshop3DCompleted(state, 'palm-weaving', attempts, timestamp);
}

export function recordLiveWorkshopSessionSave(
  state: LearningProgressState,
  craftId: string,
  timestamp = new Date().toISOString(),
): LearningProgressState {
  const current = state.crafts[craftId] ?? {
    completedStepIds: [],
    updatedAt: timestamp,
  };
  return {
    ...state,
    liveSessionsCompleted: state.liveSessionsCompleted + 1,
    lastVisitedCraftId: craftId,
    crafts: {
      ...state.crafts,
      [craftId]: {
        ...current,
        updatedAt: timestamp,
      },
    },
  };
}

export function calculateCraftProgress(craft: CraftItem, state: LearningProgressState) {
  const totalSteps = craft.steps.length;
  const completedIds = state.crafts[craft.id]?.completedStepIds ?? [];
  const validStepIds = new Set(craft.steps.map((s) => s.id));
  const completedCount = completedIds.filter((id) => validStepIds.has(id)).length;
  const percentage = totalSteps === 0 ? 0 : Math.round((completedCount / totalSteps) * 100);

  return {
    completedCount,
    totalSteps,
    percentage,
    isComplete: totalSteps > 0 && completedCount === totalSteps,
  };
}

export function calculateOverallProgress(crafts: CraftItem[], state: LearningProgressState) {
  let completedSteps = 0;
  let totalSteps = 0;
  let completedCrafts = 0;

  for (const craft of crafts) {
    const stat = calculateCraftProgress(craft, state);
    completedSteps += stat.completedCount;
    totalSteps += stat.totalSteps;
    if (stat.isComplete) completedCrafts += 1;
  }

  const percentage = totalSteps === 0 ? 0 : Math.round((completedSteps / totalSteps) * 100);
  return {
    completedSteps,
    totalSteps,
    completedCrafts,
    totalCrafts: crafts.length,
    percentage,
  };
}

export class LocalStorageProgressRepository implements ProgressRepository {
  private readonly storageKey: string;

  constructor(storageKey = PROGRESS_STORAGE_KEY) {
    this.storageKey = storageKey;
  }

  load(): LearningProgressState {
    if (typeof window === 'undefined' || !window.localStorage) {
      return createDefaultProgressState();
    }
    try {
      const raw = window.localStorage.getItem(this.storageKey);
      if (!raw) return createDefaultProgressState();
      return sanitizeProgressState(JSON.parse(raw));
    } catch {
      return createDefaultProgressState();
    }
  }

  save(state: LearningProgressState): void {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      window.localStorage.setItem(this.storageKey, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors in restricted privacy modes
    }
  }

  clear(): void {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      window.localStorage.removeItem(this.storageKey);
    } catch {
      // Ignore
    }
  }
}

export const defaultProgressRepository: ProgressRepository = new LocalStorageProgressRepository();
