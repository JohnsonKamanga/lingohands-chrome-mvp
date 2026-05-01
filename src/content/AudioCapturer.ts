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
  private sourceNodes: Map<HTMLAudioElement, AudioNode> = new Map();
  private workletNode: AudioWorkletNode | null = null;
  private observer: MutationObserver | null = null;
  private isCapturing = false;
  private sampleRate: number;
  private channelCount: number;
  private onAudioChunkCallback:
    | ((samples: Float32Array, timestamp: number) => void)
    | null = null;
  private mlWorkerPort: MessagePort | null = null;

  constructor(options: AudioCapturerOptions = {}) {
    this.sampleRate = options.sampleRate || 16000;
    this.channelCount = options.channelCount || 1;
    this.onAudioChunkCallback = options.onAudioChunk || null;
  }

  public setMLWorkerPort(port: MessagePort): void {
    this.mlWorkerPort = port;
  }

  public async start(): Promise<void> {
    if (this.isCapturing) return;
    try {
      await this.initializeAudioContext();
      await this.setupAudioProcessing(true); // Start DOM observer fallback
      this.isCapturing = true;
      console.log("AudioCapturer: Started");
    } catch (error) {
      console.error("AudioCapturer: Failed to start:", error);
      this.cleanup();
      throw error;
    }
  }

  public stop(): void {
    if (!this.isCapturing) return;
    this.isCapturing = false;
    this.cleanup();
  }

  public async startWithStreamId(streamId: string): Promise<void> {
    if (this.isCapturing) return;
    try {
      await this.initializeAudioContext();
      await this.setupAudioProcessing(false); // Do not start DOM observer

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          mandatory: {
            chromeMediaSource: "tab",
            chromeMediaSourceId: streamId,
          },
        } as any,
      });

      const source = this.audioContext!.createMediaStreamSource(stream);
      source.connect(this.workletNode!);
      // TabCapture mutes the tab natively, so we connect back to destination
      // to let the user hear the meeting locally
      source.connect(this.audioContext!.destination);

      this.isCapturing = true;
      console.log("AudioCapturer: Started securely with TabCapture StreamId");
    } catch (error) {
      console.error("AudioCapturer: Failed to start with TabCapture:", error);
      this.cleanup();
      throw error;
    }
  }

  private async initializeAudioContext(): Promise<void> {
    this.audioContext = new AudioContext({ sampleRate: this.sampleRate });
    if (this.audioContext.state === "suspended")
      await this.audioContext.resume();
  }

  private async setupAudioProcessing(
    startDOMObserver: boolean = true,
  ): Promise<void> {
    if (!this.audioContext) throw new Error("Not initialized");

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

    const blob = new Blob([workletCode], { type: "application/javascript" });
    const url = URL.createObjectURL(blob);
    await this.audioContext.audioWorklet.addModule(url);
    URL.revokeObjectURL(url);

    this.workletNode = new AudioWorkletNode(
      this.audioContext,
      "lh-audio-processor",
      {
        numberOfInputs: 1,
        numberOfOutputs: 1, // Output needed to connect to destination
        channelCount: this.channelCount,
      },
    );
    this.workletNode.port.onmessage = (event) =>
      this.handleWorkletMessage(event);

    // Do NOT connect to destination directly here unless we want to bypass the rest.
    // MediaElementAudioSourceNode -> LHAudioProcessor    // (The audio signal gets split: one to worklet, one to speakers)
    this.workletNode.connect(this.audioContext.destination);

    if (startDOMObserver) {
      this.startDOMObservation();
    }
  }

  private startDOMObservation(): void {
    // 1. Attach to existing audio/video elements
    const elements = document.querySelectorAll("audio, video");
    elements.forEach((el) => this.attachAudioElement(el as HTMLMediaElement));

    // 2. Observe DOM for new media elements
    this.observer = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        mutation.addedNodes.forEach((node) => {
          if (node.nodeName === "AUDIO" || node.nodeName === "VIDEO") {
            this.attachAudioElement(node as HTMLMediaElement);
          } else if ((node as HTMLElement).querySelectorAll) {
            const mediaEls = (node as HTMLElement).querySelectorAll(
              "audio, video",
            );
            mediaEls.forEach((el) =>
              this.attachAudioElement(el as HTMLMediaElement),
            );
          }
        });
      });
    });

    this.observer.observe(document.body, { childList: true, subtree: true });
  }

  private attachAudioElement(audio: HTMLMediaElement): void {
    if (!this.audioContext || !this.workletNode) return;
    if (this.sourceNodes.has(audio)) return;

    const setupSource = () => {
      if (this.sourceNodes.has(audio)) return; // Already attached
      if (!this.audioContext || !this.workletNode) return;

      try {
        const anyAudio = audio as any;

        // Skip video elements that have no audio tracks to save resources
        if (anyAudio.srcObject instanceof MediaStream) {
          const stream = anyAudio.srcObject as MediaStream;
          if (stream.getAudioTracks().length === 0) return;
        }

        if (anyAudio.srcObject instanceof MediaStream) {
          // Google Meet uses WebRTC MediaStreams for remote audio/video
          const stream = anyAudio.srcObject as MediaStream;
          audio.crossOrigin = "anonymous"; // Try to force CORS bypass for Chrome

          const source = this.audioContext.createMediaStreamSource(stream);
          source.connect(this.workletNode);

          this.sourceNodes.set(audio, source);
          console.log(
            `AudioCapturer: Attached WebRTC MediaStream source from ${audio.tagName}`,
          );
        } else if (audio.src) {
          // Fallback for standard HTMLMediaElements
          audio.crossOrigin = "anonymous";

          const source = this.audioContext.createMediaElementSource(audio);
          source.connect(this.workletNode);
          source.connect(this.audioContext.destination);

          this.sourceNodes.set(audio, source);
          console.log(
            `AudioCapturer: Attached HTMLMediaElement source from ${audio.tagName}`,
          );
        }
      } catch (e) {
        console.warn("AudioCapturer: Failed to attach audio element:", e);
      }
    };

    // Try immediately
    if ((audio as any).srcObject || audio.src) {
      setupSource();
    }

    // Also wait for events in case srcObject is assigned later
    audio.addEventListener("play", setupSource);
    audio.addEventListener("loadedmetadata", setupSource);
  }

  private handleWorkletMessage(event: MessageEvent): void {
    if (!this.isCapturing) return;
    const { type, samples, timestamp } = event.data;
    if (type === "AUDIO_CHUNK" && samples instanceof Float32Array) {
      if (this.mlWorkerPort) {
        this.mlWorkerPort.postMessage(
          {
            type: "PCM",
            samples: samples,
            timestamp: timestamp || performance.now(),
          },
          [samples.buffer],
        );
      }
      if (this.onAudioChunkCallback)
        this.onAudioChunkCallback(samples, timestamp || performance.now());
    }
  }

  private cleanup(): void {
    if (this.observer) {
      this.observer.disconnect();
      this.observer = null;
    }
    this.sourceNodes.forEach((source) => {
      source.disconnect();
    });
    this.sourceNodes.clear();

    if (this.workletNode) {
      this.workletNode.disconnect();
      this.workletNode = null;
    }

    if (this.audioContext && this.audioContext.state !== "closed") {
      this.audioContext.close();
      this.audioContext = null;
    }
  }

  public dispose(): void {
    this.stop();
    this.mlWorkerPort = null;
  }
}
