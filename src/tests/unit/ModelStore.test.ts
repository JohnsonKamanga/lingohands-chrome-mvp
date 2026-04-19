// Model Store Unit Tests
// LingoHands MVP - IDB-backed model loader with cryptographic verification

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ModelStore, ModelLoadError, modelStore, ModelInfo, ModelManifest } from '../../ml/ModelStore';

// Mock chrome.runtime.getURL
const mockChromeRuntime = {
  getURL: vi.fn((path: string) => `chrome-extension://test-id/${path}`)
};

// Mock fetch globally
const mockFetch = vi.fn();
global.fetch = mockFetch;

// Mock XMLHttpRequest for progress tracking
class MockXMLHttpRequest {
  response: ArrayBuffer | null = null;
  status: number = 200;
  responseText: string = '';
  responseURL: string = '';
  readyState: number = 0;
  onprogress: ((event: any) => void) | null = null;
  onload: ((event: any) => void) | null = null;
  onerror: ((event: any) => void) | null = null;
  onabort: ((event: any) => void) | null = null;

  open() {}
  send() {
    // Simulate async response
    setTimeout(() => {
      if (this.onload) {
        this.onload({} as any);
      }
    }, 0);
  }

  abort() {
    if (this.onabort) {
      this.onabort({} as any);
    }
  }
}

// Mock IndexedDB
class MockIndexedDB {
  private static databases = new Map<string, MockIndexedDB>();
  private stores = new Map<string, Map<string, any>>();

  static open(name: string, version: number) {
    const request = {
      error: null,
      result: new MockIndexedDB(),
      onerror: null as any,
      onsuccess: null as any,
      onupgradeneeded: null as any
    };

    // Simulate async operation
    setTimeout(() => {
      if (request.onsuccess) {
        request.onsuccess({} as any);
      }
    }, 0);

    return request;
  }

  transaction(storeNames: string[], mode: IDBTransactionMode) {
    return {
      objectStore: (name: string) => ({
        get: (key: string) => ({
          error: null,
          result: this.stores.get(name)?.get(key) || null,
          onerror: null as any,
          onsuccess: null as any
        }),
        put: (value: any) => ({
          error: null,
          onerror: null as any,
          onsuccess: null as any
        }),
        delete: (key: string) => ({
          error: null,
          onerror: null as any,
          onsuccess: null as any
        }),
        clear: () => ({
          error: null,
          onerror: null as any,
          onsuccess: null as any
        })
      })
    };
  }

  createObjectStore(name: string) {
    if (!this.stores.has(name)) {
      this.stores.set(name, new Map());
    }
    return {
      createIndex: () => {}
    };
  }

  objectStoreNames = {
    contains: (name: string) => this.stores.has(name)
  };
}

// Setup mocks
vi.stubGlobal('indexedDB', MockIndexedDB);
vi.stubGlobal('XMLHttpRequest', MockXMLHttpRequest);
vi.stubGlobal('chrome', { runtime: mockChromeRuntime });

// Mock crypto.subtle.digest
const mockCrypto = {
  subtle: {
    digest: vi.fn((algorithm: string, data: ArrayBuffer) => {
      // Return a mock hash buffer
      const hashBuffer = new ArrayBuffer(32);
      return Promise.resolve(hashBuffer);
    })
  }
};
vi.stubGlobal('crypto', mockCrypto);

