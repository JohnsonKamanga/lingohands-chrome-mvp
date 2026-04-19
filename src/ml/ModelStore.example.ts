// ModelStore Usage Example
// LingoHands MVP - Demonstrates how to use the IDB-backed model loader

import { modelStore, ModelLoadError } from './ModelStore';

// Example 1: Basic model loading
async function loadBasicModel() {
  try {
    const modelData = await modelStore.get('mediapipe_holistic');
    console.log('Model loaded successfully:', modelData.byteLength, 'bytes');
  } catch (error) {
    if (error instanceof ModelLoadError) {
      console.error(`Failed to load model: ${error.message}`, {
        code: error.code,
        modelId: error.modelId
      });
    }
  }
}

// Example 2: Loading with progress tracking
async function loadModelWithProgress() {
  const abortController = new AbortController();
  
  try {
    const modelData = await modelStore.get('slr_wlasl2000_int8', {
      signal: abortController.signal,
      onProgress: (progress) => {
        console.log(`Download progress: ${progress.percentage}% (${progress.loaded}/${progress.total} bytes)`);
      }
    });
    
    console.log('SLR model loaded successfully');
    return modelData;
  } catch (error) {
    if (error instanceof ModelLoadError && error.code === 'ABORTED') {
      console.log('Download was cancelled');
    } else {
      console.error('Failed to load model:', error);
    }
    throw error;
  }
}

// Example 3: Preloading multiple models
async function preloadRequiredModels() {
  try {
    await modelStore.preloadModels([
      'mediapipe_holistic',
      'slr_wlasl2000_int8',
      'moonshine_tiny_int8_encoder',
      'moonshine_tiny_int8_decoder'
    ], {
      onProgress: (progress) => {
        console.log(`Preloading model: ${progress.percentage}%`);
      }
    });
    
    console.log('All required models preloaded');
  } catch (error) {
    console.error('Failed to preload models:', error);
  }
}

// Example 4: Getting model information
async function getModelInfo() {
  try {
    const manifest = await modelStore.loadManifest();
    console.log('Available models:');
    
    for (const model of manifest.models) {
      console.log(`- ${model.name} (${model.id})`);
      console.log(`  Type: ${model.type}`);
      console.log(`  Size: ${(model.size / 1024 / 1024).toFixed(2)} MB`);
      console.log(`  Required: ${model.required}`);
      console.log(`  Category: ${model.category}`);
      console.log(`  URL: ${model.url}`);
      console.log('');
    }
    
    // Get specific model info
    const modelInfo = await modelStore.getModelInfo('mediapipe_holistic');
    if (modelInfo) {
      console.log('MediaPipe Holistic model info:', modelInfo);
    }
  } catch (error) {
    console.error('Failed to get model info:', error);
  }
}

// Example 5: Cache management
async function manageCache() {
  try {
    // Get cache size
    const cacheSize = await modelStore.getCacheSize();
    console.log(`Current cache size: ${cacheSize} bytes`);
    
    // Clear cache (useful for development)
    await modelStore.clearCache();
    console.log('Cache cleared');
    
    // Clear all models (cache + manifest)
    await modelStore.clearModels();
    console.log('All models cleared');
  } catch (error) {
    console.error('Cache management failed:', error);
  }
}

// Example 6: Error handling patterns
async function demonstrateErrorHandling() {
  // Handle non-existent model
  try {
    await modelStore.get('non-existent-model');
  } catch (error) {
    if (error instanceof ModelLoadError) {
      switch (error.code) {
        case 'NOT_FOUND':
          console.log('Model not found in manifest');
          break;
        case 'NETWORK_ERROR':
          console.log('Network error occurred');
          break;
        case 'HASH_MISMATCH':
          console.log('Model file corrupted (hash mismatch)');
          break;
        case 'ABORTED':
          console.log('Download was cancelled');
          break;
      }
    }
  }
  
  // Handle cancellation
  const abortController = new AbortController();
  const loadPromise = modelStore.get('large-model', {
    signal: abortController.signal
  });
  
  // Cancel after 1 second
  setTimeout(() => abortController.abort(), 1000);
  
  try {
    await loadPromise;
  } catch (error) {
    if (error instanceof ModelLoadError && error.code === 'ABORTED') {
      console.log('Model loading was cancelled as expected');
    }
  }
}

// Example 7: Integration with ML pipeline
class MLPipeline {
  private models = new Map<string, ArrayBuffer>();
  
  async initialize() {
    try {
      // Load all required models
      const requiredModels = [
        'mediapipe_holistic',
        'slr_wlasl2000_int8',
        'moonshine_tiny_int8_encoder',
        'moonshine_tiny_int8_decoder'
      ];
      
      for (const modelId of requiredModels) {
        console.log(`Loading ${modelId}...`);
        const modelData = await modelStore.get(modelId, {
          onProgress: (progress) => {
            console.log(`${modelId}: ${progress.percentage}%`);
          }
        });
        
        this.models.set(modelId, modelData);
        console.log(`${modelId} loaded successfully`);
      }
      
      console.log('ML pipeline initialized with all models');
    } catch (error) {
      console.error('Failed to initialize ML pipeline:', error);
      throw error;
    }
  }
  
  getModel(modelId: string): ArrayBuffer | undefined {
    return this.models.get(modelId);
  }
  
  async reloadModel(modelId: string) {
    // Clear cache for this specific model and reload
    await modelStore.clearCache();
    const modelData = await modelStore.get(modelId);
    this.models.set(modelId, modelData);
    console.log(`Model ${modelId} reloaded`);
  }
  
  async cleanup() {
    this.models.clear();
    await modelStore.clearCache();
    console.log('ML pipeline cleaned up');
  }
}

// Export examples for use in other modules
export {
  loadBasicModel,
  loadModelWithProgress,
  preloadRequiredModels,
  getModelInfo,
  manageCache,
  demonstrateErrorHandling,
  MLPipeline
};
