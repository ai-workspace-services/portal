import type { MetadataRoute } from "next";
import { headers } from "next/headers";

import {
  ANTHROPIC_BLOCKED_AGENTS,
  BRAND_ORIGIN,
  CONSOLE_CONTENT_ROUTES,
  CONSOLE_HOST,
  RESTRICTED_CONTENT_AGENTS,
  SVC_PLUS_ORIGIN,
  XCONNECT_ORIGIN,
  XCONNECT_PUBLIC_ROUTES,
  normalizeHost,
  resolveHostProfile,
} from "@/lib/seoHostPolicy";

export const dynamic = "force-dynamic";

const BRAND_ALLOWED_AGENTS = [
  "Googlebot",
  "Bingbot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "GPTBot",
  "PerplexityBot",
  "Perplexity-User",
  "Applebot",
  "DuckAssistBot",
  "GrokBot",
  "*",
];

const PUBLIC_PLATFORM_ALLOWED_AGENTS = [
  "Googlebot",
  "Bingbot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "PerplexityBot",
  "Perplexity-User",
  "Applebot",
  "DuckAssistBot",
  "GrokBot",
  "*",
];

const [CONSOLE_DOCS_ROUTE, CONSOLE_BLOGS_ROUTE] = CONSOLE_CONTENT_ROUTES;
const CONSOLE_CONTENT_PATHS = [
  `${CONSOLE_DOCS_ROUTE}$`,
  `${CONSOLE_DOCS_ROUTE}/`,
  "/blog$",
  "/blog/",
  `${CONSOLE_BLOGS_ROUTE}$`,
  `${CONSOLE_BLOGS_ROUTE}/`,
];
const BRAND_CONTENT_PATHS = [
  ...CONSOLE_CONTENT_PATHS,
  "/ebooks$",
  "/ebooks/",
  "/products/open-platform$",
  "/products/open-platform/",
];

const BRAND_ALLOW_PATHS = ["/", "/_next/static/", "/_next/image"];
const BRAND_DISALLOW_PATHS = [
  "/admin/",
  "/api/",
  "/internal/",
  "/panel/",
  "/_next/data/",
];

const SVC_PLUS_ALLOW_PATHS = ["/", "/_next/static/", "/_next/image"];
const SVC_PLUS_DISALLOW_PATHS = [
  "/admin/",
  "/api/",
  "/internal/",
  "/panel/",
  "/login",
  "/register",
  "/_next/data/",
];

const XCONNECT_ALLOW_PATHS = [
  ...XCONNECT_PUBLIC_ROUTES,
  "/_next/static/",
  "/_next/image",
];
const XCONNECT_DISALLOW_PATHS = [
  "/panel/",
  "/admin/",
  "/api/",
  "/internal/",
  "/login",
  "/register",
  "/_next/data/",
];

export default async function robots(): Promise<MetadataRoute.Robots> {
  const requestHeaders = await headers();
  const forwardedHost = requestHeaders.get("x-forwarded-host");
  const requestHost = normalizeHost(
    forwardedHost || requestHeaders.get("host"),
  );
  const profile = resolveHostProfile(requestHost);

  switch (profile) {
    case "brand": {
      const brandRules = BRAND_ALLOWED_AGENTS.map((userAgent) => ({
        userAgent,
        allow: [...BRAND_ALLOW_PATHS, ...BRAND_CONTENT_PATHS],
        disallow: BRAND_DISALLOW_PATHS,
      }));
      return {
        rules: [
          { userAgent: [...ANTHROPIC_BLOCKED_AGENTS], disallow: "/*" },
          {
            userAgent: [...RESTRICTED_CONTENT_AGENTS],
            allow: BRAND_ALLOW_PATHS,
            disallow: [...BRAND_DISALLOW_PATHS, ...BRAND_CONTENT_PATHS],
          },
          ...brandRules,
        ],
        sitemap: [
          `${BRAND_ORIGIN}/sitemap.xml`,
          `${BRAND_ORIGIN}/docs/sitemap.xml`,
        ],
      };
    }

    case "svc-plus":
      return {
        rules: [
          { userAgent: [...ANTHROPIC_BLOCKED_AGENTS], disallow: "/*" },
          ...PUBLIC_PLATFORM_ALLOWED_AGENTS.map((userAgent) => ({
            userAgent,
            allow: SVC_PLUS_ALLOW_PATHS,
            disallow: SVC_PLUS_DISALLOW_PATHS,
          })),
        ],
        sitemap: `${SVC_PLUS_ORIGIN}/sitemap.xml`,
      };

    case "xconnect":
      return {
        rules: [
          { userAgent: [...ANTHROPIC_BLOCKED_AGENTS], disallow: "/*" },
          ...PUBLIC_PLATFORM_ALLOWED_AGENTS.map((userAgent) => ({
            userAgent,
            allow: XCONNECT_ALLOW_PATHS,
            disallow: XCONNECT_DISALLOW_PATHS,
          })),
        ],
        sitemap: `${XCONNECT_ORIGIN}/sitemap.xml`,
      };

    case "console":
      return {
        rules: [
          {
            userAgent: [
              ...ANTHROPIC_BLOCKED_AGENTS,
              ...RESTRICTED_CONTENT_AGENTS,
            ],
            disallow: "/",
          },
          { userAgent: "*", allow: CONSOLE_CONTENT_PATHS, disallow: "/" },
        ],
        sitemap: `https://${CONSOLE_HOST}/blogs/sitemap.xml`,
      };

    case "internal":
      return {
        rules: [{ userAgent: "*", disallow: "/" }],
      };
  }
}
