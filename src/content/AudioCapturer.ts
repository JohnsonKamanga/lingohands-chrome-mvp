// Audio Capturer for Google Meet Audio
// LingoHands MVP - Capture audio PCM at 16kHz mono using AudioWorklet

export interface AudioCapturerOptions {
  sampleRate?: number;
  channelCount?: number;
  bufferSize?: number;
  onAudioChunk?: (samples: Float32Array, timestamp: number) => void;
  onError?: (error: Error) => void;
}

export class AudioCapturer {
  private audioContext: AudioContext | null = null;
  private mediaStream: MediaStream | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private workletNode: AudioWorkletNode | null = null;
  private isCapturing = false;
  private sampleRate: number;
  private channelCount: number;
  private bufferSize: number;
  private onAudioChunkCallback: ((samples: Float32Array, timestamp: number) => void) | null = null;
  private onErrorCallback: ((error: Error) => void) | null = null;
  
  // Stub ML Worker port (will be replaced with actual worker)
  private mlWorkerPort: MessagePort | null = null;

  constructor(options: AudioCapturerOptions = {}) {
    this.sampleRate = options.sampleRate || 16000; // 16kHz for STT
    this.channelCount = options.channelCount || 1; // Mono
    this.bufferSize = options.bufferSize || 4096; // Audio worklet buffer size
    this.onAudioChunkCallback = options.onAudioChunk || null;
    this.onErrorCallback = options.onError || null;
  }

  /**
   * Set the ML Worker port for audio transfer
   */
  public setMLWorkerPort(port: MessagePort): void {
    this.mlWorkerPort = port;
  }

  /**
   * Start capturing audio from the user's microphone
   */
  public async start(): Promise<void> {
    if (this.isCapturing) {
      console.warn('AudioCapturer: Already capturing');
      return;
    }

    try {
      // Initialize AudioContext
      await this.initializeAudioContext();
      
      // Get microphone access
      await this.initializeMediaStream();
      
      // Set up audio processing chain
      await this.setupAudioProcessing();
      
      this.isCapturing = true;
      console.log(`AudioCapturer: Started capturing at ${this.sampleRate}Hz, ${this.channelCount} channels`);
      
    } catch (error) {
      console.error('AudioCapturer: Failed to start capture:', error);
      this.cleanup();
      throw error;
    }
  }

  /**
   * Stop capturing audio and clean up resources
   */
  public stop(): void {
    if (!this.isCapturing) {
      return;
    }

    this.isCapturing = false;
    this.cleanup();
    
    console.log('AudioCapturer: Stopped capture');
  }

  /**
   * Initialize AudioContext
   */
  private async initializeAudioContext(): Promise<void> {
    try {
      // Create AudioContext with desired sample rate
      this.audioContext = new AudioContext({
        sampleRate: this.sampleRate,
        latencyHint: 'interactive'
      });

      // Resume context if suspended (required by some browsers)
      if (this.audioContext.state === 'suspended') {
        await this.audioContext.resume();
      }

      console.log('AudioCapturer: AudioContext initialized');
    } catch (error) {
      throw new Error(`Failed to initialize AudioContext: ${error}`);
    }
  }

