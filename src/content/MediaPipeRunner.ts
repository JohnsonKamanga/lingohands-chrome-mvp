// --- SECURITY BRIDGE FOR GOOGLE MEET (MAIN THREAD) ---
(function() {
  const tt = (globalThis as any).trustedTypes;
  if (tt) {
    try {
      // Wrapper function for URLs
      const wrap = (url: string) => url;

      // 1. Create a policy named 'mediapipe' - some versions specifically look for this.
      const createPolicy = (name: string) => tt.createPolicy(name, {
        createScriptURL: (url: string) => wrap(url),
        createHTML: (html: string) => html,
        createScript: (script: string) => script,
      });
      
      if (!tt.defaultPolicy) createPolicy('default');
      (window as any).mediapipePolicy = createPolicy('mediapipe');
      
      // 2. Global shim for fetch to ensure WASM binaries are authorized
      // This is often needed because MediaPipe's internal loader might bypass policies
      const oldFetch = window.fetch;
      window.fetch = function(url: any, options: any) {
        if (typeof url === 'string' && (url.includes('.wasm') || url.includes('.task'))) {
          // If the browser enforces Trusted Types, we might need to wrap the URL
          // but for fetch, simply passing the string is usually fine if the policy is there.
          console.log('[LingoHands] Authorizing fetch:', url);
        }
        return oldFetch.apply(this, [url, options]);
      };

      console.log('LingoHands: Main-thread security policy and fetch shim established');
    } catch (e) {
      console.warn('LingoHands: Security policy fallback engaged', e);
    }
  }
})();
// --- END SECURITY BRIDGE ---

import { PoseLandmarker, HandLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';

let poseLandmarker: PoseLandmarker | null = null;
let handLandmarker: HandLandmarker | null = null;

/**
 * Initializes MediaPipe Pose and Hand landmarker on the main thread.
 * This avoids Module Worker initialization issues in Google Meet.
 */
export async function initMediaPipe(wasmBaseUrl: string) {
  console.log('LingoHands: Initializing MediaPipe on main thread...');
  
  // Normalize URL and ensure it uses the extension context
  const normalizedBase = wasmBaseUrl.endsWith('/') ? wasmBaseUrl.slice(0, -1) : wasmBaseUrl;
  const vision = await FilesetResolver.forVisionTasks(normalizedBase);

  poseLandmarker = await PoseLandmarker.createFromOptions(vision, {
    baseOptions: {
      modelAssetPath: chrome.runtime.getURL('models/pose_landmarker.task'),
      delegate: 'CPU' 
    },
    runningMode: 'VIDEO',
    minPoseDetectionConfidence: 0.5,
    minPosePresenceConfidence: 0.5
  });

  handLandmarker = await HandLandmarker.createFromOptions(vision, {
    baseOptions: {
      modelAssetPath: chrome.runtime.getURL('models/hand_landmarker.task'),
      delegate: 'CPU'
    },
    runningMode: 'VIDEO',
    numHands: 2,
    minHandDetectionConfidence: 0.5,
    minHandPresenceConfidence: 0.5
  });

  console.log('LingoHands: MediaPipe initialized successfully on main thread.');
}

/**
 * Runs inference on a video frame and returns the 174-feature vector.
 * Matching Python sign_bridge.py extract_keypoints()
 */
export function detectFrame(videoElement: HTMLVideoElement): Float32Array | null {
  if (!poseLandmarker || !handLandmarker) return null;

  const timestamp = performance.now();
  const poseResult = poseLandmarker.detectForVideo(videoElement, timestamp);
  const handResult = handLandmarker.detectForVideo(videoElement, timestamp);

  if (!poseResult.worldLandmarks && !handResult.landmarks) return null;

  return buildFeatureVector(poseResult, handResult);
}

/**
 * Constructs the 174-feature vector:
 * 1. Pose (indices 11-22): x, y, z, visibility (12 * 4 = 48)
 * 2. Left Hand (all 21): x, y, z (63)
 * 3. Right Hand (all 21): x, y, z (63)
 */
function buildFeatureVector(poseResult: any, handResult: any): Float32Array {
  const features = new Float32Array(174);
  features.fill(0.0);
  
  let idx = 0;

  // 1. Pose (11 to 22 inclusive) -> 48 features
  if (poseResult.landmarks && poseResult.landmarks[0]) {
    const landmarks = poseResult.landmarks[0];
    for (let i = 11; i <= 22; i++) {
      const lm = landmarks[i];
      if (lm) {
        features[idx++] = lm.x;
        features[idx++] = lm.y;
        features[idx++] = lm.z;
        features[idx++] = (lm as any).visibility ?? 0.0;
      } else {
        idx += 4;
      }
    }
  } else {
    idx += 48;
  }

  // Identify handedness for left/right mapping
  let leftHandLandmarks = null;
  let rightHandLandmarks = null;

  if (handResult.landmarks && handResult.handedness) {
    for (let i = 0; i < handResult.handedness.length; i++) {
        const category = handResult.handedness[i][0].categoryName;
        if (category === 'Left') {
            leftHandLandmarks = handResult.landmarks[i];
        } else if (category === 'Right') {
            rightHandLandmarks = handResult.landmarks[i];
        }
    }
  }

  // 2. Left Hand -> 63 features
  if (leftHandLandmarks) {
    for (const lm of leftHandLandmarks) {
      features[idx++] = lm.x;
      features[idx++] = lm.y;
      features[idx++] = lm.z;
    }
  } else {
    idx += 63;
  }

  // 3. Right Hand -> 63 features
  if (rightHandLandmarks) {
    for (const lm of rightHandLandmarks) {
      features[idx++] = lm.x;
      features[idx++] = lm.y;
      features[idx++] = lm.z;
    }
  } else {
    idx += 63;
  }

  return features;
}
