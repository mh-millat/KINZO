"use client";

import { useEffect, useState } from "react";
import { Layers } from "lucide-react";

export default function CategoryThumbnail({
  src,
  alt,
  className = "",
  iconSize = 24,
}: {
  src?: string | null;
  alt: string;
  className?: string;
  iconSize?: number;
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  return (
    <div className={`relative overflow-hidden bg-gradient-to-br from-primary/10 via-white to-secondary/10 ${className}`}>
      {src && !failed ? (
        // Merchant-provided category URLs may not be supported by the image optimizer.
        // Keep a calm icon fallback if a stored thumbnail is unavailable.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={alt}
          loading="lazy"
          onError={() => setFailed(true)}
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center text-primary/70">
          <Layers size={iconSize} aria-hidden="true" />
        </div>
      )}
    </div>
  );
}
