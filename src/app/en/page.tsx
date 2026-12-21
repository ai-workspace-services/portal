import type { Metadata } from "next";
import { headers } from "next/headers";
import HomePageView from "@/components/home/HomePageView";
import { parseHomeQuery } from "@/components/home/parseHomeQuery";
import { resolveCanonicalOrigin } from "@/lib/seoHostPolicy";

const EN_TITLE =
  "XWorkmate · XConnect · XConnect Zero & Open Platform | XWork Technologies";
const EN_DESCRIPTION =
  "XWork Technologies LLC builds three open-source products and one open platform solution: XWorkmate (DeepSeek Harness AI workspace), XConnect (cross-platform AI connectivity and diagnostics), XConnect Zero (self-hostable zero-trust overlay network), and Open Platform (open infrastructure and multi-cloud governance).";
const DEFAULT_OG_IMAGE = "/marketing/xworkmate-suite-hero.png";

export async function generateMetadata(): Promise<Metadata> {
  const requestHeaders = await headers();
  const origin = resolveCanonicalOrigin(
    requestHeaders.get("x-forwarded-host") || requestHeaders.get("host"),
  );
  const enUrl = `${origin}/en`;

  return {
    title: {
      absolute: EN_TITLE,
    },
    description: EN_DESCRIPTION,
    alternates: {
      canonical: enUrl,
      languages: {
        "zh-CN": origin,
        en: enUrl,
        "x-default": origin,
      },
    },
    openGraph: {
      type: "website",
      locale: "en_US",
      alternateLocale: ["zh_CN"],
      url: enUrl,
      title: EN_TITLE,
      description: EN_DESCRIPTION,
      siteName: "XWork Technologies",
      images: [
        {
          url: DEFAULT_OG_IMAGE,
          width: 1920,
          height: 1080,
          alt: "XWorkmate · XConnect · AI Workspace — XWork Technologies Open Platform",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: EN_TITLE,
      description: EN_DESCRIPTION,
      images: [DEFAULT_OG_IMAGE],
    },
  };
}

export default async function EnglishHomePage({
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
