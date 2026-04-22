import { InferenceSession, Tensor } from "onnxruntime-web";
import { LandmarkFrame } from "../types/landmarks";
import { modelStore } from "./ModelStore";

export interface SignToken {
  gloss: string;
  confidence: number;
  timestampMs: number;
}

export class SLREngine {
  private session: InferenceSession | null = null;
  private labelMap: Record<number, string> = {};
  private isInitialized = false;
  private lastToken: SignToken | null = null;
  private lastSentTime = 0;

  async init(): Promise<void> {
    if (this.isInitialized) return;

    try {
      console.log("SLREngine: Initializing on-device ONNX inference...");

      // Load model and labels from ModelStore
      const modelBuffer = await modelStore.get("sign_classifier");
      const labelsBuffer = await modelStore.get("labels");

      // Parse labels JSON
      const labelsText = new TextDecoder().decode(labelsBuffer);
      this.labelMap = JSON.parse(labelsText);

      // Create ONNX session
      this.session = await InferenceSession.create(modelBuffer, {
        executionProviders: ["wasm"],
        graphOptimizationLevel: "all",
      });

      this.isInitialized = true;
      console.log("SLREngine: ONNX inference initialized successfully");
    } catch (error) {
      console.error("SLREngine: Failed to initialize on-device ML:", error);
      throw error;
    }
  }

  private extractKeypoints(frame: LandmarkFrame): number[] {
    const features: number[] = [];

    // 1. Pose (Indices 11 to 22: Shoulders, elbows, wrists, hands) -> 12 points * 4 = 48
    if (frame.pose && frame.pose.length >= 23) {
      for (let i = 11; i <= 22; i++) {
        const lm = frame.pose[i];
        features.push(lm.x, lm.y, lm.z, lm.visibility || 0);
      }
    } else {
      for (let i = 0; i < 48; i++) features.push(0.0);
    }

    // 2. Left Hand (21 points * 3 = 63)
    if (frame.leftHand && frame.leftHand.length === 21) {
      for (const lm of frame.leftHand) {
        features.push(lm.x, lm.y, lm.z);
      }
    } else {
      for (let i = 0; i < 63; i++) features.push(0.0);
    }

    // 3. Right Hand (21 points * 3 = 63)
    if (frame.rightHand && frame.rightHand.length === 21) {
      for (const lm of frame.rightHand) {
        features.push(lm.x, lm.y, lm.z);
      }
    } else {
      for (let i = 0; i < 63; i++) features.push(0.0);
    }

    return features; // Exactly 174
  }

  async push(frame: LandmarkFrame): Promise<SignToken | null> {
    if (!this.isInitialized || !this.session) {
      return null;
    }

    // Rate limit inference to ~10 FPS for performance
    const now = performance.now();
    if (now - this.lastSentTime < 100) {
      return null;
    }

    // Only process if body or hands are visible
    if (!frame.pose && !frame.leftHand && !frame.rightHand) {
      return null;
    }

    const features = this.extractKeypoints(frame);
    if (features.length === 174) {
      this.lastSentTime = now;

      try {
        // Prepare input tensor
        const inputTensor = new Tensor(
          "float32",
          new Float32Array(features),
          [1, 174],
        );

        // Run inference
        // Note: The input name 'float_input' matches export_to_onnx.py
        const feeds: Record<string, Tensor> = { float_input: inputTensor };
        const results = await this.session.run(feeds);

        // Output label is usually named 'output_label' by skl2onnx
        const outputLabel = results[Object.keys(results)[0]]; // Use first output if name is unknown
        const labelIndex = Number(
          (outputLabel.data as BigInt64Array | Int32Array | Float32Array)[0],
        );

        // Get probabilities if available (output_probability)
        let confidence = 1.0;
        if (results["output_probability"]) {
          const probs = results["output_probability"].data as Float32Array;
          confidence = probs[labelIndex];
        }

        const sign = this.labelMap[labelIndex];

        if (sign && sign !== "idle" && confidence > 0.65) {
          // Simple deduplication block
          if (
            this.lastToken &&
            this.lastToken.gloss === sign &&
            frame.timestampMs - this.lastToken.timestampMs < 1500
          ) {
            return null;
          }

          const token: SignToken = {
            gloss: sign,
            confidence: confidence,
            timestampMs: frame.timestampMs,
          };
          this.lastToken = token;
          return token;
        }
      } catch (error) {
        console.error("SLREngine: Inference error:", error);
      }
    }
    return null;
  }

  clear(): void {
    this.lastToken = null;
  }

  getStats(): any {
    return { isInitialized: this.isInitialized };
  }

  dispose(): void {
    this.session = null;
    this.isInitialized = false;
  }
}
