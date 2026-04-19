
// Caption Overlay Component
// LingoHands MVP - Floating caption band for Meet video tile

import * as React from 'react';
import { CaptionBand } from './CaptionBand';
import { useCaptionStore } from '../../store/captionStore';

export const CaptionOverlay: React.FC = () => {
  const { settings } = useCaptionStore();

  const position = settings.position || 'bottom';
  const isEnabled = settings.enabled !== false;

  if (!isEnabled) {
    return null;
  }

  const overlayStyle: React.CSSProperties = {
    position: 'absolute',
    left: '0',
    right: '0',
    height: '60px',
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    backdropFilter: 'blur(8px)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '8px 16px',
    boxSizing: 'border-box',
    pointerEvents: 'none',
    zIndex: 1001,
    ...(position === 'bottom' ? { bottom: '0' } : { top: '0' }),
  };

  return (
    <div style={overlayStyle}>
      <CaptionBand />
    </div>
  );
};
