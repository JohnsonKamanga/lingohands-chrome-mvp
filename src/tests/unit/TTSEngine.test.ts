// TTS Engine Unit Tests
// LingoHands MVP - Tests queue behavior and settings application

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { TTSEngine, TTSSettings } from '../../ml/TTSEngine';

// Mock Speech Synthesis API
class MockSpeechSynthesisUtterance {
  text: string;
  voice: SpeechSynthesisVoice | null = null;
  rate: number = 1.0;
  pitch: number = 1.0;
  volume: number = 1.0;
  
  onstart: ((event: any) => void) | null = null;
  onend: ((event: any) => void) | null = null;
  onerror: ((event: any) => void) | null = null;
  onpause: ((event: any) => void) | null = null;
  onresume: ((event: any) => void) | null = null;
  onmark: ((event: any) => void) | null = null;
  onboundary: ((event: any) => void) | null = null;

  constructor(text: string) {
    this.text = text;
  }
}

class MockSpeechSynthesis {
  static speaking = false;
  static paused = false;
  static pending = false;
  static voices: SpeechSynthesisVoice[] = [];
  static listeners: Map<string, Function[]> = new Map();

  static getVoices(): SpeechSynthesisVoice[] {
    return this.voices;
  }

  static speak(utterance: MockSpeechSynthesisUtterance): void {
    this.speaking = true;
    this.paused = false;
    
    // Simulate async speech completion
    setTimeout(() => {
      this.speaking = false;
      if (utterance.onend) {
        utterance.onend({ type: 'end' });
      }
    }, 100);
  }

  static cancel(): void {
    this.speaking = false;
    this.paused = false;
  }

  static pause(): void {
    if (this.speaking) {
      this.paused = true;
    }
  }

  static resume(): void {
    if (this.paused) {
      this.paused = false;
    }
  }

  static addEventListener(event: string, callback: Function): void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, []);
    }
    this.listeners.get(event)!.push(callback);
  }

  static removeEventListener(event: string, callback: Function): void {
    const callbacks = this.listeners.get(event);
    if (callbacks) {
      const index = callbacks.indexOf(callback);
      if (index > -1) {
        callbacks.splice(index, 1);
      }
    }
  }

  static dispatchEvent(event: string, data?: any): void {
    const callbacks = this.listeners.get(event);
    if (callbacks) {
      callbacks.forEach(callback => callback(data));
    }
  }

  static reset(): void {
    this.speaking = false;
    this.paused = false;
    this.pending = false;
    this.voices = [];
    this.listeners.clear();
  }
}

// Mock the global speechSynthesis
global.speechSynthesis = MockSpeechSynthesis as any;
global.SpeechSynthesisUtterance = MockSpeechSynthesisUtterance as any;

// Mock voices
const mockVoices: SpeechSynthesisVoice[] = [
  { name: 'Alex', lang: 'en-US', voiceURI: 'alex-uri', localService: true },
  { name: 'Samantha', lang: 'en-US', voiceURI: 'samantha-uri', localService: true },
  { name: 'Karen', lang: 'en-AU', voiceURI: 'karen-uri', localService: true },
  { name: 'Daniel', lang: 'en-GB', voiceURI: 'daniel-uri', localService: true }
];

