"use client";

import type { ReactNode } from "react";

export function HeaderMenu({ children, lang }: { children: ReactNode; lang: string }) {
  return (
    <header lang={lang} className="site-header" onClick={event => {
      if (event.target instanceof Element) {
        event.target.closest("a")?.closest("details")?.removeAttribute("open");
      }
    }} onKeyDown={event => {
      if (event.key === "Escape" && event.target instanceof Element) {
        const menu = event.target.closest("details[open]");
        menu?.removeAttribute("open");
        menu?.querySelector("summary")?.focus();
      }
    }}>
      {children}
    </header>
  );
}
