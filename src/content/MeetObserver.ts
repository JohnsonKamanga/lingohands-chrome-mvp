// Google Meet DOM Observer
// LingoHands MVP - Resilient remote video tile detection

import selectorsData from "./selectors.json";

export interface MeetSelectors {
  version: string;
  lastUpdated: string;
  selectors: {
    localTile: string[];
    remoteTile: string[];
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

  public async start(onTileReady: TileReadyCallback): Promise<void> {
    if (this.isRunning) {
      console.warn("MeetObserver: Already running");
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
      attributeFilter: ["data-participant-id", "data-self-name", "jsname"],
    });

    this.checkInterval = window.setInterval(() => {
      this.checkForRemoteVideo();
    }, 500);

    this.checkForRemoteVideo();
    console.log("MeetObserver: Started capturing remote video tiles");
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
      if (mutation.type === "childList") {
        mutation.addedNodes.forEach((node) => {
          if (node instanceof HTMLElement) this.checkNodeForRemoteVideo(node);
        });
      }
    }
  }

  private isLocalTileElement(element: HTMLElement): boolean {
    const all = [
      ...this.selectors.selectors.localTile,
      ...this.selectors.fallback.classBased,
    ];
    return all.some((s) => element.matches(s));
  }

  private checkNodeForRemoteVideo(node: HTMLElement): void {
    if (this.isLocalTileElement(node)) {
      return; // Ignore local video additions
    }

    // Check if the node itself is a video
    if (node.tagName === "VIDEO" && node instanceof HTMLVideoElement) {
      if (!this.isInsideLocalTile(node)) {
        this.checkTileForVideo(node.parentElement || node);
      }
      return;
    }

    // Otherwise, hunt inside the node
    this.selectors.selectors.videoElement.forEach((s) => {
      node.querySelectorAll(s).forEach((video) => {
        if (
          video instanceof HTMLVideoElement &&
          !this.isInsideLocalTile(video)
        ) {
          this.checkTileForVideo(video.parentElement || video);
        }
      });
    });
  }

  private isInsideLocalTile(element: HTMLElement): boolean {
    const all = [
      ...this.selectors.selectors.localTile,
      ...this.selectors.fallback.classBased,
    ];
    return all.some((s) => element.closest(s) !== null);
  }

  private checkTileForVideo(tile: HTMLElement): void {
    if (!this.onTileReady) return;

    // Check if tile itself is video
    if (tile.tagName === "VIDEO" && tile instanceof HTMLVideoElement) {
      if (this.isValidVideoElement(tile)) {
        this.handleVideoFound(tile);
        return;
      }
    }

    for (const selector of this.selectors.selectors.videoElement) {
      const video = tile.querySelector(selector) as HTMLVideoElement;
      if (
        video &&
        this.isValidVideoElement(video) &&
        !this.isInsideLocalTile(video)
      ) {
        this.handleVideoFound(video);
        return;
      }
    }
  }

  private isValidVideoElement(video: HTMLVideoElement): boolean {
    if (video.dataset.lhAttached === "1") return false;
    if (!video.src && !video.srcObject && !video.currentSrc) return false;
    if (video.videoWidth === 0 || video.videoHeight === 0) return false;
    if (this.lastVideoElement.has(video)) return false;
    return true;
  }

  private handleVideoFound(video: HTMLVideoElement): void {
    if (!this.onTileReady) return;
    video.dataset.lhAttached = "1";
    this.lastVideoElement.set(video, true);
    console.log("MeetObserver: Found REMOTE video feed", video);
    try {
      this.onTileReady(video);
    } catch (e) {
      console.error("MeetObserver: Callback error", e);
    }
  }

  private checkForRemoteVideo(): void {
    if (!this.isRunning) return;

    if (!this.lastVideoElement.has(null as any)) {
      const activeVideo = Array.from(document.querySelectorAll("video")).find(
        (v) =>
          v.videoWidth > 0 && v.readyState >= 2 && !this.isInsideLocalTile(v),
      );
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
