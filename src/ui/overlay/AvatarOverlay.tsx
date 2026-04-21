
// Avatar Overlay Component
// LingoHands MVP - React component for displaying avatar in web overlay

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

interface AvatarOverlayProps {
  visible?: boolean;
  width?: number;
  height?: number;
  className?: string;
}

export const AvatarOverlay: React.FC<AvatarOverlayProps> = ({
  visible = true,
  width = 300,
  height = 400,
  className = ''
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const avatarWorkerRef = useRef<Worker | null>(null);

  useEffect(() => {
    if (!visible) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    // Initialize avatar worker
    const initializeAvatar = async () => {
      try {
        setIsLoading(true);
        setError(null);

        // Create worker
        const workerUrl = chrome?.runtime?.getURL?.('src/workers/avatar.worker.ts') || 
                         '../workers/avatar.worker.ts';
        
        const worker = new Worker(workerUrl, { type: 'module' });
        avatarWorkerRef.current = worker;

        // Set up message handler
        worker.onmessage = (event: MessageEvent) => {
          const { type, imageData, error: workerError } = event.data;
          
          switch (type) {
            case 'renderResult':
              if (workerError) {
                console.error('Avatar worker error:', workerError);
                setError(workerError);
                setIsLoading(false);
              } else if (imageData && canvas) {
                // Display the rendered frame
                const ctx = canvas.getContext('2d');
                if (ctx) {
                  ctx.clearRect(0, 0, canvas.width, canvas.height);
                  ctx.drawImage(imageData, 0, 0, canvas.width, canvas.height);
                  setIsLoading(false);
                }
              }
              break;
            default:
              console.log('Avatar worker message:', type);
          }
        };

        // Initialize worker
        worker.postMessage({
          type: 'init',
          data: { width: 256, height: 256 }
        });

        console.log('Avatar overlay: Worker initialized');
      } catch (err) {
        console.error('Avatar overlay: Failed to initialize:', err);
        setError(err instanceof Error ? err.message : 'Failed to initialize avatar');
        setIsLoading(false);
      }
    };

    initializeAvatar();

    // Cleanup
    return () => {
      if (avatarWorkerRef.current) {
        avatarWorkerRef.current.postMessage({ type: 'dispose' });
        avatarWorkerRef.current.terminate();
        avatarWorkerRef.current = null;
      }
    };
  }, [visible]);

  // Handle landmark updates (this would come from parent component or context)
  const updateLandmarks = (landmarks: any) => {
    if (avatarWorkerRef.current) {
      avatarWorkerRef.current.postMessage({
        type: 'updateLandmarks',
        data: landmarks
      });
    }
  };

  if (!visible) {
    return null;
  }

  return (
    <div 
      className={`avatar-overlay ${className}`}
      style={{
        position: 'fixed',
        top: '10px',
        right: '10px',
        width: `${width}px`,
        height: `${height}px`,
        background: 'rgba(0, 0, 0, 0.8)',
        border: '2px solid rgba(255, 255, 255, 0.3)',
        borderRadius: '10px',
        zIndex: 2147483646,
        pointerEvents: 'none',
        overflow: 'hidden'
      }}
    >
      <div
        style={{
          position: 'absolute',
          top: '20px',
          right: '20px',
          width: `${width - 40}px`,
          height: `${height - 40}px`,
          background: 'rgba(0, 0, 0, 0.9)',
          borderRadius: '8px',
          overflow: 'hidden'
        }}
      >
        {isLoading && (
          <div
            style={{
              position: 'absolute',
              top: '50%',
              left: '50%',
              transform: 'translate(-50%, -50%)',
              color: 'white',
              fontFamily: 'Arial, sans-serif',
              fontSize: '14px',
              textAlign: 'center'
            }}
          >
            Avatar Loading...
          </div>
        )}
        
        {error && (
          <div
            style={{
              position: 'absolute',
              top: '50%',
              left: '50%',
              transform: 'translate(-50%, -50%)',
              color: '#ff6b6b',
              fontFamily: 'Arial, sans-serif',
              fontSize: '12px',
              textAlign: 'center',
              padding: '10px'
            }}
          >
            Avatar Error: {error}
          </div>
        )}
        
        <canvas
          ref={canvasRef}
          width={256}
          height={256}
          style={{
            width: '100%',
            height: '100%',
            borderRadius: '8px',
            background: 'rgba(255, 0, 0, 0.1)',
            display: isLoading || error ? 'none' : 'block'
          }}
        />
      </div>
    </div>
  );
};
