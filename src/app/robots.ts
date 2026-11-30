import type { MetadataRoute } from "next";
import { headers } from "next/headers";

export const dynamic = "force-dynamic";

const BRAND_ALLOWED_AGENTS = [
  "Googlebot",
  "Bingbot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "GPTBot",
  "PerplexityBot",
  "ClaudeBot",
  "Claude-SearchBot",
  "Claude-User",
  "*",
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

  if (isPlatformServiceHost(requestHost)) {
    return {
      rules: [{ userAgent: "*", disallow: "/" }],
    };
  }

  return {
    rules: BRAND_ALLOWED_AGENTS.map((userAgent) => ({
      userAgent,
      allow: BRAND_ALLOW_PATHS,
      disallow: BRAND_DISALLOW_PATHS,
    })),
    sitemap: "https://xworktech.com/sitemap.xml",
  };
}
