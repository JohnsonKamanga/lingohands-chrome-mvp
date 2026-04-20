// Landmark Mapper - MediaPipe to Avatar Bone Mapping
// LingoHands MVP - Converts MediaPipe landmarks to avatar bone rotations

import * as THREE from 'three';
import { LandmarkFrame, HandLandmarks, PoseLandmarks, Vec3 } from '../types/landmarks';
import { HierarchicalAnimator } from './BoneHierarchy';

export interface MappingConfig {
  handSensitivity: number;
  poseSensitivity: number;
  smoothingFactor: number;
  coordinateScale: THREE.Vector3;
  rotationOffset: THREE.Euler;
}

export interface FingerBendAngles {
  thumb: number[];
  index: number[];
  middle: number[];
  ring: number[];
  pinky: number[];
}

export class LandmarkMapper {
  private animator: HierarchicalAnimator;
  private config: MappingConfig;
  private previousFrame: LandmarkFrame | null = null;
  private smoothingBuffer: Map<string, THREE.Quaternion[]> = new Map();
  private readonly bufferSize = 5;

  // MediaPipe hand landmark indices for finger joints
  private readonly HAND_LANDMARKS = {
    // Thumb
    thumb: [1, 2, 3, 4],
    // Index finger
    index: [5, 6, 7, 8],
    // Middle finger
    middle: [9, 10, 11, 12],
    // Ring finger
    ring: [13, 14, 15, 16],
    // Pinky
    pinky: [17, 18, 19, 20],
    // Wrist
    wrist: 0
  };

  // MediaPipe pose landmark indices for key joints
  private readonly POSE_LANDMARKS = {
    nose: 0,
    leftEye: 2,
    rightEye: 5,
    leftEar: 7,
    rightEar: 8,
    leftShoulder: 11,
    rightShoulder: 12,
    leftElbow: 13,
    rightElbow: 14,
    leftWrist: 15,
    rightWrist: 16,
    leftHip: 23,
    rightHip: 24,
    leftKnee: 25,
    rightKnee: 26,
    leftAnkle: 27,
    rightAnkle: 28
  };

  constructor(animator: HierarchicalAnimator, config: Partial<MappingConfig> = {}) {
    this.animator = animator;
    this.config = {
      handSensitivity: 1.0,
      poseSensitivity: 0.8,
      smoothingFactor: 0.7,
      coordinateScale: new THREE.Vector3(1, 1, 1),
      rotationOffset: new THREE.Euler(0, 0, 0),
      ...config
    };
  }

  /**
   * Process a landmark frame and update avatar bones
   */
  processFrame(frame: LandmarkFrame): void {
    if (!frame) return;

    try {
      // Process pose landmarks
      if (frame.pose) {
        this.mapPoseLandmarks(frame.pose);
      }

      // Process hand landmarks
      if (frame.leftHand) {
        this.mapHandLandmarks(frame.leftHand, 'left');
      }

      if (frame.rightHand) {
        this.mapHandLandmarks(frame.rightHand, 'right');
      }

      // Update final bone matrices
      this.animator.updateFinalBoneMatrices();

      // Store frame for smoothing
      this.previousFrame = frame;

    } catch (error) {
      console.error('LandmarkMapper: Error processing frame:', error);
    }
  }

  /**
   * Map pose landmarks to avatar skeleton
   */
  private mapPoseLandmarks(pose: PoseLandmarks): void {
    // Map shoulders
    this.mapShoulderPose(pose);
    
    // Map head and neck
    this.mapHeadPose(pose);
    
    // Map spine
    this.mapSpinePose(pose);
  }

