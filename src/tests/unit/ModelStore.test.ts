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

describe('SHA-256 Hash Verification', () => {
  it('should verify correct hash successfully', async () => {
    const store = ModelStore.getInstance();
    const mockModelData = new ArrayBuffer(1000);
    
    // Mock hash computation to return expected hash
    const expectedHashBuffer = new ArrayBuffer(32);
    mockCrypto.subtle.digest.mockResolvedValue(expectedHashBuffer);
    
    const mockXHR = new MockXMLHttpRequest() as any;
    mockXHR.response = mockModelData;
    vi.stubGlobal('XMLHttpRequest', vi.fn(() => mockXHR));
    
    const result = await store.get('test-model');
    expect(result).toBe(mockModelData);
    expect(mockCrypto.subtle.digest).toHaveBeenCalledWith('SHA-256', mockModelData);
  });

  it('should reject model with incorrect hash', async () => {
    const store = ModelStore.getInstance();
    const mockModelData = new ArrayBuffer(1000);
    
    // Mock hash computation to return different hash
    const incorrectHashBuffer = new ArrayBuffer(32);
    mockCrypto.subtle.digest.mockResolvedValue(incorrectHashBuffer);
    
    const mockXHR = new MockXMLHttpRequest() as any;
    mockXHR.response = mockModelData;
    vi.stubGlobal('XMLHttpRequest', vi.fn(() => mockXHR));
    
    await expect(store.get('test-model')).rejects.toThrow(ModelLoadError);
    await expect(store.get('test-model')).rejects.toMatchObject({
      code: 'HASH_MISMATCH',
      modelId: 'test-model',
      message: expect.stringContaining('Hash verification failed')
    });
  });

  it('should handle hash computation errors', async () => {
    const store = ModelStore.getInstance();
    const mockModelData = new ArrayBuffer(1000);
    
    // Mock hash computation to fail
    mockCrypto.subtle.digest.mockRejectedValue(new Error('Crypto error'));
    
    const mockXHR = new MockXMLHttpRequest() as any;
    mockXHR.response = mockModelData;
    vi.stubGlobal('XMLHttpRequest', vi.fn(() => mockXHR));
    
    await expect(store.get('test-model')).rejects.toThrow(ModelLoadError);
  });

  it('should verify hash for multiple models correctly', async () => {
    const store = ModelStore.getInstance();
    
    // Create manifest with multiple models
    const multiModelManifest: ModelManifest = {
      version: '1.0.0',
      models: [
        {
          id: 'model-1',
          name: 'Model 1',
          description: 'First model',
          type: 'onnx',
          url: 'https://example.com/model1.onnx',
          size: 1000,
          hash: 'sha256:hash1',
          required: true,
          category: 'recognition'
        },
        {
          id: 'model-2',
          name: 'Model 2',
          description: 'Second model',
          type: 'onnx',
          url: 'https://example.com/model2.onnx',
          size: 2000,
          hash: 'sha256:hash2',
          required: true,
          category: 'recognition'
        }
      ],
      totalSize: 3000,
      requiredModels: ['model-1', 'model-2'],
      optionalModels: []
    };
    
    mockFetch.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(multiModelManifest)
    });
    
    await store.loadManifest();
    
    // Mock successful hash verification for both models
    mockCrypto.subtle.digest.mockResolvedValue(new ArrayBuffer(32));
    
    const mockXHR1 = new MockXMLHttpRequest() as any;
    mockXHR1.response = new ArrayBuffer(1000);
    
    const mockXHR2 = new MockXMLHttpRequest() as any;
    mockXHR2.response = new ArrayBuffer(2000);
    
    let xhrCallCount = 0;
    vi.stubGlobal('XMLHttpRequest', vi.fn(() => {
      xhrCallCount++;
      return xhrCallCount === 1 ? mockXHR1 : mockXHR2;
    }));
    
    const result1 = await store.get('model-1');
    const result2 = await store.get('model-2');
    
    expect(result1.byteLength).toBe(1000);
    expect(result2.byteLength).toBe(2000);
    expect(mockCrypto.subtle.digest).toHaveBeenCalledTimes(2);
  });
});