  /**
   * Initialize media stream from microphone
   */
  private async initializeMediaStream(): Promise<void> {
    try {
      // Get microphone access with constraints
      this.mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          sampleRate: this.sampleRate,
          channelCount: this.channelCount,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        },
        video: false
      });

      console.log('AudioCapturer: MediaStream initialized');
    } catch (error) {
      throw new Error(`Failed to get microphone access: ${error}`);
    }
  }

  /**
   * Set up audio processing chain with AudioWorklet
   */
  private async setupAudioProcessing(): Promise<void> {
    if (!this.audioContext || !this.mediaStream) {
      throw new Error('AudioContext or MediaStream not initialized');
    }

    try {
      // Load the audio worklet processor
      await this.audioContext.audioWorklet.addModule(
        chrome.runtime.getURL('src/content/audio-worklet-processor.js')
      );

      // Create media stream source
      this.sourceNode = this.audioContext.createMediaStreamSource(this.mediaStream);

      // Create audio worklet node
      this.workletNode = new AudioWorkletNode(this.audioContext, 'audio-worklet-processor', {
        processorOptions: {
          bufferSize: this.bufferSize,
          sampleRate: this.sampleRate,
          channelCount: this.channelCount
        }
      });

      // Set up message handling from worklet
      this.workletNode.port.onmessage = (event) => {
        this.handleWorkletMessage(event);
      };

      // Connect the audio processing chain
      this.sourceNode.connect(this.workletNode);
      this.workletNode.connect(this.audioContext.destination);

      console.log('AudioCapturer: Audio processing chain set up');
    } catch (error) {
      throw new Error(`Failed to set up audio processing: ${error}`);
    }
  }

  /**
   * Handle messages from the audio worklet processor
   */
  private handleWorkletMessage(event: MessageEvent): void {
    if (!this.isCapturing) {
      return;
    }

    const { type, samples, timestamp } = event.data;

    if (type === 'AUDIO_CHUNK' && samples instanceof Float32Array) {
      // Validate that we have non-empty audio data
      if (samples.length === 0) {
        console.warn('AudioCapturer: Received empty audio chunk');
        return;
      }

      // Transfer to ML Worker (zero-copy)
      if (this.mlWorkerPort) {
        this.mlWorkerPort.postMessage({
          type: 'PCM',
          samples: samples,
          timestamp: timestamp || performance.now()
        }, [samples.buffer]); // Transfer ownership for zero-copy
      }

      // Call callback if provided
      if (this.onAudioChunkCallback) {
        this.onAudioChunkCallback(samples, timestamp || performance.now());
      }
    } else if (type === 'ERROR') {
      console.error('AudioCapturer: Worklet error:', samples);
      if (this.onErrorCallback) {
        this.onErrorCallback(new Error(samples));
      }
    }
  }

  /**
   * Clean up all audio resources
   */
  private cleanup(): void {
    // Disconnect audio nodes
    if (this.sourceNode) {
      this.sourceNode.disconnect();
      this.sourceNode = null;
    }

    if (this.workletNode) {
      this.workletNode.disconnect();
      this.workletNode.port.onmessage = null;
      this.workletNode = null;
    }

    // Stop media stream tracks
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach(track => {
        track.stop();
      });
      this.mediaStream = null;
    }

    // Close AudioContext
    if (this.audioContext && this.audioContext.state !== 'closed') {
      this.audioContext.close();
      this.audioContext = null;
    }
  }

  /**
   * Get current capture status
   */
  public getCaptureStatus(): {
    isCapturing: boolean;
    sampleRate: number;
    channelCount: number;
    hasAudioContext: boolean;
    hasMediaStream: boolean;
    contextState?: string;
  } {
    return {
      isCapturing: this.isCapturing,
      sampleRate: this.sampleRate,
      channelCount: this.channelCount,
      hasAudioContext: !!this.audioContext,
      hasMediaStream: !!this.mediaStream,
      contextState: this.audioContext?.state
    };
  }

  /**
   * Update audio settings (requires restart to take effect)
   */
  public updateSettings(settings: {
    sampleRate?: number;
    channelCount?: number;
    bufferSize?: number;
  }): void {
    const wasCapturing = this.isCapturing;
    
    if (wasCapturing) {
      this.stop();
    }

    if (settings.sampleRate) {
      this.sampleRate = Math.max(8000, Math.min(48000, settings.sampleRate));
    }
    if (settings.channelCount) {
      this.channelCount = Math.max(1, Math.min(2, settings.channelCount));
    }
    if (settings.bufferSize) {
      this.bufferSize = Math.max(256, Math.min(8192, settings.bufferSize));
    }

    console.log('AudioCapturer: Settings updated - restart required');

    if (wasCapturing) {
      // Note: Restart would need to be handled by caller
      console.log('AudioCapturer: Restart capture manually to apply new settings');
    }
  }

  /**
   * Check if microphone access is available
   */
  public static async checkMicrophonePermission(): Promise<boolean> {
    try {
      const permission = await navigator.permissions.query({ name: 'microphone' as PermissionName });
      return permission.state === 'granted';
    } catch (error) {
      // Fallback for browsers that don't support permissions API
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach(track => track.stop());
        return true;
      } catch (fallbackError) {
        return false;
      }
    }
  }

  /**
   * Set options for the capturer
   */
  public setOptions(options: AudioCapturerOptions): void {
    if (options.sampleRate !== undefined) {
      this.sampleRate = options.sampleRate;
    }
    if (options.channelCount !== undefined) {
      this.channelCount = options.channelCount;
    }
    if (options.bufferSize !== undefined) {
      this.bufferSize = options.bufferSize;
    }
    if (options.onAudioChunk !== undefined) {
      this.onAudioChunkCallback = options.onAudioChunk;
    }
    if (options.onError !== undefined) {
      this.onErrorCallback = options.onError;
    }
  }

  /**
   * Clean up all resources and dispose
   */
  public dispose(): void {
    this.stop();
    this.mlWorkerPort = null;
    this.onAudioChunkCallback = null;
    this.onErrorCallback = null;
    console.log('AudioCapturer: Disposed');
  }
}
