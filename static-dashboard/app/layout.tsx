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
const defaultTitle =
  "XWorkmate · XConnect · XConnect Zero & Open Platform | XWork Technologies"
const description =
  "XWork Technologies LLC 提供三个开源产品与一套平台解决方案：XWorkmate（DSH / AI Workspace）、XConnect、XConnect Zero 与 Open Platform。"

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
        "https://github.com/ai-workspace-xstream",
        "https://github.com/ai-workspace-infra",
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
      "@type": "ItemList",
      "@id": `${COMPANY_SITE_URL}#catalog`,
      name: "XWork Technologies Products & Open Platform",
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          item: {
            "@type": "SoftwareApplication",
            name: "XWorkmate",
            url: `${COMPANY_SITE_URL}/products/xworkmate`,
            applicationCategory: "BusinessApplication",
            operatingSystem: "macOS, Windows, Linux, iOS, Android, Web",
            offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
          },
        },
        {
          "@type": "ListItem",
          position: 2,
          item: {
            "@type": "SoftwareApplication",
            name: "XConnect",
            url: `${COMPANY_SITE_URL}/products/xconnect`,
            applicationCategory: "NetworkingApplication",
            operatingSystem: "macOS, Windows, Linux, iOS, Android",
            offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
          },
        },
        {
          "@type": "ListItem",
          position: 3,
          item: {
            "@type": "SoftwareApplication",
            name: "XConnect Zero",
            url: `${COMPANY_SITE_URL}/products/xconnect-zero`,
            applicationCategory: "SecurityApplication",
            operatingSystem: "Linux, macOS, Docker, Windows",
            offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
          },
        },
        {
          "@type": "ListItem",
          position: 4,
          item: {
            "@type": "SoftwareSourceCode",
            name: "Open Platform",
            url: `${COMPANY_SITE_URL}/products/open-platform`,
            codeRepository:
              "https://github.com/ai-workspace-infra/platform-ops-toolkit",
          },
        },
      ],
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
