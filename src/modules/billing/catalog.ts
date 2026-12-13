"use client";

import { useEffect, useState } from "react";
import { formatBytes } from "@lib/format";

export type PlanFamilyId = "plus" | "pro" | "custom";

export const PLAN_FAMILIES: readonly PlanFamilyId[] = [
  "plus",
  "pro",
  "custom",
] as const;

export const DEFAULT_GRACE_DAYS = 3;
export const GB_BYTES = 1024 ** 3;
export const PB_BYTES = 1024 ** 5;
export const XCONNECT_PRODUCT_SLUG = "xconnect";

export type PlanComparisonMatrix = {
  resources?: string;
  exit_ip?: string;
  ip_changes?: string;
  support?: string;
};

export type PlanCtaMode = "stripe_checkout" | "contact_sales";
export type PlanCheckoutMode = "subscription" | "payment";

/**
 * The live plan catalog served by accounts (`GET /api/billing/plans`, proxied
 * at `/api/billing/plans`). Mirrors accounts' billingPlanPayload
 * (api/billing_plans.go).
 */
export type CatalogPlan = {
  planId: string;
  stripePriceId?: string;
  stripeProfile?: string;
  businessLine?: string;
  merchantEntity?: string;
  reconciliationTag?: string;
  regionScope?: string;
  displayName?: string;
  /** subscription | service */
  kind?: string;
  /** plus | pro | custom */
  packageName?: string;
  includedQuotaBytes?: number;
  highSpeedQuotaBytes?: number;
  /** Explicit maximum traffic in bytes, mirrored from the local accounts catalog. */
  maxTrafficBytes?: number;
  /** List price in the currency's minor unit (cents, 分). */
  priceAmount?: number;
  /** ISO 4217, e.g. CNY / USD. */
  priceCurrency?: string;
  /** month | year | hour | once */
  priceUnit?: string;
  /** Operator-managed display features from the local catalog JSONB. */
  features?: Record<string, unknown>;
  active: boolean;
  sortOrder?: number;
};

export type PlanCopy = {
  name: string;
  description: string;
  features: string[];
};

export type PlanCopyEntry = {
  mode: PlanCheckoutMode;
  zh: PlanCopy;
  en: PlanCopy;
};

export type PlanComparisonRow = {
  planId: string;
  family: PlanFamilyId;
  name: string;
  price: string;
  quota: string;
  resources: string;
  exitIp: string;
  ipChanges: string;
  support: string;
  gracePeriod: string;
  ctaLabel: string;
  ctaHref: string;
  ctaMode: PlanCtaMode;
};

const FAMILY_RANK: Record<PlanFamilyId, number> = {
  plus: 10,
  pro: 20,
  custom: 30,
};

const CURRENCY_SYMBOL: Record<string, string> = {
  CNY: "¥",
  USD: "$",
  HKD: "HK$",
  EUR: "€",
};

const UNIT_SUFFIX: Record<string, { zh: string; en: string }> = {
  month: { zh: "/月", en: "/month" },
  year: { zh: "/年", en: "/year" },
  hour: { zh: "/小时", en: "/hour" },
  gb: { zh: "/GB", en: "/GB" },
  once: { zh: "", en: "" },
};

export type FormattedPrice = { amount: string; period: string };

/**
 * Default aligned 3-family commercial catalog templates used when a family has no
 * active database row published yet. Operators can override every field in
 * `/panel/ops/billing/plans` via `/api/admin/billing/plans`.
 */
