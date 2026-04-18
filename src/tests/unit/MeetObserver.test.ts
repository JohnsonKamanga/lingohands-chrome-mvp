// MeetObserver Unit Tests
// LingoHands MVP - Test local video tile detection

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { MeetObserver } from '../../content/MeetObserver';

// Mock chrome runtime API
global.chrome = {
  runtime: {
    getURL: vi.fn((path: string) => `chrome-extension://test/${path}`)
  }
} as any;

// Mock fetch for selectors.json
global.fetch = vi.fn();

describe('MeetObserver', () => {
  let observer: MeetObserver;
  let mockCallback: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    observer = new MeetObserver();
    mockCallback = vi.fn();
    
    // Mock successful selectors.json fetch
    (global.fetch as any).mockResolvedValue({
      ok: true,
      json: async () => ({
        version: '1.0.0',
        lastUpdated: '2024-04-18',
        selectors: {
          localTile: ['[data-self-name]', '[data-requested-participant-id="local"]'],
          videoElement: ['video'],
          tileContainer: ['[data-self-name] div']
        },
        fallback: {
          classBased: ['.local-video'],
          attributeBased: ['[data-is-local="true"]']
        }
      })
    });
  });

  afterEach(() => {
    observer.stop();
    vi.clearAllMocks();
  });

  describe('Tile Detection', () => {
    it('should detect local video tile within 500ms', async () => {
      const startTime = Date.now();
      
      // Start observing
      await observer.start(mockCallback);
      
      // Create a mock local video tile
      const tile = document.createElement('div');
      tile.setAttribute('data-self-name', 'Test User');
      
      const video = document.createElement('video');
      video.src = 'test-video.mp4';
      Object.defineProperty(video, 'videoWidth', { value: 640 });
      Object.defineProperty(video, 'videoHeight', { value: 480 });
      
      tile.appendChild(video);
      document.body.appendChild(tile);
      
      // Wait for detection (should be immediate but allow up to 500ms)
      await new Promise(resolve => setTimeout(resolve, 100));
      
      const endTime = Date.now();
      const detectionTime = endTime - startTime;
      
      expect(detectionTime).toBeLessThan(500);
      expect(mockCallback).toHaveBeenCalledWith(video);
      expect(video.dataset.lhAttached).toBe('1');
    });

    it('should detect tile with data-requested-participant-id="local"', async () => {
      await observer.start(mockCallback);
      
      const tile = document.createElement('div');
      tile.setAttribute('data-requested-participant-id', 'local');
      
      const video = document.createElement('video');
      video.srcObject = new MediaStream();
      Object.defineProperty(video, 'videoWidth', { value: 320 });
      Object.defineProperty(video, 'videoHeight', { value: 240 });
      
      tile.appendChild(video);
      document.body.appendChild(tile);
      
      await new Promise(resolve => setTimeout(resolve, 100));
      
      expect(mockCallback).toHaveBeenCalledWith(video);
      expect(video.dataset.lhAttached).toBe('1');
    });

    it('should not trigger callback for already attached videos', async () => {
      await observer.start(mockCallback);
      
      const tile = document.createElement('div');
      tile.setAttribute('data-self-name', 'Test User');
      
      const video = document.createElement('video');
      video.src = 'test-video.mp4';
      Object.defineProperty(video, 'videoWidth', { value: 640 });
      Object.defineProperty(video, 'videoHeight', { value: 480 });
      video.dataset.lhAttached = '1'; // Pre-mark as attached
      
      tile.appendChild(video);
      document.body.appendChild(tile);
      
      await new Promise(resolve => setTimeout(resolve, 100));
      
      expect(mockCallback).not.toHaveBeenCalled();
    });

    it('should handle tile unmounting and remounting', async () => {
      await observer.start(mockCallback);
      
      // Create initial tile
      const tile = document.createElement('div');
      tile.setAttribute('data-self-name', 'Test User');
      
      const video = document.createElement('video');
      video.src = 'test-video.mp4';
      Object.defineProperty(video, 'videoWidth', { value: 640 });
      Object.defineProperty(video, 'videoHeight', { value: 480 });
      
      tile.appendChild(video);
      document.body.appendChild(tile);
      
      await new Promise(resolve => setTimeout(resolve, 100));
      
      expect(mockCallback).toHaveBeenCalledTimes(1);
      
      // Handle unmount
      observer.handleTileUnmounted(video);
      expect(video.dataset.lhAttached).toBeUndefined();
      
      // Remount (reattach to DOM)
      document.body.appendChild(tile);
      
      await new Promise(resolve => setTimeout(resolve, 100));
      
      expect(mockCallback).toHaveBeenCalledTimes(2);
    });

    it('should use fallback selectors when primary ones fail', async () => {
      // Mock fetch failure to trigger fallback
      (global.fetch as any).mockRejectedValue(new Error('Network error'));
      
      await observer.start(mockCallback);
      
      const tile = document.createElement('div');
      tile.setAttribute('data-is-local', 'true');
      
      const video = document.createElement('video');
      video.src = 'test-video.mp4';
      Object.defineProperty(video, 'videoWidth', { value: 640 });
      Object.defineProperty(video, 'videoHeight', { value: 480 });
      
      tile.appendChild(video);
      document.body.appendChild(tile);
      
      await new Promise(resolve => setTimeout(resolve, 100));
      
      expect(mockCallback).toHaveBeenCalledWith(video);
    });

    it('should ignore invalid video elements', async () => {
      await observer.start(mockCallback);
      
      const tile = document.createElement('div');
      tile.setAttribute('data-self-name', 'Test User');
      
      // Invalid video (no src, srcObject, or dimensions)
      const invalidVideo = document.createElement('video');
      
      tile.appendChild(invalidVideo);
      document.body.appendChild(tile);
      
      await new Promise(resolve => setTimeout(resolve, 100));
      
      expect(mockCallback).not.toHaveBeenCalled();
    });

    it('should clean up properly when stopped', async () => {
      await observer.start(mockCallback);
      
      const tile = document.createElement('div');
      tile.setAttribute('data-self-name', 'Test User');
      
      const video = document.createElement('video');
      video.src = 'test-video.mp4';
      Object.defineProperty(video, 'videoWidth', { value: 640 });
      Object.defineProperty(video, 'videoHeight', { value: 480 });
      
      tile.appendChild(video);
      document.body.appendChild(tile);
      
      await new Promise(resolve => setTimeout(resolve, 100));
      
      expect(mockCallback).toHaveBeenCalledTimes(1);
      
      // Stop observer
      observer.stop();
      
      // Add another tile
      const tile2 = document.createElement('div');
      tile2.setAttribute('data-self-name', 'Test User 2');
      
      const video2 = document.createElement('video');
      video2.src = 'test-video2.mp4';
      Object.defineProperty(video2, 'videoWidth', { value: 640 });
      Object.defineProperty(video2, 'videoHeight', { value: 480 });
      
      tile2.appendChild(video2);
      document.body.appendChild(tile2);
      
      await new Promise(resolve => setTimeout(resolve, 100));
      
      // Should not detect new tile after stopping
      expect(mockCallback).toHaveBeenCalledTimes(1);
    });
  });

  describe('Selector Management', () => {
    it('should return selector version', async () => {
      await observer.start(mockCallback);
      
      const version = observer.getSelectorVersion();
      expect(version).toBe('1.0.0');
    });

    it('should refresh selectors', async () => {
      await observer.start(mockCallback);
      
      // Mock new selectors
      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          version: '2.0.0',
          lastUpdated: '2024-04-19',
          selectors: {
            localTile: ['[data-new-selector]'],
            videoElement: ['video'],
            tileContainer: ['div']
          },
          fallback: {
            classBased: ['.new-class'],
            attributeBased: ['[data-new-attr="true"]']
          }
        })
      });
      
      await observer.refreshSelectors();
      
      const version = observer.getSelectorVersion();
      expect(version).toBe('2.0.0');
    });
  });
});
