// Avatar Model - Three.js GLTF Model Loader and Manager
// LingoHands MVP - Handles avatar 3D model loading and material setup

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { HierarchicalAnimator } from './BoneHierarchy';
import { LandmarkMapper } from './LandmarkMapper';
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
  private landmarkMapper: LandmarkMapper | null = null;

  constructor(options: AvatarModelOptions = {}) {
    // Check if running in worker context
    const isWorkerContext = typeof window === 'undefined';
    
    // Initialize loader and manager
    this.loader = new GLTFLoader();
    this.loadingManager = new THREE.LoadingManager();
    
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
  async loadModel(modelPath: string = '/684c0f35-ba0b-48e0-ab19-db572ea748d3.glb'): Promise<THREE.Group> {
    return new Promise((resolve, reject) => {
      console.log(`AvatarModel: Starting to load model from ${modelPath}`);
      
      this.loader.load(
        modelPath,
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
            
            // Initialize landmark mapper
            this.landmarkMapper = new LandmarkMapper(this.animator);
            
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
    this.model.scale.set(0.8, 0.8, 0.8);
    
    // Position model for optimal viewing in Meet
    this.model.position.set(0, -0.5, 0);
    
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
   * Get the landmark mapper
   */
  getLandmarkMapper(): LandmarkMapper | null {
    return this.landmarkMapper;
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
   * Process landmark frame and update avatar
   */
  processLandmarks(frame: LandmarkFrame): void {
    if (this.landmarkMapper) {
      this.landmarkMapper.processFrame(frame);
    }
  }

  /**
   * Dispose of model resources
   */
  dispose(): void {
    if (this.landmarkMapper) {
      this.landmarkMapper.dispose();
      this.landmarkMapper = null;
    }
    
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