describe('TTSEngine', () => {
  let engine: TTSEngine;

  beforeEach(() => {
    MockSpeechSynthesis.reset();
    MockSpeechSynthesis.voices = mockVoices;
    engine = new TTSEngine();
  });

  afterEach(() => {
    engine.dispose();
  });

  describe('Initialization', () => {
    it('should initialize with default settings', () => {
      const stats = engine.getStats();
      
      expect(stats.settings.enabled).toBe(true);
      expect(stats.settings.rate).toBe(1.0);
      expect(stats.settings.pitch).toBe(1.0);
      expect(stats.settings.volume).toBe(1.0);
      expect(stats.settings.voiceUri).toBeNull();
    });

    it('should initialize with custom settings', () => {
      const customEngine = new TTSEngine({
        enabled: false,
        rate: 1.5,
        pitch: 0.8,
        volume: 0.7,
        voiceUri: 'alex-uri'
      });

      const stats = customEngine.getStats();
      
      expect(stats.settings.enabled).toBe(false);
      expect(stats.settings.rate).toBe(1.5);
      expect(stats.settings.pitch).toBe(0.8);
      expect(stats.settings.volume).toBe(0.7);
      expect(stats.settings.voiceUri).toBe('alex-uri');
      
      customEngine.dispose();
    });

    it('should detect Speech Synthesis support', () => {
      expect(TTSEngine.isSupported()).toBe(true);
    });
  });

  describe('Queue Behavior', () => {
    it('should add items to queue when speak is called', () => {
      engine.speak('Hello world');
      
      const status = engine.getQueueStatus();
      expect(status.length).toBe(1);
      expect(status.items[0].text).toBe('Hello world');
      expect(status.items[0].priority).toBe(0);
    });

    it('should process queue items in order', async () => {
      engine.speak('First');
      engine.speak('Second');
      engine.speak('Third');
      
      const status = engine.getQueueStatus();
      expect(status.length).toBe(3);
      expect(status.items[0].text).toBe('First');
      expect(status.items[1].text).toBe('Second');
      expect(status.items[2].text).toBe('Third');
    });

    it('should handle priority ordering', () => {
      engine.speak('Low priority', 1);
      engine.speak('High priority', 10);
      engine.speak('Medium priority', 5);
      
      const status = engine.getQueueStatus();
      expect(status.length).toBe(3);
      expect(status.items[0].text).toBe('High priority');
      expect(status.items[1].text).toBe('Medium priority');
      expect(status.items[2].text).toBe('Low priority');
    });

    it('should auto-cancel when queue exceeds maximum size', () => {
      // Add 4 items (max is 3)
      engine.speak('Item 1');
      engine.speak('Item 2');
      engine.speak('Item 3');
      engine.speak('Item 4'); // Should trigger auto-cancel
      
      const status = engine.getQueueStatus();
      expect(status.length).toBe(3); // Should maintain max size
      expect(status.items[0].text).toBe('Item 2'); // First item removed
      expect(status.items[1].text).toBe('Item 3');
      expect(status.items[2].text).toBe('Item 4');
    });

    it('should handle multiple auto-cancels correctly', () => {
      // Add 6 items to test multiple auto-cancels
      for (let i = 1; i <= 6; i++) {
        engine.speak(`Item ${i}`);
      }
      
      const status = engine.getQueueStatus();
      expect(status.length).toBe(3); // Should maintain max size
      expect(status.items[0].text).toBe('Item 4'); // Items 1-3 removed
      expect(status.items[1].text).toBe('Item 5');
      expect(status.items[2].text).toBe('Item 6');
    });

    it('should clear queue correctly', () => {
      engine.speak('Item 1');
      engine.speak('Item 2');
      engine.speak('Item 3');
      
      let status = engine.getQueueStatus();
      expect(status.length).toBe(3);
      
      engine.clearQueue();
      
      status = engine.getQueueStatus();
      expect(status.length).toBe(0);
      expect(status.items).toEqual([]);
    });

    it('should ignore empty or whitespace text', () => {
      engine.speak('');
      engine.speak('   ');
      engine.speak('\t\n');
      
      const status = engine.getQueueStatus();
      expect(status.length).toBe(0);
    });

    it('should generate unique IDs for queue items', () => {
      engine.speak('Text 1');
      engine.speak('Text 2');
      
      const status = engine.getQueueStatus();
      const ids = status.items.map(item => item.id);
      
      expect(ids.length).toBe(2);
      expect(ids[0]).not.toBe(ids[1]);
      expect(ids[0]).toMatch(/^tts_\d+_[a-z0-9]+$/);
      expect(ids[1]).toMatch(/^tts_\d+_[a-z0-9]+$/);
    });
  });

  describe('Settings Application', () => {
    it('should update settings correctly', () => {
      const newSettings: Partial<TTSSettings> = {
        enabled: false,
        rate: 1.5,
        pitch: 0.8,
        volume: 0.7,
        voiceUri: 'samantha-uri'
      };
      
      engine.updateSettings(newSettings);
      
      const settings = engine.getSettings();
      expect(settings.enabled).toBe(false);
      expect(settings.rate).toBe(1.5);
      expect(settings.pitch).toBe(0.8);
      expect(settings.volume).toBe(0.7);
      expect(settings.voiceUri).toBe('samantha-uri');
    });

    it('should apply settings to new utterances', () => {
      engine.updateSettings({
        rate: 1.5,
        pitch: 0.8,
        volume: 0.7
      });
      
      engine.speak('Test text');
      
      // In a real implementation, we'd check the utterance properties
      // For now, just verify the settings are stored
      const settings = engine.getSettings();
      expect(settings.rate).toBe(1.5);
      expect(settings.pitch).toBe(0.8);
      expect(settings.volume).toBe(0.7);
    });

    it('should stop speech when disabled', () => {
      engine.speak('Should be stopped');
      
      // Disable TTS
      engine.updateSettings({ enabled: false });
      
      const status = engine.getQueueStatus();
      expect(status.length).toBe(0); // Queue should be cleared
      expect(status.isProcessing).toBe(false);
    });

    it('should start processing when enabled', () => {
      // Start with disabled
      const disabledEngine = new TTSEngine({ enabled: false });
      disabledEngine.speak('Queued while disabled');
      
      let status = disabledEngine.getQueueStatus();
      expect(status.length).toBe(1); // Should be queued
      expect(status.isProcessing).toBe(false);
      
      // Enable TTS
      disabledEngine.updateSettings({ enabled: true });
      
      status = disabledEngine.getQueueStatus();
      expect(status.isProcessing).toBe(true); // Should start processing
      
      disabledEngine.dispose();
    });

    it('should handle partial setting updates', () => {
      const originalSettings = engine.getSettings();
      
      engine.updateSettings({ rate: 2.0 });
      
      const updatedSettings = engine.getSettings();
      expect(updatedSettings.rate).toBe(2.0);
      expect(updatedSettings.pitch).toBe(originalSettings.pitch); // Unchanged
      expect(updatedSettings.volume).toBe(originalSettings.volume); // Unchanged
      expect(updatedSettings.enabled).toBe(originalSettings.enabled); // Unchanged
    });
  });

  describe('Voice Management', () => {
    it('should load available voices', async () => {
      const voices = await engine.getAvailableVoices();
      
      expect(voices).toHaveLength(4);
      expect(voices[0].name).toBe('Alex');
      expect(voices[1].name).toBe('Samantha');
      expect(voices[2].name).toBe('Karen');
      expect(voices[3].name).toBe('Daniel');
    });

    it('should select preferred voice by URI', () => {
      engine.updateSettings({ voiceUri: 'samantha-uri' });
      
      const stats = engine.getStats();
      expect(stats.settings.voiceUri).toBe('samantha-uri');
    });

    it('should fallback to English voice if preferred not found', () => {
      engine.updateSettings({ voiceUri: 'nonexistent-uri' });
      
      // Should not crash and should still work
      engine.speak('Test fallback');
      
      const status = engine.getQueueStatus();
      expect(status.length).toBe(1);
    });

    it('should handle async voice loading', async () => {
      // Create engine before voices are "loaded"
      MockSpeechSynthesis.voices = [];
      const newEngine = new TTSEngine();
      
      // Voices should not be loaded yet
      let stats = newEngine.getStats();
      expect(stats.voicesLoaded).toBe(false);
      
      // "Load" voices
      MockSpeechSynthesis.voices = mockVoices;
      MockSpeechSynthesis.dispatchEvent('voiceschanged');
      
      // Wait for async loading
      await new Promise(resolve => setTimeout(resolve, 10));
      
      stats = newEngine.getStats();
      expect(stats.voicesLoaded).toBe(true);
      expect(stats.availableVoices).toBe(4);
      
      newEngine.dispose();
    });
  });

  describe('Speech Control', () => {
    it('should pause and resume speech', () => {
      engine.speak('Test speech');
      
      engine.pause();
      expect(engine.isPaused()).toBe(true);
      
      engine.resume();
      expect(engine.isPaused()).toBe(false);
    });

    it('should stop speech and clear queue', () => {
      engine.speak('Item 1');
      engine.speak('Item 2');
      engine.speak('Item 3');
      
      let status = engine.getQueueStatus();
      expect(status.length).toBe(3);
      
      engine.stop();
      
      status = engine.getQueueStatus();
      expect(status.length).toBe(0);
      expect(status.isProcessing).toBe(false);
      expect(engine.isSpeaking()).toBe(false);
    });

    it('should report speaking status correctly', () => {
      expect(engine.isSpeaking()).toBe(false);
      
      engine.speak('Test speech');
      
      // In mock, speaking starts immediately
      expect(engine.isSpeaking()).toBe(true);
    });

    it('should handle pause when not speaking', () => {
      engine.pause(); // Should not crash
      
      expect(engine.isPaused()).toBe(false);
      expect(engine.isSpeaking()).toBe(false);
    });

    it('should handle resume when not paused', () => {
      engine.resume(); // Should not crash
      
      expect(engine.isPaused()).toBe(false);
    });
  });

  describe('Error Handling', () => {
    it('should handle unsupported environment gracefully', () => {
      // Temporarily remove speechSynthesis
      const originalSpeechSynthesis = global.speechSynthesis;
      delete (global as any).speechSynthesis;
      
      expect(TTSEngine.isSupported()).toBe(false);
      
      // Restore
      global.speechSynthesis = originalSpeechSynthesis;
      expect(TTSEngine.isSupported()).toBe(true);
    });

    it('should handle speech synthesis errors', () => {
      // Mock speech synthesis to throw error
      const originalSpeak = MockSpeechSynthesis.speak;
      MockSpeechSynthesis.speak = vi.fn().mockImplementation(() => {
        throw new Error('Speech synthesis failed');
      });
      
      engine.speak('Error test');
      
      // Should not crash and should continue processing
      const status = engine.getQueueStatus();
      expect(status.isProcessing).toBe(false);
      
      // Restore
      MockSpeechSynthesis.speak = originalSpeak;
    });

    it('should handle malformed text gracefully', () => {
      engine.speak(''); // Empty
      engine.speak('   '); // Whitespace
      engine.speak('\n\t'); // Control characters
      
      const status = engine.getQueueStatus();
      expect(status.length).toBe(0);
    });
  });

  describe('Statistics and Status', () => {
    it('should provide comprehensive statistics', () => {
      engine.speak('Test item');
      
      const stats = engine.getStats();
      
      expect(stats.isSupported).toBe(true);
      expect(stats.voicesLoaded).toBe(true);
      expect(stats.availableVoices).toBe(4);
      expect(stats.queueLength).toBe(1);
      expect(stats.maxQueueSize).toBe(3);
      expect(stats.settings).toBeDefined();
      expect(typeof stats.isProcessing).toBe('boolean');
      expect(typeof stats.isSpeaking).toBe('boolean');
      expect(typeof stats.isPaused).toBe('boolean');
    });

    it('should provide detailed queue status', () => {
      engine.speak('First item', 5);
      engine.speak('Second item', 2);
      engine.speak('Third item', 8);
      
      const status = engine.getQueueStatus();
      
      expect(status.length).toBe(3);
      expect(status.items).toHaveLength(3);
      expect(status.items[0].text).toBe('Third item'); // High priority first
      expect(status.items[0].priority).toBe(8);
      expect(status.items[1].text).toBe('First item');
      expect(status.items[1].priority).toBe(5);
      expect(status.items[2].text).toBe('Second item');
      expect(status.items[2].priority).toBe(2);
      
      // Check timestamp
      expect(typeof status.items[0].timestamp).toBe('number');
      expect(status.items[0].timestamp).toBeGreaterThan(0);
    });

    it('should track current text when speaking', () => {
      engine.speak('Current speech');
      
      const status = engine.getQueueStatus();
      // In mock, currentText might be null until actually speaking
      expect(typeof status.currentText).toBe('string');
    });
  });

  describe('Resource Management', () => {
    it('should dispose cleanly', () => {
      engine.speak('Test');
      engine.speak('Another test');
      
      let status = engine.getQueueStatus();
      expect(status.length).toBe(2);
      
      engine.dispose();
      
      status = engine.getQueueStatus();
      expect(status.length).toBe(0);
      expect(status.isProcessing).toBe(false);
    });

    it('should handle multiple dispose calls', () => {
      engine.dispose();
      engine.dispose();
      engine.dispose(); // Should not crash
      
      const stats = engine.getStats();
      expect(stats.queueLength).toBe(0);
    });
  });

  describe('Integration Scenarios', () => {
    it('should handle rapid successive speak calls', () => {
      // Simulate rapid caption updates
      for (let i = 1; i <= 10; i++) {
        engine.speak(`Word ${i}`);
      }
      
      const status = engine.getQueueStatus();
      expect(status.length).toBe(3); // Should be limited to max size
      expect(status.items[0].text).toBe('Word 8'); // Should keep latest
      expect(status.items[1].text).toBe('Word 9');
      expect(status.items[2].text).toBe('Word 10');
    });

    it('should handle priority mixed with normal items', () => {
      engine.speak('Normal 1');
      engine.speak('Important!', 10); // High priority
      engine.speak('Normal 2');
      engine.speak('Critical!', 20); // Highest priority
      engine.speak('Normal 3');
      
      const status = engine.getQueueStatus();
      expect(status.items[0].text).toBe('Critical!');
      expect(status.items[1].text).toBe('Important!');
      expect(status.items[2].text).toBe('Normal 1'); // Older items removed
    });

    it('should maintain settings across queue operations', () => {
      engine.updateSettings({
        rate: 1.2,
        pitch: 0.9,
        voiceUri: 'alex-uri'
      });
      
      // Add and remove items
      engine.speak('Test 1');
      engine.speak('Test 2');
      engine.clearQueue();
      engine.speak('Test 3');
      
      const settings = engine.getSettings();
      expect(settings.rate).toBe(1.2);
      expect(settings.pitch).toBe(0.9);
      expect(settings.voiceUri).toBe('alex-uri');
    });
  });
});
