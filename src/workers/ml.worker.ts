// ML Worker (Shared Worker)
// LingoHands MVP - SharedWorker entry point with message routing for ML pipelines

import { LandmarkPipeline } from '../ml/LandmarkPipeline';
import { ContentToML, MLToContent, MLConfig } from '../types/events';
import { LandmarkFrame } from '../types/landmarks';

interface MLWorkerState {
  isRunning: boolean;
  landmarkPipeline: LandmarkPipeline | null;
}

const state: MLWorkerState = {
  isRunning: false,
  landmarkPipeline: null,
};

// Send message back to content script
function sendToContent(message: MLToContent): void {
  try {
    self.postMessage(message);
  } catch (error) {
    console.error('Failed to send message to content script:', error);
  }
}

// Handle ML_START message
async function handleMLStart(message: { type: 'ML_START'; config: MLConfig }): Promise<void> {
  try {
    console.log('Initializing ML pipelines with config:', message.config);
    
    // Initialize landmark pipeline
    state.landmarkPipeline = new LandmarkPipeline();
    await state.landmarkPipeline.init();
    
    state.isRunning = true;
    
    console.log('ML pipelines initialized successfully');
    sendToContent({ type: 'ML_READY' });
  } catch (error) {
    console.error('Failed to initialize ML pipelines:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    sendToContent({ type: 'ML_ERROR', message: errorMessage });
  }
}

// Handle ML_STOP message
function handleMLStop(): void {
  console.log('Stopping ML pipelines');
  
  state.isRunning = false;
  state.landmarkPipeline = null;
  
  // Clear avatar port reference
  state.avatarPort = null;
  
  console.log('ML pipelines stopped');
}

// Handle FRAME message
async function handleFrame(message: { type: 'FRAME'; bitmap: ImageBitmap }): Promise<void> {
  if (!state.isRunning || !state.landmarkPipeline) {
    console.warn('Received FRAME but ML pipeline not initialized');
    return;
  }

  try {
    const startTime = performance.now();
    
    // Process frame through landmark pipeline
    const landmarkFrame = state.landmarkPipeline.process(message.bitmap, Date.now());
    
    const processingTime = performance.now() - startTime;
    
    if (processingTime > 30) {
      console.warn(`Landmark processing took ${processingTime.toFixed(2)}ms (target: <30ms)`);
    }
    
    // Send landmark frame to content script
    sendToContent({ type: 'LANDMARK', frame: landmarkFrame });
    
    // Clean up bitmap
    message.bitmap.close();
  } catch (error) {
    console.error('Failed to process frame:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    sendToContent({ type: 'ML_ERROR', message: errorMessage });
  }
}

// Handle PCM message (placeholder for STT)
function handlePCM(message: { type: 'PCM'; samples: Float32Array }): void {
  if (!state.isRunning) {
    console.warn('Received PCM but ML pipeline not initialized');
    return;
  }

  // TODO: Implement STT processing
  // For now, just log that we received PCM data
  console.log(`Received PCM samples: ${message.samples.length} samples`);
}

// Main message router
function handleMessage(event: MessageEvent<ContentToML>): void {
  const message = event.data;
  
  switch (message.type) {
    case 'ML_START':
      handleMLStart(message).catch(error => {
        console.error('ML_START handler failed:', error);
      });
      break;
      
    case 'ML_STOP':
      handleMLStop();
      break;
      
    case 'FRAME':
      handleFrame(message).catch(error => {
        console.error('FRAME handler failed:', error);
      });
      break;
      
    case 'PCM':
      handlePCM(message);
      break;
      
    default:
      console.warn('Unknown message type:', (message as any).type);
  }
}

// Set up regular Worker message handler
self.onmessage = (event: MessageEvent) => {
  handleMessage(event);
};

// Handle worker termination
self.onclose = () => {
  console.log('ML worker closing');
  handleMLStop();
};

console.log('LingoHands ML worker loaded and ready');
