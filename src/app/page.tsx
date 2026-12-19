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

export default async function HomePage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  // The static distribution has no request URL. Its client-side intent
  // reader handles campaign links after hydration.
  if (process.env.CONTENT_LANGUAGE_MODE === "static") {
    return <HomePageView />;
  }
  const query = await searchParams;
  const intent = query.intent || query.focus;
  const initialIntent = intent === "xworkmate" || intent === "xconnect" ||
    intent === "xconnect-zero" || intent === "open-platform" ? intent : undefined;
  const campaign = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (/^(utm_(source|medium|campaign|term|content|id)|gclid|gbraid|wbraid|msclkid|twclid|rdt_cid|fbclid)$/.test(key) &&
        typeof value === "string" && value.length <= 256) campaign.set(key, value);
  }
  return <HomePageView initialIntent={initialIntent} campaign={campaign.toString()} />;
}
