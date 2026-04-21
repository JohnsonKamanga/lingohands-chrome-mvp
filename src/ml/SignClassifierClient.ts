// Sign Classifier Client for Python Bridge
// LingoHands MVP - Connects to Python server for sign prediction

import { LandmarkFrame, LandmarkPoint } from '../types/landmarks';

export interface ClassifierResult {
  sign: string;
  confidence: number;
}

export class SignClassifierClient {
  private ws: WebSocket | null = null;
  private url: string;
  private isConnected = false;
  private onResult: (result: ClassifierResult) => void;
  private onVoiceTrigger: (sign: string) => void;
  private reconnectTimeout: any = null;

  constructor(url: string = 'ws://127.0.0.1:65432', onResult: (result: ClassifierResult) => void, onVoiceTrigger: (sign: string) => void) {
    this.url = url;
    this.onResult = onResult;
    this.onVoiceTrigger = onVoiceTrigger;
    this.connect();
  }

  private connect(): void {
    console.log(`Python Bridge: Connecting to ${this.url}...`);
    try {
      this.ws = new WebSocket(this.url);

      this.ws.onopen = () => {
        console.log('Python Bridge: Connected successfully');
        this.isConnected = true;
        if (this.reconnectTimeout) {
          clearTimeout(this.reconnectTimeout);
          this.reconnectTimeout = null;
        }
      };

      this.ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          
          if (data.type === 'prediction') {
            this.onResult({
              sign: data.sign,
              confidence: data.confidence
            });
          } else if (data.type === 'trigger') {
            // Voice trigger forwarded from Python
            console.log(`Python Bridge: Received voice trigger: ${data.word}`);
            this.onVoiceTrigger(data.word);
          }
        } catch (e) {
          console.error('Python Bridge: Failed to parse message:', e);
        }
      };

      this.ws.onclose = () => {
        if (this.isConnected) {
          console.warn('Python Bridge: Connection lost');
        }
        this.isConnected = false;
        this.scheduleReconnect();
      };

      this.ws.onerror = (error) => {
        console.error('Python Bridge: WebSocket error:', error);
      };
    } catch (e) {
      console.error('Python Bridge: Connection failed:', e);
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimeout) return;
    this.reconnectTimeout = setTimeout(() => {
      this.reconnectTimeout = null;
      this.connect();
    }, 3000);
  }

  public predict(frame: LandmarkFrame): void {
    if (!this.isConnected || !this.ws || this.ws.readyState !== WebSocket.OPEN) return;

    const features = this.extractFeatures(frame);
    this.predictFeatures(features);
  }

  /**
   * Directly send pre-computed features to Python Bridge
   */
  public predictFeatures(features: number[] | Float32Array): void {
    if (!this.isConnected || !this.ws || this.ws.readyState !== WebSocket.OPEN) return;

    if (features.length === 174) {
      this.ws.send(JSON.stringify({
        type: 'predict',
        features: Array.from(features)
      }));
    }
  }

  /**
   * Extract 174 features matching sign_bridge.py
   * 1. Pose (11..22): 12 * 4 = 48
   * 2. Left Hand: 21 * 3 = 63
   * 3. Right Hand: 21 * 3 = 63
   */
  private extractFeatures(frame: LandmarkFrame): number[] {
    const features: number[] = [];

    // 1. Pose (11-22)
    if (frame.pose && frame.pose.length >= 23) {
      for (let i = 11; i <= 22; i++) {
        const lm = frame.pose[i];
        features.push(lm.x, lm.y, lm.z, lm.visibility ?? 1.0);
      }
    } else {
      for (let i = 0; i < 48; i++) features.push(0.0);
    }

    // 2. Left Hand
    if (frame.leftHand && frame.leftHand.length === 21) {
      for (const lm of frame.leftHand) {
        features.push(lm.x, lm.y, lm.z);
      }
    } else {
      for (let i = 0; i < 63; i++) features.push(0.0);
    }

    // 3. Right Hand
    if (frame.rightHand && frame.rightHand.length === 21) {
      for (const lm of frame.rightHand) {
        features.push(lm.x, lm.y, lm.z);
      }
    } else {
      for (let i = 0; i < 63; i++) features.push(0.0);
    }

    return features;
  }

  public dispose(): void {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
    }
  }
}
