/* eslint-disable @next/next/no-page-custom-font */


import './globals.css'
import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { AppProviders } from './AppProviders'
import { SiteAnalyticsBody, SiteAnalyticsScripts } from '@/components/analytics/SiteAnalytics'
import {
  BRAND_ORIGIN,
  SVC_PLUS_ORIGIN,
  XCONNECT_ORIGIN,
  type SiteHostProfile,
  isNoindexHost,
  normalizeHost,
  resolveCanonicalOrigin,
  resolveHostProfile,
} from '@/lib/seoHostPolicy'
import { resolveWebReleaseMetadata } from '@/lib/webReleaseMetadata'
import { getConsoleIntegrationDefaults } from '@/server/consoleIntegrations'
import { getRequestContentLanguage } from '@/server/contentLanguage'

const DEFAULT_TITLE = 'XWorkmate · XConnect · AI Workspace | XWork Technologies'
const DEFAULT_DESCRIPTION =
  'XWork Technologies 打造开放的 AI 工作空间平台:XWorkmate 让 AI 真正参与你的工作,XConnect 提供稳定安全的连接能力,Open Platform 提供开源、可控、可扩展的基础设施支撑。支持托管使用,也支持自建部署。'
const DEFAULT_OG_IMAGE = '/marketing/xworkmate-suite-hero.png'

async function resolveRequestHost(): Promise<string> {
  const requestHeaders = await headers()
  const forwardedHost = requestHeaders.get('x-forwarded-host')
  return normalizeHost(forwardedHost || requestHeaders.get('host'))
}

function buildOrganizationJsonLd(origin: string, includeId = true) {
  return {
    '@type': 'Organization',
    ...(includeId ? { '@id': `${origin}#organization` } : {}),
    name: 'XWork Technologies LLC',
    url: origin,
    logo: `${origin}/icons/cloudnative_32.png`,
    description: DEFAULT_DESCRIPTION,
    sameAs: [
      'https://github.com/ai-workspace-lab',
      'https://x.com/manbuzhe2026',
      'https://www.linkedin.com/in/haitaopan/',
    ],
    contactPoint: {
      '@type': 'ContactPoint',
      email: 'support@xworktech.com',
      contactType: 'customer support',
    },
  }
}

function buildJsonLdGraph(profile: SiteHostProfile, siteUrl: string) {
  switch (profile) {
    case 'brand':
      return [
        buildOrganizationJsonLd(BRAND_ORIGIN),
        {
          '@type': 'WebSite',
          '@id': `${BRAND_ORIGIN}#website`,
          name: 'XWork Technologies',
          url: BRAND_ORIGIN,
          description: DEFAULT_DESCRIPTION,
          publisher: {
            '@id': `${BRAND_ORIGIN}#organization`,
          },
        },
        {
          '@type': 'SoftwareApplication',
          name: 'XWorkmate',
          applicationCategory: 'BusinessApplication',
          operatingSystem: 'macOS, Windows, Linux, Android, Web',
          offers: {
            '@type': 'Offer',
            price: '0',
            priceCurrency: 'USD',
          },
          description:
            'Unified AI workspace connecting models, autonomous agents, tools, and enterprise data.',
        },
      ]

    case 'svc-plus':
      return [
        {
          '@type': 'WebSite',
          '@id': `${SVC_PLUS_ORIGIN}#website`,
          name: 'SVC Plus',
          url: SVC_PLUS_ORIGIN,
          description: DEFAULT_DESCRIPTION,
          publisher: {
            '@type': 'Organization',
            '@id': `${BRAND_ORIGIN}#organization`,
            name: 'XWork Technologies LLC',
            url: BRAND_ORIGIN,
          },
        },
        buildOrganizationJsonLd(BRAND_ORIGIN),
      ]

    case 'xconnect':
      return [
        {
          '@type': 'WebSite',
          '@id': `${XCONNECT_ORIGIN}#website`,
          name: 'XConnect',
          url: XCONNECT_ORIGIN,
          description: DEFAULT_DESCRIPTION,
          publisher: {
            '@id': `${BRAND_ORIGIN}#organization`,
          },
        },
        buildOrganizationJsonLd(BRAND_ORIGIN),
        {
          '@type': 'SoftwareApplication',
          name: 'XConnect',
          url: XCONNECT_ORIGIN,
          applicationCategory: 'NetworkingApplication',
          operatingSystem: 'macOS, Windows, Linux, iOS, Android',
          offers: {
            '@type': 'Offer',
            price: '0',
            priceCurrency: 'USD',
          },
          description:
            'Open-source global AI connectivity accelerator with real-time diagnostics and repair guidance.',
        },
      ]

    case 'console':
    case 'internal':
      return [
        buildOrganizationJsonLd(siteUrl, false),
        {
          '@type': 'SoftwareApplication',
          name: 'XWorkmate',
          applicationCategory: 'BusinessApplication',
          operatingSystem: 'macOS, Windows, Linux, Android, Web',
          offers: {
            '@type': 'Offer',
            price: '0',
            priceCurrency: 'USD',
          },
          description:
            'Unified AI workspace connecting models, autonomous agents, tools, and enterprise data.',
        },
        {
          '@type': 'WebSite',
          name: 'XWork Technologies',
          url: siteUrl,
          description: DEFAULT_DESCRIPTION,
        },
      ]
  }
}

