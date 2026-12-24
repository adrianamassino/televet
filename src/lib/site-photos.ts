/** Photographs of the public site (v73, warm direction). Free Unsplash photos, hot-linked through the Unsplash CDN with
 *  size parameters, as the blog already does. Each one shows an animal with its person at home, in natural light.
 *  `credit` is the photographer, listed in the footer. Replace a photo here and it changes everywhere it is used. */
export type SitePhoto = { id: string; credit: string; user: string; pos?: string };
export const SITE_PHOTOS = {
  hero: { id: "photo-1741872458628-dceb70952c7c", credit: "Erin Vey", user: "erinvey", pos: "50% 40%" },
  home: { id: "photo-1778781110126-02489777792a", credit: "Eduard Galitsky", user: "echogolf", pos: "50% 45%" },
  video: { id: "photo-1753685727529-4f77f7bede29", credit: "Vitaly Gariev", user: "silverkblack", pos: "50% 40%" },
  cat: { id: "photo-1790123855915-ff6e7d466031", credit: "Kris Tian", user: "kris_tian", pos: "50% 50%" },
  dog: { id: "photo-1753685724244-8080b761bcde", credit: "Vitaly Gariev", user: "silverkblack", pos: "50% 40%" },
  small: { id: "photo-1786920415697-764ac422c7ba", credit: "Helena Lopes", user: "helenalopesph", pos: "50% 40%" },
  faq: { id: "photo-1632131012368-d5a57236f206", credit: "Asal Mshk", user: "asalmashkoori", pos: "50% 40%" },
  final: { id: "photo-1794562217357-80b2dbb23231", credit: "Illia Bondar", user: "viktoriiailliaphotography", pos: "50% 45%" },
} as const satisfies Record<string, SitePhoto>;
export type SitePhotoKey = keyof typeof SITE_PHOTOS;

export function photoUrl(key: SitePhotoKey, w = 1600, q = 78) {
  return `https://images.unsplash.com/${SITE_PHOTOS[key].id}?ixlib=rb-4.1.0&auto=format&fit=crop&w=${w}&q=${q}`;
}
export function photoSrcSet(key: SitePhotoKey) {
  return [640, 960, 1280, 1600, 2000].map((w) => `${photoUrl(key, w)} ${w}w`).join(", ");
}
/** Photographers to thank in the footer, each once, in order of first use. */
export function photoCredits() {
  const seen = new Set<string>();
  return Object.values(SITE_PHOTOS).filter((p) => !seen.has(p.user) && seen.add(p.user));
}