export const DEFAULT_CATALOG_PLANS: CatalogPlan[] = [
  {
    planId: "PLUS",
    displayName: "Plus · 20 GB",
    kind: "subscription",
    packageName: "plus",
    includedQuotaBytes: 20 * GB_BYTES,
    highSpeedQuotaBytes: 0,
    priceAmount: 2000,
    priceCurrency: "CNY",
    priceUnit: "month",
    active: false,
    sortOrder: 10,
    features: {
      family: "plus",
      description: "订阅用户 · 20GB/月 VPS 流量 · Media-Pool 共享资源池（仅月付）。",
      description_en:
        "20 GB monthly VPS traffic on the shared Media-Pool (monthly only).",
      quota_label: "20 GB VPS / 月",
      quota_label_en: "20 GB VPS / month",
      marketing_features: [
        "每月 20 GB VPS 流量",
        "Media-Pool 共享资源池",
        "3 天欠费宽限期 · 到期或用尽暂停流量",
      ],
      marketing_features_en: [
        "20 GB VPS traffic per month",
        "Shared Media-Pool resource pool",
        "3-day grace period · Pauses traffic upon expiry",
      ],
      comparison_matrix: {
        resources: "Media-Pool 共享资源池",
        exit_ip: "共享 IP",
        ip_changes: "—",
        support: "环境维护与技术支持",
      },
      cta_mode: "stripe_checkout",
      dunning: { policy: "pause_traffic", grace_days: 3 },
    },
  },
  {
    planId: "PLUS-MONTHLY-2026",
    displayName: "Plus · 30 GB",
    kind: "subscription",
    packageName: "plus",
    includedQuotaBytes: 30 * GB_BYTES,
    highSpeedQuotaBytes: 0,
    priceAmount: 3000,
    priceCurrency: "CNY",
    priceUnit: "month",
    active: false,
    sortOrder: 15,
    features: {
      family: "plus",
      description: "订阅用户 · 30GB/月 VPS 流量 · Media-Pool 共享资源池（仅月付）。",
      description_en:
        "30 GB monthly VPS traffic on the shared Media-Pool (monthly only).",
      quota_label: "30 GB VPS / 月",
      quota_label_en: "30 GB VPS / month",
      marketing_features: [
        "每月 30 GB VPS 流量",
        "Media-Pool 共享资源池",
        "3 天欠费宽限期 · 到期或用尽暂停流量",
      ],
      marketing_features_en: [
        "30 GB VPS traffic per month",
        "Shared Media-Pool resource pool",
        "3-day grace period · Pauses traffic upon expiry",
      ],
      comparison_matrix: {
        resources: "Media-Pool 共享资源池",
        exit_ip: "共享 IP",
        ip_changes: "—",
        support: "环境维护与技术支持",
      },
      cta_mode: "stripe_checkout",
      dunning: { policy: "pause_traffic", grace_days: 3 },
    },
  },
  {
    planId: "PRO-MONTHLY-V2",
    displayName: "Pro 月付",
    kind: "subscription",
    packageName: "pro",
    includedQuotaBytes: 50 * GB_BYTES,
    highSpeedQuotaBytes: 30 * GB_BYTES,
    priceAmount: 5000,
    priceCurrency: "CNY",
    priceUnit: "month",
    active: false,
    sortOrder: 20,
    features: {
      family: "pro",
      highlight: true,
      badge: "推荐",
      description: "订阅用户 · 30GB 高速流量池 + 50GB VPS 流量池/月。",
      description_en:
        "30 GB high-speed traffic + 50 GB VPS traffic per month across dedicated and shared pools.",
      quota_label: "30 GB 高速 + 50 GB VPS / 月",
      quota_label_en: "30 GB High-Speed + 50 GB VPS / month",
      marketing_features: [
        "每月 30 GB 高速流量资源池 (Pro-EC2-Pool)",
        "每月 50 GB VPS 流量资源池 (Media-Pool)",
        "3 天欠费宽限期 · 到期或用尽暂停流量",
      ],
      marketing_features_en: [
        "30 GB high-speed pool traffic per month",
        "50 GB VPS pool traffic per month",
        "3-day grace period · Pauses traffic upon expiry",
      ],
      comparison_matrix: {
        resources: "Pro-EC2-Pool 高速池 + Media-Pool 共享池",
        exit_ip: "Pro 高速专属节点 + 共享出口",
        ip_changes: "—",
        support: "优先环境维护与技术支持",
      },
      cta_mode: "stripe_checkout",
      dunning: { policy: "pause_traffic", grace_days: 3 },
    },
  },
  {
    planId: "PRO-YEARLY-V2",
    displayName: "Pro 年付",
    kind: "subscription",
    packageName: "pro",
    includedQuotaBytes: 50 * GB_BYTES,
    highSpeedQuotaBytes: 30 * GB_BYTES,
    priceAmount: 50000,
    priceCurrency: "CNY",
    priceUnit: "year",
    active: false,
    sortOrder: 25,
    features: {
      family: "pro",
      highlight: true,
      badge: "年付优惠",
      description: "年付特惠 · 每自然月 30GB 高速流量池 + 50GB VPS 流量池。",
      description_en:
        "Annual billing · 30 GB high-speed + 50 GB VPS monthly allowance.",
      quota_label: "30 GB 高速 + 50 GB VPS / 月",
      quota_label_en: "30 GB High-Speed + 50 GB VPS / month",
      marketing_features: [
        "年付相当于买 10 个月送 2 个月",
        "每自然月 30 GB 高速池 + 50 GB VPS 池",
        "3 天欠费宽限期 · 到期或用尽暂停流量",
      ],
      marketing_features_en: [
        "2 months free vs monthly billing",
        "30 GB high-speed + 50 GB VPS every UTC month",
        "3-day grace period · Pauses traffic upon expiry",
      ],
      comparison_matrix: {
        resources: "Pro-EC2-Pool 高速池 + Media-Pool 共享池",
        exit_ip: "Pro 高速专属节点 + 共享出口",
        ip_changes: "—",
        support: "优先环境维护与技术支持",
      },
      cta_mode: "stripe_checkout",
      dunning: { policy: "pause_traffic", grace_days: 3 },
    },
  },
  {
    planId: "CUSTOM-NODE-MONTHLY-2026",
    displayName: "定制节点",
    kind: "subscription",
    packageName: "custom",
    includedQuotaBytes: 1024 * GB_BYTES,
    highSpeedQuotaBytes: 0,
    priceAmount: 8000,
    priceCurrency: "CNY",
    priceUnit: "month",
    active: false,
    sortOrder: 30,
    features: {
      family: "custom",
      checkout_mode: "subscription",
      description:
        "订阅用户 · 独享IP · 独享节点 · 每个月免费更换一次，再次更换10元/次。",
      description_en:
        "Dedicated IP and dedicated node · 1 free IP change per month, then ¥10/change.",
      quota_label: "独享节点",
      quota_label_en: "Dedicated node",
      marketing_features: [
        "独享IP · 独享节点",
        "每个月免费更换一次，再次更换10元/次",
        "3 天欠费宽限期",
      ],
      marketing_features_en: [
        "Dedicated IP · Dedicated node",
        "1 free IP change per month, then ¥10/change",
        "3-day grace period",
      ],
      comparison_matrix: {
        resources: "独享节点",
        exit_ip: "独享IP",
        ip_changes: "每个月免费更换一次，再次更换10元/次",
        support: "专属节点维护与技术支持",
      },
      cta_mode: "contact_sales",
      cta_href: "/docs/contact",
      dunning: { policy: "pause_traffic", grace_days: 3 },
    },
  },
  {
    planId: "CUSTOM-AI-CONSULT-2026",
    displayName: "开源解决方案/AI工具咨询",
    kind: "service",
    packageName: "custom",
    includedQuotaBytes: 0,
    highSpeedQuotaBytes: 0,
    priceAmount: 10000,
    priceCurrency: "CNY",
    priceUnit: "once",
    active: false,
    sortOrder: 31,
    features: {
      family: "custom",
      checkout_mode: "payment",
      price_unit_label: "小时/次",
      price_unit_label_en: "hour/session",
      description:
        "支持：MacOS Windows Linux IOS Android，不支持：国产华为纯血鸿蒙系统（一次性付费服务）",
      description_en:
        "Supported: macOS, Windows, Linux, iOS, Android. Not supported: Huawei HarmonyOS NEXT (one-time paid service).",
      quota_label: "按小时/按次服务",
      quota_label_en: "Per hour / session",
      marketing_features: [
        "按次付费咨询服务（100元/小时/次）",
        "支持：MacOS Windows Linux IOS Android",
        "不支持：国产华为纯血鸿蒙系统",
      ],
      marketing_features_en: [
        "Paid consultation service (¥100/hour/session)",
        "Supported: macOS, Windows, Linux, iOS, Android",
        "Not supported: Huawei HarmonyOS NEXT",
      ],
      comparison_matrix: {
        resources: "一对一开源解决方案/AI工具咨询",
        exit_ip: "—",
        ip_changes: "—",
        support:
          "支持：MacOS Windows Linux IOS Android，不支持：国产华为纯血鸿蒙系统",
      },
      cta_mode: "contact_sales",
      cta_href: "/docs/contact",
      dunning: { policy: "none", grace_days: 3 },
    },
  },
];

