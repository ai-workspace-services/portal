import type { MetadataRoute } from "next";

import {
  ANTHROPIC_BLOCKED_AGENTS,
  BRAND_ORIGIN,
  CONSOLE_HOST,
  OPEN_PLATFORM_ORIGIN,
  RESTRICTED_CONTENT_AGENTS,
  SVC_PLUS_ORIGIN,
  XCONNECT_ORIGIN,
  XCONNECT_ZERO_ORIGIN,
  XWORKMATE_ORIGIN,
  normalizeHost,
  resolveHostProfile,
  type SiteHostProfile,
} from "@/lib/seoHostPolicy";

export const ROBOTS_CONTENT_SIGNAL =
  "search=yes, ai-input=yes, ai-train=no";

const CONTENT_SIGNAL_PROFILES = new Set<SiteHostProfile>([
  "brand",
  "svc-plus",
  "xconnect",
  "xworkmate",
  "xconnect-zero",
  "open-platform",
  "console",
]);

export function hasRobotsContentSignal(profile: SiteHostProfile): boolean {
  return CONTENT_SIGNAL_PROFILES.has(profile);
}

const BRAND_ALLOWED_AGENTS = [
  "Googlebot",
  "AdsBot-Google",
  "AdsBot-Google-Mobile",
  "Bingbot",
  "OAI-SearchBot",
  "OAI-AdsBot",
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
  "AdsBot-Google",
  "AdsBot-Google-Mobile",
  "Bingbot",
  "OAI-SearchBot",
  "OAI-AdsBot",
  "ChatGPT-User",
  "PerplexityBot",
  "Perplexity-User",
  "Applebot",
  "DuckAssistBot",
  "GrokBot",
  "*",
];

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

const XCONNECT_ALLOW_PATHS = ["/", "/referral", "/_next/static/", "/_next/image"];
const PRODUCT_LANDING_ALLOW_PATHS = ["/", "/_next/static/", "/_next/image"];
const XCONNECT_DISALLOW_PATHS = [
  "/panel/",
  "/admin/",
  "/api/",
  "/internal/",
  "/login",
  "/register",
  "/_next/data/",
];

function toStringList(value: string | string[] | undefined): string[] {
  if (!value) {
    return [];
  }
  return Array.isArray(value) ? value : [value];
}

export function buildRobotsConfig(
  rawHost: string | null | undefined,
): MetadataRoute.Robots {
  const requestHost = normalizeHost(rawHost);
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

    case "xworkmate":
      return {
        rules: [
          { userAgent: [...ANTHROPIC_BLOCKED_AGENTS], disallow: "/*" },
          ...PUBLIC_PLATFORM_ALLOWED_AGENTS.map((userAgent) => ({
            userAgent,
            allow: PRODUCT_LANDING_ALLOW_PATHS,
            disallow: XCONNECT_DISALLOW_PATHS,
          })),
        ],
        sitemap: `${XWORKMATE_ORIGIN}/sitemap.xml`,
      };

    case "xconnect-zero":
      return {
        rules: [
          { userAgent: [...ANTHROPIC_BLOCKED_AGENTS], disallow: "/*" },
          ...PUBLIC_PLATFORM_ALLOWED_AGENTS.map((userAgent) => ({
            userAgent,
            allow: PRODUCT_LANDING_ALLOW_PATHS,
            disallow: XCONNECT_DISALLOW_PATHS,
          })),
        ],
        sitemap: `${XCONNECT_ZERO_ORIGIN}/sitemap.xml`,
      };

    case "open-platform":
      return {
        rules: [
          { userAgent: [...ANTHROPIC_BLOCKED_AGENTS], disallow: "/*" },
          ...PUBLIC_PLATFORM_ALLOWED_AGENTS.map((userAgent) => ({
            userAgent,
            allow: PRODUCT_LANDING_ALLOW_PATHS,
            disallow: XCONNECT_DISALLOW_PATHS,
          })),
        ],
        sitemap: `${OPEN_PLATFORM_ORIGIN}/sitemap.xml`,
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

/**
 * Renders RFC 9309 robots.txt text from `buildRobotsConfig` and appends
 * `Content-Signal` preferences for public indexable profiles.
 */
export function renderRobotsTxt(rawHost: string | null | undefined): string {
  const profile = resolveHostProfile(normalizeHost(rawHost));
  const includeContentSignal = hasRobotsContentSignal(profile);
  const config = buildRobotsConfig(rawHost);
  const rules = Array.isArray(config.rules) ? config.rules : [config.rules];

  const blocks = rules.map((rule) => {
    const lines: string[] = [];
    const userAgents = toStringList(rule.userAgent);

    for (const agent of userAgents) {
      lines.push(`User-agent: ${agent}`);
    }
    for (const allowPath of toStringList(rule.allow)) {
      lines.push(`Allow: ${allowPath}`);
    }
    for (const disallowPath of toStringList(rule.disallow)) {
      lines.push(`Disallow: ${disallowPath}`);
    }
    if (typeof rule.crawlDelay === "number") {
      lines.push(`Crawl-delay: ${rule.crawlDelay}`);
    }
    if (includeContentSignal && userAgents.includes("*")) {
      lines.push(`Content-Signal: ${ROBOTS_CONTENT_SIGNAL}`);
    }

    return lines.join("\n");
  });

  const sections = blocks.filter(Boolean);
  const sitemaps = toStringList(config.sitemap);

  if (sitemaps.length > 0) {
    sections.push(sitemaps.map((url) => `Sitemap: ${url}`).join("\n"));
  }
  if (config.host) {
    sections.push(`Host: ${config.host}`);
  }

  return `${sections.join("\n\n")}\n`;
}
