export interface TranscriptItem {
  id: string;
  role: 'user' | 'teacher' | 'system';
  text: string;
  timestamp: string;
}

export interface StreamingTranscriptState {
  items: TranscriptItem[];
  activeUserBubbleId: string | null;
  activeTeacherBubbleId: string | null;
  userDraft: string;
  teacherDraft: string;
  teacherRespondedSinceUser: boolean;
  lastUserTokenAt: number;
  forceNewUserTurn: boolean;
  lastTeacherUtterance: string;
}

export function createInitialTranscriptState(initialUtterance: string, timestamp: string): StreamingTranscriptState {
  return {
    items: [
      {
        id: 'welcome-initial',
        role: 'teacher',
        text: initialUtterance,
        timestamp,
      },
    ],
    activeUserBubbleId: null,
    activeTeacherBubbleId: null,
    userDraft: '',
    teacherDraft: '',
    teacherRespondedSinceUser: false,
    lastUserTokenAt: 0,
    forceNewUserTurn: false,
    lastTeacherUtterance: initialUtterance,
  };
}

/**
 * Merges streaming input/output transcription chunks cleanly without splitting
 * a single spoken user utterance when trailing inputTranscription words arrive
 * slightly after outputTranscription begins or an intermediate turnComplete fires.
 */
export function applyTranscriptDelta(
  state: StreamingTranscriptState,
  role: 'user' | 'teacher',
  deltaText: string,
  nowMs: number,
  timestamp: string,
  createId: (prefix: string) => string,
): StreamingTranscriptState {
  if (!deltaText) return state;

  if (role === 'teacher') {
    const nextDraft = state.teacherDraft + deltaText;
    const full = nextDraft.trim();
    if (!full) {
      return {
        ...state,
        teacherDraft: nextDraft,
        teacherRespondedSinceUser: true,
      };
    }

    const targetId = state.activeTeacherBubbleId ?? createId('live-t');
    const idx = state.items.findIndex((item) => item.id === targetId);
    const nextItems =
      idx >= 0
        ? state.items.map((item, i) => (i === idx ? { ...item, text: full } : item))
        : [
            ...state.items.slice(-30),
            { id: targetId, role: 'teacher' as const, text: full, timestamp },
          ];

    return {
      ...state,
      items: nextItems,
      activeTeacherBubbleId: targetId,
      teacherDraft: nextDraft,
      teacherRespondedSinceUser: true,
      lastTeacherUtterance: full,
    };
  }

  // User streaming input_transcript
  const shouldStartNewUserBubble =
    state.activeUserBubbleId === null ||
    state.forceNewUserTurn ||
    (state.teacherRespondedSinceUser && nowMs - state.lastUserTokenAt > 850);

  const nextUserDraft = shouldStartNewUserBubble ? deltaText : state.userDraft + deltaText;
  const full = nextUserDraft.trim();
  const targetId = shouldStartNewUserBubble
    ? createId('live-u')
    : state.activeUserBubbleId!;

  const nextItems = !full
    ? state.items
    : (() => {
        const idx = state.items.findIndex((item) => item.id === targetId);
        if (idx >= 0) {
          return state.items.map((item, i) => (i === idx ? { ...item, text: full } : item));
        }
        return [
          ...state.items.slice(-30),
          { id: targetId, role: 'user' as const, text: full, timestamp },
        ];
      })();

  return {
    ...state,
    items: nextItems,
    activeUserBubbleId: full ? targetId : state.activeUserBubbleId,
    activeTeacherBubbleId: null,
    userDraft: nextUserDraft,
    teacherDraft: '',
    teacherRespondedSinceUser: false,
    lastUserTokenAt: nowMs,
    forceNewUserTurn: false,
  };
}

export function finalizeTeacherTurn(
  state: StreamingTranscriptState,
  interrupted: boolean,
): StreamingTranscriptState {
  return {
    ...state,
    activeTeacherBubbleId: null,
    teacherDraft: '',
    forceNewUserTurn: interrupted ? true : state.forceNewUserTurn,
  };
}