  /**
   * Map shoulder positions
   */
  private mapShoulderPose(pose: PoseLandmarks): void {
    const leftShoulder = this.getLandmark(pose, this.POSE_LANDMARKS.leftShoulder);
    const rightShoulder = this.getLandmark(pose, this.POSE_LANDMARKS.rightShoulder);
    const leftElbow = this.getLandmark(pose, this.POSE_LANDMARKS.leftElbow);
    const rightElbow = this.getLandmark(pose, this.POSE_LANDMARKS.rightElbow);

    if (leftShoulder && leftElbow) {
      const leftArmRotation = this.calculateArmRotation(leftShoulder, leftElbow, 'left');
      this.setSmoothedRotation('LeftArm', leftArmRotation);
    }

    if (rightShoulder && rightElbow) {
      const rightArmRotation = this.calculateArmRotation(rightShoulder, rightElbow, 'right');
      this.setSmoothedRotation('RightArm', rightArmRotation);
    }
  }

  /**
   * Map head and neck pose
   */
  private mapHeadPose(pose: PoseLandmarks): void {
    const nose = this.getLandmark(pose, this.POSE_LANDMARKS.nose);
    const leftEye = this.getLandmark(pose, this.POSE_LANDMARKS.leftEye);
    const rightEye = this.getLandmark(pose, this.POSE_LANDMARKS.rightEye);

    if (nose && leftEye && rightEye) {
      // Calculate head rotation based on eye and nose positions
      const headRotation = this.calculateHeadRotation(leftEye, rightEye, nose);
      this.setSmoothedRotation('Head', headRotation);
    }
  }

  /**
   * Map spine pose
   */
  private mapSpinePose(pose: PoseLandmarks): void {
    const leftShoulder = this.getLandmark(pose, this.POSE_LANDMARKS.leftShoulder);
    const rightShoulder = this.getLandmark(pose, this.POSE_LANDMARKS.rightShoulder);
    const leftHip = this.getLandmark(pose, this.POSE_LANDMARKS.leftHip);
    const rightHip = this.getLandmark(pose, this.POSE_LANDMARKS.rightHip);

    if (leftShoulder && rightShoulder && leftHip && rightHip) {
      // Calculate spine rotation
      const spineRotation = this.calculateSpineRotation(leftShoulder, rightShoulder, leftHip, rightHip);
      this.setSmoothedRotation('Spine', spineRotation);
    }
  }

  /**
   * Map hand landmarks to finger bones
   */
  private mapHandLandmarks(hand: HandLandmarks, side: 'left' | 'right'): void {
    const prefix = side === 'left' ? 'Left' : 'Right';
    
    // Map finger bend angles
    this.mapFingerBends(hand, prefix);
    
    // Map wrist rotation
    this.mapWristRotation(hand, prefix);
  }

  /**
   * Map finger bending to bone rotations
   */
  private mapFingerBends(hand: HandLandmarks, prefix: string): void {
    // Calculate bend angles for each finger
    const thumbAngles = this.calculateFingerBend(hand, this.HAND_LANDMARKS.thumb);
    const indexAngles = this.calculateFingerBend(hand, this.HAND_LANDMARKS.index);
    const middleAngles = this.calculateFingerBend(hand, this.HAND_LANDMARKS.middle);
    const ringAngles = this.calculateFingerBend(hand, this.HAND_LANDMARKS.ring);
    const pinkyAngles = this.calculateFingerBend(hand, this.HAND_LANDMARKS.pinky);

    // Apply rotations to finger bones
    this.applyFingerRotations(prefix, 'Thumb', thumbAngles);
    this.applyFingerRotations(prefix, 'Index', indexAngles);
    this.applyFingerRotations(prefix, 'Middle', middleAngles);
    this.applyFingerRotations(prefix, 'Ring', ringAngles);
    this.applyFingerRotations(prefix, 'Pinky', pinkyAngles);
  }

  /**
   * Calculate bend angles for a finger
   */
  private calculateFingerBend(hand: HandLandmarks, indices: number[]): number[] {
    const angles: number[] = [];
    
    for (let i = 1; i < indices.length; i++) {
      const prev = this.getLandmark(hand, indices[i - 1]);
      const curr = this.getLandmark(hand, indices[i]);
      const next = i < indices.length - 1 ? this.getLandmark(hand, indices[i + 1]) : null;
      
      if (prev && curr && next) {
        // Calculate angle between three points
        const angle = this.calculateAngle(prev, curr, next);
        angles.push(angle);
      } else {
        angles.push(0);
      }
    }
    
    return angles;
  }

