// LandmarkPipeline Performance Test
// LingoHands MVP - Tests that FRAME message returns LANDMARK within 30ms

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { LandmarkPipeline } from '../../ml/LandmarkPipeline';

// Mock MediaPipe for testing
class MockHolisticLandmarker {
  static createFromOptions = vi.fn().mockResolvedValue(new MockHolisticLandmarker());
  
  detectForVideo(bitmap: ImageBitmap, timestampMs: number) {
    // Simulate MediaPipe processing time
    return {
      leftHandLandmarks: [[
        { x: 0.1, y: 0.2, z: 0.3 },
        { x: 0.2, y: 0.3, z: 0.4 },
        // ... add 19 more landmarks for total of 21
        ...Array.from({ length: 19 }, (_, i) => ({
          x: 0.1 + i * 0.01,
          y: 0.2 + i * 0.01,
          z: 0.3 + i * 0.01
        }))
      ]],
      rightHandLandmarks: [[
        { x: 0.3, y: 0.4, z: 0.5 },
        { x: 0.4, y: 0.5, z: 0.6 },
        // ... add 19 more landmarks for total of 21
        ...Array.from({ length: 19 }, (_, i) => ({
          x: 0.3 + i * 0.01,
          y: 0.4 + i * 0.01,
          z: 0.5 + i * 0.01
        }))
      ]],
      poseLandmarks: [[
        { x: 0.5, y: 0.6, z: 0.7 },
        { x: 0.6, y: 0.7, z: 0.8 },
        // ... add 31 more landmarks for total of 33
        ...Array.from({ length: 31 }, (_, i) => ({
          x: 0.5 + i * 0.01,
          y: 0.6 + i * 0.01,
          z: 0.7 + i * 0.01
        }))
      ]]
    };
  }
}

// Mock FilesetResolver
class MockFilesetResolver {
  static forVisionTasks = vi.fn().mockResolvedValue({});
}

// Mock model store
const mockModelStore = {
  get: vi.fn().mockResolvedValue(new ArrayBuffer(1000000))
};

// Mock MediaPipe imports
vi.mock('@mediapipe/tasks-vision', () => ({
  HolisticLandmarker: MockHolisticLandmarker,
  FilesetResolver: MockFilesetResolver
}));

vi.mock('../../ml/ModelStore', () => ({
  modelStore: mockModelStore
}));

