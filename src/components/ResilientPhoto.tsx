import { useState } from 'react';
import { Image as ImageIcon } from 'lucide-react';

interface ResilientPhotoProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
  loading?: 'lazy' | 'eager';
}

export function ResilientPhoto({
  src,
  alt,
  className = '',
  fallbackLabel,
  loading = 'lazy',
}: ResilientPhotoProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-slate-800 via-slate-700 to-slate-900 text-slate-300 select-none ${className}`}
      >
        <ImageIcon className="h-5 w-5 opacity-75" aria-hidden="true" />
        {fallbackLabel && (
          <span className="mt-1.5 px-2 text-center text-[11px] font-medium text-slate-200/90 line-clamp-1">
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
      loading={loading}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
