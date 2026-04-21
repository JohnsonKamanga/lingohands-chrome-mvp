// Content Script - Central Hub
// LingoHands MVP - Coordinates between Meet, ML Worker, UI overlays, and Avatar Worker

// IMMEDIATE DEBUGGING - Add this at the very top
console.log("=== LINGO HANDS CONTENT SCRIPT LOADING ===");
console.log("Current URL:", window.location.href);
console.log("Content script execution started at:", new Date().toISOString());

// Test immediate DOM manipulation
window.addEventListener("load", () => {
  console.log("Content Script: Window loaded, creating test element");
  const testDiv = document.createElement("div");
  testDiv.id = "content-script-test";
  testDiv.style.cssText = `
    position: fixed;
    top: 0;
    left: 0;
    width: 200px;
    height: 50px;
    background: lime;
    border: 2px solid black;
    z-index: 999999999;
    color: black;
    font-weight: bold;
    padding: 5px;
  `;
  testDiv.textContent = "CONTENT SCRIPT RUNNING";

  if (document.body) {
    document.body.appendChild(testDiv);
    console.log("Content Script: Test element added to page");
  } else {
    console.error("Content Script: No document.body available");
  }
});

// Also try immediately
if (
  document.readyState === "complete" ||
  document.readyState === "interactive"
) {
  console.log("Content Script: DOM already ready, creating immediate test");
  const immediateTest = document.createElement("div");
  immediateTest.id = "immediate-test";
  immediateTest.style.cssText = `
    position: fixed;
    top: 60px;
    left: 0;
    width: 200px;
    height: 30px;
    background: cyan;
    border: 2px solid black;
    z-index: 999999999;
    color: black;
    font-weight: bold;
    padding: 5px;
  `;
  immediateTest.textContent = "IMMEDIATE TEST";

  if (document.body) {
    document.body.appendChild(immediateTest);
    console.log("Content Script: Immediate test element added");
  }
}

// Create a visible debug indicator immediately
const debugIndicator = document.createElement("div");
debugIndicator.id = "lingohands-debug-indicator";
debugIndicator.style.cssText = `
  position: fixed;
  top: 10px;
  right: 10px;
  background: red;
  color: white;
  padding: 10px;
  border-radius: 5px;
  z-index: 999999;
  font-family: Arial;
  font-size: 14px;
  font-weight: bold;
`;
debugIndicator.textContent = "LingoHands Loading...";
document.body.appendChild(debugIndicator);

import { MeetObserver } from "./MeetObserver";
import { FrameCapturer } from "./FrameCapturer";
import { AudioCapturer } from "./AudioCapturer";
import * as React from "react";
import { createRoot } from "react-dom/client";
import { CaptionMount } from "../ui/overlay/CaptionMount";
import { useCaptionStore, SignToken, WordToken } from "../store/captionStore";
import { usePipelineStore } from "../store/pipelineStore";
import { TTSEngine } from "../ml/TTSEngine";
import MLWorker from "../workers/ml.worker.ts?worker&inline";

// Fix for ReferenceError: global is not defined (Vite/Mediapipe dependency)
(window as any).global = window;

class ContentScriptHub {
  private meetObserver!: MeetObserver;
  private frameCapturer!: FrameCapturer;
  private audioCapturer!: AudioCapturer;
  private mlWorker: Worker | null = null;
  private avatarWorker: Worker | null = null;
  private captionRoot: any = null;
  private isMLRunning = false;
  private shadowHost: HTMLElement | null = null;
  private ttsEngine!: TTSEngine;
  private pipelineStore = usePipelineStore.getState();
  private captionStore = useCaptionStore.getState();
  private avatarOverlay: HTMLElement | null = null;
  private avatarCanvas: HTMLCanvasElement | null = null;
  private avatarContext: CanvasRenderingContext2D | null = null;

  constructor() {
    console.log("LingoHands Content Script: Initializing hub");
    this.updateDebugIndicator("Initializing components...");

    // Initialize asynchronously
    this.initializeAsync();
  }

