// Caption Mount Component
// LingoHands MVP - Shadow DOM host for caption overlay in Meet tile

import * as React from 'react';
import { useEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { CaptionOverlay } from './CaptionOverlay';
import { AvatarOverlay } from './AvatarOverlay';
import { useCaptionStore } from '../../store/captionStore';

interface CaptionMountProps {
  targetElement?: HTMLElement; // Meet video tile element
}

export const CaptionMount: React.FC<CaptionMountProps> = ({ targetElement }) => {
  return (
    <>
      <CaptionOverlay />
      <AvatarOverlay />
    </>
  );
};

// Hook to mount caption overlay into a target element
export const useCaptionOverlay = (targetElement?: HTMLElement) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const rootRef = useRef<any>(null);

  useEffect(() => {
    if (!targetElement) return;

    // Create mount element
    const mountElement = document.createElement('div');
    mountElement.style.position = 'absolute';
    mountElement.style.top = '0';
    mountElement.style.left = '0';
    mountElement.style.width = '100%';
    mountElement.style.height = '100%';
    mountElement.style.pointerEvents = 'none';
    mountElement.style.zIndex = '1000';

    targetElement.appendChild(mountElement);
    mountRef.current = mountElement;

    // Create React root
    rootRef.current = createRoot(mountElement);

    // Render CaptionOverlay and AvatarOverlay with Zustand provider
    // Note: In a real implementation, you'd wrap with Zustand provider
    rootRef.current.render(
      <>
        <CaptionOverlay />
        <AvatarOverlay />
      </>
    );

    return () => {
      // Cleanup
      if (rootRef.current) {
        rootRef.current.unmount();
        rootRef.current = null;
      }
      if (mountRef.current && mountRef.current.parentNode) {
        mountRef.current.parentNode.removeChild(mountRef.current);
      }
      mountRef.current = null;
    };
  }, [targetElement]);

  return { mountElement: mountRef.current, root: rootRef.current };
};
