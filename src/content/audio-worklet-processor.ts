// Audio Worklet Processor for PCM Data - Standard Worklet Implementation
// LingoHands MVP - Process audio chunks and emit Float32Array data

class LHAudioProcessor extends AudioWorkletProcessor {
  private bufferSize: number = 4096;
  private outputBuffer: Float32Array;
  private bufferIndex: number = 0;

  constructor() {
    super();
    this.outputBuffer = new Float32Array(this.bufferSize);
    
    // Handle messages from main thread
    this.port.onmessage = (event) => {
      const data = event.data;
      if (data.type === 'RESET') {
        this.bufferIndex = 0;
      }
    };
  }

  process(inputs: Float32Array[][], _outputs: Float32Array[][]): boolean {
    const input = inputs[0];
    if (!input || input.length === 0) return true;

    const inputChannel = input[0];
    if (!inputChannel || inputChannel.length === 0) return true;

    // Process each sample and fill our fixed-size buffer
    for (let i = 0; i < inputChannel.length; i++) {
        this.outputBuffer[this.bufferIndex++] = inputChannel[i];

        if (this.bufferIndex >= this.bufferSize) {
            // Send full chunk to main thread
            this.port.postMessage({
                type: 'AUDIO_CHUNK',
                samples: new Float32Array(this.outputBuffer),
                timestamp: currentTime * 1000 // Convert to ms
            });
            this.bufferIndex = 0;
        }
    }

    return true; // Keep the processor alive
  }
}

registerProcessor('lh-audio-processor', LHAudioProcessor);
