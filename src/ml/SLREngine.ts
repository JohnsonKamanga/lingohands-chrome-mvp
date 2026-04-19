// Sign Language Recognition Engine
// LingoHands MVP - ONNX-based temporal sign classifier with rolling buffer

import { InferenceSession, Tensor } from 'onnxruntime-web';
import { LandmarkFrame } from '../types/landmarks';
import { modelStore } from './ModelStore';

// Configuration constants
const WINDOW = 30;               // frames (1s at 30FPS)
const FEATURE_DIM = 126;         // 21 left-hand * 3 + 21 right-hand * 3 (pose omitted for MVP)
const CONFIDENCE_THRESHOLD = 0.82;
const DEDUPLICATION_WINDOW_MS = 1500; // 1.5s deduplication window

// Sign token interface
export interface SignToken {
  gloss: string;
  confidence: number;
  timestampMs: number;
}

// Label map - maps model output indices to gloss strings
// This is a placeholder - in a real implementation this would contain actual ASL glosses
const LABEL_MAP: string[] = [
  'hello', 'thank you', 'please', 'sorry', 'yes', 'no', 'help', 'water', 'food', 'home',
  'friend', 'family', 'mother', 'father', 'brother', 'sister', 'son', 'daughter', 'love', 'like',
  'want', 'need', 'go', 'stop', 'come', 'look', 'listen', 'speak', 'write', 'read', 'eat', 'drink',
  'sleep', 'wake', 'work', 'play', 'learn', 'teach', 'know', 'think', 'feel', 'happy', 'sad',
  'angry', 'tired', 'sick', 'healthy', 'big', 'small', 'hot', 'cold', 'good', 'bad', 'fast',
  'slow', 'early', 'late', 'today', 'tomorrow', 'yesterday', 'now', 'here', 'there', 'up', 'down',
  'left', 'right', 'in', 'out', 'on', 'off', 'open', 'close', 'start', 'end', 'first', 'last',
  'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'hundred',
  'thousand', 'million', 'dollar', 'time', 'day', 'week', 'month', 'year', 'person', 'people',
  'child', 'man', 'woman', 'boy', 'girl', 'name', 'age', 'address', 'phone', 'email', 'internet',
  'computer', 'car', 'bus', 'train', 'plane', 'school', 'hospital', 'store', 'restaurant', 'park',
  'what', 'when', 'where', 'why', 'how', 'who', 'which', 'whose', 'many', 'much', 'all', 'some',
  'any', 'none', 'more', 'less', 'very', 'quite', 'too', 'also', 'only', 'just', 'even', 'still',
  'already', 'yet', 'again', 'never', 'always', 'sometimes', 'often', 'seldom', 'usually', 'maybe',
  'perhaps', 'probably', 'certainly', 'really', 'actually', 'exactly', 'almost', 'nearly', 'about',
  'around', 'between', 'among', 'through', 'across', 'along', 'against', 'without', 'within',
  'outside', 'inside', 'above', 'below', 'over', 'under', 'behind', 'front', 'back', 'side', 'top',
  'bottom', 'center', 'corner', 'edge', 'middle', 'beginning', 'ending', 'part', 'piece', 'bit',
  'lot', 'little', 'few', 'several', 'many', 'most', 'every', 'each', 'both', 'either', 'neither',
  'other', 'another', 'same', 'different', 'similar', 'various', 'various', 'certain', 'sure',
  'clear', 'unclear', 'easy', 'difficult', 'hard', 'simple', 'complex', 'possible', 'impossible',
  'important', 'necessary', 'useful', 'useless', 'right', 'wrong', 'correct', 'incorrect', 'true',
  'false', 'real', 'fake', 'original', 'copy', 'new', 'old', 'young', 'fresh', 'stale', 'clean',
  'dirty', 'dry', 'wet', 'warm', 'cool', 'bright', 'dark', 'light', 'heavy', 'strong', 'weak',
  'loud', 'quiet', 'noisy', 'silent', 'empty', 'full', 'rich', 'poor', 'expensive', 'cheap', 'free',
  'paid', 'public', 'private', 'personal', 'general', 'specific', 'particular', 'special', 'common',
  'rare', 'normal', 'abnormal', 'regular', 'irregular', 'formal', 'informal', 'official', 'unofficial',
  'legal', 'illegal', 'safe', 'dangerous', 'secure', 'insecure', 'stable', 'unstable', 'permanent',
  'temporary', 'final', 'initial', 'complete', 'incomplete', 'finished', 'unfinished', 'ready',
  'unready', 'prepared', 'unprepared', 'available', 'unavailable', 'present', 'absent', 'visible',
  'invisible', 'accessible', 'inaccessible', 'open', 'closed', 'locked', 'unlocked', 'broken',
  'fixed', 'working', 'not working', 'functional', 'dysfunctional', 'operational', 'inoperational',
  'active', 'inactive', 'online', 'offline', 'connected', 'disconnected', 'linked', 'unlinked',
  'related', 'unrelated', 'associated', 'unassociated', 'included', 'excluded', 'required', 'optional',
  'mandatory', 'voluntary', 'forced', 'chosen', 'selected', 'rejected', 'accepted', 'denied', 'approved',
  'disapproved', 'authorized', 'unauthorized', 'permitted', 'forbidden', 'allowed', 'banned', 'welcome',
  'unwelcome', 'invited', 'uninvited', 'expected', 'unexpected', 'planned', 'unplanned', 'scheduled',
  'unscheduled', 'organized', 'disorganized', 'structured', 'unstructured', 'ordered', 'unordered',
  'sorted', 'unsorted', 'ranked', 'unranked', 'prioritized', 'unprioritized', 'classified', 'unclassified',
  'categorized', 'uncategorized', 'grouped', 'ungrouped', 'arranged', 'unarranged', 'positioned', 'unpositioned',
  'located', 'unlocated', 'found', 'lost', 'missing', 'present', 'absent', 'here', 'there', 'everywhere',
  'nowhere', 'somewhere', 'anywhere', 'everyplace', 'no place', 'this place', 'that place', 'these places',
  'those places', 'such place', 'no such place', 'what place', 'which place', 'whose place', 'my place',
  'your place', 'his place', 'her place', 'its place', 'our place', 'their place', 'my own place',
  'your own place', 'his own place', 'her own place', 'its own place', 'our own place', 'their own place',
  'a place', 'the place', 'one place', 'two places', 'three places', 'many places', 'few places',
  'several places', 'all places', 'no places', 'some places', 'any places', 'every place', 'each place',
  'both places', 'either place', 'neither place', 'other places', 'another place', 'the same place',
  'different places', 'similar places', 'various places', 'certain places', 'sure places', 'clear places',
  'unclear places', 'easy places', 'difficult places', 'hard places', 'simple places', 'complex places',
  'possible places', 'impossible places', 'important places', 'necessary places', 'useful places',
  'useless places', 'right places', 'wrong places', 'correct places', 'incorrect places', 'true places',
  'false places', 'real places', 'fake places', 'original places', 'copy places', 'new places',
  'old places', 'young places', 'fresh places', 'stale places', 'clean places', 'dirty places',
  'dry places', 'wet places', 'warm places', 'cool places', 'bright places', 'dark places', 'light places',
  'heavy places', 'strong places', 'weak places', 'loud places', 'quiet places', 'noisy places',
  'silent places', 'empty places', 'full places', 'rich places', 'poor places', 'expensive places',
  'cheap places', 'free places', 'paid places', 'public places', 'private places', 'personal places',
  'general places', 'specific places', 'particular places', 'special places', 'common places',
  'rare places', 'normal places', 'abnormal places', 'regular places', 'irregular places', 'formal places',
  'informal places', 'official places', 'unofficial places', 'legal places', 'illegal places', 'safe places',
  'dangerous places', 'secure places', 'insecure places', 'stable places', 'unstable places', 'permanent places',
  'temporary places', 'final places', 'initial places', 'complete places', 'incomplete places',
  'finished places', 'unfinished places', 'ready places', 'unready places', 'prepared places',
  'unprepared places', 'available places', 'unavailable places', 'present places', 'absent places',
  'visible places', 'invisible places', 'accessible places', 'inaccessible places', 'open places',
  'closed places', 'locked places', 'unlocked places', 'broken places', 'fixed places', 'working places',
  'not working places', 'functional places', 'dysfunctional places', 'operational places',
  'inoperational places', 'active places', 'inactive places', 'online places', 'offline places',
  'connected places', 'disconnected places', 'linked places', 'unlinked places', 'related places',
  'unrelated places', 'associated places', 'unassociated places', 'included places', 'excluded places',
  'required places', 'optional places', 'mandatory places', 'voluntary places', 'forced places',
  'chosen places', 'selected places', 'rejected places', 'accepted places', 'denied places',
  'approved places', 'disapproved places', 'authorized places', 'unauthorized places', 'permitted places',
  'forbidden places', 'allowed places', 'banned places', 'welcome places', 'unwelcome places',
  'invited places', 'uninvited places', 'expected places', 'unexpected places', 'planned places',
  'unplanned places', 'scheduled places', 'unscheduled places', 'organized places', 'disorganized places',
  'structured places', 'unstructured places', 'ordered places', 'unordered places', 'sorted places',
  'unsorted places', 'ranked places', 'unranked places', 'prioritized places', 'unprioritized places',
  'classified places', 'unclassified places', 'categorized places', 'uncategorized places', 'grouped places',
  'ungrouped places', 'arranged places', 'unarranged places', 'positioned places', 'unpositioned places',
  'located places', 'unlocated places', 'found places', 'lost places', 'missing places', 'present places',
  'absent places', 'here places', 'there places', 'everywhere places', 'nowhere places', 'somewhere places',
  'anywhere places', 'everyplace places', 'no place places', 'this place places', 'that place places',
  'these place places', 'those place places', 'such place places', 'no such place places',
  'what place places', 'which place places', 'whose place places', 'my place places', 'your place places',
  'his place places', 'her place places', 'its place places', 'our place places', 'their place places',
  'my own place places', 'your own place places', 'his own place places', 'her own place places',
  'its own place places', 'our own place places', 'their own place places'
];

