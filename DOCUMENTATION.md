Here is the complete system documentation converted to a markdown README:

```markdown
# LingoHands MVP — Google Meet Extension

**Version:** 1.0  
**Stack:** React 18 + TypeScript · Vite + CRXJS · MediaPipe WASM · Three.js WebGL  
**Target:** Chrome Extension (MV3) for Google Meet

---

## Table of Contents

1. [MVP Overview](#mvp-overview)
2. [Repository Structure](#repository-structure)
3. [Technology Stack](#technology-stack)
4. [Extension Architecture](#extension-architecture)
5. [ML Pipeline](#ml-pipeline)
6. [Coordinate-Driven Avatar System](#coordinate-driven-avatar-system)
7. [React Component Architecture](#react-component-architecture)
8. [Build System](#build-system)
9. [End-to-End Data Flows](#end-to-end-data-flows)
10. [Testing Strategy](#testing-strategy)
11. [Performance Budget](#performance-budget)
12. [Development Guide](#development-guide)
13. [MVP Milestones](#mvp-milestones)
14. [Appendix: Full Type Reference](#appendix-full-type-reference)

---

## MVP Overview

The LingoHands MVP is a single-repository Chrome extension for Google Meet that proves the core sign-language-to-caption pipeline and the coordinate-driven avatar in a real meeting context.

### Goal
Deliver a working Chrome extension that:
1. Reads the user's webcam
2. Recognises ASL signs in real time using fully on-device ML
3. Injects live captions into a Google Meet call
4. Renders a 3-D avatar that mirrors landmark coordinates

All within a single TypeScript/React codebase shipping in one `.zip`.

### MVP Feature Set

| Feature | Included | Notes |
|:---|:---|:---|
| SLR captions (ASL → text) | Yes | Primary feature; drives all architectural decisions |
| Coordinate-driven 3-D avatar | Yes | Avatar mirrors signer via live landmarks, not preset clips |
| Speech-to-text captions | Yes | Moonshine Tiny; secondary feature |
| STT-driven avatar animation | Partial | Gloss-keyframe interpolation; full synthesis deferred to v1.1 |
| Caption transcript export | Yes | Plain-text download from popup |
| Multi-language sign support | No | ASL only in MVP |
| TTS voice output | No | Deferred to v1.1 |
| Standalone offline app | No | Phase 2 |

### Non-Goals
- No backend, no cloud ML, no external API calls of any kind
- No support for browsers other than Chrome/Chromium (Edge support trivial to add post-MVP)
- No Zoom or Teams integration in this phase
- No model fine-tuning tooling (training scripts live outside this repo)

---

## Repository Structure

```
lingohands-meet/
├── manifest.json                 # Chrome MV3 manifest
├── vite.config.ts               # Vite + CRXJS config
├── tsconfig.json
├── package.json
├── public/
│   └── icons/                   # Extension icons (16/48/128px)
├── src/
│   ├── background/
│   │   └── service-worker.ts    # MV3 service worker
│   ├── content/
│   │   ├── index.ts             # Content script entry (injected into Meet)
│   │   ├── MeetObserver.ts      # MutationObserver for Meet DOM
│   │   ├── FrameCapturer.ts     # ImageCapture / canvas loop
│   │   ├── AudioCapturer.ts     # AudioWorklet PCM capture
│   │   └── CaptionMount.tsx     # React root mounted into Meet DOM
│   ├── workers/
│   │   ├── ml.worker.ts         # Shared Worker: MediaPipe + SLR + STT
│   │   └── avatar.worker.ts     # Dedicated Worker: coordinate interpolation
│   ├── ml/
│   │   ├── LandmarkPipeline.ts  # MediaPipe Holistic wrapper
│   │   ├── SLREngine.ts         # ONNX Runtime Web: sign classifier
│   │   ├── STTEngine.ts         # ONNX Runtime Web: Moonshine Tiny
│   │   └── ModelStore.ts        # IDB-backed model loader + SHA-256 verify
│   ├── avatar/
│   │   ├── AvatarRenderer.ts    # Three.js scene + skeleton
│   │   ├── LandmarkMapper.ts    # Coordinates → bone rotations (IK)
│   │   ├── CoordInterpolator.ts # Frame-to-frame LERP / SLERP
│   │   └── GlossKeyframes.ts    # STT → gloss → keyframe sequences
│   ├── store/
│   │   ├── captionStore.ts      # Zustand slice: caption tokens
│   │   ├── settingsStore.ts     # Zustand slice: user preferences
│   │   └── pipelineStore.ts     # Zustand slice: pipeline status
│   ├── ui/
│   │   ├── popup/
│   │   │   ├── Popup.tsx        # Extension popup root
│   │   │   └── TranscriptPanel.tsx
│   │   ├── options/
│   │   │   └── Options.tsx      # Settings page
│   │   ├── installer/
│   │   │   └── Installer.tsx    # First-run model download UI
│   │   ├── overlay/
│   │   │   ├── CaptionOverlay.tsx    # Floating caption band
│   │   │   └── AvatarOverlay.tsx     # Canvas overlay wrapper
│   │   └── shared/
│   │       ├── components/      # Button, Toggle, Slider etc.
│   │       └── hooks/           # useWorkerMessage, useLandmarks, ...
│   ├── types/
│   │   ├── landmarks.ts         # LandmarkFrame, HandLandmarks, etc.
│   │   ├── events.ts            # WorkerMessage union type
│   │   └── settings.ts          # Settings interface
│   └── utils/
│       ├── math.ts              # Vec3, Quat helpers
│       └── sha256.ts            # WebCrypto SHA-256 helper
├── models/
│   └── manifest.json            # Model URLs + SHA-256 hashes
├── assets/
│   └── avatar.glb               # GLTF 2.0 humanoid (skinned mesh)
└── tests/
    ├── unit/                    # Vitest unit tests
    └── e2e/                     # Playwright + chrome-extension fixture
