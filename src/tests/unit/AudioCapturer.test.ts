// AudioCapturer Unit Tests
// LingoHands MVP - Test audio PCM capture

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { AudioCapturer } from '../../content/AudioCapturer';

// Mock chrome runtime API
global.chrome = {
  runtime: {
    getURL: vi.fn((path: string) => `chrome-extension://test/${path}`)
  }
} as any;

// Mock AudioContext
class MockAudioContext {
  state = 'running';
  sampleRate = 16000;
  audioWorklet: {
    addModule: (url: string) => Promise<void>;
  };
  
  constructor(options?: any) {
    if (options?.sampleRate) {
      this.sampleRate = options.sampleRate;
    }
    
    this.audioWorklet = {
      addModule: vi.fn().mockResolvedValue(undefined)
    };
  }
  
  async resume() {
    this.state = 'running';
  }
  
  async close() {
    this.state = 'closed';
  }
  
  createMediaStreamSource(_stream: MediaStream) {
    return new MockMediaStreamAudioSourceNode();
  }
  
  createMediaStreamDestination() {
    return new MockAudioNode();
  }
  
  destination = new MockAudioNode();
}

// Mock AudioNode
class MockAudioNode {
  connect() {}
  disconnect() {}
}

// Mock MediaStreamAudioSourceNode
class MockMediaStreamAudioSourceNode extends MockAudioNode {}

// Mock AudioWorkletNode
class MockAudioWorkletNode extends MockAudioNode {
  port: MessagePort;
  
  constructor(_context: any, _name: string, _options?: any) {
    super();
    this.port = new MockMessagePort();
  }
}

// Mock MessagePort
class MockMessagePort {
  onmessage: ((event: MessageEvent) => void) | null = null;
  onmessageerror: ((event: MessageEvent) => void) | null = null;
  
  postMessage(data: any, _options?: any) {
    if (this.onmessage) {
      this.onmessage(new MessageEvent('message', { data }));
    }
  }
  
  start() {}
  close() {}
  addEventListener() {}
  removeEventListener() {}
  dispatchEvent() { return true; }
}

// Mock navigator.mediaDevices
const mockGetUserMedia = vi.fn();
global.navigator = {
  mediaDevices: {
    getUserMedia: mockGetUserMedia
  },
  permissions: {
    query: vi.fn()
  }
} as any;

// Mock AudioWorkletNode constructor
global.AudioWorkletNode = MockAudioWorkletNode as any;

// Mock AudioContext constructor
global.AudioContext = MockAudioContext as any;

