// Select Component
// LingoHands MVP - Atomic design system select with inline styles

import * as React from 'react';

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  disabled?: boolean;
  size?: 'small' | 'medium' | 'large';
  placeholder?: string;
  label?: string;
}

export const Select: React.FC<SelectProps> = ({
  value,
  onChange,
  options,
  disabled = false,
  size = 'medium',
  placeholder,
  label,
}) => {
  const getSizeStyles = () => {
    switch (size) {
      case 'small':
        return {
          padding: '8px 12px',
          fontSize: '14px',
          lineHeight: '20px',
          minHeight: '36px',
        };
      case 'medium':
        return {
          padding: '12px 16px',
          fontSize: '16px',
          lineHeight: '24px',
          minHeight: '44px',
        };
      case 'large':
        return {
          padding: '16px 20px',
          fontSize: '18px',
          lineHeight: '26px',
          minHeight: '52px',
        };
      default:
        return {
          padding: '12px 16px',
          fontSize: '16px',
          lineHeight: '24px',
          minHeight: '44px',
        };
    }
  };

  const sizeStyles = getSizeStyles();

  const containerStyles: React.CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
    fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    color: '#202124',
    opacity: disabled ? 0.6 : 1,
  };

  const labelStyles: React.CSSProperties = {
    fontSize: size === 'small' ? '14px' : size === 'large' ? '18px' : '16px',
    fontWeight: '500',
    color: '#5f6368',
  };

  const selectWrapperStyles: React.CSSProperties = {
    position: 'relative',
    width: '100%',
  };

  const selectStyles: React.CSSProperties = {
    width: '100%',
    minHeight: sizeStyles.minHeight,
    padding: sizeStyles.padding,
    fontSize: sizeStyles.fontSize,
    lineHeight: sizeStyles.lineHeight,
    fontFamily: 'inherit',
    color: value ? '#202124' : '#5f6368',
    backgroundColor: '#ffffff',
    border: '1px solid #dadce0',
    borderRadius: '6px',
    cursor: disabled ? 'not-allowed' : 'pointer',
    outline: 'none',
    transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
    boxShadow: '0 1px 2px rgba(0, 0, 0, 0.05)',
    appearance: 'none',
    backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24' fill='none' stroke='%235f6368' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6,9 12,15 18,9'%3E%3C/polyline%3E%3C/svg%3E")`,
    backgroundRepeat: 'no-repeat',
    backgroundPosition: 'right 12px center',
    backgroundSize: '20px',
    paddingRight: '44px',
  };

  const arrowStyles: React.CSSProperties = {
    position: 'absolute',
    right: '12px',
    top: '50%',
    transform: 'translateY(-50%)',
    width: '20px',
    height: '20px',
    pointerEvents: 'none' as const,
    opacity: disabled ? 0.6 : 1,
  };

  const handleFocus = (e: React.FocusEvent<HTMLSelectElement>) => {
    if (!disabled) {
      e.target.style.borderColor = '#1a73e8';
      e.target.style.boxShadow = '0 0 0 3px rgba(26, 115, 232, 0.1)';
    }
  };

  const handleBlur = (e: React.FocusEvent<HTMLSelectElement>) => {
    if (!disabled) {
      e.target.style.borderColor = '#dadce0';
      e.target.style.boxShadow = '0 1px 2px rgba(0, 0, 0, 0.05)';
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    onChange(e.target.value);
  };

  return (
    <div style={containerStyles}>
      {label && (
        <label style={labelStyles}>
          {label}
        </label>
      )}
      <div style={selectWrapperStyles}>
        <select
          value={value}
          onChange={handleChange}
          disabled={disabled}
          onFocus={handleFocus}
          onBlur={handleBlur}
          style={selectStyles}
        >
          {placeholder && (
            <option value="" disabled>
              {placeholder}
            </option>
          )}
          {options.map((option) => (
            <option
              key={option.value}
              value={option.value}
              disabled={option.disabled}
            >
              {option.label}
            </option>
          ))}
        </select>
        <div style={arrowStyles}>
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#5f6368"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <polyline points="6,9 12,15 18,9"></polyline>
          </svg>
        </div>
      </div>
    </div>
  );
};
