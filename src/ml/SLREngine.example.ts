// SLR Engine Usage Example
// LingoHands MVP - Demonstrates how to use the ONNX-based sign classifier

import { SLREngine, SignToken } from './SLREngine';
import { LandmarkFrame } from '../types/landmarks';

// Example 1: Basic usage
async function basicUsageExample() {
  const engine = new SLREngine();
  
  try {
    // Initialize the engine
    await engine.init();
    console.log('SLR engine initialized');
    
    // Create a mock landmark frame
    const frame: LandmarkFrame = {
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
    
    // Push frames to the rolling buffer
    for (let i = 0; i < 35; i++) {
      const frameWithTimestamp = {
        ...frame,
        timestampMs: Date.now() + i * 33 // ~30 FPS
      };
      
      const token = await engine.push(frameWithTimestamp);
      
      if (token) {
        console.log(`Sign recognized: "${token.gloss}" with ${token.confidence.toFixed(2)} confidence`);
      } else {
        console.log('No sign recognized (buffer not full or confidence too low)');
      }
      
      // Show buffer statistics
      const stats = engine.getBufferStats();
      console.log(`Buffer: ${stats.currentSize}/${stats.targetSize} frames (full: ${stats.isFull})`);
    }
    
  } catch (error) {
    console.error('SLR engine error:', error);
  } finally {
    engine.dispose();
  }
}

// Example 2: Integration with ML Worker
class MLWorkerIntegration {
  private slrEngine: SLREngine;
  
  constructor() {
    this.slrEngine = new SLREngine();
  }
  
  async initialize(): Promise<void> {
    await this.slrEngine.init();
    console.log('SLR engine ready for ML worker integration');
  }
  
  async processLandmarkFrame(frame: LandmarkFrame): Promise<SignToken | null> {
    try {
      return await this.slrEngine.push(frame);
    } catch (error) {
      console.error('Failed to process landmark frame:', error);
      return null;
    }
  }
  
  getEngineStats() {
    return this.slrEngine.getStats();
  }
  
  getBufferStats() {
    return this.slrEngine.getBufferStats();
  }
  
  cleanup(): void {
    this.slrEngine.dispose();
  }
}

// Example 3: Real-time sign recognition simulation
async function realTimeRecognitionSimulation() {
  const engine = new SLREngine();
  await engine.init();
  
  console.log('Starting real-time sign recognition simulation...');
  
  // Simulate 5 seconds of video at 30 FPS
  const frameCount = 150; // 5 seconds * 30 FPS
  const startTime = Date.now();
  
  for (let i = 0; i < frameCount; i++) {
    const timestampMs = startTime + i * 33; // ~33ms per frame
    
    // Simulate different hand movements over time
    const frame = createSimulatedFrame(i, frameCount);
    
    const token = await engine.push(frame);
    
    if (token) {
      console.log(`[${new Date(timestampMs).toISOString()}] Sign: "${token.gloss}" (${token.confidence.toFixed(2)})`);
    }
    
    // Simulate real-time processing delay
    await new Promise(resolve => setTimeout(resolve, 10));
  }
  
  console.log('Simulation completed');
  engine.dispose();
}

// Helper function to create simulated frames
function createSimulatedFrame(frameIndex: number, totalFrames: number): LandmarkFrame {
  const progress = frameIndex / totalFrames;
  
  // Simulate different hand positions based on progress
  const leftHand = Array.from({ length: 21 }, (_, i) => ({
    x: 0.1 + Math.sin(progress * Math.PI * 2) * 0.2 + i * 0.01,
    y: 0.2 + Math.cos(progress * Math.PI * 2) * 0.1 + i * 0.01,
    z: 0.3 + Math.sin(progress * Math.PI) * 0.1 + i * 0.01
  }));
  
  const rightHand = Array.from({ length: 21 }, (_, i) => ({
    x: 0.4 + Math.cos(progress * Math.PI * 2) * 0.2 + i * 0.01,
    y: 0.5 + Math.sin(progress * Math.PI * 2) * 0.1 + i * 0.01,
    z: 0.6 + Math.cos(progress * Math.PI) * 0.1 + i * 0.01
  }));
  
  return {
    timestampMs: Date.now(),
    leftHand,
    rightHand,
    pose: null,
    confidence: 0.8 + Math.sin(progress * Math.PI * 2) * 0.2 // Varying confidence
  };
}

// Example 4: Error handling and recovery
async function errorHandlingExample() {
  const engine = new SLREngine();
  
  try {
    await engine.init();
    
    // Test with invalid frame (no hands)
    const noHandsFrame: LandmarkFrame = {
      timestampMs: Date.now(),
      leftHand: null,
      rightHand: null,
      pose: null,
      confidence: 0.1
    };
    
    const result1 = await engine.push(noHandsFrame);
    console.log('No hands result:', result1); // Should be null
    
    // Test with partial hand data
    const partialHandFrame: LandmarkFrame = {
      timestampMs: Date.now(),
      leftHand: Array.from({ length: 21 }, (_, i) => ({
        x: 0.1 + i * 0.01,
        y: 0.2 + i * 0.01,
        z: 0.3 + i * 0.01
      })),
      rightHand: null,
      pose: null,
      confidence: 0.7
    };
    
    // Fill buffer with partial hand frames
    for (let i = 0; i < 30; i++) {
      await engine.push({
        ...partialHandFrame,
        timestampMs: Date.now() + i * 33
      });
    }
    
    console.log('Partial hand processing completed');
    
    // Show final statistics
    const stats = engine.getStats();
    console.log('Engine stats:', stats);
    
  } catch (error) {
    console.error('Error in SLR engine:', error);
  } finally {
    engine.dispose();
  }
}

// Example 5: Performance monitoring
async function performanceMonitoringExample() {
  const engine = new SLREngine();
  await engine.init();
  
  const processingTimes: number[] = [];
  const frameCount = 100;
  
  console.log('Running performance test...');
  
  for (let i = 0; i < frameCount; i++) {
    const frame = createSimulatedFrame(i, frameCount);
    
    const startTime = performance.now();
    await engine.push(frame);
    const endTime = performance.now();
    
    processingTimes.push(endTime - startTime);
  }
  
  // Calculate statistics
  const avgTime = processingTimes.reduce((sum, time) => sum + time, 0) / processingTimes.length;
  const maxTime = Math.max(...processingTimes);
  const minTime = Math.min(...processingTimes);
  
  console.log(`Performance Results (${frameCount} frames):`);
  console.log(`Average: ${avgTime.toFixed(2)}ms`);
  console.log(`Max: ${maxTime.toFixed(2)}ms`);
  console.log(`Min: ${minTime.toFixed(2)}ms`);
  
  // Show buffer statistics
  const bufferStats = engine.getBufferStats();
  console.log('Buffer stats:', bufferStats);
  
  engine.dispose();
}

// Example 6: Deduplication demonstration
async function deduplicationExample() {
  const engine = new SLREngine();
  await engine.init();
  
  console.log('Demonstrating deduplication...');
  
  // Create frames that would produce the same sign
  const similarFrame: LandmarkFrame = {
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
  
  // Fill buffer
  for (let i = 0; i < 30; i++) {
    await engine.push({
      ...similarFrame,
      timestampMs: Date.now() + i * 33
    });
  }
  
  // First recognition should succeed
  const token1 = await engine.push(similarFrame);
  if (token1) {
    console.log(`First recognition: "${token1.gloss}"`);
  }
  
  // Immediate second recognition should be deduplicated
  const token2 = await engine.push({
    ...similarFrame,
    timestampMs: Date.now() + 100
  });
  console.log('Second recognition (should be null):', token2);
  
  // Recognition after deduplication window should succeed
  await new Promise(resolve => setTimeout(resolve, 1600)); // Wait > 1.5s
  
  const token3 = await engine.push({
    ...similarFrame,
    timestampMs: Date.now() + 2000
  });
  if (token3) {
    console.log(`Third recognition: "${token3.gloss}"`);
  }
  
  engine.dispose();
}

// Export examples for use in other modules
export {
  basicUsageExample,
  MLWorkerIntegration,
  realTimeRecognitionSimulation,
  errorHandlingExample,
  performanceMonitoringExample,
  deduplicationExample
};
