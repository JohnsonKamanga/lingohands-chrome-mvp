// Button Component
// LingoHands MVP - Atomic design system button with inline styles

import * as React from 'react';

export interface ButtonProps {
  children: React.ReactNode;
  variant?: 'primary' | 'secondary' | 'danger';
  size?: 'small' | 'medium' | 'large';
  disabled?: boolean;
  onClick?: () => void;
  type?: 'button' | 'submit' | 'reset';
}

export const Button: React.FC<ButtonProps> = ({
  children,
  variant = 'primary',
  size = 'medium',
  disabled = false,
  onClick,
  type = 'button',
}) => {
  const getVariantStyles = () => {
    switch (variant) {
      case 'primary':
        return {
          backgroundColor: '#1a73e8',
          color: '#ffffff',
          border: '1px solid #1a73e8',
        };
      case 'secondary':
        return {
          backgroundColor: '#f1f3f4',
          color: '#202124',
          border: '1px solid #dadce0',
        };
      case 'danger':
        return {
          backgroundColor: '#ea4335',
          color: '#ffffff',
          border: '1px solid #ea4335',
        };
      default:
        return {
          backgroundColor: '#1a73e8',
          color: '#ffffff',
          border: '1px solid #1a73e8',
        };
    }
  };

  const getSizeStyles = () => {
    switch (size) {
      case 'small':
        return {
          padding: '8px 16px',
          fontSize: '14px',
          lineHeight: '20px',
        };
      case 'medium':
        return {
          padding: '12px 24px',
          fontSize: '16px',
          lineHeight: '24px',
        };
      case 'large':
        return {
          padding: '16px 32px',
          fontSize: '18px',
          lineHeight: '26px',
        };
      default:
        return {
          padding: '12px 24px',
          fontSize: '16px',
          lineHeight: '24px',
        };
    }
  };

  const baseStyles = {
    ...getVariantStyles(),
    ...getSizeStyles(),
    borderRadius: '6px',
    cursor: disabled ? 'not-allowed' : 'pointer',
    fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    fontWeight: '500',
    transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
    boxShadow: '0 1px 2px rgba(0, 0, 0, 0.1)',
    outline: 'none',
    opacity: disabled ? 0.6 : 1,
    pointerEvents: disabled ? ('none' as const) : ('auto' as const),
  };

  
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      style={baseStyles}
      onMouseEnter={(e) => {
        if (!disabled) {
          e.currentTarget.style.transform = 'translateY(-1px)';
          e.currentTarget.style.boxShadow = '0 2px 4px rgba(0, 0, 0, 0.15)';
        }
      }}
      onMouseLeave={(e) => {
        if (!disabled) {
          e.currentTarget.style.transform = 'translateY(0)';
          e.currentTarget.style.boxShadow = '0 1px 2px rgba(0, 0, 0, 0.1)';
        }
      }}
      onMouseDown={(e) => {
        if (!disabled) {
          e.currentTarget.style.transform = 'translateY(0)';
          e.currentTarget.style.boxShadow = '0 1px 2px rgba(0, 0, 0, 0.1)';
        }
      }}
      onFocus={(e) => {
        if (!disabled) {
          e.currentTarget.style.boxShadow = '0 0 0 3px rgba(26, 115, 232, 0.3)';
        }
      }}
      onBlur={(e) => {
        if (!disabled) {
          e.currentTarget.style.boxShadow = '0 1px 2px rgba(0, 0, 0, 0.1)';
        }
      }}
    >
      {children}
    </button>
  );
};