function classifyFamilyToken(raw: unknown): PlanFamilyId | "excluded" | null {
  if (typeof raw !== "string") return null;
  const token = raw.trim().toLowerCase();
  if (!token) return null;
  if (
    token === "free" ||
    /(^|[^a-z])free([^a-z]|$)/.test(token) ||
    token === "whitelist" ||
    token === "whitelist_group" ||
    token === "paused" ||
    token === "trial" ||
    token === "payg" ||
    token === "paygo" ||
    token === "paygo_topup" ||
    token === "beta" ||
    token === "gift" ||
    token.startsWith("free-") ||
    token.startsWith("whitelist-") ||
    token.startsWith("payg-") ||
    token.startsWith("trial-")
  ) {
    return "excluded";
  }
  if (token === "plus" || /(^|[^a-z])plus([^a-z]|$)/.test(token)) {
    return "plus";
  }
  if (token === "pro" || /(^|[^a-z])pro([^a-z]|$)/.test(token)) {
    return "pro";
  }
  if (
    token === "custom" ||
    /custom|team|enterprise|dedicated|consult|定制|独享|专属|咨询/.test(token)
  ) {
    return "custom";
  }
  return null;
}

/**
 * Resolves a plan into one of the 3 commercial families (`plus | pro | custom`).
 * Returns `null` for `free`, `trial`, `paygo_topup`, `whitelist_group`,
 * `paused`, `internal_only`, or unrecognized plans.
 */
export function planFamily(plan: CatalogPlan | undefined): PlanFamilyId | null {
  if (!plan) return null;
  if (
    plan.kind === "trial" ||
    plan.kind === "paygo_topup" ||
    plan.kind === "whitelist_group" ||
    plan.kind === "paused"
  ) {
    return null;
  }
  if (plan.features?.internal_only === true) return null;

  const policy = plan.features?.catalog_policy as
    | Record<string, unknown>
    | undefined;
  const candidates = [
    plan.features?.family,
    policy?.family,
    plan.packageName,
    plan.planId,
    plan.displayName,
  ];

  for (const candidate of candidates) {
    const match = classifyFamilyToken(candidate);
    if (match === "excluded") return null;
    if (match) return match;
  }
  return null;
}

export function planTierRank(
  planOrFamily: CatalogPlan | PlanFamilyId | undefined,
): number {
  if (!planOrFamily) return -1;
  if (typeof planOrFamily === "string") {
    return FAMILY_RANK[planOrFamily] ?? -1;
  }
  const family = planFamily(planOrFamily);
  return family ? FAMILY_RANK[family] : -1;
}

/**
 * Reads the arrears grace period from `plan.features.dunning.grace_days`.
 * Defaults to 3 days (never 14).
 */
export function graceDays(plan: CatalogPlan | undefined): number {
  const dunning = plan?.features?.dunning as
    | { grace_days?: unknown }
    | undefined;
  const raw = dunning?.grace_days;
  const parsed =
    typeof raw === "number"
      ? raw
      : typeof raw === "string" && raw.trim() !== ""
        ? Number(raw)
        : NaN;
  if (Number.isFinite(parsed) && parsed > 0 && parsed !== 14) {
    return Math.round(parsed);
  }
  return DEFAULT_GRACE_DAYS;
}

/**
 * Guards against Go `math.MaxInt64` (>= 1 PB or unsafe JS integer) and explicit
 * `fast_lane.mode === "unlimited"`.
 */
