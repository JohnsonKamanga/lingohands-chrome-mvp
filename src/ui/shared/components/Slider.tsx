// Slider Component
// LingoHands MVP - Atomic design system slider with Tailwind CSS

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
  const getSizeClasses = () => {
    switch (size) {
      case 'small':
        return {
          track: 'h-1',
          thumb: 'w-4 h-4',
          fontSize: 'text-sm',
        };
      case 'medium':
        return {
          track: 'h-1.5',
          thumb: 'w-5 h-5',
          fontSize: 'text-base',
        };
      case 'large':
        return {
          track: 'h-2',
          thumb: 'w-6 h-6',
          fontSize: 'text-lg',
        };
      default:
        return {
          track: 'h-1.5',
          thumb: 'w-5 h-5',
          fontSize: 'text-base',
        };
    }
  };

  const sizeClasses = getSizeClasses();

  const containerClasses = [
    'flex',
    'flex-col',
    'gap-2',
  ].join(' ');

  const labelContainerClasses = [
    'flex',
    'justify-between',
    'items-center',
  ].join(' ');

  const labelClasses = [
    sizeClasses.fontSize,
    'text-secondary-900',
    'font-medium',
  ].join(' ');

  const valueClasses = [
    sizeClasses.fontSize,
    'text-secondary-700',
    'font-semibold',
    'bg-primary-50',
    'px-2',
    'py-0.5',
    'rounded-full',
  ].join(' ');

  const sliderContainerClasses = [
    'relative',
    'w-full',
  ].join(' ');

  const trackClasses = [
    'w-full',
    sizeClasses.track,
    'bg-secondary-200',
    'rounded-full',
    'relative',
    disabled ? 'cursor-not-allowed' : 'cursor-pointer',
  ].join(' ');

  const progressClasses = [
    'h-full',
    'bg-primary-600',
    'rounded-full',
    'absolute',
    'left-0',
    'top-0',
    'transition-all',
    'duration-200',
    'ease-out',
  ].join(' ');

  const thumbClasses = [
    sizeClasses.thumb,
    'bg-white',
    'border-2',
    'border-primary-600',
    'rounded-full',
    'absolute',
    'top-1/2',
    '-translate-y-1/2',
    disabled ? 'cursor-not-allowed' : 'cursor-grab',
    'shadow-md',
    'transition-all',
    'duration-200',
    'ease-out',
  ].join(' ');

  const progressPercentage = ((value - min) / (max - min)) * 100;
  const thumbLeft = `${progressPercentage}%`;

  const handleMouseDown = (e: React.MouseEvent) => {
    if (disabled) return;
    
    const slider = e.currentTarget.parentElement;
    if (!slider) return;

    const handleMouseMove = (moveEvent: MouseEvent) => {
      const rect = slider.getBoundingClientRect();
      const percent = Math.max(0, Math.min(1, (moveEvent.clientX - rect.left) / rect.width));
      const newValue = min + Math.round((percent * (max - min)) / step) * step;
      onChange(newValue);
    };

    const handleMouseUp = () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (disabled) return;

    switch (e.key) {
      case 'ArrowLeft':
      case 'ArrowDown':
        e.preventDefault();
        onChange(Math.max(min, value - step));
        break;
      case 'ArrowRight':
      case 'ArrowUp':
        e.preventDefault();
        onChange(Math.min(max, value + step));
        break;
      case 'Home':
        e.preventDefault();
        onChange(min);
        break;
      case 'End':
        e.preventDefault();
        onChange(max);
        break;
    }
  };

  return (
    <div className={containerClasses}>
      {(label || showValue) && (
        <div className={labelContainerClasses}>
          {label && <span className={labelClasses}>{label}</span>}
          {showValue && <span className={valueClasses}>{value}</span>}
        </div>
      )}
      <div className={sliderContainerClasses}>
        <div
          className={trackClasses}
          onMouseDown={handleMouseDown}
          onKeyDown={handleKeyDown}
          tabIndex={disabled ? -1 : 0}
          role="slider"
          aria-valuemin={min}
          aria-valuemax={max}
          aria-valuenow={value}
          aria-label={label}
        >
          <div 
            className={progressClasses}
            style={{ width: `${progressPercentage}%` }}
          />
          <div 
            className={thumbClasses}
            style={{ left: thumbLeft }}
          />
        </div>
      </div>
    </div>
  );
};
