// Bone Hierarchy System - Simplified Three.js implementation
// LingoHands MVP - Direct bone manipulation for performance and reliability

import * as THREE from 'three';

/**
 * HierarchicalAnimator - Handles direct bone rotation in Three.js
 */
export class HierarchicalAnimator {
  private bones: Map<string, THREE.Bone> = new Map();
  private model: THREE.Group | null = null;
  private restPoses: Map<string, THREE.Quaternion> = new Map();

  constructor(model?: THREE.Group) {
    if (model) {
      this.initializeFromModel(model);
    }
  }

  /**
   * Initialize bone references from Three.js model
   */
  public initializeFromModel(model: THREE.Group): void {
    this.model = model;
    this.bones.clear();
    this.restPoses.clear();

    model.traverse((child) => {
      if (child instanceof THREE.Bone) {
        // Support both direct names and Mixamo prefixes
        const name = child.name;
        this.bones.set(name, child);
        
        // Also map simplified name if prefix exists
        if (name.includes(':')) {
          this.bones.set(name.split(':')[1], child);
        } else if (name.startsWith('mixamorig_')) {
          this.bones.set(name.replace('mixamorig_', ''), child);
        }
        
        // Store rest pose (bind pose)
        this.restPoses.set(name, child.quaternion.clone());
      }
    });

    console.log(`HierarchicalAnimator: Initialized with ${this.bones.size} bone mappings`);
  }

  /**
   * Set bone rotation using Euler angles
   */
  public setBoneRotation(boneName: string, rotation: THREE.Euler): void {
    const bone = this.bones.get(boneName);
    if (!bone) {
      // Sliently skip commonly missing bones to avoid log spam
      return;
    }

    // Apply rotation relative to bind pose? 
    // In the C++ project, rotations were global offsets or local?
    // Based on the .txt format (pitch yaw roll), we apply as local rotation
    bone.quaternion.setFromEuler(rotation);
  }

  /**
   * Reset all bones to bind pose
   */
  public resetAllBones(): void {
    for (const [name, bone] of this.bones) {
      const rest = this.restPoses.get(name);
      if (rest) {
        bone.quaternion.copy(rest);
      }
    }
  }

  /**
   * No-op for backward compatibility with the update loop
   */
  public updateFinalBoneMatrices(): void {
    // Three.js handles matrix updates automatically during rendering
  }

  public dispose(): void {
    this.bones.clear();
    this.restPoses.clear();
    this.model = null;
    console.log('HierarchicalAnimator: Disposed');
  }
}
