// Avatar Worker (Dedicated Worker)
// LingoHands MVP - Handles avatar rendering and animation in dedicated thread

import { AvatarRenderer } from "../avatar/AvatarRenderer";
import { LandmarkFrame } from "../types/landmarks";

interface AvatarWorkerMessage {
  type: "init" | "render" | "updateLandmarks" | "triggerSign" | "dispose";
  data?: any;
}

interface RenderResult {
  type: "renderResult";
  imageData?: ImageBitmap;
  error?: string;
}

let avatarRenderer: AvatarRenderer | null = null;
let offscreenCanvas: OffscreenCanvas | null = null;
let animationId: number | null = null;

// Initialize avatar worker
self.addEventListener(
  "message",
  async (event: MessageEvent<AvatarWorkerMessage>) => {
    const { type, data } = event.data;

    try {
      switch (type) {
        case "init":
          await handleInit(data);
          break;

        case "render":
          await handleRender();
          break;

        case "updateLandmarks":
          handleUpdateLandmarks(data);
          break;

        case "triggerSign":
          handleTriggerSign(data);
          break;

        case "dispose":
          handleDispose();
          break;

        default:
          console.warn("Avatar worker: Unknown message type:", type);
      }
    } catch (error) {
      console.error("Avatar worker: Error handling message:", error);
      postMessage({
        type: "renderResult",
        error: error instanceof Error ? error.message : "Unknown error",
      } as RenderResult);
    }
  },
);

/**
 * Initialize avatar renderer
 */
async function handleInit(data: {
  width?: number;
  height?: number;
  modelUrl?: string;
}): Promise<void> {
  try {
    console.log("Avatar worker: Starting initialization with data:", data);

    // Create offscreen canvas for rendering
    offscreenCanvas = new OffscreenCanvas(
      data?.width || 256,
      data?.height || 256,
    );

    console.log(
      "Avatar worker: OffscreenCanvas created:",
      offscreenCanvas.width,
      "x",
      offscreenCanvas.height,
    );

    // Initialize avatar renderer with full model loading
    avatarRenderer = new AvatarRenderer({
      width: data?.width || 256,
      height: data?.height || 256,
    });

    console.log("Avatar worker: AvatarRenderer created");

    // Initialize with offscreen canvas and load model
    await avatarRenderer.initWorker(offscreenCanvas, data?.modelUrl);

    console.log("Avatar worker: AvatarRenderer initialized");

    // Start animation loop after initialization
    startAnimationLoop();

    console.log("Avatar worker: Animation loop started");
    console.log("Avatar worker: Initialized successfully");

    postMessage({ type: "renderResult" } as RenderResult);
  } catch (error) {
    console.error("Avatar worker: Initialization failed:", error);
    console.error(
      "Avatar worker: Error stack:",
      error instanceof Error ? error.stack : String(error),
    );
    postMessage({
      type: "renderResult",
      error:
        error instanceof Error ? error.message : "Unknown initialization error",
    } as RenderResult);
  }
}

/**
 * Render a single frame
 */
async function handleRender(): Promise<void> {
  if (!avatarRenderer || !offscreenCanvas) {
    console.warn("Avatar worker: Cannot render - not initialized");
    return;
  }

  try {
    const imageBitmap = avatarRenderer.render();

    if (imageBitmap) {
      postMessage(
        {
          type: "renderResult",
          imageData: imageBitmap,
        } as RenderResult,
        { transfer: [imageBitmap] },
      );
    } else {
      console.warn("Avatar worker: Render returned null");
    }
  } catch (error) {
    console.error("Avatar worker: Render failed:", error);
    postMessage({
      type: "renderResult",
      error: error instanceof Error ? error.message : "Render failed",
    } as RenderResult);
  }
}

/**
 * Update avatar with new landmark data
 */
function handleUpdateLandmarks(landmarkFrame: LandmarkFrame): void {
  if (!avatarRenderer) {
    console.warn(
      "Avatar worker: Cannot update landmarks - renderer not initialized",
    );
    return;
  }

  try {
    // Get avatar model and process landmarks
    const avatarModel = avatarRenderer.getAvatarModel();
    if (avatarModel) {
      avatarModel.processLandmarks(landmarkFrame);
    }
  } catch (error) {
    console.error("Avatar worker: Failed to update landmarks:", error);
  }
}

/**
 * Trigger a specific sign animation
 */
function handleTriggerSign(data: { sign: string }): void {
  if (!avatarRenderer) return;
  const avatarModel = avatarRenderer.getAvatarModel();
  if (avatarModel) {
    avatarModel.triggerSign(data.sign);
  }
}

/**
 * Start animation loop
 */
function startAnimationLoop(): void {
  if (animationId) {
    cancelAnimationFrame(animationId);
  }

  const animate = async () => {
    try {
      await handleRender();
      animationId = requestAnimationFrame(animate);
    } catch (error) {
      console.error("Avatar worker: Animation frame error:", error);
    }
  };

  animationId = requestAnimationFrame(animate);
}

/**
 * Stop animation loop
 */
function stopAnimationLoop(): void {
  if (animationId) {
    cancelAnimationFrame(animationId);
    animationId = null;
  }
}

/**
 * Dispose of avatar worker resources
 */
function handleDispose(): void {
  stopAnimationLoop();

  if (avatarRenderer) {
    avatarRenderer.dispose();
    avatarRenderer = null;
  }

  if (offscreenCanvas) {
    offscreenCanvas = null;
  }

  console.log("Avatar worker: Disposed");
}

// Handle worker termination
self.addEventListener("close", () => {
  handleDispose();
});

console.log("LingoHands avatar worker loaded");