  /**
   * Apply rotations to finger bones
   */
  private applyFingerRotations(prefix: string, fingerName: string, angles: number[]): void {
    const boneNames = [
      `${prefix}Hand${fingerName}1`,
      `${prefix}Hand${fingerName}2`,
      `${prefix}Hand${fingerName}3`,
      `${prefix}Hand${fingerName}4`
    ];

    for (let i = 0; i < Math.min(angles.length, boneNames.length); i++) {
      const rotation = new THREE.Euler(
        angles[i] * this.config.handSensitivity,
        0,
        0
      );
      this.setSmoothedRotation(boneNames[i], rotation);
    }
  }

  /**
   * Map wrist rotation
   */
  private mapWristRotation(hand: HandLandmarks, prefix: string): void {
    const wrist = this.getLandmark(hand, this.HAND_LANDMARKS.wrist);
    const middleFingerBase = this.getLandmark(hand, this.HAND_LANDMARKS.middle[0]);
    
    if (wrist && middleFingerBase) {
      // Calculate wrist rotation based on hand orientation
      const wristRotation = this.calculateWristRotation(wrist, middleFingerBase);
      this.setSmoothedRotation(`${prefix}Hand`, wristRotation);
    }
  }

  /**
   * Calculate arm rotation from shoulder and elbow positions
   */
  private calculateArmRotation(shoulder: Vec3, elbow: Vec3, side: 'left' | 'right'): THREE.Euler {
    // Convert to 3D coordinates
    const shoulder3D = this.normalizeTo3D(shoulder);
    const elbow3D = this.normalizeTo3D(elbow);
    
    // Calculate direction vector
    const direction = new THREE.Vector3()
      .subVectors(elbow3D, shoulder3D)
      .normalize();
    
    // Convert to Euler angles
    const euler = new THREE.Euler();
    euler.setFromVector3(direction);
    
    // Apply sensitivity and offset
    euler.x *= this.config.poseSensitivity;
    euler.y *= this.config.poseSensitivity;
    euler.z *= this.config.poseSensitivity;
    
    return euler;
  }

  /**
   * Calculate head rotation from facial landmarks
   */
  private calculateHeadRotation(leftEye: Vec3, rightEye: Vec3, nose: Vec3): THREE.Euler {
    const leftEye3D = this.normalizeTo3D(leftEye);
    const rightEye3D = this.normalizeTo3D(rightEye);
    const nose3D = this.normalizeTo3D(nose);
    
    // Calculate eye center
    const eyeCenter = new THREE.Vector3()
      .addVectors(leftEye3D, rightEye3D)
      .multiplyScalar(0.5);
    
    // Calculate head direction
    const forward = new THREE.Vector3()
      .subVectors(nose3D, eyeCenter)
      .normalize();
    
    // Calculate up vector from eye line
    const up = new THREE.Vector3()
      .subVectors(rightEye3D, leftEye3D)
      .normalize();
    
    // Create rotation matrix
    const matrix = new THREE.Matrix4().lookAt(
      new THREE.Vector3(),
      forward,
      up
    );
    
    // Convert to Euler
    const euler = new THREE.Euler();
    euler.setFromRotationMatrix(matrix);
    
    return euler;
  }

