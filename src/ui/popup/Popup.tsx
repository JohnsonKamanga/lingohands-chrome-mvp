// Popup Component
// LingoHands MVP - Main popup interface as status and transcript dashboard

import * as React from 'react';
import { createRoot } from 'react-dom/client';
import { StatusBar } from './StatusBar';
import { TranscriptPanel } from './TranscriptPanel';
import { DownloadButton } from './DownloadButton';
import { QuickSettings } from './QuickSettings';

export const Popup: React.FC = () => {
  const containerStyles: React.CSSProperties = {
    width: '360px',
    minHeight: '480px',
    maxHeight: '600px',
    backgroundColor: '#ffffff',
    borderRadius: '8px',
    boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)',
    fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    fontSize: '14px',
    color: '#202124',
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
  };

  const headerStyles: React.CSSProperties = {
    padding: '16px',
    borderBottom: '1px solid #dadce0',
    backgroundColor: '#f8f9fa',
  };

  const titleStyles: React.CSSProperties = {
    margin: '0',
    fontSize: '18px',
    fontWeight: '600',
    color: '#202124',
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
  };

  const logoStyles: React.CSSProperties = {
    width: '24px',
    height: '24px',
    backgroundColor: '#1a73e8',
    borderRadius: '50%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: '#ffffff',
    fontSize: '12px',
    fontWeight: 'bold',
  };

  const contentStyles: React.CSSProperties = {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
  };

  const mainContentStyles: React.CSSProperties = {
    flex: 1,
    padding: '16px',
    display: 'flex',
    flexDirection: 'column',
    gap: '16px',
    overflow: 'hidden',
  };

  const footerStyles: React.CSSProperties = {
    padding: '16px',
    borderTop: '1px solid #dadce0',
    backgroundColor: '#f8f9fa',
  };

  const optionsLinkStyles: React.CSSProperties = {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    color: '#1a73e8',
    textDecoration: 'none',
    fontSize: '13px',
    fontWeight: '500',
    cursor: 'pointer',
    transition: 'color 0.2s ease',
  };

  const handleOptionsClick = () => {
    chrome.runtime.openOptionsPage();
  };

  return (
    <div style={containerStyles}>
      {/* Header */}
      <div style={headerStyles}>
        <h1 style={titleStyles}>
          <div style={logoStyles}>
            L
          </div>
          LingoHands
        </h1>
      </div>

      {/* Content */}
      <div style={contentStyles}>
        <div style={mainContentStyles}>
          {/* Status Bar */}
          <StatusBar />

          {/* Transcript Panel */}
          <TranscriptPanel />

          {/* Download Button */}
          <DownloadButton />
        </div>

        {/* Quick Settings */}
        <QuickSettings />
      </div>

      {/* Footer */}
      <div style={footerStyles}>
        <a 
          style={optionsLinkStyles}
          onClick={handleOptionsClick}
          onMouseEnter={(e) => {
            e.currentTarget.style.color = '#1557b0';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.color = '#1a73e8';
          }}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="3"></circle>
            <path d="M12 1v6m0 6v6m4.22-13.22l4.24 4.24M1.54 9.96l4.24 4.24M20.46 14.04l-4.24 4.24M7.04 1.54L2.8 5.78"></path>
          </svg>
          Open Options
        </a>
      </div>
    </div>
  );
};

// Mount the React app
const container = document.getElementById('root');
if (container) {
  const root = createRoot(container);
  root.render(<Popup />);
}
