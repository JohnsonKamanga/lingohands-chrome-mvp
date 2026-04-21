import { SignClassifierClient } from '../ml/SignClassifierClient';
import { ContentToML, MLToContent, MLConfig } from '../types/events';

interface MLWorkerState {
  isRunning: boolean;
  classifierClient: SignClassifierClient | null;
  avatarPort: MessagePort | null;
}

const state: MLWorkerState = {
  isRunning: false,
  classifierClient: null,
  avatarPort: null,
};

function broadcastToContent(message: MLToContent): void {
  self.postMessage(message);
}

function sendToAvatar(message: any): void {
  if (state.avatarPort) {
    try {
      state.avatarPort.postMessage(message);
    } catch (error) {
      console.error("Failed to send message to avatar port:", error);
      state.avatarPort = null;
    }
  }
}

async function handleMLStart(message: { type: 'ML_START'; config: MLConfig }): Promise<void> {
  try {
    console.log('LingoHands ML Worker: Starting in Bridge Mode (Main-thread ML)');
    
    // Initialize Python Bridge
    state.classifierClient = new SignClassifierClient(
      'ws://127.0.0.1:8765',
      (result) => {
        if (result.confidence > 0.7) {
          broadcastToContent({
            type: "SIGN_TOKEN",
            payload: {
              gloss: result.sign,
              confidence: result.confidence,
              timestampMs: Date.now(),
            },
          });
        }
      },
      (word) => {
        broadcastToContent({ type: 'WORD_TOKEN', word: word });
        sendToAvatar({ type: 'triggerSign', data: { sign: word } });
      }
    );

    state.isRunning = true;
    console.log('LingoHands ML Worker: Bridge ready');
    broadcastToContent({ type: 'ML_READY' });
  } catch (error) {
    console.error('Failed to initialize ML Bridge:', error);
    broadcastToContent({ type: 'ML_ERROR', message: 'Failed to connect to Python backend' });
  }
}

function handleMLStop(): void {
  state.isRunning = false;
  if (state.classifierClient) {
    state.classifierClient.dispose();
    state.classifierClient = null;
  }
  state.avatarPort = null;
  console.log('ML Worker stopped');
}

/**
 * Handles incoming pre-computed features from the content script
 */
function handleFeatures(message: { type: 'FEATURES'; features: Float32Array }): void {
  if (!state.isRunning || !state.classifierClient) return;

  // Forward to Python for classification
  state.classifierClient.predictFeatures(message.features);
}

function handleMessage(event: MessageEvent<ContentToML>): void {
  const message = event.data;

  switch (message.type) {
    case 'ML_START':
      handleMLStart(message).catch(console.error);
      break;
    case 'ML_STOP':
      handleMLStop();
      break;
    case 'FEATURES':
      handleFeatures(message);
      break;
    case 'PCM':
      // Still used for potentially forwarding raw audio to separate STT systems
      console.log(`Received PCM samples: ${message.samples.length}`);
      break;
  }
}

self.onmessage = handleMessage;

self.addEventListener('close', () => {
  handleMLStop();
});

console.log('LingoHands ML Worker: Running in Bridge Mode');
