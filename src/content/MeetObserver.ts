// Google Meet DOM Observer
// LingoHands MVP - Resilient local video tile detection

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
  private selectors: MeetSelectors | null = null;
  private isRunning = false;
  private checkInterval: number | null = null;
  private lastVideoElement: WeakMap<HTMLVideoElement, boolean> = new WeakMap();

  constructor() {
    this.loadSelectors();
  }

  /**
   * Load selectors from the JSON file or use fallbacks
   */
  private async loadSelectors(): Promise<void> {
    try {
      // Try to load from the bundled selectors.json first
      const response = await fetch(chrome.runtime.getURL('src/content/selectors.json'));
      if (response.ok) {
        this.selectors = await response.json();
        console.log('MeetObserver: Loaded selectors from JSON', this.selectors);
      } else {
        throw new Error('Selectors JSON not found');
      }
    } catch (error) {
      console.warn('MeetObserver: Failed to load selectors, using fallbacks', error);
      // Fallback selectors hardcoded for resilience
      this.selectors = {
        version: 'fallback-1.0.0',
        lastUpdated: new Date().toISOString(),
        selectors: {
          localTile: [
            '[data-self-name]',
            '[data-requested-participant-id="local"]',
            '[data-self-id]'
          ],
          videoElement: [
            'video',
            'video[data-stream]'
          ],
          tileContainer: [
            '[data-self-name] div',
            '[data-requested-participant-id="local"] div'
          ]
        },
        fallback: {
          classBased: [
            '.local-video',
            '.self-video'
          ],
          attributeBased: [
            '[data-is-local="true"]',
            '[data-self="true"]'
          ]
        }
      };
    }
  }

  /**
   * Start observing the DOM for local video tile changes
   */
  public async start(onTileReady: TileReadyCallback): Promise<void> {
    if (this.isRunning) {
      console.warn('MeetObserver: Already running');
      return;
    }

    await this.loadSelectors();
    this.onTileReady = onTileReady;
    this.isRunning = true;

    // Set up MutationObserver for DOM changes
    this.observer = new MutationObserver((mutations) => {
      this.handleMutations(mutations);
    });

    // Start observing the entire document body
    this.observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['data-self-name', 'data-requested-participant-id', 'data-self-id']
    });

    // Also set up periodic checking as fallback
    this.checkInterval = window.setInterval(() => {
      this.checkForLocalVideo();
    }, 500);

    // Initial check
    this.checkForLocalVideo();

    console.log('MeetObserver: Started observing for local video tile');
  }

  /**
   * Stop observing and clean up resources
   */
  public stop(): void {
    if (!this.isRunning) {
      return;
    }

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

    console.log('MeetObserver: Stopped observing');
  }

  /**
   * Handle DOM mutations
   */
  private handleMutations(mutations: MutationRecord[]): void {
    for (const mutation of mutations) {
      // Check if any relevant attributes changed
      if (mutation.type === 'attributes' && mutation.target instanceof HTMLElement) {
        const target = mutation.target as HTMLElement;
        if (this.isLocalTileElement(target)) {
          this.checkTileForVideo(target);
        }
      }

      // Check added nodes for video elements
      if (mutation.type === 'childList' && mutation.addedNodes.length > 0) {
        for (const node of mutation.addedNodes) {
          if (node instanceof HTMLElement) {
            this.checkNodeForLocalVideo(node);
          }
        }
      }
    }
  }

  /**
   * Check if an element is a local tile container
   */
  private isLocalTileElement(element: HTMLElement): boolean {
    if (!this.selectors) return false;

    // Check primary selectors
    for (const selector of this.selectors.selectors.localTile) {
      if (element.matches(selector)) {
        return true;
      }
    }

    // Check fallback selectors
    for (const selector of this.selectors.fallback.classBased) {
      if (element.matches(selector)) {
        return true;
      }
    }

    for (const selector of this.selectors.fallback.attributeBased) {
      if (element.matches(selector)) {
        return true;
      }
    }

    return false;
  }

  /**
   * Check a node and its children for local video
   */
  private checkNodeForLocalVideo(node: HTMLElement): void {
    // Check if the node itself is a local tile
    if (this.isLocalTileElement(node)) {
      this.checkTileForVideo(node);
      return;
    }

    // Check if the node contains a local tile
    if (this.selectors) {
      for (const selector of this.selectors.selectors.localTile) {
        const tiles = node.querySelectorAll(selector);
        for (const tile of tiles) {
          if (tile instanceof HTMLElement) {
            this.checkTileForVideo(tile);
          }
        }
      }
    }
  }

  /**
   * Check a tile container for video elements
   */
  private checkTileForVideo(tile: HTMLElement): void {
    if (!this.selectors || !this.onTileReady) return;

    // Try primary video selectors
    for (const selector of this.selectors.selectors.videoElement) {
      const video = tile.querySelector(selector) as HTMLVideoElement;
      if (video && this.isValidVideoElement(video)) {
        this.handleVideoFound(video);
        return;
      }
    }

    // Fallback: look for any video element within the tile
    const allVideos = tile.querySelectorAll('video');
    for (const video of allVideos) {
      if (video instanceof HTMLVideoElement && this.isValidVideoElement(video)) {
        this.handleVideoFound(video);
        return;
      }
    }
  }

  /**
   * Validate that a video element is suitable for capture
   */
  private isValidVideoElement(video: HTMLVideoElement): boolean {
    // Check if already attached
    if (video.dataset.lhAttached === '1') {
      return false;
    }

    // Check if video has actual media
    if (!video.src && !video.srcObject && !video.currentSrc) {
      return false;
    }

    // Check video dimensions (should have some size)
    if (video.videoWidth === 0 || video.videoHeight === 0) {
      return false;
    }

    // Check if we've already processed this video
    if (this.lastVideoElement.has(video)) {
      return false;
    }

    return true;
  }

  /**
   * Handle when a valid video element is found
   */
  private handleVideoFound(video: HTMLVideoElement): void {
    if (!this.onTileReady) return;

    // Mark as attached to prevent duplicate processing
    video.dataset.lhAttached = '1';
    this.lastVideoElement.set(video, true);

    console.log('MeetObserver: Found local video element', video);
    
    // Call the callback with the video element
    try {
      this.onTileReady(video);
    } catch (error) {
      console.error('MeetObserver: Error in onTileReady callback', error);
    }
  }

  /**
   * Periodic check for local video (fallback mechanism)
   */
  private checkForLocalVideo(): void {
    if (!this.isRunning || !this.selectors) return;

    // Check all possible local tile selectors
    const allSelectors = [
      ...this.selectors.selectors.localTile,
      ...this.selectors.fallback.classBased,
      ...this.selectors.fallback.attributeBased
    ];

    for (const selector of allSelectors) {
      const tiles = document.querySelectorAll(selector);
      for (const tile of tiles) {
        if (tile instanceof HTMLElement) {
          this.checkTileForVideo(tile);
        }
      }
    }
  }

  /**
   * Handle tile unmounting/remounting during UI navigation
   */
  public handleTileUnmounted(video: HTMLVideoElement): void {
    // Clear the attachment flag when video is unmounted
    delete video.dataset.lhAttached;
    this.lastVideoElement.delete(video);
    console.log('MeetObserver: Video tile unmounted');
  }

  /**
   * Get current selector version for debugging
   */
  public getSelectorVersion(): string {
    return this.selectors?.version || 'unknown';
  }

  /**
   * Force refresh selectors (useful for testing)
   */
  public async refreshSelectors(): Promise<void> {
    await this.loadSelectors();
    console.log('MeetObserver: Refreshed selectors', this.selectors?.version);
  }
}
