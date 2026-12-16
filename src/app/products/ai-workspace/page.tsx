import type { Metadata } from "next";
import { headers } from "next/headers";
import content from "@/data/content/ai-workspace.json";
import AiWorkspaceProductView from "@/components/products/AiWorkspaceProductView";
import { BreadcrumbJsonLd } from "@/components/seo/BreadcrumbJsonLd";
import type { AiWorkspaceContent } from "@/lib/aiWorkspaceContent";
import {
  buildLanguageAlternates,
  resolvePublicOrigin,
} from "@/lib/seoHostPolicy";

export const revalidate = 900;

const copy = content as unknown as AiWorkspaceContent;

export async function generateMetadata(): Promise<Metadata> {
  const requestHeaders = await headers();
  const origin = resolvePublicOrigin(
    requestHeaders.get("x-forwarded-host") || requestHeaders.get("host"),
  );
  const url = `${origin}/products/ai-workspace`;
  const imageUrl = `${origin}${copy.zh.sharing.image}`;

  return {
    title: copy.zh.sharing.title,
    description: copy.zh.sharing.description,
    alternates: buildLanguageAlternates(url),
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

export default function AiWorkspacePage() {
  return (
    <>
      <BreadcrumbJsonLd
        items={[
          { name: "Home", path: "/" },
          { name: "Products", path: "/products" },
          { name: "AI Workspace", path: "/products/ai-workspace" },
        ]}
      />
      <AiWorkspaceProductView content={copy} />
    </>
  );
}
