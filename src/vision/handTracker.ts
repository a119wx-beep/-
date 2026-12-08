import { FilesetResolver, HandLandmarker, type NormalizedLandmark } from '@mediapipe/tasks-vision';

export type HandTrackerStatus = 'idle' | 'loading' | 'active' | 'unavailable';

export interface HandTrackingSummary {
  status: HandTrackerStatus;
  handsCount: number;
  statusDetailAr: string;
}

const HAND_CONNECTIONS: [number, number][] = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 4],
  [0, 5],
  [5, 6],
  [6, 7],
  [7, 8],
  [5, 9],
  [9, 10],
  [10, 11],
  [11, 12],
  [9, 13],
  [13, 14],
  [14, 15],
  [15, 16],
  [13, 17],
  [17, 18],
  [18, 19],
  [19, 20],
  [0, 17],
];

const MODEL_ASSET_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

export class MediaPipeHandTracker {
  private landmarker: HandLandmarker | null = null;
  private status: HandTrackerStatus = 'idle';
  private statusDetailAr = 'وحدة تتبع اليد في وضع الاستعداد.';

  public getStatus(): { status: HandTrackerStatus; statusDetailAr: string } {
    return { status: this.status, statusDetailAr: this.statusDetailAr };
  }

  public async initialize(): Promise<HandTrackerStatus> {
    if (this.status === 'active' && this.landmarker) return 'active';
    if (this.status === 'loading') return 'loading';

    this.status = 'loading';
    this.statusDetailAr = 'جارٍ تهيئة وحدة تتبع حركة اليد (MediaPipe)...';

    try {
      const vision = await FilesetResolver.forVisionTasks('/mediapipe-wasm');
      this.landmarker = await HandLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: MODEL_ASSET_URL,
          delegate: 'CPU',
        },
        runningMode: 'VIDEO',
        numHands: 2,
      });
      this.status = 'active';
      this.statusDetailAr = 'تتبع اليد نشط محلياً عبر MediaPipe.';
      return 'active';
    } catch {
      this.status = 'unavailable';
      this.statusDetailAr =
        'تعذّر تحميل نموذج تتبع اليد في بيئة الشبكة الحالية؛ يستمر التحليل البصري عبر صور الكاميرا مع معلّم جذور.';
      return 'unavailable';
    }
  }

  public detectAndDraw(
    video: HTMLVideoElement,
    overlayCanvas: HTMLCanvasElement,
    timestampMs: number,
  ): HandTrackingSummary {
    const ctx = overlayCanvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);
    }

    if (this.status !== 'active' || !this.landmarker || video.readyState < 2) {
      return {
        status: this.status,
        handsCount: 0,
        statusDetailAr: this.statusDetailAr,
      };
    }

    try {
      const result = this.landmarker.detectForVideo(video, timestampMs);
      const hands = result.landmarks ?? [];

      if (ctx && hands.length > 0) {
        const w = overlayCanvas.width;
        const h = overlayCanvas.height;
        for (const hand of hands) {
          this.drawHand(ctx, hand, w, h);
        }
      }

      return {
        status: 'active',
        handsCount: hands.length,
        statusDetailAr:
          hands.length > 0
            ? `تم رصد ${hands.length === 1 ? 'يد واحدة' : 'كلتا اليدين'} أمام الكاميرا.`
            : 'تتبع اليد نشط — ضع يديك والخامة أمام الكاميرا.',
      };
    } catch {
      return {
        status: this.status,
        handsCount: 0,
        statusDetailAr: this.statusDetailAr,
      };
    }
  }

  private drawHand(
    ctx: CanvasRenderingContext2D,
    landmarks: NormalizedLandmark[],
    width: number,
    height: number,
  ) {
    ctx.strokeStyle = '#D8B467';
    ctx.lineWidth = 2.2;
    for (const [a, b] of HAND_CONNECTIONS) {
      const pa = landmarks[a];
      const pb = landmarks[b];
      if (!pa || !pb) continue;
      ctx.beginPath();
      ctx.moveTo(pa.x * width, pa.y * height);
      ctx.lineTo(pb.x * width, pb.y * height);
      ctx.stroke();
    }

    ctx.fillStyle = '#4ADE80';
    for (const pt of landmarks) {
      ctx.beginPath();
      ctx.arc(pt.x * width, pt.y * height, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  public dispose() {
    try {
      this.landmarker?.close();
    } catch {
      // Ignore
    }
    this.landmarker = null;
    this.status = 'idle';
  }
}
