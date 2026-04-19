// ML Worker (Shared Worker)
// LingoHands MVP - SharedWorker entry point with message routing for ML pipelines

import { LandmarkPipeline } from '../ml/LandmarkPipeline';
import { ContentToML, MLToContent, MLConfig } from '../types/events';
import { LandmarkFrame } from '../types/landmarks';

interface MLWorkerState {
  isRunning: boolean;
  landmarkPipeline: LandmarkPipeline | null;
  avatarPort: MessagePort | null;
  contentPorts: Set<MessagePort>;
}

const state: MLWorkerState = {
  isRunning: false,
  landmarkPipeline: null,
  avatarPort: null,
  contentPorts: new Set(),
};

// Broadcast message to all connected content scripts
function broadcastToContent(message: MLToContent): void {
  state.contentPorts.forEach(port => {
    try {
      port.postMessage(message);
    } catch (error) {
      console.error('Failed to send message to content port:', error);
      state.contentPorts.delete(port);
    }
  });
}

// Send message to avatar worker
function sendToAvatar(message: any): void {
  if (state.avatarPort) {
    try {
      state.avatarPort.postMessage(message);
    } catch (error) {
      console.error('Failed to send message to avatar port:', error);
      state.avatarPort = null;
    }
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
    broadcastToContent({ type: 'ML_READY' });
  } catch (error) {
    console.error('Failed to initialize ML pipelines:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    broadcastToContent({ type: 'ML_ERROR', message: errorMessage });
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
    broadcastToContent({ type: 'LANDMARK', frame: landmarkFrame });
    
    // Forward to avatar worker if connected
    sendToAvatar({ type: 'LANDMARK', frame: landmarkFrame });
    
    // Clean up bitmap
    message.bitmap.close();
  } catch (error) {
    console.error('Failed to process frame:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    broadcastToContent({ type: 'ML_ERROR', message: errorMessage });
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

// Handle new connection to SharedWorker
function handleConnect(event: MessageEvent): void {
  const port = event.ports[0];
  
  // Determine the type of connection based on the first message
  port.onmessage = (event: MessageEvent) => {
    const message = event.data;
    
    // Handle avatar worker connection
    if (message.type === 'AVATAR_CONNECT') {
      console.log('Avatar worker connected');
      state.avatarPort = port;
      port.onmessage = handleMessage;
      return;
    }
    
    // Handle content script connection
    if (message.type === 'CONTENT_CONNECT') {
      console.log('Content script connected');
      state.contentPorts.add(port);
      port.onmessage = handleMessage;
      
      // Send current status
      if (state.isRunning) {
        port.postMessage({ type: 'ML_READY' });
      }
      return;
    }
    
    // For subsequent messages, treat as regular ML messages
    handleMessage(event);
  };
  
  // Start the connection
  port.start();
}

// Set up SharedWorker connection handler
(self as any).onconnect = handleConnect;

// Handle worker termination
self.onclose = () => {
  console.log('ML worker closing');
  handleMLStop();
};

console.log('LingoHands ML worker loaded and ready');
