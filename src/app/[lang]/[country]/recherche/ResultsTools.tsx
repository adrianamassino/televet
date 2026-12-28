"use client";

import { useEffect, useRef, type ReactNode } from "react";

// The summaries and GET links also work before hydration.
export function ResultsTools({ children }: { children: ReactNode }) {
  const toolbar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const closeOutside = (event: Event) => {
      const current = toolbar.current?.querySelector<HTMLDetailsElement>("details[open]");
      if (current && !current.contains(event.target as Node)) current.open = false;
    };
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("focusin", closeOutside);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("focusin", closeOutside);
    };
  }, []);
  return <div className="find-tools" ref={toolbar} onKeyDown={event => {
    if (event.key === "Escape") {
      const active = event.currentTarget.querySelector<HTMLDetailsElement>("details[open]");
      if (active) {
        active.open = false;
        active.querySelector("summary")?.focus();
      }
    }
  }}>{children}</div>;
}
