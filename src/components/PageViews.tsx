"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { track } from "@/lib/track";

/** Counts one page seen at each page change (admin and API pages excluded). Anonymous: see src/lib/track.ts. */
export default function PageViews() {
  const path = usePathname();
  useEffect(() => { if (path && !path.startsWith("/admin")) track("page_view"); }, [path]);
  return null;
}
