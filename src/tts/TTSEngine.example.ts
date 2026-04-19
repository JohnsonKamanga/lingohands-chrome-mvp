// TTS Engine Usage Examples
// LingoHands MVP - Demonstrates how to use the text-to-speech engine for caption tokens

import { TTSEngine, TTSSettings } from './TTSEngine';

// Example 1: Basic usage
async function basicUsageExample() {
  console.log('=== Basic TTS Usage ===');
  
  const engine = new TTSEngine();
  
  try {
    // Check if TTS is supported
    if (!TTSEngine.isSupported()) {
      console.error('Text-to-speech is not supported in this browser');
      return;
    }
    
    // Show available voices
    const voices = await engine.getAvailableVoices();
    console.log(`Available voices: ${voices.length}`);
    voices.forEach((voice, index) => {
      console.log(`${index + 1}. ${voice.name} (${voice.lang}) - ${voice.voiceURI}`);
    });
    
    // Speak some text
    console.log('Speaking: "Hello, world!"');
    engine.speak('Hello, world!');
    
    // Show queue status
    const status = engine.getQueueStatus();
    console.log(`Queue length: ${status.length}`);
    console.log(`Is speaking: ${engine.isSpeaking()}`);
    
    // Wait a bit for speech to complete
    await new Promise(resolve => setTimeout(resolve, 2000));
    
  } catch (error) {
    console.error('TTS error:', error);
  } finally {
    engine.dispose();
  }
}

// Example 2: Settings configuration
async function settingsConfigurationExample() {
  console.log('=== Settings Configuration ===');
  
  const engine = new TTSEngine();
  
  try {
    // Show initial settings
    console.log('Initial settings:', engine.getSettings());
    
    // Update settings
    const newSettings: Partial<TTSSettings> = {
      rate: 1.2,        // 20% faster
      pitch: 0.9,       // Slightly lower pitch
      volume: 0.8,      // 80% volume
      voiceUri: 'samantha-uri' // Use specific voice
    };
    
    engine.updateSettings(newSettings);
    console.log('Updated settings:', engine.getSettings());
    
    // Test with new settings
    console.log('Speaking with new settings: "This is a test of the new voice settings."');
    engine.speak('This is a test of the new voice settings.');
    
    await new Promise(resolve => setTimeout(resolve, 3000));
    
    // Test different voice
    engine.updateSettings({ voiceUri: 'alex-uri' });
    console.log('Speaking with Alex voice: "Now testing with a different voice."');
    engine.speak('Now testing with a different voice.');
    
    await new Promise(resolve => setTimeout(resolve, 3000));
    
  } catch (error) {
    console.error('Settings error:', error);
  } finally {
    engine.dispose();
  }
}

// Example 3: Queue management
async function queueManagementExample() {
  console.log('=== Queue Management ===');
  
  const engine = new TTSEngine();
  
  try {
    // Add multiple items to queue
    console.log('Adding multiple items to queue...');
    engine.speak('First item');
    engine.speak('Second item');
    engine.speak('Third item');
    
    let status = engine.getQueueStatus();
    console.log(`Queue length: ${status.length}`);
    console.log('Queue items:', status.items.map(item => item.text));
    
    // Add priority item
    console.log('Adding priority item...');
    engine.speak('Important announcement!', 10); // High priority
    
    status = engine.getQueueStatus();
    console.log('Queue after priority item:');
    status.items.forEach((item, index) => {
      console.log(`${index + 1}. "${item.text}" (priority: ${item.priority})`);
    });
    
    // Test auto-cancel (max queue size is 3)
    console.log('Testing auto-cancel by adding more items...');
    engine.speak('Fourth item');
    engine.speak('Fifth item');
    engine.speak('Sixth item');
    
    status = engine.getQueueStatus();
    console.log(`Queue after auto-cancel: ${status.length} items`);
    console.log('Remaining items:', status.items.map(item => item.text));
    
    // Clear queue
    console.log('Clearing queue...');
    engine.clearQueue();
    
    status = engine.getQueueStatus();
    console.log(`Queue after clear: ${status.length} items`);
    
  } catch (error) {
    console.error('Queue management error:', error);
  } finally {
    engine.dispose();
  }
}

// Example 4: Caption token processing
class CaptionTokenProcessor {
  private ttsEngine: TTSEngine;
  private isProcessing = false;
  
  constructor() {
    this.ttsEngine = new TTSEngine({
      enabled: true,
      rate: 1.1,
      pitch: 1.0,
      volume: 0.9
    });
  }
  
  async initialize(): Promise<void> {
    // Wait for voices to load
    await this.ttsEngine.getAvailableVoices();
    console.log('Caption token processor initialized');
  }
  
