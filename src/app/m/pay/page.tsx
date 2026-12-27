import type { Metadata } from "next";
import AppPay from "@/components/AppPay";

export const metadata: Metadata = { title: "Televet", robots: { index: false, follow: false } };
/** Rendered on request: the Stripe publishable key is then read from the server's settings when the page is asked,
 *  not copied into the page while the site is built (the build machine holds no key at all). */
export const dynamic = "force-dynamic";
/** Payment page for the mobile apps (see AppPay). */
export default function Page() { return <AppPay stripeKey={process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY} />; }
