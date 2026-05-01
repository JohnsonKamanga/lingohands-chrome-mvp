// Model Store with IndexedDB
// LingoHands MVP - IDB-backed model loader with cryptographic verification

declare const chrome: any;

export interface ModelInfo {
  id: string;
  name: string;
  description: string;
  type: "onnx" | "wasm" | "json";
  url: string;
  size: number;
  hash: string;
  required: boolean;
  category: "recognition" | "avatar" | "tts";
}

export interface ModelManifest {
  version: string;
  models: ModelInfo[];
  totalSize: number;
  requiredModels: string[];
  optionalModels: string[];
}

export interface DownloadProgress {
  loaded: number;
  total: number;
  percentage: number;
}

export interface ModelLoadOptions {
  signal?: AbortSignal;
  onProgress?: (progress: DownloadProgress) => void;
}

export class ModelLoadError extends Error {
  constructor(
    message: string,
    public readonly code:
      | "NETWORK_ERROR"
      | "HASH_MISMATCH"
      | "ABORTED"
      | "NOT_FOUND",
    public readonly modelId?: string,
  ) {
    super(message);
    this.name = "ModelLoadError";
  }
}

class IndexedDBCache {
  private static readonly DB_NAME = "LingoHandsModels";
  private static readonly STORE_NAME = "models";
  private static readonly VERSION = 1;

  private db: IDBDatabase | null = null;

  async init(): Promise<void> {
    if (this.db) return;

    return new Promise((resolve, reject) => {
      const request = indexedDB.open(
        IndexedDBCache.DB_NAME,
        IndexedDBCache.VERSION,
      );

      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        this.db = request.result;
        resolve();
      };

      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(IndexedDBCache.STORE_NAME)) {
          const store = db.createObjectStore(IndexedDBCache.STORE_NAME);
          store.createIndex("hash", "hash", { unique: false });
          store.createIndex("timestamp", "timestamp", { unique: false });
        }
      };
    });
  }

  async get(modelId: string): Promise<ArrayBuffer | null> {
    await this.init();
    if (!this.db) throw new Error("Database not initialized");

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(
        [IndexedDBCache.STORE_NAME],
        "readonly",
      );
      const store = transaction.objectStore(IndexedDBCache.STORE_NAME);
      const request = store.get(modelId);

      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const result = request.result;
        if (result && result.data) {
          resolve(result.data);
        } else {
          resolve(null);
        }
      };
    });
  }

  async put(modelId: string, data: ArrayBuffer, hash: string): Promise<void> {
    await this.init();
    if (!this.db) throw new Error("Database not initialized");

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(
        [IndexedDBCache.STORE_NAME],
        "readwrite",
      );
      const store = transaction.objectStore(IndexedDBCache.STORE_NAME);

      const entry = {
        id: modelId,
        data,
        hash,
        timestamp: Date.now(),
        size: data.byteLength,
      };

      const request = store.put(entry);
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve();
    });
  }

  async delete(modelId: string): Promise<void> {
    await this.init();
    if (!this.db) throw new Error("Database not initialized");

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(
        [IndexedDBCache.STORE_NAME],
        "readwrite",
      );
      const store = transaction.objectStore(IndexedDBCache.STORE_NAME);
      const request = store.delete(modelId);

      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve();
    });
  }

  async clear(): Promise<void> {
    await this.init();
    if (!this.db) throw new Error("Database not initialized");

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(
        [IndexedDBCache.STORE_NAME],
        "readwrite",
      );
      const store = transaction.objectStore(IndexedDBCache.STORE_NAME);
      const request = store.clear();

      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve();
    });
  }
}

class CryptoHashVerifier {
  static async computeSHA256(buffer: ArrayBuffer): Promise<string> {
    const hashBuffer = await crypto.subtle.digest("SHA-256", buffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const hashHex = hashArray
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
    return `sha256:${hashHex}`;
  }

  static async verifyHash(
    buffer: ArrayBuffer,
    expectedHash: string,
  ): Promise<boolean> {
    if (!expectedHash.startsWith("sha256:")) {
      throw new Error("Expected hash format is sha256:hex");
    }

    const actualHash = await this.computeSHA256(buffer);
    return actualHash === expectedHash;
  }
}

export class ModelStore {
  private static instance: ModelStore;
  private cache: IndexedDBCache;
  private manifest: ModelManifest | null = null;
  private baseUrl: string = "";

