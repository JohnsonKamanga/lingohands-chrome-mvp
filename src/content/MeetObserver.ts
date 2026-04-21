// Google Meet DOM Observer
// LingoHands MVP - Resilient local video tile detection

import selectorsData from './selectors.json';

export interface MeetSelectors {
  version: string;
  lastUpdated: string;
  selectors: {
    localTile: string[];
    videoElement: string[];
    tileContainer: string[];
  };
  fallback: {
    classBased: string[];
    attributeBased: string[];
  };
}

export interface TileReadyCallback {
  (video: HTMLVideoElement): void;
}

export class MeetObserver {
  private observer: MutationObserver | null = null;
  private onTileReady: TileReadyCallback | null = null;
  private selectors: MeetSelectors = selectorsData as MeetSelectors;
  private isRunning = false;
  private checkInterval: number | null = null;
  private lastVideoElement: WeakMap<HTMLVideoElement, boolean> = new WeakMap();

  constructor() {}

  private loadSelectors(): void {}

  public async start(onTileReady: TileReadyCallback): Promise<void> {
    if (this.isRunning) {
      console.warn('MeetObserver: Already running');
      return;
    }

    this.onTileReady = onTileReady;
    this.isRunning = true;

    this.observer = new MutationObserver((mutations) => {
      this.handleMutations(mutations);
    });

    this.observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['data-self-name', 'data-requested-participant-id', 'data-self-id']
    });

    this.checkInterval = window.setInterval(() => {
      this.checkForLocalVideo();
    }, 500);

    this.checkForLocalVideo();
    console.log('MeetObserver: Started');
  }

  public stop(): void {
    if (!this.isRunning) return;
    this.isRunning = false;
    this.onTileReady = null;
    if (this.observer) {
      this.observer.disconnect();
      this.observer = null;
    }
    if (this.checkInterval) {
      clearInterval(this.checkInterval);
      this.checkInterval = null;
    }
  }

  private handleMutations(mutations: MutationRecord[]): void {
    for (const mutation of mutations) {
      if (mutation.type === 'attributes' && mutation.target instanceof HTMLElement) {
        if (this.isLocalTileElement(mutation.target)) {
          this.checkTileForVideo(mutation.target);
        }
      }
      if (mutation.type === 'childList') {
        mutation.addedNodes.forEach(node => {
          if (node instanceof HTMLElement) this.checkNodeForLocalVideo(node);
        });
      }
    }
  }

  private isLocalTileElement(element: HTMLElement): boolean {
    const all = [...this.selectors.selectors.localTile, ...this.selectors.fallback.classBased];
    return all.some(s => element.matches(s));
  }

  private checkNodeForLocalVideo(node: HTMLElement): void {
    if (this.isLocalTileElement(node)) {
      this.checkTileForVideo(node);
      return;
    }
    this.selectors.selectors.localTile.forEach(s => {
      node.querySelectorAll(s).forEach(tile => {
        if (tile instanceof HTMLElement) this.checkTileForVideo(tile);
      });
    });
  }

  private checkTileForVideo(tile: HTMLElement): void {
    if (!this.onTileReady) return;
    for (const selector of this.selectors.selectors.videoElement) {
      const video = tile.querySelector(selector) as HTMLVideoElement;
      if (video && this.isValidVideoElement(video)) {
        this.handleVideoFound(video);
        return;
      }
    }
  }

  private isValidVideoElement(video: HTMLVideoElement): boolean {
    if (video.dataset.lhAttached === '1') return false;
    if (!video.src && !video.srcObject && !video.currentSrc) return false;
    if (video.videoWidth === 0 || video.videoHeight === 0) return false;
    if (this.lastVideoElement.has(video)) return false;
    return true;
  }

  private handleVideoFound(video: HTMLVideoElement): void {
    if (!this.onTileReady) return;
    video.dataset.lhAttached = '1';
    this.lastVideoElement.set(video, true);
    console.log('MeetObserver: Found video', video);
    try {
      this.onTileReady(video);
    } catch (e) {
      console.error('MeetObserver: Callback error', e);
    }
  }

  private checkForLocalVideo(): void {
    if (!this.isRunning) return;
    const all = [...this.selectors.selectors.localTile, ...this.selectors.fallback.classBased];
    all.forEach(s => {
      document.querySelectorAll(s).forEach(tile => {
        if (tile instanceof HTMLElement) this.checkTileForVideo(tile);
      });
    });

    if (!this.lastVideoElement.has(null as any)) {
      const activeVideo = Array.from(document.querySelectorAll('video'))
        .find(v => v.videoWidth > 0 && v.readyState >= 2);
      if (activeVideo && this.isValidVideoElement(activeVideo)) {
        this.handleVideoFound(activeVideo);
      }
    }
  }

  public handleTileUnmounted(video: HTMLVideoElement): void {
    delete video.dataset.lhAttached;
    this.lastVideoElement.delete(video);
  }
}
