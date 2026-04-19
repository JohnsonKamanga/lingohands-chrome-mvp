// Math Utilities Unit Tests
// LingoHands MVP - Tests mpToWorld axis mappings and quaternionFromTo

import { describe, it, expect } from 'vitest';
import { mpToWorld, quaternionFromTo } from '../../utils/math';
import { Vec3 } from '../../types/landmarks';

describe('mpToWorld', () => {
  describe('coordinate transformation', () => {
    it('should convert center point (0.5, 0.5, 0) to origin (0, 0, 0)', () => {
      const result = mpToWorld({ x: 0.5, y: 0.5, z: 0 });
      expect(result.x).toBeCloseTo(0, 10);
      expect(result.y).toBeCloseTo(0, 10);
      expect(result.z).toBeCloseTo(0, 10);
    });

    it('should handle positive x offset correctly', () => {
      const result = mpToWorld({ x: 0.75, y: 0.5, z: 0 }, 2, 1);
      expect(result.x).toBe(0.5); // (0.75 - 0.5) * 2 = 0.5
      expect(result.y).toBeCloseTo(0, 10);
      expect(result.z).toBeCloseTo(0, 10);
    });

    it('should handle negative x offset correctly', () => {
      const result = mpToWorld({ x: 0.25, y: 0.5, z: 0 }, 2, 1);
      expect(result.x).toBe(-0.5); // (0.25 - 0.5) * 2 = -0.5
      expect(result.y).toBeCloseTo(0, 10);
      expect(result.z).toBeCloseTo(0, 10); // Use toBeCloseTo to handle -0 vs +0
    });

    it('should handle positive y offset correctly (inverted)', () => {
      const result = mpToWorld({ x: 0.5, y: 0.75, z: 0 }, 1, 2);
      expect(result.x).toBeCloseTo(0, 10);
      expect(result.y).toBe(-0.5); // -(0.75 - 0.5) * 2 = -0.5
      expect(result.z).toBeCloseTo(0, 10);
    });

    it('should handle negative y offset correctly (inverted)', () => {
      const result = mpToWorld({ x: 0.5, y: 0.25, z: 0 }, 1, 2);
      expect(result.x).toBeCloseTo(0, 10);
      expect(result.y).toBe(0.5); // -(0.25 - 0.5) * 2 = 0.5
      expect(result.z).toBeCloseTo(0, 10);
    });

    it('should invert z coordinate', () => {
      const result = mpToWorld({ x: 0.5, y: 0.5, z: 0.5 });
      expect(result.x).toBeCloseTo(0, 10);
      expect(result.y).toBeCloseTo(0, 10);
      expect(result.z).toBe(-0.5);
    });

    it('should handle negative z coordinate', () => {
      const result = mpToWorld({ x: 0.5, y: 0.5, z: -0.3 });
      expect(result.x).toBeCloseTo(0, 10);
      expect(result.y).toBeCloseTo(0, 10);
      expect(result.z).toBe(0.3);
    });
  });

  describe('image dimensions', () => {
    it('should use default dimensions when not specified', () => {
      const result1 = mpToWorld({ x: 0.75, y: 0.25, z: 0 });
      const result2 = mpToWorld({ x: 0.75, y: 0.25, z: 0 }, 1, 1);
      expect(result1).toEqual(result2);
    });

    it('should scale x coordinate by image width', () => {
      const result = mpToWorld({ x: 0.75, y: 0.5, z: 0 }, 4, 1);
      expect(result.x).toBe(1); // (0.75 - 0.5) * 4 = 1
      expect(result.y).toBeCloseTo(0, 10);
      expect(result.z).toBeCloseTo(0, 10);
    });

    it('should scale y coordinate by image height', () => {
      const result = mpToWorld({ x: 0.5, y: 0.25, z: 0 }, 1, 4);
      expect(result.x).toBeCloseTo(0, 10);
      expect(result.y).toBe(1); // -(0.25 - 0.5) * 4 = 1
      expect(result.z).toBeCloseTo(0, 10);
    });

    it('should handle different aspect ratios', () => {
      const result = mpToWorld({ x: 0.75, y: 0.25, z: 0.5 }, 4, 2);
      expect(result.x).toBe(1); // (0.75 - 0.5) * 4 = 1
      expect(result.y).toBe(0.5); // -(0.25 - 0.5) * 2 = 0.5
      expect(result.z).toBe(-0.5);
    });
  });

  describe('edge cases', () => {
    it('should handle zero coordinates', () => {
      const result = mpToWorld({ x: 0, y: 0, z: 0 }, 2, 2);
      expect(result.x).toBe(-1); // (0 - 0.5) * 2 = -1
      expect(result.y).toBe(1); // -(0 - 0.5) * 2 = 1
      expect(result.z).toBeCloseTo(0, 10);
    });

    it('should handle maximum coordinates', () => {
      const result = mpToWorld({ x: 1, y: 1, z: 1 }, 2, 2);
      expect(result.x).toBe(1); // (1 - 0.5) * 2 = 1
      expect(result.y).toBe(-1); // -(1 - 0.5) * 2 = -1
      expect(result.z).toBe(-1);
    });

    it('should handle fractional coordinates precisely', () => {
      const result = mpToWorld({ x: 0.125, y: 0.875, z: 0.333 }, 8, 4);
      expect(result.x).toBeCloseTo(-3, 5); // (0.125 - 0.5) * 8 = -3
      expect(result.y).toBeCloseTo(-1.5, 5); // -(0.875 - 0.5) * 4 = -1.5
      expect(result.z).toBeCloseTo(-0.333, 5);
    });
  });
});