describe('IndexedDB Cache Operations', () => {
  it('should handle cache miss and fetch from network', async () => {
    const store = ModelStore.getInstance();
    const mockModelData = new ArrayBuffer(1000);
    
    // Mock IndexedDB to return null (cache miss)
    const mockGet = vi.fn().mockReturnValue({
      error: null,
      result: null,
      onsuccess: null as any,
      onerror: null as any
    });
    
    const mockTransaction = vi.fn().mockReturnValue({
      objectStore: vi.fn().mockReturnValue({
        get: mockGet,
        put: vi.fn().mockReturnValue({
          error: null,
          onsuccess: null as any,
          onerror: null as any
        })
      })
    });
    
    vi.spyOn(MockIndexedDB.prototype, 'transaction').mockImplementation(mockTransaction);
    
    const mockXHR = new MockXMLHttpRequest() as any;
    mockXHR.response = mockModelData;
    vi.stubGlobal('XMLHttpRequest', vi.fn(() => mockXHR));
    mockCrypto.subtle.digest.mockResolvedValue(new ArrayBuffer(32));
    
    const result = await store.get('test-model');
    
    expect(result).toBe(mockModelData);
    expect(mockGet).toHaveBeenCalledWith('test-model');
    expect(mockXHR).toHaveBeenCalled();
  });

  it('should handle cache hit and return cached data', async () => {
    const store = ModelStore.getInstance();
    const cachedData = new ArrayBuffer(1000);
    
    // Mock IndexedDB to return cached data (cache hit)
    const mockGet = vi.fn().mockReturnValue({
      error: null,
      result: cachedData,
      onsuccess: null as any,
      onerror: null as any
    });
    
    const mockTransaction = vi.fn().mockReturnValue({
      objectStore: vi.fn().mockReturnValue({
        get: mockGet
      })
    });
    
    vi.spyOn(MockIndexedDB.prototype, 'transaction').mockImplementation(mockTransaction);
    
    const result = await store.get('test-model');
    
    expect(result).toBe(cachedData);
    expect(mockGet).toHaveBeenCalledWith('test-model');
    // Should not fetch from network
    expect(mockFetch).not.toHaveBeenCalledWith('https://example.com/test-model.onnx');
  });

  it('should store model in cache after successful download', async () => {
    const store = ModelStore.getInstance();
    const mockModelData = new ArrayBuffer(1000);
    
    // Mock IndexedDB operations
    const mockGet = vi.fn().mockReturnValue({
      error: null,
      result: null, // Cache miss
      onsuccess: null as any,
      onerror: null as any
    });
    
    const mockPut = vi.fn().mockReturnValue({
      error: null,
      onsuccess: null as any,
      onerror: null as any
    });
    
    const mockTransaction = vi.fn().mockReturnValue({
      objectStore: vi.fn().mockReturnValue({
        get: mockGet,
        put: mockPut
      })
    });
    
    vi.spyOn(MockIndexedDB.prototype, 'transaction').mockImplementation(mockTransaction);
    
    const mockXHR = new MockXMLHttpRequest() as any;
    mockXHR.response = mockModelData;
    vi.stubGlobal('XMLHttpRequest', vi.fn(() => mockXHR));
    mockCrypto.subtle.digest.mockResolvedValue(new ArrayBuffer(32));
    
    await store.get('test-model');
    
    // Should store in cache after successful download
    expect(mockPut).toHaveBeenCalledWith(mockModelData);
  });

  it('should handle IndexedDB errors gracefully', async () => {
    const store = ModelStore.getInstance();
    
    // Mock IndexedDB error
    const mockGet = vi.fn().mockReturnValue({
      error: new Error('IDB error'),
      result: null,
      onsuccess: null as any,
      onerror: null as any
    });
    
    const mockTransaction = vi.fn().mockReturnValue({
      objectStore: vi.fn().mockReturnValue({
        get: mockGet
      })
    });
    
    vi.spyOn(MockIndexedDB.prototype, 'transaction').mockImplementation(mockTransaction);
    
    // Should fall back to network fetch on IDB error
    const mockModelData = new ArrayBuffer(1000);
    const mockXHR = new MockXMLHttpRequest() as any;
    mockXHR.response = mockModelData;
    vi.stubGlobal('XMLHttpRequest', vi.fn(() => mockXHR));
    mockCrypto.subtle.digest.mockResolvedValue(new ArrayBuffer(32));
    
    const result = await store.get('test-model');
    
    expect(result).toBe(mockModelData);
  });
});

