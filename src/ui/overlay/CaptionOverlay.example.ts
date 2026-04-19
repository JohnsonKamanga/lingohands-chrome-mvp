// Caption Overlay Usage Examples
// LingoHands MVP - Demonstrates how to use the caption overlay system

import React from 'react';
import { CaptionMount, useCaptionOverlay } from './CaptionMount';
import { useCaptionStore, SignToken, WordToken } from '../../store/captionStore';

// Example 1: Basic usage with manual token addition
export const BasicCaptionExample: React.FC = () => {
  const { pushToken, updateSettings } = useCaptionStore();
  
  const addSignToken = () => {
    const signToken: SignToken = {
      gloss: 'hello',
      confidence: 0.95,
      timestampMs: Date.now()
    };
    pushToken(signToken);
  };
  
  const addWordToken = () => {
    const wordToken: WordToken = {
      word: 'world',
      confidence: 0.87,
      timestampMs: Date.now()
    };
    pushToken(wordToken);
  };
  
  const togglePosition = () => {
    const { settings } = useCaptionStore.getState();
    updateSettings({
      position: settings.position === 'bottom' ? 'top' : 'bottom'
    });
  };
  
  return (
    <div style={{ padding: '20px' }}>
      <h2>Caption Overlay Example</h2>
      
      <div style={{ marginBottom: '20px' }}>
        <button onClick={addSignToken}>Add Sign Token</button>
        <button onClick={addWordToken} style={{ marginLeft: '10px' }}>Add Word Token</button>
        <button onClick={togglePosition} style={{ marginLeft: '10px' }}>Toggle Position</button>
      </div>
      
      {/* Simulated video tile */}
      <div style={{
        width: '400px',
        height: '300px',
        backgroundColor: '#333',
        borderRadius: '8px',
        position: 'relative',
        overflow: 'hidden'
      }}>
        <div style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          color: 'white',
          fontSize: '16px'
        }}>
          Video Tile
        </div>
        
        {/* Caption overlay will mount here */}
        <CaptionMount />
      </div>
    </div>
  );
};

// Example 2: Integration with Google Meet tile
export const MeetTileIntegration: React.FC = () => {
  const { pushToken } = useCaptionStore();
  const videoTileRef = React.useRef<HTMLDivElement>(null);
  const { mountElement } = useCaptionOverlay(videoTileRef.current || undefined);
  
  // Simulate receiving caption tokens from ML pipeline
  React.useEffect(() => {
    const interval = setInterval(() => {
      const isSign = Math.random() > 0.5;
      const token = isSign ? {
        gloss: ['hello', 'thank you', 'please', 'yes', 'no'][Math.floor(Math.random() * 5)],
        confidence: 0.7 + Math.random() * 0.3,
        timestampMs: Date.now()
      } as SignToken : {
        word: ['the', 'quick', 'brown', 'fox', 'jumps', 'over', 'lazy', 'dog'][Math.floor(Math.random() * 8)],
        confidence: 0.6 + Math.random() * 0.4,
        timestampMs: Date.now()
      } as WordToken;
      
      pushToken(token);
    }, 2000);
    
    return () => clearInterval(interval);
  }, [pushToken]);
  
  return (
    <div style={{ padding: '20px' }}>
      <h2>Google Meet Integration</h2>
      <p>This simulates mounting the caption overlay into a Google Meet video tile.</p>
      
      <div ref={videoTileRef} style={{
        width: '640px',
        height: '480px',
        backgroundColor: '#1a1a1a',
        borderRadius: '12px',
        position: 'relative',
        overflow: 'hidden',
        border: '2px solid #333'
      }}>
        {/* Simulated Meet video content */}
        <div style={{
          position: 'absolute',
          top: '20px',
          left: '20px',
          color: 'white',
          fontSize: '14px',
          background: 'rgba(0,0,0,0.5)',
          padding: '8px 12px',
          borderRadius: '8px'
        }}>
          John Doe
        </div>
        
        <div style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          color: 'white',
          fontSize: '18px',
          textAlign: 'center'
        }}>
          <div>Video Stream</div>
          <div style={{ fontSize: '14px', opacity: 0.7, marginTop: '8px' }}>
            Caption overlay mounted in shadow DOM
          </div>
        </div>
      </div>
    </div>
  );
};