export function isUnlimitedQuota(plan: CatalogPlan | undefined): boolean {
  if (!plan) return false;
  const fastLane = plan.features?.fast_lane as { mode?: string } | undefined;
  if (fastLane?.mode === "unlimited") return true;
  const bytes = plan.includedQuotaBytes ?? plan.maxTrafficBytes ?? 0;
  if (bytes >= PB_BYTES || (bytes > 0 && !Number.isSafeInteger(bytes))) {
    return true;
  }
  return false;
}

export function formatPlanQuota(
  plan: CatalogPlan | undefined,
  locale: "zh" | "en",
): string {
  if (!plan) return "";
  const localizedLabel =
    locale === "en"
      ? (plan.features?.quota_label_en ?? plan.features?.quota_label)
      : (plan.features?.quota_label_zh ?? plan.features?.quota_label);
  if (typeof localizedLabel === "string" && localizedLabel.trim() !== "") {
    return localizedLabel.trim();
  }
  if (isUnlimitedQuota(plan)) {
    return locale === "zh" ? "不限流量" : "Unlimited traffic";
  }
  const vpsBytes = plan.includedQuotaBytes ?? plan.maxTrafficBytes ?? 0;
  const fastBytes = plan.highSpeedQuotaBytes ?? 0;
  if (
    typeof fastBytes === "number" &&
    Number.isFinite(fastBytes) &&
    fastBytes > 0 &&
    typeof vpsBytes === "number" &&
    Number.isFinite(vpsBytes) &&
    vpsBytes > 0
  ) {
    return locale === "zh"
      ? `${formatBytes(fastBytes)} 高速 + ${formatBytes(vpsBytes)} VPS`
      : `${formatBytes(fastBytes)} High-Speed + ${formatBytes(vpsBytes)} VPS`;
  }
  if (typeof vpsBytes === "number" && Number.isFinite(vpsBytes) && vpsBytes > 0) {
    return formatBytes(vpsBytes);
  }
  return "";
}

/**
 * A plan is offerable for Stripe checkout only when the catalog says it is
 * active AND carries a Stripe price ID.
 */
export function isPurchasable(plan: CatalogPlan | undefined): boolean {
  return Boolean(plan?.active && plan.stripePriceId);
}

export function planCheckoutMode(
  plan: CatalogPlan | undefined,
): PlanCheckoutMode {
  const explicit = plan?.features?.checkout_mode;
  if (explicit === "payment" || explicit === "subscription") {
    return explicit;
  }
  const unit = (plan?.priceUnit ?? "").toLowerCase();
  if (unit === "once" || unit === "hour") {
    return "payment";
  }
  return "subscription";
}

export function planCtaMode(plan: CatalogPlan | undefined): PlanCtaMode {
  const explicit = plan?.features?.cta_mode;
  if (explicit === "stripe_checkout" || explicit === "contact_sales") {
    return explicit;
  }
  const family = planFamily(plan);
  if (family === "custom" && !isPurchasable(plan)) return "contact_sales";
  return "stripe_checkout";
}

export function planCtaHref(
  plan: CatalogPlan | undefined,
  fallback?: string,
): string {
  const rawHref = plan?.features?.cta_href;
  if (
    typeof rawHref === "string" &&
    /^(\/(?!\/)|https:\/\/)/.test(rawHref.trim())
  ) {
    return rawHref.trim();
  }
  const mode = planCtaMode(plan);
  if (mode === "contact_sales") return fallback ?? "/docs/contact";
  return fallback ?? "/panel/subscription";
}

export function dailyPrice(
  plan: CatalogPlan,
  locale: "zh" | "en",
): string | undefined {
  const unit = plan.priceUnit?.toLowerCase();
  const days = unit === "month" ? 30 : unit === "year" ? 365 : 0;
  if (
    !days ||
    !plan.priceCurrency ||
    !plan.priceAmount ||
    plan.priceAmount <= 0 ||
    planCheckoutMode(plan) === "payment"
  )
    return;
  const currency = plan.priceCurrency.toUpperCase();
  const symbol = CURRENCY_SYMBOL[currency] ?? `${currency} `;
  const amount = (plan.priceAmount / days / 100).toFixed(2);
  return locale === "zh"
    ? `约 ${symbol}${amount}/天`
    : `≈ ${symbol}${amount}/day`;
}

/**
 * Renders the catalog's list price. Amounts are stored in the currency's minor
 * unit, so 3000 CNY-cents reads as ¥30. Supports custom `features.price_unit_label`
 * (such as `"小时/次"`).
 */
export function formatPlanPrice(
  plan: CatalogPlan | undefined,
  locale: "zh" | "en",
): FormattedPrice | null {
  if (!plan?.priceAmount || !plan.priceCurrency) {
    return null;
  }
  const currency = plan.priceCurrency.toUpperCase();
  const symbol = CURRENCY_SYMBOL[currency] ?? `${currency} `;
  const major = plan.priceAmount / 100;
  const rendered = Number.isInteger(major) ? String(major) : major.toFixed(2);

  const customUnitLabel =
    locale === "en"
      ? (plan.features?.price_unit_label_en ?? plan.features?.price_unit_label)
      : (plan.features?.price_unit_label_zh ?? plan.features?.price_unit_label);
  if (typeof customUnitLabel === "string" && customUnitLabel.trim() !== "") {
    const clean = customUnitLabel.trim();
    return {
      amount: `${symbol}${rendered}`,
      period: clean.startsWith("/") ? clean : `/${clean}`,
    };
  }

  const unit = (plan.priceUnit ?? "").toLowerCase();
  return {
    amount: `${symbol}${rendered}`,
    period: UNIT_SUFFIX[unit]?.[locale] ?? "",
  };
}

