# Televet design handoff for Claude Code

Preferred direction: Tech & Soft Pastel. Existing implementation is in src/app/globals.css and src/app/[lang]/[country]/home-brand.css on this branch. Archive CSS files are exact extracted override blocks, not standalone applications. Do not import them on top of existing overrides blindly.

- ocean-premium/global.css: historical shared palette, superseded by Tech & Soft Pastel; not the final approved direction.
- tech-soft-pastel/global.css and home.css: exact existing cobalt/blush overrides. Keep official cobalt heart/paw logo, navy typography, ice blue backgrounds, restrained pink accents. Target 85% digital UI and 15% illustration, real vet photos in profiles.
- japanese-editorial/README.md: concept only; original source code and mockup assets not recovered.

Claude: inspect existing components and CSS cascade; implement responsive homepage, search, vet profiles, account, bookings, pet records and vet dashboard. Preserve i18n, SEO, auth, payments and existing routes. Current homepage still uses photo cluster; approved illustration not implemented. Avoid marble, metallic effects, excessive illustrations and all-blue or hospital-white styling. Run build and functional/visual checks before merging. Keep production unchanged until approval. Do not deploy to Netlify automatically for design review if credits are exhausted.
