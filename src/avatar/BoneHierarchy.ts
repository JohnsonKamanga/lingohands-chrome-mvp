// Bone Hierarchy System - TypeScript port of C++ bone animation system
// LingoHands MVP - Hierarchical bone animation with proper matrix math

import * as THREE from 'three';

export interface BoneNodeOptions {
  name: string;
  localBindTransform?: THREE.Matrix4;
  globalTransform?: THREE.Matrix4;
  parent?: BoneNode | null;
}

/**
 * BoneNode: one joint in the skeleton tree
 * Mirrors the C++ BoneNode structure
 */
export class BoneNode {
  public name: string;
  public localBindTransform: THREE.Matrix4; // rest-pose local (parent-space)
  public globalTransform: THREE.Matrix4;    // written each frame by FK
  public parent: BoneNode | null;
  public children: BoneNode[];
  public offsetMatrix: THREE.Matrix4;      // inverse bind matrix for skinning

  constructor(options: BoneNodeOptions) {
    this.name = options.name;
    this.localBindTransform = options.localBindTransform || new THREE.Matrix4();
    this.globalTransform = options.globalTransform || new THREE.Matrix4();
    this.parent = options.parent || null;
    this.children = [];
    this.offsetMatrix = new THREE.Matrix4();
  }

  /**
   * Add a child bone
   */
  addChild(child: BoneNode): void {
    child.parent = this;
    this.children.push(child);
  }

  /**
   * Remove a child bone
   */
  removeChild(child: BoneNode): void {
    const index = this.children.indexOf(child);
    if (index > -1) {
      this.children.splice(index, 1);
      child.parent = null;
    }
  }

  /**
   * Get all descendant bones
   */
  getDescendants(): BoneNode[] {
    const descendants: BoneNode[] = [];
    
    for (const child of this.children) {
      descendants.push(child);
      descendants.push(...child.getDescendants());
    }
    
    return descendants;
  }

  /**
   * Find bone by name in this subtree
   */
  findBone(name: string): BoneNode | null {
    if (this.name === name) {
      return this;
    }
    
    for (const child of this.children) {
      const found = child.findBone(name);
      if (found) {
        return found;
      }
    }
    
    return null;
  }

  /**
   * Update global transform based on parent
   */
  updateGlobalTransform(): void {
    if (this.parent) {
      this.globalTransform.multiplyMatrices(this.parent.globalTransform, this.localBindTransform);
    } else {
      this.globalTransform.copy(this.localBindTransform);
    }
    
    // Update children
    for (const child of this.children) {
      child.updateGlobalTransform();
    }
  }
}

/**
 * HierarchicalAnimator - Correct standard skinning math implementation
 * 
 * Mathematical approach:
 *   localBind[i]  = offsetMatrix[parent] * inv(offsetMatrix[i])
 *   localAnim[i]  = localBind[i] * R[i]                (R = identity at rest)
 *   globalAnim[i] = globalAnim[parent] * localAnim[i]
 *   finalMatrix[i]= globalAnim[i] * offsetMatrix[i]
 * 
 * Bones that are registered but not reachable from the FK root
 * fall back to Identity → no vertex deformation → they stay at bind pose.
 */
export class HierarchicalAnimator {
  private manualRotations: Map<string, THREE.Quaternion> = new Map();
  private boneNodes: Map<string, BoneNode> = new Map();
  private visitedBones: Set<string> = new Set();
  private finalBoneMatrices: THREE.Matrix4[] = [];
  private debugPrinted = false;
  private rootBone: BoneNode | null = null;
  private model: THREE.Group | null = null;

  constructor(model?: THREE.Group) {
    this.model = model || null;
    this.setupHierarchy();
  }

  /**
   * Wire up the exact hierarchy found in the .glb
   * (from DumpHierarchy run on 684c0f35-...glb)
   */
  private setupHierarchy(): void {
    // Create bone nodes
    this.createBoneNodes();
    
    // Wire up the hierarchy
    this.linkBones();
    
    // Set root bone
    this.rootBone = this.boneNodes.get('Hips') || null;
    
    console.log(`HierarchicalAnimator: Set up ${this.boneNodes.size} bones`);
  }

  /**
   * Create all bone nodes
   */
  private createBoneNodes(): void {
    const boneNames = [
      // Spine
      'Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'HeadTop_End',
      'LeftEye', 'RightEye',
      
      // Left arm
      'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand',
      'LeftHandThumb1', 'LeftHandThumb2', 'LeftHandThumb3', 'LeftHandThumb4',
      'LeftHandIndex1', 'LeftHandIndex2', 'LeftHandIndex3', 'LeftHandIndex4',
      'LeftHandMiddle1', 'LeftHandMiddle2', 'LeftHandMiddle3', 'LeftHandMiddle4',
      'LeftHandRing1', 'LeftHandRing2', 'LeftHandRing3', 'LeftHandRing4',
      'LeftHandPinky1', 'LeftHandPinky2', 'LeftHandPinky3', 'LeftHandPinky4',
      
      // Right arm
      'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand',
      'RightHandThumb1', 'RightHandThumb2', 'RightHandThumb3', 'RightHandThumb4',
      'RightHandIndex1', 'RightHandIndex2', 'RightHandIndex3', 'RightHandIndex4',
      'RightHandMiddle1', 'RightHandMiddle2', 'RightHandMiddle3', 'RightHandMiddle4',
      'RightHandRing1', 'RightHandRing2', 'RightHandRing3', 'RightHandRing4',
      'RightHandPinky1', 'RightHandPinky2', 'RightHandPinky3', 'RightHandPinky4'
    ];

    for (const name of boneNames) {
      this.boneNodes.set(name, new BoneNode({ name }));
    }
  }

