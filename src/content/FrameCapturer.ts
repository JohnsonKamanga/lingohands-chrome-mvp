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
  private captureLoop = (): void => {
    if (!this.isCapturing) {
      return;
    }

    const currentTime = performance.now();
    const deltaTime = currentTime - this.lastFrameTime;

    // Check if it's time to capture the next frame
    if (deltaTime >= this.frameInterval) {
      this.captureFrame(currentTime);
      this.lastFrameTime = currentTime - (deltaTime % this.frameInterval);
    }

    // Schedule next frame
    this.animationFrameId = requestAnimationFrame(this.captureLoop);
  };

  /**
   * Capture a single frame
   */
  private async captureFrame(timestamp: number): Promise<void> {
    if (!this.imageCapture || !this.isCapturing) {
      return;
    }

    try {
      // Capture frame as ImageBitmap
      const bitmap = await (this.imageCapture as any).grabFrame();
      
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

    } catch (error) {
      console.error('FrameCapturer: Failed to capture frame:', error);
      
      if (this.onErrorCallback) {
        this.onErrorCallback(error as Error);
      }
    }
  }

  /**
   * Fallback method using canvas for video elements without accessible stream
   */
  // @ts-ignore: Fallback method intentionally available but not directly used
  private async captureFrameWithCanvas(_timestamp: number): Promise<void> {
    if (!this.videoElement || !this.isCapturing) {
      return;
    }

    try {
      // Create canvas for frame extraction
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      
      if (!ctx) {
        throw new Error('Could not get canvas context');
      }

      // Set canvas dimensions to match video
      canvas.width = this.videoElement.videoWidth || 640;
      canvas.height = this.videoElement.videoHeight || 480;

      // Draw current video frame to canvas
      ctx.drawImage(this.videoElement, 0, 0, canvas.width, canvas.height);

      // Create ImageBitmap from canvas
      const bitmap = await createImageBitmap(canvas);

      // Transfer to ML Worker (zero-copy)
      if (this.mlWorkerPort) {
        this.mlWorkerPort.postMessage({
          type: 'FRAME',
          bitmap: bitmap,
          timestamp: _timestamp
        }, [bitmap]); // Transfer ownership for zero-copy
      }

      // Call callback if provided
      if (this.onFrameCallback) {
        this.onFrameCallback(bitmap, _timestamp);
      }

      // Clean up canvas
      canvas.remove();

    } catch (error) {
      console.error('FrameCapturer: Failed to capture frame with canvas:', error);
      
      if (this.onErrorCallback) {
        this.onErrorCallback(error as Error);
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
