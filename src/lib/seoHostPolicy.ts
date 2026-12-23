const BRAND_HOST = "xworktech.com";
export const BRAND_ORIGIN = `https://${BRAND_HOST}`;

const SVC_PLUS_CANONICAL_HOST = "www.svc.plus";
const SVC_PLUS_HOSTS = new Set(["svc.plus", SVC_PLUS_CANONICAL_HOST]);
export const SVC_PLUS_ORIGIN = `https://${SVC_PLUS_CANONICAL_HOST}`;

export const XCONNECT_HOST = "xconnect.svc.plus";
export const XCONNECT_ORIGIN = `https://${XCONNECT_HOST}`;

export const XWORKMATE_HOST = "xworkmate.svc.plus";
export const XWORKMATE_ORIGIN = `https://${XWORKMATE_HOST}`;

export const XCONNECT_ZERO_HOST = "xconnect-zero.svc.plus";
export const XCONNECT_ZERO_ORIGIN = `https://${XCONNECT_ZERO_HOST}`;

export const OPEN_PLATFORM_HOST = "openplatform.svc.plus";
export const OPEN_PLATFORM_ORIGIN = `https://${OPEN_PLATFORM_HOST}`;

export const CONSOLE_HOST = "console.svc.plus";
export const CONSOLE_ORIGIN = `https://${CONSOLE_HOST}`;

export type SiteHostProfile =
  | "brand"
  | "svc-plus"
  | "xconnect"
  | "xworkmate"
  | "xconnect-zero"
  | "open-platform"
  | "console"
  | "internal";

export const ANTHROPIC_BLOCKED_AGENTS = [
  "ClaudeBot",
  "Claude-SearchBot",
  "Claude-User",
  "Claude-Agent",
] as const;

export const VISIBLE_SEARCH_AND_AI_AGENTS = [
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
  "xAI-Bot",
] as const;

export const RESTRICTED_CONTENT_AGENTS = [
  "Baiduspider",
  "Bytespider",
  "TikTokSpider",
  "Doubaobot",
  "Sogou",
  "TencentBot",
] as const;

export const BASELINE_MANAGED_SITES = [
  {
    key: "brand",
    domain: BRAND_HOST,
    origin: BRAND_ORIGIN,
    label: "xworktech.com",
    role: "XWork Technologies LLC 品牌主站",
  },
  {
    key: "svc-plus",
    domain: "www.svc.plus",
    origin: SVC_PLUS_ORIGIN,
    label: "www.svc.plus",
    role: "基础平台服务独立主站",
  },
  {
    key: "xconnect",
    domain: XCONNECT_HOST,
    origin: XCONNECT_ORIGIN,
    label: "xconnect.svc.plus",
    role: "XConnect 产品入口站（含产品页、认证与用户中心）",
  },
] as const;

export function normalizeHost(rawHost: string | null | undefined): string {
  return (rawHost || "").split(",")[0].trim().split(":")[0].toLowerCase();
}

export function resolveHostProfile(
  rawHost: string | null | undefined,
): SiteHostProfile {
  const host = normalizeHost(rawHost);
  if (!host || host === BRAND_HOST || host === `www.${BRAND_HOST}`) {
    return "brand";
  }
  if (SVC_PLUS_HOSTS.has(host)) {
    return "svc-plus";
  }
  if (host === XCONNECT_HOST) {
    return "xconnect";
  }
  if (host === XWORKMATE_HOST) {
    return "xworkmate";
  }
  if (host === XCONNECT_ZERO_HOST) {
    return "xconnect-zero";
  }
  if (host === OPEN_PLATFORM_HOST) {
    return "open-platform";
  }
  if (host === CONSOLE_HOST) {
    return "console";
  }
  if (host.endsWith(".svc.plus")) {
    return "internal";
  }
  return "brand";
}

export function resolveCanonicalOrigin(
  rawHost: string | null | undefined,
): string {
  const profile = resolveHostProfile(rawHost);
  switch (profile) {
    case "brand":
      return BRAND_ORIGIN;
    case "svc-plus":
      return SVC_PLUS_ORIGIN;
    case "xconnect":
      return XCONNECT_ORIGIN;
    case "xworkmate":
      return XWORKMATE_ORIGIN;
    case "xconnect-zero":
      return XCONNECT_ZERO_ORIGIN;
    case "open-platform":
      return OPEN_PLATFORM_ORIGIN;
    case "console":
      return CONSOLE_ORIGIN;
    case "internal":
      return (process.env.NEXT_PUBLIC_SITE_URL || CONSOLE_ORIGIN).replace(
        /\/$/,
        "",
      );
  }
}

export function isNoindexHost(rawHost: string | null | undefined): boolean {
  const profile = resolveHostProfile(rawHost);
  return profile === "console" || profile === "internal";
}
