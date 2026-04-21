// Avatar Model - Three.js GLTF Model Loader and Manager
// LingoHands MVP - Handles avatar 3D model loading and material setup

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { HierarchicalAnimator } from './BoneHierarchy';
import { LandmarkFrame } from '../types/landmarks';

export interface AvatarModelOptions {
  modelPath?: string;
  scale?: number;
  position?: THREE.Vector3;
  rotation?: THREE.Euler;
}

export interface ModelLoadProgress {
  loaded: number;
  total: number;
  percentage: number;
}

export class AvatarModel {
  private model: THREE.Group | null = null;
  private mixer: THREE.AnimationMixer | null = null;
  private loader: GLTFLoader;
  private loadingManager: THREE.LoadingManager;
  private onLoadCallback?: () => void;
  private onProgressCallback?: (progress: ModelLoadProgress) => void;
  private onErrorCallback?: (error: Error) => void;
  private animator: HierarchicalAnimator | null = null;
  private loadedAnimations: Map<string, Array<{bone: string, euler: THREE.Euler}>> = new Map();

  constructor(options: AvatarModelOptions = {}) {
    this.loadingManager = new THREE.LoadingManager();
    this.loader = new GLTFLoader(this.loadingManager);
    
    // Set up loading manager callbacks
    this.loadingManager.onLoad = () => {
      console.log('AvatarModel: All assets loaded');
      this.onLoadCallback?.();
    };
    
    this.loadingManager.onProgress = (url, loaded, total) => {
      const progress: ModelLoadProgress = {
        loaded,
        total,
        percentage: (loaded / total) * 100
      };
      this.onProgressCallback?.(progress);
    };
    
    this.loadingManager.onError = (url) => {
      const error = new Error(`Failed to load asset: ${url}`);
      console.error('AvatarModel: Loading error', error);
      this.onErrorCallback?.(error);
    };
  }

  /**
   * Load the avatar model from GLTF/GLB file
   */
  async loadModel(modelPath?: string): Promise<THREE.Group> {
    const resolvedPath = modelPath || (typeof chrome !== 'undefined' && chrome.runtime?.getURL 
      ? chrome.runtime.getURL('684c0f35-ba0b-48e0-ab19-db572ea748d3.glb')
      : '/684c0f35-ba0b-48e0-ab19-db572ea748d3.glb');
    return new Promise((resolve, reject) => {
      console.log(`AvatarModel: Starting to load model from ${modelPath}`);
      
      this.loader.load(
        resolvedPath,
        (gltf) => {
          try {
            console.log('AvatarModel: GLTF loaded, processing scene');
            this.model = gltf.scene;
            
            // Set up model properties for Meet overlay context
            this.setupModelForMeet();
            
            // Extract animations if present
            if (gltf.animations && gltf.animations.length > 0) {
              this.mixer = new THREE.AnimationMixer(this.model);
              console.log(`AvatarModel: Loaded ${gltf.animations.length} animations`);
            }
            
            // Optimize model for performance
            this.optimizeModel();
            
            // Initialize bone hierarchy system
            this.animator = new HierarchicalAnimator(this.model);
            this.animator.initializeFromModel(this.model);
            
            // Preload animations
            this.preloadAnimations(['hello', 'how', 'are', 'you', 'please']);
            
            console.log('AvatarModel: Model loaded and processed successfully');
            resolve(this.model);
          } catch (error) {
            console.error('AvatarModel: Error processing loaded model:', error);
            reject(error);
          }
        },
        (progress) => {
          const percentage = (progress.loaded / progress.total) * 100;
          console.log(`AvatarModel: Loading progress: ${percentage.toFixed(1)}%`);
        },
        (error) => {
          console.error('AvatarModel: Failed to load model:', error);
          reject(new Error(`Model loading failed: ${error.message || error}`));
        }
      );
    });
  }

