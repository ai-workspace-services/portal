import type { Metadata } from "next";
import { headers } from "next/headers";
import { BreadcrumbJsonLd } from "@/components/seo/BreadcrumbJsonLd";
import {
  buildLanguageAlternates,
  resolvePublicOrigin,
} from "@/lib/seoHostPolicy";

const title = "Global Mesh & Cloud Hub — 全球云中立多活架构";
const description =
  "Global Mesh & Cloud Hub 聚合五大核心 VPS 运营商与全球 48+ 活跃 PoP 节点，提供 0 端口公网入站暴露、WireGuard / mTLS 零信任服务网格与多云交叉容灾能力。";

export async function generateMetadata(): Promise<Metadata> {
  const requestHeaders = await headers();
  const origin = resolvePublicOrigin(
    requestHeaders.get("x-forwarded-host") || requestHeaders.get("host"),
  );
  const url = `${origin}/products/cloud-hub`;

  return {
    title,
    description,
    alternates: buildLanguageAlternates(url),
    openGraph: {
      type: "website",
      url,
      title,
      description,
    },
  };
}

export default async function CloudHubLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const requestHeaders = await headers();
  const origin = resolvePublicOrigin(
    requestHeaders.get("x-forwarded-host") || requestHeaders.get("host"),
  );

  return (
    <>
      <BreadcrumbJsonLd
        items={[
          { name: "Home", path: "/" },
          { name: "Products", path: "/products" },
          { name: "Cloud Hub", path: "/products/cloud-hub" },
        ]}
        origin={origin}
      />
      {children}
    </>
  );
}
