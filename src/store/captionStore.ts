// Zustand Caption Store - Zustand Store
// LingoHands MVP - Manages caption tokens with circular 100-token cap

import { create } from 'zustand';

export interface SignToken {
  gloss: string;
  confidence: number;
  timestampMs: number;
}

export interface WordToken {
  word: string;
  confidence: number;
  timestampMs: number;
}

export type CaptionToken = SignToken | WordToken;

interface CaptionState {
  tokens: CaptionToken[];
  pushToken: (token: CaptionToken) => void;
  clearTokens: () => void;
  downloadTranscript: () => string;
}

export const useCaptionStore = create<CaptionState>((set, get) => ({
  tokens: [],
  
  pushToken: (token: CaptionToken) => {
    set((state) => {
      const newTokens = [...state.tokens, token];
      // Circular 100-token cap
      const cappedTokens = newTokens.length > 100 
        ? newTokens.slice(-100) 
        : newTokens;
      
      console.log('CaptionStore: Pushing token, total tokens:', cappedTokens.length);
      return { tokens: cappedTokens };
    });
  },
  
  clearTokens: () => {
    console.log('CaptionStore: Clearing all tokens');
    set({ tokens: [] });
  },
  
  downloadTranscript: () => {
    const { tokens } = get();
    const transcript = tokens
      .map((token) => {
        const timestamp = new Date(token.timestampMs).toLocaleTimeString();
        if ('gloss' in token) {
          return `[${timestamp}] SIGN: ${token.gloss} (${(token.confidence * 100).toFixed(1)}%)`;
        } else {
          return `[${timestamp}] WORD: ${token.word} (${(token.confidence * 100).toFixed(1)}%)`;
        }
      })
      .join('\n');
    
    console.log('CaptionStore: Generated transcript with', tokens.length, 'tokens');
    return transcript;
  },
}));