  private constructor() {
    this.cache = new IndexedDBCache();
    try {
      // Try to initialize with extension base URL if available
      if (
        typeof chrome !== "undefined" &&
        chrome.runtime &&
        chrome.runtime.getURL
      ) {
        this.baseUrl = chrome.runtime.getURL("");
      }
    } catch (e) {
      console.warn(
        "ModelStore: Could not determine extension base URL automatically",
      );
    }
  }

  static getInstance(): ModelStore {
    if (!ModelStore.instance) {
      ModelStore.instance = new ModelStore();
    }
    return ModelStore.instance;
  }

  /**
   * Sets the base URL for model and manifest loading.
   * Useful in workers where chrome.runtime.getURL might not be available.
   */
  setBaseUrl(url: string): void {
    this.baseUrl = url.endsWith("/") ? url : url + "/";
    console.log(`ModelStore: Base URL set to ${this.baseUrl}`);
    // Clear manifest to force reload from new base URL
    this.manifest = null;
  }

  getBaseUrl(): string {
    return this.baseUrl;
  }

  private get manifestUrl(): string {
    return this.baseUrl + "models/manifest.json";
  }

  async loadManifest(): Promise<ModelManifest> {
    if (this.manifest) return this.manifest;

    try {
      console.log(`ModelStore: Loading manifest from ${this.manifestUrl}`);
      const response = await fetch(this.manifestUrl);
      if (!response.ok) {
        throw new ModelLoadError(
          `Failed to load manifest: ${response.statusText} (${response.status}) at ${this.manifestUrl}`,
          "NETWORK_ERROR",
        );
      }

      const manifest = await response.json();
      this.manifest = manifest;
      return manifest;
    } catch (error) {
      if (error instanceof ModelLoadError) throw error;
      throw new ModelLoadError(
        `Failed to load manifest at ${this.manifestUrl}: ${error instanceof Error ? error.message : "Unknown error"}`,
        "NETWORK_ERROR",
      );
    }
  }

  async getModelInfo(modelId: string): Promise<ModelInfo | null> {
    const manifest = await this.loadManifest();
    return manifest.models.find((model) => model.id === modelId) || null;
  }

  private async fetchWithProgress(
    url: string,
    options: ModelLoadOptions = {},
  ): Promise<ArrayBuffer> {
    const { signal, onProgress } = options;

    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("GET", url, true);
      xhr.responseType = "arraybuffer";

      if (signal) {
        signal.addEventListener("abort", () => {
          xhr.abort();
          reject(new ModelLoadError("Download aborted", "ABORTED"));
        });
      }

      xhr.onprogress = (event) => {
        if (event.lengthComputable && onProgress) {
          const progress: DownloadProgress = {
            loaded: event.loaded,
            total: event.total,
            percentage: Math.round((event.loaded / event.total) * 100),
          };
          onProgress(progress);
        }
      };

      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve(xhr.response);
        } else {
          reject(
            new ModelLoadError(
              `HTTP ${xhr.status}: ${xhr.statusText}`,
              "NETWORK_ERROR",
            ),
          );
        }
      };

      xhr.onerror = () => {
        reject(new ModelLoadError("Network error occurred", "NETWORK_ERROR"));
      };

