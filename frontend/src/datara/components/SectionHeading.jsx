import React from 'react';

/**
 * Brochure-inspired section heading with optional eyebrow badge and subtitle.
 */
export default function SectionHeading({
  eyebrow,
  title,
  subtitle,
  align = 'left',
  dark = false,
  className = '',
  // Use as="h1" when this heading is the title of the page, so every page
  // has exactly one h1. Other headings on a page keep the default h2.
  as: HeadingTag = 'h2',
}) {
  const alignClass = align === 'center' ? 'text-center mx-auto' : 'text-left';

  return (
    <div className={`max-w-3xl ${alignClass} ${className}`}>
      {eyebrow && (
        <span
          className={`datara-mono-label inline-block border-2 border-[#14091E] px-3 py-1 text-xs font-extrabold uppercase tracking-[0.18em] mb-3 shadow-[3px_3px_0_#14091E] ${
            dark ? 'bg-[#F5E11B] text-[#14091E]' : 'bg-[#E61C7A] text-white'
          }`}
        >
          {eyebrow}
        </span>
      )}
      <HeadingTag
        className={`datara-display text-2xl min-[400px]:text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight break-words ${
          dark ? 'text-white' : 'text-[#14091E]'
        }`}
      >
        {title}
      </HeadingTag>
      {subtitle && (
        <p
          className={`mt-3 text-base sm:text-lg leading-relaxed ${
            dark ? 'text-white/85' : 'text-[#574864]'
          }`}
        >
          {subtitle}
        </p>
      )}
    </div>
  );
}
