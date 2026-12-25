import type { SiteHostProfile } from "./seoHostPolicy";

/**
 * 站点分析工具的开关与凭据（GitOps 可配置，避免源码硬编码厂商 ID/Token）：
 *
 * 优先级：
 *   1. 总开关：`ANALYTICS_DISABLED` / `NEXT_PUBLIC_ANALYTICS_DISABLED`（值为 1/true/on/yes 时一把全关）
 *   2. 运行时环境变量（由 GitOps `web-saas-analytics-config` ConfigMap 注入，支持不重建镜像即时切换）
 *   3. 构建期 `NEXT_PUBLIC_ANALYTICS_*`（供静态导出 / Cloudflare Workers 预渲染场景使用）
 *   4. 未配置则保持关闭（不发任何第三方请求，也不在源码中硬编码 GA4 / GTM / Cloudflare siteTag）
 *
 * 取值语义：
 *   未设置 / 空串 / off / false / 0 / no → 关闭该项
 *   其它                                 → 作为 id/token 使用
 *
 * 说明：因为 Next.js 静态构建只会内联字面量 `process.env.NEXT_PUBLIC_*`，
 * 下方必须显式写出完整变量名，不可改成动态 `process.env[key]`。
 */

const DISABLED_VALUES = new Set(["", "off", "false", "0", "no"]);

function resolve(
  ...candidates: Array<string | undefined>
): string | undefined {
  for (const raw of candidates) {
    if (raw === undefined) {
      continue;
    }
    const trimmed = raw.trim();
    return DISABLED_VALUES.has(trimmed.toLowerCase()) ? undefined : trimmed;
  }
  return undefined;
}

function resolveFlag(
  ...candidates: Array<string | undefined>
): boolean {
  for (const raw of candidates) {
    if (raw === undefined) {
      continue;
    }
    const trimmed = raw.trim().toLowerCase();
    return DISABLED_VALUES.has(trimmed)
      ? false
      : ["1", "on", "true", "yes"].includes(trimmed);
  }
  return false;
}

function resolveCloudflareToken(
  hostProfile?: SiteHostProfile,
): string | undefined {
  const generic = () =>
    resolve(
      process.env.ANALYTICS_CLOUDFLARE_SITE_TAG,
      process.env.NEXT_PUBLIC_ANALYTICS_CLOUDFLARE_TOKEN,
    );

  switch (hostProfile) {
    case "brand":
      return resolve(
        process.env.ANALYTICS_BRAND_CLOUDFLARE_SITE_TAG,
        process.env.NEXT_PUBLIC_ANALYTICS_BRAND_CLOUDFLARE_TOKEN,
        generic(),
      );
    case "xconnect":
      return resolve(
        process.env.ANALYTICS_XCONNECT_CLOUDFLARE_SITE_TAG,
        process.env.NEXT_PUBLIC_ANALYTICS_XCONNECT_CLOUDFLARE_TOKEN,
        generic(),
      );
    case "xworkmate":
      return resolve(
        process.env.ANALYTICS_XWORKMATE_CLOUDFLARE_SITE_TAG,
        process.env.NEXT_PUBLIC_ANALYTICS_XWORKMATE_CLOUDFLARE_TOKEN,
        generic(),
      );
    case "svc-plus":
      return resolve(
        process.env.ANALYTICS_SVC_PLUS_CLOUDFLARE_SITE_TAG,
        process.env.NEXT_PUBLIC_ANALYTICS_SVC_PLUS_CLOUDFLARE_TOKEN,
        generic(),
      );
    default:
      return generic();
  }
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
  if (
    resolveFlag(
      process.env.ANALYTICS_DISABLED,
      process.env.NEXT_PUBLIC_ANALYTICS_DISABLED,
    )
  ) {
    return { vercel: false };
  }

  const isBrandHost = hostProfile === "brand";

  return {
    googleId: isBrandHost
      ? resolve(
          process.env.ANALYTICS_BRAND_GOOGLE_ID,
          process.env.NEXT_PUBLIC_ANALYTICS_BRAND_GOOGLE_ID,
        )
      : resolve(
          process.env.ANALYTICS_GOOGLE_ID,
          process.env.NEXT_PUBLIC_ANALYTICS_GOOGLE_ID,
        ),
    googleTagManagerId: isBrandHost
      ? resolve(
          process.env.ANALYTICS_BRAND_GTM_ID,
          process.env.NEXT_PUBLIC_ANALYTICS_BRAND_GTM_ID,
        )
      : resolve(
          process.env.ANALYTICS_GTM_ID,
          process.env.NEXT_PUBLIC_ANALYTICS_GTM_ID,
        ),
    cloudflareToken: resolveCloudflareToken(hostProfile),
    vercel: resolveFlag(process.env.NEXT_PUBLIC_ANALYTICS_VERCEL),
  };
}
