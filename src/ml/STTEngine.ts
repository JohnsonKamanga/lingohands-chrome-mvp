// Speech-to-Text Engine
// LingoHands MVP - Moonshine Tiny ONNX-based speech recognition with ring buffer

import { InferenceSession, Tensor } from "onnxruntime-web";
import { modelStore } from "./ModelStore";
import { BPETokenizer } from "./Tokenizer";

// Configuration constants
const SAMPLE_RATE = 16000;
const WINDOW_SAMP = 64000; // 4.0 seconds at 16kHz
const HOP_SAMP = 8000; // 0.5 seconds at 16kHz

// Word token interface
export interface WordToken {
  word: string;
  startMs: number;
  endMs: number;
  confidence: number;
}

export class STTEngine {
  private encoder: InferenceSession | null = null;
  private decoder: InferenceSession | null = null;
  private ringBuffer: Float32Array;
  private writePos: number;
  private readPos: number;
  private bufferFull: boolean;
  private isInitialized = false;
  private totalSamplesProcessed: number;
  private lastInferenceTime: number;
  private tokenizer = new BPETokenizer();

  constructor() {
    this.ringBuffer = new Float32Array(WINDOW_SAMP);
    this.writePos = 0;
    this.readPos = 0;
    this.bufferFull = false;
    this.totalSamplesProcessed = 0;
    this.lastInferenceTime = 0;
  }

  /**
   * Initialize the STT engine with Moonshine ONNX models
   */
  async init(): Promise<void> {
    if (this.isInitialized) {
      return;
    }

    try {
      console.log("Initializing STT engine...");

      // Load encoder and decoder models from ModelStore
      const encoderData = await modelStore.get("moonshine_tiny_int8_encoder");
      const decoderData = await modelStore.get("moonshine_tiny_int8_decoder");

      // Create ONNX inference sessions with WASM execution provider
      this.encoder = await InferenceSession.create(encoderData, {
        executionProviders: ["wasm"],
        graphOptimizationLevel: "all",
        enableCpuMemArena: true,
        enableMemPattern: true,
      });

      this.decoder = await InferenceSession.create(decoderData, {
        executionProviders: ["wasm"],
        graphOptimizationLevel: "all",
        enableCpuMemArena: true,
        enableMemPattern: true,
      });

      await this.tokenizer.load(
        modelStore.getBaseUrl() + "models/tokenizer.json",
      );

      this.isInitialized = true;
      console.log("STT engine initialized successfully. Input/Output names:");
      console.log("- Encoder inputs:", this.encoder.inputNames);
      console.log("- Encoder outputs:", this.encoder.outputNames);
      console.log("- Decoder inputs:", this.decoder.inputNames);
      console.log("- Decoder outputs:", this.decoder.outputNames);
    } catch (error) {
      console.error("Failed to initialize STT engine:", error);
      throw new Error(
        `STT engine initialization failed: ${error instanceof Error ? error.message : "Unknown error"}`,
      );
    }
  }