  /**
   * Link bones according to the avatar hierarchy
   */
  private linkBones(): void {
    const link = (parent: string, child: string) => {
      const parentNode = this.boneNodes.get(parent);
      const childNode = this.boneNodes.get(child);
      if (parentNode && childNode) {
        parentNode.addChild(childNode);
      }
    };

    // Spine
    link('Hips', 'Spine');
    link('Spine', 'Spine1');
    link('Spine1', 'Spine2');
    link('Spine2', 'Neck');
    link('Neck', 'Head');
    link('Head', 'HeadTop_End');
    link('Head', 'LeftEye');
    link('Head', 'RightEye');

    // Left arm
    link('Spine2', 'LeftShoulder');
    link('LeftShoulder', 'LeftArm');
    link('LeftArm', 'LeftForeArm');
    link('LeftForeArm', 'LeftHand');

    link('LeftHand', 'LeftHandThumb1');
    link('LeftHandThumb1', 'LeftHandThumb2');
    link('LeftHandThumb2', 'LeftHandThumb3');
    link('LeftHandThumb3', 'LeftHandThumb4');

    link('LeftHand', 'LeftHandIndex1');
    link('LeftHandIndex1', 'LeftHandIndex2');
    link('LeftHandIndex2', 'LeftHandIndex3');
    link('LeftHandIndex3', 'LeftHandIndex4');

    link('LeftHand', 'LeftHandMiddle1');
    link('LeftHandMiddle1', 'LeftHandMiddle2');
    link('LeftHandMiddle2', 'LeftHandMiddle3');
    link('LeftHandMiddle3', 'LeftHandMiddle4');

    link('LeftHand', 'LeftHandRing1');
    link('LeftHandRing1', 'LeftHandRing2');
    link('LeftHandRing2', 'LeftHandRing3');
    link('LeftHandRing3', 'LeftHandRing4');

    link('LeftHand', 'LeftHandPinky1');
    link('LeftHandPinky1', 'LeftHandPinky2');
    link('LeftHandPinky2', 'LeftHandPinky3');
    link('LeftHandPinky3', 'LeftHandPinky4');

    // Right arm
    link('Spine2', 'RightShoulder');
    link('RightShoulder', 'RightArm');
    link('RightArm', 'RightForeArm');
    link('RightForeArm', 'RightHand');

    link('RightHand', 'RightHandThumb1');
    link('RightHandThumb1', 'RightHandThumb2');
    link('RightHandThumb2', 'RightHandThumb3');
    link('RightHandThumb3', 'RightHandThumb4');

    link('RightHand', 'RightHandIndex1');
    link('RightHandIndex1', 'RightHandIndex2');
    link('RightHandIndex2', 'RightHandIndex3');
    link('RightHandIndex3', 'RightHandIndex4');

    link('RightHand', 'RightHandMiddle1');
    link('RightHandMiddle1', 'RightHandMiddle2');
    link('RightHandMiddle2', 'RightHandMiddle3');
    link('RightHandMiddle3', 'RightHandMiddle4');

    link('RightHand', 'RightHandRing1');
    link('RightHandRing1', 'RightHandRing2');
    link('RightHandRing2', 'RightHandRing3');
    link('RightHandRing3', 'RightHandRing4');

    link('RightHand', 'RightHandPinky1');
    link('RightHandPinky1', 'RightHandPinky2');
    link('RightHandPinky2', 'RightHandPinky3');
    link('RightHandPinky3', 'RightHandPinky4');
  }

  /**
   * Initialize bone matrices from Three.js model
   */
  initializeFromModel(model: THREE.Group): void {
    this.model = model;
    
    // Extract bone information from the model
    model.traverse((child) => {
      if (child instanceof THREE.Bone) {
        const boneNode = this.boneNodes.get(child.name);
        if (boneNode) {
          // Copy the bone's bind pose and offset matrix
          boneNode.localBindTransform.copy(child.matrix);
          if (child.matrixWorld) {
            boneNode.globalTransform.copy(child.matrixWorld);
          }
        }
      }
      
      // Check for skeletons in meshes
      if (child instanceof THREE.Mesh && child.skeleton) {
        for (let i = 0; i < child.skeleton.bones.length; i++) {
          const bone = child.skeleton.bones[i];
          const boneNode = this.boneNodes.get(bone.name);
          if (boneNode) {
            boneNode.offsetMatrix.copy(child.skeleton.boneInverses[i]);
          }
        }
      }
    });
    
    // Calculate final bone matrices
    this.updateFinalBoneMatrices();
  }