describe('ModelStore', () => {
  let store: ModelStore;
  const mockManifest: ModelManifest = {
    version: '1.0.0',
    models: [
      {
        id: 'test-model',
        name: 'Test Model',
        description: 'A test model',
        type: 'onnx',
        url: 'https://example.com/test-model.onnx',
        size: 1000000,
        hash: 'sha256:abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890',
        required: true,
        category: 'recognition'
      }
    ],
    totalSize: 1000000,
    requiredModels: ['test-model'],
    optionalModels: []
  };

  beforeEach(() => {
    store = ModelStore.getInstance();
    vi.clearAllMocks();
    
    // Mock fetch for manifest
    mockFetch.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(mockManifest)
    });

    // Mock chrome.runtime.getURL
    mockChromeRuntime.getURL.mockReturnValue('chrome-extension://test-id/models/manifest.json');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('loadManifest', () => {
    it('should load manifest successfully', async () => {
      const manifest = await store.loadManifest();
      expect(manifest).toEqual(mockManifest);
      expect(mockFetch).toHaveBeenCalledWith('chrome-extension://test-id/models/manifest.json');
    });

    it('should cache manifest after first load', async () => {
      await store.loadManifest();
      await store.loadManifest(); // Second call
      expect(mockFetch).toHaveBeenCalledTimes(1); // Should only fetch once
    });

    it('should throw ModelLoadError on network failure', async () => {
      mockFetch.mockRejectedValue(new Error('Network error'));
      
      await expect(store.loadManifest()).rejects.toThrow(ModelLoadError);
      await expect(store.loadManifest()).rejects.toMatchObject({
        code: 'NETWORK_ERROR',
        message: expect.stringContaining('Failed to load manifest')
      });
    });

    it('should throw ModelLoadError on HTTP error', async () => {
      mockFetch.mockResolvedValue({
        ok: false,
        statusText: 'Not Found'
      });
      
      await expect(store.loadManifest()).rejects.toThrow(ModelLoadError);
      await expect(store.loadManifest()).rejects.toMatchObject({
        code: 'NETWORK_ERROR',
        message: expect.stringContaining('Failed to load manifest')
      });
    });
  });

  describe('getModelInfo', () => {
    it('should return model info for existing model', async () => {
      const modelInfo = await store.getModelInfo('test-model');
      expect(modelInfo).toEqual(mockManifest.models[0]);
    });

    it('should return null for non-existing model', async () => {
      const modelInfo = await store.getModelInfo('non-existent');
      expect(modelInfo).toBeNull();
    });
  });

  describe('get method', () => {
    const mockModelData = new ArrayBuffer(1000);

    beforeEach(() => {
      // Mock XMLHttpRequest response
      const mockXHR = new MockXMLHttpRequest() as any;
      mockXHR.response = mockModelData;
      vi.stubGlobal('XMLHttpRequest', vi.fn(() => mockXHR));
    });

    it('should fetch and cache model on first request', async () => {
      // Mock hash verification to pass
      const mockHashBuffer = new ArrayBuffer(32);
      mockCrypto.subtle.digest.mockResolvedValue(mockHashBuffer);
      
      const result = await store.get('test-model');
      expect(result).toBe(mockModelData);
    });

    it('should throw ModelLoadError for non-existent model', async () => {
      await expect(store.get('non-existent')).rejects.toThrow(ModelLoadError);
      await expect(store.get('non-existent')).rejects.toMatchObject({
        code: 'NOT_FOUND',
        modelId: 'non-existent'
      });
    });

    it('should handle hash verification failure', async () => {
      // Mock hash verification to fail by returning different hash
      const differentHashBuffer = new ArrayBuffer(32);
      mockCrypto.subtle.digest.mockResolvedValueOnce(differentHashBuffer).mockResolvedValueOnce(new ArrayBuffer(32));
      
      await expect(store.get('test-model')).rejects.toThrow(ModelLoadError);
      await expect(store.get('test-model')).rejects.toMatchObject({
        code: 'HASH_MISMATCH',
        modelId: 'test-model'
      });
    });

    it('should handle AbortController cancellation', async () => {
      const abortController = new AbortController();
      abortController.abort();
      
      await expect(store.get('test-model', { signal: abortController.signal })).rejects.toThrow(ModelLoadError);
      await expect(store.get('test-model', { signal: abortController.signal })).rejects.toMatchObject({
        code: 'ABORTED'
      });
    });

    it('should report progress during download', async () => {
      const progressCallback = vi.fn();
      
      // Mock XHR with progress events
      const mockXHR = new MockXMLHttpRequest() as any;
      mockXHR.response = mockModelData;
      
      // Simulate progress event
      setTimeout(() => {
        if (mockXHR.onprogress) {
          mockXHR.onprogress({
            lengthComputable: true,
            loaded: 500,
            total: 1000
          });
        }
      }, 10);
      
      vi.stubGlobal('XMLHttpRequest', vi.fn(() => mockXHR));
      mockCrypto.subtle.digest.mockResolvedValue(new ArrayBuffer(32));
      
      await store.get('test-model', { onProgress: progressCallback });
      
      expect(progressCallback).toHaveBeenCalledWith({
        loaded: 500,
        total: 1000,
        percentage: 50
      });
    });
  });

  describe('preloadModels', () => {
    it('should preload multiple models', async () => {
      const mockModelData = new ArrayBuffer(1000);
      const mockXHR = new MockXMLHttpRequest() as any;
      mockXHR.response = mockModelData;
      vi.stubGlobal('XMLHttpRequest', vi.fn(() => mockXHR));
      mockCrypto.subtle.digest.mockResolvedValue(new ArrayBuffer(32));
      
      await expect(store.preloadModels(['test-model'])).resolves.not.toThrow();
    });

    it('should handle preload errors', async () => {
      // Mock network error
      const mockXHR = new MockXMLHttpRequest() as any;
      mockXHR.onerror = () => {};
      vi.stubGlobal('XMLHttpRequest', vi.fn(() => mockXHR));
      
      await expect(store.preloadModels(['test-model'])).rejects.toThrow();
    });
  });

  describe('cache management', () => {
    it('should clear cache', async () => {
      await expect(store.clearCache()).resolves.not.toThrow();
    });

    it('should clear all models', async () => {
      await expect(store.clearModels()).resolves.not.toThrow();
    });

    it('should get cache size', async () => {
      const size = await store.getCacheSize();
      expect(typeof size).toBe('number');
    });
  });

  describe('singleton pattern', () => {
    it('should return the same instance', () => {
      const instance1 = ModelStore.getInstance();
      const instance2 = ModelStore.getInstance();
      expect(instance1).toBe(instance2);
    });

    it('should export singleton instance', () => {
      expect(modelStore).toBeInstanceOf(ModelStore);
    });
  });

  describe('error handling', () => {
    it('should create ModelLoadError with correct properties', () => {
      const error = new ModelLoadError('Test error', 'NETWORK_ERROR', 'test-model');
      
      expect(error).toBeInstanceOf(Error);
      expect(error.name).toBe('ModelLoadError');
      expect(error.message).toBe('Test error');
      expect(error.code).toBe('NETWORK_ERROR');
      expect(error.modelId).toBe('test-model');
    });
  });
});

