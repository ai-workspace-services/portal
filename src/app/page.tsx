import type { Metadata } from "next";
import { headers } from "next/headers";
import HomePageView from "@/components/home/HomePageView";
import {
  buildLanguageAlternates,
  resolveCanonicalOrigin,
} from "@/lib/seoHostPolicy";

export async function generateMetadata(): Promise<Metadata> {
  const requestHeaders = await headers();
  const origin = resolveCanonicalOrigin(
    requestHeaders.get("x-forwarded-host") || requestHeaders.get("host"),
  );

  return {
    alternates: buildLanguageAlternates(origin),
    openGraph: {
      url: origin,
    },
  };
}

export default function HomePage() {
  return <HomePageView />;
}
