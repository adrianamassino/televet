import Image from "next/image";
import { PHOTO_ALT } from "@/lib/photo-alt";
import { pick } from "@/lib/pick";
import type { ReactNode } from "react";

/** Local photos used at the top of inner pages, with their size (no layout shift) and the part of the picture to keep. */
const PHOTOS = {
  video: { scene: "online", src: "/brand/online.webp", w: 1080, h: 720, pos: "50% 60%" },
  home: { scene: "family", src: "/photos/vet-family.jpg", w: 1100, h: 734, pos: "60% 40%" },
  clinic: { scene: "exam", src: "/photos/vet-exam.jpg", w: 733, h: 1100, pos: "50% 30%" },
  dog: { scene: "dachshund", src: "/photos/vet-dachshund.jpg", w: 733, h: 1100, pos: "50% 45%" },
  cat: { scene: "tabby", src: "/photos/vet-cat.jpg", w: 1100, h: 733, pos: "60% 40%" },
  small: { scene: "family", src: "/photos/vet-family.jpg", w: 1100, h: 734, pos: "45% 45%" },
  faq: { scene: "whiteCat", src: "/photos/girl-cat.jpg", w: 734, h: 1100, pos: "50% 35%" },
} as const;
export type HeroPhoto = keyof typeof PHOTOS;

/** Photo for a species page: dogs, cats and small mammals have one; birds, reptiles, fish and farm animals keep a plain header. */
export function speciesPhoto(code: string, category: string | null): HeroPhoto | undefined {
  if (code === "dog") return "dog";
  if (code === "cat") return "cat";
  if (["rodent", "small_mammal"].includes(code) || ["rodent", "small_mammal"].includes(category ?? "")) return "small";
  return undefined;
}

type HeroProps = { children: ReactNode } & (
  | { photo: HeroPhoto | undefined; lang: string; country: string }
  | { photo?: never; lang?: never; country?: never }
);

export default function PageHero({ photo, lang, country, children }: HeroProps) {
  const p = photo ? PHOTOS[photo] : null;
  const alt = photo ? pick(PHOTO_ALT, lang, country)[PHOTOS[photo].scene] : "";
  return (
    <header className={p ? "pg-hero has-img" : "pg-hero"}>
      <div className="pg-hero-txt">{children}</div>
      {p && <figure className="pg-hero-img"><Image sizes="(max-width: 760px) 100vw, 40vw" src={p.src} alt={alt} width={p.w} height={p.h} decoding="async" fetchPriority="high" style={{ objectPosition: p.pos }} /></figure>}
    </header>
  );
}
