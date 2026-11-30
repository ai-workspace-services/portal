/* eslint-disable @next/next/no-page-custom-font */


import './globals.css'
import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { AppProviders } from './AppProviders'
import { SiteAnalyticsBody, SiteAnalyticsScripts } from '@/components/analytics/SiteAnalytics'
import { resolveWebReleaseMetadata } from '@/lib/webReleaseMetadata'
import { getConsoleIntegrationDefaults } from '@/server/consoleIntegrations'

const PLATFORM_SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://console.svc.plus'
const LLC_SITE_URL = 'https://xworktech.com'
const LLC_HOSTS = new Set(['xworktech.com', 'www.xworktech.com'])
const DEFAULT_TITLE = 'XWorkmate · XConnect · AI Workspace | XWork Technologies'
const DEFAULT_DESCRIPTION =
  'XWork Technologies 打造开放的 AI 工作空间平台:XWorkmate 让 AI 真正参与你的工作,XConnect 提供稳定安全的连接能力,Open Platform 提供开源、可控、可扩展的基础设施支撑。支持托管使用,也支持自建部署。'
const DEFAULT_OG_IMAGE = '/marketing/xworkmate-suite-hero.png'

function normalizeHost(rawHost: string | null | undefined): string {
  return (rawHost || '').split(',')[0].trim().split(':')[0].toLowerCase()
}

function isBrandHost(requestHost: string): boolean {
  return LLC_HOSTS.has(normalizeHost(requestHost))
}

function isPlatformServiceHost(requestHost: string): boolean {
  const normalized = normalizeHost(requestHost)
  return normalized === 'svc.plus' || normalized.endsWith('.svc.plus')
}

async function resolveRequestHost(): Promise<string> {
  const requestHeaders = await headers()
  const forwardedHost = requestHeaders.get('x-forwarded-host')
  return normalizeHost(forwardedHost || requestHeaders.get('host'))
}

async function siteUrlForRequest(requestHost?: string): Promise<string> {
  const host = requestHost ?? (await resolveRequestHost())
  return isBrandHost(host) ? LLC_SITE_URL : PLATFORM_SITE_URL
}

export async function generateMetadata(): Promise<Metadata> {
  const requestHost = await resolveRequestHost()
  const siteUrl = await siteUrlForRequest(requestHost)
  const platformServiceHost = isPlatformServiceHost(requestHost)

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
    robots: platformServiceHost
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

const htmlAttributes = { lang: 'zh' }
const bodyClassName = 'bg-[var(--color-background)] text-[var(--color-text)]'

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const assistantDefaults = getConsoleIntegrationDefaults()
  const releaseMetadata = resolveWebReleaseMetadata()
  const siteUrl = await siteUrlForRequest()

  return (
    <html {...htmlAttributes} style={{ colorScheme: 'light' }} suppressHydrationWarning>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="theme-color" content="#6366f1" />
        {releaseMetadata.image ? <meta name="svc-plus-release-image" content={releaseMetadata.image} /> : null}
        {releaseMetadata.tag ? <meta name="svc-plus-release-tag" content={releaseMetadata.tag} /> : null}
        {releaseMetadata.commit ? <meta name="svc-plus-release-commit" content={releaseMetadata.commit} /> : null}
        {releaseMetadata.version ? <meta name="svc-plus-release-version" content={releaseMetadata.version} /> : null}
        <link
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=swap"
          rel="stylesheet"
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              '@context': 'https://schema.org',
              '@graph': [
                {
                  '@type': 'Organization',
                  name: 'XWork Technologies LLC',
                  url: siteUrl,
                  logo: `${siteUrl}/icons/cloudnative_32.png`,
                  description: DEFAULT_DESCRIPTION,
                  sameAs: [
                    'https://github.com/ai-workspace-lab',
                    'https://x.com/Cloud_Neutral',
                    'https://www.linkedin.com/in/haitaopan/',
                  ],
                  contactPoint: {
                    '@type': 'ContactPoint',
                    email: 'support@xworktech.com',
                    contactType: 'customer support',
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
                {
                  '@type': 'WebSite',
                  name: 'XWork Technologies',
                  url: siteUrl,
                  description: DEFAULT_DESCRIPTION,
                },
              ],
            }).replace(/</g, '\\u003c'),
          }}
        />
        <SiteAnalyticsScripts />
      </head>
      <body className={bodyClassName}>
        <AppProviders assistantDefaults={assistantDefaults}>{children}</AppProviders>
        <SiteAnalyticsBody />
      </body>
    </html>
  )
}
