// Avatar Renderer - Three.js WebGL Renderer with OffscreenCanvas Support
// LingoHands MVP - Handles 3D avatar rendering with performance optimizations

import * as THREE from "three";
import { AvatarModel } from "./AvatarModel";

export interface AvatarRendererOptions {
  canvas?: HTMLCanvasElement | OffscreenCanvas;
  width?: number;
  height?: number;
  antialias?: boolean;
  alpha?: boolean;
}

export class AvatarRenderer {
  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private canvas: HTMLCanvasElement | OffscreenCanvas | null = null;
  private isOffscreenCanvas = false;
  private animationId: number | null = null;
  private avatarModel: AvatarModel | null = null;
  private modelLoaded = false;

  constructor(options: AvatarRendererOptions = {}) {
    // Initialize scene
    this.scene = new THREE.Scene();

    // Set up dimensions
    const width = options.width || 640;
    const height = options.height || 480;

    // Set up camera
    this.camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    this.camera.position.set(0, 1.6, 2.5);
    this.camera.lookAt(0, 1.2, 0);

    // Feature detection for OffscreenCanvas
    this.detectOffscreenCanvasSupport(options.canvas);
  }

  /**
   * Detect OffscreenCanvas support and configure renderer accordingly
   */
  private detectOffscreenCanvasSupport(
    canvas?: HTMLCanvasElement | OffscreenCanvas,
  ): void {
    // Check if OffscreenCanvas is available
    this.isOffscreenCanvas =
      typeof OffscreenCanvas !== "undefined" &&
      canvas instanceof OffscreenCanvas;

    if (this.isOffscreenCanvas) {
      console.log(
        "AvatarRenderer: Using OffscreenCanvas for better performance",
      );
    } else {
      console.log(
        "AvatarRenderer: Using regular Canvas (OffscreenCanvas not supported)",
      );
    }
  }

  /**
   * Initialize WebGL renderer and scene for worker context with model loading
   */
  async initWorker(canvas: OffscreenCanvas, modelUrl?: string): Promise<void> {
    try {
      this.canvas = canvas;
      this.isOffscreenCanvas = true;

      // Initialize WebGL renderer
      this.renderer = new THREE.WebGLRenderer({
        canvas: canvas,
        alpha: true,
        antialias: true,
        preserveDrawingBuffer: true,
      });

      this.renderer.setSize(canvas.width, canvas.height);
      this.renderer.setPixelRatio(1);
      this.renderer.setClearColor(0x000000, 0);

      console.log(
        "AvatarRenderer: WebGL renderer initialized in worker context",
      );

      // Add basic lighting
      const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
      this.scene.add(ambientLight);

      const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
      directionalLight.position.set(1, 1, 0.5);
      this.scene.add(directionalLight);

      // Load avatar model in worker context
      await this.initializeAvatarModel(modelUrl);
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      const errorStack =
        error instanceof Error ? error.stack : "No stack available";
      console.error(
        "AvatarRenderer: Failed to initialize WebGL renderer in worker:",
        errorMessage,
        errorStack,
      );

      // Attempt to check if any context is available
      try {
        const gl2 = canvas.getContext("webgl2");
        const gl1 = canvas.getContext("webgl");
        console.log(
          "AvatarRenderer Diagnostic: webgl2 support:",
          !!gl2,
          "webgl support:",
          !!gl1,
        );
      } catch (diagError) {
        console.error(
          "AvatarRenderer Diagnostic: Failed to check WebGL support:",
          diagError,
        );
      }

      throw new Error(`WebGL initialization failed: ${errorMessage}`);
    }
  }

  /**
   * Initialize WebGL renderer and scene
   */
  async init(
    canvas: HTMLCanvasElement | OffscreenCanvas,
    modelUrl?: string,
  ): Promise<void> {
    this.canvas = canvas;
    this.detectOffscreenCanvasSupport(canvas);

    try {
      // Create WebGL renderer with appropriate settings
      this.renderer = new THREE.WebGLRenderer({
        canvas: canvas,
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
        failIfMajorPerformanceCaveat: false,
        precision: "mediump", // Added for better compatibility
      });

      // Optimize renderer settings
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      const width = canvas instanceof OffscreenCanvas ? canvas.width : 640;
      const height = canvas instanceof OffscreenCanvas ? canvas.height : 480;
      this.renderer.setSize(width, height);
      this.renderer.setClearColor(0x000000, 0); // Transparent background

      console.log("AvatarRenderer: WebGL renderer initialized successfully");

      // Add basic lighting
      const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
      this.scene.add(ambientLight);

      const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
      directionalLight.position.set(1, 1, 0.5);
      this.scene.add(directionalLight);

      // Initialize avatar model
      await this.initializeAvatarModel(modelUrl);
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      console.error(
        "AvatarRenderer: Failed to initialize WebGL renderer:",
        errorMessage,
      );
      throw new Error(`WebGL initialization failed: ${errorMessage}`);
    }
  }

