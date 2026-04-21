// useWorkerMessage Hook
// LingoHands MVP - Typed wrapper around chrome.runtime.sendMessage for service worker communication

import { useState, useCallback, useRef } from 'react';
import { usePipelineStore } from '../../../store/pipelineStore';

// Message types for service worker communication
export type ServiceWorkerMessageType = 
  | 'GET_STATUS'
  | 'START_ML'
  | 'STOP_ML'
  | 'GET_SETTINGS'
  | 'UPDATE_SETTINGS'
  | 'CLEAR_CAPTIONS'
  | 'DOWNLOAD_TRANSCRIPT'
  | 'TAB_ACTIVATED';

export interface ServiceWorkerMessage<T = any> {
  type: ServiceWorkerMessageType;
  payload?: T;
  timestamp?: number;
}

export interface ServiceWorkerResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  timestamp?: number;
}

export interface UseWorkerMessageOptions {
  timeout?: number;
  retries?: number;
}

export const useWorkerMessage = (options: UseWorkerMessageOptions = {}) => {
  const { timeout = 5000, retries = 2 } = options;
  
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastResponse, setLastResponse] = useState<ServiceWorkerResponse | null>(null);
  
  // Track active requests to prevent duplicates
  const activeRequests = useRef<Map<string, AbortController>>(new Map());

  const sendMessage = useCallback(async <T = any>(
    message: ServiceWorkerMessage<T>
  ): Promise<ServiceWorkerResponse> => {
        
    // Cancel any existing request of the same type
    const existingController = activeRequests.current.get(message.type);
    if (existingController) {
      existingController.abort();
    }
    
    // Create new abort controller for this request
    const controller = new AbortController();
    activeRequests.current.set(message.type, controller);
    
    setIsLoading(true);
    setError(null);

    try {
      const messageWithTimestamp = {
        ...message,
        timestamp: performance.now(),
      };

      // Add timeout
      const timeoutPromise = new Promise<never>((_, reject) => {
        setTimeout(() => reject(new Error('Request timeout')), timeout);
      });

      // Send message with timeout
      const response = await Promise.race([
        chrome.runtime.sendMessage(messageWithTimestamp),
        timeoutPromise,
      ]);

      const typedResponse = response as ServiceWorkerResponse;
      
      // Validate response structure
      if (typeof typedResponse !== 'object' || typedResponse === null) {
        throw new Error('Invalid response format from service worker');
      }

      if (!typedResponse.success && typedResponse.error) {
        throw new Error(typedResponse.error);
      }

      setLastResponse(typedResponse);

      // Sync with global pipeline store if status info is present
      if (typedResponse.success && typedResponse.data) {
        const pipelineStore = usePipelineStore.getState();
        const data = typedResponse.data;
        if (data.status) {
          pipelineStore.setStatus(data.status);
        }
        if (typeof data.progress === 'number') {
          pipelineStore.updateProgress(data.progress);
        }
        if (data.errorMessage !== undefined) {
          if (data.errorMessage) pipelineStore.setError(data.errorMessage);
          else pipelineStore.clearError();
        }
      }

      return typedResponse;
      
    } catch (err) {
      let errorMessage = 'Unknown error occurred';
      
      if (err instanceof Error) {
        if (err.message === 'Request timeout') {
          errorMessage = `Service worker request timed out after ${timeout}ms`;
        } else if (err.message.includes('Extension context invalidated')) {
          errorMessage = 'Extension context invalidated. Please reload the extension.';
        } else if (err.message.includes('Could not establish connection')) {
          errorMessage = 'Unable to connect to service worker. Please check if the extension is properly loaded.';
        } else {
          errorMessage = err.message;
        }
      }
      
      setError(errorMessage);
      
      // Return error response
      return {
        success: false,
        error: errorMessage,
        timestamp: performance.now(),
      };
      
    } finally {
      setIsLoading(false);
      activeRequests.current.delete(message.type);
    }
  }, [timeout]);

  const sendMessageWithRetry = useCallback(async <T = any>(
    message: ServiceWorkerMessage<T>,
    attempt: number = 0
  ): Promise<ServiceWorkerResponse> => {
    try {
      return await sendMessage<T>(message);
    } catch (err) {
      if (attempt < retries) {
        console.warn(`Service worker request failed, retrying (${attempt + 1}/${retries}):`, err);
        // Add exponential backoff
        await new Promise(resolve => setTimeout(resolve, Math.pow(2, attempt) * 1000));
        return sendMessageWithRetry<T>(message, attempt + 1);
      }
      throw err;
    }
  }, [sendMessage, retries]);

  // Convenience methods for common message types
  const getStatus = useCallback(() => 
    sendMessageWithRetry({ type: 'GET_STATUS' }), 
    [sendMessageWithRetry]
  );

  const startML = useCallback(() => 
    sendMessageWithRetry({ type: 'START_ML' }), 
    [sendMessageWithRetry]
  );

  const stopML = useCallback(() => 
    sendMessageWithRetry({ type: 'STOP_ML' }), 
    [sendMessageWithRetry]
  );

  const getSettings = useCallback(() => 
    sendMessageWithRetry({ type: 'GET_SETTINGS' }), 
    [sendMessageWithRetry]
  );

  const updateSettings = useCallback((settings: any) => 
    sendMessageWithRetry({ type: 'UPDATE_SETTINGS', payload: settings }), 
    [sendMessageWithRetry]
  );

  const clearCaptions = useCallback(() => 
    sendMessageWithRetry({ type: 'CLEAR_CAPTIONS' }), 
    [sendMessageWithRetry]
  );

  const downloadTranscript = useCallback(() => 
    sendMessageWithRetry({ type: 'DOWNLOAD_TRANSCRIPT' }), 
    [sendMessageWithRetry]
  );

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  // Cleanup on unmount
  const cleanup = useCallback(() => {
    activeRequests.current.forEach(controller => {
      controller.abort();
    });
    activeRequests.current.clear();
  }, []);

  return {
    sendMessage,
    sendMessageWithRetry,
    getStatus,
    startML,
    stopML,
    getSettings,
    updateSettings,
    clearCaptions,
    downloadTranscript,
    isLoading,
    error,
    lastResponse,
    clearError,
    cleanup,
  };
};
