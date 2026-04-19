// Text-to-Speech Engine
// LingoHands MVP - Queue-based SpeechSynthesis wrapper for caption tokens

// TTS Settings interface
export interface TTSSettings {
  enabled: boolean;
  voiceUri: string | null;
  rate: number;
  pitch: number;
  volume: number;
}

// TTS Queue item interface
interface TTSQueueItem {
  id: string;
  text: string;
  priority: number;
  timestamp: number;
  utterance: SpeechSynthesisUtterance | null;
}

// Default settings
const DEFAULT_SETTINGS: TTSSettings = {
  enabled: true,
  voiceUri: null,
  rate: 1.0,
  pitch: 1.0,
  volume: 1.0
};

// Maximum queue size before auto-cancel
const MAX_QUEUE_SIZE = 3;

export class TTSEngine {
  private settings: TTSSettings;
  private queue: TTSQueueItem[] = [];
  private isProcessing = false;
  private currentUtterance: SpeechSynthesisUtterance | null = null;
  private availableVoices: SpeechSynthesisVoice[] = [];
  private voicesLoaded = false;
  private onVoicesLoaded: (() => void)[] = [];

  constructor(settings?: Partial<TTSSettings>) {
    this.settings = { ...DEFAULT_SETTINGS, ...settings };
    this.initializeVoices();
  }

  /**
   * Initialize available voices and handle async loading
   */
  private initializeVoices(): void {
    // Check if voices are already available
    if (speechSynthesis.getVoices().length > 0) {
      this.availableVoices = speechSynthesis.getVoices();
      this.voicesLoaded = true;
      this.onVoicesLoaded.forEach(callback => callback());
      this.onVoicesLoaded = [];
    } else {
      // Wait for voices to load (Chrome loads voices asynchronously)
      const voicesChangedHandler = () => {
        this.availableVoices = speechSynthesis.getVoices();
        this.voicesLoaded = true;
        this.onVoicesLoaded.forEach(callback => callback());
        this.onVoicesLoaded = [];
        speechSynthesis.removeEventListener('voiceschanged', voicesChangedHandler);
      };
      
      speechSynthesis.addEventListener('voiceschanged', voicesChangedHandler);
    }
  }

  /**
   * Wait for voices to be loaded
   */
  private async waitForVoices(): Promise<void> {
    if (this.voicesLoaded) {
      return;
    }

    return new Promise((resolve) => {
      this.onVoicesLoaded.push(resolve);
    });
  }

  /**
   * Get the preferred voice based on settings
   */
  private getPreferredVoice(): SpeechSynthesisVoice | null {
    if (!this.voicesLoaded || this.availableVoices.length === 0) {
      return null;
    }

    // If specific voice URI is set, find it
    if (this.settings.voiceUri) {
      const voice = this.availableVoices.find(v => v.voiceURI === this.settings.voiceUri);
      if (voice) {
        return voice;
      }
    }

    // Default to first English voice
    const englishVoice = this.availableVoices.find(v => 
      v.lang.startsWith('en') || v.lang.startsWith('en-')
    );
    
    return englishVoice || this.availableVoices[0];
  }

  /**
   * Create a SpeechSynthesisUtterance with current settings
   */
  private createUtterance(text: string): SpeechSynthesisUtterance {
    const utterance = new SpeechSynthesisUtterance(text);
    
    // Apply settings
    utterance.rate = this.settings.rate;
    utterance.pitch = this.settings.pitch;
    utterance.volume = this.settings.volume;
    
    // Set voice
    const voice = this.getPreferredVoice();
    if (voice) {
      utterance.voice = voice;
    }
    
    // Add event handlers
    utterance.onstart = () => {
      this.isProcessing = true;
      console.log(`TTS started: "${text}"`);
    };
    
    utterance.onend = () => {
      this.isProcessing = false;
      this.currentUtterance = null;
      console.log(`TTS finished: "${text}"`);
      this.processQueue();
    };
    
    utterance.onerror = (event) => {
      this.isProcessing = false;
      this.currentUtterance = null;
      console.error(`TTS error for "${text}":`, event);
      this.processQueue();
    };
    
    utterance.onpause = () => {
      console.log(`TTS paused: "${text}"`);
    };
    
    utterance.onresume = () => {
      console.log(`TTS resumed: "${text}"`);
    };
    
    utterance.onmark = (event) => {
      console.log(`TTS mark: ${event.name} at ${event.elapsedTime}`);
    };
    
    utterance.onboundary = (event) => {
      console.log(`TTS boundary: ${event.name} at ${event.charIndex}`);
    };
    
    return utterance;
  }

  /**
   * Process the next item in the queue
   */
  private processQueue(): void {
    if (this.queue.length === 0 || this.isProcessing) {
      return;
    }

    const item = this.queue.shift();
    if (!item) {
      return;
    }

    // If TTS is disabled, just skip the item
    if (!this.settings.enabled) {
      console.log(`TTS disabled, skipping: "${item.text}"`);
      this.processQueue();
      return;
    }

    // Create utterance if not already created
    if (!item.utterance) {
      item.utterance = this.createUtterance(item.text);
    }

    this.currentUtterance = item.utterance;
    
    try {
      speechSynthesis.speak(item.utterance);
    } catch (error) {
      console.error('Failed to speak utterance:', error);
      this.isProcessing = false;
      this.currentUtterance = null;
      this.processQueue();
    }
  }

