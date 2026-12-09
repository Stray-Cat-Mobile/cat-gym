import React, { useState } from 'react';

export function SakuraBrandMark({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2c1.4 0 2.5 1.8 2.5 3.6 0 .9-.3 1.7-.7 2.4.8-.3 1.7-.4 2.5-.1 1.7.6 2.6 2.4 2.1 3.7-.4 1.1-1.5 1.8-2.7 1.9.7.6 1.2 1.4 1.3 2.3.2 1.8-1 3.3-2.4 3.4-1.1.1-2.1-.6-2.6-1.6-.5 1-1.5 1.7-2.6 1.6-1.4-.1-2.6-1.6-2.4-3.4.1-.9.6-1.7 1.3-2.3-1.2-.1-2.3-.8-2.7-1.9-.5-1.3.4-3.1 2.1-3.7.8-.3 1.7-.2 2.5.1-.4-.7-.7-1.5-.7-2.4C9.5 3.8 10.6 2 12 2zm0 8.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z" />
    </svg>
  );
}

export function MaterialIcon({
  name,
  filled = false,
  className = '',
}: {
  name: string;
  filled?: boolean;
  className?: string;
}) {
  return (
    <span
      className={`material-symbols-outlined ${filled ? 'material-symbols-filled' : ''} ${className}`}
      aria-hidden="true"
    >
      {name}
    </span>
  );
}

export function ResilientImage({
  src,
  alt,
  className = '',
  fallbackIcon = 'pets',
  fallbackLabel,
}: {
  src: string;
  alt: string;
  className?: string;
  fallbackIcon?: string;
  fallbackLabel?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center gap-1 bg-gradient-to-br from-sakura-mist to-sakura-blush dark:from-dark-surface-container dark:to-dark-surface-container-high text-light-primary dark:text-dark-primary p-3 text-center ${className}`}
      >
        <MaterialIcon name={fallbackIcon} filled className="text-3xl" />
        {fallbackLabel && (
          <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {fallbackLabel}
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
