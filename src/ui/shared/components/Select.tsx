// Select Component
// LingoHands MVP - Atomic design system select with Tailwind CSS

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
  const getSizeClasses = () => {
    switch (size) {
      case 'small':
        return {
          padding: 'px-3 py-2',
          fontSize: 'text-sm',
          minHeight: 'h-9',
        };
      case 'medium':
        return {
          padding: 'px-4 py-3',
          fontSize: 'text-base',
          minHeight: 'h-11',
        };
      case 'large':
        return {
          padding: 'px-5 py-4',
          fontSize: 'text-lg',
          minHeight: 'h-13',
        };
      default:
        return {
          padding: 'px-4 py-3',
          fontSize: 'text-base',
          minHeight: 'h-11',
        };
    }
  };

  const sizeClasses = getSizeClasses();

  const containerClasses = [
    'flex',
    'flex-col',
    'gap-1.5',
  ].join(' ');

  const labelClasses = [
    'text-sm',
    'text-secondary-900',
    'font-medium',
  ].join(' ');

  const selectClasses = [
    'w-full',
    sizeClasses.padding,
    sizeClasses.fontSize,
    sizeClasses.minHeight,
    'border',
    'border-secondary-300',
    'rounded-lg',
    'bg-white',
    'text-secondary-900',
    disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer',
    'transition-all',
    'duration-200',
    'appearance-none',
    'bg-no-repeat',
    'bg-right-4',
    'bg-center',
    'pr-10',
    'focus:outline-none',
    'focus:ring-2',
    'focus:ring-primary-500',
    'focus:border-primary-600',
    'focus:ring-offset-2',
    'bg-[url("data:image/svg+xml,%3Csvg%20width%3D%2712%27%20height%3D%278%27%20viewBox%3D%270%200%2012%208%27%20fill%3D%27none%27%20xmlns%3D%27http://www.w3.org/2000/svg%27%3E%3Cpath%20d%3D%27M1%201L6%206L11%201%27%20stroke%3D%27%235f6368%27%20stroke-width%3D%272%27%20stroke-linecap%3D%27round%27%20stroke-linejoin%3D%27round%27%2F%3E%3C%2Fsvg%3E")]',
    'bg-[length:12px_8px]',
  ].join(' ');

  return (
    <div className={containerClasses}>
      {label && <label className={labelClasses}>{label}</label>}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        className={selectClasses}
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
    </div>
  );
};