function sanitizeGraceCopy(text: string, days: number): string {
  return text
    .replace(/14\s*天欠[费款]宽限期/g, `${days} 天欠费宽限期`)
    .replace(/14-day grace period/gi, `${days}-day grace period`);
}

export function planDescription(
  plan: CatalogPlan | undefined,
  locale: "zh" | "en",
): string {
  if (!plan) return "";
  const days = graceDays(plan);
  const raw =
    locale === "en"
      ? (plan.features?.description_en ?? plan.features?.description)
      : (plan.features?.description_zh ?? plan.features?.description);
  if (typeof raw === "string" && raw.trim() !== "") {
    return sanitizeGraceCopy(raw.trim(), days);
  }

  const family = planFamily(plan) ?? "plus";
  const quota = formatPlanQuota(plan, locale);
  const matrix = (plan.features?.comparison_matrix ??
    {}) as PlanComparisonMatrix;

  switch (family) {
    case "plus":
      return locale === "zh"
        ? `订阅用户 · ${quota || "30 GB"} VPS 流量 · ${matrix.resources || "Media-Pool 共享资源池"}。`
        : `${quota || "30 GB"} VPS traffic · ${matrix.resources || "Shared Media-Pool"}.`;
    case "pro":
      return locale === "zh"
        ? `订阅用户 · ${quota || "30 GB 高速 + 50 GB VPS"} · ${matrix.resources || "Pro 双资源池"}。`
        : `${quota || "30 GB High-Speed + 50 GB VPS"} · ${matrix.resources || "Pro dual resource pools"}.`;
    case "custom":
      if (planCheckoutMode(plan) === "payment") {
        return locale === "zh"
          ? "支持：MacOS Windows Linux IOS Android，不支持：国产华为纯血鸿蒙系统（一次性付费服务）"
          : "Supported: macOS, Windows, Linux, iOS, Android. Not supported: Huawei HarmonyOS NEXT (one-time paid service).";
      }
      return locale === "zh"
        ? "订阅用户 · 独享IP · 独享节点 · 每个月免费更换一次，再次更换10元/次。"
        : "Dedicated IP & dedicated node · 1 free IP change per month, then ¥10/change.";
  }
}

function parseMarketingFeatures(raw: unknown, days: number): string[] {
  if (Array.isArray(raw)) {
    return raw
      .filter((item): item is string => typeof item === "string")
      .map((item) => sanitizeGraceCopy(item.trim(), days))
      .filter(Boolean);
  }
  if (typeof raw === "string" && raw.trim() !== "") {
    return raw
      .split(/\r?\n/)
      .map((item) => sanitizeGraceCopy(item.trim(), days))
      .filter(Boolean);
  }
  return [];
}

export function planFeatureList(
  plan: CatalogPlan | undefined,
  locale: "zh" | "en",
): string[] {
  if (!plan) return [];
  const days = graceDays(plan);
  const explicit =
    locale === "en"
      ? (plan.features?.marketing_features_en ??
        plan.features?.marketing_features ??
        plan.features?.features)
      : (plan.features?.marketing_features_zh ??
        plan.features?.marketing_features ??
        plan.features?.features);
  const parsed = parseMarketingFeatures(explicit, days);
  if (parsed.length > 0) {
    return parsed;
  }

  const family = planFamily(plan) ?? "plus";
  const quota = formatPlanQuota(plan, locale);
  const matrix = (plan.features?.comparison_matrix ??
    {}) as PlanComparisonMatrix;

  switch (family) {
    case "plus":
      return locale === "zh"
        ? [
            quota ? `每月 ${quota} VPS 流量` : "每月 30 GB VPS 流量",
            matrix.resources || "Media-Pool 共享资源池",
            `${days} 天欠费宽限期`,
          ]
        : [
            quota ? `${quota} VPS traffic` : "30 GB VPS traffic",
            matrix.resources || "Shared Media-Pool",
            `${days}-day grace period`,
          ];
    case "pro":
      return locale === "zh"
        ? [
            quota || "30 GB 高速流量 + 50 GB VPS 流量",
            matrix.resources || "Pro-EC2-Pool 高速池 + Media-Pool 共享池",
            `${days} 天欠费宽限期`,
          ]
        : [
            quota || "30 GB High-Speed + 50 GB VPS traffic",
            matrix.resources || "Pro-EC2-Pool + Media-Pool",
            `${days}-day grace period`,
          ];
    case "custom":
      if (planCheckoutMode(plan) === "payment") {
        return locale === "zh"
          ? [
              "按次付费咨询服务（100元/小时/次）",
              "支持：MacOS Windows Linux IOS Android",
              "不支持：国产华为纯血鸿蒙系统",
            ]
          : [
              "Paid consultation service (¥100/hour/session)",
              "Supported: macOS, Windows, Linux, iOS, Android",
              "Not supported: Huawei HarmonyOS NEXT",
            ];
      }
      return locale === "zh"
        ? [
            matrix.exit_ip && matrix.resources
              ? `${matrix.exit_ip} · ${matrix.resources}`
              : "独享IP · 独享节点",
            matrix.ip_changes || "每个月免费更换一次，再次更换10元/次",
            `${days} 天欠费宽限期`,
          ]
        : [
            matrix.exit_ip && matrix.resources
              ? `${matrix.exit_ip} · ${matrix.resources}`
              : "Dedicated IP · Dedicated node",
            matrix.ip_changes || "1 free IP change per month, then ¥10/change",
            `${days}-day grace period`,
          ];
  }
}