  // Simulate processing caption tokens
  processCaptionToken(text: string, confidence: number): void {
    if (!text || confidence < 0.7) {
      return; // Skip low confidence or empty tokens
    }
    
    // Add priority based on confidence
    const priority = confidence > 0.9 ? 5 : 1;
    
    console.log(`Processing caption: "${text}" (confidence: ${confidence.toFixed(2)})`);
    this.ttsEngine.speak(text, priority);
  }
  
  // Simulate rapid caption updates
  simulateRapidCaptions(): void {
    console.log('Simulating rapid caption updates...');
    
    const captions = [
      { text: 'Hello', confidence: 0.95 },
      { text: 'my', confidence: 0.88 },
      { text: 'name', confidence: 0.92 },
      { text: 'is', confidence: 0.85 },
      { text: 'John', confidence: 0.97 },
      { text: 'and', confidence: 0.90 },
      { text: 'I', confidence: 0.93 },
      { text: 'use', confidence: 0.87 },
      { text: 'sign', confidence: 0.96 },
      { text: 'language', confidence: 0.91 }
    ];
    
    // Process captions with delays to simulate real-time
    captions.forEach((caption, index) => {
      setTimeout(() => {
        this.processCaptionToken(caption.text, caption.confidence);
      }, index * 500); // 500ms between captions
    });
  }
  
  getStats() {
    return this.ttsEngine.getStats();
  }
  
  getQueueStatus() {
    return this.ttsEngine.getQueueStatus();
  }
  
  updateSettings(settings: Partial<TTSSettings>) {
    this.ttsEngine.updateSettings(settings);
  }
  
  cleanup(): void {
    this.ttsEngine.dispose();
  }
}

// Example 5: Caption processor demonstration
async function captionProcessorExample() {
  console.log('=== Caption Token Processor ===');
  
  const processor = new CaptionTokenProcessor();
  
  try {
    await processor.initialize();
    
    // Show initial stats
    console.log('Initial stats:', processor.getStats());
    
    // Process individual captions
    console.log('Processing individual captions...');
    processor.processCaptionToken('Welcome', 0.95);
    processor.processCaptionToken('to', 0.87);
    processor.processCaptionToken('the', 0.92);
    processor.processCaptionToken('meeting', 0.98);
    
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    // Show queue status
    console.log('Queue status:', processor.getQueueStatus());
    
    // Simulate rapid captions
    processor.simulateRapidCaptions();
    
    // Monitor queue for a few seconds
    for (let i = 0; i < 10; i++) {
      await new Promise(resolve => setTimeout(resolve, 1000));
      const status = processor.getQueueStatus();
      console.log(`[${i + 1}s] Queue: ${status.length} items, Speaking: ${processor.getStats().isSpeaking}`);
    }
    
  } catch (error) {
    console.error('Caption processor error:', error);
  } finally {
    processor.cleanup();
  }
}

// Example 6: Settings persistence and user preferences
class UserPreferencesManager {
  private ttsEngine: TTSEngine;
  private defaultSettings: TTSSettings = {
    enabled: true,
    voiceUri: null,
    rate: 1.0,
    pitch: 1.0,
    volume: 1.0
  };
  
  constructor() {
    this.ttsEngine = new TTSEngine(this.defaultSettings);
  }
  
  async loadUserPreferences(): Promise<void> {
    // In a real implementation, this would load from chrome.storage.sync
    console.log('Loading user preferences...');
    
    // Simulate loading preferences
    const savedSettings: Partial<TTSSettings> = {
      enabled: true,
      rate: 1.1,
      pitch: 0.95,
      volume: 0.85,
      voiceUri: 'alex-uri'
    };
    
    this.ttsEngine.updateSettings(savedSettings);
    console.log('User preferences loaded:', savedSettings);
  }
  
