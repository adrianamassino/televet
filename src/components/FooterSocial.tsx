import { organizationLd } from "@/lib/seo";

export function FooterSocial() {
  const urls = organizationLd().sameAs;
  const networks = [
    { name: "Instagram", icon: <g fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r=".5" /></g> },
    { name: "Facebook", icon: <path d="M14 23V13h3.5l.5-4h-4V6.8c0-1.6.5-2.3 2.4-2.3H18V1a26 26 0 0 0-3-.2C11.3.8 9.5 3 9.5 6.4V9H6v4h3.5v10Z"/> },
    { name: "LinkedIn", icon: <><circle cx="4.6" cy="4.6" r="2.3"/><path d="M2.6 9h4v13h-4zm7 0h3.8v1.8c.7-1.3 2-2.1 3.9-2.1 3.8 0 4.7 2.4 4.7 6V22h-4v-6.5c0-2.1-.4-3.3-2.1-3.3-1.8 0-2.3 1.4-2.3 3.3V22h-4z"/></> },
  ];
  return <div className="foot-social">{networks.map(({name,icon}) => {
    const href = urls.find(url => new URL(url).hostname === `www.${name.toLowerCase()}.com`);
    return href && <a key={name} href={href} aria-label={name}>
      <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden>{icon}</svg>
    </a>;
  })}</div>;
}
