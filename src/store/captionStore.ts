// Zustand Caption Store - Zustand Store
// LingoHands MVP - Manages caption tokens with circular 100-token cap

import { create } from "zustand";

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

// Caption settings interface
export interface CaptionSettings {
  enabled: boolean;
  position: "top" | "bottom";
  maxTokens: number;
  showConfidence: boolean;
  autoScroll: boolean;
  showLatestOnly: boolean;
}

interface CaptionState {
  tokens: CaptionToken[];
  settings: CaptionSettings;
  pushToken: (token: CaptionToken) => void;
  clearTokens: () => void;
  updateSettings: (settings: Partial<CaptionSettings>) => void;
  downloadTranscript: () => string;
}

export const useCaptionStore = create<CaptionState>((set, get) => ({
  tokens: [],
  settings: {
    enabled: true,
    position: "bottom",
    maxTokens: 100,
    showConfidence: true,
    autoScroll: true,
    showLatestOnly: true,
  },

  pushToken: (token: CaptionToken) => {
    // Debounce non-critical token updates using requestIdleCallback
    const updateTokens = () => {
      set((state) => {
        const newTokens = [...state.tokens, token];
        // Circular token cap
        const cappedTokens =
          newTokens.length > state.settings.maxTokens
            ? newTokens.slice(-state.settings.maxTokens)
            : newTokens;

        console.log(
          "CaptionStore: Pushing token, total tokens:",
          cappedTokens.length,
        );
        return { tokens: cappedTokens };
      });
    };

    // Use requestIdleCallback for non-critical updates
    if ("requestIdleCallback" in window) {
      requestIdleCallback(
        () => {
          updateTokens();
        },
        { timeout: 100 },
      );
    } else {
      // Fallback for browsers without support
      setTimeout(updateTokens, 0);
    }
  },

  clearTokens: () => {
    console.log("CaptionStore: Clearing all tokens");
    set({ tokens: [] });
  },

  updateSettings: (newSettings: Partial<CaptionSettings>) => {
    set((state) => ({
      settings: { ...state.settings, ...newSettings },
    }));
  },

  downloadTranscript: () => {
    const { tokens } = get();
    const transcript = tokens
      .map((token) => {
        const timestamp = new Date(token.timestampMs).toLocaleTimeString();
        if ("gloss" in token) {
          return `[${timestamp}] SIGN: ${token.gloss} (${(token.confidence * 100).toFixed(1)}%)`;
        } else {
          return `[${timestamp}] WORD: ${token.word} (${(token.confidence * 100).toFixed(1)}%)`;
        }
      })
      .join("\n");

    console.log(
      "CaptionStore: Generated transcript with",
      tokens.length,
      "tokens",
    );
    return transcript;
  },
}));
