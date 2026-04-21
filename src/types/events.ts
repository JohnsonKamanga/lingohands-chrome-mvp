// Worker Message Types
// LingoHands MVP - Message protocol for inter-context communication

import { LandmarkFrame } from "./landmarks";

export interface MLConfig {
  enableLandmarks: boolean;
  enableSLR: boolean;
  enableSTT: boolean;
  confidenceThreshold: number;
  handDetectionConfidence: number;
  poseDetectionConfidence: number;
  wasmBaseUrl?: string;
}

export type ContentToML =
  | { type: 'FRAME'; bitmap: ImageBitmap }
  | { type: 'FEATURES'; features: Float32Array }
  | { type: 'PCM'; samples: Float32Array }
  | { type: 'ML_START'; config: MLConfig }
  | { type: 'ML_STOP' };

export type MLToContent =
  | {
      type: "SIGN_TOKEN";
      payload: { gloss: string; confidence: number; timestampMs: number };
    }
  | {
      type: "WORD_TOKEN";
      payload: { word: string; confidence: number; timestampMs: number };
    }
  | { type: "LANDMARK"; payload: LandmarkFrame }
  | { type: "ML_READY" }
  | { type: "ML_ERROR"; payload: string };

export type ContentToAvatar =
  | { type: "LANDMARK"; frame: LandmarkFrame }
  | { type: "GLOSS"; gloss: string }
  | { type: "AV_START" }
  | { type: "AV_STOP" };

export type AvatarToContent =
  | { type: "BONE_STATE"; bones: any; timestampMs: number }
  | { type: "AV_READY" };