  /**
   * Apply windowing function to audio samples (Hann window)
   */
  private applyWindow(samples: Float32Array): Float32Array {
    const windowed = new Float32Array(samples.length);
    const N = samples.length;

    for (let i = 0; i < N; i++) {
      // Hann window: 0.5 * (1 - cos(2 * pi * i / (N - 1)))
      const windowValue = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (N - 1)));
      windowed[i] = samples[i] * windowValue;
    }

    return windowed;
  }

  /**
   * Extract window from ring buffer for inference
   */
  private extractWindow(): Float32Array {
    const window = new Float32Array(WINDOW_SAMP);

    if (!this.bufferFull) {
      // Buffer not full yet, just copy what we have
      for (let i = 0; i < this.writePos; i++) {
        window[i] = this.ringBuffer[i];
      }
      // Fill rest with zeros
      for (let i = this.writePos; i < WINDOW_SAMP; i++) {
        window[i] = 0;
      }
    } else {
      // Buffer is full, extract circular data
      for (let i = 0; i < WINDOW_SAMP; i++) {
        const pos = (this.readPos + i) % WINDOW_SAMP;
        window[i] = this.ringBuffer[pos];
      }
    }

    return window;
  }

  /**
   * Run Moonshine inference on audio window
   */
  private async runMoonshineInference(
    audioWindow: Float32Array,
  ): Promise<WordToken[]> {
    if (!this.encoder || !this.decoder) {
      throw new Error("STT engine not initialized");
    }

    try {
      // Apply windowing to reduce spectral leakage
      const windowedAudio = this.applyWindow(audioWindow);

      // Create input tensor for encoder
      const audioTensor = new Tensor("float32", windowedAudio, [
        1,
        WINDOW_SAMP,
      ]);

      // Run encoder
      const encoderFeeds = { audio_input: audioTensor };
      const encoderOutputs = await this.encoder.run(encoderFeeds);

      // Get encoder output (Moonshine Tiny's encoder output is usually named 'last_hidden_state')
      const encoderOutput =
        encoderOutputs.last_hidden_state || encoderOutputs.output;

      // Run decoder in a greedy loop
      const inputIdsArray = [1n]; // SOS token
      const maxDecodedLength = 100;
      let totalConfidence = 0;

      for (let step = 0; step < maxDecodedLength; step++) {
        const inputIds = new Tensor(
          "int64",
          BigInt64Array.from(inputIdsArray),
          [1, inputIdsArray.length],
        );

        const decoderFeeds = {
          input_ids: inputIds,
          encoder_hidden_states: encoderOutput, // Reusing encoder state
        };
        const decoderOutputs = await this.decoder.run(decoderFeeds);

        // Logits dimensions: [1, seq_length, vocab_size]
        const logits = decoderOutputs.logits.data as Float32Array;
        const dims = decoderOutputs.logits.dims;
        const seqLen = Number(dims[1]);
        const vocabSize = Number(dims[2]);
        const offset = (seqLen - 1) * vocabSize;

        let maxVal = -Infinity;
        let maxIdx = -1;
        for (let i = 0; i < vocabSize; i++) {
          const val = logits[offset + i];
          if (val > maxVal) {
            maxVal = val;
            maxIdx = i;
          }
        }

        totalConfidence += 1.0;

        if (maxIdx === 2) {
          // EOS token
          break;
        }

        inputIdsArray.push(BigInt(maxIdx));
      }

      // Decode the generated token IDs starting after SOS
      const generatedIds = inputIdsArray.slice(1).map(Number);
      const decodedText = this.tokenizer.decode(generatedIds);

      if (!decodedText || decodedText.trim() === "") {
        return [];
      }

      // Output the entire decoded sequence as a single tracked phrase
      const avgConfidence = totalConfidence / inputIdsArray.length;
      const currentTime = Date.now();

      return [
        {
          word: decodedText.trim(),
          startMs: currentTime,
          endMs: currentTime + (WINDOW_SAMP / SAMPLE_RATE) * 1000,
          confidence: avgConfidence,
        },
      ];
    } catch (error) {
      console.error("Moonshine inference failed:", error);
      return [];
    }
  }

  /**
   * Append PCM samples to ring buffer and run inference when ready
   * @param samples - Float32Array of audio samples at 16kHz
   * @returns Array of WordToken with timestamps
   */
  async feedPcm(samples: Float32Array): Promise<WordToken[]> {
    console.log(`[STTEngine] Received ${samples.length} samples`);
    if (!this.isInitialized) {
      throw new Error("STT engine not initialized");
    }

    const results: WordToken[] = [];

    for (let i = 0; i < samples.length; i++) {
      // Write sample to ring buffer
      this.ringBuffer[this.writePos] = samples[i];
      this.writePos = (this.writePos + 1) % WINDOW_SAMP;

      // Update total samples processed
      this.totalSamplesProcessed++;

      // Check if we should run inference
      if (this.shouldRunInference()) {
        console.log(
          `[STTEngine] Running inference! bufferWritePos=${this.writePos}, totalSamples=${this.totalSamplesProcessed}`,
        );
        // Extract window for inference
        const audioWindow = this.extractWindow();

        // Run Moonshine inference
        const words = await this.runMoonshineInference(audioWindow);
        console.log(
          `[STTEngine] Inference completed. Found ${words.length} words.`,
        );
        results.push(...words);

        // Update read position (hop size)
        this.readPos = (this.readPos + HOP_SAMP) % WINDOW_SAMP;
        this.lastInferenceTime = this.totalSamplesProcessed;

        // Mark buffer as full if we've wrapped around
        if (!this.bufferFull && this.writePos < this.readPos) {
          this.bufferFull = true;
        }
      }
    }

    return results;
  }

  /**
   * Determine if we should run inference based on hop size
   */
  private shouldRunInference(): boolean {
    if (!this.bufferFull) {
      // Run inference when buffer first fills up
      return this.writePos === 0 && this.totalSamplesProcessed >= WINDOW_SAMP;
    } else {
      // Run inference based on hop size
      const samplesSinceLastInference =
        this.totalSamplesProcessed - this.lastInferenceTime;
      return samplesSinceLastInference >= HOP_SAMP;
    }
  }

  /**
   * Get current buffer statistics
   */
  getBufferStats(): {
    writePos: number;
    readPos: number;
    bufferFull: boolean;
    totalSamples: number;
    windowSize: number;
    hopSize: number;
    sampleRate: number;
  } {
    return {
      writePos: this.writePos,
      readPos: this.readPos,
      bufferFull: this.bufferFull,
      totalSamples: this.totalSamplesProcessed,
      windowSize: WINDOW_SAMP,
      hopSize: HOP_SAMP,
      sampleRate: SAMPLE_RATE,
    };
  }

  /**
   * Clear the ring buffer and reset state
   */
  clear(): void {
    this.ringBuffer.fill(0);
    this.writePos = 0;
    this.readPos = 0;
    this.bufferFull = false;
    this.totalSamplesProcessed = 0;
    this.lastInferenceTime = 0;
  }

  /**
   * Get engine statistics
   */
  getStats(): {
    isInitialized: boolean;
    hasEncoder: boolean;
    hasDecoder: boolean;
    sampleRate: number;
    windowSize: number;
    hopSize: number;
    windowDurationMs: number;
    hopDurationMs: number;
  } {
    return {
      isInitialized: this.isInitialized,
      hasEncoder: this.encoder !== null,
      hasDecoder: this.decoder !== null,
      sampleRate: SAMPLE_RATE,
      windowSize: WINDOW_SAMP,
      hopSize: HOP_SAMP,
      windowDurationMs: (WINDOW_SAMP / SAMPLE_RATE) * 1000,
      hopDurationMs: (HOP_SAMP / SAMPLE_RATE) * 1000,
    };
  }

  /**
   * Get current buffer content for debugging
   */
  getBufferContent(): Float32Array {
    return this.ringBuffer.slice();
  }

  /**
   * Get current window content for debugging
   */
  getCurrentWindow(): Float32Array {
    return this.extractWindow();
  }

  /**
   * Dispose of resources
   */
  dispose(): void {
    // ONNX InferenceSession doesn't have a dispose method in the web version
    // Just clear our references
    this.encoder = null;
    this.decoder = null;
    this.clear();
    this.isInitialized = false;
  }
}