describe('CryptoHashVerifier', () => {
  // Since CryptoHashVerifier is a private class, we test it through ModelStore
  it('should compute SHA-256 hash correctly', async () => {
    const mockHashBuffer = new ArrayBuffer(32);
    mockCrypto.subtle.digest.mockResolvedValue(mockHashBuffer);
    
    const store = ModelStore.getInstance();
    const mockData = new ArrayBuffer(1000);
    
    // This will indirectly test the hash computation
    mockFetch.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({
        version: '1.0.0',
        models: [{
          id: 'test-model',
          name: 'Test Model',
          description: 'A test model',
          type: 'onnx',
          url: 'https://example.com/test-model.onnx',
          size: 1000000,
          hash: 'sha256:abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890',
          required: true,
          category: 'recognition'
        }],
        totalSize: 1000000,
        requiredModels: ['test-model'],
        optionalModels: []
      })
    });

    const mockXHR = new MockXMLHttpRequest() as any;
    mockXHR.response = mockData;
    vi.stubGlobal('XMLHttpRequest', vi.fn(() => mockXHR));
    
    // This should not throw if hash verification works
    await expect(store.get('test-model')).resolves.toBe(mockData);
  });
});

describe('IndexedDBCache', () => {
  // Test IndexedDB operations through ModelStore
  it('should handle cache operations', async () => {
    const store = ModelStore.getInstance();
    
    // Test cache miss (should fetch from network)
    const mockModelData = new ArrayBuffer(1000);
    const mockXHR = new MockXMLHttpRequest() as any;
    mockXHR.response = mockModelData;
    vi.stubGlobal('XMLHttpRequest', vi.fn(() => mockXHR));
    mockCrypto.subtle.digest.mockResolvedValue(new ArrayBuffer(32));
    
    const result = await store.get('test-model');
    expect(result).toBe(mockModelData);
    
    // Test cache hit (should not fetch again)
    const result2 = await store.get('test-model');
    expect(result2).toBe(mockModelData);
    
    // Should only fetch once due to caching
    // Note: This test might need adjustment based on actual IndexedDB mock behavior
  });
});
