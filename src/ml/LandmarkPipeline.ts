// MediaPipe Holistic Wrapper
// LingoHands MVP - Wraps @mediapipe/tasks-vision HolisticLandmarker

import { HolisticLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';
import { LandmarkFrame, Vec3, HandLandmarks, PoseLandmarks } from '../types/landmarks';
import { modelStore } from './ModelStore';

// Create a Trusted Types policy for MediaPipe WASM scripts
// This is required in environments where Trusted Types are enforced (like some areas of Google Meet)
let ttPolicy: any = null;
if (typeof window !== 'undefined' && (window as any).trustedTypes) {
  ttPolicy = (window as any).trustedTypes.createPolicy('mediapipe-policy', {
    createScriptURL: (url: string) => url,
  });
} else if (typeof self !== 'undefined' && (self as any).trustedTypes) {
  // Use 'self' for workers
  ttPolicy = (self as any).trustedTypes.createPolicy('mediapipe-policy', {
    createScriptURL: (url: string) => url,
  });
}

interface MediaPipeLandmarkResult {
  faceLandmarks?: Array<Array<{ x: number; y: number; z: number; visibility?: number }>>;
  poseLandmarks?: Array<Array<{ x: number; y: number; z: number; visibility?: number }>>;
  leftHandLandmarks?: Array<Array<{ x: number; y: number; z: number; visibility?: number }>>;
  rightHandLandmarks?: Array<Array<{ x: number; y: number; z: number; visibility?: number }>>;
}

export class LandmarkPipeline {
  private landmarker: HolisticLandmarker | null = null;
  private isInitialized = false;

  async init(): Promise<void> {
    if (this.isInitialized) {
      return;
    }

    try {
      console.log('Initializing MediaPipe Holistic landmark pipeline...');

      // Load MediaPipe WASM from local extension assets
      // Pointing to /wasm which is in the public directory
      const vision = await FilesetResolver.forVisionTasks(
        '/wasm'
      );

      // Initialize HolisticLandmarker with standard Google CDN model
      this.landmarker = await HolisticLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/holistic_landmarker/holistic_landmarker/float16/latest/holistic_landmarker.task',
            delegate: 'GPU' // Use GPU acceleration if available
          },
          runningMode: 'VIDEO',
          minFaceDetectionConfidence: 0.6,
          minFacePresenceConfidence: 0.6,
          minPoseDetectionConfidence: 0.5,
          outputFaceBlendshapes: false,
          outputPoseSegmentationMasks: false,
        });
        this.isInitialized = true;
        console.log('MediaPipe Holistic landmark pipeline initialized successfully');

    } catch (error) {
      console.error('Failed to initialize MediaPipe Holistic:', error);
      throw new Error(`Landmark pipeline initialization failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Process a video frame and return normalized landmark data
   * @param bitmap - Video frame as ImageBitmap
   * @param timestampMs - Frame timestamp in milliseconds
   * @returns Normalized LandmarkFrame
   */
  process(bitmap: ImageBitmap, timestampMs: number): LandmarkFrame {
    if (!this.isInitialized || !this.landmarker) {
      throw new Error('Landmark pipeline not initialized');
    }

    try {
      // Run MediaPipe Holistic detection
      const result = this.landmarker.detectForVideo(bitmap, timestampMs);
      
      // Convert MediaPipe output to our LandmarkFrame format
      return this.normalizeLandmarks(result, timestampMs);
    } catch (error) {
      console.error('Failed to process frame:', error);
      throw new Error(`Frame processing failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Convert MediaPipe landmark output to our normalized LandmarkFrame format
   */
  private normalizeLandmarks(result: any, timestampMs: number): LandmarkFrame {
    // Convert hand landmarks (21 points per hand)
    const leftHand = result.leftHandLandmarks && result.leftHandLandmarks.length > 0
      ? this.convertHandLandmarks(result.leftHandLandmarks[0])
      : null;

    const rightHand = result.rightHandLandmarks && result.rightHandLandmarks.length > 0
      ? this.convertHandLandmarks(result.rightHandLandmarks[0])
      : null;

    // Convert pose landmarks (33 points)
    const pose = result.poseLandmarks && result.poseLandmarks.length > 0
      ? this.convertPoseLandmarks(result.poseLandmarks[0])
      : null;

    // Calculate overall confidence based on detected landmarks
    const confidence = this.calculateConfidence(leftHand, rightHand, pose);

    return {
      timestampMs,
      leftHand,
      rightHand,
      pose,
      confidence
    };
  }

  /**
   * Convert MediaPipe hand landmarks to our Vec3 format
   * MediaPipe provides 21 landmarks per hand
   */
  private convertHandLandmarks(landmarks: Array<{ x: number; y: number; z: number }>): HandLandmarks {
    // Ensure we have exactly 21 landmarks
    if (landmarks.length !== 21) {
      console.warn(`Expected 21 hand landmarks, got ${landmarks.length}`);
    }

    return landmarks.slice(0, 21).map(landmark => ({
      x: landmark.x,
      y: landmark.y,
      z: landmark.z,
      visibility: landmark.visibility ?? 1.0
    }));
  }

  /**
   * Convert MediaPipe pose landmarks to our Vec3 format
   * MediaPipe provides 33 pose landmarks
   */
  private convertPoseLandmarks(landmarks: Array<{ x: number; y: number; z: number }>): PoseLandmarks {
    // Ensure we have exactly 33 landmarks
    if (landmarks.length !== 33) {
      console.warn(`Expected 33 pose landmarks, got ${landmarks.length}`);
    }

    return landmarks.slice(0, 33).map(landmark => ({
      x: landmark.x,
      y: landmark.y,
      z: landmark.z,
      visibility: landmark.visibility ?? 1.0
    }));
  }

  /**
   * Calculate overall confidence based on detected landmarks
   */
  private calculateConfidence(
    leftHand: HandLandmarks | null,
    rightHand: HandLandmarks | null,
    pose: PoseLandmarks | null
  ): number {
    let detectedCount = 0;
    let totalCount = 3; // left hand, right hand, pose

    if (leftHand && leftHand.length > 0) detectedCount++;
    if (rightHand && rightHand.length > 0) detectedCount++;
    if (pose && pose.length > 0) detectedCount++;

    return detectedCount / totalCount;
  }

  /**
   * Check if hands are detected in the frame
   */
  hasHandsDetected(frame: LandmarkFrame): boolean {
    return frame.leftHand !== null || frame.rightHand !== null;
  }

  /**
   * Get the dominant hand (the one with more confident landmarks)
   */
  getDominantHand(frame: LandmarkFrame): 'left' | 'right' | null {
    if (!this.hasHandsDetected(frame)) {
      return null;
    }

    // For now, prefer right hand if both are detected
    // In a more sophisticated implementation, we could analyze landmark confidence
    if (frame.leftHand && frame.rightHand) {
      return 'right';
    } else if (frame.leftHand) {
      return 'left';
    } else if (frame.rightHand) {
      return 'right';
    }

    return null;
  }

  /**
   * Cleanup resources
   */
  dispose(): void {
    // MediaPipe HolisticLandmarker doesn't have a dispose method
    // Just clear our references
    this.landmarker = null;
    this.isInitialized = false;
  }

  /**
   * Get pipeline statistics
   */
  getStats(): {
    isInitialized: boolean;
    hasLandmarker: boolean;
  } {
    return {
      isInitialized: this.isInitialized,
      hasLandmarker: this.landmarker !== null
    };
  }
}
