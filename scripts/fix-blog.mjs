// One-off clean-up after scripts/import-wix-blog.ts (safe to run again):
// 1. links to old Wix pages inside the articles → the pages of the new site;
// 2. images → WebP, at most 1400 px wide (the Wix originals weigh hundreds of MB).
//   node scripts/fix-blog.mjs
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const HOME = { fr: "fr", it: "it", es: "es", pt: "pt", en: "gb", pl: "pl", de: "de", nl: "be" };
const VIDEO = { fr: "teleconsultation-veterinaire", it: "veterinario-online", en: "online-vet", es: "veterinario-online", pt: "veterinario-online", de: "online-tierarzt", pl: "weterynarz-online", nl: "online-dierenarts" };

/** Old Wix path (without domain) → new path, or null to leave it. Shared logic with the redirects in next.config.mjs. */
export function newPath(p) {
  const m = p.replace(/[?#].*$/, "").replace(/\/$/, "").match(/^(?:\/([a-z]{2}))?(\/.*)?$/);
  if (!m) return null;
  const l = m[1] && HOME[m[1]] ? m[1] : m[1] ? null : "fr";
  if (!l) return "/en/gb/";
  const rest = m[2] ?? "", base = `/${l}/${HOME[l]}`;
  if (rest === "" || rest === "/home-a" || /^\/services-veterinaires/.test(rest)) return `${base}/`;
  if (/^\/teleconsult/.test(rest)) return `${base}/${VIDEO[l]}`;
  if (rest === "/veterinaire-a-domicile-paris") return "/fr/fr/veterinaire-a-domicile"; // the Paris page exists only once vets are listed there
  if (/^\/blog\/(hashtags|tags|categories)\//.test(rest)) return `${base}/blog`;
  return null;
}

let links = 0;
for (const lang of fs.readdirSync("content/blog").filter((d) => fs.statSync(path.join("content/blog", d)).isDirectory())) {
  for (const f of fs.readdirSync(path.join("content/blog", lang)).filter((x) => x.endsWith(".md"))) {
    const file = path.join("content/blog", lang, f);
    const src = fs.readFileSync(file, "utf8");
    const out = src.replace(/\]\((https?:\/\/(?:www\.)?televet\.co)([^)\s]*)\)/g, (all, _d, p) => {
      const n = newPath(decodeURIComponent(p || "/"));
      if (!n) return all;
      links++; return `](${n})`;
    });
    if (out !== src) fs.writeFileSync(file, out);
  }
}
console.log("links rewritten:", links);

// images
let before = 0, after = 0, n = 0;
const renames = new Map();
for (const dir of fs.readdirSync("public/blog")) {
  const d = path.join("public/blog", dir);
  for (const f of fs.readdirSync(d)) {
    if (!/\.(png|jpe?g|webp|avif)$/i.test(f)) continue;
    const p = path.join(d, f), size = fs.statSync(p).size;
    const target = path.join(d, f.replace(/\.[a-z]+$/i, ".webp"));
    try {
      const buf = await sharp(p).rotate().resize({ width: 1400, withoutEnlargement: true }).webp({ quality: 76 }).toBuffer();
      if (target !== p) fs.unlinkSync(p);
      fs.writeFileSync(target, buf);
      before += size; after += buf.length; n++;
      if (target !== p) renames.set(`/blog/${encodeURI(dir)}/${f}`, `/blog/${encodeURI(dir)}/${path.basename(target)}`);
    } catch (e) { console.error("image", p, e.message); }
  }
}
for (const lang of fs.readdirSync("content/blog").filter((d) => fs.statSync(path.join("content/blog", d)).isDirectory())) {
  for (const f of fs.readdirSync(path.join("content/blog", lang)).filter((x) => x.endsWith(".md"))) {
    const file = path.join("content/blog", lang, f);
    let s = fs.readFileSync(file, "utf8"), o = s;
    for (const [a, b] of renames) s = s.split(a).join(b);
    if (s !== o) fs.writeFileSync(file, s);
  }
}
console.log(`images: ${n}, ${(before / 1e6).toFixed(0)} MB → ${(after / 1e6).toFixed(0)} MB`);
