// Avatar Renderer - Three.js WebGL Renderer with OffscreenCanvas Support
// LingoHands MVP - Handles 3D avatar rendering with performance optimizations

import * as THREE from 'three';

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

  constructor(options: AvatarRendererOptions = {}) {
    // Initialize scene
    this.scene = new THREE.Scene();
    
    // Set up camera
    const width = options.width || 640;
    const height = options.height || 480;
    this.camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    this.camera.position.set(0, 1.6, 2.5);
    this.camera.lookAt(0, 1.2, 0);

    // Feature detection for OffscreenCanvas
    this.detectOffscreenCanvasSupport(options.canvas);
  }

  /**
   * Detect OffscreenCanvas support and configure renderer accordingly
   */
  private detectOffscreenCanvasSupport(canvas?: HTMLCanvasElement | OffscreenCanvas): void {
    // Check if OffscreenCanvas is available
    this.isOffscreenCanvas = typeof OffscreenCanvas !== 'undefined' && 
                           canvas instanceof OffscreenCanvas;

    if (this.isOffscreenCanvas) {
      console.log('AvatarRenderer: Using OffscreenCanvas for better performance');
    } else {
      console.log('AvatarRenderer: Using regular Canvas (OffscreenCanvas not supported)');
    }
  }

  /**
   * Initialize renderer with appropriate canvas type
   */
  async init(canvas: HTMLCanvasElement | OffscreenCanvas): Promise<void> {
    this.canvas = canvas;
    this.detectOffscreenCanvasSupport(canvas);

    try {
      // Create WebGL renderer with appropriate settings
      this.renderer = new THREE.WebGLRenderer({
        canvas: canvas,
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
        failIfMajorPerformanceCaveat: false
      });

      // Optimize renderer settings
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.setSize(
        this.isOffscreenCanvas ? (canvas as OffscreenCanvas).width : 640,
        this.isOffscreenCanvas ? (canvas as OffscreenCanvas).height : 480
      );
      this.renderer.setClearColor(0x000000, 0); // Transparent background

      console.log('AvatarRenderer: WebGL renderer initialized successfully');
      
      // Add basic lighting
      const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
      this.scene.add(ambientLight);
      
      const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
      directionalLight.position.set(1, 1, 0.5);
      this.scene.add(directionalLight);

    } catch (error) {
      console.error('AvatarRenderer: Failed to initialize WebGL renderer:', error);
      throw new Error('WebGL not supported or initialization failed');
    }
  }

  /**
   * Render a single frame
   */
  render(): ImageBitmap | null {
    if (!this.renderer || !this.canvas) {
      return null;
    }

    try {
      this.renderer.render(this.scene, this.camera);
      
      // For OffscreenCanvas, return ImageBitmap for transfer
      if (this.isOffscreenCanvas) {
        return (this.canvas as OffscreenCanvas).transferToImageBitmap();
      } else {
        // For regular canvas, create ImageBitmap manually
        return Promise.resolve(createImageBitmap(this.canvas as HTMLCanvasElement));
      }
    } catch (error) {
      console.error('AvatarRenderer: Failed to render frame:', error);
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
    renderer: string | null;
  } {
    return {
      supportsOffscreenCanvas: this.isOffscreenCanvas,
      webglSupported: this.renderer !== null,
      renderer: this.renderer?.info.render?.renderer || null
    };
  }

  /**
   * Dispose of resources
   */
  dispose(): void {
    this.stopAnimation();
    
    if (this.renderer) {
      this.renderer.dispose();
      this.renderer = null;
    }
    
    this.canvas = null;
    console.log('AvatarRenderer: Disposed');
  }
}