// Example 3: Settings management
export const SettingsExample: React.FC = () => {
  const { settings, updateSettings, clearTokens } = useCaptionStore();
  
  return (
    <div style={{ padding: '20px' }}>
      <h2>Caption Settings</h2>
      
      <div style={{ display: 'grid', gap: '15px', maxWidth: '400px' }}>
        <label style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <input
            type="checkbox"
            checked={settings.enabled}
            onChange={(e) => updateSettings({ enabled: e.target.checked })}
          />
          Enable Captions
        </label>
        
        <label style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          Position:
          <select
            value={settings.position}
            onChange={(e) => updateSettings({ position: e.target.value as 'top' | 'bottom' })}
            style={{ marginLeft: '10px' }}
          >
            <option value="bottom">Bottom</option>
            <option value="top">Top</option>
          </select>
        </label>
        
        <label style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          Max Tokens:
          <input
            type="number"
            min="1"
            max="100"
            value={settings.maxTokens}
            onChange={(e) => updateSettings({ maxTokens: parseInt(e.target.value) })}
            style={{ width: '80px', marginLeft: '10px' }}
          />
        </label>
        
        <label style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <input
            type="checkbox"
            checked={settings.showConfidence}
            onChange={(e) => updateSettings({ showConfidence: e.target.checked })}
          />
          Show Confidence
        </label>
        
        <label style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <input
            type="checkbox"
            checked={settings.autoScroll}
            onChange={(e) => updateSettings({ autoScroll: e.target.checked })}
          />
          Auto Scroll
        </label>
        
        <button
          onClick={clearTokens}
          style={{
            padding: '8px 16px',
            backgroundColor: '#ef4444',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer'
          }}
        >
          Clear All Tokens
        </button>
      </div>
      
      <div style={{ marginTop: '20px', padding: '15px', background: '#f5f5f5', borderRadius: '8px' }}>
        <h4>Current Settings:</h4>
        <pre style={{ fontSize: '12px', margin: 0 }}>
          {JSON.stringify(settings, null, 2)}
        </pre>
      </div>
    </div>
  );
};

// Example 4: Real-time caption simulation
export const RealTimeSimulation: React.FC = () => {
  const { pushToken, tokens } = useCaptionStore();
  const [isSimulating, setIsSimulating] = React.useState(false);
  
  React.useEffect(() => {
    if (!isSimulating) return;
    
    const sentences = [
      ['hello', 'my', 'name', 'is', 'john'],
      ['thank', 'you', 'for', 'joining'],
      ['how', 'are', 'you', 'today'],
      ['i', 'am', 'doing', 'well'],
      ['this', 'is', 'a', 'test']
    ];
    
    let sentenceIndex = 0;
    let wordIndex = 0;
    
    const interval = setInterval(() => {
      if (sentenceIndex >= sentences.length) {
        sentenceIndex = 0;
      }
      
      const currentSentence = sentences[sentenceIndex];
      
      if (wordIndex < currentSentence.length) {
        // Mix of sign and speech tokens
        const isSign = Math.random() > 0.6;
        
        if (isSign) {
          pushToken({
            gloss: currentSentence[wordIndex],
            confidence: 0.8 + Math.random() * 0.2,
            timestampMs: Date.now()
          });
        } else {
          pushToken({
            word: currentSentence[wordIndex],
            confidence: 0.7 + Math.random() * 0.3,
            timestampMs: Date.now()
          });
        }
        
        wordIndex++;
      } else {
        wordIndex = 0;
        sentenceIndex++;
      }
    }, 800);
    
    return () => clearInterval(interval);
  }, [isSimulating, pushToken]);
  
  return (
    <div style={{ padding: '20px' }}>
      <h2>Real-time Caption Simulation</h2>
      
      <div style={{ marginBottom: '20px' }}>
        <button
          onClick={() => setIsSimulating(!isSimulating)}
          style={{
            padding: '10px 20px',
            backgroundColor: isSimulating ? '#ef4444' : '#10b981',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer'
          }}
        >
          {isSimulating ? 'Stop Simulation' : 'Start Simulation'}
        </button>
        
        <span style={{ marginLeft: '20px', fontSize: '14px' }}>
          Tokens: {tokens.length}
        </span>
      </div>
      
      {/* Video tile with overlay */}
      <div style={{
        width: '500px',
        height: '375px',
        backgroundColor: '#222',
        borderRadius: '8px',
        position: 'relative',
        overflow: 'hidden'
      }}>
        <div style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          color: 'white',
          fontSize: '16px',
          textAlign: 'center',
          opacity: 0.7
        }}>
          <div>Simulation Video</div>
          <div style={{ fontSize: '14px', marginTop: '8px' }}>
            {isSimulating ? 'Generating captions...' : 'Click to start'}
          </div>
        </div>
        
        <CaptionMount />
      </div>
    </div>
  );
};

