"use client";
import { useState } from "react";

export function Avatar({ src, name, size = 72 }: { src?: string | null; name: string; size?: number }) {
  const [failed, setFailed] = useState<string>();
  const ini = name.replace(/^(dr|dre|dott\.?|dra\.?)\s+/i, "").split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  /* eslint-disable-next-line @next/next/no-img-element */
  return src && failed !== src ? (
    <img className="p-avatar" src={src} alt={name} width={size} height={size}
      style={{ width: size, height: size }}
      ref={image => {
        // A server-rendered portrait can finish loading before React attaches onError.
        if (image?.complete && !image.naturalWidth) setFailed(src);
      }}
      onError={() => setFailed(src)} />
  ) : (
    <span className="p-avatar ph" aria-hidden style={{ width: size, height: size, fontSize: size / 2.6 }}>{ini}</span>
  );
}
