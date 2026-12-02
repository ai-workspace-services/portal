import type { MetadataRoute } from "next";
import { headers } from "next/headers";

import { COMPANY_SITE_URL } from "@/lib/company";

export const dynamic = "force-dynamic";

const BRAND_ALLOWED_AGENTS = [
  "Googlebot",
  "Bingbot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "GPTBot",
  "PerplexityBot",
  "*",
];

const CONSOLE_HOST = "console.svc.plus";
const BRAND_HOST = new URL(COMPANY_SITE_URL).hostname;
const CONSOLE_CONTENT_PATHS = [
  "/docs$",
  "/docs/",
  "/blog$",
  "/blog/",
  "/blogs$",
  "/blogs/",
];
const BRAND_CONTENT_PATHS = [
  ...CONSOLE_CONTENT_PATHS,
  "/ebooks$",
  "/ebooks/",
  "/products/open-platform$",
  "/products/open-platform/",
];
const ANTHROPIC_AGENTS = [
  "ClaudeBot",
  "Claude-SearchBot",
  "Claude-User",
  "Claude-Agent",
];
const RESTRICTED_CONTENT_AGENTS = [
  "Baiduspider",
  "Bytespider",
  "TikTokSpider",
  "Doubaobot",
  "Sogou",
  "TencentBot",
];

const BRAND_ALLOW_PATHS = ["/", "/_next/static/", "/_next/image"];
const BRAND_DISALLOW_PATHS = [
  "/admin/",
  "/api/",
  "/internal/",
  "/panel/",
  "/_next/data/",
];

function normalizeHost(rawHost: string | null | undefined): string {
  return (rawHost || "").split(",")[0].trim().split(":")[0].toLowerCase();
}

function isPlatformServiceHost(requestHost: string): boolean {
  return requestHost === "svc.plus" || requestHost.endsWith(".svc.plus");
}

export default async function robots(): Promise<MetadataRoute.Robots> {
  const requestHeaders = await headers();
  const forwardedHost = requestHeaders.get("x-forwarded-host");
  const requestHost = normalizeHost(
    forwardedHost || requestHeaders.get("host"),
  );

  if (requestHost === CONSOLE_HOST) {
    return {
      rules: [
        {
          userAgent: [...ANTHROPIC_AGENTS, ...RESTRICTED_CONTENT_AGENTS],
          disallow: "/",
        },
        { userAgent: "*", allow: CONSOLE_CONTENT_PATHS, disallow: "/" },
      ],
      sitemap: `https://${CONSOLE_HOST}/blogs/sitemap.xml`,
    };
  }

  if (isPlatformServiceHost(requestHost)) {
    return {
      rules: [{ userAgent: "*", disallow: "/" }],
    };
  }

  const brandRules = BRAND_ALLOWED_AGENTS.map((userAgent) => ({
    userAgent,
    allow: [...BRAND_ALLOW_PATHS, ...BRAND_CONTENT_PATHS],
    disallow: BRAND_DISALLOW_PATHS,
  }));
  const brandSitemap = `${COMPANY_SITE_URL}/sitemap.xml`;
  if (requestHost !== BRAND_HOST && requestHost !== `www.${BRAND_HOST}`) {
    return { rules: brandRules, sitemap: brandSitemap };
  }

  return {
    rules: [
      { userAgent: ANTHROPIC_AGENTS, disallow: "/*" },
      {
        userAgent: RESTRICTED_CONTENT_AGENTS,
        allow: BRAND_ALLOW_PATHS,
        disallow: [...BRAND_DISALLOW_PATHS, ...BRAND_CONTENT_PATHS],
      },
      ...brandRules,
    ],
    sitemap: [brandSitemap, `${COMPANY_SITE_URL}/docs/sitemap.xml`],
  };
}
