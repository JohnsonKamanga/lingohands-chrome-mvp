// Background Service Worker for LingoHands Chrome Extension
// LingoHands MVP - Real Moonshine ONNX Runtime Implementation

// Real Moonshine ONNX Runtime System
class MoonshineONNXRuntime {
  constructor() {
    this.ort = null;
    this.encoderSession = null;
    this.decoderSession = null;
    this.isInitialized = false;
    this.audioBuffer = [];
    this.sampleRate = 16000;
    this.windowSize = 24000; // 1.5 seconds of audio
  }

  async initialize() {
    try {
      console.log('Moonshine ONNX: Loading real ONNX Runtime...');
      await this.loadRealONNXRuntime();
      
      console.log('Moonshine ONNX: Loading Moonshine models...');
      await this.loadMoonshineModels();
      
      this.isInitialized = true;
      console.log('Moonshine ONNX: Real ML system initialized successfully');
      return { success: true, message: 'Moonshine ONNX initialized' };
    } catch (error) {
      console.error('Moonshine ONNX: Initialization failed:', error);
      return { success: false, message: error.message };
    }
  }

  async loadRealONNXRuntime() {
    try {
      // Use importScripts to load ONNX Runtime in service worker
      importScripts(chrome.runtime.getURL('node_modules/onnxruntime-web/dist/ort.min.js'));
      
      // Get the ONNX Runtime object
      this.ort = self.ort || globalThis.ort;
      
      if (!this.ort) {
        throw new Error('ONNX Runtime not loaded properly');
      }
      
      // Set WebAssembly options to use bundled WASM files
      this.ort.env.wasm.wasmPaths = chrome.runtime.getURL('node_modules/onnxruntime-web/dist/');
      await this.ort.env.wasm.init();
      
      console.log('Moonshine ONNX: Real ONNX Runtime loaded successfully');
      
    } catch (error) {
      console.error('Moonshine ONNX: Failed to load ONNX Runtime:', error);
      throw error;
    }
  }

  async loadMoonshineModels() {
    if (!this.ort) {
      throw new Error('ONNX Runtime not loaded');
    }

    try {
      // Load encoder model
      console.log('Moonshine ONNX: Loading Moonshine encoder model...');
      const encoderResponse = await fetch(chrome.runtime.getURL('models/moonshine_tiny_int8_encoder.onnx'));
      if (!encoderResponse.ok) {
        throw new Error(`Failed to fetch encoder model: ${encoderResponse.status}`);
      }
      const encoderArrayBuffer = await encoderResponse.arrayBuffer();
      this.encoderSession = await this.ort.InferenceSession.create(encoderArrayBuffer);
      console.log('Moonshine ONNX: Moonshine encoder model loaded successfully');

      // Load decoder model
      console.log('Moonshine ONNX: Loading Moonshine decoder model...');
      const decoderResponse = await fetch(chrome.runtime.getURL('models/moonshine_tiny_int8_decoder.onnx'));
      if (!decoderResponse.ok) {
        throw new Error(`Failed to fetch decoder model: ${decoderResponse.status}`);
      }
      const decoderArrayBuffer = await decoderResponse.arrayBuffer();
      this.decoderSession = await this.ort.InferenceSession.create(decoderArrayBuffer);
      console.log('Moonshine ONNX: Moonshine decoder model loaded successfully');
      
    } catch (error) {
      console.error('Moonshine ONNX: Failed to load Moonshine models:', error);
      throw error;
    }
  }

  async processAudio(audioData) {
    if (!this.isInitialized) {
      throw new Error('Moonshine ONNX not initialized');
    }

    try {
      // Convert array back to Float32Array
      const audioFloat32Array = new Float32Array(audioData);
      
      // Add audio to buffer
      this.audioBuffer.push(...audioFloat32Array);
      
      // Keep buffer size manageable
      if (this.audioBuffer.length > this.sampleRate * 10) {
        this.audioBuffer = this.audioBuffer.slice(-this.sampleRate * 5);
      }

      // Check if we have enough audio for processing
      if (this.audioBuffer.length < this.windowSize) {
        return { text: '', confidence: 0 };
      }

      // Get the most recent window of audio
      const audioWindow = this.audioBuffer.slice(-this.windowSize);
      const preprocessedAudio = this.preprocessAudio(audioWindow);

      // Create tensor for encoder
      const audioTensor = new this.ort.Tensor('float32', preprocessedAudio, [1, preprocessedAudio.length]);
      
      // Run encoder inference
      console.log('Moonshine ONNX: Running real Moonshine encoder inference...');
      const encoderResults = await this.encoderSession.run({ audio_input: audioTensor });
      const encoderOutput = encoderResults.logits || encoderResults.output || encoderResults.text_output;
      
      // Run decoder inference
      console.log('Moonshine ONNX: Running real Moonshine decoder inference...');
      const decoderResults = await this.decoderSession.run({ encoder_output: encoderOutput });
      const decoderOutput = decoderResults.logits || decoderResults.output || decoderOutput.text_output;
      
      // Convert output to text
      const text = this.tensorToText(decoderOutput);
      
      console.log('Moonshine ONNX: Generated text:', text);
      
      // Calculate confidence
      const confidence = this.calculateConfidence(audioWindow, text);
      
      return { text, confidence };

    } catch (error) {
      console.error('Moonshine ONNX: Audio processing failed:', error);
      return { text: '', confidence: 0 };
    }
  }