  private async initializeAsync(): Promise<void> {
    try {
      // Initialize components
      this.meetObserver = new MeetObserver();
      this.updateDebugIndicator("Components initialized...");

      this.frameCapturer = new FrameCapturer({ targetFPS: 30 });
      this.audioCapturer = new AudioCapturer({
        sampleRate: 16000,
        channelCount: 1,
        bufferSize: 4096,
      });

      // Initialize TTS Engine
      this.ttsEngine = new TTSEngine();
      this.updateDebugIndicator("TTS Engine initialized...");

      // Initialize ML Worker
      await this.initializeMLWorker();
      this.updateDebugIndicator("ML Worker initialized...");

      // Initialize Avatar Worker
      await this.initializeAvatarWorker();
      this.updateDebugIndicator("Avatar Worker initialized...");

      // Set up message routing
      this.setupMessageRouting();
      this.updateDebugIndicator("Message routing setup...");

      // Start Meet observation
      this.startMeetObservation();
      this.updateDebugIndicator("Meet observation started...");

      // Initialize TTS settings
      this.initializeTTSSettings();
      this.updateDebugIndicator("TTS settings initialized...");

      // Initialize avatar overlay
      this.initializeAvatarOverlay();
      this.updateDebugIndicator("Avatar overlay initialized...");

      // Initialize caption overlay
      this.initializeCaptionOverlay();
      this.updateDebugIndicator("Caption overlay initialized...");

      // Auto-start ML processing after a short delay
      setTimeout(() => {
        console.log("Content Script: Auto-starting ML processing");
        this.updateDebugIndicator("Starting ML processing...");
        this.startMLProcessing();

        // Add test token to verify caption display is working
        setTimeout(() => {
          console.log("Content Script: Injecting test caption token");
          this.updateDebugIndicator("Injecting test caption...");
          this.updateCaptionDisplay("TEST: Test Caption (95.0%)");
          this.updateDebugIndicator("Test caption injected!");
        }, 3000);
      }, 2000);

      this.updateDebugIndicator("LingoHands Ready!");
    } catch (error) {
      console.error("Content Script: Initialization failed:", error);
      this.updateDebugIndicator("INITIALIZATION ERROR: " + error);
    }
  }

  private updateDebugIndicator(text: string): void {
    const indicator = document.getElementById("lingohands-debug-indicator");
    if (indicator) {
      indicator.textContent = text;
      console.log("Debug indicator updated:", text);
    }
  }

  private async initializeTTSSettings(): Promise<void> {
    try {
      // await this.ttsEngine.init(); // Method doesn't exist - temporarily disabled
      // TTSEngine constructor handles its own internal async initialization for voices
      // No explicit .init() needed anymore

      // Load TTS settings from storage
      const result =
        (await (globalThis as any).chrome?.storage?.sync?.get([
          "ttsSettings",
        ])) || {};
      const ttsSettings = result.ttsSettings || {
        enabled: true,
        voiceUri: null,
        rate: 1.0,
        pitch: 1.0,
        volume: 0.8,
      };

      this.ttsEngine.updateSettings(ttsSettings);
      console.log(
        "Content Script: TTS Engine initialized with settings:",
        ttsSettings,
      );
    } catch (error) {
      console.error("Content Script: Failed to initialize TTS Engine:", error);
      this.pipelineStore.setError(`TTS Engine initialization failed: ${error}`);
    }
  }

  private async initializeMLWorker(): Promise<void> {
    try {
      this.mlWorker = new MLWorker();

      this.mlWorker.onmessage = (event: MessageEvent) => {
        this.handleMLWorkerMessage(event.data);
      };

      console.log(
        "Content Script: ML Worker initialized via Vite inline module",
      );
      this.pipelineStore.setStatus("idle");
    } catch (error) {
      console.error("Content Script: Failed to initialize ML Worker:", error);
      this.pipelineStore.setError(`ML Worker initialization failed: ${error}`);
      this.mlWorker = null;
    }
  }

