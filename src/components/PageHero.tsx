import type { ReactNode } from "react";

import { SITE_PHOTOS, photoSrcSet, photoUrl } from "@/lib/site-photos";

/** Photo for the top of an inner page, by subject (see src/lib/site-photos.ts). */
const PHOTOS = { video: "video", home: "home", clinic: "dog", dog: "dog", cat: "cat", small: "small", faq: "faq" } as const;
export type HeroPhoto = keyof typeof PHOTOS;

/** Photo for a species page: dogs, cats and small mammals have one; birds, reptiles, fish and farm animals keep a plain header. */
export function speciesPhoto(code: string, category: string | null): HeroPhoto | undefined {
  if (code === "dog") return "dog";
  if (code === "cat") return "cat";
  if (["rodent", "small_mammal"].includes(code) || ["rodent", "small_mammal"].includes(category ?? "")) return "small";
  return undefined;
}

/** Top of an inner page (v71): a full-width band tinted by service (video ice blue, home visit blush, the rest mist),
 *  with breadcrumb, title, lead and buttons, and a decorative photo on the right (under the text on phones).
 *  The video service shows its photo inside a phone frame, like the home page. The photo has no alt text. */
export default function PageHero({ photo, children }: { photo?: HeroPhoto; children: ReactNode }) {
  const k = photo ? PHOTOS[photo] : null;
  const p = k ? SITE_PHOTOS[k] : null;
  return (
    <header className={`ph ph-${photo ?? "plain"}${p ? " ph-has-img" : ""}`}>
      <div className="ph-in">
        <div className="ph-txt">{children}</div>
        {k && p && <figure className="ph-fig" aria-hidden><img src={photoUrl(k, 1280)} srcSet={photoSrcSet(k)} sizes="(max-width: 860px) 100vw, 45vw" alt="" width={1280} height={960} decoding="async" fetchPriority="high" style={{ objectPosition: p.pos }} /></figure>}
      </div>
    </header>
  );
}
