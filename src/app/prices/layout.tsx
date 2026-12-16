import type { Metadata } from "next";
import { headers } from "next/headers";

import { BreadcrumbJsonLd } from "@/components/seo/BreadcrumbJsonLd";
import {
  buildLanguageAlternates,
  resolveHostProfile,
  resolvePublicOrigin,
} from "@/lib/seoHostPolicy";

const TITLE = "定价方案 · Pricing";
const DESCRIPTION =
  "XWork Technologies Plus、Pro 与定制（Custom）商业方案定价，支持新用户一次性 5 GB 公共节点体验与 Stripe 安全订阅结算。";

export async function generateMetadata(): Promise<Metadata> {
  const requestHeaders = await headers();
  const origin = resolvePublicOrigin(
    requestHeaders.get("x-forwarded-host") || requestHeaders.get("host"),
  );
  const url = `${origin}/prices`;

  return {
    title: TITLE,
    description: DESCRIPTION,
    alternates: buildLanguageAlternates(url),
    openGraph: {
      type: "website",
      url,
      title: TITLE,
      description: DESCRIPTION,
    },
  };
}

export default async function PricesLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const requestHeaders = await headers();
  const requestHost =
    requestHeaders.get("x-forwarded-host") || requestHeaders.get("host");
  const profile = resolveHostProfile(requestHost);
  const origin = resolvePublicOrigin(requestHost);
  const breadcrumbItems =
    profile === "xconnect"
      ? [
          { name: "XConnect", path: "/" },
          { name: "Pricing", path: "/prices" },
        ]
      : [
          { name: "Home", path: "/" },
          { name: "Pricing", path: "/prices" },
        ];

  return (
    <>
      <BreadcrumbJsonLd items={breadcrumbItems} origin={origin} />
      {children}
    </>
  );
}
