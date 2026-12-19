import React from 'react';
import { Link } from 'react-router-dom';

/**
 * Secondary CTA for DATARA '27: outlined pill, fills with yellow on hover.
 */
export default function SecondaryButton({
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
    'datara-pill datara-pill--secondary inline-flex items-center justify-center gap-2.5 whitespace-nowrap rounded-full border-2 border-[#170C2B] bg-transparent px-[26px] py-4 font-[family-name:var(--font-disp)] text-[13px] font-bold uppercase tracking-[0.02em] text-[#170C2B] shadow-[0_0_0_#170C2B] transition-all duration-200 hover:-translate-x-[3px] hover:-translate-y-[3px] hover:bg-[#FFE02E] hover:shadow-[5px_5px_0_#170C2B] active:translate-x-0 active:translate-y-0 disabled:pointer-events-none disabled:opacity-50';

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
    <button type={type} onClick={onClick} disabled={disabled} className={`${baseClasses} ${className}`} {...rest}>
      {children}
    </button>
  );
}
