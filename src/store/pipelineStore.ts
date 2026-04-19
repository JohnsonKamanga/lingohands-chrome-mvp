// Zustand// Pipeline Store - Zustand Store
// LingoHands MVP - Manages ML pipeline status, errors, and model download progress

import { create } from 'zustand';

export type PipelineStatus = 'idle' | 'loading' | 'running' | 'error';

interface PipelineState {
  status: PipelineStatus;
  errorMessage?: string;
  modelDownloadProgress: number;
  setStatus: (status: PipelineStatus) => void;
  setError: (error: string) => void;
  clearError: () => void;
  updateProgress: (progress: number) => void;
  resetPipeline: () => void;
}

export const usePipelineStore = create<PipelineState>((set, get) => ({
  status: 'idle',
  modelDownloadProgress: 0,
  
  setStatus: (status) => {
    const currentStatus = get().status;
    console.log(`PipelineStore: Status change ${currentStatus} -> ${status}`);
    
    set((state) => ({
      ...state,
      status,
      errorMessage: status === 'error' ? state.errorMessage : undefined,
    }));
  },
  
  setError: (errorMessage) => {
    console.error('PipelineStore: Setting error:', errorMessage);
    set((state) => ({
      ...state,
      status: 'error',
      errorMessage,
    }));
  },
  
  clearError: () => {
    console.log('PipelineStore: Clearing error, returning to idle');
    set((state) => ({
      ...state,
      status: 'idle',
      errorMessage: undefined,
    }));
  },
  
  updateProgress: (modelDownloadProgress) => {
    const clampedProgress = Math.max(0, Math.min(100, modelDownloadProgress));
    console.log(`PipelineStore: Update progress ${clampedProgress}%`);
    
    // Debounce non-critical progress updates using requestIdleCallback
    const updateProgress = () => {
      set((state) => ({
        ...state,
        modelDownloadProgress: clampedProgress,
      }));
    };

    // Use requestIdleCallback for non-critical updates
    if ('requestIdleCallback' in window) {
      requestIdleCallback(() => {
        updateProgress();
      }, { timeout: 50 });
    } else {
      // Fallback for browsers without support
      setTimeout(updateProgress, 0);
    }
  },
  
  resetPipeline: () => {
    console.log('PipelineStore: Resetting pipeline to idle state');
    set({
      status: 'idle',
      errorMessage: undefined,
      modelDownloadProgress: 0,
    });
  },
}));
