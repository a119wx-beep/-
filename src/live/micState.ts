export type MicStatus = 'ready' | 'listening' | 'muted' | 'speaking' | 'error';

export type MicPermissionState = 'idle' | 'granted' | 'denied' | 'unavailable';

export type TeacherSessionAvatarState =
  | 'idle'
  | 'connecting'
  | 'listening'
  | 'thinking'
  | 'speaking'
  | 'error';

export interface MicStatusInputs {
  micPermission: MicPermissionState;
  micActive: boolean;
  micMuted: boolean;
  teacherState: TeacherSessionAvatarState;
  voiceServiceConfigured: boolean;
  sessionStatus: 'disconnected' | 'connecting' | 'active' | 'error';
  micErrorMessage: string | null;
}

export interface DerivedMicState {
  status: MicStatus;
  labelAr: string;
  detailAr: string;
  isActuallyListening: boolean;
}

/**
 * Pure deterministic resolver for the AI teacher microphone UI state.
 * Guarantees we NEVER report or fake "listening" unless microphone permission
 * is granted, the stream is live, and the mic is not muted.
 */
export function deriveMicStatus(input: MicStatusInputs): DerivedMicState {
  if (
    input.micPermission === 'denied' ||
    input.micPermission === 'unavailable' ||
    Boolean(input.micErrorMessage)
  ) {
    return {
      status: 'error',
      labelAr:
        input.micPermission === 'denied'
          ? 'الميكروفون مرفوض'
          : input.micPermission === 'unavailable'
            ? 'الميكروفون غير متاح'
            : 'تعذّر تشغيل الصوت',
      detailAr:
        input.micErrorMessage ||
        (input.micPermission === 'denied'
          ? 'تم رفض إذن الميكروفون. فعّل الإذن من المتصفح أو استخدم الأسئلة النصية الجاهزة.'
          : 'لا يتوفر ميكروفون متصل حالياً؛ يمكنك المتابعة بالأسئلة السريعة أو الكتابة.'),
      isActuallyListening: false,
    };
  }

  if (input.micMuted) {
    return {
      status: 'muted',
      labelAr: 'الميكروفون مكتوم',
      detailAr: 'تم كتم الميكروفون مؤقتاً. اضغط «إلغاء كتم المايك» ليسمعك معلّم جذور.',
      isActuallyListening: false,
    };
  }

  if (input.teacherState === 'speaking') {
    return {
      status: 'speaking',
      labelAr: 'المعلّم يتحدّث',
      detailAr:
        input.micPermission === 'granted' && input.micActive
          ? 'المعلّم يتحدّث الآن والميكروفون جاهز لأي مقاطعة أو سؤال.'
          : 'المعلّم يشرح لك الآن.',
      isActuallyListening: input.micPermission === 'granted' && input.micActive,
    };
  }

  if (
    input.micPermission === 'granted' &&
    input.micActive &&
    input.sessionStatus === 'active'
  ) {
    return {
      status: 'listening',
      labelAr: 'يستمع إليك الآن',
      detailAr: 'تحدّث بوضوح بالعربية — معلّم جذور يسمعك عبر الميكروفون.',
      isActuallyListening: true,
    };
  }

  if (!input.voiceServiceConfigured && input.sessionStatus === 'error') {
    return {
      status: 'error',
      labelAr: 'خدمة الصوت غير متصلة',
      detailAr:
        'تعذّر الاتصال بخدمة المحادثة الصوتية الحية؛ الواجهة جاهزة ويمكنك استخدام الأسئلة المكتوبة.',
      isActuallyListening: false,
    };
  }

  return {
    status: 'ready',
    labelAr: 'الميكروفون جاهز',
    detailAr: input.voiceServiceConfigured
      ? 'اضغط زر الميكروفون للتحدث مع معلّم جذور مباشرة.'
      : 'خدمة الصوت الحية قيد التجهيز؛ يمكنك استخدام التوجيه التفاعلي والأسئلة السريعة.',
    isActuallyListening: false,
  };
}
