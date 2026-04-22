import { HolisticLandmarker, FilesetResolver } from "@mediapipe/tasks-vision";
import { LandmarkFrame, LandmarkPoint } from "../types/landmarks";
import { modelStore } from "./ModelStore";

export class LandmarkPipeline {
  private landmarker: HolisticLandmarker | null = null;
  private isInitialized = false;

  async init(): Promise<void> {
    if (this.isInitialized) return;

    try {
      console.log("Initializing LandmarkPipeline...");

      // Use local WASM from extension
      const wasmPath = modelStore.getBaseUrl() + "wasm";
      console.log(`LandmarkPipeline: Using WASM from ${wasmPath}`);
      const vision = await FilesetResolver.forVisionTasks(wasmPath);

      // Load model from ModelStore
      const modelBuffer = await modelStore.get("mediapipe_holistic");

      this.landmarker = await HolisticLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetBuffer: new Uint8Array(modelBuffer),
          delegate: "CPU",
        },
        runningMode: "VIDEO",
        minPoseDetectionConfidence: 0.5,
        minHandLandmarksConfidence: 0.5,
        minFaceDetectionConfidence: 0.5,
      });

      this.isInitialized = true;
      console.log("LandmarkPipeline initialized successfully");
    } catch (error) {
      console.error("Failed to initialize LandmarkPipeline:", error);
      throw error;
    }
  }

  process(bitmap: ImageBitmap, timestampMs: number): LandmarkFrame {
    if (!this.landmarker || !this.isInitialized) {
      throw new Error("LandmarkPipeline not initialized");
    }

    const result = this.landmarker.detectForVideo(bitmap, timestampMs);

    return {
      timestampMs,
      leftHand: result.leftHandLandmarks
        ? this.normalize(result.leftHandLandmarks[0])
        : null,
      rightHand: result.rightHandLandmarks
        ? this.normalize(result.rightHandLandmarks[0])
        : null,
      pose: result.poseLandmarks
        ? this.normalize(result.poseLandmarks[0])
        : null,
      confidence: 1.0, // MediaPipe holistic doesn't provide a single confidence score for the frame
    };
  }

  private normalize(landmarks: any[]): LandmarkPoint[] {
    if (!landmarks) return [];
    return landmarks.map((lm: any) => ({
      x: lm.x,
      y: lm.y,
      z: lm.z,
      visibility: lm.visibility || 1.0,
    }));
  }

  dispose(): void {
    if (this.landmarker) {
      this.landmarker.close();
      this.landmarker = null;
    }
    this.isInitialized = false;
  }
}
