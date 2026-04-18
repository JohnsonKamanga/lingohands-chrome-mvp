// Content Script - Central Hub
// LingoHands MVP - Coordinates between Meet, ML Worker, UI overlays, and Avatar Worker

import { MeetObserver } from './MeetObserver';
import { FrameCapturer } from './FrameCapturer';
import { AudioCapturer } from './AudioCapturer';
import React from 'react';
import { createRoot } from 'react-dom/client';
import { CaptionMount } from '@/ui/overlay/CaptionMount';


class ContentScriptHub {
  private meetObserver: MeetObserver;
  private frameCapturer: FrameCapturer;
  private audioCapturer: AudioCapturer;
  private mlWorker!: SharedWorker;
  private avatarWorker: Worker | null = null;
  private captionRoot: any = null;
  private isMLRunning = false;
  private shadowHost: HTMLElement | null = null;

  constructor() {
    console.log('LingoHands Content Script: Initializing hub');
    
    // Initialize components
    this.meetObserver = new MeetObserver();
    this.frameCapturer = new FrameCapturer({ targetFPS: 30 });
    this.audioCapturer = new AudioCapturer({ 
      sampleRate: 16000, 
      channelCount: 1, 
      bufferSize: 4096 
    });
    
    // Initialize ML Worker
    this.initializeMLWorker();
    
    // Initialize Avatar Worker stub
    this.initializeAvatarWorker();
    
    // Set up message routing
    this.setupMessageRouting();
    
    // Start Meet observation
    this.startMeetObservation();
  }

  private initializeMLWorker(): void {
    try {
      this.mlWorker = new SharedWorker(
        new URL('../workers/ml.worker.ts', import.meta.url),
        { type: 'module' }
      );
      
      this.mlWorker.port.onmessage = (event: MessageEvent) => {
        this.handleMLWorkerMessage(event.data);
      };
      
      this.mlWorker.port.start();
      console.log('Content Script: ML Worker initialized');
    } catch (error) {
      console.error('Content Script: Failed to initialize ML Worker:', error);
    }
  }

  private initializeAvatarWorker(): void {
    try {
      console.log('Content Script: Avatar Worker stub initialized');
    } catch (error) {
      console.error('Content Script: Failed to initialize Avatar Worker stub:', error);
    }
  }

  private setupMessageRouting(): void {
    chrome.runtime.onMessage.addListener((message: any, _sender, sendResponse) => {
      this.handleBackgroundMessage(message);
      sendResponse({ success: true });
    });

    this.mlWorker.port.onmessage = (event: MessageEvent) => {
      this.handleMLWorkerMessage(event.data);
    };
  }

  private startMeetObservation(): void {
    this.meetObserver.start((video: HTMLVideoElement) => {
      this.handleVideoTileReady(video);
    });
  }

  private handleVideoTileReady(video: HTMLVideoElement): void {
    console.log('Content Script: Video tile ready, starting capture');
    
    this.frameCapturer.setVideoElement(video);
    this.audioCapturer.setMLWorkerPort(this.mlWorker.port);
    this.frameCapturer.setMLWorkerPort(this.mlWorker.port);
    
    this.startCapture();
    this.initializeCaptionOverlay();
  }

  private startCapture(): void {
    if (this.isMLRunning) {
      this.frameCapturer.start();
      this.audioCapturer.start().catch(error => {
        console.error('Content Script: Failed to start audio capture:', error);
      });
    } else {
      console.log('Content Script: ML not running, capture paused');
    }
  }

  private stopCapture(): void {
    this.frameCapturer.stop();
    this.audioCapturer.stop();
    console.log('Content Script: Capture stopped');
  }

