// Worker Message Types
// Placeholder for LingoHands MVP build system

export type ContentToML =
  | { type: 'FRAME'; bitmap: ImageBitmap }
  | { type: 'PCM'; samples: Float32Array }
  | { type: 'ML_START'; config: any }
  | { type: 'ML_STOP' };

export type MLToContent =
  | { type: 'SIGN_TOKEN'; gloss: string; confidence: number; timestampMs: number }
  | { type: 'WORD_TOKEN'; word: string; startMs: number; endMs: number }
  | { type: 'LANDMARK'; frame: any }
  | { type: 'ML_READY' }
  | { type: 'ML_ERROR'; message: string };

export type ContentToAvatar =
  | { type: 'LANDMARK'; frame: any }
  | { type: 'GLOSS'; gloss: string }
  | { type: 'AV_START' }
  | { type: 'AV_STOP' };

export type AvatarToContent =
  | { type: 'BONE_STATE'; bones: any; timestampMs: number }
  | { type: 'AV_READY' };