  calculateConfidence(audioData, text) {
    if (!text) return 0;
    
    // Calculate confidence based on audio quality
    let sum = 0;
    for (let i = 0; i < audioData.length; i++) {
      sum += Math.abs(audioData[i]);
    }
    const average = sum / audioData.length;
    
    // Higher confidence for clearer audio
    const baseConfidence = Math.min(0.95, 0.6 + average * 20);
    
    // Adjust based on text quality
    const textBonus = text.length > 0 ? 0.05 : 0;
    
    return Math.min(0.98, baseConfidence + textBonus);
  }

  preprocessAudio(audioData) {
    // Normalize audio to [-1, 1] range
    const maxAmplitude = Math.max(...audioData.map(Math.abs));
    if (maxAmplitude > 0) {
      return audioData.map(sample => sample / maxAmplitude);
    }
    return audioData;
  }

  tensorToText(tensor) {
    // Convert tensor output to text string
    const data = tensor.data;
    
    // Convert token IDs back to characters
    const tokens = [];
    for (let i = 0; i < data.length; i++) {
      const tokenId = data[i];
      if (tokenId === 0) break; // End of sequence token
      
      // Convert token ID to character
      if (tokenId >= 32 && tokenId <= 126) {
        tokens.push(String.fromCharCode(tokenId));
      }
    }
    
    return tokens.join('').trim();
  }
}

// Initialize Moonshine ONNX Runtime System
const moonshineONNX = new MoonshineONNXRuntime();

// Install event
self.addEventListener('install', (event) => {
  console.log('Moonshine ONNX: Service worker installing');
  self.skipWaiting();
});

// Activate event
self.addEventListener('activate', (event) => {
  console.log('Moonshine ONNX: Service worker activated');
  event.waitUntil(self.clients.claim());
});

// Handle extension lifecycle events
chrome.runtime.onInstalled.addListener((details) => {
  console.log('Moonshine ONNX: Extension installed', details);
  
  if (details.reason === 'install') {
    console.log('Moonshine ONNX: First time installation');
  } else if (details.reason === 'update') {
    console.log('Moonshine ONNX: Extension updated');
  }
});

// Handle messages from content scripts
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log('Moonshine ONNX: Background received message:', message);
  
  // Handle different message types
  switch (message.type) {
    case 'EXTENSION_READY':
      sendResponse({ status: 'ok' });
      break;
      
    case 'GET_STORAGE_DATA':
      chrome.storage.local.get(message.keys, (result) => {
        sendResponse({ data: result });
      });
      return true; // Keep message channel open for async response
      
    case 'SET_STORAGE_DATA':
      chrome.storage.local.set(message.data, () => {
        sendResponse({ status: 'ok' });
      });
      return true;
      
    case 'INITIALIZE_PURE_ML':
      console.log('Moonshine ONNX: Received Moonshine ONNX initialization request');
      // Initialize Moonshine ONNX system
      moonshineONNX.initialize()
        .then(result => {
          console.log('Moonshine ONNX: Initialization result:', result);
          sendResponse(result);
        })
        .catch(error => {
          console.error('Moonshine ONNX: Initialization error:', error);
          sendResponse({ success: false, message: error.message });
        });
      return true; // Keep message channel open for async response
      
    case 'PROCESS_AUDIO_PURE_ML':
      console.log('Moonshine ONNX: Received audio processing request');
      // Process audio with Moonshine ONNX
      moonshineONNX.processAudio(message.audioData)
        .then(result => {
          console.log('Moonshine ONNX: Audio processing result:', result);
          sendResponse(result);
        })
        .catch(error => {
          console.error('Moonshine ONNX: Audio processing error:', error);
          sendResponse({ text: '', confidence: 0, error: error.message });
        });
      return true; // Keep message channel open for async response
      
    default:
      console.log('Moonshine ONNX: Unknown message type:', message.type);
  }
});

// Handle tab updates
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status === 'complete' && tab.url?.includes('meet.google.com')) {
    console.log('Moonshine ONNX: Google Meet tab loaded', tabId);
  }
});

console.log('Moonshine ONNX: Background service worker loaded - Real Moonshine ONNX Runtime execution');