  /**
   * Set bone rotation using Euler angles
   */
  setBoneRotation(boneName: string, rotation: THREE.Vector3 | THREE.Euler): void {
    const boneNode = this.boneNodes.get(boneName);
    if (!boneNode) {
      console.warn(`HierarchicalAnimator: Bone '${boneName}' not found`);
      return;
    }

    // Convert to quaternion
    const quaternion = new THREE.Quaternion();
    if (rotation instanceof THREE.Euler) {
      quaternion.setFromEuler(rotation);
    } else {
      quaternion.setFromEuler(new THREE.Euler(rotation.x, rotation.y, rotation.z));
    }

    this.manualRotations.set(boneName, quaternion);
  }

  /**
   * Set bone rotation using quaternion
   */
  setBoneRotationQuaternion(boneName: string, quaternion: THREE.Quaternion): void {
    const boneNode = this.boneNodes.get(boneName);
    if (!boneNode) {
      console.warn(`HierarchicalAnimator: Bone '${boneName}' not found`);
      return;
    }

    this.manualRotations.set(boneName, quaternion.clone());
  }

  /**
   * Reset all bones to bind pose
   */
  resetAllBones(): void {
    this.manualRotations.clear();
    this.updateFinalBoneMatrices();
  }

  /**
   * Update final bone matrices for skinning
   */
  updateFinalBoneMatrices(): void {
    if (!this.rootBone) return;

    // Clear visited bones
    this.visitedBones.clear();

    // Update forward kinematics from root
    this.updateFK(this.rootBone);

    // Calculate final matrices for all bones
    this.finalBoneMatrices = [];
    for (const [name, boneNode] of this.boneNodes) {
      const manualRotation = this.manualRotations.get(name);
      if (manualRotation) {
        // Apply manual rotation
        const rotationMatrix = new THREE.Matrix4().makeRotationFromQuaternion(manualRotation);
        const localAnimMatrix = new THREE.Matrix4().multiplyMatrices(boneNode.localBindTransform, rotationMatrix);
        const globalAnimMatrix = boneNode.parent 
          ? new THREE.Matrix4().multiplyMatrices(boneNode.parent.globalTransform, localAnimMatrix)
          : localAnimMatrix;
        const finalMatrix = new THREE.Matrix4().multiplyMatrices(globalAnimMatrix, boneNode.offsetMatrix);
        this.finalBoneMatrices.push(finalMatrix);
      } else {
        // Use bind pose
        const finalMatrix = new THREE.Matrix4().multiplyMatrices(boneNode.globalTransform, boneNode.offsetMatrix);
        this.finalBoneMatrices.push(finalMatrix);
      }
    }
  }

  /**
   * Forward kinematics update
   */
  private updateFK(boneNode: BoneNode): void {
    if (this.visitedBones.has(boneNode.name)) {
      return;
    }

    this.visitedBones.add(boneNode.name);

    // Apply manual rotation if present
    const manualRotation = this.manualRotations.get(boneNode.name);
    if (manualRotation) {
      const rotationMatrix = new THREE.Matrix4().makeRotationFromQuaternion(manualRotation);
      boneNode.localBindTransform.multiplyMatrices(boneNode.localBindTransform, rotationMatrix);
    }

    // Update global transform
    boneNode.updateGlobalTransform();

    // Update children
    for (const child of boneNode.children) {
      this.updateFK(child);
    }
  }

  /**
   * Get final bone matrices for skinning
   */
  getFinalBoneMatrices(): THREE.Matrix4[] {
    return [...this.finalBoneMatrices];
  }

  /**
   * Get bone node by name
   */
  getBoneNode(name: string): BoneNode | null {
    return this.boneNodes.get(name) || null;
  }

  /**
   * Get all bone names
   */
  getBoneNames(): string[] {
    return Array.from(this.boneNodes.keys());
  }

  /**
   * Print available bones for debugging
   */
  printAvailableBones(): void {
    console.log('HierarchicalAnimator: Available bones:');
    for (const [name, boneNode] of this.boneNodes) {
      const hasRotation = this.manualRotations.has(name);
      const isVisited = this.visitedBones.has(name);
      console.log(`  ${name}${hasRotation ? ' [ROTATED]' : ''}${isVisited ? ' [VISITED]' : ''}`);
    }
  }

  /**
   * Print bone hierarchy for debugging
   */
  printHierarchy(boneNode: BoneNode = this.rootBone!, depth: number = 0): void {
    if (!boneNode) return;

    const indent = '  '.repeat(depth);
    const hasRotation = this.manualRotations.has(boneNode.name);
    console.log(`${indent}- ${boneNode.name}${hasRotation ? ' [ROTATED]' : ''}`);

    for (const child of boneNode.children) {
      this.printHierarchy(child, depth + 1);
    }
  }

  /**
   * Dispose of resources
   */
  dispose(): void {
    this.manualRotations.clear();
    this.boneNodes.clear();
    this.visitedBones.clear();
    this.finalBoneMatrices = [];
    this.rootBone = null;
    this.model = null;
    console.log('HierarchicalAnimator: Disposed');
  }
}
