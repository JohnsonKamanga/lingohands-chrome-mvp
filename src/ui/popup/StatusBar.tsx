// StatusBar Component
// LingoHands MVP - Shows pipeline status, model loading progress

import * as React from 'react';
import { usePipelineStore } from '../../store/pipelineStore';
import { useWorkerMessage } from '../../ui/shared/hooks/useWorkerMessage';

export const StatusBar: React.FC = () => {
  const { status, errorMessage, modelDownloadProgress, setStatus } = usePipelineStore();
  const { getStatus, startML, stopML } = useWorkerMessage();

  const containerStyles: React.CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
  };

  const statusRowStyles: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
  };

  const statusIndicatorStyles: React.CSSProperties = {
    width: '8px',
    height: '8px',
    borderRadius: '50%',
    flexShrink: 0,
  };

  const statusTextStyles: React.CSSProperties = {
    fontSize: '13px',
    fontWeight: '500',
    flex: 1,
  };

  const progressContainerStyles: React.CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    gap: '4px',
  };

  const progressLabelStyles: React.CSSProperties = {
    fontSize: '12px',
    color: '#5f6368',
    display: 'flex',
    justifyContent: 'space-between',
  };

  const progressBarStyles: React.CSSProperties = {
    width: '100%',
    height: '4px',
    backgroundColor: '#e0e0e0',
    borderRadius: '2px',
    overflow: 'hidden',
  };

  const progressFillStyles: React.CSSProperties = {
    height: '100%',
    backgroundColor: '#1a73e8',
    transition: 'width 0.3s ease',
    borderRadius: '2px',
  };

  const errorStyles: React.CSSProperties = {
    fontSize: '12px',
    color: '#ea4335',
    marginTop: '4px',
    padding: '6px',
    backgroundColor: '#fce8e6',
    borderRadius: '4px',
    border: '1px solid #f1a4a4',
  };

  const getStatusColor = () => {
    switch (status) {
      case 'idle':
        return '#9e9e9e';
      case 'loading':
        return '#f59e0b';
      case 'running':
        return '#34a853';
      case 'error':
        return '#ea4335';
      default:
        return '#9e9e9e';
    }
  };

  const getStatusText = () => {
    switch (status) {
      case 'idle':
        return 'Ready';
      case 'loading':
        return 'Loading models...';
      case 'running':
        return 'Active';
      case 'error':
        return 'Error';
      default:
        return 'Unknown';
    }
  };

  // Refresh status on mount and periodically
  React.useEffect(() => {
    getStatus();
    const interval = setInterval(getStatus, 2000);
    return () => clearInterval(interval);
  }, [getStatus]);

  return (
    <div style={containerStyles}>
      {/* Status Indicator */}
      <div style={statusRowStyles}>
        <div 
          style={{
            ...statusIndicatorStyles,
            backgroundColor: getStatusColor(),
          }}
        />
        <span style={statusTextStyles}>
          {getStatusText()}
        </span>

        {/* Start/Stop Button */}
        <button
          onClick={status === 'running' ? stopML : startML}
          style={{
            padding: '4px 12px',
            borderRadius: '16px',
            border: 'none',
            backgroundColor: status === 'running' ? '#ea4335' : '#1a73e8',
            color: 'white',
            fontSize: '12px',
            fontWeight: '600',
            cursor: 'pointer',
            transition: 'opacity 0.2s',
          }}
          onMouseOver={(e) => (e.currentTarget.style.opacity = '0.9')}
          onMouseOut={(e) => (e.currentTarget.style.opacity = '1')}
        >
          {status === 'running' ? 'Stop' : 'Start'}
        </button>
      </div>

      {/* Loading Progress */}
      {status === 'loading' && modelDownloadProgress > 0 && (
        <div style={progressContainerStyles}>
          <div style={progressLabelStyles}>
            <span>Downloading models</span>
            <span>{Math.round(modelDownloadProgress)}%</span>
          </div>
          <div style={progressBarStyles}>
            <div 
              style={{
                ...progressFillStyles,
                width: `${modelDownloadProgress}%`,
              }}
            />
          </div>
        </div>
      )}

      {/* Error Message */}
      {status === 'error' && errorMessage && (
        <div style={errorStyles}>
          {errorMessage}
        </div>
      )}
    </div>
  );
};