  async saveUserPreferences(): Promise<void> {
    const settings = this.ttsEngine.getSettings();
    
    // In a real implementation, this would save to chrome.storage.sync
    console.log('Saving user preferences:', settings);
    
    // Simulate async save
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  
  async testVoiceSettings(): Promise<void> {
    const voices = await this.ttsEngine.getAvailableVoices();
    
    console.log('Testing different voice settings...');
    
    for (const voice of voices.slice(0, 3)) { // Test first 3 voices
      console.log(`Testing voice: ${voice.name}`);
      
      this.ttsEngine.updateSettings({ voiceUri: voice.voiceURI });
      this.ttsEngine.speak(`Testing ${voice.name} voice`);
      
      await new Promise(resolve => setTimeout(resolve, 2000));
    }
  }
  
  async testSpeedSettings(): Promise<void> {
    const speeds = [0.8, 1.0, 1.2, 1.5];
    
    console.log('Testing different speech rates...');
    
    for (const speed of speeds) {
      console.log(`Testing rate: ${speed}x`);
      
      this.ttsEngine.updateSettings({ rate: speed });
      this.ttsEngine.speak(`This is a test of speech rate at ${speed} times normal speed`);
      
      await new Promise(resolve => setTimeout(resolve, 3000));
    }
  }
  
  getEngine() {
    return this.ttsEngine;
  }
  
  cleanup(): void {
    this.ttsEngine.dispose();
  }
}

// Example 7: User preferences demonstration
async function userPreferencesExample() {
  console.log('=== User Preferences Management ===');
  
  const preferencesManager = new UserPreferencesManager();
  
  try {
    // Load preferences
    await preferencesManager.loadUserPreferences();
    
    // Test current settings
    console.log('Testing current voice settings...');
    await preferencesManager.testVoiceSettings();
    
    // Test speed settings
    await preferencesManager.testSpeedSettings();
    
    // Save preferences
    await preferencesManager.saveUserPreferences();
    
  } catch (error) {
    console.error('User preferences error:', error);
  } finally {
    preferencesManager.cleanup();
  }
}

// Example 8: Error handling and edge cases
async function errorHandlingExample() {
  console.log('=== Error Handling and Edge Cases ===');
  
  const engine = new TTSEngine();
  
  try {
    // Test empty/invalid text
    console.log('Testing empty text...');
    engine.speak('');
    engine.speak('   ');
    engine.speak('\n\t');
    
    let status = engine.getQueueStatus();
    console.log(`Queue after empty text: ${status.length} items`);
    
    // Test very long text
    console.log('Testing very long text...');
    const longText = 'This is a very long text that might cause issues with some speech synthesis engines. '.repeat(10);
    engine.speak(longText);
    
    status = engine.getQueueStatus();
    console.log(`Queue after long text: ${status.length} items`);
    
    // Test rapid queue overflow
    console.log('Testing rapid queue overflow...');
    for (let i = 1; i <= 10; i++) {
      engine.speak(`Rapid item ${i}`);
    }
    
    status = engine.getQueueStatus();
    console.log(`Queue after overflow: ${status.length} items`);
    console.log('Remaining items:', status.items.map(item => item.text));
    
    // Test disabling during speech
    console.log('Testing disable during speech...');
    engine.speak('This should be stopped immediately');
    engine.updateSettings({ enabled: false });
    
    status = engine.getQueueStatus();
    console.log(`Queue after disable: ${status.length} items`);
    
    // Test re-enabling
    console.log('Testing re-enable...');
    engine.updateSettings({ enabled: true });
    engine.speak('This should speak normally');
    
    await new Promise(resolve => setTimeout(resolve, 2000));
    
  } catch (error) {
    console.error('Error handling test error:', error);
  } finally {
    engine.dispose();
  }
}

// Example 9: Performance monitoring
async function performanceMonitoringExample() {
  console.log('=== Performance Monitoring ===');
  
  const engine = new TTSEngine();
  
  try {
    const startTime = performance.now();
    
    // Test queue operations
    console.log('Testing queue performance...');
    
    for (let i = 1; i <= 1000; i++) {
      engine.speak(`Performance test item ${i}`);
      
      if (i % 100 === 0) {
        const status = engine.getQueueStatus();
        console.log(`${i} items added, queue size: ${status.length}`);
      }
    }
    
    const queueTime = performance.now();
    console.log(`Queue operations took ${(queueTime - startTime).toFixed(2)}ms`);
    
    // Test settings updates
    console.log('Testing settings performance...');
    
    const settingsStart = performance.now();
    
    for (let i = 0; i < 100; i++) {
      engine.updateSettings({
        rate: 0.5 + (i / 100),
        pitch: 0.5 + (i / 200),
        volume: 0.5 + (i / 100)
      });
    }
    
    const settingsTime = performance.now();
    console.log(`Settings updates took ${(settingsTime - settingsStart).toFixed(2)}ms`);
    
    // Show final stats
    const stats = engine.getStats();
    console.log('Final stats:', stats);
    
  } catch (error) {
    console.error('Performance monitoring error:', error);
  } finally {
    engine.dispose();
  }
}

// Export examples for use in other modules
export {
  basicUsageExample,
  settingsConfigurationExample,
  queueManagementExample,
  CaptionTokenProcessor,
  captionProcessorExample,
  UserPreferencesManager,
  userPreferencesExample,
  errorHandlingExample,
  performanceMonitoringExample
};
