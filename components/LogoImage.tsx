"use client";
import { useState } from "react";
import { Building2 } from "lucide-react";
export default function LogoImage({
  src,
  alt,
  className,
}: {
  src: string;
  alt: string;
  className: string;
}) {
  const [bad, failed] = useState("");
  return bad === src ? (
    <Building2
      aria-label="Logo unavailable"
      className={className + " p-2 text-primary"}
    />
  ) : (
    <img
      src={src}
      className={className}
      alt={alt}
      onError={() => failed(src)}
    />
  );
}