  /**
   * Render a single frame
   */
  render(): ImageBitmap | null {
    if (!this.renderer || !this.canvas) {
      console.warn(
        "AvatarRenderer: Cannot render - renderer or canvas not available",
      );
      return null;
    }

    try {
      // Update avatar model animations
      if (this.avatarModel && this.modelLoaded) {
        this.avatarModel.update(0.016); // Assuming 60 FPS
      }

      this.renderer.render(this.scene, this.camera);

      // For OffscreenCanvas, return ImageBitmap for transfer
      if (this.isOffscreenCanvas) {
        return (this.canvas as OffscreenCanvas).transferToImageBitmap();
      } else {
        // For regular canvas, this would need to be async, but for now return null
        console.warn(
          "AvatarRenderer: Regular canvas ImageBitmap creation not implemented",
        );
        return null;
      }
    } catch (error) {
      console.error("AvatarRenderer: Failed to render frame:", error);
      return null;
    }
  }

  /**
   * Start animation loop
   */
  startAnimation(renderCallback: () => void): void {
    if (this.animationId) {
      cancelAnimationFrame(this.animationId);
    }

    const animate = () => {
      renderCallback();
      this.animationId = requestAnimationFrame(animate);
    };

    this.animationId = requestAnimationFrame(animate);
  }

  /**
   * Stop animation loop
   */
  stopAnimation(): void {
    if (this.animationId) {
      cancelAnimationFrame(this.animationId);
      this.animationId = null;
    }
  }

  /**
   * Check if OffscreenCanvas is being used
   */
  isUsingOffscreenCanvas(): boolean {
    return this.isOffscreenCanvas;
  }

  /**
   * Get renderer info for debugging
   */
  getRendererInfo(): {
    supportsOffscreenCanvas: boolean;
    webglSupported: boolean;
  } {
    return {
      supportsOffscreenCanvas: this.isOffscreenCanvas,
      webglSupported: this.renderer !== null,
    };
  }

  /**
   * Initialize avatar model
   */
  private async initializeAvatarModel(modelUrl?: string): Promise<void> {
    try {
      this.avatarModel = new AvatarModel();

      // Set up loading callbacks
      this.avatarModel.onLoad(() => {
        console.log("AvatarRenderer: Avatar model loaded successfully");
        this.modelLoaded = true;
      });

      this.avatarModel.onProgress((progress) => {
        console.log(
          `AvatarRenderer: Model loading ${progress.percentage.toFixed(1)}%`,
        );
      });

      this.avatarModel.onError((error) => {
        console.error("AvatarRenderer: Model loading failed:", error);
      });

      // Load the model - use the provided URL or fallback
      const modelPath = modelUrl || "/684c0f35-ba0b-48e0-ab19-db572ea748d3.glb";
      console.log("AvatarRenderer: Loading model from:", modelPath);

      const model = await this.avatarModel.loadModel(modelPath);
      this.scene.add(model);

      console.log("AvatarRenderer: Model added to scene");
    } catch (error) {
      console.error(
        "AvatarRenderer: Failed to initialize avatar model:",
        error,
      );
      // Continue without model - will show fallback
      this.modelLoaded = false;
    }
  }

  /**
   * Get the avatar model instance
   */
  getAvatarModel(): AvatarModel | null {
    return this.avatarModel;
  }

  /**
   * Dispose of resources
   */
  dispose(): void {
    this.stopAnimation();

    if (this.avatarModel) {
      this.avatarModel.dispose();
      this.avatarModel = null;
    }

    if (this.renderer) {
      this.renderer.dispose();
      this.renderer = null;
    }

    this.canvas = null;
    this.modelLoaded = false;
    console.log("AvatarRenderer: Disposed");
  }
}
