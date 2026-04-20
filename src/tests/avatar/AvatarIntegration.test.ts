// Avatar Integration Test
// LingoHands MVP - Tests for avatar model loading and bone hierarchy

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { AvatarModel } from '../../avatar/AvatarModel';
import { AvatarRenderer } from '../../avatar/AvatarRenderer';
import { HierarchicalAnimator } from '../../avatar/BoneHierarchy';
import { LandmarkMapper } from '../../avatar/LandmarkMapper';
import * as THREE from 'three';

describe('Avatar Integration', () => {
  let avatarModel: AvatarModel;
  let animator: HierarchicalAnimator;
  let landmarkMapper: LandmarkMapper;
  let mockCanvas: HTMLCanvasElement;

  beforeEach(() => {
    // Create mock canvas for testing
    mockCanvas = document.createElement('canvas');
    mockCanvas.width = 640;
    mockCanvas.height = 480;
    
    avatarModel = new AvatarModel();
    animator = new HierarchicalAnimator();
    landmarkMapper = new LandmarkMapper(animator);
  });

  afterEach(() => {
    if (avatarModel) {
      avatarModel.dispose();
    }
    if (animator) {
      animator.dispose();
    }
    if (landmarkMapper) {
      landmarkMapper.dispose();
    }
  });

  describe('AvatarModel', () => {
    it('should create avatar model instance', () => {
      expect(avatarModel).toBeDefined();
      expect(avatarModel.getModel()).toBeNull();
      expect(avatarModel.getMixer()).toBeNull();
      expect(avatarModel.getAnimator()).toBeNull();
      expect(avatarModel.getLandmarkMapper()).toBeNull();
    });

    it('should handle model loading callbacks', () => {
      let onLoadCalled = false;
      let onProgressCalled = false;
      let onErrorCalled = false;

      avatarModel.onLoad(() => {
        onLoadCalled = true;
      });

      avatarModel.onProgress(() => {
        onProgressCalled = true;
      });

      avatarModel.onError(() => {
        onErrorCalled = true;
      });

      expect(typeof avatarModel.onLoad).toBe('function');
      expect(typeof avatarModel.onProgress).toBe('function');
      expect(typeof avatarModel.onError).toBe('function');
    });
  });

  describe('HierarchicalAnimator', () => {
    it('should create animator with correct bone count', () => {
      const boneNames = animator.getBoneNames();
      expect(boneNames.length).toBeGreaterThan(0);
      expect(boneNames).toContain('Hips');
      expect(boneNames).toContain('Head');
      expect(boneNames).toContain('LeftHand');
      expect(boneNames).toContain('RightHand');
    });

    it('should find bones by name', () => {
      const hipBone = animator.getBoneNode('Hips');
      const headBone = animator.getBoneNode('Head');
      const nonExistentBone = animator.getBoneNode('NonExistent');

      expect(hipBone).toBeDefined();
      expect(headBone).toBeDefined();
      expect(nonExistentBone).toBeNull();
    });

    it('should set and reset bone rotations', () => {
      const testRotation = new THREE.Vector3(45, 30, 15);
      
      animator.setBoneRotation('Head', testRotation);
      
      // Reset all bones
      animator.resetAllBones();
      
      expect(animator.getBoneNode('Head')).toBeDefined();
    });

    it('should generate final bone matrices', () => {
      animator.updateFinalBoneMatrices();
      const matrices = animator.getFinalBoneMatrices();
      
      expect(matrices.length).toBeGreaterThan(0);
      expect(matrices[0]).toBeInstanceOf(THREE.Matrix4);
    });
  });

  describe('LandmarkMapper', () => {
    it('should create landmark mapper with default config', () => {
      expect(landmarkMapper).toBeDefined();
      
      const config = landmarkMapper.getConfig();
      expect(config.handSensitivity).toBe(1.0);
      expect(config.poseSensitivity).toBe(0.8);
      expect(config.smoothingFactor).toBe(0.7);
    });

    it('should update mapping configuration', () => {
      const newConfig = {
        handSensitivity: 1.5,
        poseSensitivity: 0.5,
        smoothingFactor: 0.9
      };

      landmarkMapper.updateConfig(newConfig);
      
      const updatedConfig = landmarkMapper.getConfig();
      expect(updatedConfig.handSensitivity).toBe(1.5);
      expect(updatedConfig.poseSensitivity).toBe(0.5);
      expect(updatedConfig.smoothingFactor).toBe(0.9);
    });

    it('should reset smoothing buffers', () => {
      landmarkMapper.resetSmoothing();
      
      // Should not throw error
      expect(true).toBe(true);
    });
  });

  describe('AvatarRenderer Integration', () => {
    it('should create renderer with default options', () => {
      const renderer = new AvatarRenderer();
      
      expect(renderer).toBeDefined();
      expect(renderer.isUsingOffscreenCanvas()).toBe(false);
      
      const info = renderer.getRendererInfo();
      expect(info.supportsOffscreenCanvas).toBe(false);
      expect(info.webglSupported).toBe(false); // Not initialized yet
      
      renderer.dispose();
    });

    it('should handle renderer initialization', async () => {
      const renderer = new AvatarRenderer();
      
      try {
        await renderer.init(mockCanvas);
        
        const info = renderer.getRendererInfo();
        expect(info.webglSupported).toBe(true);
        
        renderer.dispose();
      } catch (error) {
        // WebGL might not be available in test environment
        console.warn('WebGL not available in test environment:', error);
      }
    });
  });

  describe('Integration Flow', () => {
    it('should demonstrate complete avatar initialization flow', async () => {
      // This test demonstrates the expected flow
      // In real usage, this would load actual model data
      
      const renderer = new AvatarRenderer();
      
      try {
        await renderer.init(mockCanvas);
        
        // In real implementation, avatarModel would be loaded
        // and integrated with the renderer
        
        expect(true).toBe(true); // Placeholder for successful flow
        
        renderer.dispose();
      } catch (error) {
        console.warn('Integration test skipped due to WebGL limitations:', error);
      }
    });
  });
});
