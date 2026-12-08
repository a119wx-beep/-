import { useState } from 'react';
import { Landmark } from 'lucide-react';

interface HeritageImageProps {
  src: string;
  alt: string;
  titleFallback: string;
  className?: string;
  loading?: 'eager' | 'lazy';
}

export function HeritageImage({
  src,
  alt,
  titleFallback,
  className = '',
  loading = 'eager',
}: HeritageImageProps) {
  const [hasError, setHasError] = useState(false);

  if (hasError) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#0F2E22] via-[#184231] to-[#235842] text-[#F9F6F0] p-6 text-center ${className}`}
      >
        <Landmark className="w-8 h-8 text-[#D8B467] mb-3" aria-hidden="true" />
        <span className="font-heritage text-xl font-bold">{titleFallback}</span>
        <span className="text-xs text-[#DDD4C2] mt-1">أرشيف حرف الأحساء التراثية</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={loading}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={className}
    />
  );
}
