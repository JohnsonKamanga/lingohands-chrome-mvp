/**
 * LingoHands ML Worker - Security & Compatibility Shims
 */
(function () {
  // 1. Trusted Types Bridge for Google Meet
  const tt = (self as any).trustedTypes;
  if (tt) {
    try {
      if (!tt.defaultPolicy) {
        tt.createPolicy("default", {
          createScriptURL: (url: string) => url,
          createHTML: (html: string) => html,
          createScript: (script: string) => script,
        });
      }
      // MediaPipe specifically looks for 'mediapipe' policy in some versions
      if (!tt.getAttribute("mediapipe")) {
        (self as any).mediapipePolicy = tt.createPolicy("mediapipe", {
          createScriptURL: (url: string) => url,
        });
      }
      console.log("ML Worker: Trusted Types policy established");
    } catch (e) {
      console.warn("ML Worker: Trusted Types shim failed", e);
    }
  }

  // 2. MediaPipe/Emscripten self.import shim
  // Some versions of MediaPipe generated code look for self.import in workers
  if (typeof (self as any).import === "undefined") {
    (self as any).import = (url: string) => {
      if (typeof importScripts === "function") {
        importScripts(url);
        return Promise.resolve({});
      }
      return Promise.reject(
        new Error("Neither import() nor importScripts() available"),
      );
    };
  }
})();

import { LandmarkPipeline } from "../ml/LandmarkPipeline";
import { SLREngine } from "../ml/SLREngine";
import { STTEngine } from "../ml/STTEngine";
import { ContentToML, MLToContent, MLConfig } from "../types/events";

interface MLWorkerState {
  isRunning: boolean;
  landmarkPipeline: LandmarkPipeline | null;
  slrEngine: SLREngine | null;
  sttEngine: STTEngine | null;
  avatarPort: MessagePort | null;
}

const state: MLWorkerState = {
  isRunning: false,
  landmarkPipeline: null,
  slrEngine: null,
  sttEngine: null,
  avatarPort: null,
};

function broadcastToContent(message: MLToContent): void {
  self.postMessage(message);
}

function sendToAvatar(message: any): void {
  if (state.avatarPort) {
    try {
      state.avatarPort.postMessage(message);
    } catch (error) {
      console.error("Failed to send message to avatar port:", error);
      state.avatarPort = null;
    }
  }
}

async function handleMLStart(message: {
  type: "ML_START";
  config: MLConfig;
}): Promise<void> {
  try {
    console.log("LingoHands ML Worker: Starting On-Device Pipeline");

    // Configure ModelStore base URL from config
    const wasmBaseUrl = (message.config as any).wasmBaseUrl;
    if (wasmBaseUrl) {
      const rootUrl =
        wasmBaseUrl.endsWith("/wasm") || wasmBaseUrl.endsWith("/wasm/")
          ? wasmBaseUrl.replace(/\/wasm\/?$/, "")
          : wasmBaseUrl;
      console.log(`ML Worker: Setting ModelStore base URL to ${rootUrl}`);
      const { modelStore } = await import("../ml/ModelStore");
      modelStore.setBaseUrl(rootUrl);
    }
    state.landmarkPipeline = new LandmarkPipeline();
    await state.landmarkPipeline.init();

    // Initialize SLR Engine
    state.slrEngine = new SLREngine();
    await state.slrEngine.init();

    // Initialize STT Engine
    state.sttEngine = new STTEngine();
    await state.sttEngine.init();

    state.isRunning = true;
    console.log("LingoHands ML Worker: All engines initialized");
    broadcastToContent({ type: "ML_READY" });
  } catch (error) {
    console.error("Failed to initialize ML Pipeline:", error);
    broadcastToContent({
      type: "ML_ERROR",
      message: `Initialization failed: ${error instanceof Error ? error.message : "Unknown error"}`,
    });
  }
}

function handleMLStop(): void {
  state.isRunning = false;

  if (state.landmarkPipeline) {
    state.landmarkPipeline.dispose();
    state.landmarkPipeline = null;
  }

  if (state.slrEngine) {
    state.slrEngine.dispose();
    state.slrEngine = null;
  }

  if (state.sttEngine) {
    state.sttEngine.dispose();
    state.sttEngine = null;
  }

  state.avatarPort = null;
  console.log("ML Worker stopped");
}

/**
 * Handles incoming video frames for landmark extraction and sign classification
 */
async function handleFrame(message: {
  type: "FRAME";
  bitmap: ImageBitmap;
}): Promise<void> {
  if (!state.isRunning || !state.landmarkPipeline || !state.slrEngine) {
    message.bitmap.close();
    return;
  }

  try {
    const timestamp = Date.now();

    // 1. Extract Landmarks
    const landmarks = state.landmarkPipeline.process(message.bitmap, timestamp);

    // 2. Broadcast landmarks for UI rendering and avatar
    broadcastToContent({ type: "LANDMARK", payload: landmarks });
    sendToAvatar({ type: "LANDMARK", frame: landmarks });

    // 3. Classify Sign
    const signToken = await state.slrEngine.push(landmarks);
    if (signToken) {
      broadcastToContent({
        type: "SIGN_TOKEN",
        payload: signToken,
      });
    }
  } catch (error) {
    console.error("ML Worker: Frame processing error:", error);
  } finally {
    message.bitmap.close();
  }
}

/**
 * Handles incoming audio samples for speech recognition
 */
async function handlePCM(message: {
  type: "PCM";
  samples: Float32Array;
}): Promise<void> {
  if (!state.isRunning || !state.sttEngine) return;

  try {
    const wordTokens = await state.sttEngine.feedPcm(message.samples);

    for (const token of wordTokens) {
      broadcastToContent({
        type: "WORD_TOKEN",
        payload: token as any,
      });

      // Trigger avatar animation for words heard via voice
      sendToAvatar({ type: "triggerSign", data: { sign: token.word } });
    }
  } catch (error) {
    console.error("ML Worker: STT processing error:", error);
  }
}

function handleMessage(event: MessageEvent<ContentToML>): void {
  const message = event.data;

  switch (message.type) {
    case "ML_START":
      handleMLStart(message).catch(console.error);
      break;
    case "ML_STOP":
      handleMLStop();
      break;
    case "FRAME":
      handleFrame(message).catch(console.error);
      break;
    case "PCM":
      handlePCM(message).catch(console.error);
      break;
    case "FEATURES":
      // Legacy/debug: ignore features when running on-device
      break;
  }
}

self.onmessage = handleMessage;

self.addEventListener("close", () => {
  handleMLStop();
});

console.log("LingoHands ML Worker: Running in On-Device Mode");
