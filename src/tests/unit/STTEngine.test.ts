// STT Engine Unit Tests
// LingoHands MVP - Tests ring buffer wrap-around and windowing logic

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { STTEngine, WordToken } from '../../ml/STTEngine';

// Mock ONNX Runtime Web
class MockInferenceSession {
  static create = vi.fn().mockResolvedValue(new MockInferenceSession());
  
  async run(feeds: any): Promise<any> {
    // Mock encoder output
    if (feeds.input_audio) {
      return {
        encoder_output: {
          data: new Float32Array(512).fill(0.1)
        }
      };
    }
    
    // Mock decoder output with tokens
    if (feeds.encoder_output) {
      // Create mock token sequence that forms words
      const tokens = new Float32Array(100);
      
      // Simulate word boundaries with token patterns
      // Word 1: "hello" (tokens 0-4)
      tokens[0] = 0.8; // h
      tokens[1] = 0.7; // e
      tokens[2] = 0.9; // l
      tokens[3] = 0.85; // l
      tokens[4] = 0.75; // o
      tokens[5] = 0.05; // silence
      
      // Word 2: "world" (tokens 6-10)
      tokens[6] = 0.95; // w
      tokens[7] = 0.8; // o
      tokens[8] = 0.7; // r
      tokens[9] = 0.85; // l
      tokens[10] = 0.9; // d
      tokens[11] = 0.05; // silence
      
      return {
        tokens: {
          data: tokens
        }
      };
    }
    
    return {};
  }
}

class MockTensor {
  constructor(type: string, data: Float32Array, dims: number[]) {
    // Mock tensor
  }
}

// Mock model store
const mockModelStore = {
  get: vi.fn().mockResolvedValue(new ArrayBuffer(1000000))
};

// Mock ONNX imports
vi.mock('onnxruntime-web', () => ({
  InferenceSession: MockInferenceSession,
  Tensor: MockTensor
}));

vi.mock('../../ml/ModelStore', () => ({
  modelStore: mockModelStore
}));

