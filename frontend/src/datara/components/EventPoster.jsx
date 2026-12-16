import React from 'react';

/**
 * Responsive event poster frame rendered when a published event has a safe public poster URL.
 */
export default function EventPoster({ src, alt, title }) {
  if (!src) return null;

  return (
    <figure className="datara-card overflow-hidden bg-[#14091E]">
      <div className="flex justify-center bg-[#14091E]">
        <img
          src={src}
          alt={alt || `${title || 'Event'} poster`}
          className="max-h-[540px] w-full object-contain"
        />
      </div>
    </figure>
  );
}
