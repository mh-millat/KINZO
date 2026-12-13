"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { ImageOff } from "lucide-react";

function isCloudinaryImage(src: string) {
  try {
    const url = new URL(src);
    return (
      url.protocol === "https:" &&
      url.hostname === "res.cloudinary.com" &&
      url.pathname.includes("/image/upload/")
    );
  } catch {
    return false;
  }
}

function isImgBbImage(src: string) {
  try {
    const url = new URL(src);
    return (
      url.protocol === "https:" &&
      (url.hostname === "i.ibb.co" || url.hostname === "i.ibb.co.com")
    );
  } catch {
    return false;
  }
}

export default function StorefrontImage({
  src,
  alt,
  sizes,
  className,
  loading = "lazy",
  fetchPriority,
}: {
  src: string;
  alt: string;
  sizes: string;
  className: string;
  loading?: "eager" | "lazy";
  fetchPriority?: "high" | "low" | "auto";
}) {
  const [failed, setFailed] = useState(false);
  const imageClassName = `absolute inset-0 h-full w-full ${className}`;

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`${imageClassName} flex items-center justify-center bg-gradient-to-br from-primary/10 via-white to-secondary/10 text-primary/35`}
      >
        <ImageOff size={22} aria-hidden="true" />
      </div>
    );
  }

  if (isCloudinaryImage(src)) {
    return (
      <Image
        src={src}
        alt={alt}
        fill
        sizes={sizes}
        quality={80}
        loading={loading}
        fetchPriority={fetchPriority}
        className={imageClassName}
        onError={() => setFailed(true)}
      />
    );
  }

  if (isImgBbImage(src)) {
    return (
      <Image
        src={src}
        alt={alt}
        fill
        sizes={sizes}
        unoptimized
        loading={loading}
        fetchPriority={fetchPriority}
        className={imageClassName}
        onError={() => setFailed(true)}
      />
    );
  }

  // Other merchant URLs stay direct so arbitrary existing hosts keep working.
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      sizes={sizes}
      loading={loading}
      fetchPriority={fetchPriority}
      className={imageClassName}
      onError={() => setFailed(true)}
    />
  );
}
