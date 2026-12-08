import { useEffect, useId, useState } from 'react';
import type { MicStatus } from '../live/micState';
import type { TeacherAvatarState } from '../live/useJuthoorLiveSession';

interface TeacherAvatarProps {
  state: TeacherAvatarState;
  audioLevel: number;
  micStatus?: MicStatus;
  micInputLevel?: number;
  compact?: boolean;
  mini?: boolean;
  captionText?: string;
  contextSubtitle?: string;
}

const STATE_LABELS: Record<TeacherAvatarState, string> = {
  idle: 'مستعد للإرشاد',
  connecting: 'جارٍ تهيئة الجلسة الحية...',
  listening: 'يستمع إليك الآن',
  thinking: 'يتأمّل سؤالك...',
  speaking: 'يتحدّث معك الآن',
  error: 'تنبيه في الاتصال',
};

const MIC_BADGE_MAP: Record<MicStatus, { label: string; dotClass: string; badgeClass: string }> = {
  listening: {
    label: 'يستمع',
    dotClass: 'bg-[#4ADE80] animate-pulse',
    badgeClass: 'bg-[#143D2B] border-[#4ADE80]/45 text-[#DCFCE7]',
  },
  speaking: {
    label: 'يتحدّث',
    dotClass: 'bg-[#F3D68A] animate-pulse',
    badgeClass: 'bg-[#2C2210] border-[#D8B467]/60 text-[#F9E7B2]',
  },
  muted: {
    label: 'مكتوم',
    dotClass: 'bg-[#F87171]',
    badgeClass: 'bg-[#2F1616] border-[#F87171]/40 text-[#FECACA]',
  },
  error: {
    label: 'تنبيه مايك',
    dotClass: 'bg-[#EF4444]',
    badgeClass: 'bg-[#3B1313] border-[#EF4444]/60 text-[#FECACA]',
  },
  ready: {
    label: 'جاهز',
    dotClass: 'bg-[#A7C4B5]',
    badgeClass: 'bg-[#0C2119]/90 border-white/15 text-[#E8EFEA]',
  },
};

