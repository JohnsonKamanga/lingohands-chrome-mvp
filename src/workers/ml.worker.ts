// ML Worker (Standard Worker)
// LingoHands MVP - Standard Worker entry point with message routing for ML pipelines

import { LandmarkPipeline } from "../ml/LandmarkPipeline";
import { SignClassifierClient } from "../ml/SignClassifierClient";
import { ContentToML, MLToContent, MLConfig } from "../types/events";
import { LandmarkFrame } from "../types/landmarks";

interface MLWorkerState {
  isRunning: boolean;
  landmarkPipeline: LandmarkPipeline | null;
  classifierClient: SignClassifierClient | null;
  avatarPort: MessagePort | null;
  contentPorts: Set<MessagePort>;
}

const state: MLWorkerState = {
  isRunning: false,
  landmarkPipeline: null,
  classifierClient: null,
  avatarPort: null,
  contentPorts: new Set(), // Kept for type compatibility but not used in standard worker
};

// Broadcast message to content script (Standard Worker uses self.postMessage)
function broadcastToContent(message: MLToContent): void {
  self.postMessage(message);
}

// Send message to avatar worker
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

// Handle ML_START message
async function handleMLStart(message: {
  type: "ML_START";
  payload: MLConfig;
}): Promise<void> {
  try {
    console.log("Initializing ML pipelines with config:", message.payload);

    // Initialize landmark pipeline
    state.landmarkPipeline = new LandmarkPipeline();
    await state.landmarkPipeline.init();

    // Initialize Python Bridge
    state.classifierClient = new SignClassifierClient(
      "ws://127.0.0.1:65432",
      (result) => {
        // Handle visual sign prediction (captured hand signs -> captions)
        if (result.confidence > 0.7) {
          broadcastToContent({
            type: "SIGN_TOKEN",
            payload: {
              gloss: result.sign,
              confidence: result.confidence,
              timestampMs: Date.now(),
            },
          });
        }
      },
      (word) => {
        // Handle voice trigger (audio heard by Python -> avatar animation)
        broadcastToContent({
          type: "WORD_TOKEN",
          payload: {
            word: word,
            confidence: 1.0,
            timestampMs: Date.now(),
          },
        });
        sendToAvatar({ type: "triggerSign", data: { sign: word } });
      },
    );

    state.isRunning = true;

    console.log("ML pipelines initialized successfully");
    broadcastToContent({ type: "ML_READY" });
  } catch (error) {
    console.error("Failed to initialize ML pipelines:", error);
    const errorMessage =
      error instanceof Error ? error.message : "Unknown error";
    broadcastToContent({ type: "ML_ERROR", payload: errorMessage });
  }
}

// Handle ML_STOP message
function handleMLStop(): void {
  console.log("Stopping ML pipelines");

  state.isRunning = false;
  state.landmarkPipeline = null;

  if (state.classifierClient) {
    state.classifierClient.dispose();
    state.classifierClient = null;
  }

  // Clear avatar port reference
  state.avatarPort = null;

  console.log("ML pipelines stopped");
}

// Handle FRAME message
async function handleFrame(message: {
  type: "FRAME";
  bitmap: ImageBitmap;
}): Promise<void> {
  if (!state.isRunning || !state.landmarkPipeline) {
    console.warn("Received FRAME but ML pipeline not initialized");
    return;
  }

  try {
    const startTime = performance.now();

    // Process frame through landmark pipeline
    const landmarkFrame = state.landmarkPipeline.process(
      message.bitmap,
      Date.now(),
    );

    const processingTime = performance.now() - startTime;

    if (processingTime > 30) {
      console.warn(
        `Landmark processing took ${processingTime.toFixed(2)}ms (target: <30ms)`,
      );
    }

    // Send landmark frame to content script
    broadcastToContent({ type: "LANDMARK", payload: landmarkFrame });

    // Forward to avatar worker if connected
    sendToAvatar({ type: "LANDMARK", frame: landmarkFrame });

    // Send to Python Bridge for sign classification
    if (state.classifierClient) {
      state.classifierClient.predict(landmarkFrame);
    }

    // Clean up bitmap
    message.bitmap.close();
  } catch (error) {
    console.error("Failed to process frame:", error);
    const errorMessage =
      error instanceof Error ? error.message : "Unknown error";
    broadcastToContent({ type: "ML_ERROR", payload: errorMessage });
  }
}

// Handle PCM message (placeholder for STT)
function handlePCM(message: { type: "PCM"; samples: Float32Array }): void {
  if (!state.isRunning) {
    console.warn("Received PCM but ML pipeline not initialized");
    return;
  }

  // TODO: Implement STT processing
  // For now, just log that we received PCM data
  console.log(`Received PCM samples: ${message.samples.length} samples`);
}

// Main message router
function handleMessage(event: MessageEvent<ContentToML>): void {
  const message = event.data;

  switch (message.type) {
    case "ML_START":
      handleMLStart(message).catch((error) => {
        console.error("ML_START handler failed:", error);
      });
      break;

    case "ML_STOP":
      handleMLStop();
      break;

    case "FRAME":
      handleFrame(message).catch((error) => {
        console.error("FRAME handler failed:", error);
      });
      break;

    case "PCM":
      handlePCM(message);
      break;

    default:
      console.warn("Unknown message type:", (message as any).type);
  }
}

// Set up regular Worker message handler
self.onmessage = (event: MessageEvent) => {
  handleMessage(event);
};

// Handle worker termination
self.addEventListener("close", () => {
  console.log("ML worker closing");
  handleMLStop();
});

console.log("LingoHands ML worker loaded and ready");
