// Settings Types
// Placeholder for LingoHands MVP build system

export interface Settings {
  confidenceThreshold: number;
  captionPosition: 'bottom' | 'top';
  captionFontSize: number;
  avatarMode: 'pip' | 'side' | 'hidden';
  avatarSkinTone: 1 | 2 | 3 | 4 | 5 | 6;
  sttSource: 'mic' | 'system';
  emaAlpha: number;
  slerpSpeed: number;
}
