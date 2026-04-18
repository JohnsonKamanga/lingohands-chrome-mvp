// Zustand Pipeline Store
// Placeholder for LingoHands MVP build system

import { create } from 'zustand';

interface PipelineState {
  status: 'idle' | 'loading' | 'running' | 'error';
  errorMessage?: string;
  progress: number;
  setStatus: (status: PipelineState['status']) => void;
  setError: (message: string) => void;
  setProgress: (progress: number) => void;
}

export const usePipelineStore = create<PipelineState>((set) => ({
  status: 'idle',
  progress: 0,
  setStatus: (status) => set({ status }),
  setError: (errorMessage) => set({ status: 'error', errorMessage }),
  setProgress: (progress) => set({ progress }),
}));