export function planComparisonRow(
  plan: CatalogPlan,
  locale: "zh" | "en",
): PlanComparisonRow {
  const family = planFamily(plan) ?? "plus";
  const price = formatPlanPrice(plan, locale);
  const quota = formatPlanQuota(plan, locale);
  const days = graceDays(plan);
  const matrix = (plan.features?.comparison_matrix ??
    {}) as PlanComparisonMatrix;
  const ctaMode = planCtaMode(plan);

  const defaultResources: Record<PlanFamilyId, { zh: string; en: string }> = {
    plus: { zh: "Media-Pool 共享资源池", en: "Shared Media-Pool" },
    pro: {
      zh: "Pro-EC2-Pool 高速池 + Media-Pool 共享池",
      en: "Pro-EC2-Pool + Media-Pool",
    },
    custom:
      planCheckoutMode(plan) === "payment"
        ? {
            zh: "一对一开源解决方案/AI工具咨询",
            en: "1-on-1 open-source solution & AI tool consultation",
          }
        : { zh: "独享节点", en: "Dedicated node" },
  };

  const defaultExitIp: Record<PlanFamilyId, { zh: string; en: string }> = {
    plus: { zh: "共享 IP", en: "Shared IP" },
    pro: { zh: "Pro 高速专属节点 + 共享出口", en: "Pro high-speed + shared IP" },
    custom:
      planCheckoutMode(plan) === "payment"
        ? { zh: "—", en: "—" }
        : { zh: "独享IP", en: "Dedicated IP" },
  };

  const defaultIpChanges: Record<PlanFamilyId, { zh: string; en: string }> = {
    plus: { zh: "—", en: "—" },
    pro: { zh: "—", en: "—" },
    custom:
      planCheckoutMode(plan) === "payment"
        ? { zh: "—", en: "—" }
        : {
            zh: "每个月免费更换一次，再次更换10元/次",
            en: "1 free change/month, then ¥10/change",
          },
  };

  const defaultSupport: Record<PlanFamilyId, { zh: string; en: string }> = {
    plus: {
      zh: "环境维护与技术支持",
      en: "Environment maintenance & technical support",
    },
    pro: {
      zh: "优先环境维护与技术支持",
      en: "Priority maintenance & technical support",
    },
    custom:
      planCheckoutMode(plan) === "payment"
        ? {
            zh: "支持：MacOS Windows Linux IOS Android，不支持：国产华为纯血鸿蒙系统",
            en: "Supported: macOS, Windows, Linux, iOS, Android; Not supported: HarmonyOS NEXT",
          }
        : {
            zh: "专属节点维护与技术支持",
            en: "Dedicated node maintenance & technical support",
          },
  };

  const priceDisplay = price
    ? `${price.amount}${price.period}`
    : family === "custom"
      ? locale === "zh"
        ? "按需定制"
        : "Custom pricing"
      : locale === "zh"
        ? "即将上线"
        : "Coming soon";

  const quotaDisplay =
    quota ||
    (planCheckoutMode(plan) === "payment"
      ? locale === "zh"
        ? "按小时/按次服务"
        : "Per hour / session"
      : family === "custom"
        ? locale === "zh"
          ? "独享节点配额"
          : "Dedicated node allowance"
        : "—");

  const graceDisplay =
    planCheckoutMode(plan) === "payment"
      ? "—"
      : locale === "zh"
        ? `${days} 天欠费宽限期`
        : `${days}-day grace period`;

  const ctaLabel =
    ctaMode === "contact_sales"
      ? locale === "zh"
        ? "联系定制"
        : "Contact sales"
      : locale === "zh"
        ? "立即订阅"
        : "Subscribe";

  const ctaHref =
    ctaMode === "contact_sales"
      ? planCtaHref(plan, "/prices")
      : "/panel/subscription";

  return {
    planId: plan.planId,
    family,
    name: plan.displayName?.trim() || plan.planId,
    price: priceDisplay,
    quota: quotaDisplay,
    resources: matrix.resources?.trim() || defaultResources[family][locale],
    exitIp: matrix.exit_ip?.trim() || defaultExitIp[family][locale],
    ipChanges: matrix.ip_changes?.trim() || defaultIpChanges[family][locale],
    support: matrix.support?.trim() || defaultSupport[family][locale],
    gracePeriod: graceDisplay,
    ctaLabel,
    ctaHref,
    ctaMode,
  };
}

export function copyForPlan(plan: CatalogPlan): PlanCopyEntry {
  const name = plan.displayName?.trim() || plan.planId;
  return {
    mode: planCheckoutMode(plan),
    zh: {
      name,
      description: planDescription(plan, "zh"),
      features: planFeatureList(plan, "zh"),
    },
    en: {
      name,
      description: planDescription(plan, "en"),
      features: planFeatureList(plan, "en"),
    },
  };
}

/**
 * Resolves a plan from the catalog map by ID, or synthesizes a minimal plan
 * record when the user's current plan ID is a legacy identifier not in the map.
 */
export function resolveCatalogPlan(
  catalog: Map<string, CatalogPlan>,
  planId: string | undefined,
): CatalogPlan | undefined {
  if (!planId) return undefined;
  const found = catalog.get(planId);
  if (found) return found;
  const family = classifyFamilyToken(planId);
  if (!family || family === "excluded") return undefined;
  return {
    planId,
    displayName: planId,
    kind: "subscription",
    packageName: family,
    active: true,
  };
}

