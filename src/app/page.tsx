import type { Metadata } from "next";
import { headers } from "next/headers";
import HomePageView from "@/components/home/HomePageView";
import { parseHomeQuery } from "@/components/home/parseHomeQuery";
import { resolveCanonicalOrigin } from "@/lib/seoHostPolicy";

export async function generateMetadata(): Promise<Metadata> {
  const requestHeaders = await headers();
  const origin = resolveCanonicalOrigin(
    requestHeaders.get("x-forwarded-host") || requestHeaders.get("host"),
  );

  return {
    alternates: {
      canonical: origin,
      languages: {
        "zh-CN": origin,
        en: `${origin}/en`,
        "x-default": origin,
      },
    },
    openGraph: {
      url: origin,
      locale: "zh_CN",
      alternateLocale: ["en_US"],
    },
  };
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  // The static distribution has no request URL. Its client-side intent
  // reader handles campaign links after hydration.
  if (process.env.CONTENT_LANGUAGE_MODE === "static") {
    return <HomePageView />;
  }
  const { initialIntent, campaign } = parseHomeQuery(await searchParams);
  return <HomePageView initialIntent={initialIntent} campaign={campaign} />;
}
