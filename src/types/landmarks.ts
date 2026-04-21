// Landmark and Avatar Types
// Placeholder for LingoHands MVP build system

export interface LandmarkPoint {
  x: number;
  y: number;
  z: number;
  visibility?: number;
}

export type HandLandmarks = LandmarkPoint[];
export type PoseLandmarks = LandmarkPoint[];

export interface LandmarkFrame {
  timestampMs: number;
  leftHand: HandLandmarks | null;
  rightHand: HandLandmarks | null;
  pose: PoseLandmarks | null;
  confidence: number;
}

export type BoneName = 
  | 'Hips' | 'Spine' | 'Spine1' | 'Neck' | 'Head'
  | 'LeftArm' | 'LeftForeArm' | 'LeftHand'
  | 'RightArm' | 'RightForeArm' | 'RightHand'
  | 'LeftHandThumb1' | 'LeftHandThumb2' | 'LeftHandThumb3'
  | 'LeftHandIndex1' | 'LeftHandIndex2' | 'LeftHandIndex3'
  | 'LeftHandMiddle1' | 'LeftHandMiddle2' | 'LeftHandMiddle3'
  | 'LeftHandRing1' | 'LeftHandRing2' | 'LeftHandRing3'
  | 'LeftHandPinky1' | 'LeftHandPinky2' | 'LeftHandPinky3'
  | 'RightHandThumb1' | 'RightHandThumb2' | 'RightHandThumb3'
  | 'RightHandIndex1' | 'RightHandIndex2' | 'RightHandIndex3'
  | 'RightHandMiddle1' | 'RightHandMiddle2' | 'RightHandMiddle3'
  | 'RightHandRing1' | 'RightHandRing2' | 'RightHandRing3'
  | 'RightHandPinky1' | 'RightHandPinky2' | 'RightHandPinky3';

export type BoneState = Partial<Record<BoneName, any>>;
