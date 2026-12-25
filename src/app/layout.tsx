/* eslint-disable @next/next/no-page-custom-font */


import './globals.css'
import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { AppProviders } from './AppProviders'
import { GuanceBypass } from '@/components/analytics/GuanceBypass'
import { SiteAnalyticsBody, SiteAnalyticsScripts } from '@/components/analytics/SiteAnalytics'
import { resolveGuanceBypassConfig } from '@/lib/guanceBypass'
import {
  isNoindexHost,
  normalizeHost,
  resolveCanonicalOrigin,
  resolveHostProfile,
} from '@/lib/seoHostPolicy'
import { DEFAULT_SITE_DESCRIPTION, buildJsonLdGraph } from '@/lib/seoJsonLd'
import { resolveWebReleaseMetadata } from '@/lib/webReleaseMetadata'
import { getConsoleIntegrationDefaults } from '@/server/consoleIntegrations'

const DEFAULT_TITLE = 'XWorkmate · XConnect · XConnect Zero & Open Platform | XWork Technologies'
const DEFAULT_DESCRIPTION = DEFAULT_SITE_DESCRIPTION
const DEFAULT_OG_IMAGE = '/marketing/xworkmate-suite-hero.png'

async function resolveRequestHost(): Promise<string> {
  const requestHeaders = await headers()
  const forwardedHost = requestHeaders.get('x-forwarded-host')
  return normalizeHost(forwardedHost || requestHeaders.get('host'))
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
  const guanceBypass = resolveGuanceBypassConfig(process.env, releaseMetadata)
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
        <GuanceBypass config={guanceBypass} />
      </body>
    </html>
  )
}