      xhr.send();
    });
  }

  async get(
    modelId: string,
    options: ModelLoadOptions = {},
  ): Promise<ArrayBuffer> {
    // Check cache first
    try {
      const cachedData = await this.cache.get(modelId);
      if (cachedData) {
        const modelInfo = await this.getModelInfo(modelId);
        if (modelInfo) {
          // Verify cached data hash
          const isValid = await CryptoHashVerifier.verifyHash(
            cachedData,
            modelInfo.hash,
          );
          if (isValid) {
            return cachedData;
          } else {
            // Remove corrupted cache entry
            await this.cache.delete(modelId);
          }
        }
      }
    } catch (error) {
      console.warn(
        "Cache check failed, proceeding with bundled model check:",
        error,
      );
    }

    // Try bundled model first
    try {
      const bundledData = await this.loadBundledModel(modelId);
      if (bundledData) {
        const modelInfo = await this.getModelInfo(modelId);
        if (modelInfo) {
          // Verify bundled data hash
          const isValid = await CryptoHashVerifier.verifyHash(
            bundledData,
            modelInfo.hash,
          );
          if (isValid) {
            // Cache the verified bundled data
            try {
              await this.cache.put(modelId, bundledData, modelInfo.hash);
            } catch (cacheError) {
              console.warn("Failed to cache bundled model:", cacheError);
            }
            return bundledData;
          } else {
            console.warn(`Bundled model ${modelId} failed hash verification`);
          }
        }
      }
    } catch (error) {
      console.warn(
        "Bundled model check failed, proceeding with network fetch:",
        error,
      );
    }

    // Fetch from network as fallback
    const modelInfo = await this.getModelInfo(modelId);
    if (!modelInfo) {
      throw new ModelLoadError(
        `Model not found: ${modelId}`,
        "NOT_FOUND",
        modelId,
      );
    }

    try {
      const absoluteUrl =
        modelInfo.url.startsWith("http") ||
        modelInfo.url.startsWith("chrome-extension")
          ? modelInfo.url
          : this.baseUrl + modelInfo.url;

      console.log(`ModelStore: Fetching model ${modelId} from ${absoluteUrl}`);
      const data = await this.fetchWithProgress(absoluteUrl, options);

      // Verify hash
      const isValid = await CryptoHashVerifier.verifyHash(data, modelInfo.hash);
      if (!isValid) {
        throw new ModelLoadError(
          `Hash verification failed for model: ${modelId}`,
          "HASH_MISMATCH",
          modelId,
        );
      }

      // Cache the verified data
      try {
        await this.cache.put(modelId, data, modelInfo.hash);
      } catch (cacheError) {
        console.warn("Failed to cache model:", cacheError);
        // Continue even if caching fails
      }

      return data;
    } catch (error) {
      if (error instanceof ModelLoadError) throw error;
      throw new ModelLoadError(
        `Failed to load model ${modelId}: ${error instanceof Error ? error.message : "Unknown error"}`,
        "NETWORK_ERROR",
        modelId,
      );
    }
  }

  private async loadBundledModel(modelId: string): Promise<ArrayBuffer | null> {
    try {
      // Determine file extension based on model type
      const modelInfo = await this.getModelInfo(modelId);
      if (!modelInfo) return null;

      let fileExtension =
        modelInfo.type === "wasm"
          ? ".task"
          : modelInfo.type === "json"
            ? ".json"
            : ".onnx";
      let bundledUrl = this.baseUrl + `models/${modelId}${fileExtension}`;

      const response = await fetch(bundledUrl);
      if (!response.ok) {
        console.warn(`Bundled model not found: ${bundledUrl}`);
        return null;
      }

      return await response.arrayBuffer();
    } catch (error) {
      console.warn(`Failed to load bundled model ${modelId}:`, error);
      return null;
    }
  }

  async preloadModels(
    modelIds: string[],
    options: ModelLoadOptions = {},
  ): Promise<void> {
    const manifest = await this.loadManifest();
    const validModelIds = modelIds.filter((id) =>
      manifest.models.some((model) => model.id === id),
    );

    const loadPromises = validModelIds.map(async (modelId) => {
      try {
        await this.get(modelId, options);
      } catch (error) {
        console.error(`Failed to preload model ${modelId}:`, error);
        throw error;
      }
    });

    await Promise.all(loadPromises);
  }

  async clearCache(): Promise<void> {
    await this.cache.clear();
  }

  async getCacheSize(): Promise<number> {
    await this.cache.init();
    // This would require implementing a method to calculate total cache size
    // For now, return a placeholder
    return 0;
  }

  // Utility method for testing/debugging
  async clearModels(): Promise<void> {
    await this.clearCache();
    this.manifest = null;
  }
}

// Export singleton instance
export const modelStore = ModelStore.getInstance();
