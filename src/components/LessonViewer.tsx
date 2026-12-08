import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw } from 'lucide-react';
import type { CraftItem, LessonChapter } from '../types/heritage';
import { HeritageImage } from './HeritageImage';

interface LessonViewerProps {
  craft: CraftItem;
  initialChapterId?: string;
  isPlaying?: boolean;
  onPlayingChange?: (playing: boolean) => void;
  onChapterChange: (chapterId: string) => void;
  onActiveChapterChange?: (chapter: LessonChapter, index: number) => void;
}

function formatSeconds(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function ChapterTechniqueDiagram({ type, progressRatio }: { type: LessonChapter['visualDiagramType']; progressRatio: number }) {
  const highlightStep = Math.min(3, Math.floor(progressRatio * 4));

  if (type === 'khous-weave') {
    return (
      <svg viewBox="0 0 260 120" className="w-full max-w-[260px] h-auto" aria-hidden="true">
        {[0, 1, 2, 3].map((col) => (
          <rect
            key={`w-${col}`}
            x={34 + col * 52}
            y={10}
            width={24}
            height={100}
            rx={3}
            fill="#DDD4C2"
            stroke="#966D28"
            strokeWidth="1.2"
          />
        ))}
        {[0, 1, 2].map((row) => {
          const active = row <= highlightStep;
          return (
            <g key={`r-${row}`} opacity={active ? 1 : 0.35}>
              <rect
                x={18}
                y={22 + row * 30}
                width={224}
                height={18}
                rx={3}
                fill={row % 2 === 0 ? '#235842' : '#B88A3B'}
              />
              {[0, 1, 2, 3].map((col) => {
                const warpOver = (row + col) % 2 === 1;
                if (!warpOver) return null;
                return (
                  <rect
                    key={`o-${row}-${col}`}
                    x={34 + col * 52}
                    y={20 + row * 30}
                    width={24}
                    height={22}
                    fill="#DDD4C2"
                    stroke="#966D28"
                    strokeWidth="1"
                  />
                );
              })}
            </g>
          );
        })}
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 260 110" className="w-full max-w-[260px] h-auto" aria-hidden="true">
      <rect x="12" y="14" width="236" height="82" rx="6" fill="rgba(252,251,248,0.08)" stroke="#D8B467" strokeOpacity="0.5" />
      {[0, 1, 2, 3].map((idx) => (
        <g key={idx}>
          <circle
            cx={44 + idx * 56}
            cy={55}
            r={idx <= highlightStep ? 16 : 12}
            fill={idx <= highlightStep ? '#B88A3B' : 'rgba(221,212,194,0.22)'}
          />
          <text
            x={44 + idx * 56}
            y={60}
            textAnchor="middle"
            fill="#FCFBF8"
            fontSize="12"
            fontWeight="700"
          >
            {idx + 1}
          </text>
          {idx < 3 && (
            <line
              x1={60 + idx * 56}
              y1={55}
              x2={84 + idx * 56}
              y2={55}
              stroke="#D8B467"
              strokeWidth="1.5"
              strokeDasharray={idx < highlightStep ? '0' : '4 3'}
            />
          )}
        </g>
      ))}
    </svg>
  );
}

export function LessonViewer({
  craft,
  initialChapterId,
  isPlaying: controlledPlaying,
  onPlayingChange,
  onChapterChange,
  onActiveChapterChange,
}: LessonViewerProps) {
  const initialIndex = Math.max(
    0,
    craft.lessonChapters.findIndex((c) => c.id === initialChapterId),
  );
  const [chapterIndex, setChapterIndex] = useState(initialIndex);
  const [internalPlaying, setInternalPlaying] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);

  const isPlaying = controlledPlaying !== undefined ? controlledPlaying : internalPlaying;
  const setPlaying = (next: boolean | ((prev: boolean) => boolean)) => {
    const resolved = typeof next === 'function' ? next(isPlaying) : next;
    if (controlledPlaying === undefined) {
      setInternalPlaying(resolved);
    }
    onPlayingChange?.(resolved);
  };

  const chapter = craft.lessonChapters[chapterIndex] ?? craft.lessonChapters[0];

  useEffect(() => {
    const nextIdx = Math.max(
      0,
      craft.lessonChapters.findIndex((c) => c.id === initialChapterId),
    );
    setChapterIndex(nextIdx);
    setElapsedSec(0);
    if (controlledPlaying === undefined) {
      setInternalPlaying(false);
    }
    onPlayingChange?.(false);
    const ch = craft.lessonChapters[nextIdx] ?? craft.lessonChapters[0];
    if (ch) onActiveChapterChange?.(ch, nextIdx);
    // Only reset when craft changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [craft.id]);

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      setElapsedSec((prev) => {
        if (prev + 1 >= chapter.durationSec) {
          if (chapterIndex < craft.lessonChapters.length - 1) {
            const nextIndex = chapterIndex + 1;
            setChapterIndex(nextIndex);
            onChapterChange(craft.lessonChapters[nextIndex].id);
            onActiveChapterChange?.(craft.lessonChapters[nextIndex], nextIndex);
            return 0;
          }
          setPlaying(false);
          return chapter.durationSec;
        }
        return prev + 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying, chapter.durationSec, chapterIndex, craft.lessonChapters, onChapterChange]);

  const selectChapter = (idx: number) => {
    const clamped = Math.max(0, Math.min(craft.lessonChapters.length - 1, idx));
    setChapterIndex(clamped);
    setElapsedSec(0);
    onChapterChange(craft.lessonChapters[clamped].id);
    onActiveChapterChange?.(craft.lessonChapters[clamped], clamped);
  };

  const progressRatio = chapter.durationSec > 0 ? elapsedSec / chapter.durationSec : 0;

  return (
    <div className="bg-[#0F2E22] text-[#FCFBF8] rounded-lg border border-[#184231] overflow-hidden">
      {/* Top Lesson Stage Header */}
      <div className="px-5 sm:px-6 py-4 border-b border-white/15 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs text-[#D8B467]">
            عارض الدروس التفاعلي · محتوى تدريبي نموذجي (وضع العرض التجريبي)
          </p>
          <h2 className="font-heritage text-xl sm:text-2xl font-bold mt-0.5">
            {craft.lessonTitle}
          </h2>
        </div>
        <span className="text-xs text-[#DDD4C2] font-mono tabular-nums">
          الفصل {chapterIndex + 1} / {craft.lessonChapters.length}
        </span>
      </div>

      {/* Visual Lesson Stage */}
      <div className="grid grid-cols-1 lg:grid-cols-12">
        <div className="lg:col-span-5 relative min-h-[220px] bg-[#081C15]">
          <HeritageImage
            src={craft.imageUrl}
            alt={craft.imageAlt}
            titleFallback={craft.name}
            className="w-full h-full object-cover opacity-85"
          />
          <div
            className="absolute inset-0 bg-gradient-to-t from-[#081C15]/90 via-[#081C15]/35 to-transparent"
            aria-hidden="true"
          />
          <div className="absolute bottom-4 right-4 left-4">
            <p className="text-xs text-[#D8B467] mb-1">مصطلح الفصل</p>
            <p className="font-heritage text-xl font-bold text-[#FCFBF8]">{chapter.keyTerm}</p>
            <p className="text-xs text-[#E8EFEA] mt-1 leading-relaxed">{chapter.keyTermMeaning}</p>
          </div>
        </div>

        <div className="lg:col-span-7 p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div>
            <p className="text-xs text-[#D8B467] mb-1">
              الفصل {chapterIndex + 1} · {formatSeconds(chapter.durationSec)}
            </p>
            <h3 className="font-heritage text-2xl sm:text-3xl font-bold text-[#FCFBF8]">
              {chapter.title}
            </h3>
            <p className="mt-3 text-sm sm:text-base text-[#E8EFEA] leading-relaxed">
              {chapter.summary}
            </p>
          </div>

          <div className="bg-[#081C15]/70 border border-white/10 rounded-md p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex-1">
              <p className="text-xs font-semibold text-[#D8B467]">وصية المعلّم الحرفي</p>
              <p className="text-xs sm:text-sm text-[#F9F6F0] mt-1 leading-relaxed">
                {chapter.artisanTip}
              </p>
            </div>
            <div className="shrink-0">
              <ChapterTechniqueDiagram
                type={chapter.visualDiagramType}
                progressRatio={progressRatio}
              />
            </div>
          </div>

          {/* Playback Controls & Scrubber */}
          <div className="space-y-3 pt-2 border-t border-white/15">
            <div className="flex items-center gap-3">
              <span className="text-xs font-mono tabular-nums text-[#DDD4C2] w-11">
                {formatSeconds(elapsedSec)}
              </span>
              <label htmlFor="lesson-scrubber" className="sr-only">
                مؤشر تقدم عرض الفصل
              </label>
              <input
                id="lesson-scrubber"
                type="range"
                min={0}
                max={chapter.durationSec}
                value={elapsedSec}
                onChange={(e) => setElapsedSec(Number(e.target.value))}
                className="flex-1 accent-[#D8B467] cursor-pointer"
              />
              <span className="text-xs font-mono tabular-nums text-[#DDD4C2] w-11 text-left">
                {formatSeconds(chapter.durationSec)}
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPlaying((prev) => !prev)}
                  className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 bg-[#B88A3B] hover:bg-[#966D28] text-[#FCFBF8] text-xs sm:text-sm font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  <span>{isPlaying ? 'إيقاف مؤقت' : 'تشغيل الشرح التفاعلي'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setElapsedSec(0);
                    setPlaying(false);
                  }}
                  aria-label="إعادة الفصل من البداية"
                  className="inline-flex items-center justify-center w-10 h-10 bg-white/10 hover:bg-white/20 text-[#FCFBF8] rounded-md transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={chapterIndex === 0}
                  onClick={() => selectChapter(chapterIndex - 1)}
                  className="inline-flex items-center gap-1 min-h-[40px] px-3 py-2 bg-white/10 hover:bg-white/20 disabled:opacity-40 text-xs font-medium rounded-md transition-colors cursor-pointer disabled:cursor-not-allowed whitespace-nowrap shrink-0"
                >
                  <ChevronRight className="w-4 h-4" />
                  <span>السابق</span>
                </button>
                <button
                  type="button"
                  disabled={chapterIndex === craft.lessonChapters.length - 1}
                  onClick={() => selectChapter(chapterIndex + 1)}
                  className="inline-flex items-center gap-1 min-h-[40px] px-3 py-2 bg-white/10 hover:bg-white/20 disabled:opacity-40 text-xs font-medium rounded-md transition-colors cursor-pointer disabled:cursor-not-allowed whitespace-nowrap shrink-0"
                >
                  <span>التالي</span>
                  <ChevronLeft className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Chapter Selector Rail */}
      <div className="grid grid-cols-1 sm:grid-cols-3 border-t border-white/15 bg-[#081C15]/60">
        {craft.lessonChapters.map((ch, idx) => {
          const active = idx === chapterIndex;
          return (
            <button
              key={ch.id}
              type="button"
              onClick={() => selectChapter(idx)}
              className={`text-right px-5 py-3.5 border-b sm:border-b-0 sm:border-l border-white/10 last:border-0 transition-colors cursor-pointer ${
                active ? 'bg-[#184231] text-[#FCFBF8]' : 'text-[#DDD4C2] hover:bg-white/5'
              }`}
            >
              <div className="text-[11px] text-[#D8B467] font-mono tabular-nums">
                ٠{idx + 1} · {formatSeconds(ch.durationSec)}
              </div>
              <div className="text-sm font-medium mt-0.5 truncate">{ch.title}</div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
