import type { Metadata } from "next";
import { headers } from "next/headers";
import content from "@/data/content/xworkmate.json";
import XWorkmateProductView from "@/components/products/XWorkmateProductView";
import type { XWorkmateContent } from "@/lib/xworkmateContent";
import {
  BRAND_ORIGIN,
  SVC_PLUS_ORIGIN,
  XWORKMATE_ORIGIN,
  resolveHostProfile,
} from "@/lib/seoHostPolicy";

const copy = content as unknown as XWorkmateContent;
const title = "XWorkmate AI 工作空间 — 多模型与 Agent 协作平台";

export async function generateMetadata(): Promise<Metadata> {
  const requestHeaders = await headers();
  const requestHost =
    requestHeaders.get("x-forwarded-host") || requestHeaders.get("host");
  const profile = resolveHostProfile(requestHost);
  const origin =
    profile === "xworkmate"
      ? XWORKMATE_ORIGIN
      : profile === "svc-plus"
        ? SVC_PLUS_ORIGIN
        : BRAND_ORIGIN;
  const url =
    profile === "xworkmate" ? origin : `${origin}/products/xworkmate`;
  const imageUrl = `${origin}${copy.zh.sharing.image}`;

  return {
    title,
    description: copy.zh.sharing.description,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      url,
      title,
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
      title,
      description: copy.zh.sharing.description,
      images: [imageUrl],
    },
  };
}

export default function XworkmatePage() {
  return <XWorkmateProductView content={copy} />;
}
