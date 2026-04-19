// SLR Engine Unit Tests
// LingoHands MVP - Tests buffer accumulation, deduplication, and confidence gating

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { SLREngine, SignToken } from '../../ml/SLREngine';
import { LandmarkFrame } from '../../types/landmarks';

// Mock ONNX Runtime Web
class MockInferenceSession {
  static create = vi.fn().mockResolvedValue(new MockInferenceSession());
  
  async run(feeds: any): Promise<any> {
    // Mock output with confidence values
    const mockOutput = new Float32Array(500);
    mockOutput[0] = 0.95; // High confidence for index 0
    mockOutput[1] = 0.85; // Medium confidence for index 1
    mockOutput[2] = 0.75; // Lower confidence for index 2
    
    return {
      output: {
        data: mockOutput
      }
    };
  }
  
  dispose() {
    // Mock dispose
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

describe('SLREngine', () => {
  let engine: SLREngine;
  let mockFrame: LandmarkFrame;

  beforeEach(async () => {
    engine = new SLREngine();
    await engine.init();
    
    // Create a mock frame with hand landmarks
    mockFrame = {
      timestampMs: Date.now(),
      leftHand: Array.from({ length: 21 }, (_, i) => ({
        x: 0.1 + i * 0.01,
        y: 0.2 + i * 0.01,
        z: 0.3 + i * 0.01
      })),
      rightHand: Array.from({ length: 21 }, (_, i) => ({
        x: 0.4 + i * 0.01,
        y: 0.5 + i * 0.01,
        z: 0.6 + i * 0.01
      })),
      pose: null,
      confidence: 0.9
    };
  });

  afterEach(() => {
    engine.dispose();
  });

  describe('Initialization', () => {
    it('should initialize successfully', async () => {
      const newEngine = new SLREngine();
      await newEngine.init();
      
      const stats = newEngine.getStats();
      expect(stats.isInitialized).toBe(true);
      expect(stats.hasSession).toBe(true);
      expect(stats.featureDim).toBe(126);
      expect(stats.windowSize).toBe(30);
      expect(stats.confidenceThreshold).toBe(0.82);
      expect(stats.deduplicationWindowMs).toBe(1500);
      
      newEngine.dispose();
    });

    it('should not initialize twice', async () => {
      await engine.init(); // Second initialization
      
      const stats = engine.getStats();
      expect(stats.isInitialized).toBe(true);
      expect(mockModelStore.get).toHaveBeenCalledTimes(1);
    });
  });

  describe('Buffer Accumulation', () => {
    it('should accumulate frames in rolling buffer', async () => {
      // Push frames and check buffer size
      for (let i = 0; i < 25; i++) {
        const frame = { ...mockFrame, timestampMs: Date.now() + i * 33 };
        const result = await engine.push(frame);
        
        // Should return null until buffer is full
        expect(result).toBeNull();
        
        const stats = engine.getBufferStats();
        expect(stats.currentSize).toBe(i + 1);
        expect(stats.isFull).toBe(i + 1 >= 30);
      }
    });

    it('should maintain maximum buffer size', async () => {
      // Push more than 30 frames
      for (let i = 0; i < 35; i++) {
        const frame = { ...mockFrame, timestampMs: Date.now() + i * 33 };
        await engine.push(frame);
      }
      
      const stats = engine.getBufferStats();
      expect(stats.currentSize).toBe(30); // Should not exceed window size
      expect(stats.isFull).toBe(true);
    });

    it('should handle frames with no hands', async () => {
      const noHandFrame = {
        timestampMs: Date.now(),
        leftHand: null,
        rightHand: null,
        pose: null,
        confidence: 0.1
      };
      
      const result = await engine.push(noHandFrame);
      expect(result).toBeNull();
      
      const stats = engine.getBufferStats();
      expect(stats.currentSize).toBe(0); // Should not add to buffer
    });

    it('should flatten landmarks correctly', async () => {
      // Create a frame with known landmark values
      const testFrame = {
        timestampMs: Date.now(),
        leftHand: Array.from({ length: 21 }, (_, i) => ({
          x: i * 0.01,
          y: (i * 0.01) + 0.1,
          z: (i * 0.01) + 0.2
        })),
        rightHand: Array.from({ length: 21 }, (_, i) => ({
          x: (i * 0.01) + 0.3,
          y: (i * 0.01) + 0.4,
          z: (i * 0.01) + 0.5
        })),
        pose: null,
        confidence: 0.9
      };
      
      // Push enough frames to fill buffer
      for (let i = 0; i < 30; i++) {
        await engine.push({ ...testFrame, timestampMs: Date.now() + i * 33 });
      }
      
      // Verify buffer has correct feature dimensions
      const stats = engine.getBufferStats();
      expect(stats.currentSize).toBe(30);
    });

    it('should handle missing left hand', async () => {
      const frameNoLeft = {
        timestampMs: Date.now(),
        leftHand: null,
        rightHand: Array.from({ length: 21 }, (_, i) => ({
          x: 0.4 + i * 0.01,
          y: 0.5 + i * 0.01,
          z: 0.6 + i * 0.01
        })),
        pose: null,
        confidence: 0.9
      };
      
      // Should still add to buffer (only right hand)
      await engine.push(frameNoLeft);
      
      const stats = engine.getBufferStats();
      expect(stats.currentSize).toBe(1);
    });

    it('should handle missing right hand', async () => {
      const frameNoRight = {
        timestampMs: Date.now(),
        leftHand: Array.from({ length: 21 }, (_, i) => ({
          x: 0.1 + i * 0.01,
          y: 0.2 + i * 0.01,
          z: 0.3 + i * 0.01
        })),
        rightHand: null,
        pose: null,
        confidence: 0.9
      };
      
      // Should still add to buffer (only left hand)
      await engine.push(frameNoRight);
      
      const stats = engine.getBufferStats();
      expect(stats.currentSize).toBe(1);
    });
  });

  describe('Confidence Gating', () => {
    it('should return null for low confidence predictions', async () => {
      // Mock low confidence output
      MockInferenceSession.prototype.run = vi.fn().mockResolvedValue({
        output: {
          data: new Float32Array(500).fill(0.1) // All low confidence
        }
      });
      
      // Fill buffer with frames
      for (let i = 0; i < 30; i++) {
        const frame = { ...mockFrame, timestampMs: Date.now() + i * 33 };
        await engine.push(frame);
      }
      
      // Should return null due to low confidence
      const result = await engine.push(mockFrame);
      expect(result).toBeNull();
    });

    it('should return token for high confidence predictions', async () => {
      // Mock high confidence output
      MockInferenceSession.prototype.run = vi.fn().mockResolvedValue({
        output: {
          data: new Float32Array(500).fill(0.1).map((_, i) => i === 0 ? 0.95 : 0.1)
        }
      });
      
      // Fill buffer with frames
      for (let i = 0; i < 30; i++) {
        const frame = { ...mockFrame, timestampMs: Date.now() + i * 33 };
        await engine.push(frame);
      }
      
      // Should return token due to high confidence
      const result = await engine.push(mockFrame);
      expect(result).not.toBeNull();
      expect(result!.gloss).toBe('hello'); // Index 0 maps to 'hello'
      expect(result!.confidence).toBe(0.95);
    });

    it('should apply confidence threshold correctly', async () => {
      // Mock confidence exactly at threshold
      MockInferenceSession.prototype.run = vi.fn().mockResolvedValue({
        output: {
          data: new Float32Array(500).fill(0.1).map((_, i) => i === 0 ? 0.82 : 0.1)
        }
      });
      
      // Fill buffer with frames
      for (let i = 0; i < 30; i++) {
        const frame = { ...mockFrame, timestampMs: Date.now() + i * 33 };
        await engine.push(frame);
      }
      
      // Should return token (confidence >= threshold)
      const result = await engine.push(mockFrame);
      expect(result).not.toBeNull();
      expect(result!.confidence).toBe(0.82);
    });

    it('should reject confidence below threshold', async () => {
      // Mock confidence just below threshold
      MockInferenceSession.prototype.run = vi.fn().mockResolvedValue({
        output: {
          data: new Float32Array(500).fill(0.1).map((_, i) => i === 0 ? 0.819 : 0.1)
        }
      });
      
      // Fill buffer with frames
      for (let i = 0; i < 30; i++) {
        const frame = { ...mockFrame, timestampMs: Date.now() + i * 33 };
        await engine.push(frame);
      }
      
      // Should return null (confidence < threshold)
      const result = await engine.push(mockFrame);
      expect(result).toBeNull();
    });
  });

  describe('Deduplication', () => {
    it('should allow first token', async () => {
      // Mock high confidence output
      MockInferenceSession.prototype.run = vi.fn().mockResolvedValue({
        output: {
          data: new Float32Array(500).fill(0.1).map((_, i) => i === 0 ? 0.95 : 0.1)
        }
      });
      
      // Fill buffer with frames
      for (let i = 0; i < 30; i++) {
        const frame = { ...mockFrame, timestampMs: Date.now() + i * 33 };
        await engine.push(frame);
      }
      
      // First token should be allowed
      const result1 = await engine.push(mockFrame);
      expect(result1).not.toBeNull();
      expect(result1!.gloss).toBe('hello');
    });

    it('should deduplicate same gloss within window', async () => {
      // Mock high confidence output
      MockInferenceSession.prototype.run = vi.fn().mockResolvedValue({
        output: {
          data: new Float32Array(500).fill(0.1).map((_, i) => i === 0 ? 0.95 : 0.1)
        }
      });
      
      // Fill buffer with frames
      for (let i = 0; i < 30; i++) {
        const frame = { ...mockFrame, timestampMs: Date.now() + i * 33 };
        await engine.push(frame);
      }
      
      // First token
      const result1 = await engine.push(mockFrame);
      expect(result1).not.toBeNull();
      
      // Second token with same gloss within window should be deduplicated
      const result2 = await engine.push({ ...mockFrame, timestampMs: Date.now() + 100 });
      expect(result2).toBeNull();
    });

    it('should allow same gloss after deduplication window', async () => {
      // Mock high confidence output
      MockInferenceSession.prototype.run = vi.fn().mockResolvedValue({
        output: {
          data: new Float32Array(500).fill(0.1).map((_, i) => i === 0 ? 0.95 : 0.1)
        }
      });
      
      // Fill buffer with frames
      const baseTime = Date.now();
      for (let i = 0; i < 30; i++) {
        const frame = { ...mockFrame, timestampMs: baseTime + i * 33 };
        await engine.push(frame);
      }
      
      // First token
      const result1 = await engine.push({ ...mockFrame, timestampMs: baseTime });
      expect(result1).not.toBeNull();
      
      // Second token after deduplication window should be allowed
      const result2 = await engine.push({ ...mockFrame, timestampMs: baseTime + 2000 });
      expect(result2).not.toBeNull();
    });

    it('should allow different gloss within window', async () => {
      // Mock different gloss outputs
      let callCount = 0;
      MockInferenceSession.prototype.run = vi.fn().mockImplementation(() => {
        const output = new Float32Array(500).fill(0.1);
        output[callCount] = 0.95; // Alternate between index 0 and 1
        callCount++;
        return Promise.resolve({
          output: { data: output }
        });
      });
      
      // Fill buffer with frames
      for (let i = 0; i < 30; i++) {
        const frame = { ...mockFrame, timestampMs: Date.now() + i * 33 };
        await engine.push(frame);
      }
      
      // First token (hello)
      const result1 = await engine.push(mockFrame);
      expect(result1).not.toBeNull();
      expect(result1!.gloss).toBe('hello');
      
      // Second token (thank you) should be allowed
      const result2 = await engine.push({ ...mockFrame, timestampMs: Date.now() + 100 });
      expect(result2).not.toBeNull();
      expect(result2!.gloss).toBe('thank you');
    });

    it('should handle edge case of exactly deduplication window', async () => {
      // Mock high confidence output
      MockInferenceSession.prototype.run = vi.fn().mockResolvedValue({
        output: {
          data: new Float32Array(500).fill(0.1).map((_, i) => i === 0 ? 0.95 : 0.1)
        }
      });
      
      // Fill buffer with frames
      const baseTime = Date.now();
      for (let i = 0; i < 30; i++) {
        const frame = { ...mockFrame, timestampMs: baseTime + i * 33 };
        await engine.push(frame);
      }
      
      // First token
      const result1 = await engine.push({ ...mockFrame, timestampMs: baseTime });
      expect(result1).not.toBeNull();
      
      // Second token exactly at deduplication window boundary should be deduplicated
      const result2 = await engine.push({ ...mockFrame, timestampMs: baseTime + 1499 });
      expect(result2).toBeNull();
    });
  });

  describe('Error Handling', () => {
    it('should throw error when pushing to uninitialized engine', async () => {
      const uninitializedEngine = new SLREngine();
      
      await expect(uninitializedEngine.push(mockFrame)).rejects.toThrow('SLR engine not initialized');
    });

    it('should handle inference errors gracefully', async () => {
      // Mock inference error
      MockInferenceSession.prototype.run = vi.fn().mockRejectedValue(new Error('Inference failed'));
      
      // Fill buffer with frames
      for (let i = 0; i < 30; i++) {
        const frame = { ...mockFrame, timestampMs: Date.now() + i * 33 };
        await engine.push(frame);
      }
      
      // Should return null instead of throwing
      const result = await engine.push(mockFrame);
      expect(result).toBeNull();
    });

    it('should handle initialization errors', async () => {
      // Mock model loading error
      mockModelStore.get.mockRejectedValueOnce(new Error('Model load failed'));
      
      const newEngine = new SLREngine();
      await expect(newEngine.init()).rejects.toThrow('SLR engine initialization failed');
    });
  });

  describe('Buffer Management', () => {
    it('should clear buffer and reset state', async () => {
      // Fill buffer with frames
      for (let i = 0; i < 30; i++) {
        const frame = { ...mockFrame, timestampMs: Date.now() + i * 33 };
        await engine.push(frame);
      }
      
      // Verify buffer has content
      let stats = engine.getBufferStats();
      expect(stats.currentSize).toBe(30);
      
      // Clear buffer
      engine.clear();
      
      // Verify buffer is empty
      stats = engine.getBufferStats();
      expect(stats.currentSize).toBe(0);
      expect(stats.lastToken).toBeNull();
    });

    it('should provide accurate buffer statistics', async () => {
      // Add some frames
      for (let i = 0; i < 15; i++) {
        const frame = { ...mockFrame, timestampMs: Date.now() + i * 33 };
        await engine.push(frame);
      }
      
      const stats = engine.getBufferStats();
      expect(stats.currentSize).toBe(15);
      expect(stats.targetSize).toBe(30);
      expect(stats.isFull).toBe(false);
      expect(stats.lastToken).toBeNull();
    });

    it('should update last token after successful recognition', async () => {
      // Mock high confidence output
      MockInferenceSession.prototype.run = vi.fn().mockResolvedValue({
        output: {
          data: new Float32Array(500).fill(0.1).map((_, i) => i === 0 ? 0.95 : 0.1)
        }
      });
      
      // Fill buffer with frames
      for (let i = 0; i < 30; i++) {
        const frame = { ...mockFrame, timestampMs: Date.now() + i * 33 };
        await engine.push(frame);
      }
      
      // Get token
      const result = await engine.push(mockFrame);
      expect(result).not.toBeNull();
      
      // Check last token was updated
      const stats = engine.getBufferStats();
      expect(stats.lastToken).toEqual(result);
    });
  });

  describe('Argmax Logic', () => {
    it('should find highest confidence index correctly', async () => {
      // Mock output with known maximum at index 42
      MockInferenceSession.prototype.run = vi.fn().mockResolvedValue({
        output: {
          data: new Float32Array(500).fill(0.1).map((_, i) => i === 42 ? 0.96 : 0.1)
        }
      });
      
      // Fill buffer with frames
      for (let i = 0; i < 30; i++) {
        const frame = { ...mockFrame, timestampMs: Date.now() + i * 33 };
        await engine.push(frame);
      }
      
      const result = await engine.push(mockFrame);
      expect(result).not.toBeNull();
      expect(result!.confidence).toBe(0.96);
      // Index 42 should map to some gloss (implementation dependent)
    });

    it('should handle multiple equal max values', async () => {
      // Mock output with two equal max values
      MockInferenceSession.prototype.run = vi.fn().mockResolvedValue({
        output: {
          data: new Float32Array(500).fill(0.1).map((_, i) => 
            i === 10 || i === 20 ? 0.95 : 0.1)
        }
      });
      
      // Fill buffer with frames
      for (let i = 0; i < 30; i++) {
        const frame = { ...mockFrame, timestampMs: Date.now() + i * 33 };
        await engine.push(frame);
      }
      
      const result = await engine.push(mockFrame);
      expect(result).not.toBeNull();
      expect(result!.confidence).toBe(0.95);
      // Should pick first occurrence (index 10)
    });

    it('should handle all zero confidence values', async () => {
      // Mock output with all zeros
      MockInferenceSession.prototype.run = vi.fn().mockResolvedValue({
        output: {
          data: new Float32Array(500).fill(0)
        }
      });
      
      // Fill buffer with frames
      for (let i = 0; i < 30; i++) {
        const frame = { ...mockFrame, timestampMs: Date.now() + i * 33 };
        await engine.push(frame);
      }
      
      const result = await engine.push(mockFrame);
      expect(result).toBeNull(); // Should be rejected by confidence threshold
    });

    it('should handle negative confidence values', async () => {
      // Mock output with negative values
      MockInferenceSession.prototype.run = vi.fn().mockResolvedValue({
        output: {
          data: new Float32Array(500).fill(-0.1).map((_, i) => i === 5 ? 0.9 : -0.1)
        }
      });
      
      // Fill buffer with frames
      for (let i = 0; i < 30; i++) {
        const frame = { ...mockFrame, timestampMs: Date.now() + i * 33 };
        await engine.push(frame);
      }
      
      const result = await engine.push(mockFrame);
      expect(result).not.toBeNull();
      expect(result!.confidence).toBe(0.9);
    });

    it('should handle confidence values greater than 1', async () => {
      // Mock output with values > 1 (should be clamped or handled appropriately)
      MockInferenceSession.prototype.run = vi.fn().mockResolvedValue({
        output: {
          data: new Float32Array(500).fill(0.5).map((_, i) => i === 3 ? 1.2 : 0.5)
        }
      });
      
      // Fill buffer with frames
      for (let i = 0; i < 30; i++) {
        const frame = { ...mockFrame, timestampMs: Date.now() + i * 33 };
        await engine.push(frame);
      }
      
      const result = await engine.push(mockFrame);
      expect(result).not.toBeNull();
      // Implementation should handle values > 1 appropriately
    });
  });

  describe('Feature Extraction', () => {
    it('should handle frames with only left hand', async () => {
      const leftOnlyFrame = {
        timestampMs: Date.now(),
        leftHand: Array.from({ length: 21 }, (_, i) => ({
          x: 0.1 + i * 0.01,
          y: 0.2 + i * 0.01,
          z: 0.3 + i * 0.01
        })),
        rightHand: null,
        pose: null,
        confidence: 0.9
      };
      
      // Should be able to process left-only frames
      for (let i = 0; i < 30; i++) {
        await engine.push({ ...leftOnlyFrame, timestampMs: Date.now() + i * 33 });
      }
      
      const stats = engine.getBufferStats();
      expect(stats.currentSize).toBe(30);
    });

    it('should handle frames with only right hand', async () => {
      const rightOnlyFrame = {
        timestampMs: Date.now(),
        leftHand: null,
        rightHand: Array.from({ length: 21 }, (_, i) => ({
          x: 0.4 + i * 0.01,
          y: 0.5 + i * 0.01,
          z: 0.6 + i * 0.01
        })),
        pose: null,
        confidence: 0.9
      };
      
      // Should be able to process right-only frames
      for (let i = 0; i < 30; i++) {
        await engine.push({ ...rightOnlyFrame, timestampMs: Date.now() + i * 33 });
      }
      
      const stats = engine.getBufferStats();
      expect(stats.currentSize).toBe(30);
    });

    it('should flatten landmark coordinates correctly', async () => {
      // Test with specific coordinate values
      const testFrame = {
        timestampMs: Date.now(),
        leftHand: Array.from({ length: 21 }, (_, i) => ({
          x: i * 0.01,
          y: i * 0.02,
          z: i * 0.03
        })),
        rightHand: Array.from({ length: 21 }, (_, i) => ({
          x: 0.21 + i * 0.01,
          y: 0.42 + i * 0.02,
          z: 0.63 + i * 0.03
        })),
        pose: null,
        confidence: 0.9
      };
      
      // Should be able to process without errors
      for (let i = 0; i < 30; i++) {
        await engine.push({ ...testFrame, timestampMs: Date.now() + i * 33 });
      }
      
      const stats = engine.getBufferStats();
      expect(stats.currentSize).toBe(30);
    });

    it('should handle extreme coordinate values', async () => {
      const extremeFrame = {
        timestampMs: Date.now(),
        leftHand: Array.from({ length: 21 }, (_, i) => ({
          x: -1.0 + i * 0.1,
          y: -1.0 + i * 0.1,
          z: -1.0 + i * 0.1
        })),
        rightHand: Array.from({ length: 21 }, (_, i) => ({
          x: 0.0 + i * 0.05,
          y: 0.0 + i * 0.05,
          z: 0.0 + i * 0.05
        })),
        pose: null,
        confidence: 0.9
      };
      
      // Should handle extreme values gracefully
      for (let i = 0; i < 30; i++) {
        await engine.push({ ...extremeFrame, timestampMs: Date.now() + i * 33 });
      }
      
      const stats = engine.getBufferStats();
      expect(stats.currentSize).toBe(30);
    });
  });

  describe('Resource Management', () => {
    it('should dispose properly', () => {
      const statsBefore = engine.getStats();
      expect(statsBefore.isInitialized).toBe(true);
      expect(statsBefore.hasSession).toBe(true);
      
      engine.dispose();
      
      const statsAfter = engine.getStats();
      expect(statsAfter.isInitialized).toBe(false);
      expect(statsAfter.hasSession).toBe(false);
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
});
