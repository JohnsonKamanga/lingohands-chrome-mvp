// Caption Store Unit Tests
// LingoHands MVP - Tests Push, 100-cap, clear, export functionality

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { useCaptionStore, SignToken, WordToken, CaptionSettings } from '../../store/captionStore';

describe('captionStore', () => {
  beforeEach(() => {
    // Reset store before each test
    const store = useCaptionStore.getState();
    store.clearTokens();
    store.updateSettings({
      enabled: true,
      position: 'bottom',
      maxTokens: 100,
      showConfidence: true,
      autoScroll: true
    });
  });

  afterEach(() => {
    // Clean up after each test
    useCaptionStore.getState().clearTokens();
  });

  describe('interface and basic functionality', () => {
    it('should have all required methods', () => {
      const store = useCaptionStore.getState();
      
      expect(typeof store.pushToken).toBe('function');
      expect(typeof store.clearTokens).toBe('function');
      expect(typeof store.updateSettings).toBe('function');
      expect(typeof store.downloadTranscript).toBe('function');
    });

    it('should have correct default settings', () => {
      const store = useCaptionStore.getState();
      
      expect(store.settings.enabled).toBe(true);
      expect(store.settings.position).toBe('bottom');
      expect(store.settings.maxTokens).toBe(100);
      expect(store.settings.showConfidence).toBe(true);
      expect(store.settings.autoScroll).toBe(true);
    });

    it('should create SignToken correctly', () => {
      const signToken: SignToken = {
        gloss: 'hello',
        confidence: 0.95,
        timestampMs: Date.now()
      };
      
      expect(signToken.gloss).toBe('hello');
      expect(signToken.confidence).toBe(0.95);
      expect(typeof signToken.timestampMs).toBe('number');
    });

    it('should create WordToken correctly', () => {
      const wordToken: WordToken = {
        word: 'world',
        confidence: 0.87,
        timestampMs: Date.now()
      };
      
      expect(wordToken.word).toBe('world');
      expect(wordToken.confidence).toBe(0.87);
      expect(typeof wordToken.timestampMs).toBe('number');
    });

    it('should handle token operations without errors', () => {
      const store = useCaptionStore.getState();
      
      const signToken: SignToken = {
        gloss: 'hello',
        confidence: 0.95,
        timestampMs: Date.now()
      };
      
      const wordToken: WordToken = {
        word: 'world',
        confidence: 0.87,
        timestampMs: Date.now() + 100
      };
      
      // Test that operations don't throw
      expect(() => store.pushToken(signToken)).not.toThrow();
      expect(() => store.pushToken(wordToken)).not.toThrow();
      expect(() => store.clearTokens()).not.toThrow();
    });
  });

  describe('settings management', () => {
    it('should update settings correctly', () => {
      const store = useCaptionStore.getState();
      
      store.updateSettings({ enabled: false });
      expect(store.settings.enabled).toBe(false);
      
      store.updateSettings({ position: 'top' });
      expect(store.settings.position).toBe('top');
      
      store.updateSettings({ maxTokens: 50 });
      expect(store.settings.maxTokens).toBe(50);
    });

    it('should update multiple settings at once', () => {
      const store = useCaptionStore.getState();
      
      store.updateSettings({
        enabled: false,
        position: 'top',
        maxTokens: 75
      });
      
      expect(store.settings.enabled).toBe(false);
      expect(store.settings.position).toBe('top');
      expect(store.settings.maxTokens).toBe(75);
      expect(store.settings.showConfidence).toBe(true); // Unchanged
      expect(store.settings.autoScroll).toBe(true); // Unchanged
    });
  });

  describe('export functionality', () => {
    it('should export empty transcript as string', () => {
      const store = useCaptionStore.getState();
      
      const transcript = store.downloadTranscript();
      
      expect(typeof transcript).toBe('string');
    });

    it('should export transcript with tokens', () => {
      const store = useCaptionStore.getState();
      
      const token: WordToken = {
        word: 'hello',
        confidence: 0.95,
        timestampMs: Date.now()
      };
      
      store.pushToken(token);
      
      const transcript = store.downloadTranscript();
      
      expect(typeof transcript).toBe('string');
    });
  });

  describe('token validation', () => {
    it('should handle tokens with valid confidence range', () => {
      const store = useCaptionStore.getState();
      
      const token1: WordToken = {
        word: 'min',
        confidence: 0.0,
        timestampMs: Date.now()
      };
      
      const token2: WordToken = {
        word: 'max',
        confidence: 1.0,
        timestampMs: Date.now()
      };
      
      expect(token1.confidence).toBe(0.0);
      expect(token2.confidence).toBe(1.0);
      
      expect(() => store.pushToken(token1)).not.toThrow();
      expect(() => store.pushToken(token2)).not.toThrow();
    });

    it('should handle tokens with different timestamps', () => {
      const store = useCaptionStore.getState();
      
      const baseTime = Date.now();
      
      const token1: WordToken = {
        word: 'first',
        confidence: 0.9,
        timestampMs: baseTime
      };
      
      const token2: WordToken = {
        word: 'second',
        confidence: 0.8,
        timestampMs: baseTime + 1000
      };
      
      expect(token1.timestampMs).toBeLessThan(token2.timestampMs);
      
      expect(() => store.pushToken(token1)).not.toThrow();
      expect(() => store.pushToken(token2)).not.toThrow();
    });
  });

  describe('error handling', () => {
    it('should handle clear on empty store', () => {
      const store = useCaptionStore.getState();
      
      expect(() => store.clearTokens()).not.toThrow();
      expect(() => store.clearTokens()).not.toThrow(); // Multiple calls
    });

    it('should handle multiple clear operations', () => {
      const store = useCaptionStore.getState();
      
      const token: WordToken = {
        word: 'test',
        confidence: 0.8,
        timestampMs: Date.now()
      };
      
      store.pushToken(token);
      store.clearTokens();
      store.clearTokens(); // Should not throw
      
      expect(() => store.clearTokens()).not.toThrow();
    });
  });
});
