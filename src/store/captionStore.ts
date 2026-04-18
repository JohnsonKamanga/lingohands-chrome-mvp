// Zustand Caption Store
// Placeholder for LingoHands MVP build system

import { create } from 'zustand';

interface CaptionState {
  tokens: any[];
  pushToken: (t: any) => void;
  clearTokens: () => void;
}

export const useCaptionStore = create<CaptionState>((set) => ({
  tokens: [],
  pushToken: (t) => set((s) => ({ tokens: [...s.tokens, t] })),
  clearTokens: () => set({ tokens: [] }),
}));