  private async initializeAvatarWorker(): Promise<void> {
    try {
      // Use blob URL to bypass CSP restrictions
      let workerUrl: string;

      if ((globalThis as any).chrome?.runtime?.getURL) {
        const extensionUrl = (globalThis as any).chrome.runtime.getURL(
          "workers/avatar.worker.js",
        );
        const response = await fetch(extensionUrl);
        const workerCode = await response.text();
        const blob = new Blob([workerCode], { type: "application/javascript" });
        workerUrl = URL.createObjectURL(blob);
      } else {
        // Fallback for development
        workerUrl = "../workers/avatar.worker.js";
      }

      console.log("Content Script: Avatar worker URL:", workerUrl);

      this.avatarWorker = new Worker(workerUrl, {
        type: "module",
        name: "LingoHands-Avatar-Worker",
      });

      this.avatarWorker.onmessage = (event: MessageEvent) => {
        this.handleAvatarWorkerMessage(event.data);
      };

      // Initialize avatar worker with matching canvas dimensions and model URL
      const modelUrl = (globalThis as any).chrome?.runtime?.getURL(
        "684c0f35-ba0b-48e0-ab19-db572ea748d3.glb",
      );
      this.avatarWorker.postMessage({
        type: "init",
        data: {
          width: 256,
          height: 256,
          modelUrl: modelUrl,
        },
      });

      console.log("Content Script: Avatar Worker initialized successfully");

      // Add debug info
      console.log("Content Script: Avatar worker URL:", workerUrl);
      console.log(
        "Content Script: Avatar worker created:",
        !!this.avatarWorker,
      );
    } catch (error) {
      console.error(
        "Content Script: Failed to initialize Avatar Worker:",
        error,
      );
      console.error(
        "Content Script: Avatar worker error details:",
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  private setupMessageRouting(): void {
    if ((globalThis as any).chrome?.runtime?.onMessage) {
      (globalThis as any).chrome.runtime.onMessage.addListener(
        (message: any, _sender: any, sendResponse: any) => {
          this.handleBackgroundMessage(message);
          sendResponse({ success: true });
        },
      );
    }

    if (this.mlWorker) {
      this.mlWorker.onmessage = (event: MessageEvent) => {
        this.handleMLWorkerMessage(event.data);
      };
    }
  }

  private startMeetObservation(): void {
    this.meetObserver.start((video: HTMLVideoElement) => {
      this.handleVideoTileReady(video);
    });
  }

  private handleVideoTileReady(video: HTMLVideoElement): void {
    console.log("Content Script: Video tile ready, starting capture");

    this.frameCapturer.setVideoElement(video);
    if (this.mlWorker) {
      this.frameCapturer.setMLWorkerPort(this.mlWorker as any);
      this.audioCapturer.setMLWorkerPort(this.mlWorker as any);
    }

    this.startCapture();
    this.initializeCaptionOverlay();
  }

  private startCapture(): void {
    if (this.isMLRunning) {
      this.frameCapturer.start();
      this.audioCapturer.start().catch((error) => {
        console.error("Content Script: Failed to start audio capture:", error);
      });
    } else {
      console.log("Content Script: ML not running, capture paused");
    }
  }

  private stopCapture(): void {
    this.frameCapturer.stop();
    this.audioCapturer.stop();
    console.log("Content Script: Capture stopped");
  }

  private initializeCaptionOverlay(): void {
    if (document.getElementById("lingohands-caption-host")) return;

    this.shadowHost = document.createElement("div");
    this.shadowHost.id = "lingohands-caption-host";

    // Position the host to cover the whole screen, but pass clicks through
    Object.assign(this.shadowHost.style, {
      position: "fixed",
      top: "0",
      left: "0",
      width: "100vw",
      height: "100vh",
      pointerEvents: "none",
      zIndex: "2147483647",
    });

    const shadowRoot = this.shadowHost.attachShadow({ mode: "open" });
    const container = document.createElement("div");
    container.id = "lingohands-caption-container";

    // Ensure container is also full-screen
    Object.assign(container.style, {
      width: "100%",
      height: "100%",
      position: "relative",
    });

    shadowRoot.appendChild(container);

    this.captionRoot = createRoot(container);
    this.captionRoot.render(React.createElement(CaptionMount));

    // Inject any required global styles into the shadow root if needed
    // For now, we rely on inline styles in the components

    document.body.appendChild(this.shadowHost);
    console.log("Content Script: Caption overlay shadow host appended to body");

    // Safety check: verify visibility
    const checkVisibility = () => {
      const rect = this.shadowHost?.getBoundingClientRect();
      console.log("Content Script: Host visible rect:", rect);
    };
    setTimeout(checkVisibility, 1000);
  }

  private initializeAvatarOverlay(): void {
    if (document.getElementById("lingohands-avatar-host")) return;

    this.avatarOverlay = document.createElement("div");
    this.avatarOverlay.id = "lingohands-avatar-host";

    // Position the avatar overlay
    Object.assign(this.avatarOverlay.style, {
      position: "fixed",
      top: "50px",
      right: "50px",
      width: "200px",
      height: "300px",
      backgroundColor: "rgba(0, 0, 0, 0.5)",
      borderRadius: "10px",
      border: "2px solid white",
      zIndex: "2147483647",
      overflow: "hidden",
      pointerEvents: "auto", // Allow moving if we add that later
    });

    const canvasContainer = document.createElement("div");
    Object.assign(canvasContainer.style, {
      width: "100%",
      height: "100%",
      position: "relative",
    });

    this.avatarCanvas = document.createElement("canvas");
    this.avatarCanvas.id = "lingohands-avatar-canvas";
    this.avatarCanvas.width = 256;
    this.avatarCanvas.height = 256;
    Object.assign(this.avatarCanvas.style, {
      width: "100%",
      height: "100%",
      display: "block",
    });

    this.avatarContext = this.avatarCanvas.getContext("2d");

    const loadingText = document.createElement("div");
    loadingText.id = "avatar-loading-text";
    loadingText.textContent = "Avatar Loading...";
    Object.assign(loadingText.style, {
      position: "absolute",
      top: "50%",
      left: "50%",
      transform: "translate(-50%, -50%)",
      color: "white",
      fontFamily: "Arial, sans-serif",
      fontSize: "14px",
      textAlign: "center",
    });

    canvasContainer.appendChild(this.avatarCanvas);
    canvasContainer.appendChild(loadingText);
    this.avatarOverlay.appendChild(canvasContainer);

    document.body.appendChild(this.avatarOverlay);
    console.log("Content Script: Avatar overlay appended to body");
  }

  private handleMLWorkerMessage(data: any): void {
    console.log("Content Script: Received from ML Worker:", data.type);

    switch (data.type) {
      case "SIGN_TOKEN":
        // SLR Path: FrameCapturer -> ML Worker (FRAME) -> LandmarkPipeline -> SLREngine -> SIGN_TOKEN -> captionStore -> CaptionOverlay
        this.handleSignToken(data.payload);
        break;
      case "WORD_TOKEN":
        // STT Path: AudioCapturer -> ML Worker (PCM) -> STTEngine -> WORD_TOKEN -> captionStore -> CaptionOverlay + TTSEngine (if enabled)
        this.handleWordToken(data.payload);
        break;
      case "LANDMARK":
        // Avatar Stub Path: LandmarkFrame forwarded to AvatarWorker. BONE_STATE responses logged to console with TODO comment for avatar developer
        this.handleLandmark(data.payload);
        break;
      case "ML_ERROR":
        // Error handling: Any ML_ERROR surfaces in pipelineStore and shows a toast in CaptionOverlay
        this.handleMLError(data.payload);
        break;
      case "ML_READY":
        this.pipelineStore.setStatus("idle");
        console.log("Content Script: ML Worker ready");
        break;
      case "BONE_STATE":
        // Avatar stub response - log with TODO comment for avatar developer
        this.handleBoneState(data.payload);
        break;
    }
  }

  private handleBackgroundMessage(message: any): void {
    console.log("Content Script: Received from background:", message.type);

    switch (message.type) {
      case "ML_START":
        this.startMLProcessing();
        break;
      case "ML_STOP":
        this.stopMLProcessing();
        break;
      case "TAB_ACTIVATED":
        this.handleTabActivation(message.payload);
        break;
    }
  }

  private startMLProcessing(): void {
    if (this.isMLRunning) return;

    this.isMLRunning = true;
    this.startCapture();

    if (this.mlWorker) {
      this.mlWorker.postMessage({
        type: "ML_START",
        timestamp: performance.now(),
      });
    }

    console.log("Content Script: ML processing started");
  }

  private stopMLProcessing(): void {
    if (!this.isMLRunning) return;

    this.isMLRunning = false;
    this.stopCapture();

    if (this.mlWorker) {
      this.mlWorker.postMessage({
        type: "ML_STOP",
        timestamp: performance.now(),
      });
    }

    console.log("Content Script: ML processing stopped");
  }

  private handleSignToken(payload: SignToken): void {
    console.log("Content Script: SLR Path - Received SIGN_TOKEN:", payload);

    // Update caption display directly
    this.updateCaptionDisplay(
      `SIGN: ${payload.gloss} (${(payload.confidence * 100).toFixed(1)}%)`,
    );

    // Add to caption store (for React when it's working)
    this.captionStore.pushToken(payload);

    // SLR Path continues to TTS if enabled (so the deaf user's signs are spoken aloud)
    const ttsSettings = this.ttsEngine.getSettings();
    if (ttsSettings.enabled) {
      console.log(`SLR Pipeline continuing to TTS: "${payload.gloss}"`);
      this.ttsEngine.speak(payload.gloss);
    }

    // Log SLR pipeline completion
    console.log(
      `SLR Pipeline Complete: ${payload.gloss} (${(payload.confidence * 100).toFixed(1)}% confidence)`,
    );
  }

  private handleWordToken(payload: WordToken): void {
    console.log("Content Script: STT Path - Received WORD_TOKEN:", payload);

    // Add to caption store (This will automatically trigger the AvatarOverlay if it matches a sign!)
    this.captionStore.pushToken({
      gloss: payload.word,
      confidence: payload.confidence,
      timestampMs: payload.timestampMs,
    });

    // Log STT pipeline completion
    console.log(
      `STT Pipeline Complete: ${payload.word} (${(payload.confidence * 100).toFixed(1)}% confidence)`,
    );
  }

  private updateCaptionDisplay(text: string): void {
    const captionText = document.getElementById("caption-text");
    if (captionText) {
      captionText.textContent = text;
      console.log("Content Script: Updated caption display:", text);
    } else {
      console.warn("Content Script: Caption text element not found");
    }
  }

  private handleLandmark(payload: any): void {
    console.log("Content Script: Avatar Path - Received LANDMARK:", payload);

    // Forward LandmarkFrame to AvatarWorker for avatar animation
    this.forwardToAvatarWorker("LANDMARK", payload);
  }

  private handleBoneState(payload: any): void {
    console.log("Content Script: Avatar Path - Received BONE_STATE:", payload);
    // Bone state processing for avatar rendering
  }

  private handleAvatarWorkerMessage(data: any): void {
    console.log(
      "Content Script: Received from Avatar Worker:",
      data.type,
      data,
    );

    switch (data.type) {
      case "renderResult":
        if (data.error) {
          console.error("Avatar Worker Error:", data.error);
          this.updateAvatarLoadingText(`Error: ${data.error}`);
        } else if (data.imageData && this.avatarCanvas && this.avatarContext) {
          console.log(
            "Avatar Worker: Render frame received, displaying in overlay",
          );
          this.displayAvatarFrame(data.imageData);
        } else {
          console.log(
            "Avatar Worker: Render result received but no image data",
          );
          this.updateAvatarLoadingText("Avatar Ready (No Frame)");
        }
        break;
      default:
        console.warn(
          "Content Script: Unknown avatar worker message:",
          data.type,
        );
    }
  }

  private handleMLError(error: any): void {
    console.error("Content Script: ML Error:", error);

    // Error handling: Any ML_ERROR surfaces in pipelineStore and shows a toast in CaptionOverlay
    const errorMessage =
      typeof error === "string" ? error : error?.message || "Unknown ML error";
    this.pipelineStore.setError(errorMessage);

    // Show error toast (this would be handled by CaptionOverlay component)
    console.log(
      "Error toast should be displayed in CaptionOverlay:",
      errorMessage,
    );
  }

  // private forwardToCaptionStore(type: string, payload: any): void {
  //   console.log(`Content Script: Forwarding ${type} to caption store:`, payload);
  //   if (type === 'SIGN_TOKEN') {
  //     this.handleSignToken(payload);
  //   } else if (type === 'WORD_TOKEN') {
  //     this.handleWordToken(payload);
  //   }
  // }

  private forwardToAvatarWorker(type: string, payload: any): void {
    if (this.avatarWorker) {
      console.log(
        "Content Script: Forwarding to avatar worker:",
        type,
        payload,
      );
      this.avatarWorker.postMessage({
        type: type === "LANDMARK" ? "updateLandmarks" : type,
        data: payload,
      });
    } else {
      console.warn(
        "Content Script: Avatar worker not available, cannot forward:",
        type,
      );
    }
  }

  private displayAvatarFrame(imageBitmap: ImageBitmap): void {
    if (!this.avatarCanvas || !this.avatarContext) {
      console.warn("Avatar overlay not initialized, cannot display frame");
      return;
    }

    try {
      // Clear previous frame
      this.avatarContext.clearRect(
        0,
        0,
        this.avatarCanvas.width,
        this.avatarCanvas.height,
      );

      // Draw the new frame
      this.avatarContext.drawImage(
        imageBitmap,
        0,
        0,
        this.avatarCanvas.width,
        this.avatarCanvas.height,
      );

      // Update loading text to show success
      this.updateAvatarLoadingText("Avatar Rendering!");

      console.log("Avatar frame displayed in overlay");
    } catch (error) {
      console.error("Failed to display avatar frame:", error);
      this.updateAvatarLoadingText(`Render Error: ${error}`);
    }
  }

  private updateAvatarLoadingText(text: string): void {
    const loadingText = document.getElementById("avatar-loading-text");
    if (loadingText) {
      loadingText.textContent = text;
      console.log("Avatar loading text updated:", text);
    }
  }

  private handleTabActivation(payload: any): void {
    console.log("Content Script: Tab activated:", payload);

    if (payload.isActive && payload.url?.includes("meet.google.com")) {
      if (this.isMLRunning) {
        this.stopMLProcessing();
        setTimeout(() => this.startMLProcessing(), 100);
      }
    }
  }

  public dispose(): void {
    console.log("Content Script: Disposing hub");

    this.meetObserver.stop();
    this.frameCapturer.dispose();
    this.audioCapturer.dispose();
    this.ttsEngine.dispose();

    if (this.mlWorker) {
      this.mlWorker.terminate();
      this.mlWorker = null;
    }

    if (this.avatarWorker) {
      this.avatarWorker.terminate();
    }

    if (this.captionRoot) {
      this.captionRoot.unmount();
    }

    if (this.shadowHost) {
      this.shadowHost.remove();
    }

    if (this.avatarOverlay) {
      this.avatarOverlay.remove();
    }

    // Reset pipeline state
    this.pipelineStore.resetPipeline();

    console.log("Content Script: Hub disposed");
  }
}

const contentHub = new ContentScriptHub();
window.addEventListener("beforeunload", () => {
  contentHub.dispose();
});

(globalThis as any).lingohandsContentHub = contentHub;
