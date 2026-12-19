import React from 'react';

/**
 * "Expedition" section heading: mono eyebrow with a summit triangle, then a
 * monumental uppercase Unbounded title. `dark` flips colours for ink surfaces.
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
    <div className={`w-full min-w-0 max-w-3xl ${alignClass} ${className}`}>
      {eyebrow && (
        <p
          className={`datara-eyebrow datara-wrap-anywhere mb-4 max-w-full ${
            dark ? 'text-[#A4E22B]' : 'text-[#E6177C]'
          }`}
        >
          {eyebrow}
        </p>
      )}
      <HeadingTag
        className={`datara-display datara-wrap-anywhere text-[1.7rem] leading-[1.02] min-[400px]:text-3xl sm:text-4xl lg:text-5xl font-extrabold ${
          dark ? 'text-[#FFF7E6]' : 'text-[#170C2B]'
        }`}
      >
        {title}
      </HeadingTag>
      {subtitle && (
        <p
          className={`datara-wrap-anywhere mt-4 max-w-[54ch] text-base sm:text-lg leading-relaxed ${
            dark ? 'text-[#FFF7E6]/80' : 'text-[#5A4D6B]'
          } ${align === 'center' ? 'mx-auto' : ''}`}
        >
          {subtitle}
        </p>
      )}
    </div>
  );
}