/**
 * Determines whether an existing subscriber on `currentPlan` can upgrade to
 * `targetPlan` in-place. True when both are paid subscription plans and
 * `targetPlan` has a higher family tier rank, or is in the same family moving
 * from monthly to yearly / higher list price.
 */
export function canUpgradeSubscription(
  currentPlan: CatalogPlan | undefined,
  targetPlan: CatalogPlan | undefined,
): boolean {
  if (!currentPlan || !targetPlan) return false;
  if (currentPlan.planId === targetPlan.planId) return false;
  const currentFamily = planFamily(currentPlan);
  const targetFamily = planFamily(targetPlan);
  if (!currentFamily || !targetFamily) {
    return false;
  }
  if (planCheckoutMode(targetPlan) !== "subscription") {
    return false;
  }
  const currentRank = planTierRank(currentFamily);
  const targetRank = planTierRank(targetFamily);
  if (targetRank > currentRank) {
    return true;
  }
  if (targetRank === currentRank) {
    const currentUnit = (currentPlan.priceUnit ?? "month").toLowerCase();
    const targetUnit = (targetPlan.priceUnit ?? "month").toLowerCase();
    if (currentUnit === "month" && targetUnit === "year") {
      return true;
    }
    if ((targetPlan.priceAmount ?? 0) > (currentPlan.priceAmount ?? 0)) {
      return true;
    }
  }
  return false;
}

function compareCatalogPlans(left: CatalogPlan, right: CatalogPlan): number {
  const rankDiff = planTierRank(left) - planTierRank(right);
  if (rankDiff !== 0) return rankDiff;
  const sortDiff = (left.sortOrder ?? 0) - (right.sortOrder ?? 0);
  if (sortDiff !== 0) return sortDiff;
  const unitOrder: Record<string, number> = {
    month: 0,
    year: 1,
    hour: 2,
    once: 3,
  };
  const leftUnit = unitOrder[(left.priceUnit ?? "").toLowerCase()] ?? 4;
  const rightUnit = unitOrder[(right.priceUnit ?? "").toLowerCase()] ?? 4;
  if (leftUnit !== rightUnit) return leftUnit - rightUnit;
  return left.planId.localeCompare(right.planId);
}

/**
 * Returns every active billing plan in the 3 commercial families (`plus`,
 * `pro`, `custom`), filtering out inactive, `free`, `trial`, `paygo_topup`,
 * `whitelist_group`, `paused`, and `internal_only` rows.
 */
export function billingPlans(
  catalog: Map<string, CatalogPlan>,
): Array<{
  planId: string;
  family: PlanFamilyId;
  copy: PlanCopyEntry;
  plan: CatalogPlan;
}> {
  return [...catalog.values()]
    .filter((plan) => plan.active && planFamily(plan) !== null)
    .sort(compareCatalogPlans)
    .map((plan) => ({
      planId: plan.planId,
      family: planFamily(plan)!,
      copy: copyForPlan(plan),
      plan,
    }));
}

export function groupCatalogByFamily(
  catalog: Map<string, CatalogPlan> | CatalogPlan[],
): Record<PlanFamilyId, CatalogPlan[]> {
  const list = Array.isArray(catalog) ? catalog : [...catalog.values()];
  const grouped: Record<PlanFamilyId, CatalogPlan[]> = {
    plus: [],
    pro: [],
    custom: [],
  };
  for (const plan of list) {
    if (!plan.active) continue;
    const family = planFamily(plan);
    if (!family) continue;
    grouped[family].push(plan);
  }
  for (const family of PLAN_FAMILIES) {
    grouped[family].sort(compareCatalogPlans);
  }
  return grouped;
}

/**
 * Merges live active catalog plans with the 3-family default templates for any
 * family not yet published in `/api/billing/plans`.
 */
export function catalogWithFamilyDefaults(
  catalog: Map<string, CatalogPlan>,
): CatalogPlan[] {
  const grouped = groupCatalogByFamily(catalog);
  const result: CatalogPlan[] = [];
  for (const family of PLAN_FAMILIES) {
    if (grouped[family].length > 0) {
      result.push(...grouped[family]);
    } else {
      result.push(
        ...DEFAULT_CATALOG_PLANS.filter((p) => planFamily(p) === family),
      );
    }
  }
  return result;
}

function uniqueNonEmpty(values: Array<string | undefined | null>): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const val of values) {
    const trimmed = typeof val === "string" ? val.trim() : "";
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    out.push(trimmed);
  }
  return out;
}

function buildConsolidatedPlusColumn(
  plans: CatalogPlan[],
  locale: "zh" | "en",
): PlanComparisonRow | null {
  if (plans.length === 0) return null;
  const primary = plans[plans.length - 1] ?? plans[0];
  const base = planComparisonRow(primary, locale);
  const quotaGbs = uniqueNonEmpty(
    plans.map((p) => {
      const bytes = p.includedQuotaBytes ?? p.maxTrafficBytes ?? 0;
      if (bytes > 0 && Number.isFinite(bytes)) {
        return String(Math.round(bytes / GB_BYTES));
      }
      return null;
    }),
  );
  const tierPart = quotaGbs.length > 0 ? quotaGbs.join("/") : "20/30";
  const name =
    locale === "zh"
      ? `Plus · ${tierPart} 月付/年付`
      : `Plus · ${tierPart} Monthly/Yearly`;
  const prices = uniqueNonEmpty(
    plans.map((p) => {
      const fp = formatPlanPrice(p, locale);
      return fp ? `${fp.amount}${fp.period}` : null;
    }),
  );
  const quotas = uniqueNonEmpty(plans.map((p) => formatPlanQuota(p, locale)));
  return {
    ...base,
    planId: "plus-family",
    family: "plus",
    name,
    price: prices.length > 0 ? prices.join(" · ") : base.price,
    quota: quotas.length > 0 ? quotas.join(" / ") : base.quota,
  };
}

