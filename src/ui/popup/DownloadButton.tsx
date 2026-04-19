// DownloadButton Component
// LingoHands MVP - Export transcript as .txt file

import * as React from 'react';
import { Button } from '../shared/components/Button';
import { useCaptionStore } from '../../store/captionStore';

export const DownloadButton: React.FC = () => {
  const { tokens, downloadTranscript } = useCaptionStore();
  const [isDownloading, setIsDownloading] = React.useState(false);

  const handleDownload = async () => {
    if (tokens.length === 0) return;

    setIsDownloading(true);
    
    try {
      // Generate transcript content
      const transcript = downloadTranscript();
      
      // Create blob
      const blob = new Blob([transcript], { type: 'text/plain;charset=utf-8' });
      
      // Create download URL
      const url = URL.createObjectURL(blob);
      
      // Generate filename with timestamp
      const timestamp = new Date().toISOString()
        .replace(/[:.]/g, '-')
        .slice(0, -5); // Remove milliseconds
      const filename = `lingohands-transcript-${timestamp}.txt`;
      
      // Create and trigger download
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      
      // Clean up URL
      URL.revokeObjectURL(url);
      
    } catch (error) {
      console.error('Failed to download transcript:', error);
    } finally {
      setIsDownloading(false);
    }
  };

  const buttonContainerStyles: React.CSSProperties = {
    display: 'flex',
    justifyContent: 'center',
  };

  const downloadIconStyles: React.CSSProperties = {
    width: '16px',
    height: '16px',
    marginRight: '8px',
  };

  return (
    <div style={buttonContainerStyles}>
      <Button
        onClick={handleDownload}
        disabled={tokens.length === 0 || isDownloading}
        variant="secondary"
        size="small"
      >
        <svg
          style={downloadIconStyles}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
          <polyline points="7,10 12,15 17,10"></polyline>
          <line x1="12" y1="15" x2="12" y2="3"></line>
        </svg>
        {isDownloading ? 'Downloading...' : 'Download Transcript'}
      </Button>
    </div>
  );
};
