// Frame Capturer for Google Meet Video
// LingoHands MVP - Capture video frames at 30fps using ImageCapture API

export interface FrameCapturerOptions {
  targetFPS?: number;
  onFrame?: (bitmap: ImageBitmap, timestamp: number) => void;
  onError?: (error: Error) => void;
}

export class FrameCapturer {
  private videoElement: HTMLVideoElement | null = null;
  private imageCapture: ImageCapture | null = null;
  private animationFrameId: number | null = null;
  private isCapturing = false;
  private targetFPS: number;
  private frameInterval: number;
  private lastFrameTime = 0;
  private onFrameCallback: ((bitmap: ImageBitmap, timestamp: number) => void) | null = null;
  private onErrorCallback: ((error: Error) => void) | null = null;
  
  // Stub ML Worker port (will be replaced with actual worker)
  private mlWorkerPort: MessagePort | null = null;

  constructor(options: FrameCapturerOptions = {}) {
    this.targetFPS = options.targetFPS || 30;
    this.frameInterval = 1000 / this.targetFPS;
    this.onFrameCallback = options.onFrame || null;
    this.onErrorCallback = options.onError || null;
  }

  /**
   * Set the video element to capture from
   */
  public setVideoElement(video: HTMLVideoElement): void {
    this.stop(); // Stop current capture if running
    this.videoElement = video;
    this.initializeImageCapture();
  }

  /**
   * Set the ML Worker port for frame transfer
   */
  public setMLWorkerPort(port: MessagePort): void {
    this.mlWorkerPort = port;
  }

  /**
   * Initialize ImageCapture from video stream
   */
  private async initializeImageCapture(): Promise<void> {
    if (!this.videoElement) {
      throw new Error('Video element not set');
    }

    try {
      // Get the video stream from the video element
      const stream = this.getVideoStream();
      if (!stream) {
        throw new Error('No video stream available');
      }

      // Get the video track
      const videoTrack = stream.getVideoTracks()[0];
      if (!videoTrack) {
        throw new Error('No video track found');
      }

      // Create ImageCapture instance
      this.imageCapture = new ImageCapture(videoTrack);
      console.log('FrameCapturer: ImageCapture initialized');
    } catch (error) {
      console.error('FrameCapturer: Failed to initialize ImageCapture:', error);
      throw error;
    }
  }

  /**
   * Get the video stream from the video element
   */
  private getVideoStream(): MediaStream | null {
    if (!this.videoElement) return null;

    // Try to get stream from video element's srcObject
    if (this.videoElement.srcObject instanceof MediaStream) {
      return this.videoElement.srcObject;
    }

    // If no stream in srcObject, we need to capture from the video element directly
    // This is a fallback for cases where the video element doesn't expose its stream
    return null;
  }

  /**
   * Start capturing frames at target FPS
   */
  public async start(): Promise<void> {
    if (this.isCapturing) {
      console.warn('FrameCapturer: Already capturing');
      return;
    }

    if (!this.videoElement) {
      throw new Error('Video element not set');
    }

    if (!this.imageCapture) {
      await this.initializeImageCapture();
    }

    this.isCapturing = true;
    this.lastFrameTime = performance.now();
    
    console.log(`FrameCapturer: Starting capture at ${this.targetFPS} FPS`);
    
    // Start the capture loop
    this.captureLoop();
  }

  /**
   * Stop capturing frames and clean up resources
   */
  public stop(): void {
    if (!this.isCapturing) {
      return;
    }

    this.isCapturing = false;

    if (this.animationFrameId) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }

    console.log('FrameCapturer: Stopped capture');
  }

  /**
   * Main capture loop using requestAnimationFrame
   */
  private captureLoop = async (): Promise<void> => {
    if (!this.isCapturing) {
      return;
    }

    const currentTime = performance.now();
    const deltaTime = currentTime - this.lastFrameTime;

    // Check if it's time to capture the next frame
    if (deltaTime >= this.frameInterval) {
      await this.captureFrame(currentTime);
      this.lastFrameTime = currentTime - (deltaTime % this.frameInterval);
    }

    // Schedule next frame
    this.animationFrameId = requestAnimationFrame(() => this.captureLoop());
  };

  /**
   * Capture a single frame using the most reliable method (Canvas)
   */
  private async captureFrame(timestamp: number): Promise<void> {
    if (!this.videoElement || !this.isCapturing) {
      return;
    }

    // Validate video element state and dimensions
    if (this.videoElement.readyState < 2 || this.videoElement.videoWidth === 0) {
      // Still waiting for video data, skip frame
      return;
    }

    try {
      // Use Canvas-based capture as it is the most robust across different browser environments
      // We create a single canvas and reuse it if possible, but for MVP a new one is fine
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d', { alpha: false });
      
      if (!ctx) {
        throw new Error('Could not get canvas context');
      }

      canvas.width = this.videoElement.videoWidth;
      canvas.height = this.videoElement.videoHeight;

      // Draw video frame to canvas
      ctx.drawImage(this.videoElement, 0, 0, canvas.width, canvas.height);

      // Create ImageBitmap from canvas
      const bitmap = await createImageBitmap(canvas);

      // Transfer to ML Worker (zero-copy)
      if (this.mlWorkerPort) {
        this.mlWorkerPort.postMessage({
          type: 'FRAME',
          bitmap: bitmap,
          timestamp: timestamp
        }, [bitmap]); // Transfer ownership for zero-copy
      }

      // Call callback if provided
      if (this.onFrameCallback) {
        this.onFrameCallback(bitmap, timestamp);
      }

      // Clean up
      canvas.remove();

    } catch (error) {
      // Ensure we don't log 'undefined' if error is not an object
      const errorMsg = error instanceof Error ? error.message : String(error || 'Unknown capture error');
      console.error(`FrameCapturer: Failed to capture frame: ${errorMsg}`);
      
      if (this.onErrorCallback) {
        this.onErrorCallback(new Error(errorMsg));
      }
    }
  }



  /**
   * Get current capture status
   */
  public getCaptureStatus(): {
    isCapturing: boolean;
    targetFPS: number;
    hasVideoElement: boolean;
    hasImageCapture: boolean;
  } {
    return {
      isCapturing: this.isCapturing,
      targetFPS: this.targetFPS,
      hasVideoElement: !!this.videoElement,
      hasImageCapture: !!this.imageCapture
    };
  }

  /**
   * Update target FPS
   */
  public setTargetFPS(fps: number): void {
    this.targetFPS = Math.max(1, Math.min(60, fps)); // Clamp between 1-60 FPS
    this.frameInterval = 1000 / this.targetFPS;
    console.log(`FrameCapturer: Target FPS updated to ${this.targetFPS}`);
  }

  /**
   * Set options for the capturer
   */
  public setOptions(options: FrameCapturerOptions): void {
    if (options.targetFPS !== undefined) {
      this.setTargetFPS(options.targetFPS);
    }
    if (options.onFrame !== undefined) {
      this.onFrameCallback = options.onFrame;
    }
    if (options.onError !== undefined) {
      this.onErrorCallback = options.onError;
    }
  }

  /**
   * Clean up all resources
   */
  public dispose(): void {
    this.stop();
    this.videoElement = null;
    this.imageCapture = null;
    this.mlWorkerPort = null;
    this.onFrameCallback = null;
    this.onErrorCallback = null;
    console.log('FrameCapturer: Disposed');
  }
}
