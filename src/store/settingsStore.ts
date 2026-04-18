// Zustand// Settings Store - Zustand Store with Chrome Storage Persistence
// LingoHands MVP - Manages user settings with chrome.storage.sync

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import '../types/chrome';

export interface Settings {
  // Recognition settings
  confidenceThreshold: number;           // Default: 0.82
  sttSource: 'mic' | 'system';        // Default: 'mic'
  
  // Caption display settings
  captionPosition: 'bottom' | 'top';     // Default: 'bottom'
  captionFontSize: number;                // Default: 16px
  
  // Avatar settings
  avatarMode: 'pip' | 'side' | 'hidden'; // Default: 'pip'
  avatarSkinTone: 1 | 2 | 3 | 4 | 5 | 6; // Default: 3
  
  // Animation settings
  emaAlpha: number;                      // Default: 0.35 (coord interpolator EMA)
  slerpSpeed: number;                    // Default: 12 (render interpolation speed)
  
  // TTS settings (for future implementation)
  ttsEnabled: boolean;                    // Default: false
  ttsVoice: string;                       // Default: system default
  ttsSpeed: number;                       // Default: 1.0
}

interface SettingsState extends Settings {
  updateSettings: (settings: Partial<Settings>) => void;
  resetSettings: () => void;
  loadSettings: () => Promise<void>;
  saveSettings: () => Promise<void>;
}

const defaultSettings: Settings = {
  confidenceThreshold: 0.82,
  captionPosition: 'bottom',
  captionFontSize: 16,
  avatarMode: 'pip',
  avatarSkinTone: 3,
  sttSource: 'mic',
  emaAlpha: 0.35,
  slerpSpeed: 12,
  ttsEnabled: false,
  ttsVoice: '',
  ttsSpeed: 1.0,
};

export const useSettingsStore = create<SettingsState>((set, get) => ({
  ...defaultSettings,
  
  updateSettings: (newSettings) => {
    console.log('SettingsStore: Updating settings:', newSettings);
    const updatedState = { ...get(), ...newSettings };
    set(updatedState);
    
    // Save to Chrome storage
    chrome.storage.sync.set({ 'lingohands-settings': updatedState });
  },
  
  resetSettings: () => {
    console.log('SettingsStore: Resetting to defaults');
    set(defaultSettings);
    chrome.storage.sync.set({ 'lingohands-settings': defaultSettings });
  },
  
  loadSettings: async () => {
    try {
      const result = await chrome.storage.sync.get(['lingohands-settings']);
      
      if (result['lingohands-settings']) {
        console.log('SettingsStore: Loaded settings from storage:', result['lingohands-settings']);
        set(result['lingohands-settings']);
      } else {
        console.log('SettingsStore: No stored settings, using defaults');
      }
    } catch (error) {
      console.error('SettingsStore: Failed to load settings:', error);
    }
  },
  
  saveSettings: async () => {
    try {
      const currentState = get();
      await chrome.storage.sync.set({ 'lingohands-settings': currentState });
      console.log('SettingsStore: Saved settings to storage:', currentState);
    } catch (error) {
      console.error('SettingsStore: Failed to save settings:', error);
    }
  },
}));

// Initialize settings on first load
const initializeSettings = async () => {
  const store = useSettingsStore.getState();
  await store.loadSettings();
};

// Auto-initialize when module loads
initializeSettings();
