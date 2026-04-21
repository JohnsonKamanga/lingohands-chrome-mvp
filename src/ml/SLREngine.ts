import { LandmarkFrame } from '../types/landmarks';

export interface SignToken {
  gloss: string;
  confidence: number;
  timestampMs: number;
}

export class SLREngine {
  private ws: WebSocket | null = null;
  private isInitialized = false;
  private lastToken: SignToken | null = null;
  private lastSentTime = 0;

  async init(): Promise<void> {
    if (this.isInitialized) return;

    return new Promise((resolve, reject) => {
      console.log('SLREngine: Connecting to Python WebSocket (ws://127.0.0.1:65432)...');
      this.ws = new WebSocket('ws://127.0.0.1:65432');
      
      this.ws.onopen = () => {
        console.log('SLREngine: Connected to Python ML Server');
        this.isInitialized = true;
        resolve();
      };
      
      this.ws.onerror = (e) => {
        console.error('SLREngine: WebSocket connection failed. Is the Python server running?', e);
        reject(e);
      };
      
      this.ws.onclose = () => {
        console.log('SLREngine: WebSocket disconnected');
        this.isInitialized = false;
      };
    });
  }

  private extractKeypoints(frame: LandmarkFrame): number[] {
    const features: number[] = [];
    
    // 1. Pose (Indices 11 to 22: Shoulders, elbows, wrists, hands) -> 12 points * 4 = 48
    // Note: The structure of LandmarkFrame doesn't map perfectly to MediaPipe Tasks output
    // but assuming pose contains those 12 points, we map them here.
    if (frame.pose && frame.pose.length >= 23) {
        for (let i = 11; i < 23; i++) {
            const lm = frame.pose[i];
            features.push(lm.x, lm.y, lm.z, lm.visibility || 0);
        }
    } else {
        for (let i = 0; i < 48; i++) features.push(0.0);
    }
    
    // 2. Left Hand (21 points * 3 = 63)
    if (frame.leftHand && frame.leftHand.length === 21) {
        for (const lm of frame.leftHand) {
            features.push(lm.x, lm.y, lm.z);
        }
    } else {
        for (let i = 0; i < 63; i++) features.push(0.0);
    }
    
    // 3. Right Hand (21 points * 3 = 63)
    if (frame.rightHand && frame.rightHand.length === 21) {
        for (const lm of frame.rightHand) {
            features.push(lm.x, lm.y, lm.z);
        }
    } else {
        for (let i = 0; i < 63; i++) features.push(0.0);
    }
    
    return features; // Exactly 174
  }

  async push(frame: LandmarkFrame): Promise<SignToken | null> {
    if (!this.isInitialized || !this.ws || this.ws.readyState !== WebSocket.OPEN) {
      return null;
    }

    // Limit transmission rate to ~5 FPS to avoid flooding Python server
    const now = performance.now();
    if (now - this.lastSentTime < 200) {
      return null;
    }

    // Only process if body or hands are visible
    if (!frame.pose && !frame.leftHand && !frame.rightHand) {
      return null;
    }

    const features = this.extractKeypoints(frame);
    if (features.length === 174) {
      this.lastSentTime = now;
      
      // Wait for WS response wrapping it in a Promise
      return new Promise<SignToken | null>((resolve) => {
        const handler = (event: MessageEvent) => {
          this.ws?.removeEventListener('message', handler);
          try {
            const data = JSON.parse(event.data);
            if (data.type === 'prediction' && data.sign !== 'idle') {
                
                // Simple deduplication block
                if (this.lastToken && this.lastToken.gloss === data.sign && (frame.timestampMs - this.lastToken.timestampMs < 1500)) {
                    resolve(null);
                    return;
                }

                const token: SignToken = {
                    gloss: data.sign,
                    confidence: data.confidence,
                    timestampMs: frame.timestampMs
                };
                this.lastToken = token;
                resolve(token);
            } else {
                resolve(null);
            }
          } catch {
             resolve(null);
          }
        };
        
        this.ws?.addEventListener('message', handler);
        this.ws?.send(JSON.stringify({ type: 'predict', features }));
        
        // Timeout
        setTimeout(() => {
            this.ws?.removeEventListener('message', handler);
            resolve(null);
        }, 500);
      });
    }
    return null;
  }

  clear(): void {
    this.lastToken = null;
  }

  getBufferStats(): any { return {}; }
  getStats(): any { return { isInitialized: this.isInitialized }; }

  dispose(): void {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.isInitialized = false;
  }
}
