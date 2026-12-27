import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { visitorLocale } from "@/lib/visitor-locale";

export const dynamic = "force-dynamic";

export default async function Home() {
  const { lang, country } = visitorLocale(await headers());
  redirect(`/${lang}/${country}`);
}
