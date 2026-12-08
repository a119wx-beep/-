/**
 * Modular Vision & Computer-Vision Integration Boundary for JUTHOOR AI.
 *
 * Phase 1 (Current): Real camera permission handling, live preview, and local
 * frame capture. No fake craft assessment scores or simulated MediaPipe output.
 *
 * Phase 2 (Planned): Plug in @mediapipe/tasks-vision (HandLandmarker) and a
 * calibrated craft-quality assessment model by implementing CraftVisionAnalyzer.
 */

export interface CapturedCraftFrame {
  id: string;
  dataUrl: string;
  width: number;
  height: number;
  mimeType: string;
  capturedAt: string;
  craftId: string;
  source: 'camera' | 'upload';
}

export interface HandLandmarkPoint {
  x: number;
  y: number;
  z: number;
}

export interface VisionPipelineReadiness {
  cameraCaptureOperational: boolean;
  mediaPipeHandTrackingStatus: 'planned_phase_2';
  craftQualityModelStatus: 'planned_phase_2';
  integrationHookName: string;
}

export interface VisionAssessmentResponse {
  status: 'not_implemented';
  phase: 'Phase 2';
  frameId: string;
  verifiedMetadata: {
    width: number;
    height: number;
    mimeType: string;
    craftId: string;
  };
  messageAr: string;
}

export interface CraftVisionAnalyzer {
  readonly id: string;
  getReadiness(): VisionPipelineReadiness;
  inspectCapturedFrame(frame: CapturedCraftFrame): Promise<VisionAssessmentResponse>;
}

export class Phase2VisionAdapter implements CraftVisionAnalyzer {
  readonly id = 'juthoor-phase2-mediapipe-adapter';

  getReadiness(): VisionPipelineReadiness {
    return {
      cameraCaptureOperational: true,
      mediaPipeHandTrackingStatus: 'planned_phase_2',
      craftQualityModelStatus: 'planned_phase_2',
      integrationHookName: 'CraftVisionAnalyzer.inspectCapturedFrame',
    };
  }

  async inspectCapturedFrame(frame: CapturedCraftFrame): Promise<VisionAssessmentResponse> {
    return {
      status: 'not_implemented',
      phase: 'Phase 2',
      frameId: frame.id,
      verifiedMetadata: {
        width: frame.width,
        height: frame.height,
        mimeType: frame.mimeType,
        craftId: frame.craftId,
      },
      messageAr:
        'تم استلام اللقطة بنجاح والتحقق من أبعادها محلياً. وحدة تتبع حركة اليد عبر MediaPipe وتقييم جودة الحرفة بالرؤية الحاسوبية قيد الإعداد للمرحلة القادمة ولن تُعرض نتائج تقييم وهمية في هذا الإصدار.',
    };
  }
}

export const activeVisionAnalyzer: CraftVisionAnalyzer = new Phase2VisionAdapter();