describe('quaternionFromTo', () => {
  describe('placeholder implementation', () => {
    it('should return identity quaternion for any input', () => {
      const from: Vec3 = { x: 1, y: 0, z: 0 };
      const to: Vec3 = { x: 0, y: 1, z: 0 };
      
      const result = quaternionFromTo(from, to);
      
      expect(result).toEqual({ x: 0, y: 0, z: 0, w: 1 });
    });

    it('should handle zero vectors', () => {
      const from: Vec3 = { x: 0, y: 0, z: 0 };
      const to: Vec3 = { x: 0, y: 0, z: 0 };
      
      const result = quaternionFromTo(from, to);
      
      expect(result).toEqual({ x: 0, y: 0, z: 0, w: 1 });
    });

    it('should handle identical vectors', () => {
      const vector: Vec3 = { x: 0.5, y: 0.3, z: 0.7 };
      
      const result = quaternionFromTo(vector, vector);
      
      expect(result).toEqual({ x: 0, y: 0, z: 0, w: 1 });
    });

    it('should handle opposite vectors', () => {
      const from: Vec3 = { x: 1, y: 0, z: 0 };
      const to: Vec3 = { x: -1, y: 0, z: 0 };
      
      const result = quaternionFromTo(from, to);
      
      expect(result).toEqual({ x: 0, y: 0, z: 0, w: 1 });
    });

    it('should handle negative coordinates', () => {
      const from: Vec3 = { x: -0.5, y: -0.3, z: -0.7 };
      const to: Vec3 = { x: 0.5, y: 0.3, z: 0.7 };
      
      const result = quaternionFromTo(from, to);
      
      expect(result).toEqual({ x: 0, y: 0, z: 0, w: 1 });
    });
  });

  describe('future implementation expectations', () => {
    it('should have placeholder comment indicating future implementation', () => {
      // This test documents that the current implementation is a placeholder
      // and should be replaced with a proper quaternion rotation calculation
      const from: Vec3 = { x: 1, y: 0, z: 0 };
      const to: Vec3 = { x: 0, y: 1, z: 0 };
      
      const result = quaternionFromTo(from, to);
      
      // Current placeholder returns identity quaternion
      expect(result.w).toBe(1);
      expect(result.x).toBe(0);
      expect(result.y).toBe(0);
      expect(result.z).toBe(0);
      
      // TODO: When implementing proper quaternion calculation:
      // - Should return rotation that transforms 'from' vector to 'to' vector
      // - Should handle edge cases (parallel vectors, opposite vectors)
      // - Should return normalized quaternion
      // - Should handle zero-length vectors appropriately
    });
  });
});

describe('coordinate system consistency', () => {
  it('should maintain right-handed coordinate system', () => {
    // Test that the coordinate transformations maintain consistency
    const corners = [
      { x: 0, y: 0, z: 0 },      // Bottom-left
      { x: 1, y: 0, z: 0 },      // Bottom-right
      { x: 0.5, y: 1, z: 0 },    // Top-center
      { x: 0.5, y: 0.5, z: 1 },  // Center-forward
    ];
    
    const transformed = corners.map(corner => mpToWorld(corner, 2, 2));
    
    // Verify coordinate system orientation
    expect(transformed[0].x).toBe(-1); // Left side should be negative
    expect(transformed[1].x).toBe(1);  // Right side should be positive
    expect(transformed[2].y).toBe(-1); // Top should be negative (inverted)
    expect(transformed[3].z).toBe(-1); // Forward should be negative
  });

  it('should preserve relative distances', () => {
    const point1 = { x: 0.25, y: 0.25, z: 0 };
    const point2 = { x: 0.75, y: 0.75, z: 0 };
    
    const world1 = mpToWorld(point1, 4, 4);
    const world2 = mpToWorld(point2, 4, 4);
    
    // Distance should be proportional to image dimensions
    const dx = world2.x - world1.x;
    const dy = world2.y - world1.y;
    
    expect(dx).toBe(2); // (0.75-0.25)*4 = 2
    expect(dy).toBe(-2); // -(0.75-0.25)*4 = -2
  });
});
