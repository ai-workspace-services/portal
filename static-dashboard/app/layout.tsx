/* eslint-disable @next/next/no-page-custom-font */

import type { Metadata } from "next"

import "../../src/app/globals.css"
import {
  COMPANY_BRAND_NAME,
  COMPANY_GITHUB_URL,
  COMPANY_LEGAL_NAME,
  COMPANY_SITE_URL,
  COMPANY_SUPPORT_EMAIL,
} from "../../src/lib/company"
import { resolveSiteAnalytics } from "../../src/lib/siteAnalytics"
import { StaticProviders } from "./StaticProviders"

function resolveStaticSiteUrl(rawUrl: string | undefined): string {
  const trimmed = rawUrl?.trim()
  if (!trimmed) {
    return COMPANY_SITE_URL
  }
  try {
    const parsed = new URL(trimmed)
    if (parsed.hostname.toLowerCase() === "console.svc.plus") {
      return COMPANY_SITE_URL
    }
    return trimmed.replace(/\/$/, "")
  } catch {
    return COMPANY_SITE_URL
  }
}

const siteUrl = resolveStaticSiteUrl(process.env.NEXT_PUBLIC_SITE_URL)
const defaultTitle = "XWorkmate · XConnect · AI Workspace | XWork Technologies"
const description =
  "XWork Technologies 打造开放的 AI 工作空间平台，支持托管使用和自建部署。"

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${COMPANY_SITE_URL}#organization`,
      name: COMPANY_LEGAL_NAME,
      alternateName: COMPANY_BRAND_NAME,
      url: COMPANY_SITE_URL,
      logo: `${COMPANY_SITE_URL}/icons/cloudnative_32.png`,
      description,
      sameAs: [
        COMPANY_GITHUB_URL,
        "https://x.com/manbuzhe2026",
        "https://www.linkedin.com/in/haitaopan/",
      ],
      contactPoint: {
        "@type": "ContactPoint",
        email: COMPANY_SUPPORT_EMAIL,
        contactType: "customer support",
      },
    },
    {
      "@type": "WebSite",
      "@id": `${COMPANY_SITE_URL}#website`,
      name: `${COMPANY_BRAND_NAME} Technologies`,
      url: COMPANY_SITE_URL,
      description,
      publisher: {
        "@id": `${COMPANY_SITE_URL}#organization`,
      },
    },
    {
      "@type": "SoftwareApplication",
      "@id": `${COMPANY_SITE_URL}#software`,
      name: "XWorkmate",
      applicationCategory: "BusinessApplication",
      operatingSystem: "macOS, Windows, Linux, Android, Web",
      url: COMPANY_SITE_URL,
      author: {
        "@id": `${COMPANY_SITE_URL}#organization`,
      },
      offers: {
        "@type": "Offer",
        price: "0",
        priceCurrency: "USD",
      },
      description:
        "Unified AI workspace connecting models, autonomous agents, tools, and enterprise data.",
    },
  ],
}

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: defaultTitle,
    template: "%s | XWork Technologies",
  },
  description,
  openGraph: {
    type: "website",
    locale: "zh_CN",
    url: "/",
    title: defaultTitle,
    description,
    siteName: "XWork Technologies",
    images: ["/marketing/xworkmate-suite-hero.png"],
  },
}

export default function StaticDashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const analytics = resolveSiteAnalytics("brand")
  const shouldInitGtag = Boolean(
    analytics.googleTagManagerId || analytics.googleId,
  )

  return (
    <html lang="zh" style={{ colorScheme: "light" }} suppressHydrationWarning>
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
          }}
        />
        {analytics.googleTagManagerId ? (
          <script
            async
            src={`https://www.googletagmanager.com/gtm.js?id=${analytics.googleTagManagerId}`}
          />
        ) : null}
        {analytics.googleId ? (
          <script
            async
            src={`https://www.googletagmanager.com/gtag/js?id=${analytics.googleId}`}
          />
        ) : null}
        {shouldInitGtag ? (
          <script
            dangerouslySetInnerHTML={{
              __html: [
                "window.dataLayer = window.dataLayer || [];",
                "function gtag(){dataLayer.push(arguments);}",
                "gtag('js', new Date());",
                analytics.googleId
                  ? `gtag('config', ${JSON.stringify(analytics.googleId)});`
                  : "",
              ]
                .filter(Boolean)
                .join("\n"),
            }}
          />
        ) : null}
      </head>
      <body className="bg-[var(--color-background)] text-[var(--color-text)]">
        <StaticProviders>{children}</StaticProviders>
      </body>
    </html>
  )
}