export class SLREngine {
  private session: InferenceSession | null = null;
  private buffer: Float32Array[] = [];
  private lastToken: SignToken | null = null;
  private isInitialized = false;

  /**
   * Initialize the SLR engine with ONNX model
   */
  async init(): Promise<void> {
    if (this.isInitialized) {
      return;
    }

    try {
      console.log('Initializing SLR engine...');

      // Load the SLR model from ModelStore
      const modelData = await modelStore.get('slr_wlasl2000_int8');
      
      // Create ONNX inference session with WASM execution provider
      this.session = await InferenceSession.create(modelData, {
        executionProviders: ['wasm'],
        graphOptimizationLevel: 'all',
        enableCpuMemArena: true,
        enableMemPattern: true,
      });

      this.isInitialized = true;
      console.log('SLR engine initialized successfully');
    } catch (error) {
      console.error('Failed to initialize SLR engine:', error);
      throw new Error(`SLR engine initialization failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Flatten landmark frame to feature vector
   * Features: 21 left-hand * 3 + 21 right-hand * 3 = 126 dimensions
   */
  private flattenLandmarks(frame: LandmarkFrame): Float32Array {
    const features = new Float32Array(FEATURE_DIM);
    let index = 0;

    // Add left hand landmarks (21 * 3 = 63 features)
    if (frame.leftHand) {
      for (const landmark of frame.leftHand) {
        features[index++] = landmark.x;
        features[index++] = landmark.y;
        features[index++] = landmark.z;
      }
    } else {
      // Fill with zeros if no left hand
      index += 63;
    }

    // Add right hand landmarks (21 * 3 = 63 features)
    if (frame.rightHand) {
      for (const landmark of frame.rightHand) {
        features[index++] = landmark.x;
        features[index++] = landmark.y;
        features[index++] = landmark.z;
      }
    } else {
      // Fill with zeros if no right hand
      index += 63;
    }

    return features;
  }

  /**
   * Stack buffer into tensor input format [1, 30, 126]
   */
  private stackBuffer(buffer: Float32Array[]): Float32Array {
    const stacked = new Float32Array(WINDOW * FEATURE_DIM);
    
    for (let i = 0; i < WINDOW; i++) {
      for (let j = 0; j < FEATURE_DIM; j++) {
        stacked[i * FEATURE_DIM + j] = buffer[i][j];
      }
    }
    
    return stacked;
  }

  /**
   * Find argmax of array and return [index, value]
   */
  private argmax(array: Float32Array): [number, number] {
    let maxIndex = 0;
    let maxValue = array[0];
    
    for (let i = 1; i < array.length; i++) {
      if (array[i] > maxValue) {
        maxValue = array[i];
        maxIndex = i;
      }
    }
    
    return [maxIndex, maxValue];
  }

  /**
   * Check if token should be deduplicated based on time window
   */
  private shouldDeduplicate(token: SignToken): boolean {
    if (!this.lastToken) {
      return false;
    }

    // Check if same gloss within deduplication window
    const timeDiff = token.timestampMs - this.lastToken.timestampMs;
    return token.gloss === this.lastToken.gloss && timeDiff < DEDUPLICATION_WINDOW_MS;
  }

  /**
   * Push a landmark frame to the rolling buffer and run inference
   * @param frame - LandmarkFrame with hand landmarks
   * @returns SignToken | null - Recognized sign or null if confidence too low or buffer not full
   */
  async push(frame: LandmarkFrame): Promise<SignToken | null> {
    if (!this.isInitialized || !this.session) {
      throw new Error('SLR engine not initialized');
    }

    // Only process frames with at least one hand detected
    if (!frame.leftHand && !frame.rightHand) {
      return null;
    }

    // Add flattened features to buffer
    this.buffer.push(this.flattenLandmarks(frame));
    
    // Maintain rolling buffer size
    if (this.buffer.length > WINDOW) {
      this.buffer.shift();
    }
    
    // Wait for buffer to be full before running inference
    if (this.buffer.length < WINDOW) {
      return null;
    }

    try {
      // Stack buffer into tensor format [1, 30, 126]
      const input = this.stackBuffer(this.buffer);
      const inputTensor = new Tensor('float32', input, [1, WINDOW, FEATURE_DIM]);
      
      // Run ONNX inference
      const feeds = { input: inputTensor };
      const outputs = await this.session.run(feeds);
      
      // Get output tensor (assuming single output named 'output')
      const outputTensor = outputs[Object.keys(outputs)[0]];
      const outputData = outputTensor.data as Float32Array;
      
      // Find the prediction with highest confidence
      const [glossIndex, confidence] = this.argmax(outputData);
      
      // Apply confidence threshold
      if (confidence < CONFIDENCE_THRESHOLD) {
        return null;
      }
      
      // Create token
      const token: SignToken = {
        gloss: LABEL_MAP[glossIndex] || `unknown_${glossIndex}`,
        confidence,
        timestampMs: frame.timestampMs
      };
      
      // Apply deduplication
      if (this.shouldDeduplicate(token)) {
        return null;
      }
      
      // Update last token and return
      this.lastToken = token;
      return token;
      
    } catch (error) {
      console.error('Failed to run SLR inference:', error);
      // Don't throw error, just return null to avoid breaking the pipeline
      return null;
    }
  }

  /**
   * Get current buffer statistics
   */
  getBufferStats(): {
    currentSize: number;
    targetSize: number;
    isFull: boolean;
    lastToken: SignToken | null;
  } {
    return {
      currentSize: this.buffer.length,
      targetSize: WINDOW,
      isFull: this.buffer.length >= WINDOW,
      lastToken: this.lastToken
    };
  }

  /**
   * Clear the buffer and reset state
   */
  clear(): void {
    this.buffer = [];
    this.lastToken = null;
  }

  /**
   * Get engine statistics
   */
  getStats(): {
    isInitialized: boolean;
    hasSession: boolean;
    featureDim: number;
    windowSize: number;
    confidenceThreshold: number;
    deduplicationWindowMs: number;
    labelMapSize: number;
  } {
    return {
      isInitialized: this.isInitialized,
      hasSession: this.session !== null,
      featureDim: FEATURE_DIM,
      windowSize: WINDOW,
      confidenceThreshold: CONFIDENCE_THRESHOLD,
      deduplicationWindowMs: DEDUPLICATION_WINDOW_MS,
      labelMapSize: LABEL_MAP.length
    };
  }

  /**
   * Dispose of resources
   */
  dispose(): void {
    if (this.session) {
      // ONNX InferenceSession doesn't have a dispose method in the web version
      // Just clear our reference
      this.session = null;
    }
    this.clear();
    this.isInitialized = false;
  }
}