export function TeacherAvatar({
  state,
  audioLevel,
  micStatus = 'ready',
  micInputLevel = 0,
  compact = false,
  mini = false,
  captionText,
  contextSubtitle,
}: TeacherAvatarProps) {
  const uid = useId().replace(/:/g, '');
  const [isBlinking, setIsBlinking] = useState(false);
  const [phaseTick, setPhaseTick] = useState(0);

  // Periodic natural blink timer
  useEffect(() => {
    let blinkTimeout: number | undefined;
    const interval = window.setInterval(() => {
      setIsBlinking(true);
      blinkTimeout = window.setTimeout(() => setIsBlinking(false), 135);
    }, 3400);
    return () => {
      window.clearInterval(interval);
      if (blinkTimeout) window.clearTimeout(blinkTimeout);
    };
  }, []);

  // Gentle breathing & gesture cadence (~11fps, lightweight)
  useEffect(() => {
    const timer = window.setInterval(() => {
      setPhaseTick((t) => (t + 1) % 360);
    }, 90);
    return () => window.clearInterval(timer);
  }, []);

  const rad = (phaseTick * Math.PI) / 18;
  const breathY = Math.sin(rad * 0.45) * 1.5;
  const headTilt =
    state === 'speaking'
      ? Math.sin(rad * 1.05) * 2.1
      : state === 'listening'
        ? -2.2 + Math.sin(rad * 0.45) * 0.8
        : state === 'thinking'
          ? 2.6 + Math.sin(rad * 0.35) * 0.6
          : Math.sin(rad * 0.32) * 0.9;

  const browLift = state === 'speaking' ? -1.8 - audioLevel * 1.6 : state === 'listening' ? -1.4 : 0;
  const handLiftY =
    state === 'speaking'
      ? -12 - audioLevel * 15 + Math.sin(rad * 1.25) * 4.5
      : state === 'listening'
        ? -4
        : state === 'thinking'
          ? -9
          : Math.sin(rad * 0.4) * 1.8;
  const handRotate =
    state === 'speaking'
      ? -7 + Math.sin(rad * 1.35) * 5.5
      : state === 'thinking'
        ? -5
        : -2;

  const mouthOpen =
    state === 'speaking' ? Math.max(0.12, Math.min(1, audioLevel * 1.22)) : 0;
  const mouthHeight = 3.2 + mouthOpen * 12.5;
  const micBadge = MIC_BADGE_MAP[micStatus];

  const ids = {
    archGlow: `juthoor-arch-glow-${uid}`,
    shemaghPattern: `juthoor-shemagh-${uid}`,
    bishtGrad: `juthoor-bisht-${uid}`,
    zariGrad: `juthoor-zari-${uid}`,
    skinGrad: `juthoor-skin-${uid}`,
    beardGrad: `juthoor-beard-${uid}`,
    lanternGlow: `juthoor-lantern-${uid}`,
  };

  return (
    <div
      data-testid="teacher-avatar-stage"
      data-teacher-state={state}
      data-mic-status={micStatus}
      className={`relative w-full overflow-hidden rounded-xl border border-[#184231] bg-gradient-to-b from-[#16402E] via-[#0F2E22] to-[#081C15] text-[#FCFBF8] ${
        mini
          ? 'min-h-[60px] h-[60px]'
          : compact
            ? 'min-h-[196px]'
            : 'min-h-[340px] sm:min-h-[400px]'
      } flex flex-col justify-between`}
    >
      {/* Top Status Strip */}
      {!mini && (
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-white/10 bg-[#081C15]/65">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                state === 'speaking'
                  ? 'bg-[#D8B467] animate-pulse'
                  : state === 'listening'
                    ? 'bg-[#4ADE80] animate-pulse'
                    : state === 'thinking' || state === 'connecting'
                      ? 'bg-[#FBBF24] animate-pulse'
                      : state === 'error'
                        ? 'bg-[#EF4444]'
                        : 'bg-[#A7C4B5]'
              }`}
              aria-hidden="true"
            />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#F9F6F0] truncate">
                معلّم جذور · مرشد الحرف الأحسائية
              </p>
              {contextSubtitle && (
                <p className="text-[10px] text-[#D8B467] truncate">{contextSubtitle}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span
              data-testid="avatar-mic-badge"
              className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded border text-[10px] font-semibold ${micBadge.badgeClass}`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${micBadge.dotClass}`} aria-hidden="true" />
              <span>{micBadge.label}</span>
            </span>
            <span
              data-testid="teacher-state-label"
              className="text-[11px] font-medium text-[#D8B467]"
            >
              {STATE_LABELS[state]}
            </span>
          </div>
        </div>
      )}

      {/* Illustrated Al-Ahsa Heritage Character SVG (Inspired by attached reference portrait) */}
      <div
        className={`relative flex-1 flex items-center justify-center ${
          mini ? 'px-0.5 pt-0.5' : 'px-3 pt-1'
        }`}
      >
        <svg
          viewBox={mini ? '60 40 220 215' : '0 0 340 310'}
          className={`w-full ${
            mini
              ? 'max-w-[60px] h-[56px]'
              : compact
                ? 'max-w-[184px]'
                : 'max-w-[300px] sm:max-w-[335px]'
          } h-auto select-none`}
          role="img"
          aria-label="شخصية معلّم جذور الأحسائي بالبشت والشماغ الأحمر والعقال"
        >
          <defs>
            <radialGradient id={ids.archGlow} cx="50%" cy="40%" r="58%">
              <stop offset="0%" stopColor="#E6BA69" stopOpacity="0.28" />
              <stop offset="65%" stopColor="#1A4D38" stopOpacity="0.1" />
              <stop offset="100%" stopColor="#081C15" stopOpacity="0" />
            </radialGradient>

            <radialGradient id={ids.lanternGlow} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#F8DE94" stopOpacity="0.85" />
              <stop offset="55%" stopColor="#D89D3C" stopOpacity="0.25" />
              <stop offset="100%" stopColor="#D89D3C" stopOpacity="0" />
            </radialGradient>

            {/* Red & white Saudi checkered shemagh pattern */}
            <pattern
              id={ids.shemaghPattern}
              width="12"
              height="12"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(45)"
            >
              <rect width="12" height="12" fill="#FBF8F1" />
              <rect x="0" y="0" width="6" height="6" fill="#A9282D" opacity="0.86" />
              <rect x="6" y="6" width="6" height="6" fill="#A9282D" opacity="0.6" />
              <path d="M0 6 L12 6 M6 0 L6 12" stroke="#8C1D22" strokeWidth="0.7" opacity="0.45" />
            </pattern>

            {/* Dark brown-charcoal Hasawi Bisht wool fabric */}
            <linearGradient id={ids.bishtGrad} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#26201C" />
              <stop offset="55%" stopColor="#1A1613" />
              <stop offset="100%" stopColor="#0E0C0A" />
            </linearGradient>

            {/* Ornate metallic Zari gold trim */}
            <linearGradient id={ids.zariGrad} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#9A6C23" />
              <stop offset="30%" stopColor="#E6C16A" />
              <stop offset="52%" stopColor="#FAE39D" />
              <stop offset="75%" stopColor="#D4A349" />
              <stop offset="100%" stopColor="#94661F" />
            </linearGradient>

            {/* Warm olive-tan skin shading */}
            <linearGradient id={ids.skinGrad} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#DEA982" />
              <stop offset="65%" stopColor="#CE936A" />
              <stop offset="100%" stopColor="#B87A53" />
            </linearGradient>

            {/* Salt-and-pepper beard gradient */}
            <linearGradient id={ids.beardGrad} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#2A2422" />
              <stop offset="55%" stopColor="#3B3635" />
              <stop offset="100%" stopColor="#6D6A68" />
            </linearGradient>
          </defs>

          {/* Warm Al-Ahsa Arch Courtyard Backdrop (Echoes reference environment) */}
          <path
            d="M28 310 L28 122 Q28 24 170 16 Q312 24 312 122 L312 310 Z"
            fill="#143A2A"
            stroke="#C89B4B"
            strokeOpacity="0.45"
            strokeWidth="1.8"
          />
          {/* Inner desert-oasis horizon peek */}
          <path
            d="M44 310 L44 128 Q44 40 170 32 Q296 40 296 128 L296 310 Z"
            fill="#194533"
          />
          <circle cx="170" cy="144" r="126" fill={`url(#${ids.archGlow})`} />

          {/* Hanging Brass Fanous Lantern (Top Left - matching reference top-left lantern) */}
          {!mini && (
            <g opacity="0.92">
              <line x1="68" y1="22" x2="68" y2="48" stroke="#C89B4B" strokeWidth="1.5" />
              <circle cx="68" cy="64" r="24" fill={`url(#${ids.lanternGlow})`} />
              <path
                d="M60 48 L76 48 L80 56 L77 75 L59 75 L56 56 Z"
                fill="#7D5620"
                stroke="#F0CC76"
                strokeWidth="1.2"
              />
              <rect x="63" y="57" width="10" height="13" rx="2" fill="#FBE5A2" opacity="0.9" />
            </g>
          )}

          {/* Woven Palm Wall Basket (Saffa Medallion - matching reference wall craft) */}
          {!mini && (
            <g transform="translate(274, 70)" opacity="0.58">
              <circle cx="0" cy="0" r="22" fill="#9A723A" stroke="#D8B467" strokeWidth="1.2" />
              <circle cx="0" cy="0" r="14" fill="none" stroke="#4D3518" strokeWidth="1.5" strokeDasharray="3 2" />
              <circle cx="0" cy="0" r="6" fill="#C79953" />
            </g>
          )}

          {/* Listening Mic Sound Ring behind character when actually listening */}
          {micStatus === 'listening' && (
            <circle
              cx="170"
              cy="142"
              r={94 + micInputLevel * 18}
              fill="none"
              stroke="#4ADE80"
              strokeOpacity={0.22 + micInputLevel * 0.45}
              strokeWidth="2.5"
            />
          )}

          {/* Breathing Torso: Crisp White Thobe + Dark Hasawi Bisht + Gold Zari */}
          <g transform={`translate(0, ${breathY.toFixed(2)})`}>
            {/* White Saudi Thobe */}
            <path
              d="M72 310 L86 196 Q170 176 254 196 L268 310 Z"
              fill="#F8F5EE"
              stroke="#D8CFBE"
              strokeWidth="1.2"
            />
            {/* Thobe mandarin collar & front placket */}
            <path
              d="M144 176 Q170 189 196 176 L193 196 Q170 206 147 196 Z"
              fill="#EFE9DC"
              stroke="#C9BFA9"
              strokeWidth="1.2"
            />
            <rect x="166" y="196" width="8" height="92" rx="3" fill="#F2ECE0" stroke="#DDD3C0" strokeWidth="0.8" />
            <circle cx="170" cy="214" r="2" fill="#C9BFA9" />
            <circle cx="170" cy="236" r="2" fill="#C9BFA9" />
            <circle cx="170" cy="258" r="2" fill="#C9BFA9" />

            {/* Dark Charcoal-Brown Hasawi Bisht draped over shoulders */}
            <path
              d="M36 310 L58 196 Q98 176 146 184 L142 310 Z"
              fill={`url(#${ids.bishtGrad})`}
            />
            <path
              d="M304 310 L282 196 Q242 176 194 184 L198 310 Z"
              fill={`url(#${ids.bishtGrad})`}
            />

            {/* Left resting arm sleeve edge (Bisht cuff) */}
            <path
              d="M276 250 L228 265 L236 292 L292 288 Z"
              fill="#1E1916"
              stroke={`url(#${ids.zariGrad})`}
              strokeWidth="2.5"
            />

            {/* Ornate Golden Zari Embroidery Borders */}
            <path
              d="M142 184 L136 310 M198 184 L204 310"
              stroke={`url(#${ids.zariGrad})`}
              strokeWidth="8"
              strokeLinecap="round"
            />
            <path
              d="M142 184 L136 310 M198 184 L204 310"
              stroke="#7A5218"
              strokeWidth="1.3"
              strokeDasharray="3 4"
            />
            <path
              d="M132 184 Q170 172 208 184"
              fill="none"
              stroke={`url(#${ids.zariGrad})`}
              strokeWidth="5.5"
              strokeLinecap="round"
            />
            {/* Zari shoulder piping */}
            <path
              d="M58 198 Q88 182 128 184 M282 198 Q252 182 212 184"
              fill="none"
              stroke={`url(#${ids.zariGrad})`}
              strokeWidth="2.5"
              strokeLinecap="round"
            />

            {/* Checkered Red-and-White Shemagh Shoulder Drapes */}
            <path
              d="M100 152 Q84 210 98 258 L130 248 L126 164 Z"
              fill={`url(#${ids.shemaghPattern})`}
              stroke="#8F2227"
              strokeWidth="1.2"
            />
            <path
              d="M240 152 Q256 210 242 258 L210 248 L214 164 Z"
              fill={`url(#${ids.shemaghPattern})`}
              stroke="#8F2227"
              strokeWidth="1.2"
            />

            {/* Expressive Welcoming Right Hand Gesture (inspired by reference pose!) */}
            <g transform={`translate(96, ${255 + handLiftY}) rotate(${handRotate})`}>
              {/* White sleeve cuff peeking under Bisht */}
              <path d="M-24 14 L-6 4 L2 18 L-18 28 Z" fill="#F8F5EE" stroke="#D2C8B6" strokeWidth="1" />
              {/* Warm open palm + natural fingers */}
              <ellipse cx="6" cy="2" rx="15" ry="12" fill={`url(#${ids.skinGrad})`} />
              <rect x="-4" y="-14" width="6.5" height="14" rx="3.2" fill="#DEA982" />
              <rect x="3" y="-16" width="6.5" height="15" rx="3.2" fill="#D79E76" />
              <rect x="10" y="-13" width="6" height="13" rx="3" fill="#CE936A" />
              <rect x="16" y="-8" width="5.2" height="10" rx="2.6" fill="#C4875E" />
              <path d="M-6 2 Q-14 -3 -12 -10 Q-7 -12 -2 -4" fill="#CE936A" />
            </g>
          </g>

          {/* Animated Head, Shemagh Crown, Agal & Facial Expressions */}
          <g
            transform={`rotate(${headTilt.toFixed(2)} 170 132) translate(0, ${(breathY * 0.65).toFixed(2)})`}
          >
            {/* Neck */}
            <rect x="152" y="152" width="36" height="34" rx="12" fill="#BE8059" />

            {/* Shemagh Head Crown */}
            <path
              d="M96 154 Q94 72 170 62 Q246 72 244 154 L222 176 L212 118 Q170 98 128 118 L118 176 Z"
              fill={`url(#${ids.shemaghPattern})`}
              stroke="#8F2227"
              strokeWidth="1.5"
            />
            {/* Soft inner shadow under brow arch of Shemagh */}
            <path
              d="M124 114 Q170 94 216 114"
              fill="none"
              stroke="#7E1E22"
              strokeOpacity="0.45"
              strokeWidth="3"
            />
            {/* Crisp white Taqiyah edge */}
            <path d="M132 103 Q170 93 208 103" fill="none" stroke="#FCFBF8" strokeWidth="3.5" />

            {/* Thick Double Black Saudi Agal */}
            <ellipse
              cx="170"
              cy="81"
              rx="53"
              ry="12"
              fill="none"
              stroke="#121110"
              strokeWidth="8.5"
            />
            <ellipse
              cx="170"
              cy="75"
              rx="51"
              ry="10.5"
              fill="none"
              stroke="#1C1A18"
              strokeWidth="6.5"
            />
            <ellipse
              cx="170"
              cy="74"
              rx="49"
              ry="9.5"
              fill="none"
              stroke="#3A3632"
              strokeWidth="1.5"
              strokeDasharray="6 4"
            />

            {/* Ears peeking gently */}
            <ellipse cx="127" cy="133" rx="5.5" ry="9.5" fill="#C48861" />
            <ellipse cx="213" cy="133" rx="5.5" ry="9.5" fill="#C48861" />

            {/* Face Contour */}
            <path
              d="M129 108 Q129 170 170 178 Q211 170 211 108 Q170 95 129 108 Z"
              fill={`url(#${ids.skinGrad})`}
            />

            {/* Soft cheek warmth */}
            <ellipse cx="144" cy="138" rx="9" ry="5" fill="#C9735B" opacity="0.22" />
            <ellipse cx="196" cy="138" rx="9" ry="5" fill="#C9735B" opacity="0.22" />

            {/* Salt-and-Pepper Beard & Mustache (signature match to reference portrait) */}
            <path
              d="M130 135 Q131 177 170 183 Q209 177 210 135 Q202 153 170 154 Q138 153 130 135 Z"
              fill={`url(#${ids.beardGrad})`}
            />
            {/* Silver-grey chin & beard highlights */}
            <path
              d="M153 166 Q170 177 187 166 Q179 179 170 180 Q161 179 153 166 Z"
              fill="#B8B4B0"
              opacity="0.7"
            />
            <path
              d="M142 159 Q148 168 156 172 M198 159 Q192 168 184 172"
              stroke="#9D9995"
              strokeWidth="2.2"
              strokeLinecap="round"
              opacity="0.65"
            />
            {/* Mustache */}
            <path
              d="M147 143 Q170 135 193 143 Q182 149 170 146 Q158 149 147 143 Z"
              fill="#27211F"
            />

            {/* Expressive Eyebrows */}
            <g transform={`translate(0, ${browLift.toFixed(2)})`}>
              <path
                d={
                  state === 'thinking'
                    ? 'M140 116 Q151 110 160 116'
                    : 'M140 117 Q151 112 160 117'
                }
                fill="none"
                stroke="#231D1A"
                strokeWidth="3.6"
                strokeLinecap="round"
              />
              <path
                d={
                  state === 'thinking'
                    ? 'M180 116 Q189 111 200 116'
                    : 'M180 117 Q189 112 200 117'
                }
                fill="none"
                stroke="#231D1A"
                strokeWidth="3.6"
                strokeLinecap="round"
              />
            </g>

            {/* Friendly Dark Eyes with Natural Blinking */}
            {isBlinking ? (
              <g stroke="#231D1A" strokeWidth="2.6" strokeLinecap="round">
                <path d="M143 125 Q150 128 157 125" fill="none" />
                <path d="M183 125 Q190 128 197 125" fill="none" />
              </g>
            ) : (
              <g>
                <ellipse cx="150" cy="125" rx="6.2" ry="4.8" fill="#FCFBF8" />
                <circle
                  cx={state === 'thinking' ? 151.5 : 150}
                  cy="125"
                  r="3.1"
                  fill="#241712"
                />
                <circle cx="148.8" cy="123.6" r="1.1" fill="#FFFFFF" />

                <ellipse cx="190" cy="125" rx="6.2" ry="4.8" fill="#FCFBF8" />
                <circle
                  cx={state === 'thinking' ? 191.5 : 190}
                  cy="125"
                  r="3.1"
                  fill="#241712"
                />
                <circle cx="188.8" cy="123.6" r="1.1" fill="#FFFFFF" />
              </g>
            )}

            {/* Natural Nose Bridge */}
            <path
              d="M170 123 L167 137 Q170 140 174 137"
              fill="none"
              stroke="#9D6443"
              strokeWidth="2.1"
              strokeLinecap="round"
            />

            {/* Synchronized Lip-Sync Animated Mouth & Warm Smile */}
            {state === 'speaking' ? (
              <g>
                <ellipse
                  cx="170"
                  cy="153"
                  rx={8.5 + mouthOpen * 3.5}
                  ry={mouthHeight * 0.54}
                  fill="#5A1E1E"
                  stroke="#BA7C56"
                  strokeWidth="1"
                />
                {/* Subtle upper teeth line for friendly cartoon clarity */}
                <path
                  d={`M${170 - (6 + mouthOpen * 2)} 150.5 Q170 152 ${170 + (6 + mouthOpen * 2)} 150.5`}
                  stroke="#FAF6EE"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </g>
            ) : state === 'error' ? (
              <path
                d="M159 155 Q170 151 181 155"
                fill="none"
                stroke="#4A251D"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
            ) : (
              <path
                d="M157 151 Q170 158 183 151"
                fill="none"
                stroke="#4A251D"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
            )}
          </g>
        </svg>

        {/* Speech Equalizer Bars when Teacher is speaking */}
        {state === 'speaking' && !mini && (
          <div
            aria-hidden="true"
            className="absolute bottom-3 left-4 flex items-end gap-1 h-6"
          >
            {[0.45, 0.9, 1, 0.75, 0.5].map((mult, idx) => (
              <span
                key={idx}
                className="w-1 rounded-full bg-[#D8B467] transition-all duration-75"
                style={{
                  height: `${Math.max(5, Math.min(24, 6 + audioLevel * 18 * mult))}px`,
                }}
              />
            ))}
          </div>
        )}
      </div>

      {/* Synchronized Caption Strip at Bottom of Avatar Stage */}
      {captionText && !mini && (
        <div
          data-testid="teacher-live-caption"
          className="relative z-10 px-4 py-2.5 bg-[#081C15]/88 border-t border-white/10 text-xs sm:text-sm text-[#F9F6F0] leading-relaxed"
        >
          {captionText}
        </div>
      )}
    </div>
  );
}
