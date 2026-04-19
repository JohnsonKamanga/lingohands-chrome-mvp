// STT Engine Usage Example
// LingoHands MVP - Demonstrates how to use the Moonshine Tiny speech recognizer

import { STTEngine, WordToken } from './STTEngine';

// Example 1: Basic usage
async function basicUsageExample() {
  const engine = new STTEngine();
  
  try {
    // Initialize the engine
    await engine.init();
    console.log('STT engine initialized');
    
    // Create mock audio data (16kHz mono Float32)
    const audioSamples = generateMockAudio(30000); // 1.875 seconds
    
    // Feed audio samples to the engine
    const words = await engine.feedPcm(audioSamples);
    
    console.log(`Recognized ${words.length} words:`);
    words.forEach((word, index) => {
      console.log(`${index + 1}. "${word.word}" (${word.startMs}ms - ${word.endMs}ms) [${word.confidence.toFixed(2)}]`);
    });
    
    // Show buffer statistics
    const stats = engine.getBufferStats();
    console.log(`Buffer stats: ${stats.totalSamples} samples processed, writePos: ${stats.writePos}, readPos: ${stats.readPos}`);
    
  } catch (error) {
    console.error('STT engine error:', error);
  } finally {
    engine.dispose();
  }
}

// Example 2: Real-time audio processing simulation
async function realTimeProcessingExample() {
  const engine = new STTEngine();
  await engine.init();
  
  console.log('Starting real-time audio processing simulation...');
  
  // Simulate 10 seconds of audio at 16kHz
  const totalDuration = 10000; // 10 seconds in ms
  const chunkDuration = 500; // 500ms chunks
  const samplesPerChunk = (16000 * chunkDuration) / 1000; // 8000 samples per chunk
  
  const allWords: WordToken[] = [];
  
  for (let time = 0; time < totalDuration; time += chunkDuration) {
    // Generate audio chunk with varying content
    const chunk = generateMockAudioChunk(samplesPerChunk, time);
    
    // Feed chunk to engine
    const words = await engine.feedPcm(chunk);
    
    if (words.length > 0) {
      console.log(`[${time}ms] Recognized: ${words.map(w => w.word).join(', ')}`);
      allWords.push(...words);
    }
    
    // Simulate real-time processing delay
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  
  console.log(`\nTotal recognized words: ${allWords.length}`);
  console.log('Complete transcript:', allWords.map(w => w.word).join(' '));
  
  engine.dispose();
}

// Example 3: Integration with ML Worker
class MLWorkerSTTIntegration {
  private sttEngine: STTEngine;
  private isProcessing = false;
  
  constructor() {
    this.sttEngine = new STTEngine();
  }
  
  async initialize(): Promise<void> {
    await this.sttEngine.init();
    console.log('STT engine ready for ML worker integration');
  }
  
  async processAudioChunk(pcmData: Float32Array): Promise<WordToken[]> {
    if (this.isProcessing) {
      console.warn('STT engine busy, skipping chunk');
      return [];
    }
    
    this.isProcessing = true;
    
    try {
      const words = await this.sttEngine.feedPcm(pcmData);
      
      if (words.length > 0) {
        // Send words to content script
        this.sendWordsToContentScript(words);
      }
      
      return words;
    } catch (error) {
      console.error('Failed to process audio chunk:', error);
      return [];
    } finally {
      this.isProcessing = false;
    }
  }
  
  private sendWordsToContentScript(words: WordToken[]): void {
    // In a real implementation, this would send messages to content script
    console.log('Words to content script:', words);
  }
  
  getEngineStats() {
    return this.sttEngine.getStats();
  }
  
  getBufferStats() {
    return this.sttEngine.getBufferStats();
  }
  
  cleanup(): void {
    this.sttEngine.dispose();
  }
}

// Example 4: Ring buffer monitoring and debugging
async function bufferMonitoringExample() {
  const engine = new STTEngine();
  await engine.init();
  
  console.log('Monitoring ring buffer behavior...');
  
  // Feed audio in small chunks to observe buffer behavior
  const chunkSize = 2000; // Small chunks
  const totalChunks = 20;
  
  for (let i = 0; i < totalChunks; i++) {
    const chunk = generateMockAudioChunk(chunkSize, i * 125); // 125ms per chunk
    
    const beforeStats = engine.getBufferStats();
    const words = await engine.feedPcm(chunk);
    const afterStats = engine.getBufferStats();
    
    console.log(`Chunk ${i + 1}:`);
    console.log(`  Samples: ${beforeStats.totalSamples} -> ${afterStats.totalSamples}`);
    console.log(`  Write pos: ${beforeStats.writePos} -> ${afterStats.writePos}`);
    console.log(`  Read pos: ${beforeStats.readPos} -> ${afterStats.readPos}`);
    console.log(`  Buffer full: ${beforeStats.bufferFull} -> ${afterStats.bufferFull}`);
    console.log(`  Words: ${words.length}`);
    
    if (i === 9) {
      // Show buffer content at midpoint
      const bufferContent = engine.getBufferContent();
      const windowContent = engine.getCurrentWindow();
      
      console.log(`Buffer content (first 10): ${bufferContent.slice(0, 10).map(v => v.toFixed(3)).join(', ')}`);
      console.log(`Window content (first 10): ${windowContent.slice(0, 10).map(v => v.toFixed(3)).join(', ')}`);
    }
  }
  
  engine.dispose();
}

// Example 5: Error handling and recovery
async function errorHandlingExample() {
  const engine = new STTEngine();
  
  try {
    await engine.init();
    
    // Test with various audio scenarios
    const scenarios = [
      { name: 'Silence', generate: () => new Float32Array(24000).fill(0) },
      { name: 'White noise', generate: () => generateWhiteNoise(24000) },
      { name: 'Sine wave', generate: () => generateSineWave(24000, 440) },
      { name: 'Speech-like', generate: () => generateMockAudio(24000) }
    ];
    
    for (const scenario of scenarios) {
      console.log(`\nTesting scenario: ${scenario.name}`);
      
      try {
        const audio = scenario.generate();
        const words = await engine.feedPcm(audio);
        
        console.log(`  Result: ${words.length} words recognized`);
        words.forEach(word => {
          console.log(`    "${word.word}" (${word.confidence.toFixed(2)})`);
        });
        
      } catch (error) {
        console.error(`  Error in ${scenario.name}:`, error);
      }
      
      // Clear buffer between scenarios
      engine.clear();
    }
    
  } catch (error) {
    console.error('Initialization error:', error);
  } finally {
    engine.dispose();
  }
}

// Example 6: Performance benchmarking
async function performanceBenchmark() {
  const engine = new STTEngine();
  await engine.init();
  
  console.log('Running performance benchmark...');
  
  const testSizes = [
    { name: 'Small', samples: 24000 },    // 1.5s
    { name: 'Medium', samples: 48000 },   // 3s
    { name: 'Large', samples: 96000 },   // 6s
    { name: 'XLarge', samples: 192000 }   // 12s
  ];
  
  for (const test of testSizes) {
    console.log(`\nBenchmarking ${test.name} (${test.samples} samples)`);
    
    const audio = generateMockAudio(test.samples);
    
    const startTime = performance.now();
    const words = await engine.feedPcm(audio);
    const endTime = performance.now();
    
    const processingTime = endTime - startTime;
    const realTimeFactor = (test.samples / 16000) / (processingTime / 1000); // real-time factor
    
    console.log(`  Processing time: ${processingTime.toFixed(2)}ms`);
    console.log(`  Real-time factor: ${realTimeFactor.toFixed(2)}x`);
    console.log(`  Words recognized: ${words.length}`);
    console.log(`  Samples/second: ${(test.samples / (processingTime / 1000)).toFixed(0)}`);
    
    // Clear buffer between tests
    engine.clear();
  }
  
  engine.dispose();
}

// Helper functions for generating mock audio
function generateMockAudio(sampleCount: number): Float32Array {
  const samples = new Float32Array(sampleCount);
  
  for (let i = 0; i < sampleCount; i++) {
    // Generate speech-like signal with multiple frequency components
    const t = i / 16000; // Time in seconds
    
    // Fundamental frequency (vocal pitch)
    const fundamental = Math.sin(2 * Math.PI * 150 * t) * 0.3;
    
    // Formants (resonant frequencies for vowel sounds)
    const formant1 = Math.sin(2 * Math.PI * 800 * t) * 0.2;
    const formant2 = Math.sin(2 * Math.PI * 1200 * t) * 0.15;
    const formant3 = Math.sin(2 * Math.PI * 2500 * t) * 0.1;
    
    // Add some noise for realism
    const noise = (Math.random() - 0.5) * 0.05;
    
    // Combine components
    samples[i] = fundamental + formant1 + formant2 + formant3 + noise;
  }
  
  return samples;
}

function generateMockAudioChunk(sampleCount: number, timeOffset: number): Float32Array {
  const samples = new Float32Array(sampleCount);
  
  for (let i = 0; i < sampleCount; i++) {
    const t = (timeOffset / 1000) + (i / 16000); // Time in seconds
    
    // Vary the content based on time to simulate different words
    const wordPhase = (timeOffset / 1000) % 3; // Change word every 3 seconds
    
    let frequency = 150; // Base frequency
    if (wordPhase < 1) {
      frequency = 150; // Low pitch
    } else if (wordPhase < 2) {
      frequency = 200; // Medium pitch
    } else {
      frequency = 250; // High pitch
    }
    
    samples[i] = Math.sin(2 * Math.PI * frequency * t) * 0.4 + (Math.random() - 0.5) * 0.05;
  }
  
  return samples;
}

function generateWhiteNoise(sampleCount: number): Float32Array {
  const samples = new Float32Array(sampleCount);
  
  for (let i = 0; i < sampleCount; i++) {
    samples[i] = (Math.random() - 0.5) * 0.5; // White noise
  }
  
  return samples;
}

function generateSineWave(sampleCount: number, frequency: number): Float32Array {
  const samples = new Float32Array(sampleCount);
  
  for (let i = 0; i < sampleCount; i++) {
    const t = i / 16000; // Time in seconds
    samples[i] = Math.sin(2 * Math.PI * frequency * t) * 0.5;
  }
  
  return samples;
}

// Export examples for use in other modules
export {
  basicUsageExample,
  realTimeProcessingExample,
  MLWorkerSTTIntegration,
  bufferMonitoringExample,
  errorHandlingExample,
  performanceBenchmark
};
