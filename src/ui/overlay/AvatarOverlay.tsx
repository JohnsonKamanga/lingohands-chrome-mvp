import React, { useEffect, useRef, useState } from "react";
import { AvatarRenderer } from "../../avatar/AvatarRenderer";
import { useCaptionStore } from "../../store/captionStore";

export const AvatarOverlay: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<AvatarRenderer | null>(null);
  const { tokens } = useCaptionStore();
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    if (!canvasRef.current) return;

    const initRenderer = async () => {
      const renderer = new AvatarRenderer({ width: 320, height: 240 });
      rendererRef.current = renderer;

      try {
        console.log("[AvatarOverlay] Initializing renderer...");
        const modelUrl = (globalThis as any).chrome?.runtime?.getURL(
          "684c0f35-ba0b-48e0-ab19-db572ea748d3.glb",
        );
        await renderer.init(canvasRef.current!, modelUrl);
        console.log(
          "[AvatarOverlay] Renderer initialized with model:",
          modelUrl,
        );

        // Ensure model triggers its idle state
        renderer.getAvatarModel()?.triggerSign("idle");

        renderer.startAnimation(() => {
          renderer.render();
        });

        setIsLoaded(true);
      } catch (err) {
        console.error("AvatarOverlay initialization failed", err);
      }
    };

    initRenderer();

    return () => {
      if (rendererRef.current) {
        rendererRef.current.dispose();
      }
    };
  }, []);

  // Listen to new sign tokens coming from Python WebSocket (via Zustand store)
  useEffect(() => {
    if (!isLoaded || tokens.length === 0) return;

    const latestToken = tokens[tokens.length - 1];
    // Check both 'gloss' (from signs) and 'word' (from voice)
    const triggerWord = (latestToken as any).gloss || (latestToken as any).word;
    
    if (triggerWord) {
      console.log(`[AvatarOverlay] Triggering sign: ${triggerWord}`);
      
      const model = rendererRef.current?.getAvatarModel();
      if (model) {
        model.triggerSign(triggerWord);
        
        // Wait 1.5s, then return to idle
        setTimeout(() => {
          model.triggerSign("idle");
        }, 1500);
      }
    }
  }, [tokens, isLoaded]);

  return (
    <div
      className="avatar-overlay-container"
      style={{
        position: "absolute",
        bottom: "20px",
        right: "20px",
        width: "320px",
        height: "240px",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        alignItems: "center",
        background: "rgba(0,0,0,0.3)",
        pointerEvents: "none",
        borderRadius: "12px",
        border: "2px solid #334155", // Slate-700
        overflow: "hidden",
        boxShadow: "0 10px 15px -3px rgba(0, 0, 0, 0.4)",
      }}
    >
      <canvas
        ref={canvasRef}
        width={320}
        height={240}
        style={{ width: "100%", height: "100%" }}
      />
      {!isLoaded && (
        <div
          style={{
            position: "absolute",
            top: "50%",
            left: "50%",
            transform: "translate(-50%, -50%)",
            color: "white",
          }}
        >
          Loading Avatar...
        </div>
      )}
    </div>
  );
};
