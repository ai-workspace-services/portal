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

const DEFAULT_TITLE = 'XWorkmate · XConnect · XConnect Zero & Open Platform | XWork Technologies'
const DEFAULT_DESCRIPTION =
  'XWork Technologies LLC 提供三个开源产品与一套平台解决方案：XWorkmate（基于 DeepSeek Harness 的 AI 工作空间）、XConnect（跨端 AI 连接与诊断）、XConnect Zero（可自建零信任内网互联）及 Open Platform（开源基础设施与多云治理）。'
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
      'https://github.com/shipyard-kit',
      'https://github.com/shipyard-products',
      'https://github.com/cloud-neutral-infra',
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
          '@type': 'ItemList',
          '@id': `${BRAND_ORIGIN}#catalog`,
          name: 'XWork Technologies Products & Open Platform',
          itemListElement: [
            {
              '@type': 'ListItem',
              position: 1,
              item: {
                '@type': 'SoftwareApplication',
                name: 'XWorkmate',
                url: `${BRAND_ORIGIN}/products/xworkmate`,
                applicationCategory: 'BusinessApplication',
                operatingSystem: 'macOS, Windows, Linux, iOS, Android, Web',
                offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
                description:
                  'Open-source DeepSeek Harness (DSH) AI workspace distribution with built-in XConnect-One remote connectivity plugin.',
              },
            },
            {
              '@type': 'ListItem',
              position: 2,
              item: {
                '@type': 'SoftwareApplication',
                name: 'XConnect',
                url: `${BRAND_ORIGIN}/products/xconnect`,
                applicationCategory: 'NetworkingApplication',
                operatingSystem: 'macOS, Windows, Linux, iOS, Android',
                offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
                description:
                  'Open-source cross-platform AI connectivity and real-time link diagnostics client.',
              },
            },
            {
              '@type': 'ListItem',
              position: 3,
              item: {
                '@type': 'SoftwareApplication',
                name: 'XConnect Zero',
                url: `${BRAND_ORIGIN}/products/xconnect-zero`,
                applicationCategory: 'SecurityApplication',
                operatingSystem: 'Linux, macOS, Docker, Windows',
                offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
                description:
                  'Self-hostable zero-trust overlay network built from XConnect-One and XConnect-Gateway over TLS 443.',
              },
            },
            {
              '@type': 'ListItem',
              position: 4,
              item: {
                '@type': 'SoftwareSourceCode',
                name: 'Open Platform',
                url: `${BRAND_ORIGIN}/products/open-platform`,
                codeRepository: 'https://github.com/cloud-neutral-infra/platform-ops-toolkit',
                description:
                  'Self-managed open infrastructure and multi-cloud governance solution combining IaC, GitOps, Vault, and observability.',
              },
            },
          ],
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
            'Open-source cross-platform AI connectivity client with real-time diagnostics and repair guidance.',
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
  const requestHost = await resolveRequestHost()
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
      locale: 'zh_CN',
      alternateLocale: ['en_US'],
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
  const requestHeaders = await headers()
  const requestLocale = requestHeaders.get('x-locale') === 'en' ? 'en' : 'zh-CN'
  const requestHost = await resolveRequestHost()
  const hostProfile = resolveHostProfile(requestHost)
  const siteUrl = resolveCanonicalOrigin(requestHost)

  return (
    <html lang={requestLocale} style={{ colorScheme: 'light' }} suppressHydrationWarning>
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
