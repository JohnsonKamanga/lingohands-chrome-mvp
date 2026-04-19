// Caption Mount Component
// LingoHands MVP - Shadow DOM host for caption overlay in Meet tile

import * as React from 'react';
import { useEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { CaptionOverlay } from './CaptionOverlay';
import { useCaptionStore } from '../../store/captionStore';

interface CaptionMountProps {
  targetElement?: HTMLElement; // Meet video tile element
}

export const CaptionMount: React.FC<CaptionMountProps> = ({ targetElement }) => {
  const shadowHostRef = useRef<HTMLDivElement>(null);
  const reactRootRef = useRef<any>(null);
  const { tokens, settings } = useCaptionStore();

  useEffect(() => {
    if (!shadowHostRef.current) return;

    // Create shadow DOM
    const shadowRoot = shadowHostRef.current.attachShadow({ mode: 'open' });

    // Inject styles into shadow DOM
    const style = document.createElement('style');
    style.textContent = `
      :host {
        position: absolute;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        pointer-events: none;
        z-index: 1000;
      }
      
      .caption-overlay-container {
        position: absolute;
        width: 100%;
        height: 100%;
        pointer-events: none;
      }
    `;
    shadowRoot.appendChild(style);

    // Create container for React app
    const container = document.createElement('div');
    container.className = 'caption-overlay-container';
    shadowRoot.appendChild(container);

    // Create React root in shadow DOM
    reactRootRef.current = createRoot(container);

    return () => {
      // Cleanup
      if (reactRootRef.current) {
        reactRootRef.current.unmount();
        reactRootRef.current = null;
      }
    };
  }, []);

  // This component is just a host - the actual rendering happens in shadow DOM
  return <div ref={shadowHostRef} style={{ display: 'none' }} />;
};

// Hook to mount caption overlay into a target element
export const useCaptionOverlay = (targetElement?: HTMLElement) => {
  const mountRef = useRef<HTMLDivElement>(null);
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

    // Render CaptionOverlay with Zustand provider
    // Note: In a real implementation, you'd wrap with Zustand provider
    rootRef.current.render(<CaptionOverlay />);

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
