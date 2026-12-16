import type { SiteHostProfile } from "./seoHostPolicy";

/**
 * 站点分析工具的开关与凭据：
 * - 非品牌主站由环境变量下发（GitOps → CI 构建环境 → 这里），不在源码里写死通用厂商凭据。
 * - xworktech.com (`brand` profile) 默认绑定专属 Google Tag Manager (GTM-MZRZN4V9) 与 GA4 (G-8VDD1HV3XP)，
 *   并支持通过 NEXT_PUBLIC_ANALYTICS_BRAND_GOOGLE_ID / NEXT_PUBLIC_ANALYTICS_BRAND_GTM_ID 覆盖或关闭；
 *   不回退到通用 NEXT_PUBLIC_ANALYTICS_GOOGLE_ID，避免与 svc.plus 等独立站点混淆。
 *
 * 为什么用 NEXT_PUBLIC_：公共 boundary 的首页等页面是静态预渲染的，layout 在
 * **构建期**执行，Worker 运行时的 vars 影响不到已经渲染好的 HTML。所以这些值必须
 * 在构建期就 inline 进去。（也因此下面必须写成完整的 process.env.XXX 字面量，
 * 不能用 process.env[key] 动态取，否则 Next 不会替换。）
 *
 * 取值语义：
 *   未设置        → 使用站点默认值（非 brand 为关闭）
 *   空串/off/false/0 → 关闭该项
 *   其它          → 作为 id/token 使用
 * 另有总开关 NEXT_PUBLIC_ANALYTICS_DISABLED=1，一把全关（预发、私有化部署用）。
 */

export const XWORKTECH_GOOGLE_ANALYTICS_ID = "G-8VDD1HV3XP";
export const XWORKTECH_GTM_ID = "GTM-MZRZN4V9";

const DISABLED_VALUES = new Set(["", "off", "false", "0", "no"]);

/**
 * 不在源码中保留厂商 measurement id 或 token。未配置的分析项保持关闭，
 * 避免私有化或受限网络环境加载无关的第三方资源。
 */
function resolve(
  raw: string | undefined,
  fallback?: string,
): string | undefined {
  if (raw === undefined) {
    return fallback;
  }

  const trimmed = raw.trim();
  return DISABLED_VALUES.has(trimmed.toLowerCase()) ? undefined : trimmed;
}

function resolveFlag(raw: string | undefined, fallback: boolean): boolean {
  if (raw === undefined) {
    return fallback;
  }

  const trimmed = raw.trim().toLowerCase();
  return DISABLED_VALUES.has(trimmed)
    ? false
    : ["1", "on", "true", "yes"].includes(trimmed);
}

export type SiteAnalyticsConfig = {
  /** Google Analytics measurement id */
  googleId?: string;
  /** Google Tag Manager container id */
  googleTagManagerId?: string;
  /** Cloudflare Web Analytics beacon token */
  cloudflareToken?: string;
  /**
   * Vercel Web Analytics。默认关：本站跑在 Cloudflare 上，
   * /_vercel/insights/script.js 不存在，开着只会每页 404 一次并被 MIME 拦下。
   * 真部署到 Vercel 时把 NEXT_PUBLIC_ANALYTICS_VERCEL 设成 1 即可。
   */
  vercel: boolean;
};

export function resolveSiteAnalytics(
  hostProfile?: SiteHostProfile,
): SiteAnalyticsConfig {
  if (resolveFlag(process.env.NEXT_PUBLIC_ANALYTICS_DISABLED, false)) {
    return { vercel: false };
  }

  const isBrandHost = hostProfile === "brand";

  return {
    googleId: isBrandHost
      ? resolve(
          process.env.NEXT_PUBLIC_ANALYTICS_BRAND_GOOGLE_ID,
          XWORKTECH_GOOGLE_ANALYTICS_ID,
        )
      : resolve(process.env.NEXT_PUBLIC_ANALYTICS_GOOGLE_ID),
    googleTagManagerId: isBrandHost
      ? resolve(
          process.env.NEXT_PUBLIC_ANALYTICS_BRAND_GTM_ID,
          XWORKTECH_GTM_ID,
        )
      : resolve(process.env.NEXT_PUBLIC_ANALYTICS_GTM_ID),
    cloudflareToken: resolve(
      process.env.NEXT_PUBLIC_ANALYTICS_CLOUDFLARE_TOKEN,
    ),
    vercel: resolveFlag(process.env.NEXT_PUBLIC_ANALYTICS_VERCEL, false),
  };
}
