// Avatar Debug - Debug utilities for avatar system testing
// LingoHands MVP - Helper functions to debug avatar integration

import { AvatarRenderer } from '../avatar/AvatarRenderer';
import { AvatarModel } from '../avatar/AvatarModel';
import { HierarchicalAnimator } from '../avatar/BoneHierarchy';
import { LandmarkMapper } from '../avatar/LandmarkMapper';

export class AvatarDebug {
  private renderer: AvatarRenderer | null = null;
  private model: AvatarModel | null = null;
  private animator: HierarchicalAnimator | null = null;
  private landmarkMapper: LandmarkMapper | null = null;

  constructor() {
    console.log('AvatarDebug: Debug utilities initialized');
  }

  /**
   * Initialize avatar system for debugging
   */
  async initializeDebug(): Promise<void> {
    try {
      console.log('AvatarDebug: Starting avatar system initialization...');
      
      // Create avatar renderer
      this.renderer = new AvatarRenderer({
        width: 640,
        height: 480
      });
      
      console.log('AvatarDebug: AvatarRenderer created');
      
      // Create test canvas
      const canvas = document.createElement('canvas');
      canvas.width = 640;
      canvas.height = 480;
      document.body.appendChild(canvas);
      
      // Initialize renderer
      await this.renderer.init(canvas);
      console.log('AvatarDebug: Renderer initialized');
      
      // Get avatar model
      this.model = this.renderer.getAvatarModel();
      if (this.model) {
        console.log('AvatarDebug: Avatar model loaded');
        
        // Get animator
        this.animator = this.model.getAnimator();
        if (this.animator) {
          console.log('AvatarDebug: Bone hierarchy system loaded');
          console.log('AvatarDebug: Available bones:', this.animator.getBoneNames().length);
          
          // Get landmark mapper
          this.landmarkMapper = this.model.getLandmarkMapper();
          if (this.landmarkMapper) {
            console.log('AvatarDebug: Landmark mapper loaded');
          }
        }
      }
      
      console.log('AvatarDebug: Initialization complete');
      this.testBoneSystem();
      
    } catch (error) {
      console.error('AvatarDebug: Initialization failed:', error);
    }
  }

  /**
   * Test bone system functionality
   */
  private testBoneSystem(): void {
    if (!this.animator) {
      console.warn('AvatarDebug: No animator available for testing');
      return;
    }

    console.log('AvatarDebug: Testing bone system...');
    
    // Test bone lookup
    const testBones = ['Head', 'LeftHand', 'RightHand', 'Hips'];
    for (const boneName of testBones) {
      const bone = this.animator.getBoneNode(boneName);
      console.log(`AvatarDebug: Bone '${boneName}':`, bone ? 'found' : 'not found');
    }

    // Test bone rotation
    console.log('AvatarDebug: Testing bone rotation...');
    this.animator.setBoneRotation('Head', { x: 30, y: 0, z: 0 });
    this.animator.updateFinalBoneMatrices();
    
    console.log('AvatarDebug: Bone system test complete');
  }

  /**
   * Create debug overlay with avatar info
   */
  createDebugOverlay(): void {
    const overlay = document.createElement('div');
    overlay.id = 'avatar-debug-overlay';
    overlay.style.cssText = `
      position: fixed;
      top: 10px;
      right: 10px;
      background: rgba(0, 0, 0, 0.8);
      color: white;
      padding: 10px;
      border-radius: 5px;
      font-family: monospace;
      font-size: 12px;
      z-index: 10000;
      max-width: 300px;
    `;
    
    const updateDebugInfo = () => {
      const info = [
        `Avatar System Status`,
        `Renderer: ${this.renderer ? 'loaded' : 'not loaded'}`,
        `Model: ${this.model ? 'loaded' : 'not loaded'}`,
        `Animator: ${this.animator ? 'loaded' : 'not loaded'}`,
        `LandmarkMapper: ${this.landmarkMapper ? 'loaded' : 'not loaded'}`,
        '',
        `Bone Count: ${this.animator ? this.animator.getBoneNames().length : 0}`,
        `Model Loaded: ${this.model ? 'yes' : 'no'}`,
      ];
      
      overlay.innerHTML = info.join('<br>');
    };
    
    document.body.appendChild(overlay);
    updateDebugInfo();
    
    // Update every second
    setInterval(updateDebugInfo, 1000);
    
    console.log('AvatarDebug: Debug overlay created');
  }

  /**
   * Test landmark mapping
   */
  testLandmarkMapping(): void {
    if (!this.landmarkMapper) {
      console.warn('AvatarDebug: No landmark mapper available');
      return;
    }

    console.log('AvatarDebug: Testing landmark mapping...');
    
    // Create mock landmark data
    const mockLandmarks = {
      timestampMs: Date.now(),
      leftHand: Array(21).fill(0).map((_, i) => ({
        x: i * 0.05,
        y: 0.5 + Math.sin(i * 0.5) * 0.1,
        z: 0
      })),
      rightHand: Array(21).fill(0).map((_, i) => ({
        x: i * 0.05,
        y: 0.5 + Math.cos(i * 0.5) * 0.1,
        z: 0
      })),
      pose: Array(33).fill(0).map((_, i) => ({
        x: (i - 16) * 0.03,
        y: 0.5,
        z: 0
      })),
      confidence: 0.8
    };
    
    try {
      this.landmarkMapper.processFrame(mockLandmarks);
      console.log('AvatarDebug: Landmark mapping test successful');
    } catch (error) {
      console.error('AvatarDebug: Landmark mapping test failed:', error);
    }
  }

  /**
   * Log system status
   */
  logSystemStatus(): void {
    console.group('Avatar System Status');
    console.log('Renderer:', this.renderer ? 'loaded' : 'not loaded');
    console.log('Model:', this.model ? 'loaded' : 'not loaded');
    console.log('Animator:', this.animator ? 'loaded' : 'not loaded');
    console.log('LandmarkMapper:', this.landmarkMapper ? 'loaded' : 'not loaded');
    
    if (this.animator) {
      console.log('Bone Count:', this.animator.getBoneNames().length);
      console.log('Bone Names:', this.animator.getBoneNames());
    }
    
    console.groupEnd();
  }

  /**
   * Cleanup debug resources
   */
  dispose(): void {
    if (this.renderer) {
      this.renderer.dispose();
      this.renderer = null;
    }
    
    // Remove debug overlay
    const overlay = document.getElementById('avatar-debug-overlay');
    if (overlay) {
      overlay.remove();
    }
    
    console.log('AvatarDebug: Disposed');
  }
}

// Global debug instance
let avatarDebug: AvatarDebug | null = null;

// Auto-initialize when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', async () => {
    avatarDebug = new AvatarDebug();
    await avatarDebug.initializeDebug();
    avatarDebug.createDebugOverlay();
    
    // Make debug available globally for manual testing
    (window as any).avatarDebug = avatarDebug;
    
    console.log('AvatarDebug: System ready for testing');
    console.log('AvatarDebug: Use window.avatarDebug to access debug utilities');
  });
} else {
  // DOM already loaded
  (async () => {
    avatarDebug = new AvatarDebug();
    await avatarDebug.initializeDebug();
    avatarDebug.createDebugOverlay();
    (window as any).avatarDebug = avatarDebug;
    console.log('AvatarDebug: System ready for testing');
  })();
}
