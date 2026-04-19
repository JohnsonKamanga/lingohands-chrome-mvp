// Toggle Component
// LingoHands MVP - Atomic design system toggle with Tailwind CSS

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
  const getSizeClasses = () => {
    switch (size) {
      case 'small':
        return {
          track: 'w-9 h-5',
          thumb: 'w-4 h-4 translate-x-4',
        };
      case 'medium':
        return {
          track: 'w-11 h-6',
          thumb: 'w-5 h-5 translate-x-5',
        };
      case 'large':
        return {
          track: 'w-13 h-7',
          thumb: 'w-6 h-6 translate-x-6',
        };
      default:
        return {
          track: 'w-11 h-6',
          thumb: 'w-5 h-5 translate-x-5',
        };
    }
  };

  const sizeClasses = getSizeClasses();

  const trackClasses = [
    'relative',
    'rounded-full',
    'transition-colors',
    'duration-200',
    'ease-in-out',
    sizeClasses.track,
    checked ? 'bg-primary-600' : 'bg-secondary-300',
    disabled ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer',
  ].join(' ');

  const thumbClasses = [
    'absolute',
    'top-1/2',
    'left-0.5',
    '-translate-y-1/2',
    'bg-white',
    'rounded-full',
    'shadow-md',
    'transition-transform',
    'duration-200',
    'ease-in-out',
    sizeClasses.thumb,
    checked ? sizeClasses.thumb : '',
  ].join(' ');

  const containerClasses = [
    'flex',
    'items-center',
    'gap-2',
  ].join(' ');

  const labelClasses = [
    'text-sm',
    'text-secondary-900',
    disabled ? 'cursor-not-allowed' : 'cursor-pointer',
    'select-none',
  ].join(' ');

  const handleClick = () => {
    if (!disabled) {
      onChange(!checked);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!disabled && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      onChange(!checked);
    }
  };

  return (
    <div className={containerClasses}>
      <div
        className={trackClasses}
        onClick={handleClick}
        role="switch"
        aria-checked={checked}
        tabIndex={disabled ? -1 : 0}
        onKeyDown={handleKeyDown}
      >
        <div className={thumbClasses} />
      </div>
      {label && (
        <span className={labelClasses} onClick={handleClick}>
          {label}
        </span>
      )}
    </div>
  );
};
