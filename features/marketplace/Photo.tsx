"use client";
import { useState } from "react";
import Image from "next/image";
import { ImageOff } from "lucide-react";
export default function Photo({
  src,
  alt,
  large = false,
  eager = false,
}: {
  src: string | null;
  alt: string;
  large?: boolean;
  eager?: boolean;
}) {
  const [failed, setFailed] = useState("");
  const style = large
    ? "w-full aspect-[4/3] object-contain bg-surface-subtle"
    : "w-full h-full object-cover";
  return !src || failed === src ? (
    <span
      role="img"
      aria-label={alt + " unavailable"}
      className={
        style + " grid place-items-center text-text-muted bg-surface-subtle"
      }
    >
      <ImageOff />
    </span>
  ) : (
    <Image
      unoptimized
      alt={alt}
      width={large ? 1600 : 360}
      height={large ? 1200 : 240}
      loading={large || eager ? "eager" : "lazy"}
      src={src}
      className={style}
      onError={() => setFailed(src)}
    />
  );
}