describe('LandmarkPipeline Performance', () => {
  let pipeline: LandmarkPipeline;
  let mockBitmap: ImageBitmap;

  beforeEach(async () => {
    pipeline = new LandmarkPipeline();
    await pipeline.init();
    
    // Create a mock bitmap
    mockBitmap = new ImageBitmap(640, 480);
  });

  afterEach(() => {
    pipeline.dispose();
  });

  it('should process FRAME and return LANDMARK within 30ms', async () => {
    const timestampMs = Date.now();
    
    // Measure processing time
    const startTime = performance.now();
    
    const result = pipeline.process(mockBitmap, timestampMs);
    
    const endTime = performance.now();
    const processingTime = endTime - startTime;
    
    // Verify processing time is within acceptable limit
    expect(processingTime).toBeLessThan(30);
    
    // Verify result structure
    expect(result).toHaveProperty('timestampMs', timestampMs);
    expect(result).toHaveProperty('leftHand');
    expect(result).toHaveProperty('rightHand');
    expect(result).toHaveProperty('pose');
    expect(result).toHaveProperty('confidence');
    
    // Verify landmark data
    expect(result.leftHand).toHaveLength(21);
    expect(result.rightHand).toHaveLength(21);
    expect(result.pose).toHaveLength(33);
    
    // Verify landmark structure
    expect(result.leftHand![0]).toHaveProperty('x');
    expect(result.leftHand![0]).toHaveProperty('y');
    expect(result.leftHand![0]).toHaveProperty('z');
    
    // Verify confidence calculation
    expect(result.confidence).toBeGreaterThan(0);
    expect(result.confidence).toBeLessThanOrEqual(1);
    
    console.log(`Processing time: ${processingTime.toFixed(2)}ms`);
  });

  it('should handle multiple consecutive frames efficiently', async () => {
    const frameCount = 10;
    const processingTimes: number[] = [];
    
    for (let i = 0; i < frameCount; i++) {
      const startTime = performance.now();
      
      const result = pipeline.process(mockBitmap, Date.now() + i);
      
      const endTime = performance.now();
      const processingTime = endTime - startTime;
      processingTimes.push(processingTime);
      
      // Verify each frame is processed correctly
      expect(result.leftHand).toHaveLength(21);
      expect(result.rightHand).toHaveLength(21);
      expect(result.pose).toHaveLength(33);
    }
    
    // Calculate average processing time
    const avgTime = processingTimes.reduce((sum, time) => sum + time, 0) / processingTimes.length;
    const maxTime = Math.max(...processingTimes);
    
    // All frames should be processed within 30ms
    expect(maxTime).toBeLessThan(30);
    expect(avgTime).toBeLessThan(20); // Average should be well under limit
    
    console.log(`Average processing time: ${avgTime.toFixed(2)}ms`);
    console.log(`Max processing time: ${maxTime.toFixed(2)}ms`);
  });

  it('should handle null hands gracefully', async () => {
    // Mock MediaPipe to return no hands
    MockHolisticLandmarker.prototype.detectForVideo = vi.fn().mockReturnValue({
      leftHandLandmarks: [],
      rightHandLandmarks: [],
      poseLandmarks: [[
        { x: 0.5, y: 0.6, z: 0.7 },
        // ... add 32 more landmarks
        ...Array.from({ length: 32 }, (_, i) => ({
          x: 0.5 + i * 0.01,
          y: 0.6 + i * 0.01,
          z: 0.7 + i * 0.01
        }))
      ]]
    });

    const startTime = performance.now();
    
    const result = pipeline.process(mockBitmap, Date.now());
    
    const endTime = performance.now();
    const processingTime = endTime - startTime;
    
    // Should still be fast even with no hands
    expect(processingTime).toBeLessThan(30);
    
    // Should handle null hands correctly
    expect(result.leftHand).toBeNull();
    expect(result.rightHand).toBeNull();
    expect(result.pose).toHaveLength(33);
    
    // Confidence should be lower when hands are missing
    expect(result.confidence).toBeLessThan(1);
    
    console.log(`Processing time with no hands: ${processingTime.toFixed(2)}ms`);
  });

  it('should maintain performance under stress', async () => {
    const frameCount = 100;
    const processingTimes: number[] = [];
    
    for (let i = 0; i < frameCount; i++) {
      const startTime = performance.now();
      
      pipeline.process(mockBitmap, Date.now() + i);
      
      const endTime = performance.now();
      const processingTime = endTime - startTime;
      processingTimes.push(processingTime);
    }
    
    // Calculate statistics
    const avgTime = processingTimes.reduce((sum, time) => sum + time, 0) / processingTimes.length;
    const maxTime = Math.max(...processingTimes);
    const minTime = Math.min(...processingTimes);
    
    // Performance should remain consistent
    expect(maxTime).toBeLessThan(30);
    expect(avgTime).toBeLessThan(20);
    
    // Performance shouldn't degrade significantly (max should be within 2x average)
    expect(maxTime).toBeLessThan(avgTime * 2);
    
    console.log(`Stress test - Avg: ${avgTime.toFixed(2)}ms, Max: ${maxTime.toFixed(2)}ms, Min: ${minTime.toFixed(2)}ms`);
  });

  it('should properly clean up bitmap resources', async () => {
    // Test that bitmap cleanup doesn't affect performance
    const closeSpy = vi.spyOn(mockBitmap, 'close');
    
    const startTime = performance.now();
    
    pipeline.process(mockBitmap, Date.now());
    
    const endTime = performance.now();
    const processingTime = endTime - startTime;
    
    // Should still be fast
    expect(processingTime).toBeLessThan(30);
    
    // Bitmap should be cleaned up
    expect(closeSpy).toHaveBeenCalled();
    
    console.log(`Processing time with cleanup: ${processingTime.toFixed(2)}ms`);
  });
});