export async function generateMetadata(): Promise<Metadata> {
  const [requestHost, htmlLang] = await Promise.all([
    resolveRequestHost(),
    getRequestContentLanguage(),
  ])
  const siteUrl = resolveCanonicalOrigin(requestHost)
  const noindexHost = isNoindexHost(requestHost)

  return {
    metadataBase: new URL(siteUrl),
    title: {
      default: DEFAULT_TITLE,
      template: '%s | XWork Technologies',
    },
    description: DEFAULT_DESCRIPTION,
    applicationName: 'XWorkmate',
    category: 'technology',
    authors: [{ name: 'XWork Technologies' }],
    creator: 'XWork Technologies',
    publisher: 'XWork Technologies LLC',
    formatDetection: {
      email: false,
      address: false,
      telephone: false,
    },
    openGraph: {
      type: 'website',
      locale: htmlLang === 'en' ? 'en_US' : 'zh_CN',
      url: '/',
      title: DEFAULT_TITLE,
      description: DEFAULT_DESCRIPTION,
      siteName: 'XWork Technologies',
      images: [
        {
          url: DEFAULT_OG_IMAGE,
          width: 1920,
          height: 1080,
          alt: 'XWorkmate · XConnect · AI Workspace — XWork Technologies Open Platform',
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: DEFAULT_TITLE,
      description: DEFAULT_DESCRIPTION,
      images: [DEFAULT_OG_IMAGE],
    },
    robots: noindexHost
      ? {
          index: false,
          follow: false,
        }
      : {
          index: true,
          follow: true,
          googleBot: {
            index: true,
            follow: true,
            'max-video-preview': -1,
            'max-image-preview': 'large',
            'max-snippet': -1,
          },
        },
  }
}

const bodyClassName = 'bg-[var(--color-background)] text-[var(--color-text)]'

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const assistantDefaults = getConsoleIntegrationDefaults()
  const releaseMetadata = resolveWebReleaseMetadata()
  const [requestHost, htmlLang] = await Promise.all([
    resolveRequestHost(),
    getRequestContentLanguage(),
  ])
  const hostProfile = resolveHostProfile(requestHost)
  const siteUrl = resolveCanonicalOrigin(requestHost)

  return (
    <html lang={htmlLang} style={{ colorScheme: 'light' }} suppressHydrationWarning>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="theme-color" content="#6366f1" />
        {releaseMetadata.image ? <meta name="svc-plus-release-image" content={releaseMetadata.image} /> : null}
        {releaseMetadata.tag ? <meta name="svc-plus-release-tag" content={releaseMetadata.tag} /> : null}
        {releaseMetadata.commit ? <meta name="svc-plus-release-commit" content={releaseMetadata.commit} /> : null}
        {releaseMetadata.version ? <meta name="svc-plus-release-version" content={releaseMetadata.version} /> : null}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              '@context': 'https://schema.org',
              '@graph': buildJsonLdGraph(hostProfile, siteUrl),
            }).replace(/</g, '\\u003c'),
          }}
        />
        <SiteAnalyticsScripts hostProfile={hostProfile} />
      </head>
      <body className={bodyClassName}>
        <AppProviders assistantDefaults={assistantDefaults}>{children}</AppProviders>
        <SiteAnalyticsBody />
      </body>
    </html>
  )
}
