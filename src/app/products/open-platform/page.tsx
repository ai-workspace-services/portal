import type { Metadata } from "next";
import { headers } from "next/headers";
import OpenPlatformSolutionView from "@/components/products/OpenPlatformSolutionView";
import openPlatformData from "@/data/content/open-platform.json";
import {
  BRAND_ORIGIN,
  OPEN_PLATFORM_ORIGIN,
  SVC_PLUS_ORIGIN,
  resolveHostProfile,
} from "@/lib/seoHostPolicy";

const title = "Open Platform — 开源云中立基础设施平台";
const description = openPlatformData.zh.hero.subtitle;

export async function generateMetadata(): Promise<Metadata> {
  const requestHeaders = await headers();
  const requestHost =
    requestHeaders.get("x-forwarded-host") || requestHeaders.get("host");
  const profile = resolveHostProfile(requestHost);
  const origin =
    profile === "open-platform"
      ? OPEN_PLATFORM_ORIGIN
      : profile === "svc-plus"
        ? SVC_PLUS_ORIGIN
        : BRAND_ORIGIN;
  const url =
    profile === "open-platform" ? origin : `${origin}/products/open-platform`;

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      url,
      title,
      description,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

export default function OpenPlatformPage() {
  return <OpenPlatformSolutionView />;
}
