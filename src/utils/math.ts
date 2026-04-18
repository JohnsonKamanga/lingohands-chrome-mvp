// Math Utilities
// Placeholder for LingoHands MVP build system

import { Vec3 } from '../types/landmarks';

export const mpToWorld = (lm: Vec3, imageWidth = 1, imageHeight = 1): Vec3 => {
  return {
    x: (lm.x - 0.5) * imageWidth,
    y: -(lm.y - 0.5) * imageHeight,
    z: -lm.z,
  };
};

export const quaternionFromTo = (_from: Vec3, _to: Vec3): any => {
  // Placeholder implementation
  return { x: 0, y: 0, z: 0, w: 1 };
};
