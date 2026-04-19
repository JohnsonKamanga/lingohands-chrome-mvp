// Popup Component
// LingoHands MVP - Main popup interface as status and transcript dashboard

import * as React from 'react';
import { createRoot } from 'react-dom/client';
import { StatusBar } from './StatusBar';
import { TranscriptPanel } from './TranscriptPanel';
import { DownloadButton } from './DownloadButton';
import { QuickSettings } from './QuickSettings';

export const Popup: React.FC = () => {
  const containerClasses = [
    'w-90',
    'min-h-120',
    'max-h-150',
    'bg-white',
    'rounded-lg',
    'shadow-lg',
    'text-sm',
    'text-secondary-900',
    'flex',
    'flex-col',
    'overflow-hidden',
    'font-sans',
  ].join(' ');

  const headerClasses = [
    'p-4',
    'border-b',
    'border-secondary-200',
    'bg-secondary-50',
  ].join(' ');

  const titleClasses = [
    'm-0',
    'text-lg',
    'font-semibold',
    'text-secondary-900',
    'flex',
    'items-center',
    'gap-2',
  ].join(' ');

  const logoClasses = [
    'w-6',
    'h-6',
    'bg-primary-600',
    'rounded-full',
    'flex',
    'items-center',
    'justify-center',
    'text-white',
    'text-xs',
    'font-bold',
  ].join(' ');

  const contentClasses = [
    'flex-1',
    'flex',
    'flex-col',
    'overflow-hidden',
  ].join(' ');

  const mainContentClasses = [
    'flex-1',
    'p-4',
    'flex',
    'flex-col',
    'gap-4',
    'overflow-hidden',
  ].join(' ');

  const footerClasses = [
    'p-4',
    'border-t',
    'border-secondary-200',
    'bg-secondary-50',
  ].join(' ');

  const optionsLinkClasses = [
    'inline-flex',
    'items-center',
    'gap-1.5',
    'text-primary-600',
    'no-underline',
    'text-xs',
    'font-medium',
    'cursor-pointer',
    'transition-colors',
    'duration-200',
    'hover:text-primary-700',
  ].join(' ');

  const handleOptionsClick = () => {
    chrome.runtime.openOptionsPage();
  };

  return (
    <div className={containerClasses}>
      {/* Header */}
      <div className={headerClasses}>
        <h1 className={titleClasses}>
          <div className={logoClasses}>
            L
          </div>
          LingoHands
        </h1>
      </div>

      {/* Content */}
      <div className={contentClasses}>
        <div className={mainContentClasses}>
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
      <div className={footerClasses}>
        <a 
          className={optionsLinkClasses}
          onClick={handleOptionsClick}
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