```

---

## Technology Stack

| Concern | Library / Version | Rationale |
|:---|:---|:---|
| Extension build | Vite 5 + CRXJS 2 | HMR in dev, MV3-aware manifest injection, fast TS compilation |
| UI framework | React 18 | Concurrent rendering for low-jitter caption updates; JSX in content scripts |
| State management | Zustand 4 | Tiny bundle, no context boilerplate; works outside React tree (workers) |
| Landmark extraction | `@mediapipe/tasks-vision` 0.10 | Official WASM build; Holistic task; CPU-only; no install step |
| SLR inference | `onnxruntime-web` 1.18 (WASM) | Runs INT8 ONNX model; SharedArrayBuffer for zero-copy typed arrays |
| STT inference | `onnxruntime-web` 1.18 (WASM) | Same engine as SLR; Moonshine Tiny exported to ONNX |
| 3-D avatar | Three.js r165 + `@three/examples` | GLTFLoader, SkeletonHelper, Quaternion; no extra dep needed |
| IK / bone mapping | Custom (`LandmarkMapper.ts`) | Lightweight analytic IK; avoids heavy IK library for MVP |
| Testing | Vitest 1 + Playwright 1.43 | Vitest for unit; Playwright with chromium-extension for E2E |
| Linting / format | ESLint 9 + Prettier 3 | Consistent TypeScript style |
| CI | GitHub Actions | Build, lint, unit tests on every PR; E2E on merge to main |

---

## Extension Architecture

### Execution Contexts

| Context | Script | Role |
|:---|:---|:---|
| Service Worker (MV3) | `background/service-worker.ts` | Extension lifecycle, install detection, routing messages between popup and content script |
| Content Script | `content/index.ts` | Observe Meet DOM, mount React overlays, relay video frames and audio to ML Worker, receive tokens |
| ML Worker (Shared Worker) | `workers/ml.worker.ts` | Run MediaPipe Holistic, SLR ONNX, and STT ONNX; emit SignEvent and WordEvent back to content script |
| Avatar Worker (Dedicated Worker) | `workers/avatar.worker.ts` | Receive LandmarkFrames, run coordinate interpolation, emit smoothed BoneState to content script |
| Popup | `ui/popup/Popup.tsx` | Show pipeline status, transcript, settings shortcut; communicates with service worker via `chrome.runtime` |
| Options Page | `ui/options/Options.tsx` | Full settings form; persists to `chrome.storage.sync` |
| Installer Page | `ui/installer/Installer.tsx` | First-run model download; persists model shards to IndexedDB |

### Message Protocol

All inter-context communication uses a discriminated union type (`WorkerMessage`).

```typescript
// src/types/events.ts

export type ContentToML =
  | { type: 'FRAME';    bitmap: ImageBitmap }
  | { type: 'PCM';      samples: Float32Array }
  | { type: 'ML_START'; config: MLConfig }
  | { type: 'ML_STOP' };

export type MLToContent =
  | { type: 'SIGN_TOKEN'; gloss: string; confidence: number; timestampMs: number }
  | { type: 'WORD_TOKEN'; word: string; startMs: number; endMs: number }
  | { type: 'LANDMARK'; frame: LandmarkFrame }
  | { type: 'ML_READY' }
  | { type: 'ML_ERROR'; message: string };

export type ContentToAvatar =
  | { type: 'LANDMARK'; frame: LandmarkFrame }
  | { type: 'GLOSS'; gloss: string }
  | { type: 'AV_START' }
  | { type: 'AV_STOP' };

export type AvatarToContent =
  | { type: 'BONE_STATE'; bones: BoneState; timestampMs: number }
  | { type: 'AV_READY' };
```

### Google Meet DOM Integration

Google Meet is a React SPA that mounts and unmounts tiles dynamically. The `MeetObserver` attaches to the Meet root with a `MutationObserver`, watching for the local video tile and the meeting-active state.

```typescript
// src/content/MeetObserver.ts
export class MeetObserver {
  private observer: MutationObserver;

