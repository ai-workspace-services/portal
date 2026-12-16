import type { Metadata } from "next";
import { headers } from "next/headers";
import content from "@/data/content/referral.json";
import product from "@/data/content/xconnect.json";
import ReferralLanding from "@/components/referrals/ReferralLanding";
import type { ReferralContent } from "@/lib/referral-content";
import type { XConnectContent } from "@/lib/xconnectContent";
import {
  BRAND_ORIGIN,
  SVC_PLUS_ORIGIN,
  XCONNECT_ORIGIN,
  resolveHostProfile,
} from "@/lib/seoHostPolicy";

const copy = content as ReferralContent;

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
  const url =
    profile === "xconnect"
      ? `${origin}/referral`
      : `${origin}/products/xconnect/referral`;
  const imageUrl = `${origin}${copy.zh.seo.ogImage}`;

  return {
    title: copy.zh.seo.title,
    description: copy.zh.seo.description,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      url,
      title: copy.zh.seo.ogTitle,
      description: copy.zh.seo.ogDescription,
      images: [imageUrl],
    },
    twitter: {
      card: "summary_large_image",
      title: copy.zh.seo.ogTitle,
      description: copy.zh.seo.ogDescription,
      images: [imageUrl],
    },
  };
}
export default function ReferralPage() {
  return (
    <ReferralLanding content={copy} product={product as XConnectContent} />
  );
}