  /**
   * Calculate spine rotation from shoulder and hip positions
   */
  private calculateSpineRotation(
    leftShoulder: Vec3, rightShoulder: Vec3,
    leftHip: Vec3, rightHip: Vec3
  ): THREE.Euler {
    const ls3D = this.normalizeTo3D(leftShoulder);
    const rs3D = this.normalizeTo3D(rightShoulder);
    const lh3D = this.normalizeTo3D(leftHip);
    const rh3D = this.normalizeTo3D(rightHip);
    
    // Calculate shoulder center and hip center
    const shoulderCenter = new THREE.Vector3()
      .addVectors(ls3D, rs3D)
      .multiplyScalar(0.5);
    
    const hipCenter = new THREE.Vector3()
      .addVectors(lh3D, rh3D)
      .multiplyScalar(0.5);
    
    // Calculate spine direction
    const spineDirection = new THREE.Vector3()
      .subVectors(shoulderCenter, hipCenter)
      .normalize();
    
    // Convert to Euler
    const euler = new THREE.Euler();
    euler.setFromVector3(spineDirection);
    
    return euler;
  }

  /**
   * Calculate wrist rotation
   */
  private calculateWristRotation(wrist: Vec3, fingerBase: Vec3): THREE.Euler {
    const wrist3D = this.normalizeTo3D(wrist);
    const finger3D = this.normalizeTo3D(fingerBase);
    
    // Calculate hand direction
    const direction = new THREE.Vector3()
      .subVectors(finger3D, wrist3D)
      .normalize();
    
    // Convert to Euler
    const euler = new THREE.Euler();
    euler.setFromVector3(direction);
    
    return euler;
  }

  /**
   * Calculate angle between three points
   */
  private calculateAngle(p1: Vec3, p2: Vec3, p3: Vec3): number {
    const v1 = new THREE.Vector3()
      .subVectors(this.normalizeTo3D(p1), this.normalizeTo3D(p2))
      .normalize();
    
    const v2 = new THREE.Vector3()
      .subVectors(this.normalizeTo3D(p3), this.normalizeTo3D(p2))
      .normalize();
    
    // Calculate angle in radians
    const angle = Math.acos(THREE.MathUtils.clamp(v1.dot(v2), -1, 1));
    
    // Convert to degrees
    return THREE.MathUtils.radToDeg(angle);
  }

  /**
   * Convert normalized 2D landmarks to 3D coordinates
   */
  private normalizeTo3D(landmark: Vec3): THREE.Vector3 {
    return new THREE.Vector3(
      (landmark.x - 0.5) * this.config.coordinateScale.x,
      -(landmark.y - 0.5) * this.config.coordinateScale.y, // Flip Y axis
      landmark.z * this.config.coordinateScale.z
    );
  }

  /**
   * Get landmark by index with bounds checking
   */
  private getLandmark(landmarks: Vec3[], index: number): Vec3 | null {
    return index < landmarks.length ? landmarks[index] : null;
  }

  /**
   * Apply smoothing to bone rotations
   */
  private setSmoothedRotation(boneName: string, rotation: THREE.Euler): void {
    const quaternion = new THREE.Quaternion().setFromEuler(rotation);
    
    // Get smoothing buffer
    if (!this.smoothingBuffer.has(boneName)) {
      this.smoothingBuffer.set(boneName, []);
    }
    
    const buffer = this.smoothingBuffer.get(boneName)!;
    
    // Add new rotation to buffer
    buffer.push(quaternion);
    
    // Maintain buffer size
    if (buffer.length > this.bufferSize) {
      buffer.shift();
    }
    
    // Calculate smoothed rotation
    const smoothed = new THREE.Quaternion();
    for (const q of buffer) {
      smoothed.slerp(q, 1.0 / buffer.length);
    }
    
    // Apply to animator
    this.animator.setBoneRotationQuaternion(boneName, smoothed);
  }

  /**
   * Update mapping configuration
   */
  updateConfig(config: Partial<MappingConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * Get current mapping configuration
   */
  getConfig(): MappingConfig {
    return { ...this.config };
  }

  /**
   * Reset smoothing buffers
   */
  resetSmoothing(): void {
    this.smoothingBuffer.clear();
    this.previousFrame = null;
  }

  /**
   * Dispose of resources
   */
  dispose(): void {
    this.smoothingBuffer.clear();
    this.previousFrame = null;
    console.log('LandmarkMapper: Disposed');
  }
}
