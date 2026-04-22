// Caption Band Component
// LingoHands MVP - Scrollable list of caption chips with confidence hover

import * as React from "react";
import { useState, useRef, useEffect } from "react";
import { useCaptionStore, CaptionToken } from "../../store/captionStore";

interface CaptionChipProps {
  token: CaptionToken;
  onHover: (token: CaptionToken | null) => void;
}

const CaptionChip: React.FC<CaptionChipProps> = ({ token, onHover }) => {
  const isSign = "gloss" in token;
  const text = isSign ? token.gloss : token.word;

  const chipStyle: React.CSSProperties = {
    display: "inline-flex",
    alignItems: "center",
    padding: "4px 8px",
    margin: "0 4px",
    borderRadius: "16px",
    fontSize: "14px",
    fontWeight: "500",
    color: "white",
    backgroundColor: isSign ? "#3B82F6" : "#10B981",
    border: "none",
    cursor: "default",
    transition: "all 0.2s ease",
    position: "relative",
    maxWidth: "200px",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  };

  const handleMouseEnter = () => onHover(token);
  const handleMouseLeave = () => onHover(null);

  return (
    <span
      style={chipStyle}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      title={`${isSign ? "Sign Language" : "Speech"}: ${(token.confidence * 100).toFixed(1)}% confidence`}
    >
      {text}
    </span>
  );
};

interface ConfidenceBarProps {
  token: CaptionToken | null;
  position: { x: number; y: number };
}

const ConfidenceBar: React.FC<ConfidenceBarProps> = ({ token, position }) => {
  if (!token) return null;

  const isSign = "gloss" in token;
  const confidenceColor =
    token.confidence > 0.8
      ? "#10B981"
      : token.confidence > 0.6
        ? "#F59E0B"
        : "#EF4444";

  const barStyle: React.CSSProperties = {
    position: "absolute",
    left: `${position.x}px`,
    top: `${position.y}px`,
    transform: "translateX(-50%) translateY(-100%)",
    backgroundColor: "rgba(0, 0, 0, 0.9)",
    color: "white",
    padding: "4px 8px",
    borderRadius: "4px",
    fontSize: "12px",
    whiteSpace: "nowrap",
    zIndex: 1002,
    pointerEvents: "none",
  };

  return (
    <div style={barStyle}>
      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
        <span>{isSign ? "Sign" : "Speech"}</span>
        <div
          style={{
            width: "60px",
            height: "4px",
            backgroundColor: "rgba(255, 255, 255, 0.3)",
            borderRadius: "2px",
            overflow: "hidden",
          }}
        >
          <div
            style={{
              width: `${token.confidence * 100}%`,
              height: "100%",
              backgroundColor: confidenceColor,
              borderRadius: "2px",
              transition: "width 0.3s ease",
            }}
          />
        </div>
        <span style={{ color: confidenceColor, fontWeight: "bold" }}>
          {(token.confidence * 100).toFixed(0)}%
        </span>
      </div>
    </div>
  );
};

export const CaptionBand: React.FC = () => {
  const [stale, setStale] = useState(false);
  const staleTimeoutRef = useRef<number | null>(null);

  const { tokens, settings } = useCaptionStore();
  const [hoveredToken, setHoveredToken] = useState<CaptionToken | null>(null);
  const [confidenceBarPosition, setConfidenceBarPosition] = useState({
    x: 0,
    y: 0,
  });
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [shouldAutoScroll, setShouldAutoScroll] = useState(true);

  // Handle stale state for single-word display
  useEffect(() => {
    if (settings.showLatestOnly && tokens.length > 0) {
      setStale(false);
      if (staleTimeoutRef.current) {
        window.clearTimeout(staleTimeoutRef.current);
      }
      staleTimeoutRef.current = window.setTimeout(() => {
        setStale(true);
      }, 3000); // Clear after 3 seconds of inactivity
    }
  }, [tokens, settings.showLatestOnly]);

  // Auto-scroll to bottom when new captions arrive
  useEffect(() => {
    if (shouldAutoScroll && scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop =
        scrollContainerRef.current.scrollHeight;
    }
  }, [tokens, shouldAutoScroll]);

  const handleScroll = () => {
    if (scrollContainerRef.current) {
      const { scrollTop, scrollHeight, clientHeight } =
        scrollContainerRef.current;
      const isAtBottom = scrollTop + clientHeight >= scrollHeight - 10;
      setShouldAutoScroll(isAtBottom);
    }
  };

  const handleChipHover = (
    token: CaptionToken | null,
    event?: React.MouseEvent,
  ) => {
    setHoveredToken(token);

    if (token && event) {
      const rect = (event.target as HTMLElement).getBoundingClientRect();
      setConfidenceBarPosition({
        x: rect.left + rect.width / 2,
        y: rect.top - 8,
      });
    }
  };

  const bandStyle: React.CSSProperties = {
    width: "100%",
    height: "100%",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    position: "relative",
  };

  const scrollContainerStyle: React.CSSProperties = {
    width: "100%",
    height: "100%",
    overflowX: "auto",
    overflowY: "hidden",
    display: "flex",
    alignItems: "center",
    justifyContent: "center", // Center the single chip
    padding: "0 8px",
    scrollbarWidth: "none", // Firefox
    msOverflowStyle: "none", // IE/Edge
  };

  // Logic to determine which tokens to display
  const tokensToDisplay = React.useMemo(() => {
    if (stale) return [];
    if (settings.showLatestOnly && tokens.length > 0) {
      return [tokens[tokens.length - 1]];
    }
    return tokens;
  }, [tokens, settings.showLatestOnly, stale]);

  // Hide scrollbar for Webkit browsers
  const scrollBarStyle = `
    .caption-scroll::-webkit-scrollbar {
      display: none;
    }
  `;

  return (
    <>
      <style>{scrollBarStyle}</style>
      <div style={bandStyle}>
        <div
          ref={scrollContainerRef}
          className="caption-scroll"
          style={scrollContainerStyle}
          onScroll={handleScroll}
        >
          {tokensToDisplay.length === 0 ? (
            <span
              style={{
                color: "rgba(255, 255, 255, 0.6)",
                fontSize: "14px",
                fontStyle: "italic",
              }}
            >
              Waiting for captions...
            </span>
          ) : (
            tokensToDisplay.map((token, index) => (
              <CaptionChip
                key={`${token.timestampMs}-${index}`}
                token={token}
                onHover={(token) => handleChipHover(token)}
              />
            ))
          )}
        </div>
      </div>

      {/* Confidence tooltip */}
      <ConfidenceBar token={hoveredToken} position={confidenceBarPosition} />
    </>
  );
};
