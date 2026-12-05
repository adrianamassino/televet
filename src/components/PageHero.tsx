import type { ReactNode } from "react";

/** Local photos used at the top of inner pages, with their size (no layout shift) and the part of the picture to keep. */
const PHOTOS = {
  video: { src: "/brand/sleeping-pets.jpg", w: 1168, h: 812, pos: "50% 60%" },
  home: { src: "/photos/vet-family.jpg", w: 1100, h: 734, pos: "60% 40%" },
  clinic: { src: "/photos/vet-exam.jpg", w: 733, h: 1100, pos: "50% 30%" },
  dog: { src: "/photos/vet-dachshund.jpg", w: 733, h: 1100, pos: "50% 45%" },
  cat: { src: "/photos/vet-cat.jpg", w: 1100, h: 733, pos: "60% 40%" },
  small: { src: "/photos/vet-family.jpg", w: 1100, h: 734, pos: "45% 45%" },
  faq: { src: "/photos/girl-cat.jpg", w: 734, h: 1100, pos: "50% 35%" },
} as const;
export type HeroPhoto = keyof typeof PHOTOS;

/** Photo for a species page: dogs, cats and small mammals have one; birds, reptiles, fish and farm animals keep a plain header. */
export function speciesPhoto(code: string, category: string | null): HeroPhoto | undefined {
  if (code === "dog") return "dog";
  if (code === "cat") return "cat";
  if (["rodent", "small_mammal"].includes(code) || ["rodent", "small_mammal"].includes(category ?? "")) return "small";
  return undefined;
}

/** Top of an inner page: breadcrumb, title, lead and buttons on a soft pastel band, with a decorative photo
 *  on the right (under the buttons on phones). The text stays the page's own; the photo has no alt text. */
export default function PageHero({ photo, children }: { photo?: HeroPhoto; children: ReactNode }) {
  const p = photo ? PHOTOS[photo] : null;
  return (
    <header className={p ? "pg-hero has-img" : "pg-hero"}>
      <div className="pg-hero-txt">{children}</div>
      {p && <figure className="pg-hero-img" aria-hidden><img src={p.src} alt="" width={p.w} height={p.h} decoding="async" fetchPriority="high" style={{ objectPosition: p.pos }} /></figure>}
    </header>
  );
}
