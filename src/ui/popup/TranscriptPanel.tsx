// TranscriptPanel Component
// LingoHands MVP - Scrollable list of captionStore.tokens, color-coded by source

import * as React from 'react';
import { useCaptionStore } from '../../store/captionStore';
import { CaptionToken } from '../../store/captionStore';

export const TranscriptPanel: React.FC = () => {
  const { tokens, clearTokens } = useCaptionStore();
  const scrollContainerRef = React.useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom when new tokens are added
  React.useEffect(() => {
    if (scrollContainerRef.current) {
      const container = scrollContainerRef.current;
      container.scrollTop = container.scrollHeight;
    }
  }, [tokens]);

  const containerStyles: React.CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
  };

  const headerStyles: React.CSSProperties = {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  };

  const titleStyles: React.CSSProperties = {
    fontSize: '14px',
    fontWeight: '600',
    color: '#202124',
    margin: '0',
  };

  const clearButtonStyles: React.CSSProperties = {
    fontSize: '12px',
    color: '#1a73e8',
    background: 'none',
    border: 'none',
    cursor: 'pointer',
    padding: '4px 8px',
    borderRadius: '4px',
    transition: 'background-color 0.2s ease',
  };

  const transcriptContainerStyles: React.CSSProperties = {
    maxHeight: '200px',
    overflowY: 'auto',
    border: '1px solid #dadce0',
    borderRadius: '6px',
    backgroundColor: '#ffffff',
    padding: '8px',
  };

  const emptyStateStyles: React.CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    height: '120px',
    color: '#5f6368',
    fontSize: '13px',
    textAlign: 'center',
  };

  const emptyIconStyles: React.CSSProperties = {
    width: '32px',
    height: '32px',
    marginBottom: '8px',
    opacity: 0.5,
  };

  const tokenItemStyles: React.CSSProperties = {
    padding: '6px 8px',
    marginBottom: '4px',
    borderRadius: '4px',
    fontSize: '12px',
    lineHeight: '1.4',
    display: 'flex',
    flexDirection: 'column',
    gap: '2px',
    borderLeft: '3px solid transparent',
    backgroundColor: '#f8f9fa',
  };

  const signTokenStyles: React.CSSProperties = {
    ...tokenItemStyles,
    borderLeftColor: '#34a853',
    backgroundColor: '#f0f9f0',
  };

  const wordTokenStyles: React.CSSProperties = {
    ...tokenItemStyles,
    borderLeftColor: '#1a73e8',
    backgroundColor: '#f0f7ff',
  };

  const tokenTextStyles: React.CSSProperties = {
    color: '#202124',
    fontWeight: '500',
  };

  const tokenMetaStyles: React.CSSProperties = {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    fontSize: '11px',
    color: '#5f6368',
  };

  const confidenceStyles: React.CSSProperties = {
    backgroundColor: '#e8f0fe',
    padding: '2px 6px',
    borderRadius: '10px',
    fontSize: '10px',
    fontWeight: '600',
  };

  const highConfidenceStyles: React.CSSProperties = {
    ...confidenceStyles,
    backgroundColor: '#e8f5e8',
    color: '#137333',
  };

  const mediumConfidenceStyles: React.CSSProperties = {
    ...confidenceStyles,
    backgroundColor: '#fef7e0',
    color: '#b06000',
  };

  const lowConfidenceStyles: React.CSSProperties = {
    ...confidenceStyles,
    backgroundColor: '#fce8e6',
    color: '#d33b27',
  };

  const formatTimestamp = (timestamp: number) => {
    return new Date(timestamp).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  };

  const getConfidenceColor = (confidence: number) => {
    if (confidence >= 0.8) return highConfidenceStyles;
    if (confidence >= 0.6) return mediumConfidenceStyles;
    return lowConfidenceStyles;
  };

  const handleClearTokens = () => {
    clearTokens();
  };

  const renderToken = (token: CaptionToken, index: number) => {
    const isSignToken = 'gloss' in token;
    const Component = isSignToken ? signTokenStyles : wordTokenStyles;
    
    return (
      <div key={`${token.timestampMs}-${index}`} style={Component}>
        <div style={tokenTextStyles}>
          {isSignToken ? token.gloss : token.word}
        </div>
        <div style={tokenMetaStyles}>
          <span>{formatTimestamp(token.timestampMs)}</span>
          <span style={getConfidenceColor(token.confidence)}>
            {Math.round(token.confidence * 100)}%
          </span>
        </div>
      </div>
    );
  };

  return (
    <div style={containerStyles}>
      <div style={headerStyles}>
        <h3 style={titleStyles}>Transcript ({tokens.length})</h3>
        {tokens.length > 0 && (
          <button
            style={clearButtonStyles}
            onClick={handleClearTokens}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = '#e8f0fe';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = 'transparent';
            }}
          >
            Clear
          </button>
        )}
      </div>

      <div style={transcriptContainerStyles} ref={scrollContainerRef}>
        {tokens.length === 0 ? (
          <div style={emptyStateStyles}>
            <svg
              style={emptyIconStyles}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
              <polyline points="14,2 14,8 20,8"></polyline>
              <line x1="16" y1="13" x2="8" y2="13"></line>
              <line x1="16" y1="17" x2="8" y2="17"></line>
              <polyline points="10,9 9,9 8,9"></polyline>
            </svg>
            <div>No captions yet</div>
            <div style={{ fontSize: '11px', marginTop: '4px' }}>
              Start a Meet session to begin transcription
            </div>
          </div>
        ) : (
          <div>
            {tokens.map(renderToken)}
          </div>
        )}
      </div>
    </div>
  );
};
