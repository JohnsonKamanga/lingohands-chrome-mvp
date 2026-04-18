// Zustand Settings Store
// Placeholder for LingoHands MVP build system

import { create } from 'zustand';

interface SettingsState {
  confidenceThreshold: number;
  captionPosition: 'bottom' | 'top';
  captionFontSize: number;
  avatarMode: 'pip' | 'side' | 'hidden';
  updateSettings: (settings: Partial<SettingsState>) => void;
}

export const useSettingsStore = create<SettingsState>((set) => ({
  confidenceThreshold: 0.82,
  captionPosition: 'bottom',
  captionFontSize: 16,
  avatarMode: 'pip',
  updateSettings: (settings) => set((state) => ({ ...state, ...settings })),
}));