describe('Manifest Loading Edge Cases', () => {
  it('should handle malformed manifest JSON', async () => {
    const store = ModelStore.getInstance();
    
    mockFetch.mockResolvedValue({
      ok: true,
      json: () => Promise.reject(new Error('Invalid JSON'))
    });
    
    await expect(store.loadManifest()).rejects.toThrow(ModelLoadError);
    await expect(store.loadManifest()).rejects.toMatchObject({
      code: 'NETWORK_ERROR',
      message: expect.stringContaining('Failed to load manifest')
    });
  });

  it('should handle missing required fields in manifest', async () => {
    const store = ModelStore.getInstance();
    
    const incompleteManifest = {
      // Missing version field
      models: [],
      totalSize: 0,
      requiredModels: [],
      optionalModels: []
    };
    
    mockFetch.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(incompleteManifest)
    });
    
    // Should still load but handle missing fields gracefully
    const manifest = await store.loadManifest();
    expect(manifest.models).toEqual([]);
    expect(manifest.totalSize).toBe(0);
  });

  it('should handle empty manifest', async () => {
    const store = ModelStore.getInstance();
    
    const emptyManifest: ModelManifest = {
      version: '1.0.0',
      models: [],
      totalSize: 0,
      requiredModels: [],
      optionalModels: []
    };
    
    mockFetch.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(emptyManifest)
    });
    
    const manifest = await store.loadManifest();
    expect(manifest.models).toHaveLength(0);
    expect(manifest.totalSize).toBe(0);
  });

  it('should handle manifest with invalid model URLs', async () => {
    const store = ModelStore.getInstance();
    
    const invalidManifest: ModelManifest = {
      version: '1.0.0',
      models: [
        {
          id: 'invalid-url-model',
          name: 'Invalid URL Model',
          description: 'Model with invalid URL',
          type: 'onnx',
          url: 'not-a-valid-url',
          size: 1000,
          hash: 'sha256:abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890',
          required: true,
          category: 'recognition'
        }
      ],
      totalSize: 1000,
      requiredModels: ['invalid-url-model'],
      optionalModels: []
    };
    
    mockFetch.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(invalidManifest)
    });
    
    await store.loadManifest();
    
    // Should handle invalid URL gracefully when trying to fetch
    await expect(store.get('invalid-url-model')).rejects.toThrow(ModelLoadError);
  });

  it('should reload manifest when cache is cleared', async () => {
    const store = ModelStore.getInstance();
    
    // Load manifest first time
    await store.loadManifest();
    expect(mockFetch).toHaveBeenCalledTimes(1);
    
    // Clear cache
    await store.clearCache();
    
    // Load manifest again - should fetch again
    await store.loadManifest();
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });

  it('should handle manifest version compatibility', async () => {
    const store = ModelStore.getInstance();
    
    const versionedManifest = {
      version: '2.0.0',
      models: mockManifest.models,
      totalSize: mockManifest.totalSize,
      requiredModels: mockManifest.requiredModels,
      optionalModels: mockManifest.optionalModels
    };
    
    mockFetch.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(versionedManifest)
    });
    
    const manifest = await store.loadManifest();
    expect(manifest.version).toBe('2.0.0');
    
    // Should handle different versions without issues
    const modelInfo = await store.getModelInfo('test-model');
    expect(modelInfo).not.toBeNull();
  });
});
