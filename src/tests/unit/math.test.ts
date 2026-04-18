// Math Utilities Unit Tests
// Placeholder for LingoHands MVP build system

import { describe, it, expect } from 'vitest';
import { mpToWorld } from '../../utils/math';

describe('mpToWorld', () => {
  it('should convert MediaPipe coordinates to world space', () => {
    const result = mpToWorld({ x: 0.5, y: 0.5, z: 0 });
    expect(result.x).toBe(0);
    expect(result.y).toBe(0);
    expect(result.z).toBe(0);
  });
});