describe('AudioCapturer', () => {
  let audioCapturer: AudioCapturer;
  let mockWorkerPort: MessagePort;
  let onAudioChunkCallback: ReturnType<typeof vi.fn>;
  let mockMediaStream: MediaStream;
  let mockAudioTrack: MediaStreamTrack;

  beforeEach(() => {
    audioCapturer = new AudioCapturer({
      sampleRate: 16000,
      channelCount: 1,
      bufferSize: 4096
    });
    
    // Mock worker port
    mockWorkerPort = new MockMessagePort();
    
    onAudioChunkCallback = vi.fn();
    
    // Mock media stream and track
    mockAudioTrack = {
      kind: 'audio',
      id: 'mock-audio-track',
      enabled: true,
      muted: false,
      readyState: 'live',
      stop: vi.fn()
    } as any;
    
    mockMediaStream = {
      getAudioTracks: () => [mockAudioTrack],
      getVideoTracks: () => [],
      getTracks: () => [mockAudioTrack],
      addTrack: vi.fn(),
      removeTrack: vi.fn(),
      active: true,
      id: 'mock-stream'
    } as any;
    
    // Reset mocks
    vi.clearAllMocks();
  });

  afterEach(() => {
    audioCapturer.dispose();
    vi.clearAllMocks();
  });

  describe('Audio Capture', () => {
    it('should start capturing audio successfully', async () => {
      mockGetUserMedia.mockResolvedValue(mockMediaStream);
      
      audioCapturer.setMLWorkerPort(mockWorkerPort);
      audioCapturer.setOptions({ onAudioChunk: onAudioChunkCallback });
      
      await audioCapturer.start();
      
      expect(mockGetUserMedia).toHaveBeenCalledWith({
        audio: {
          sampleRate: 16000,
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        },
        video: false
      });
      
      expect(audioCapturer.getCaptureStatus().isCapturing).toBe(true);
      expect(audioCapturer.getCaptureStatus().hasAudioContext).toBe(true);
      expect(audioCapturer.getCaptureStatus().hasMediaStream).toBe(true);
    });

    it('should produce non-empty Float32Array audio chunks', async () => {
      mockGetUserMedia.mockResolvedValue(mockMediaStream);
      
      audioCapturer.setMLWorkerPort(mockWorkerPort);
      
      await audioCapturer.start();
      
      // Simulate audio worklet message
      const mockSamples = new Float32Array([0.1, 0.2, 0.3, 0.4, 0.5]);
      const mockWorkletNode = (audioCapturer as any).workletNode;
      
      if (mockWorkletNode && mockWorkletNode.port.onmessage) {
        mockWorkletNode.port.onmessage({
          data: {
            type: 'AUDIO_CHUNK',
            samples: mockSamples,
            timestamp: performance.now()
          }
        } as MessageEvent);
      }
      
      // Check that callback was called with non-empty array
      expect(onAudioChunkCallback).toHaveBeenCalledWith(
        mockSamples,
        expect.any(Number)
      );
      
      // Check that worker received the data
      expect(mockWorkerPort.postMessage).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'PCM',
          samples: mockSamples,
          timestamp: expect.any(Number)
        }),
        [mockSamples.buffer]
      );
      
      audioCapturer.stop();
    });

    it('should transfer Float32Array with zero-copy', async () => {
      mockGetUserMedia.mockResolvedValue(mockMediaStream);
      
      audioCapturer.setMLWorkerPort(mockWorkerPort);
      
      await audioCapturer.start();
      
      const mockSamples = new Float32Array([0.1, 0.2, 0.3, 0.4, 0.5]);
      const mockWorkletNode = (audioCapturer as any).workletNode;
      
      if (mockWorkletNode && mockWorkletNode.port.onmessage) {
        mockWorkletNode.port.onmessage({
          data: {
            type: 'AUDIO_CHUNK',
            samples: mockSamples,
            timestamp: performance.now()
          }
        } as MessageEvent);
      }
      
      expect(mockWorkerPort.postMessage).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'PCM',
          samples: mockSamples,
          timestamp: expect.any(Number)
        }),
        [mockSamples.buffer] // Transfer for zero-copy
      );
      
      audioCapturer.stop();
    });

    it('should handle empty audio chunks gracefully', async () => {
      mockGetUserMedia.mockResolvedValue(mockMediaStream);
      
      audioCapturer.setMLWorkerPort(mockWorkerPort);
      
      await audioCapturer.start();
      
      const mockEmptySamples = new Float32Array(0);
      const mockWorkletNode = (audioCapturer as any).workletNode;
      
      if (mockWorkletNode && mockWorkletNode.port.onmessage) {
        mockWorkletNode.port.onmessage({
          data: {
            type: 'AUDIO_CHUNK',
            samples: mockEmptySamples,
            timestamp: performance.now()
          }
        } as MessageEvent);
      }
      
      // Should not call callback or send to worker for empty chunks
      expect(onAudioChunkCallback).not.toHaveBeenCalled();
      expect(mockWorkerPort.postMessage).not.toHaveBeenCalled();
      
      audioCapturer.stop();
    });

    it('should stop capture cleanly', async () => {
      mockGetUserMedia.mockResolvedValue(mockMediaStream);
      
      await audioCapturer.start();
      expect(audioCapturer.getCaptureStatus().isCapturing).toBe(true);
      
      audioCapturer.stop();
      expect(audioCapturer.getCaptureStatus().isCapturing).toBe(false);
      expect(mockAudioTrack.stop).toHaveBeenCalled();
    });

    it('should handle microphone permission denial', async () => {
      mockGetUserMedia.mockRejectedValue(new Error('Permission denied'));
      
      await expect(audioCapturer.start()).rejects.toThrow('Failed to get microphone access');
      expect(audioCapturer.getCaptureStatus().isCapturing).toBe(false);
    });

    it('should handle audio worklet errors', async () => {
      mockGetUserMedia.mockResolvedValue(mockMediaStream);
      
      const onErrorCallback = vi.fn();
      audioCapturer.setOptions({ onError: onErrorCallback });
      
      await audioCapturer.start();
      
      const mockWorkletNode = (audioCapturer as any).workletNode;
      
      if (mockWorkletNode && mockWorkletNode.port.onmessage) {
        mockWorkletNode.port.onmessage({
          data: {
            type: 'ERROR',
            samples: 'Audio processing failed',
            timestamp: performance.now()
          }
        } as MessageEvent);
      }
      
      expect(onErrorCallback).toHaveBeenCalledWith(expect.any(Error));
      
      audioCapturer.stop();
    });

    it('should update audio settings', () => {
      audioCapturer.updateSettings({
        sampleRate: 22050,
        channelCount: 2,
        bufferSize: 8192
      });
      
      const status = audioCapturer.getCaptureStatus();
      expect(status.sampleRate).toBe(22050);
      expect(status.channelCount).toBe(2);
    });

    it('should clamp settings to valid ranges', () => {
      audioCapturer.updateSettings({
        sampleRate: 50000, // Too high
        channelCount: 5,   // Too many channels
        bufferSize: 100    // Too small
      });
      
      const status = audioCapturer.getCaptureStatus();
      expect(status.sampleRate).toBe(48000); // Clamped to max
      expect(status.channelCount).toBe(2);    // Clamped to max
    });
  });

  describe('Static Methods', () => {
    it('should check microphone permission', async () => {
      // Mock permission granted
      (global.navigator.permissions.query as any).mockResolvedValue({
        state: 'granted'
      });
      
      const hasPermission = await AudioCapturer.checkMicrophonePermission();
      expect(hasPermission).toBe(true);
      
      // Mock permission denied
      (global.navigator.permissions.query as any).mockResolvedValue({
        state: 'denied'
      });
      
      const noPermission = await AudioCapturer.checkMicrophonePermission();
      expect(noPermission).toBe(false);
    });

    it('should fallback to getUserMedia when permissions API fails', async () => {
      // Mock permissions API failure
      (global.navigator.permissions.query as any).mockRejectedValue(new Error('Not supported'));
      
      // Mock successful getUserMedia
      mockGetUserMedia.mockResolvedValue(mockMediaStream);
      
      const hasPermission = await AudioCapturer.checkMicrophonePermission();
      expect(hasPermission).toBe(true);
      expect(mockGetUserMedia).toHaveBeenCalledWith({ audio: true });
    });

    it('should return false when getUserMedia fails', async () => {
      // Mock permissions API failure
      (global.navigator.permissions.query as any).mockRejectedValue(new Error('Not supported'));
      
      // Mock getUserMedia failure
      mockGetUserMedia.mockRejectedValue(new Error('No microphone'));
      
      const hasPermission = await AudioCapturer.checkMicrophonePermission();
      expect(hasPermission).toBe(false);
    });
  });

  describe('Status and Configuration', () => {
    it('should return correct capture status', () => {
      const status = audioCapturer.getCaptureStatus();
      
      expect(status).toEqual({
        isCapturing: false,
        sampleRate: 16000,
        channelCount: 1,
        hasAudioContext: false,
        hasMediaStream: false,
        contextState: undefined
      });
    });

    it('should update status when capturing', async () => {
      mockGetUserMedia.mockResolvedValue(mockMediaStream);
      
      await audioCapturer.start();
      
      const status = audioCapturer.getCaptureStatus();
      expect(status.isCapturing).toBe(true);
      expect(status.hasAudioContext).toBe(true);
      expect(status.hasMediaStream).toBe(true);
      expect(status.contextState).toBe('running');
      
      audioCapturer.stop();
    });

    it('should dispose properly', async () => {
      mockGetUserMedia.mockResolvedValue(mockMediaStream);
      
      await audioCapturer.start();
      audioCapturer.dispose();
      
      expect(audioCapturer.getCaptureStatus().isCapturing).toBe(false);
      expect(audioCapturer.getCaptureStatus().hasAudioContext).toBe(false);
      expect(audioCapturer.getCaptureStatus().hasMediaStream).toBe(false);
    });
  });
});