describe('STTEngine', () => {
  let engine: STTEngine;

  beforeEach(async () => {
    engine = new STTEngine();
    await engine.init();
  });

  afterEach(() => {
    engine.dispose();
  });

  describe('Initialization', () => {
    it('should initialize successfully', async () => {
      const newEngine = new STTEngine();
      await newEngine.init();
      
      const stats = newEngine.getStats();
      expect(stats.isInitialized).toBe(true);
      expect(stats.hasEncoder).toBe(true);
      expect(stats.hasDecoder).toBe(true);
      expect(stats.sampleRate).toBe(16000);
      expect(stats.windowSize).toBe(24000);
      expect(stats.hopSize).toBe(8000);
      expect(stats.windowDurationMs).toBe(1500);
      expect(stats.hopDurationMs).toBe(500);
      
      newEngine.dispose();
    });

    it('should not initialize twice', async () => {
      await engine.init(); // Second initialization
      
      const stats = engine.getStats();
      expect(stats.isInitialized).toBe(true);
      expect(mockModelStore.get).toHaveBeenCalledTimes(2); // encoder + decoder
    });
  });

  describe('Ring Buffer Wrap-Around', () => {
    it('should handle initial buffer filling', async () => {
      const samples = new Float32Array(24000); // Exactly one window
      samples.fill(0.5);
      
      const results = await engine.feedPcm(samples);
      
      const stats = engine.getBufferStats();
      expect(stats.totalSamples).toBe(24000);
      expect(stats.writePos).toBe(0); // Should wrap around
      expect(stats.bufferFull).toBe(true);
      
      // Should have run inference once
      expect(results.length).toBeGreaterThan(0);
    });

    it('should handle wrap-around correctly', async () => {
      // Feed more than one window to trigger wrap-around
      const samples = new Float32Array(30000); // More than one window
      samples.fill((i) => i * 0.001);
      
      const results = await engine.feedPcm(samples);
      
      const stats = engine.getBufferStats();
      expect(stats.totalSamples).toBe(30000);
      expect(stats.writePos).toBe(6000); // 30000 % 24000
      expect(stats.bufferFull).toBe(true);
      
      // Should have run inference multiple times
      expect(results.length).toBeGreaterThan(0);
    });

    it('should maintain circular buffer integrity', async () => {
      const firstBatch = new Float32Array(12000); // Half window
      firstBatch.fill(0.1);
      
      const secondBatch = new Float32Array(12000); // Complete the window
      secondBatch.fill(0.2);
      
      // Feed first batch
      await engine.feedPcm(firstBatch);
      
      let stats = engine.getBufferStats();
      expect(stats.writePos).toBe(12000);
      expect(stats.bufferFull).toBe(false);
      
      // Feed second batch to complete window
      const results = await engine.feedPcm(secondBatch);
      
      stats = engine.getBufferStats();
      expect(stats.writePos).toBe(0); // Should wrap to start
      expect(stats.bufferFull).toBe(true);
      expect(results.length).toBeGreaterThan(0);
    });

    it('should handle multiple wrap-around cycles', async () => {
      const samples = new Float32Array(100000); // Multiple windows
      samples.fill((i) => Math.sin(i * 0.001));
      
      const results = await engine.feedPcm(samples);
      
      const stats = engine.getBufferStats();
      expect(stats.totalSamples).toBe(100000);
      expect(stats.writePos).toBe(100000 % 24000); // Should be 4000
      expect(stats.bufferFull).toBe(true);
      
      // Should have run inference multiple times
      expect(results.length).toBeGreaterThan(0);
    });

    it('should preserve data across wrap boundaries', async () => {
      // Create distinctive pattern to verify data integrity
      const samples = new Float32Array(48000); // Two windows
      for (let i = 0; i < samples.length; i++) {
        samples[i] = i * 0.0001;
      }
      
      await engine.feedPcm(samples);
      
      // Check buffer content
      const bufferContent = engine.getBufferContent();
      expect(bufferContent.length).toBe(24000);
      
      // Verify some values are preserved correctly
      expect(bufferContent[0]).toBeCloseTo(24000 * 0.0001, 5); // First sample of second window
      expect(bufferContent[23999]).toBeCloseTo(47999 * 0.0001, 5); // Last sample
    });
  });

  describe('Windowing Logic', () => {
    it('should apply Hann window correctly', async () => {
      // Create a simple test signal
      const samples = new Float32Array(24000);
      samples.fill(1.0); // Constant signal
      
      await engine.feedPcm(samples);
      
      // Get the current window
      const window = engine.getCurrentWindow();
      
      // Hann window should have specific shape
      // First and last samples should be near 0
      expect(window[0]).toBeCloseTo(0, 5);
      expect(window[23999]).toBeCloseTo(0, 5);
      
      // Middle sample should be near 1
      expect(window[12000]).toBeCloseTo(1, 5);
    });

    it('should extract window correctly when buffer not full', async () => {
      const newEngine = new STTEngine();
      await newEngine.init();
      
      // Feed partial buffer
      const samples = new Float32Array(10000);
      samples.fill((i) => i * 0.001);
      
      await newEngine.feedPcm(samples);
      
      const window = newEngine.getCurrentWindow();
      
      // First part should have data, rest should be zeros
      expect(window[0]).toBeCloseTo(0, 5);
      expect(window[9999]).toBeCloseTo(9.999, 5);
      expect(window[10000]).toBe(0); // Should be zero
      expect(window[23999]).toBe(0); // Should be zero
      
      newEngine.dispose();
    });

    it('should extract window correctly when buffer full', async () => {
      // Fill buffer completely
      const samples = new Float32Array(24000);
      samples.fill((i) => i * 0.001);
      
      await engine.feedPcm(samples);
      
      const window = engine.getCurrentWindow();
      
      // Should contain the buffered data
      expect(window[0]).toBeCloseTo(0, 5);
      expect(window[23999]).toBeCloseTo(23.999, 5);
    });

    it('should handle circular window extraction', async () => {
      // Feed data that causes wrap-around
      const samples = new Float32Array(30000);
      samples.fill((i) => i * 0.001);
      
      await engine.feedPcm(samples);
      
      const window = engine.getCurrentWindow();
      
      // Window should contain circular data
      // Should start from readPos and wrap around
      expect(window.length).toBe(24000);
      
      // Verify window contains expected circular data
      const bufferContent = engine.getBufferContent();
      const stats = engine.getBufferStats();
      
      // Window should start from readPos
      for (let i = 0; i < 24000; i++) {
        const expectedPos = (stats.readPos + i) % 24000;
        expect(window[i]).toBeCloseTo(bufferContent[expectedPos], 5);
      }
    });

    it('should maintain window timing accuracy', async () => {
      const samples = new Float32Array(48000); // Two windows
      samples.fill((i) => i * 0.0001);
      
      const results = await engine.feedPcm(samples);
      
      // Should have results from multiple windows
      expect(results.length).toBeGreaterThan(0);
      
      // Check timestamp consistency
      if (results.length >= 2) {
        const firstWord = results[0];
        const lastWord = results[results.length - 1];
        
        // Timestamps should be reasonable
        expect(firstWord.startMs).toBeGreaterThanOrEqual(0);
        expect(firstWord.endMs).toBeGreaterThanOrEqual(firstWord.startMs);
        expect(lastWord.startMs).toBeGreaterThanOrEqual(firstWord.startMs);
        expect(lastWord.endMs).toBeGreaterThanOrEqual(lastWord.startMs);
        
        // Confidence should be in valid range
        expect(firstWord.confidence).toBeGreaterThanOrEqual(0);
        expect(firstWord.confidence).toBeLessThanOrEqual(1);
      }
    });
  });

  describe('Hop Size Logic', () => {
    it('should respect hop size between inferences', async () => {
      // Feed exactly one window + hop size
      const samples = new Float32Array(32000); // 24000 + 8000
      samples.fill((i) => i * 0.001);
      
      const results = await engine.feedPcm(samples);
      
      const stats = engine.getBufferStats();
      expect(stats.totalSamples).toBe(32000);
      
      // Should have run inference twice
      // Once when buffer filled, once after hop size
      expect(results.length).toBeGreaterThan(0);
      
      // Read position should have advanced by hop size
      expect(stats.readPos).toBe(8000);
    });

    it('should handle multiple hops correctly', async () => {
      // Feed multiple windows with hops
      const samples = new Float32Array(56000); // 2.33 windows
      samples.fill((i) => i * 0.001);
      
      const results = await engine.feedPcm(samples);
      
      const stats = engine.getBufferStats();
      expect(stats.totalSamples).toBe(56000);
      
      // Should have run inference multiple times
      expect(results.length).toBeGreaterThan(0);
      
      // Read position should reflect multiple hops
      // 56000 - 24000 = 32000 samples processed after initial fill
      // 32000 / 8000 = 4 hops
      expect(stats.readPos).toBe((4 * 8000) % 24000); // Should be 8000
    });

    it('should not run inference before hop size is reached', async () => {
      // Feed exactly one window
      const samples = new Float32Array(24000);
      samples.fill(0.5);
      
      const results = await engine.feedPcm(samples);
      
      // Should have run inference once (when buffer filled)
      expect(results.length).toBeGreaterThan(0);
      
      const stats = engine.getBufferStats();
      expect(stats.readPos).toBe(0); // Should not have advanced yet
      
      // Feed less than hop size
      const additionalSamples = new Float32Array(4000); // Less than 8000
      additionalSamples.fill(0.6);
      
      const additionalResults = await engine.feedPcm(additionalSamples);
      
      // Should not have run additional inference
      expect(additionalResults.length).toBe(0);
      
      const updatedStats = engine.getBufferStats();
      expect(updatedStats.readPos).toBe(0); // Still no hop
    });
  });

  describe('Buffer Management', () => {
    it('should clear buffer correctly', async () => {
      // Fill buffer with data
      const samples = new Float32Array(24000);
      samples.fill(0.5);
      
      await engine.feedPcm(samples);
      
      let stats = engine.getBufferStats();
      expect(stats.totalSamples).toBe(24000);
      expect(stats.writePos).toBe(0);
      expect(stats.bufferFull).toBe(true);
      
      // Clear buffer
      engine.clear();
      
      stats = engine.getBufferStats();
      expect(stats.totalSamples).toBe(0);
      expect(stats.writePos).toBe(0);
      expect(stats.readPos).toBe(0);
      expect(stats.bufferFull).toBe(false);
      
      // Buffer content should be zeros
      const bufferContent = engine.getBufferContent();
      expect(bufferContent.every(v => v === 0)).toBe(true);
    });

    it('should provide accurate buffer statistics', async () => {
      const samples = new Float32Array(30000);
      samples.fill((i) => i * 0.001);
      
      await engine.feedPcm(samples);
      
      const stats = engine.getBufferStats();
      expect(stats.windowSize).toBe(24000);
      expect(stats.hopSize).toBe(8000);
      expect(stats.sampleRate).toBe(16000);
      expect(stats.totalSamples).toBe(30000);
      expect(stats.writePos).toBe(6000);
      expect(stats.readPos).toBe(8000);
      expect(stats.bufferFull).toBe(true);
    });

    it('should handle empty buffer correctly', async () => {
      const newEngine = new STTEngine();
      await newEngine.init();
      
      const stats = newEngine.getBufferStats();
      expect(stats.totalSamples).toBe(0);
      expect(stats.writePos).toBe(0);
      expect(stats.readPos).toBe(0);
      expect(stats.bufferFull).toBe(false);
      
      const window = newEngine.getCurrentWindow();
      expect(window.every(v => v === 0)).toBe(true);
      
      newEngine.dispose();
    });
  });

  describe('Error Handling', () => {
    it('should throw error when feeding to uninitialized engine', async () => {
      const uninitializedEngine = new STTEngine();
      
      const samples = new Float32Array(1000);
      samples.fill(0.5);
      
      await expect(uninitializedEngine.feedPcm(samples)).rejects.toThrow('STT engine not initialized');
    });

    it('should handle inference errors gracefully', async () => {
      // Mock inference error
      MockInferenceSession.prototype.run = vi.fn().mockRejectedValue(new Error('Inference failed'));
      
      const samples = new Float32Array(24000);
      samples.fill(0.5);
      
      // Should return empty array instead of throwing
      const results = await engine.feedPcm(samples);
      expect(results).toEqual([]);
    });

    it('should handle initialization errors', async () => {
      // Mock model loading error
      mockModelStore.get.mockRejectedValueOnce(new Error('Model load failed'));
      
      const newEngine = new STTEngine();
      await expect(newEngine.init()).rejects.toThrow('STT engine initialization failed');
    });
  });

  describe('Word Token Processing', () => {
    it('should generate word tokens with correct structure', async () => {
      const samples = new Float32Array(24000);
      samples.fill(0.5);
      
      const results = await engine.feedPcm(samples);
      
      expect(results.length).toBeGreaterThan(0);
      
      for (const token of results) {
        expect(token).toHaveProperty('word');
        expect(token).toHaveProperty('startMs');
        expect(token).toHaveProperty('endMs');
        expect(token).toHaveProperty('confidence');
        
        expect(typeof token.word).toBe('string');
        expect(typeof token.startMs).toBe('number');
        expect(typeof token.endMs).toBe('number');
        expect(typeof token.confidence).toBe('number');
        
        expect(token.startMs).toBeLessThanOrEqual(token.endMs);
        expect(token.confidence).toBeGreaterThanOrEqual(0);
        expect(token.confidence).toBeLessThanOrEqual(1);
      }
    });

    it('should filter out very short words', async () => {
      // Mock tokens that would create very short words
      MockInferenceSession.prototype.run = vi.fn().mockImplementation((feeds) => {
        if (feeds.encoder_output) {
          const tokens = new Float32Array(100);
          tokens[0] = 0.8; // Single character
          tokens[1] = 0.05; // Silence
          return { tokens: { data: tokens } };
        }
        return { encoder_output: { data: new Float32Array(512) } };
      });
      
      const samples = new Float32Array(24000);
      samples.fill(0.5);
      
      const results = await engine.feedPcm(samples);
      
      // Should filter out single-character words
      expect(results.length).toBe(0);
    });
  });

  describe('Resource Management', () => {
    it('should dispose properly', () => {
      const statsBefore = engine.getStats();
      expect(statsBefore.isInitialized).toBe(true);
      expect(statsBefore.hasEncoder).toBe(true);
      expect(statsBefore.hasDecoder).toBe(true);
      
      engine.dispose();
      
      const statsAfter = engine.getStats();
      expect(statsAfter.isInitialized).toBe(false);
      expect(statsAfter.hasEncoder).toBe(false);
      expect(statsAfter.hasDecoder).toBe(false);
    });

    it('should handle multiple dispose calls', () => {
      // Should not throw error
      engine.dispose();
      engine.dispose();
      engine.dispose();
      
      const stats = engine.getStats();
      expect(stats.isInitialized).toBe(false);
    });
  });

  describe('Ring Buffer Edge Cases', () => {
    it('should handle buffer overflow gracefully', async () => {
      // Feed massive amount of data to test buffer stability
      const massiveSamples = new Float32Array(1000000); // ~62.5 seconds
      massiveSamples.fill((i) => Math.sin(i * 0.0001) * 0.1);
      
      const results = await engine.feedPcm(massiveSamples);
      
      const stats = engine.getBufferStats();
      expect(stats.totalSamples).toBe(1000000);
      expect(stats.writePos).toBe(1000000 % 24000);
      expect(stats.bufferFull).toBe(true);
      
      // Should still produce results
      expect(results.length).toBeGreaterThan(0);
    });

    it('should handle zero-length audio input', async () => {
      const emptySamples = new Float32Array(0);
      
      const results = await engine.feedPcm(emptySamples);
      
      // Should handle gracefully
      expect(results).toEqual([]);
      
      const stats = engine.getBufferStats();
      expect(stats.totalSamples).toBe(0);
    });

    it('should handle single sample input', async () => {
      const singleSample = new Float32Array(1);
      singleSample[0] = 0.5;
      
      const results = await engine.feedPcm(singleSample);
      
      // Should not run inference yet
      expect(results).toEqual([]);
      
      const stats = engine.getBufferStats();
      expect(stats.totalSamples).toBe(1);
      expect(stats.writePos).toBe(1);
    });

    it('should handle very small audio chunks', async () => {
      const smallChunks = [
        new Float32Array(100).fill(0.1),
        new Float32Array(200).fill(0.2),
        new Float32Array(300).fill(0.3),
      ];
      
      let allResults: WordToken[] = [];
      
      for (const chunk of smallChunks) {
        const results = await engine.feedPcm(chunk);
        allResults.push(...results);
      }
      
      // Should accumulate without errors
      const stats = engine.getBufferStats();
      expect(stats.totalSamples).toBe(600); // 100 + 200 + 300
      
      // Should not have run inference yet (not enough for full window)
      expect(allResults.length).toBe(0);
    });

    it('should maintain buffer integrity after wrap-around', async () => {
      // Create distinctive pattern for verification
      const pattern1 = new Float32Array(12000).fill(0.1);
      const pattern2 = new Float32Array(12000).fill(0.2);
      const pattern3 = new Float32Array(12000).fill(0.3);
      
      // Fill buffer with pattern1 + pattern2
      await engine.feedPcm(pattern1);
      await engine.feedPcm(pattern2);
      
      let stats = engine.getBufferStats();
      expect(stats.writePos).toBe(0); // Should be wrapped
      expect(stats.bufferFull).toBe(true);
      
      // Add pattern3 (should overwrite pattern1)
      await engine.feedPcm(pattern3);
      
      stats = engine.getBufferStats();
      expect(stats.writePos).toBe(12000);
      
      // Buffer should contain pattern2 + pattern3
      const buffer = engine.getBufferContent();
      expect(buffer[0]).toBeCloseTo(0.2, 5); // pattern2
      expect(buffer[11999]).toBeCloseTo(0.2, 5); // end of pattern2
      expect(buffer[12000]).toBeCloseTo(0.3, 5); // pattern3
      expect(buffer[23999]).toBeCloseTo(0.3, 5); // end of pattern3
    });
  });

  describe('Windowing Edge Cases', () => {
    it('should handle NaN values in audio input', async () => {
      const samples = new Float32Array(24000);
      samples.fill(0.5);
      samples[1000] = NaN;
      samples[5000] = NaN;
      samples[10000] = NaN;
      
      const results = await engine.feedPcm(samples);
      
      // Should handle NaN values gracefully
      expect(results.length).toBeGreaterThanOrEqual(0);
      
      const window = engine.getCurrentWindow();
      // NaN values should be replaced or handled
      expect(window.some(isNaN)).toBe(false);
    });

    it('should handle infinity values in audio input', async () => {
      const samples = new Float32Array(24000);
      samples.fill(0.5);
      samples[1000] = Infinity;
      samples[5000] = -Infinity;
      
      const results = await engine.feedPcm(samples);
      
      // Should handle infinity values gracefully
      expect(results.length).toBeGreaterThanOrEqual(0);
      
      const window = engine.getCurrentWindow();
      // Infinity values should be replaced or handled
      expect(window.some(v => !isFinite(v))).toBe(false);
    });

    it('should handle very large amplitude values', async () => {
      const samples = new Float32Array(24000);
      samples.fill(1000.0); // Very large amplitude
      
      const results = await engine.feedPcm(samples);
      
      // Should handle large values (likely clipped)
      expect(results.length).toBeGreaterThanOrEqual(0);
      
      const window = engine.getCurrentWindow();
      // Values should be within reasonable range
      expect(window.every(v => Math.abs(v) <= 1.0)).toBe(true);
    });

    it('should apply window function correctly at boundaries', async () => {
      // Create a step function to test windowing
      const samples = new Float32Array(24000);
      samples.fill(1.0); // Constant signal
      
      await engine.feedPcm(samples);
      
      const window = engine.getCurrentWindow();
      
      // Hann window should taper to zero at boundaries
      expect(window[0]).toBeCloseTo(0, 5);
      expect(window[1]).toBeCloseTo(0.0001, 5); // Very small
      expect(window[10]).toBeCloseTo(0.001, 5); // Small but increasing
      
      expect(window[23999]).toBeCloseTo(0, 5);
      expect(window[23998]).toBeCloseTo(0.0001, 5);
      expect(window[23989]).toBeCloseTo(0.001, 5);
      
      // Center should be near 1
      expect(window[12000]).toBeCloseTo(1, 5);
    });

    it('should handle window extraction during active writing', async () => {
      // Feed data while simultaneously extracting windows
      const samples = new Float32Array(48000); // Two windows
      samples.fill((i) => i * 0.0001);
      
      // Feed in chunks to test concurrent access
      const chunk1 = samples.slice(0, 12000);
      const chunk2 = samples.slice(12000, 24000);
      const chunk3 = samples.slice(24000, 36000);
      const chunk4 = samples.slice(36000);
      
      await engine.feedPcm(chunk1);
      const window1 = engine.getCurrentWindow();
      
      await engine.feedPcm(chunk2);
      const window2 = engine.getCurrentWindow();
      
      await engine.feedPcm(chunk3);
      const window3 = engine.getCurrentWindow();
      
      await engine.feedPcm(chunk4);
      const window4 = engine.getCurrentWindow();
      
      // All windows should be valid
      expect(window1.length).toBe(24000);
      expect(window2.length).toBe(24000);
      expect(window3.length).toBe(24000);
      expect(window4.length).toBe(24000);
      
      // Windows should show progression of data
      expect(window1[0]).toBeCloseTo(0, 5);
      expect(window4[12000]).toBeCloseTo(4.7999, 5);
    });
  });

  describe('Performance Characteristics', () => {
    it('should handle large audio chunks efficiently', async () => {
      const largeSamples = new Float32Array(100000); // ~6.25 seconds
      largeSamples.fill((i) => Math.sin(i * 0.001) * 0.5);
      
      const startTime = performance.now();
      const results = await engine.feedPcm(largeSamples);
      const endTime = performance.now();
      
      const processingTime = endTime - startTime;
      
      // Should complete in reasonable time
      expect(processingTime).toBeLessThan(1000); // Less than 1 second
      
      // Should have processed all samples
      const stats = engine.getBufferStats();
      expect(stats.totalSamples).toBe(100000);
      
      // Should have generated results
      expect(results.length).toBeGreaterThan(0);
    });

    it('should maintain consistent timing across multiple calls', async () => {
      const processingTimes: number[] = [];
      
      for (let i = 0; i < 5; i++) {
        const samples = new Float32Array(24000);
        samples.fill((i) => i * 0.001);
        
        const startTime = performance.now();
        await engine.feedPcm(samples);
        const endTime = performance.now();
        
        processingTimes.push(endTime - startTime);
      }
      
      // Processing times should be relatively consistent
      const avgTime = processingTimes.reduce((sum, time) => sum + time, 0) / processingTimes.length;
      const maxTime = Math.max(...processingTimes);
      const minTime = Math.min(...processingTimes);
      
      // Should not have extreme variations
      expect(maxTime - avgTime).toBeLessThan(avgTime * 0.5); // Max within 50% of average
      expect(avgTime - minTime).toBeLessThan(avgTime * 0.5); // Min within 50% of average
    });

    it('should handle memory efficiently with continuous processing', async () => {
      // Process many small chunks to test memory management
      const chunkSize = 8000; // Hop size
      const numChunks = 50;
      
      const initialMemory = performance.memory?.usedJSHeapSize || 0;
      
      for (let i = 0; i < numChunks; i++) {
        const chunk = new Float32Array(chunkSize);
        chunk.fill((i) => Math.sin(i * 0.1) * 0.5);
        
        await engine.feedPcm(chunk);
      }
      
      const finalMemory = performance.memory?.usedJSHeapSize || 0;
      const memoryIncrease = finalMemory - initialMemory;
      
      // Memory increase should be reasonable (less than 10MB)
      expect(memoryIncrease).toBeLessThan(10 * 1024 * 1024);
      
      const stats = engine.getBufferStats();
      expect(stats.totalSamples).toBe(chunkSize * numChunks);
    });
  });
});