  /**
   * Set up model materials and properties for Chrome extension environment
   */
  private setupModelForMeet(): void {
    if (!this.model) return;

    // Scale model appropriately for Meet overlay
    this.model.scale.set(1.0, 1.0, 1.0);
    
    // Position model at center for verification
    this.model.position.set(0, 0, 0);
    
    // Ensure model is visible and properly oriented
    this.model.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        // Enable shadow casting/receiving if supported
        child.castShadow = true;
        child.receiveShadow = true;
        
        // Optimize materials for Chrome extension
        if (child.material) {
          const material = child.material as THREE.MeshStandardMaterial;
          
          // Ensure materials work with transparent backgrounds
          material.transparent = true;
          material.alphaTest = 0.01;
          
          // Optimize for performance
          material.depthWrite = true;
          material.depthTest = true;
          
          // Adjust material properties for better visibility
          material.roughness = 0.7;
          material.metalness = 0.1;
        }
      }
    });
  }

  /**
   * Optimize model for better performance in Chrome extension
   */
  private optimizeModel(): void {
    if (!this.model) return;

    // Enable frustum culling
    this.model.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.frustumCulled = true;
        child.visible = true;
        
        // Optimize geometry if possible
        if (child.geometry) {
          child.geometry.computeBoundingBox();
          child.geometry.computeBoundingSphere();
        }
      }
    });

    // Dispose of any unused resources
    this.loadingManager.onLoad = () => {
      console.log('AvatarModel: Optimization complete');
    };
  }

  /**
   * Get the loaded model
   */
  getModel(): THREE.Group | null {
    return this.model;
  }

  /**
   * Get the animation mixer
   */
  getMixer(): THREE.AnimationMixer | null {
    return this.mixer;
  }
  
  /**
   * Get the bone hierarchy animator
   */
  getAnimator(): HierarchicalAnimator | null {
    return this.animator;
  }

  /**
   * Set model position
   */
  setPosition(position: THREE.Vector3): void {
    if (this.model) {
      this.model.position.copy(position);
    }
  }

  /**
   * Set model rotation
   */
  setRotation(rotation: THREE.Euler): void {
    if (this.model) {
      this.model.rotation.copy(rotation);
    }
  }

  /**
   * Set model scale
   */
  setScale(scale: number | THREE.Vector3): void {
    if (this.model) {
      if (typeof scale === 'number') {
        this.model.scale.set(scale, scale, scale);
      } else {
        this.model.scale.copy(scale);
      }
    }
  }

  /**
   * Get all bones from the model skeleton
   */
  getBones(): THREE.Bone[] {
    const bones: THREE.Bone[] = [];
    
    if (this.model) {
      this.model.traverse((child) => {
        if (child instanceof THREE.Bone) {
          bones.push(child);
        }
        
        // Also check for skeletons in meshes
        if (child instanceof THREE.Mesh && child.skeleton) {
          bones.push(...child.skeleton.bones);
        }
      });
    }
    
    return bones;
  }

  /**
   * Get bone by name
   */
  getBoneByName(name: string): THREE.Bone | null {
    const bones = this.getBones();
    return bones.find(bone => bone.name === name) || null;
  }

  /**
   * Get all skeleton helpers for debugging
   */
  getSkeletonHelpers(): THREE.SkeletonHelper[] {
    const helpers: THREE.SkeletonHelper[] = [];
    
    if (this.model) {
      this.model.traverse((child) => {
        if (child instanceof THREE.Mesh && child.skeleton) {
          helpers.push(new THREE.SkeletonHelper(child));
        }
      });
    }
    
    return helpers;
  }

  /**
   * Set callbacks for loading events
   */
  onLoad(callback: () => void): void {
    this.onLoadCallback = callback;
  }

  onProgress(callback: (progress: ModelLoadProgress) => void): void {
    this.onProgressCallback = callback;
  }

  onError(callback: (error: Error) => void): void {
    this.onErrorCallback = callback;
  }

  /**
   * Update animation mixer and bone system
   */
  update(deltaTime: number): void {
    if (this.mixer) {
      this.mixer.update(deltaTime);
    }
    
    if (this.animator) {
      this.animator.updateFinalBoneMatrices();
    }
  }
  
  /**
   * Preload static text animations from public folder
   */
  private async preloadAnimations(signs: string[]): Promise<void> {
    for (const sign of signs) {
      try {
        const path = typeof chrome !== 'undefined' && chrome.runtime?.getURL 
          ? chrome.runtime.getURL(`animations/${sign}.txt`)
          : `/animations/${sign}.txt`;

        const response = await fetch(path);
        if (!response.ok) continue;
        const text = await response.text();
        
        const lines = text.split('\n');
        const transforms: Array<{bone: string, euler: THREE.Euler}> = [];
        
        for (const line of lines) {
          const trimmed = line.trim();
          if (trimmed.startsWith('#') || trimmed.length === 0) continue;
          
          const parts = trimmed.split(/\s+/);
          if (parts.length >= 4) {
            const boneName = parts[0];
            const pitch = parseFloat(parts[1]);
            const yaw = parseFloat(parts[2]);
            const roll = parseFloat(parts[3]);
            
            // Three.js Euler is roughly equivalent. We convert degrees to radians.
            const euler = new THREE.Euler(
              THREE.MathUtils.degToRad(pitch),
              THREE.MathUtils.degToRad(yaw),
              THREE.MathUtils.degToRad(roll),
              'XYZ'
            );
            transforms.push({ bone: boneName, euler });
          }
        }
        
        this.loadedAnimations.set(sign, transforms);
        console.log(`AvatarModel: Preloaded animation '${sign}'`);
      } catch (e) {
        console.warn(`AvatarModel: Failed to load animation ${sign}:`, e);
      }
    }
  }

  /**
   * Play a static animation sign by applying Euler angles to bones
   */
  public triggerSign(signName: string): void {
    if (!this.animator) return;
    
    if (signName === 'idle') {
      this.animator.resetAllBones();
      return;
    }
    
    const animData = this.loadedAnimations.get(signName);
    if (animData) {
      this.animator.resetAllBones(); // Clear previous
      for (const pose of animData) {
        this.animator.setBoneRotation(pose.bone, pose.euler);
      }
      this.animator.updateFinalBoneMatrices();
    } else {
      console.warn(`AvatarModel: Animation '${signName}' not found`);
    }
  }

  /**
   * Process landmark frame and update avatar
   */
  processLandmarks(frame: LandmarkFrame): void {
    // Deprecated: We now use static pose triggering via \`triggerSign\`
  }

  dispose(): void {
    if (this.animator) {
      this.animator.dispose();
      this.animator = null;
    }
    
    if (this.model) {
      this.model.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          if (child.geometry) {
            child.geometry.dispose();
          }
          
          if (child.material) {
            if (Array.isArray(child.material)) {
              child.material.forEach(material => material.dispose());
            } else {
              child.material.dispose();
            }
          }
        }
      });
      
      this.model.clear();
      this.model = null;
    }
    
    if (this.mixer) {
      this.mixer.stopAllAction();
      this.mixer = null;
    }
    
    console.log('AvatarModel: Disposed');
  }
}
