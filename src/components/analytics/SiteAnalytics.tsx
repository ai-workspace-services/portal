import Script from "next/script";
import EmailPrivacyBoundary from "./EmailPrivacyBoundary";

import VercelWebAnalytics from "@/components/analytics/VercelWebAnalytics";
import type { SiteHostProfile } from "@/lib/seoHostPolicy";
import { resolveSiteAnalytics } from "@/lib/siteAnalytics";

/**
 * <head> 里的分析脚本。每一项都可以按站点/环境变量单独开关，关掉就一个请求都不发。
 */
export function SiteAnalyticsScripts({
  hostProfile,
}: {
  hostProfile?: SiteHostProfile;
} = {}) {
  const analytics = resolveSiteAnalytics(hostProfile);
  const shouldInitGtag = Boolean(
    analytics.googleTagManagerId || analytics.googleId,
  );

  return (
    <EmailPrivacyBoundary>
      {analytics.googleTagManagerId ? (
        <Script
          src={`https://www.googletagmanager.com/gtm.js?id=${analytics.googleTagManagerId}`}
          strategy="afterInteractive"
        />
      ) : null}

      {analytics.googleId ? (
        <Script
          src={`https://www.googletagmanager.com/gtag/js?id=${analytics.googleId}`}
          strategy="afterInteractive"
        />
      ) : null}

      {shouldInitGtag ? (
        <Script id="gtag-init" strategy="afterInteractive">
          {[
            "window.dataLayer = window.dataLayer || [];",
            "function gtag(){dataLayer.push(arguments);}",
            "gtag('js', new Date());",
            analytics.googleId
              ? `gtag('config', ${JSON.stringify(analytics.googleId)});`
              : "",
          ]
            .filter(Boolean)
            .join("\n")}
        </Script>
      ) : null}

      {analytics.cloudflareToken ? (
        <Script
          src="https://static.cloudflareinsights.com/beacon.min.js"
          data-cf-beacon={JSON.stringify({ token: analytics.cloudflareToken })}
          strategy="afterInteractive"
        />
      ) : null}
    </EmailPrivacyBoundary>
  );
}

/** <body> 末尾的分析组件。 */
export function SiteAnalyticsBody() {
  const analytics = resolveSiteAnalytics();

  return analytics.vercel ? (
    <EmailPrivacyBoundary>
      <VercelWebAnalytics />
    </EmailPrivacyBoundary>
  ) : null;
}
