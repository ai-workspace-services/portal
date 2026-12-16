import type { Metadata } from "next";
import { headers } from "next/headers";
import HomePageView from "@/components/home/HomePageView";
import { resolveCanonicalOrigin } from "@/lib/seoHostPolicy";

export async function generateMetadata(): Promise<Metadata> {
  const requestHeaders = await headers();
  const origin = resolveCanonicalOrigin(
    requestHeaders.get("x-forwarded-host") || requestHeaders.get("host"),
  );

  return {
    alternates: {
      canonical: origin,
    },
    openGraph: {
      url: origin,
    },
  };
}

export default function HomePage() {
  return <HomePageView />;
}
