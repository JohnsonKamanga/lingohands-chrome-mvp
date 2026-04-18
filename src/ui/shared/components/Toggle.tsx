// Toggle Component
// LingoHands MVP - Atomic design system toggle with inline styles

import * as React from 'react';

export interface ToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  size?: 'small' | 'medium' | 'large';
  label?: string;
}

export const Toggle: React.FC<ToggleProps> = ({
  checked,
  onChange,
  disabled = false,
  size = 'medium',
  label,
}) => {
  const getSizeStyles = () => {
    switch (size) {
      case 'small':
        return {
          width: '36px',
          height: '20px',
          thumbSize: '16px',
          translateX: '16px',
        };
      case 'medium':
        return {
          width: '44px',
          height: '24px',
          thumbSize: '20px',
          translateX: '20px',
        };
      case 'large':
        return {
          width: '52px',
          height: '28px',
          thumbSize: '24px',
          translateX: '24px',
        };
      default:
        return {
          width: '44px',
          height: '24px',
          thumbSize: '20px',
          translateX: '20px',
        };
    }
  };

  const sizeStyles = getSizeStyles();

  const toggleStyles: React.CSSProperties = {
    position: 'relative',
    display: 'inline-block',
    width: sizeStyles.width,
    height: sizeStyles.height,
    cursor: disabled ? 'not-allowed' : 'pointer',
    opacity: disabled ? 0.6 : 1,
    pointerEvents: disabled ? 'none' : 'auto' as const,
  };

  const trackStyles: React.CSSProperties = {
    position: 'absolute',
    top: '0',
    left: '0',
    right: '0',
    bottom: '0',
    backgroundColor: checked ? '#1a73e8' : '#dadce0',
    transition: 'background-color 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
    borderRadius: '12px',
    boxShadow: checked ? '0 0 0 1px rgba(26, 115, 232, 0.3)' : 'inset 0 1px 2px rgba(0, 0, 0, 0.1)',
  };

  const thumbStyles: React.CSSProperties = {
    position: 'absolute',
    top: '50%',
    left: checked ? `calc(50% + ${parseInt(sizeStyles.translateX) / 2}px)` : '50%',
    transform: checked 
      ? `translate(-50%, -50%)` 
      : `translate(calc(-50% - ${parseInt(sizeStyles.translateX) / 2}px), -50%)`,
    width: sizeStyles.thumbSize,
    height: sizeStyles.thumbSize,
    backgroundColor: '#ffffff',
    transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
    borderRadius: '50%',
    boxShadow: '0 2px 4px rgba(0, 0, 0, 0.2)',
  };

  const containerStyles: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    fontSize: size === 'small' ? '14px' : size === 'large' ? '18px' : '16px',
    color: '#202124',
  };

  const labelStyles: React.CSSProperties = {
    cursor: disabled ? 'not-allowed' : 'pointer',
    userSelect: 'none',
  };

  const handleClick = () => {
    if (!disabled) {
      onChange(!checked);
    }
  };

  return (
    <div style={containerStyles}>
      <div
        style={toggleStyles}
        onClick={handleClick}
        onMouseEnter={(e) => {
          if (!disabled) {
            e.currentTarget.style.opacity = '0.8';
          }
        }}
        onMouseLeave={(e) => {
          if (!disabled) {
            e.currentTarget.style.opacity = '1';
          }
        }}
      >
        <div style={trackStyles}>
          <div style={thumbStyles} />
        </div>
      </div>
      {label && (
        <label style={labelStyles} onClick={handleClick}>
          {label}
        </label>
      )}
    </div>
  );
};