  /**
   * Auto-cancel older utterances when queue exceeds maximum size
   */
  private manageQueueSize(): void {
    while (this.queue.length > MAX_QUEUE_SIZE) {
      const removed = this.queue.shift();
      if (removed?.utterance) {
        // Cancel the old utterance if it's currently speaking
        if (this.currentUtterance === removed.utterance) {
          speechSynthesis.cancel();
          this.isProcessing = false;
          this.currentUtterance = null;
        }
      }
    }
  }

  /**
   * Speak text with queue management
   * @param text - Text to speak
   * @param priority - Priority level (higher = more important)
   */
  speak(text: string, priority: number = 0): void {
    if (!text || text.trim().length === 0) {
      return;
    }

    // Create queue item
    const item: TTSQueueItem = {
      id: `tts_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      text: text.trim(),
      priority,
      timestamp: Date.now(),
      utterance: null
    };

    // Add to queue (insert by priority if needed)
    if (priority > 0 && this.queue.length > 0) {
      // Insert before lower priority items
      let insertIndex = this.queue.findIndex(existing => existing.priority < priority);
      if (insertIndex === -1) {
        insertIndex = this.queue.length;
      }
      this.queue.splice(insertIndex, 0, item);
    } else {
      // Add to end of queue
      this.queue.push(item);
    }

    // Manage queue size (auto-cancel old items)
    this.manageQueueSize();

    // Start processing if not already running
    this.processQueue();
  }

  /**
   * Update TTS settings
   */
  updateSettings(newSettings: Partial<TTSSettings>): void {
    const oldSettings = { ...this.settings };
    this.settings = { ...this.settings, ...newSettings };

    // If TTS was disabled and is now enabled, start processing
    if (!oldSettings.enabled && this.settings.enabled) {
      this.processQueue();
    }
    
    // If TTS was enabled and is now disabled, stop current speech
    if (oldSettings.enabled && !this.settings.enabled) {
      this.stop();
    }

    console.log('TTS settings updated:', this.settings);
  }

  /**
   * Get current settings
   */
  getSettings(): TTSSettings {
    return { ...this.settings };
  }

  /**
   * Get available voices
   */
  async getAvailableVoices(): Promise<SpeechSynthesisVoice[]> {
    await this.waitForVoices();
    return [...this.availableVoices];
  }

  /**
   * Get current queue status
   */
  getQueueStatus(): {
    length: number;
    isProcessing: boolean;
    currentText: string | null;
    items: Array<{ id: string; text: string; priority: number; timestamp: number }>;
  } {
    return {
      length: this.queue.length,
      isProcessing: this.isProcessing,
      currentText: this.currentUtterance?.text || null,
      items: this.queue.map(item => ({
        id: item.id,
        text: item.text,
        priority: item.priority,
        timestamp: item.timestamp
      }))
    };
  }

  /**
   * Pause current speech
   */
  pause(): void {
    if (speechSynthesis.speaking && !speechSynthesis.paused) {
      speechSynthesis.pause();
    }
  }

  /**
   * Resume paused speech
   */
  resume(): void {
    if (speechSynthesis.paused) {
      speechSynthesis.resume();
    }
  }

  /**
   * Stop all speech and clear queue
   */
  stop(): void {
    speechSynthesis.cancel();
    this.isProcessing = false;
    this.currentUtterance = null;
    this.queue = [];
  }

  /**
   * Clear queue but keep current speech
   */
  clearQueue(): void {
    this.queue = [];
  }

  /**
   * Check if TTS is supported
   */
  static isSupported(): boolean {
    return 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
  }

  /**
   * Check if TTS is currently speaking
   */
  isSpeaking(): boolean {
    return speechSynthesis.speaking;
  }

  /**
   * Check if TTS is paused
   */
  isPaused(): boolean {
    return speechSynthesis.paused;
  }

  /**
   * Get engine statistics
   */
  getStats(): {
    isSupported: boolean;
    voicesLoaded: boolean;
    availableVoices: number;
    isSpeaking: boolean;
    isPaused: boolean;
    isProcessing: boolean;
    queueLength: number;
    maxQueueSize: number;
    settings: TTSSettings;
  } {
    return {
      isSupported: TTSEngine.isSupported(),
      voicesLoaded: this.voicesLoaded,
      availableVoices: this.availableVoices.length,
      isSpeaking: this.isSpeaking(),
      isPaused: this.isPaused(),
      isProcessing: this.isProcessing,
      queueLength: this.queue.length,
      maxQueueSize: MAX_QUEUE_SIZE,
      settings: { ...this.settings }
    };
  }

  /**
   * Dispose of the TTS engine
   */
  dispose(): void {
    this.stop();
    this.onVoicesLoaded = [];
  }
}
