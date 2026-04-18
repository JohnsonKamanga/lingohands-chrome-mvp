// Audio Worklet Processor for PCM Data
// LingoHands MVP - Process audio chunks and emit Float32Array data

interface AudioWorkletProcessorOptions {
  bufferSize?: number;
  sampleRate?: number;
  channelCount?: number;
}

class AudioWorkletProcessor {
  private bufferSize: number;
  private sampleRate: number;
  private channelCount: number;
  private outputBuffer: Float32Array;
  private bufferIndex = 0;
  private port: MessagePort;

  constructor(options: AudioWorkletProcessorOptions = {}) {
    this.bufferSize = options.bufferSize || 4096;
    this.sampleRate = options.sampleRate || 16000;
    this.channelCount = options.channelCount || 1;
    
    // Initialize output buffer
    this.outputBuffer = new Float32Array(this.bufferSize);
    
    // Mock port for worklet environment
    this.port = {
      postMessage: (data: any) => {
        // In real worklet, this would send to main thread
        console.log('Worklet message:', data);
      },
      onmessage: null,
      onmessageerror: null,
      close: () => {},
      start: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => true
    };
    
    console.log('AudioWorkletProcessor: Initialized', {
      bufferSize: this.bufferSize,
      sampleRate: this.sampleRate,
      channelCount: this.channelCount
    });
  }

  /**
   * Main processing function called by the audio worklet
   */
  process(inputs: Float32Array[][], outputs: Float32Array[][]): boolean {
    // Get input data (first input, first channel)
    const input = inputs[0];
    if (!input || input.length === 0) {
      return true; // Continue processing
    }

    const inputChannel = input[0];
    if (!inputChannel || inputChannel.length === 0) {
      return true; // Continue processing
    }

    // Process each sample
    for (let i = 0; i < inputChannel.length; i++) {
      const sample = inputChannel[i];
      
      // Add sample to output buffer
      this.outputBuffer[this.bufferIndex] = sample;
      this.bufferIndex++;

      // Check if buffer is full
      if (this.bufferIndex >= this.bufferSize) {
        // Send buffer to main thread
        this.sendAudioChunk();
        
        // Reset buffer
        this.bufferIndex = 0;
      }
    }

    // Pass through audio to output (for monitoring)
    if (outputs.length > 0 && outputs[0].length > 0) {
      const outputChannel = outputs[0][0];
      for (let i = 0; i < inputChannel.length && i < outputChannel.length; i++) {
        outputChannel[i] = inputChannel[i];
      }
    }

    return true; // Continue processing
  }

  /**
   * Send audio chunk to main thread
   */
  private sendAudioChunk(): void {
    // Create a copy of the buffer to send
    const chunk = new Float32Array(this.outputBuffer);
    
    // Send to main thread
    this.port.postMessage({
      type: 'AUDIO_CHUNK',
      samples: chunk,
      timestamp: performance.now()
    });
  }

  /**
   * Handle messages from main thread
   */
  processMessage(data: any): void {
    switch (data.type) {
      case 'RESET':
        this.bufferIndex = 0;
        console.log('AudioWorkletProcessor: Buffer reset');
        break;
        
      case 'GET_STATUS':
        this.port.postMessage({
          type: 'STATUS',
          bufferIndex: this.bufferIndex,
          bufferSize: this.bufferSize,
          sampleRate: this.sampleRate,
          channelCount: this.channelCount
        });
        break;
        
      default:
        console.warn('AudioWorkletProcessor: Unknown message type:', data.type);
    }
  }
}

// Export for use in content script
export { AudioWorkletProcessor };
