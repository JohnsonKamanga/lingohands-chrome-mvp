// Slider Component
// LingoHands MVP - Atomic design system slider with inline styles

import * as React from 'react';

export interface SliderProps {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
  size?: 'small' | 'medium' | 'large';
  label?: string;
  showValue?: boolean;
}

export const Slider: React.FC<SliderProps> = ({
  value,
  onChange,
  min = 0,
  max = 100,
  step = 1,
  disabled = false,
  size = 'medium',
  label,
  showValue = true,
}) => {
  const getSizeStyles = () => {
    switch (size) {
      case 'small':
        return {
          trackHeight: '4px',
          thumbSize: '16px',
          fontSize: '14px',
        };
      case 'medium':
        return {
          trackHeight: '6px',
          thumbSize: '20px',
          fontSize: '16px',
        };
      case 'large':
        return {
          trackHeight: '8px',
          thumbSize: '24px',
          fontSize: '18px',
        };
      default:
        return {
          trackHeight: '6px',
          thumbSize: '20px',
          fontSize: '16px',
        };
    }
  };

  const sizeStyles = getSizeStyles();

  const containerStyles: React.CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
    fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    color: '#202124',
    opacity: disabled ? 0.6 : 1,
    pointerEvents: disabled ? 'none' : 'auto' as const,
  };

  const labelContainerStyles: React.CSSProperties = {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    fontSize: sizeStyles.fontSize,
  };

  const labelStyles: React.CSSProperties = {
    fontWeight: '500',
    color: '#5f6368',
  };

  const valueStyles: React.CSSProperties = {
    fontWeight: '600',
    color: '#1a73e8',
    minWidth: '48px',
    textAlign: 'right' as const,
  };

  const sliderContainerStyles: React.CSSProperties = {
    position: 'relative',
    width: '100%',
    height: sizeStyles.thumbSize,
    display: 'flex',
    alignItems: 'center',
  };

  const trackStyles: React.CSSProperties = {
    position: 'absolute',
    width: '100%',
    height: sizeStyles.trackHeight,
    backgroundColor: '#dadce0',
    borderRadius: '2px',
    top: '50%',
    transform: 'translateY(-50%)',
  };

  const progressStyles: React.CSSProperties = {
    position: 'absolute',
    height: sizeStyles.trackHeight,
    backgroundColor: '#1a73e8',
    borderRadius: '2px',
    top: '50%',
    transform: 'translateY(-50%)',
    left: '0',
    width: `${((value - min) / (max - min)) * 100}%`,
    transition: 'width 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
  };

  const inputStyles: React.CSSProperties = {
    position: 'absolute',
    width: '100%',
    height: sizeStyles.thumbSize,
    opacity: '0',
    cursor: disabled ? 'not-allowed' : 'pointer',
    zIndex: 2,
  };

  const thumbStyles: React.CSSProperties = {
    position: 'absolute',
    width: sizeStyles.thumbSize,
    height: sizeStyles.thumbSize,
    backgroundColor: '#ffffff',
    border: '2px solid #1a73e8',
    borderRadius: '50%',
    top: '50%',
    transform: 'translate(-50%, -50%)',
    left: `${((value - min) / (max - min)) * 100}%`,
    boxShadow: '0 2px 4px rgba(0, 0, 0, 0.2)',
    transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
    pointerEvents: 'none' as const,
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newValue = parseFloat(e.target.value);
    if (!isNaN(newValue)) {
      onChange(newValue);
    }
  };

  const handleThumbHover = (isHovering: boolean) => {
    if (!disabled) {
      const thumb = document.querySelector('[data-slider-thumb]') as HTMLElement;
      if (thumb) {
        thumb.style.transform = isHovering 
          ? `translate(-50%, -50%) scale(1.1)` 
          : 'translate(-50%, -50%) scale(1)';
        thumb.style.boxShadow = isHovering 
          ? '0 4px 8px rgba(0, 0, 0, 0.3)' 
          : '0 2px 4px rgba(0, 0, 0, 0.2)';
      }
    }
  };

  return (
    <div style={containerStyles}>
      {(label || showValue) && (
        <div style={labelContainerStyles}>
          {label && <span style={labelStyles}>{label}</span>}
          {showValue && <span style={valueStyles}>{value}</span>}
        </div>
      )}
      <div style={sliderContainerStyles}>
        <div style={trackStyles} />
        <div style={progressStyles} />
        <div 
          style={thumbStyles}
          data-slider-thumb
          onMouseEnter={() => handleThumbHover(true)}
          onMouseLeave={() => handleThumbHover(false)}
        />
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          disabled={disabled}
          onChange={handleInputChange}
          style={inputStyles}
        />
      </div>
    </div>
  );
};
