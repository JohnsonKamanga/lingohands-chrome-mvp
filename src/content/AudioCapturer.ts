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
  private mlWorkerPort: MessagePort | null = null;

  constructor(options: AudioCapturerOptions = {}) {
    this.sampleRate = options.sampleRate || 16000;
    this.channelCount = options.channelCount || 1;
    this.bufferSize = options.bufferSize || 4096;
    this.onAudioChunkCallback = options.onAudioChunk || null;
    this.onErrorCallback = options.onError || null;
  }

  public setMLWorkerPort(port: MessagePort): void {
    this.mlWorkerPort = port;
  }

  public async start(): Promise<void> {
    if (this.isCapturing) return;
    try {
      await this.initializeAudioContext();
      await this.initializeMediaStream();
      await this.setupAudioProcessing();
      this.isCapturing = true;
      console.log('AudioCapturer: Started');
    } catch (error) {
      console.error('AudioCapturer: Failed to start:', error);
      this.cleanup();
      throw error;
    }
  }

  public stop(): void {
    if (!this.isCapturing) return;
    this.isCapturing = false;
    this.cleanup();
  }

  private async initializeAudioContext(): Promise<void> {
    this.audioContext = new AudioContext({ sampleRate: this.sampleRate });
    if (this.audioContext.state === 'suspended') await this.audioContext.resume();
  }

  private async initializeMediaStream(): Promise<void> {
    this.mediaStream = await navigator.mediaDevices.getUserMedia({
      audio: {
        sampleRate: this.sampleRate,
        channelCount: this.channelCount,
        echoCancellation: true,
        noiseSuppression: true
      }
    });
  }

  private async setupAudioProcessing(): Promise<void> {
    if (!this.audioContext || !this.mediaStream) throw new Error('Not initialized');

    const workletCode = `
      class LHAudioProcessor extends AudioWorkletProcessor {
        constructor() {
          super();
          this.bufferSize = 4096;
          this.outputBuffer = new Float32Array(this.bufferSize);
          this.bufferIndex = 0;
          this.port.onmessage = (e) => {
            if (e.data.type === 'RESET') this.bufferIndex = 0;
          };
        }
        process(inputs) {
          const input = inputs[0];
          if (!input || !input[0]) return true;
          const channel = input[0];
          for (let i = 0; i < channel.length; i++) {
            this.outputBuffer[this.bufferIndex++] = channel[i];
            if (this.bufferIndex >= this.bufferSize) {
              this.port.postMessage({
                type: 'AUDIO_CHUNK',
                samples: new Float32Array(this.outputBuffer),
                timestamp: currentTime * 1000
              });
              this.bufferIndex = 0;
            }
          }
          return true;
        }
      }
      registerProcessor('lh-audio-processor', LHAudioProcessor);
    `;

    const blob = new Blob([workletCode], { type: 'application/javascript' });
    const url = URL.createObjectURL(blob);
    await this.audioContext.audioWorklet.addModule(url);
    URL.revokeObjectURL(url);

    this.sourceNode = this.audioContext.createMediaStreamSource(this.mediaStream);
    this.workletNode = new AudioWorkletNode(this.audioContext, 'lh-audio-processor');
    this.workletNode.port.onmessage = (event) => this.handleWorkletMessage(event);
    this.sourceNode.connect(this.workletNode);
    this.workletNode.connect(this.audioContext.destination);
  }

  private handleWorkletMessage(event: MessageEvent): void {
    if (!this.isCapturing) return;
    const { type, samples, timestamp } = event.data;
    if (type === 'AUDIO_CHUNK' && samples instanceof Float32Array) {
      if (this.mlWorkerPort) {
        this.mlWorkerPort.postMessage({
          type: 'PCM',
          samples: samples,
          timestamp: timestamp || performance.now()
        }, [samples.buffer]);
      }
      if (this.onAudioChunkCallback) this.onAudioChunkCallback(samples, timestamp || performance.now());
    }
  }

  private cleanup(): void {
    if (this.sourceNode) { this.sourceNode.disconnect(); this.sourceNode = null; }
    if (this.workletNode) { this.workletNode.disconnect(); this.workletNode = null; }
    if (this.mediaStream) { this.mediaStream.getTracks().forEach(t => t.stop()); this.mediaStream = null; }
    if (this.audioContext && this.audioContext.state !== 'closed') { this.audioContext.close(); this.audioContext = null; }
  }

  public dispose(): void {
    this.stop();
    this.mlWorkerPort = null;
  }
}
