// FrameCapturer Unit Tests
// LingoHands MVP - Test video frame capture at 30fps

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { FrameCapturer } from '../../content/FrameCapturer';

// Mock chrome runtime API
global.chrome = {
  runtime: {
    getURL: vi.fn((path: string) => `chrome-extension://test/${path}`)
  }
} as any;

// Mock ImageCapture API
class MockImageCapture {
  constructor(_videoTrack: MediaStreamTrack) {}
  
  async grabFrame(): Promise<ImageBitmap> {
    // Mock ImageBitmap
    const canvas = new OffscreenCanvas(640, 480);
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = 'black';
      ctx.fillRect(0, 0, 640, 480);
    }
    return canvas.transferToImageBitmap();
  }
}

// Mock MediaStream and MediaStreamTrack
class MockMediaStreamTrack implements MediaStreamTrack {
  kind = 'video';
  id = 'mock-video-track';
  enabled = true;
  muted = false;
  readyState = 'live' as MediaStreamTrackState;
  contentHint = '' as any;
  label = '';
  onended: ((this: MediaStreamTrack, ev: Event) => any) | null = null;
  onmute: ((this: MediaStreamTrack, ev: Event) => any) | null = null;
  onunmute: ((this: MediaStreamTrack, ev: Event) => any) | null = null;
  
  stop() {}
  getCapabilities(): MediaTrackCapabilities {
    return {} as MediaTrackCapabilities;
  }
  getConstraints(): MediaTrackConstraints {
    return {} as MediaTrackConstraints;
  }
  getSettings(): MediaTrackSettings {
    return {} as MediaTrackSettings;
  }
  applyConstraints(): Promise<void> {
    return Promise.resolve();
  }
  clone(): MediaStreamTrack {
    return new MockMediaStreamTrack();
  }
  addEventListener() {}
  removeEventListener() {}
  dispatchEvent() { return true; }
}

class MockMediaStream implements MediaStream {
  active = true;
  id = 'mock-stream';
  onaddtrack: ((this: MediaStream, ev: MediaStreamTrackEvent) => any) | null = null;
  onremovetrack: ((this: MediaStream, ev: MediaStreamTrackEvent) => any) | null = null;
  
  constructor() {}
  
  getAudioTracks(): MediaStreamTrack[] {
    return [];
  }
  
  getVideoTracks(): MediaStreamTrack[] {
    return [new MockMediaStreamTrack()];
  }
  
  getTracks(): MediaStreamTrack[] {
    return [new MockMediaStreamTrack()];
  }
  
  addTrack() {}
  removeTrack() {}
  getTrackById(): MediaStreamTrack | null {
    return null;
  }
  clone(): MediaStream {
    return new MockMediaStream();
  }
  addEventListener() {}
  removeEventListener() {}
  dispatchEvent() { return true; }
}

// Mock requestAnimationFrame
let mockRAFCallbacks: Array<FrameRequestCallback> = [];
let mockRAFId = 0;

global.requestAnimationFrame = vi.fn((callback: FrameRequestCallback) => {
  const id = ++mockRAFId;
  mockRAFCallbacks.push(callback);
  return id;
});

global.cancelAnimationFrame = vi.fn((id: number) => {
  mockRAFCallbacks = mockRAFCallbacks.filter((_, index) => index !== id - 1);
});

global.performance = {
  now: vi.fn(() => Date.now())
} as any;

global.ImageCapture = MockImageCapture as any;

