"use client";
import { useEffect } from "react";

/**
 * An answer to every click, at once (Adriana, 29/12/2026: "the buttons take seconds"): a thin bar starts at the top of the
 * screen and the pressed link dims the moment a link to another page of the site is touched or a search is sent, before
 * the server has answered. It goes away when the new page shows (or when coming back with the browser's Back button).
 */
export default function NavFeedback() {
  useEffect(() => {
    const root = document.documentElement;
    let timer: ReturnType<typeof setTimeout> | undefined, pressed: Element | null = null;
    const stop = () => { root.removeAttribute("data-nav"); pressed?.removeAttribute("data-pressed"); pressed = null; if (timer) clearTimeout(timer); };
    const start = (el?: Element | null) => { stop(); root.setAttribute("data-nav", "1"); if (el) { pressed = el; el.setAttribute("data-pressed", "1"); } timer = setTimeout(stop, 15000); };
    const click = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      let u: URL; try { u = new URL(a.href, window.location.href); } catch { return; }
      if (u.origin !== window.location.origin) return;
      if (u.pathname === window.location.pathname && u.search === window.location.search) return;   // an anchor of the same page
      start(a);
    };
    const submit = (e: SubmitEvent) => { const f = e.target as HTMLFormElement | null; if (!e.defaultPrevented && f && (f.method || "get").toLowerCase() === "get") start(e.submitter); };
    document.addEventListener("click", click); document.addEventListener("submit", submit);
    window.addEventListener("pageshow", stop); window.addEventListener("pagehide", stop);
    return () => { document.removeEventListener("click", click); document.removeEventListener("submit", submit); window.removeEventListener("pageshow", stop); window.removeEventListener("pagehide", stop); stop(); };
  }, []);
  return <style>{`html[data-nav]::before{content:"";position:fixed;z-index:2147483000;left:0;top:0;height:3px;width:100%;background:linear-gradient(90deg,#2141b8,#6f8cff);transform-origin:0 50%;animation:tvnav 8s cubic-bezier(.05,.7,.1,1) forwards}
@keyframes tvnav{from{transform:scaleX(.04)}to{transform:scaleX(.92)}}
[data-pressed]{opacity:.62;transition:opacity .08s}
html[data-nav],html[data-nav] a,html[data-nav] button{cursor:progress}
@media (prefers-reduced-motion:reduce){html[data-nav]::before{animation:none;transform:scaleX(.6)}}`}</style>;
}
