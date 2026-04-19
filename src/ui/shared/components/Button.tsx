// Button Component
// LingoHands MVP - Atomic design system button with Tailwind CSS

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
  const getVariantClasses = () => {
    switch (variant) {
      case 'primary':
        return disabled
          ? 'bg-secondary-300 text-secondary-500 border-secondary-300'
          : 'bg-primary-600 hover:bg-primary-700 text-white border-primary-600';
      case 'secondary':
        return disabled
          ? 'bg-secondary-100 text-secondary-400 border-secondary-200'
          : 'bg-white hover:bg-secondary-50 text-secondary-700 border-secondary-300';
      case 'danger':
        return disabled
          ? 'bg-secondary-300 text-secondary-500 border-secondary-300'
          : 'bg-error-500 hover:bg-error-600 text-white border-error-500';
      default:
        return disabled
          ? 'bg-secondary-300 text-secondary-500 border-secondary-300'
          : 'bg-primary-600 hover:bg-primary-700 text-white border-primary-600';
    }
  };

  const getSizeClasses = () => {
    switch (size) {
      case 'small':
        return 'px-3 py-1.5 text-xs font-medium';
      case 'medium':
        return 'px-4 py-2 text-sm font-medium';
      case 'large':
        return 'px-6 py-3 text-base font-semibold';
      default:
        return 'px-4 py-2 text-sm font-medium';
    }
  };

  const baseClasses = [
    'inline-flex',
    'items-center',
    'justify-center',
    'gap-2',
    'rounded-lg',
    'border',
    'transition-colors',
    'duration-200',
    'outline-none',
    'focus:ring-2',
    'focus:ring-primary-500',
    'focus:ring-offset-2',
  ];

  const classes = [
    ...baseClasses,
    getVariantClasses(),
    getSizeClasses(),
    disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer',
  ].join(' ');

  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={classes}
    >
      {children}
    </button>
  );
};
