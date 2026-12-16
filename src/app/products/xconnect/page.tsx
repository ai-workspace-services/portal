import type { Metadata } from "next";
import { headers } from "next/headers";
import content from "@/data/content/xconnect.json";
import XConnectProductView from "@/components/products/XConnectProductView";
import type { XConnectContent } from "@/lib/xconnectContent";
import referralContent from "@/data/content/referral.json";
import type { ReferralContent } from "@/lib/referral-content";
import {
  BRAND_ORIGIN,
  SVC_PLUS_ORIGIN,
  XCONNECT_ORIGIN,
  resolveHostProfile,
} from "@/lib/seoHostPolicy";

const copy = content as XConnectContent;

export async function generateMetadata(): Promise<Metadata> {
  const requestHeaders = await headers();
  const requestHost =
    requestHeaders.get("x-forwarded-host") || requestHeaders.get("host");
  const profile = resolveHostProfile(requestHost);
  const origin =
    profile === "xconnect"
      ? XCONNECT_ORIGIN
      : profile === "svc-plus"
        ? SVC_PLUS_ORIGIN
        : BRAND_ORIGIN;
  const url = profile === "xconnect" ? origin : `${origin}/products/xconnect`;
  const imageUrl = `${origin}${copy.zh.sharing.image}`;

  return {
    title: copy.zh.sharing.title,
    description: copy.zh.sharing.description,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      url,
      title: copy.zh.sharing.title,
      description: copy.zh.sharing.description,
      images: [
        {
          url: imageUrl,
          alt: copy.zh.hero.imageAlt,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: copy.zh.sharing.title,
      description: copy.zh.sharing.description,
      images: [imageUrl],
    },
  };
}

export default function XConnectPage() {
  return <XConnectProductView content={copy} referralContent={referralContent as ReferralContent} />;
}
