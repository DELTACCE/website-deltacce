import React from 'react';
import { Link } from 'react-router-dom';

/**
 * Primary CTA button for DATARA '27 (Brochure-inspired Acid Yellow / Magenta pop-art block).
 */
export default function PrimaryButton({
  children,
  to,
  href,
  type = 'button',
  onClick,
  disabled = false,
  className = '',
  ...rest
}) {
  const baseClasses =
    'datara-mono-label inline-flex items-center justify-center gap-2 border-2 border-[#14091E] bg-[#F5E11B] px-6 py-3 text-sm font-extrabold uppercase tracking-wider text-[#14091E] shadow-[4px_4px_0_#14091E] transition-all duration-150 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:bg-[#E61C7A] hover:text-white active:translate-x-0 active:translate-y-0 disabled:opacity-50 disabled:pointer-events-none';

  if (to) {
    return (
      <Link to={to} className={`${baseClasses} ${className}`} {...rest}>
        {children}
      </Link>
    );
  }

  if (href) {
    return (
      <a href={href} className={`${baseClasses} ${className}`} {...rest}>
        {children}
      </a>
    );
  }

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`${baseClasses} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}
