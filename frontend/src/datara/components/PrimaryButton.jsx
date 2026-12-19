import React from 'react';
import { Link } from 'react-router-dom';

/**
 * Primary CTA for DATARA '27: ink pill that lifts and throws a magenta offset shadow.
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
    'datara-pill datara-pill--primary inline-flex items-center justify-center gap-2.5 whitespace-nowrap rounded-full border-2 border-[#170C2B] bg-[#170C2B] px-[26px] py-4 font-[family-name:var(--font-disp)] text-[13px] font-bold uppercase tracking-[0.02em] text-[#F3E8CF] shadow-[0_0_0_#E6177C] transition-all duration-200 hover:-translate-x-[3px] hover:-translate-y-[3px] hover:shadow-[5px_5px_0_#E6177C] active:translate-x-0 active:translate-y-0 disabled:pointer-events-none disabled:opacity-50';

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