  private initializeCaptionOverlay(): void {
    this.shadowHost = document.createElement('div');
    this.shadowHost.id = 'lingohands-caption-host';
    
    const shadowRoot = this.shadowHost.attachShadow({ mode: 'open' });
    const container = document.createElement('div');
    container.id = 'lingohands-caption-container';
    
    const style = document.createElement('style');
    style.textContent = `
      :host { position: fixed; top: 0; left: 0; width: 100%; height: 100%; pointer-events: none; z-index: 2147483647; }
      #lingohands-caption-container { position: absolute; bottom: 20px; left: 20px; background: rgba(0,0,0,0.8); color: white; padding: 10px; border-radius: 5px; font-family: Arial; font-size: 14px; max-width: 300px; }
    `;
    
    shadowRoot.appendChild(style);
    shadowRoot.appendChild(container);
    
    this.captionRoot = createRoot(container);
    this.captionRoot.render(React.createElement(CaptionMount));
    document.body.appendChild(this.shadowHost);
    
    console.log('Content Script: Caption overlay initialized');
  }

  private handleMLWorkerMessage(data: any): void {
    console.log('Content Script: Received from ML Worker:', data.type);
    
    switch (data.type) {
      case 'SIGN_TOKEN':
        this.forwardToCaptionStore('SIGN_TOKEN', data.payload);
        break;
      case 'WORD_TOKEN':
        this.forwardToCaptionStore('WORD_TOKEN', data.payload);
        break;
      case 'LANDMARK':
        this.forwardToAvatarWorker('LANDMARK', data.payload);
        break;
      case 'ML_ERROR':
        this.logMLError(data.payload);
        break;
    }
  }

  private handleBackgroundMessage(message: any): void {
    console.log('Content Script: Received from background:', message.type);
    
    switch (message.type) {
      case 'ML_START':
        this.startMLProcessing();
        break;
      case 'ML_STOP':
        this.stopMLProcessing();
        break;
      case 'TAB_ACTIVATED':
        this.handleTabActivation(message.payload);
        break;
    }
  }

  private startMLProcessing(): void {
    if (this.isMLRunning) return;
    
    this.isMLRunning = true;
    this.startCapture();
    
    this.mlWorker.port.postMessage({
      type: 'ML_START',
      timestamp: performance.now()
    });
    
    console.log('Content Script: ML processing started');
  }

  private stopMLProcessing(): void {
    if (!this.isMLRunning) return;
    
    this.isMLRunning = false;
    this.stopCapture();
    
    this.mlWorker.port.postMessage({
      type: 'ML_STOP',
      timestamp: performance.now()
    });
    
    console.log('Content Script: ML processing stopped');
  }

  private forwardToCaptionStore(type: string, payload: any): void {
    console.log(`Content Script: Forwarding ${type} to caption store:`, payload);
    if (type === 'SIGN_TOKEN') {
      console.log('SIGN_TOKEN:', payload);
    } else if (type === 'WORD_TOKEN') {
      console.log('WORD_TOKEN:', payload);
    }
  }

  private forwardToAvatarWorker(type: string, payload: any): void {
    if (this.avatarWorker) {
      this.avatarWorker.postMessage({
        type: type,
        payload: payload
      });
    }
  }

  private logMLError(error: any): void {
    console.error('Content Script: ML Error:', error);
  }

  private handleTabActivation(payload: any): void {
    console.log('Content Script: Tab activated:', payload);
    
    if (payload.isActive && payload.url?.includes('meet.google.com')) {
      if (this.isMLRunning) {
        this.stopMLProcessing();
        setTimeout(() => this.startMLProcessing(), 100);
      }
    }
  }

  public dispose(): void {
    console.log('Content Script: Disposing hub');
    
    this.meetObserver.stop();
    this.frameCapturer.dispose();
    this.audioCapturer.dispose();
    this.mlWorker.port.close();
    
    if (this.avatarWorker) {
      this.avatarWorker.terminate();
    }
    
    if (this.captionRoot) {
      this.captionRoot.unmount();
    }
    
    if (this.shadowHost) {
      this.shadowHost.remove();
    }
    
    console.log('Content Script: Hub disposed');
  }
}

const contentHub = new ContentScriptHub();
window.addEventListener('beforeunload', () => {
  contentHub.dispose();
});

(global as any).lingohandsContentHub = contentHub;
