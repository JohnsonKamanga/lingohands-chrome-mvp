// Avatar Worker (Dedicated Worker)
// LingoHands MVP - Handles avatar rendering and animation in dedicated thread

import { AvatarRenderer } from '../avatar/AvatarRenderer';
import { LandmarkFrame } from '../types/landmarks';

interface AvatarWorkerMessage {
  type: 'init' | 'render' | 'updateLandmarks' | 'triggerSign' | 'dispose';
  data?: any;
}

interface RenderResult {
  type: 'renderResult';
  imageData?: ImageBitmap;
  error?: string;
}

let avatarRenderer: AvatarRenderer | null = null;
let offscreenCanvas: OffscreenCanvas | null = null;
let animationId: number | null = null;

// Initialize avatar worker
self.addEventListener('message', async (event: MessageEvent<AvatarWorkerMessage>) => {
  const { type, data } = event.data;
  
  try {
    switch (type) {
      case 'init':
        await handleInit(data);
        break;
        
      case 'render':
        await handleRender();
        break;
        
      case 'updateLandmarks':
        handleUpdateLandmarks(data);
        break;

      case 'triggerSign':
        handleTriggerSign(data);
        break;
        
      case 'dispose':
        handleDispose();
        break;
        
      default:
        console.warn('Avatar worker: Unknown message type:', type);
    }
  } catch (error) {
    console.error('Avatar worker: Error handling message:', error);
    postMessage({
      type: 'renderResult',
      error: error instanceof Error ? error.message : 'Unknown error'
    } as RenderResult);
  }
});

/**
 * Initialize avatar renderer
 */
async function handleInit(data: { width?: number; height?: number }): Promise<void> {
  try {
    // Create offscreen canvas for rendering
    offscreenCanvas = new OffscreenCanvas(
      data?.width || 640,
      data?.height || 480
    );
    
    // Initialize avatar renderer
    avatarRenderer = new AvatarRenderer({
      width: data?.width || 640,
      height: data?.height || 480
    });
    
    await avatarRenderer.init(offscreenCanvas);
    
    console.log('Avatar worker: Initialized successfully');
    
    postMessage({ type: 'renderResult' } as RenderResult);
  } catch (error) {
    console.error('Avatar worker: Initialization failed:', error);
    throw error;
  }
}

/**
 * Render a single frame
 */
async function handleRender(): Promise<void> {
  if (!avatarRenderer || !offscreenCanvas) {
    throw new Error('Avatar worker: Not initialized');
  }
  
  try {
    const imageBitmap = avatarRenderer.render();
    
    postMessage({
      type: 'renderResult',
      imageData: imageBitmap
    } as RenderResult, [imageBitmap!]);
  } catch (error) {
    console.error('Avatar worker: Render failed:', error);
    throw error;
  }
}

/**
 * Update avatar with new landmark data
 */
function handleUpdateLandmarks(landmarkFrame: LandmarkFrame): void {
  if (!avatarRenderer) {
    console.warn('Avatar worker: Cannot update landmarks - renderer not initialized');
    return;
  }
  
  try {
    // Get avatar model and process landmarks
    const avatarModel = avatarRenderer.getAvatarModel();
    if (avatarModel) {
      avatarModel.processLandmarks(landmarkFrame);
    }
  } catch (error) {
    console.error('Avatar worker: Failed to update landmarks:', error);
  }
}

/**
 * Trigger a specific sign animation
 */
function handleTriggerSign(data: { sign: string }): void {
  if (!avatarRenderer) return;
  const avatarModel = avatarRenderer.getAvatarModel();
  if (avatarModel) {
    avatarModel.triggerSign(data.sign);
  }
}

/**
 * Start animation loop
 */
function startAnimationLoop(): void {
  if (animationId) {
    cancelAnimationFrame(animationId);
  }
  
  const animate = async () => {
    try {
      await handleRender();
      animationId = requestAnimationFrame(animate);
    } catch (error) {
      console.error('Avatar worker: Animation frame error:', error);
    }
  };
  
  animationId = requestAnimationFrame(animate);
}

/**
 * Stop animation loop
 */
function stopAnimationLoop(): void {
  if (animationId) {
    cancelAnimationFrame(animationId);
    animationId = null;
  }
}

/**
 * Dispose of avatar worker resources
 */
function handleDispose(): void {
  stopAnimationLoop();
  
  if (avatarRenderer) {
    avatarRenderer.dispose();
    avatarRenderer = null;
  }
  
  if (offscreenCanvas) {
    offscreenCanvas = null;
  }
  
  console.log('Avatar worker: Disposed');
}

// Handle worker termination
self.addEventListener('close', () => {
  handleDispose();
});

console.log('LingoHands avatar worker loaded');