  start(onTileReady: (video: HTMLVideoElement) => void) {
    this.observer = new MutationObserver(() => {
      // Self-video tile selector — abstracted for resilience
      const tile = document.querySelector<HTMLElement>(
        '[data-self-name],[data-requested-participant-id="local"]'
      );
      const video = tile?.querySelector<HTMLVideoElement>('video');
      if (video && !video.dataset.lhAttached) {
        video.dataset.lhAttached = '1';
        onTileReady(video);
      }
    });
    this.observer.observe(document.body, { childList: true, subtree: true });
  }

  stop() { this.observer.disconnect(); }
}
```

> **Resilience:** The selector list is stored in a versioned JSON file (`src/content/selectors.json`) that can be updated independently of the extension binary via a lightweight background fetch against a CDN. This decouples Meet DOM changes from extension store review.

---

## ML Pipeline

### Landmark Pipeline (MediaPipe Holistic)

`LandmarkPipeline` wraps the `@mediapipe/tasks-vision` `HolisticLandmarker`. It runs inside the ML Worker to keep the main thread and content script free of inference load.

```typescript
// src/ml/LandmarkPipeline.ts (runs inside ml.worker.ts)
import { HolisticLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';

export class LandmarkPipeline {
  private landmarker: HolisticLandmarker | null = null;

  async init() {
    const vision = await FilesetResolver.forVisionTasks(
      'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision/wasm'
    );
    this.landmarker = await HolisticLandmarker.createFromOptions(vision, {
      baseOptions: { modelAssetPath: './mediapipe_holistic.task' },
      runningMode: 'VIDEO',
      minHandDetectionConfidence: 0.6,
      minHandPresenceConfidence: 0.6,
    });
  }

  // Returns a normalised LandmarkFrame; called per video frame
  process(bitmap: ImageBitmap, timestampMs: number): LandmarkFrame {
    const result = this.landmarker!.detectForVideo(bitmap, timestampMs);
    return normaliseLandmarks(result);
  }
}
```

### LandmarkFrame Type

```typescript
// src/types/landmarks.ts
export interface Vec3 { x: number; y: number; z: number; }

// 21 landmarks per hand (MediaPipe convention)
export type HandLandmarks = Vec3[];  // length 21

// 33 pose landmarks (MediaPipe BlazePose)
export type PoseLandmarks = Vec3[];  // length 33

export interface LandmarkFrame {
  timestampMs: number;
  leftHand:  HandLandmarks | null;  // null when hand not detected
  rightHand: HandLandmarks | null;
  pose:      PoseLandmarks | null;
  confidence: number;  // holistic model overall confidence
}
```

### SLR Engine

The SLR Engine classifies signs from a 30-frame rolling buffer of landmark data. The model is a temporal 1D-CNN with an LSTM head, exported to ONNX INT8.

```typescript
// src/ml/SLREngine.ts
const WINDOW = 30;               // frames (1s at 30FPS)
const FEATURE_DIM = 126;         // 21 left-hand * 3 + 21 right-hand * 3 + 33 pose * 0 (hands only for MVP)
const CONFIDENCE_THRESHOLD = 0.82;

export class SLREngine {
  private session: InferenceSession;
  private buffer: Float32Array[] = [];

  async init(modelBytes: ArrayBuffer) {
    this.session = await InferenceSession.create(modelBytes, {
      executionProviders: ['wasm'],
    });
  }

  async push(frame: LandmarkFrame): Promise<SignToken | null> {
    this.buffer.push(flattenLandmarks(frame)); // → Float32Array[FEATURE_DIM]
    if (this.buffer.length > WINDOW) this.buffer.shift();
    if (this.buffer.length < WINDOW) return null;

    const input = stackBuffer(this.buffer); // Float32Array[WINDOW * FEATURE_DIM]
    const feeds = { input: new Tensor('float32', input, [1, WINDOW, FEATURE_DIM]) };
    const { output } = await this.session.run(feeds);
    const [gloss, confidence] = argmax(output.data as Float32Array);

    if (confidence < CONFIDENCE_THRESHOLD) return null;
    return { gloss: LABEL_MAP[gloss], confidence, timestampMs: frame.timestampMs };
  }
}
```

### STT Engine (Moonshine Tiny)

The STT Engine runs Moonshine Tiny via ONNX Runtime Web. Audio is captured as 16kHz mono PCM Float32 from an AudioWorklet in the content script and streamed into the worker in 1.5-second windows with a 0.5-second hop.

```typescript
// src/ml/STTEngine.ts
const SAMPLE_RATE = 16000;
const WINDOW_SAMP = 24000;  // 1.5 s
const HOP_SAMP    = 8000;   // 0.5 s

export class STTEngine {
  private encoder: InferenceSession;
  private decoder: InferenceSession;
  private ringBuf = new Float32Array(WINDOW_SAMP);
  private writePos = 0;

  async init(encoderBytes: ArrayBuffer, decoderBytes: ArrayBuffer) {
    this.encoder = await InferenceSession.create(encoderBytes, { executionProviders: ['wasm'] });
    this.decoder = await InferenceSession.create(decoderBytes, { executionProviders: ['wasm'] });
  }

  async feedPcm(samples: Float32Array): Promise<WordToken[]> {
    // Append to ring buffer, run inference when window is full
    // Returns array of WordTokens with start/end timestamps
    return runMoonshineInference(this.encoder, this.decoder, samples);
  }
}
```

### Model Store

`ModelStore` abstracts model loading. On first run it downloads model shards from a CDN, verifies each file's SHA-256 hash against the bundled manifest, then persists verified ArrayBuffers into IndexedDB. On subsequent runs it loads from IDB directly.

```typescript
export class ModelStore {
  async get(name: ModelName): Promise<ArrayBuffer> {
    const cached = await idbGet(name);
    if (cached) return cached;
    return this.download(name);
  }

  private async download(name: ModelName): Promise<ArrayBuffer> {
    const { url, sha256 } = MODEL_MANIFEST[name];
    const res = await fetch(url);
    const buf = await res.arrayBuffer();
    const hash = await sha256(buf); // WebCrypto
    if (hash !== sha256) throw new Error(`Hash mismatch for ${name}`);
    await idbSet(name, buf);
    return buf;
  }
}
```

---

## Coordinate-Driven Avatar System

> **Key Design:** The avatar does not play pre-recorded animation clips. Instead, every bone rotation is derived frame-by-frame from the signer's actual MediaPipe landmark coordinates using analytic inverse kinematics. The Avatar Worker receives a `LandmarkFrame`, maps it to a set of bone quaternions (`BoneState`), and interpolates smoothly toward them every render frame.

### Coordinate System

MediaPipe landmarks are emitted in a normalised image-space coordinate system (`x,y` in `[0,1]`, `z` relative to wrist depth). Before mapping to the avatar skeleton, all landmarks are converted to a right-handed world space matching Three.js conventions:

| MediaPipe axis | Three.js world axis | Scale |
|:---|:---|:---|
| x (0=left, 1=right) | +X (right) | image width (normalised → 0-centered) |
| y (0=top, 1=bottom) | -Y (down in image = down in world) | image height |
| z (depth; wrist=0) | -Z (into screen) | estimated from pose shoulder width |

```typescript
// src/utils/math.ts
export function mpToWorld(lm: Vec3, imageWidth = 1, imageHeight = 1): Vec3 {
  return {
    x: (lm.x - 0.5) * imageWidth,
    y: -(lm.y - 0.5) * imageHeight,
    z: -lm.z,
  };
}
```

### Skeleton Bone Mapping

The GLTF avatar uses a standard Mixamo-compatible skeleton. Each MediaPipe landmark group maps to one or more avatar bones:

| MediaPipe landmarks | Avatar bones driven | Method |
|:---|:---|:---|
| Pose [11,12] (shoulders) | Spine, neck | Direction vector → forward vector → quaternion |
| Pose [11,13,15] (left arm) | LeftArm, LeftForeArm | Two-bone IK: shoulder → elbow → wrist |
| Pose [12,14,16] (right arm) | RightArm, RightForeArm | Two-bone IK: shoulder → elbow → wrist |
| Pose [23,24] (hips) | Hips | Hip orientation from pelvis midpoint |
| Left hand [0..20] | LeftHand + 5×(MCP, PIP, DIP, Tip) | Per-finger quaternion from consecutive knuckle vectors |
| Right hand [0..20] | RightHand + 5×(MCP, PIP, DIP, Tip) | Per-finger quaternion from consecutive knuckle vectors |
| Pose [0,1,2,3,4,5,6,7] (face) | Head | Face-normal vector → head quaternion |

### LandmarkMapper — Two-Bone IK

The arm IK uses the FABRIK-inspired cosine-law two-bone solver. Given the shoulder world position, the wrist world position, and the bone lengths, it computes the elbow position and derives the two bone quaternions.

```typescript
// src/avatar/LandmarkMapper.ts
export function solveTwoBoneIK(
  root: Vector3,      // shoulder world pos
  target: Vector3,    // wrist world pos
  boneLen0: number,   // upper arm length
  boneLen1: number,   // forearm length
  poleVector: Vector3 // elbow hint (cross(arm, up))
): { joint0: Quaternion; joint1: Quaternion } {

  const d = root.distanceTo(target);
  const clampedD = Math.min(d, boneLen0 + boneLen1 - 0.001);

  // Cosine rule: angle at root
  const cosA = (boneLen0**2 + clampedD**2 - boneLen1**2) / (2 * boneLen0 * clampedD);
  const angleA = Math.acos(Math.max(-1, Math.min(1, cosA)));

  // Elbow position
  const dir    = target.clone().sub(root).normalize();
  const ortho  = poleVector.clone().cross(dir).normalize();
  const elbowDir = dir.clone().applyAxisAngle(ortho, -angleA);
  const elbow  = root.clone().add(elbowDir.multiplyScalar(boneLen0));

  // Derive quaternions from direction vectors
  const joint0 = quaternionFromTo(new Vector3(0,1,0), elbowDir.normalize());
  const joint1 = quaternionFromTo(new Vector3(0,1,0), target.clone().sub(elbow).normalize());

  return { joint0, joint1 };
}
```

### Finger Bone Mapping

Each finger is driven by four consecutive MediaPipe landmarks (wrist, MCP, PIP, DIP, tip = indices 0, 1–4 per finger). The quaternion for each bone is derived from the direction vector between adjacent landmarks, expressed in the parent bone's local space.

```typescript
// src/avatar/LandmarkMapper.ts
export function solveFingerChain(
  landmarks: Vec3[],       // [wrist, mcp, pip, dip, tip] for this finger
  parentQuat: Quaternion,  // bone space of the hand root
): Quaternion[] {          // [mcp_q, pip_q, dip_q]

  const quats: Quaternion[] = [];
  let parentRot = parentQuat.clone();

  for (let i = 0; i < 3; i++) {
    const from = mpToWorld(landmarks[i]);
    const to   = mpToWorld(landmarks[i + 1]);
    const dir  = new Vector3().subVectors(to, from).normalize();

    // Express direction in parent local space
    const localDir = dir.clone().applyQuaternion(parentRot.clone().invert());
    const q = quaternionFromTo(new Vector3(0,1,0), localDir);
    quats.push(q);
    parentRot = q.clone().multiply(parentRot);
  }
  return quats;
}
```

### CoordInterpolator — Frame Smoothing

Raw landmark-to-bone mapping produces jitter from MediaPipe's per-frame noise. `CoordInterpolator` applies two passes of smoothing before the `BoneState` is sent to the renderer:

1. **Exponential moving average (EMA)** on each bone quaternion, `alpha = 0.35`. This strongly dampens high-frequency jitter.
2. **SLERP** toward the EMA result each render frame (target FPS = 60). The interpolation factor is clamped to prevent lag on fast motion.

```typescript
const EMA_ALPHA = 0.35;    // lower = smoother but more lag
const SLERP_SPEED = 12;    // deg/frame rate for render interpolation

export class CoordInterpolator {
  private ema: Record<BoneName, Quaternion> = {} as any;
  private current: Record<BoneName, Quaternion> = {} as any;

  // Called each time a new LandmarkFrame arrives (~30FPS)
  update(incoming: BoneState): void {
    for (const [bone, q] of Object.entries(incoming) as [BoneName, Quaternion][]) {
      if (!this.ema[bone]) { this.ema[bone] = q.clone(); continue; }
      // EMA in quaternion space via SLERP at alpha
      this.ema[bone] = this.ema[bone].clone().slerp(q, EMA_ALPHA);
    }
  }

  // Called each render frame (~60FPS) to get the smooth current pose
  tick(deltaMs: number): BoneState {
    const t = Math.min(1.0, (SLERP_SPEED * deltaMs) / 1000);
    for (const bone in this.ema) {
      const b = bone as BoneName;
      if (!this.current[b]) { this.current[b] = this.ema[b].clone(); continue; }
      this.current[b] = this.current[b].clone().slerp(this.ema[b], t);
    }
    return { ...this.current };
  }
}
```

### BoneState Type

```typescript
// src/types/landmarks.ts
export type BoneName =
  // Spine & head
  | 'Hips' | 'Spine' | 'Spine1' | 'Neck' | 'Head'
  // Arms
  | 'LeftArm' | 'LeftForeArm' | 'LeftHand'
  | 'RightArm' | 'RightForeArm' | 'RightHand'
  // Left fingers
  | 'LeftHandThumb1' | 'LeftHandThumb2' | 'LeftHandThumb3'
  | 'LeftHandIndex1' | 'LeftHandIndex2' | 'LeftHandIndex3'
  | 'LeftHandMiddle1' | 'LeftHandMiddle2' | 'LeftHandMiddle3'
  | 'LeftHandRing1' | 'LeftHandRing2' | 'LeftHandRing3'
  | 'LeftHandPinky1' | 'LeftHandPinky2' | 'LeftHandPinky3'
  // Right fingers (mirror of left)
  | 'RightHandThumb1' | 'RightHandThumb2' | 'RightHandThumb3'
  | 'RightHandIndex1' | 'RightHandIndex2' | 'RightHandIndex3'
  | 'RightHandMiddle1' | 'RightHandMiddle2' | 'RightHandMiddle3'
  | 'RightHandRing1' | 'RightHandRing2' | 'RightHandRing3'
  | 'RightHandPinky1' | 'RightHandPinky2' | 'RightHandPinky3';

// Maps every driven bone to its current world-space quaternion
export type BoneState = Partial<Record<BoneName, Quaternion>>;
```

### AvatarRenderer

`AvatarRenderer` owns the Three.js scene. It loads the GLTF skinned mesh once, then applies `BoneState` updates every render frame. The scene renders to an off-screen canvas, and the resulting `ImageBitmap` is transferred to the content script for compositing over the video tile.

```typescript
// src/avatar/AvatarRenderer.ts
export class AvatarRenderer {
  private renderer: WebGLRenderer;
  private scene: Scene;
  private camera: PerspectiveCamera;
  private bones: Record<BoneName, Bone> = {} as any;

  async init(canvas: OffscreenCanvas) {
    this.renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
    this.camera   = new PerspectiveCamera(45, canvas.width / canvas.height, 0.1, 100);
    this.camera.position.set(0, 1.6, 2.5);
    this.camera.lookAt(0, 1.2, 0);

    const gltf = await loadGLTF('./avatar.glb');  // bundled asset
    this.scene.add(gltf.scene);
    this.bones = extractBones(gltf.scene);        // name → Bone map
  }

  applyBoneState(state: BoneState): void {
    for (const [name, quat] of Object.entries(state) as [BoneName, Quaternion][]) {
      const bone = this.bones[name];
      if (bone) bone.quaternion.copy(quat);
    }
  }

  renderFrame(): ImageBitmap {
    this.renderer.render(this.scene, this.camera);
    return (this.renderer.domElement as OffscreenCanvas).transferToImageBitmap();
  }
}
```

### STT-to-Avatar Path (Gloss Keyframes)

When a `WordToken` arrives from the STT Engine, it is looked up in `GlossKeyframes`. This module stores a library of 500+ pre-captured `LandmarkFrame`s (single representative frames per sign gloss) that were recorded offline and bundled as a compact JSON file (~2.8MB). The avatar smoothly interpolates from its current `BoneState` to the keyframe `BoneState` over the sign's expected duration.

```typescript
// src/avatar/GlossKeyframes.ts
import keyframes from '../assets/gloss_keyframes.json';

// Returns a LandmarkFrame representing the canonical pose for this gloss.
// Falls back to finger-spelling if the word is not in the lexicon.
export function lookupGloss(word: string): LandmarkFrame[] {
  const lower = word.toLowerCase();
  if (keyframes[lower]) return keyframes[lower];    // single sign
  return spellWord(lower);                           // fingerspelling fallback
}

// Fingerspelling: one LandmarkFrame per character
function spellWord(word: string): LandmarkFrame[] {
  return word.split('').flatMap(c => FINGERSPELL[c] ?? []);
}
```

> **Note:** `GlossKeyframes` provides plausible avatar motion for the STT path in MVP. In v1.1 this will be replaced by a proper neural sign synthesis model that generates continuous landmark sequences from text, enabling more natural and grammatically correct sign production.

---

## React Component Architecture

### Overlay Component Tree

The React tree injected into the Meet DOM is intentionally minimal. It mounts at a single shadow DOM root to avoid style leakage in both directions.

```html
<OverlayRoot>                 <!-- Mounted by content/CaptionMount.tsx into a <div> appended to the local tile -->
  <!-- shadow DOM boundary + Zustand Provider -->
  <CaptionOverlay>            <!-- floating caption band, bottom of tile -->
    <CaptionBand>             <!-- scrolling list of recent sign tokens -->
      <SignTokenChip />       <!-- individual token chip -->
    </CaptionBand>
  </CaptionOverlay>
</OverlayRoot>
```

### Popup Component Tree

```html
<Popup>
  <StatusBar>              <!-- pipeline state: idle / running / error -->
  <TranscriptPanel>        <!-- scrollable list of session tokens -->
    <DownloadButton>        <!-- exports plain-text transcript -->
  <QuickSettings>           <!-- confidence slider, avatar toggle -->
  <OpenOptionsLink>         <!-- navigates to full Options page -->
</Popup>
```

### State Management (Zustand)

Three Zustand stores serve the entire application. Stores are initialised once in the ML Worker and the content script independently (they do not share a reference — only serialised messages cross the worker boundary).

```typescript
// Caption Store
interface CaptionState {
  tokens: SignToken[];
  pushToken: (t: SignToken) => void;
  clearTokens: () => void;
}

export const useCaptionStore = create<CaptionState>((set) => ({
  tokens: [],
  pushToken: (t) => set((s) => ({
    tokens: [...s.tokens.slice(-99), t], // keep last 100
  })),
  clearTokens: () => set({ tokens: [] }),
}));

// Settings Store (persisted to chrome.storage.sync)
interface Settings {
  confidenceThreshold: number;
  captionPosition: 'bottom' | 'top';
  captionFontSize: number;           // default 16
  avatarMode: 'pip' | 'side' | 'hidden';
  avatarSkinTone: 1 | 2 | 3 | 4 | 5 | 6;
  sttSource: 'mic' | 'system';
  emaAlpha: number;                  // coord interpolator EMA (default 0.35)
  slerpSpeed: number;                // render interpolation speed (default 12)
}

// Pipeline Store
interface PipelineState {
  status: 'idle' | 'loading' | 'running' | 'error';
  errorMessage?: string;
  progress: number;                  // model download progress
}
```

---

## Build System

### Vite + CRXJS Configuration

```typescript
// vite.config.ts
import { defineConfig } from 'vite';
import { crx } from '@crxjs/vite-plugin';
import react from '@vitejs/plugin-react';
import manifest from './manifest.json' assert { type: 'json' };

export default defineConfig({
  plugins: [react(), crx({ manifest })],
  worker: { format: 'es' },
  optimizeDeps: {
    exclude: ['@mediapipe/tasks-vision', 'onnxruntime-web'],
  },
  build: {
    target: 'es2022',
    rollupOptions: {
      input: {
        popup: 'src/ui/popup/index.html',
        options: 'src/ui/options/index.html',
        installer: 'src/ui/installer/index.html',
      },
    },
  },
});
```

### Key npm Scripts

| Script | Command | Description |
|:---|:---|:---|
| `dev` | `vite` | Start dev server with HMR; CRXJS auto-reloads extension |
| `build` | `vite build` | Production build; outputs to `dist/` |
| `test` | `vitest run` | Run all unit tests |
| `test:e2e` | `playwright test` | Run E2E tests against built extension in Chromium |
| `lint` | `eslint src --ext .ts,.tsx` | ESLint with TypeScript rules |
| `typecheck` | `tsc --noEmit` | Full type check without emit |
| `package` | `zip -r lingohands.zip dist/` | Produce CRX-ready ZIP for Chrome Web Store |

### WASM / Worker Bundling Notes

- `onnxruntime-web` ships its own WASM binaries. Configure Vite to copy them to `public/` via `vite-plugin-static-copy` so the runtime can load them with a predictable URL.
- `@mediapipe/tasks-vision` also ships its own WASM. Pin the version and exclude it from Vite's dep pre-bundling (see `optimizeDeps.exclude` above).
- Workers are bundled as separate ES module chunks. CRXJS handles the service worker separately; web workers use the standard `new Worker(new URL('./workers/ml.worker.ts', import.meta.url))` pattern.
- The `OffscreenCanvas` API used by the Avatar Worker requires Chrome 69+. Feature-detect at startup and fall back to a regular canvas for unsupported browsers.

---

## End-to-End Data Flows

### SLR Path (Sign Language → Caption)

1. `MeetObserver` detects the local video tile's `<video>` element.
2. `FrameCapturer` starts an `ImageCapture` loop at 30FPS; each frame is posted to the ML Worker as an `ImageBitmap` (zero-copy transferable).
3. ML Worker → `LandmarkPipeline.process()` extracts a `LandmarkFrame`.
4. `LandmarkFrame` is posted back to content script as `LANDMARK` event AND forwarded to `SLREngine.push()`.
5. `SLREngine` accumulates 30 frames, runs ONNX inference, and emits a `SIGN_TOKEN` event if confidence ≥ threshold.
6. Content script receives `SIGN_TOKEN`, deduplicates (1.5s window), and calls `captionStore.pushToken()`.
7. `CaptionOverlay` re-renders via React 18 `useSyncExternalStore`; new token appears in the caption band.
8. Simultaneously, `LANDMARK` events are forwarded to the Avatar Worker.
9. Avatar Worker → `LandmarkMapper` derives `BoneState`; `CoordInterpolator` smooths it; emits `BONE_STATE`.
10. Content script applies `BONE_STATE` to `AvatarRenderer.applyBoneState()` and calls `renderFrame()` each animation frame.
11. The resulting `ImageBitmap` is drawn onto the `AvatarCanvas` `<canvas>` element in the overlay shadow DOM.

### STT Path (Speech → Avatar)

12. `AudioCapturer` starts an AudioWorklet (PCM 16kHz mono); chunks posted to ML Worker as `PCM` messages.
13. `STTEngine` accumulates audio, runs Moonshine inference on 1.5s windows, emits `WORD_TOKEN`.
14. Content script receives `WORD_TOKEN`, looks up `GlossKeyframes.lookupGloss()`.
15. Each returned `LandmarkFrame` keyframe is queued; Avatar Worker interpolates from current pose to each keyframe in sequence at a configurable signing speed.
16. Avatar renders the synthesised motion continuously, blending into idle pose when queue empties.

---

## Testing Strategy

### Unit Tests (Vitest)

| Module | Tests |
|:---|:---|
| `LandmarkMapper.ts` | `solveTwoBoneIK`: known angle inputs → expected quaternion outputs (6 cases); `solveFingerChain`: straight and curled finger inputs |
| `CoordInterpolator.ts` | EMA alpha convergence; SLERP tick interpolation; identity pass-through |
| `SLREngine.ts` | Buffer accumulation; argmax on mock output tensor; deduplication suppression |
| `STTEngine.ts` | Ring buffer write/wrap; windowing logic |
| `ModelStore.ts` | SHA-256 mismatch throws; IDB hit skips fetch; manifest loaded correctly |
| `captionStore.ts` | Token push; circular 100-token cap; clear |
| `math.ts` | `mpToWorld` axis mappings; `quaternionFromTo` known vectors |

### End-to-End Tests (Playwright)

- Load extension in headless Chromium; navigate to a mocked Meet page.
- Inject a pre-recorded video file (30-frame ASL clip) as the fake webcam via `--use-file-for-fake-video-capture`.
- Assert that within 3 seconds, a caption token matching the expected gloss appears in the overlay DOM.
- Assert that the avatar canvas has non-transparent pixels after 1 second of landmark data.
- Assert first-run installer: mock fetch returning model bytes; verify IDB entry created.

---

## Performance Budget

| Component | Target Latency | Thread |
|:---|:---|:---|
| Frame capture + transfer | < 5 ms | Content script → ML Worker |
| MediaPipe Holistic (WASM) | < 25 ms / frame | ML Worker |
| SLR ONNX inference | < 15 ms / 30-frame window | ML Worker |
| Landmark → BoneState mapping | < 2 ms / frame | Avatar Worker |
| CoordInterpolator.tick() | < 1 ms / render frame | Avatar Worker |
| Three.js render + bitmap | < 10 ms / frame @ 60 FPS | Avatar Worker (OffscreenCanvas) |
| Moonshine Tiny ONNX | < 90 ms / 1.5 s window | ML Worker |
| Caption React re-render | < 4 ms | Content script main thread |
| **Full pipeline** | **< 700 ms** | |
| End-to-end SLR latency (sign → caption visible) | | |
| Total CPU overhead (all workers) | < 35% of one core | Sustained signing |

---

## Development Guide

### Prerequisites

- Node.js 20+
- pnpm 9+ (or npm 10+)
- Chrome / Chromium 120+
- Git LFS (for `avatar.glb` asset)

### Local Setup

```bash
git clone https://github.com/your-org/lingohands-meet
cd lingohands-meet
pnpm install
pnpm dev        # builds extension + starts HMR server
```

To load extension in Chrome:
1. Navigate to `chrome://extensions`
2. Enable **Developer mode**
3. Click **Load unpacked** → select `dist/`
4. Click the extension icon; Installer opens on first run to download models to IDB (~105MB)

### Replacing the SLR Model

The SLR ONNX model is loaded by name from `ModelStore`. To swap in a retrained model:

1. Export your model to ONNX INT8 format with input shape `[1, 30, 126]` and output shape `[1, N_CLASSES]`.
2. Update `models/manifest.json` with the new URL and SHA-256 hash.
3. Update `src/ml/SLREngine.ts` — `LABEL_MAP` array to match your class ordering.
4. Clear IDB (`chrome://extensions` → service worker → console → `clearModels()`) and reload.

### Avatar Skeleton Requirements

The GLTF avatar must satisfy the following constraints for `LandmarkMapper` to find bones correctly:

- Bone names must exactly match the `BoneName` union (Mixamo naming convention).
- **Rest pose:** T-pose (arms horizontal, palms facing down).
- **Root bone:** Hips at world origin.
- **Scale:** 1 unit = 1 meter.
- Skinned mesh only; no blend shapes required for MVP.

---

## MVP Milestones

| Milestone | Deliverable | Estimate |
|:---|:---|:---|
| **M0: Scaffold** | Repo, Vite+CRXJS config, manifest, CI skeleton, empty workers | 3 days |
| **M1: ML Pipeline** | LandmarkPipeline, SLREngine, STTEngine, ModelStore, unit tests | 7 days |
| **M2: Meet Integration** | MeetObserver, FrameCapturer, AudioCapturer, content script IPC | 4 days |
| **M3: Caption Overlay** | CaptionOverlay, CaptionStore, Popup (status + transcript) | 3 days |
| **M4: Avatar Core** | AvatarRenderer, LandmarkMapper, CoordInterpolator, BoneState types | 8 days |
| **M5: Avatar Integration** | Avatar Worker, AvatarOverlay compositing in Meet, SLERP tuning | 4 days |
| **M6: STT Avatar** | GlossKeyframes JSON, STT→gloss→keyframe pipeline, fingerspelling fallback | 4 days |
| **M7: Settings & Installer** | Options page, Installer UI, chrome.storage.sync, first-run flow | 4 days |
| **M8: QA + Polish** | E2E Playwright tests, performance profiling, UAT with 5 testers | 5 days |
| **Total** | Working Chrome extension MVP shipped to internal testers | **~42 working days** |

---

## Appendix: Full Type Reference

### A.1 SignToken

```typescript
export interface SignToken {
  gloss: string;           // e.g. 'HELLO', 'THANK-YOU'
  confidence: number;      // 0.0–1.0
  timestampMs: number;     // wall clock at sign end
  source: 'slr';
}
```

### A.2 WordToken

```typescript
export interface WordToken {
  word: string;            // transcribed word
  startMs: number;
  endMs: number;
  source: 'stt';
}
```

### A.3 MLConfig

```typescript
export interface MLConfig {
  confidenceThreshold: number;
  runSLR: boolean;
  runSTT: boolean;
  sttSource: 'mic' | 'system';
}
```

### A.4 ModelManifest

```typescript
export interface ModelEntry {
  url: string;
  sha256: string;
  sizeBytes: number;
}

export interface ModelManifest {
  mediapipe_holistic: ModelEntry;           // ~8.7MB
  slr_wlasl2000_int8: ModelEntry;           // ~14.8MB
  moonshine_tiny_int8_encoder: ModelEntry;  // ~14MB
  moonshine_tiny_int8_decoder: ModelEntry;  // ~13MB
}
```

---

*End of Document — LingoHands MVP System Documentation v1.0*
```
