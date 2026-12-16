import type { Metadata } from "next";
import { headers } from "next/headers";
import content from "@/data/content/xworkmate.json";
import XWorkmateProductView from "@/components/products/XWorkmateProductView";
import { BreadcrumbJsonLd } from "@/components/seo/BreadcrumbJsonLd";
import type { XWorkmateContent } from "@/lib/xworkmateContent";
import {
  buildLanguageAlternates,
  resolvePublicOrigin,
} from "@/lib/seoHostPolicy";

export const revalidate = 900;

const copy = content as unknown as XWorkmateContent;
const title = "XWorkmate AI 工作空间 — 多模型与 Agent 协作平台";

export async function generateMetadata(): Promise<Metadata> {
  const requestHeaders = await headers();
  const origin = resolvePublicOrigin(
    requestHeaders.get("x-forwarded-host") || requestHeaders.get("host"),
  );
  const url = `${origin}/products/xworkmate`;
  const imageUrl = `${origin}${copy.zh.sharing.image}`;

  return {
    title,
    description: copy.zh.sharing.description,
    alternates: buildLanguageAlternates(url),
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
  return (
    <>
      <BreadcrumbJsonLd
        items={[
          { name: "Home", path: "/" },
          { name: "Products", path: "/products" },
          { name: "XWorkmate", path: "/products/xworkmate" },
        ]}
      />
      <XWorkmateProductView content={copy} />
    </>
  );
}