describe('FrameCapturer', () => {
  let frameCapturer: FrameCapturer;
  let mockVideoElement: HTMLVideoElement;
  let mockWorkerPort: MessagePort;
  let onFrameCallback: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    frameCapturer = new FrameCapturer({ targetFPS: 30 });
    
    // Mock video element
    mockVideoElement = document.createElement('video');
    mockVideoElement.srcObject = new MockMediaStream();
    Object.defineProperty(mockVideoElement, 'videoWidth', { value: 640 });
    Object.defineProperty(mockVideoElement, 'videoHeight', { value: 480 });
    
    // Mock worker port with proper vi mock
    mockWorkerPort = {
      postMessage: vi.fn(),
      close: vi.fn(),
      onmessage: null,
      onmessageerror: null,
      start: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
      terminate: vi.fn()
    } as any;
    
    onFrameCallback = vi.fn();
    
    // Reset RAF callbacks
    mockRAFCallbacks = [];
    mockRAFId = 0;
  });

  afterEach(() => {
    frameCapturer.dispose();
    vi.clearAllMocks();
  });

  describe('Frame Capture', () => {
    it('should capture frames at approximately 30fps', async () => {
      const startTime = Date.now();
      let frameCount = 0;
      
      frameCapturer.setVideoElement(mockVideoElement);
      frameCapturer.setMLWorkerPort(mockWorkerPort);
      frameCapturer.setTargetFPS(30);
      
      // Start capture
      await frameCapturer.start();
      
      // Simulate RAF callbacks for ~1 second
      const frameInterval = 1000 / 30; // ~33ms
      let currentTime = 0;
      
      while (currentTime < 1000) { // Run for 1 second
        // Trigger RAF callback
        if (mockRAFCallbacks.length > 0) {
          const callback = mockRAFCallbacks.shift();
          if (callback) {
            callback(performance.now());
          }
        }
        
        // Count frames sent to worker
        if ((mockWorkerPort.postMessage as any).mock?.calls?.length > frameCount) {
          frameCount = (mockWorkerPort.postMessage as any).mock.calls.length;
        }
        
        currentTime += frameInterval;
        await new Promise(resolve => setTimeout(resolve, 10));
      }
      
      frameCapturer.stop();
      
      const endTime = Date.now();
      const actualDuration = endTime - startTime;
      const actualFPS = (frameCount / actualDuration) * 1000;
      
      expect(actualFPS).toBeGreaterThan(25); // Allow some tolerance
      expect(actualFPS).toBeLessThan(35);   // Allow some tolerance
      expect(frameCount).toBeGreaterThan(25);
      expect(frameCount).toBeLessThan(35);
    });

    it('should transfer ImageBitmap with zero-copy', async () => {
      frameCapturer.setVideoElement(mockVideoElement);
      frameCapturer.setMLWorkerPort(mockWorkerPort);
      
      await frameCapturer.start();
      
      // Trigger one RAF callback
      if (mockRAFCallbacks.length > 0) {
        const callback = mockRAFCallbacks.shift();
        if (callback) {
          callback(performance.now());
        }
      }
      
      await new Promise(resolve => setTimeout(resolve, 50));
      
      frameCapturer.stop();
      
      expect(mockWorkerPort.postMessage).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'FRAME',
          bitmap: expect.any(ImageBitmap),
          timestamp: expect.any(Number)
        }),
        expect.arrayContaining([expect.any(ImageBitmap)])
      );
    });

    it('should call onFrame callback when provided', async () => {
      frameCapturer.setVideoElement(mockVideoElement);
      frameCapturer.setMLWorkerPort(mockWorkerPort);
      frameCapturer.setOptions({ onFrame: onFrameCallback });
      
      await frameCapturer.start();
      
      // Trigger one RAF callback
      if (mockRAFCallbacks.length > 0) {
        const callback = mockRAFCallbacks.shift();
        if (callback) {
          callback(performance.now());
        }
      }
      
      await new Promise(resolve => setTimeout(resolve, 50));
      
      frameCapturer.stop();
      
      expect(onFrameCallback).toHaveBeenCalledWith(
        expect.any(ImageBitmap),
        expect.any(Number)
      );
    });

    it('should handle different FPS settings', async () => {
      frameCapturer.setVideoElement(mockVideoElement);
      frameCapturer.setMLWorkerPort(mockWorkerPort);
      frameCapturer.setTargetFPS(15); // Lower FPS
      
      await frameCapturer.start();
      
      // Simulate RAF callbacks for ~1 second
      const frameInterval = 1000 / 15; // ~67ms
      let currentTime = 0;
      
      while (currentTime < 1000) {
        if (mockRAFCallbacks.length > 0) {
          const callback = mockRAFCallbacks.shift();
          if (callback) {
            callback(performance.now());
          }
        }
        
        currentTime += frameInterval;
        await new Promise(resolve => setTimeout(resolve, 10));
      }
      
      frameCapturer.stop();
      
      const frameCount = (mockWorkerPort.postMessage as any).mock?.calls?.length || 0;
      expect(frameCount).toBeGreaterThan(12);
      expect(frameCount).toBeLessThan(18);
    });

    it('should stop capture cleanly', async () => {
      frameCapturer.setVideoElement(mockVideoElement);
      frameCapturer.setMLWorkerPort(mockWorkerPort);
      
      await frameCapturer.start();
      expect(frameCapturer.getCaptureStatus().isCapturing).toBe(true);
      
      frameCapturer.stop();
      expect(frameCapturer.getCaptureStatus().isCapturing).toBe(false);
      
      // RAF should be cancelled
      expect(global.cancelAnimationFrame).toHaveBeenCalled();
    });

    it('should handle missing video element gracefully', async () => {
      await expect(frameCapturer.start()).rejects.toThrow('Video element not set');
    });

    it('should use canvas fallback when ImageCapture fails', async () => {
      // Mock ImageCapture failure
      global.ImageCapture = vi.fn().mockImplementation(() => {
        throw new Error('ImageCapture not supported');
      }) as any;
      
      frameCapturer.setVideoElement(mockVideoElement);
      frameCapturer.setMLWorkerPort(mockWorkerPort);
      
      await frameCapturer.start();
      
      // Should still work with canvas fallback
      expect(frameCapturer.getCaptureStatus().isCapturing).toBe(true);
      
      frameCapturer.stop();
    });

    it('should update target FPS dynamically', () => {
      frameCapturer.setTargetFPS(60);
      expect(frameCapturer.getCaptureStatus().targetFPS).toBe(60);
      
      frameCapturer.setTargetFPS(1);
      expect(frameCapturer.getCaptureStatus().targetFPS).toBe(1);
      
      // Should clamp values
      frameCapturer.setTargetFPS(120);
      expect(frameCapturer.getCaptureStatus().targetFPS).toBe(60);
      
      frameCapturer.setTargetFPS(0);
      expect(frameCapturer.getCaptureStatus().targetFPS).toBe(1);
    });

    it('should dispose properly', () => {
      frameCapturer.setVideoElement(mockVideoElement);
      frameCapturer.setMLWorkerPort(mockWorkerPort);
      
      frameCapturer.dispose();
      
      expect(frameCapturer.getCaptureStatus().isCapturing).toBe(false);
      expect(frameCapturer.getCaptureStatus().hasVideoElement).toBe(false);
      expect(frameCapturer.getCaptureStatus().hasImageCapture).toBe(false);
    });
  });

  describe('Status and Configuration', () => {
    it('should return correct capture status', () => {
      const status = frameCapturer.getCaptureStatus();
      
      expect(status).toEqual({
        isCapturing: false,
        targetFPS: 30,
        hasVideoElement: false,
        hasImageCapture: false
      });
    });

    it('should update status when video element is set', () => {
      frameCapturer.setVideoElement(mockVideoElement);
      
      const status = frameCapturer.getCaptureStatus();
      expect(status.hasVideoElement).toBe(true);
    });

    it('should handle error callbacks', async () => {
      const onErrorCallback = vi.fn();
      frameCapturer.setOptions({ onError: onErrorCallback });
      
      // Mock ImageCapture to throw error
      global.ImageCapture = vi.fn().mockImplementation(() => ({
        grabFrame: vi.fn().mockRejectedValue(new Error('Capture failed'))
      })) as any;
      
      frameCapturer.setVideoElement(mockVideoElement);
      frameCapturer.setMLWorkerPort(mockWorkerPort);
      
      await frameCapturer.start();
      
      // Trigger RAF callback
      if (mockRAFCallbacks.length > 0) {
        const callback = mockRAFCallbacks.shift();
        if (callback) {
          callback(performance.now());
        }
      }
      
      await new Promise(resolve => setTimeout(resolve, 50));
      
      frameCapturer.stop();
      
      expect(onErrorCallback).toHaveBeenCalledWith(expect.any(Error));
    });
  });
});
