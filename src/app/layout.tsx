import { AsClinicBanner } from "@/components/AsClinicBanner";
import "@fontsource-variable/manrope";
import "@fontsource-variable/inter";
import "./globals.css";
import ChatWidget from "@/components/ChatWidget";
import NavFeedback from "@/components/NavFeedback";
import PageViews from "@/components/PageViews";
export const metadata = { title: "Televet", description: "Trouvez un vétérinaire et réservez en ligne" };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  // Optional: Plausible (privacy-friendly analytics, no cookie banner) receives the same conversion events when its domain is set in Netlify
  const plausible = process.env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN;
  return (<html lang="fr"><body><AsClinicBanner /><NavFeedback />{children}<ChatWidget /><PageViews />{plausible && <script defer data-domain={plausible} src="https://plausible.io/js/script.js" />}</body></html>);
}