function buildConsolidatedProColumn(
  plans: CatalogPlan[],
  locale: "zh" | "en",
): PlanComparisonRow | null {
  if (plans.length === 0) return null;
  const monthlyPlan =
    plans.find((p) => (p.priceUnit ?? "month").toLowerCase() === "month") ??
    plans[0];
  const base = planComparisonRow(monthlyPlan, locale);
  const monthlyMajor =
    monthlyPlan.priceAmount && monthlyPlan.priceAmount > 0
      ? String(Math.round(monthlyPlan.priceAmount / 100))
      : "50";
  const name =
    locale === "zh"
      ? `Pro ${monthlyMajor}/月付/年付`
      : `Pro ${monthlyMajor}/Monthly/Yearly`;
  const prices = uniqueNonEmpty(
    plans.map((p) => {
      const fp = formatPlanPrice(p, locale);
      return fp ? `${fp.amount}${fp.period}` : null;
    }),
  );
  const quotas = uniqueNonEmpty(plans.map((p) => formatPlanQuota(p, locale)));
  return {
    ...base,
    planId: "pro-family",
    family: "pro",
    name,
    price: prices.length > 0 ? prices.join(" · ") : base.price,
    quota: quotas.length > 0 ? quotas.join(" / ") : base.quota,
  };
}

function buildCustomColumn(
  plan: CatalogPlan,
  locale: "zh" | "en",
): PlanComparisonRow {
  const base = planComparisonRow(plan, locale);
  if (planCheckoutMode(plan) === "subscription") {
    const fp = formatPlanPrice(plan, locale);
    const priceText = fp ? `${fp.amount}${fp.period}` : base.price;
    const priceWithStarting =
      locale === "zh"
        ? priceText.includes("起")
          ? priceText
          : `${priceText}（起）`
        : priceText.toLowerCase().startsWith("from ")
          ? priceText
          : `From ${priceText}`;
    const rawName = plan.displayName?.trim() || "定制节点";
    const name =
      locale === "zh"
        ? rawName.includes("¥") || rawName.includes("起")
          ? rawName
          : `${rawName} ${priceWithStarting}`
        : `${rawName} (${priceWithStarting})`;
    return {
      ...base,
      name,
      price: priceWithStarting,
    };
  }
  return base;
}

export function buildXConnectPlanComparison(
  catalog: Map<string, CatalogPlan>,
  locale: "zh" | "en",
): {
  columns: PlanComparisonRow[];
  rows: Array<{ label: string; values: string[] }>;
} {
  const plans = catalogWithFamilyDefaults(catalog);
  const plusPlans = plans.filter((p) => planFamily(p) === "plus");
  const proPlans = plans.filter((p) => planFamily(p) === "pro");
  const customPlans = plans.filter((p) => planFamily(p) === "custom");

  const columns: PlanComparisonRow[] = [];
  const plusCol = buildConsolidatedPlusColumn(plusPlans, locale);
  if (plusCol) columns.push(plusCol);
  const proCol = buildConsolidatedProColumn(proPlans, locale);
  if (proCol) columns.push(proCol);
  for (const customPlan of customPlans) {
    columns.push(buildCustomColumn(customPlan, locale));
  }

  const rows = [
    {
      label: locale === "zh" ? "价格" : "Price",
      values: columns.map((c) => c.price),
    },
    {
      label: locale === "zh" ? "流量 / 规格" : "Quota / Scope",
      values: columns.map((c) => c.quota),
    },
    {
      label: locale === "zh" ? "资源池" : "Resources",
      values: columns.map((c) => c.resources),
    },
    {
      label: locale === "zh" ? "出口 IP" : "Exit IP",
      values: columns.map((c) => c.exitIp),
    },
    {
      label: locale === "zh" ? "IP 更换" : "IP changes",
      values: columns.map((c) => c.ipChanges),
    },
    {
      label: locale === "zh" ? "服务与支持" : "Support",
      values: columns.map((c) => c.support),
    },
    {
      label: locale === "zh" ? "欠费宽限期" : "Grace period",
      values: columns.map((c) => c.gracePeriod),
    },
  ];
  return { columns, rows };
}

/**
 * Reads the live catalog from `/api/billing/plans` (`cache: "no-store"`).
 */
export function useBillingCatalog(): Map<string, CatalogPlan> {
  return useBillingCatalogState().catalog;
}

export function useBillingCatalogState() {
  const [loading, setLoading] = useState(true);
  const [catalog, setCatalog] = useState<Map<string, CatalogPlan>>(new Map());

  useEffect(() => {
    let cancelled = false;
    fetch("/api/billing/plans", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : { plans: [] }))
      .then((data: { plans?: CatalogPlan[] }) => {
        if (cancelled) return;
        setCatalog(
          new Map((data.plans ?? []).map((plan) => [plan.planId, plan])),
        );
      })
      .catch(() => {
        // Keep the empty catalog on failure.
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return { catalog, loading };
}
