import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  AlertCircle,
  Mic,
  MicOff,
  Send,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useJuthoorLiveSession } from '../live/useJuthoorLiveSession';
import { TeacherAvatar } from './TeacherAvatar';

interface TeacherSidePanelProps {
  title?: string;
  contextSubtitle?: string;
  guidanceText?: string;
  extraActions?: ReactNode;
  showQuickAsk?: boolean;
  onOpenFullTutor?: () => void;
}

export function TeacherSidePanel({
  title = 'معلّم جذور المرافق',
  contextSubtitle,
  guidanceText,
  extraActions,
  showQuickAsk = true,
  onOpenFullTutor,
}: TeacherSidePanelProps) {
  const {
    availability,
    sessionStatus,
    teacherState,
    audioLevel,
    micPermission,
    micActive,
    micInputLevel,
    micMuted,
    micStatus,
    micStatusLabelAr,
    micStatusDetailAr,
    micErrorMessage,
    teacherMuted,
    errorMessage,
    transcripts,
    lastTeacherUtterance,
    lastLiveReplySeq,
    activateVoiceAndListen,
    toggleMicMute,
    toggleTeacherMute,
    sendTextTurn,
  } = useJuthoorLiveSession();

  const [question, setQuestion] = useState('');
  const [sending, setSending] = useState(false);
  const [preferLiveCaption, setPreferLiveCaption] = useState(false);
  const prevGuidanceRef = useRef(guidanceText);
  const prevLiveSeqRef = useRef(lastLiveReplySeq);
  const miniLogEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (lastLiveReplySeq !== prevLiveSeqRef.current) {
      prevLiveSeqRef.current = lastLiveReplySeq;
      setPreferLiveCaption(true);
    }
  }, [lastLiveReplySeq]);

  useEffect(() => {
    if (guidanceText !== prevGuidanceRef.current) {
      prevGuidanceRef.current = guidanceText;
      setPreferLiveCaption(false);
    }
  }, [guidanceText]);

  const recentDialogue = transcripts.filter((entry) => entry.id !== 'welcome-initial').slice(-4);

  useEffect(() => {
    miniLogEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [recentDialogue.length, recentDialogue[recentDialogue.length - 1]?.text]);

  const handleMicAction = () => {
    if (micPermission === 'granted' && micActive) {
      toggleMicMute();
    } else {
      void activateVoiceAndListen();
    }
  };

  const handleAskSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = question.trim();
    if (!trimmed || sending) return;
    setQuestion('');
    setSending(true);
    try {
      await sendTextTurn(trimmed);
    } finally {
      setSending(false);
    }
  };

  const micPillStyles = {
    listening: 'bg-[#E8EFEA] border-[#15803D]/40 text-[#14532D]',
    speaking: 'bg-[#F9F1DF] border-[#B88A3B]/50 text-[#75531C]',
    muted: 'bg-[#EFE9DD] border-[#DDD4C2] text-[#35443C]',
    error: 'bg-[#FEF2F2] border-[#EF4444]/50 text-[#991B1B]',
    ready: 'bg-[#F9F6F0] border-[#DDD4C2] text-[#35443C]',
  }[micStatus];

  const activeCaption = preferLiveCaption
    ? lastTeacherUtterance || guidanceText
    : guidanceText || lastTeacherUtterance;

  return (
    <aside
      data-testid="teacher-side-panel"
      aria-label={title}
      className="bg-[#FCFBF8] border border-[#DDD4C2] rounded-xl p-3.5 space-y-3 overflow-hidden"
    >
      {/* Header Title + Optional Open Full Tutor link */}
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#EFE9DD]">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold text-[#966D28]">المعلّم المرافق الدائم</p>
          <h2 className="font-heritage text-lg font-bold text-[#0F2E22] truncate">{title}</h2>
        </div>

        {onOpenFullTutor && (
          <button
            type="button"
            onClick={onOpenFullTutor}
            className="text-xs font-semibold text-[#0F2E22] hover:text-[#966D28] underline underline-offset-4 cursor-pointer shrink-0"
          >
            الوضع الكامل
          </button>
        )}
      </div>

      {/* Animated Character Stage */}
      <TeacherAvatar
        state={teacherState}
        audioLevel={audioLevel}
        micStatus={micStatus}
        micInputLevel={micInputLevel}
        compact
        contextSubtitle={contextSubtitle}
        captionText={activeCaption}
      />

      {/* Explicit Microphone Status + Control Strip */}
      <div className="bg-[#F9F6F0] border border-[#DDD4C2] rounded-lg p-2.5 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span
            data-testid="panel-mic-status"
            data-mic-status={micStatus}
            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded border text-[11px] font-semibold ${micPillStyles}`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                micStatus === 'listening'
                  ? 'bg-[#15803D] animate-pulse'
                  : micStatus === 'speaking'
                    ? 'bg-[#B88A3B] animate-pulse'
                    : micStatus === 'error'
                      ? 'bg-[#DC2626]'
                      : 'bg-[#7A8A80]'
              }`}
              aria-hidden="true"
            />
            <span>{micStatusLabelAr}</span>
          </span>

          {/* Live Microphone Input Energy Meter (real AnalyserNode signal) */}
          <div className="flex items-end gap-0.5 h-4" aria-hidden="true">
            {[0.25, 0.5, 0.85, 0.6, 0.35].map((scale, i) => {
              const showMicLevel =
                micStatus === 'listening' ||
                (micStatus === 'speaking' && micPermission === 'granted' && micActive && !micMuted);
              return (
                <span
                  key={i}
                  className={`w-1 rounded-full transition-all duration-75 ${
                    showMicLevel ? 'bg-[#15803D]' : 'bg-[#C9C1B0]'
                  }`}
                  style={{
                    height: `${
                      showMicLevel
                        ? Math.max(4, Math.round(4 + micInputLevel * 12 * scale))
                        : 4
                    }px`,
                  }}
                />
              );
            })}
          </div>
        </div>

        <p className="text-[11px] text-[#5B6B62] leading-snug">{micStatusDetailAr}</p>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="panel-mic-toggle"
            onClick={handleMicAction}
            className={`flex-1 min-w-0 inline-flex items-center justify-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
              micPermission === 'granted' && micActive && !micMuted
                ? 'bg-[#15803D] hover:bg-[#166534] text-[#FCFBF8]'
                : micStatus === 'error'
                  ? 'bg-[#991B1B] hover:bg-[#7F1D1D] text-[#FCFBF8]'
                  : 'bg-[#0F2E22] hover:bg-[#184231] text-[#FCFBF8]'
            }`}
          >
            {micPermission === 'granted' && micActive && !micMuted ? (
              <>
                <Mic className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>كتم المايك</span>
              </>
            ) : micStatus === 'muted' ? (
              <>
                <MicOff className="w-3.5 h-3.5 text-[#FCA5A5] shrink-0" aria-hidden="true" />
                <span>إلغاء كتم المايك</span>
              </>
            ) : micStatus === 'error' ? (
              <>
                <MicOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>إعادة تفعيل المايك</span>
              </>
            ) : (
              <>
                <Mic className="w-3.5 h-3.5 text-[#D8B467] shrink-0" aria-hidden="true" />
                <span>
                  {sessionStatus === 'connecting' ? 'جارٍ التوصيل...' : 'تحدث عبر المايك'}
                </span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={toggleTeacherMute}
            aria-pressed={teacherMuted}
            aria-label={teacherMuted ? 'تشغيل صوت المعلّم' : 'كتم صوت المعلّم'}
            className="inline-flex items-center justify-center shrink-0 min-h-[36px] px-3 py-1.5 rounded-md border border-[#DDD4C2] bg-[#FCFBF8] hover:bg-[#EFE9DD] text-xs font-medium text-[#0F2E22] cursor-pointer"
          >
            {teacherMuted ? (
              <VolumeX className="w-4 h-4 text-[#B91C1C]" aria-hidden="true" />
            ) : (
              <Volume2 className="w-4 h-4 text-[#966D28]" aria-hidden="true" />
            )}
          </button>
        </div>

        {(micErrorMessage || errorMessage || (!availability.loading && !availability.configured)) && (
          <div
            role="alert"
            className="rounded-md border border-[#D8B467]/70 bg-[#FCFBF8] px-2.5 py-2 flex items-start gap-2 text-[11px] text-[#75531C]"
          >
            <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#966D28]" aria-hidden="true" />
            <span>{micErrorMessage || errorMessage || availability.statusMessage}</span>
          </div>
        )}
      </div>

      {/* Contextual Actions Slot (Video Learning Controls or 3D Guided Steps) */}
      {extraActions && <div className="space-y-2">{extraActions}</div>}

      {/* Compact Live Speech & Dialogue Strip */}
      {recentDialogue.length > 0 && (
        <div
          data-testid="panel-live-transcript"
          className="bg-[#F9F6F0] border border-[#DDD4C2] rounded-lg p-2.5 max-h-32 overflow-y-auto space-y-1.5"
        >
          {recentDialogue.map((entry) => (
            <div
              key={entry.id}
              className={`rounded px-2 py-1 text-[11px] leading-snug ${
                entry.role === 'user'
                  ? 'bg-[#0F2E22] text-[#FCFBF8] mr-3'
                  : 'bg-[#EFE9DD] text-[#17221D] ml-3'
              }`}
            >
              <span className="font-bold opacity-85 ml-1">
                {entry.role === 'user' ? 'أنت:' : 'المعلّم:'}
              </span>
              <span>{entry.text}</span>
            </div>
          ))}
          <div ref={miniLogEndRef} />
        </div>
      )}

      {/* Optional Quick Written Inquiry */}
      {showQuickAsk && (
        <form onSubmit={handleAskSubmit} className="flex items-center gap-1.5 pt-0.5 min-w-0">
          <label htmlFor={`ask-teacher-${title}`} className="sr-only">
            اسأل معلّم جذور
          </label>
          <input
            id={`ask-teacher-${title}`}
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="اسأل معلّم جذور عن هذه الخطوة..."
            className="flex-1 min-w-0 w-full min-h-[36px] bg-[#F9F6F0] border border-[#DDD4C2] rounded-md px-2.5 py-1.5 text-xs text-[#17221D]"
          />
          <button
            type="submit"
            disabled={!question.trim() || sending}
            aria-label="إرسال السؤال للمعلّم"
            className="shrink-0 inline-flex items-center justify-center min-h-[36px] px-3 bg-[#B88A3B] hover:bg-[#966D28] disabled:opacity-40 text-[#FCFBF8] rounded-md text-xs font-semibold cursor-pointer disabled:cursor-not-allowed"
          >
            <Send className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </form>
      )}
    </aside>
  );
}