// Example 5: Shadow DOM demonstration
export const ShadowDOMDemo: React.FC = () => {
  const { pushToken } = useCaptionStore();
  
  React.useEffect(() => {
    // Add some demo tokens
    setTimeout(() => {
      pushToken({
        gloss: 'hello',
        confidence: 0.92,
        timestampMs: Date.now()
      });
    }, 1000);
    
    setTimeout(() => {
      pushToken({
        word: 'shadow',
        confidence: 0.88,
        timestampMs: Date.now()
      });
    }, 2000);
    
    setTimeout(() => {
      pushToken({
        gloss: 'dom',
        confidence: 0.95,
        timestampMs: Date.now()
      });
    }, 3000);
  }, [pushToken]);
  
  return (
    <div style={{ padding: '20px' }}>
      <h2>Shadow DOM Caption Overlay</h2>
      <p>This demonstrates the caption overlay running in a shadow DOM boundary.</p>
      
      <div style={{
        width: '600px',
        height: '450px',
        backgroundColor: '#1a1a1a',
        borderRadius: '12px',
        position: 'relative',
        overflow: 'hidden',
        border: '2px solid #444'
      }}>
        {/* Main content */}
        <div style={{
          position: 'absolute',
          top: '20px',
          left: '20px',
          right: '20px',
          color: 'white',
          fontSize: '14px',
          background: 'rgba(0,0,0,0.3)',
          padding: '12px',
          borderRadius: '8px',
          zIndex: 1
        }}>
          <h3 style={{ margin: '0 0 8px 0' }}>Shadow DOM Benefits:</h3>
          <ul style={{ margin: 0, paddingLeft: '20px' }}>
            <li>Style isolation from parent page</li>
            <li>No CSS conflicts with Meet styles</li>
            <li>Encapsulated component behavior</li>
            <li>Clean DOM separation</li>
          </ul>
        </div>
        
        <div style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          color: 'white',
          fontSize: '18px',
          textAlign: 'center',
          opacity: 0.6
        }}>
          <div>Main Content Area</div>
          <div style={{ fontSize: '14px', marginTop: '8px' }}>
            Caption overlay runs in shadow DOM
          </div>
        </div>
        
        {/* Caption overlay in shadow DOM */}
        <CaptionMount />
      </div>
      
      <div style={{ marginTop: '20px', padding: '15px', background: '#f0f9ff', borderRadius: '8px' }}>
        <h4>Technical Details:</h4>
        <ul style={{ margin: '8px 0 0 20px', fontSize: '14px' }}>
          <li>CaptionMount creates shadow DOM with mode: 'open'</li>
          <li>React root mounted inside shadow boundary</li>
          <li>Styles injected into shadow DOM to avoid conflicts</li>
          <li>Zustand state management works across shadow boundary</li>
          <li>CaptionOverlay and CaptionBand render within shadow DOM</li>
        </ul>
      </div>
    </div>
  );
};
