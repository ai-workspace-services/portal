"use client";

import {
  DailyPriceNote,
  MobilePlan,
  PlanSummary,
  PlanBar,
} from "@/components/billing/MobilePlan";
import { useXConnectMobile } from "@/lib/use-xconnect-mobile";
import React, { useMemo, useState, Suspense } from "react";
import BoundaryLink from "@/components/common/BoundaryLink";
import { Check, Shield } from "lucide-react";

import CheckoutStatusBanner from "@components/billing/CheckoutStatusBanner";
import { startStripeCheckout } from "@components/billing/stripe-client";
import Footer from "../../components/Footer";
import MarketingNav from "@/components/marketing/MarketingNav";
import DeviceSupportNotice from "@/modules/compliance/DeviceSupportNotice";
import { useLanguage } from "../../i18n/LanguageProvider";
import {
  billingPlans,
  dailyPrice,
  formatPlanPrice,
  graceDays,
  isPurchasable,
  planCheckoutMode,
  planCtaHref,
  planCtaMode,
  planDescription,
  planFamily,
  planFeatureList,
  useBillingCatalogState,
  XCONNECT_PRODUCT_SLUG,
  type CatalogPlan,
} from "@modules/billing/catalog";

type CardBillingPlan = {
  planId: string;
  mode: "payment" | "subscription";
  stripePriceId: string;
};

type PricingCard = {
  key: string;
  productSlug?: string;
  name: string;
  badge?: string;
  price: string;
  daily?: string;
  period?: string;
  description: string;
  features: string[];
  button: string;
  highlight?: boolean;
  href?: string;
  billingPlan?: CardBillingPlan;
};

function buildDynamicCards(
  isChinese: boolean,
  catalog: Map<string, CatalogPlan>,
): PricingCard[] {
  const locale = isChinese ? "zh" : "en";
  const plans = billingPlans(catalog).map(({ plan }) => plan);

  return plans.map((plan) => {
    const family = planFamily(plan) ?? "custom";
    const price = formatPlanPrice(plan, locale);
    const ctaMode = planCtaMode(plan);
    const checkoutMode = planCheckoutMode(plan);
    const purchasable = isPurchasable(plan);
    const highlight = Boolean(plan.features?.highlight) || family === "pro";
    const badge =
      typeof plan.features?.badge === "string" && plan.features.badge.trim()
        ? plan.features.badge.trim()
        : highlight
          ? isChinese
            ? "推荐"
            : "Recommended"
          : undefined;
    const customCtaLabel =
      typeof plan.features?.cta_label === "string" &&
      plan.features.cta_label.trim()
        ? plan.features.cta_label.trim()
        : undefined;

    if (ctaMode === "stripe_checkout") {
      return {
        key: plan.planId,
        productSlug: XCONNECT_PRODUCT_SLUG,
        name: plan.displayName || plan.planId,
        badge,
        daily: dailyPrice(plan, locale),
        price: price?.amount ?? "—",
        period: price?.period || undefined,
        description: planDescription(plan, locale),
        features: planFeatureList(plan, locale),
        highlight,
        button: purchasable
          ? (customCtaLabel ??
            (checkoutMode === "payment"
              ? isChinese
                ? "使用 Stripe 购买"
                : "Pay with Stripe"
              : isChinese
                ? "使用 Stripe 订阅"
                : "Subscribe with Stripe"))
          : isChinese
            ? "暂不可购买"
            : "Unavailable",
        billingPlan: {
          mode: checkoutMode,
          planId: plan.planId,
          stripePriceId: purchasable ? (plan.stripePriceId ?? "") : "",
        },
      };
    }

    return {
      key: plan.planId,
      name: plan.displayName || plan.planId,
      badge,
      daily: dailyPrice(plan, locale),
      price: price?.amount ?? (isChinese ? "¥0" : "$0"),
      period: price?.period || undefined,
      description: planDescription(plan, locale),
      features: planFeatureList(plan, locale),
      highlight,
      button: customCtaLabel ?? (isChinese ? "预约 / 联系我们" : "Contact us"),
      href: planCtaHref(plan),
    };
  });
}

export default function PricesPage() {
  const { language } = useLanguage();
  const isChinese = language === "zh";
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const mobile = useXConnectMobile();
  const [choice, setChoice] = useState<string>();
  const { catalog, loading } = useBillingCatalogState();

  const cards = useMemo(
    () => buildDynamicCards(isChinese, catalog),
    [isChinese, catalog],
  );

  const effectiveGraceDays = useMemo(() => {
    const firstPaid = [...catalog.values()].find(
      (plan) => plan.active && Boolean(planFamily(plan)),
    );
    return graceDays(firstPaid);
  }, [catalog]);

  const handleCheckout = async (card: PricingCard) => {
    if (
      !card.billingPlan?.planId ||
      !card.billingPlan?.stripePriceId ||
      !card.productSlug
    ) {
      setStatusMessage(
        isChinese
          ? "该套餐尚未配置 Stripe 价格。"
          : "Stripe pricing is not configured for this plan.",
      );
      return;
    }

    try {
      setStatusMessage(null);
      await startStripeCheckout({
        planId: card.billingPlan.planId,
        stripePriceId: card.billingPlan.stripePriceId,
        mode: card.billingPlan.mode,
        productSlug: card.productSlug,
        sourcePath: "/prices",
      });
    } catch (error) {
      console.warn("Failed to start Stripe checkout", error);
      setStatusMessage(
        isChinese
          ? "暂时无法跳转到 Stripe 结算。"
          : "Unable to start Stripe checkout right now.",
      );
    }
  };

  const renderPricingCard = (card: PricingCard) => (
    <div
      key={card.key}
      className={`relative flex h-full flex-col rounded-2xl border p-6 ${
        card.highlight
          ? "border-primary bg-primary/5 shadow-md shadow-primary/10"
          : "border-surface-border bg-surface"
      }`}
    >
      {card.badge ? (
        <div className="absolute -top-4 left-1/2 -translate-x-1/2 rounded-full bg-primary px-2 py-0.5 text-eyebrow font-bold uppercase tracking-wider text-white">
          {card.badge}
        </div>
      ) : null}

      <div className="mb-6">
        <h3 className="text-base font-semibold text-text-muted mb-2">
          {card.name}
        </h3>
        <div className="flex items-baseline gap-1">
          <span className="text-3xl font-bold text-heading">{card.price}</span>
          {card.period ? (
            <span className="text-xs text-text-muted">{card.period}</span>
          ) : null}
        </div>
        {card.daily && (
          <p className="mt-2 inline-block rounded-lg bg-blue-50 px-3 py-1 text-sm font-semibold text-blue-700">
            {card.daily}
          </p>
        )}
        <p className="mt-3 min-h-[2.5em] text-xs text-text-subtle">
          {card.description}
        </p>
      </div>

      <div className="mb-6 flex-1 space-y-3">
        {card.features.map((feature) => (
          <div key={feature} className="flex items-start gap-2">
            <div
              className={`mt-0.5 rounded-full p-0.5 ${
                card.highlight
                  ? "bg-primary/20 text-primary"
                  : "bg-surface-muted text-text-muted"
              }`}
            >
              <Check size={12} />
            </div>
            <span className="text-xs leading-tight text-text-muted">
              {feature}
            </span>
          </div>
        ))}
      </div>

      {card.billingPlan ? (
        <button
          type="button"
          onClick={() => void handleCheckout(card)}
          disabled={!card.billingPlan.stripePriceId}
          className={`w-full rounded-xl py-3 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
            card.highlight
              ? "bg-primary text-white hover:bg-primary-hover"
              : "border border-surface-border bg-surface-muted text-text hover:bg-surface-hover"
          }`}
        >
          {card.button}
        </button>
      ) : (
        <BoundaryLink
          href={card.href || "/"}
          className={`w-full rounded-xl py-3 text-center text-sm font-semibold transition-colors ${
            card.highlight
              ? "bg-primary text-white hover:bg-primary-hover"
              : "border border-surface-border bg-surface-muted text-text hover:bg-surface-hover"
          }`}
        >
          {card.button}
        </BoundaryLink>
      )}
    </div>
  );

  const selected =
    cards.find((c) => c.key === choice) ??
    cards.find((c) => c.highlight && c.billingPlan?.stripePriceId) ??
    cards.find((c) => c.billingPlan?.stripePriceId) ??
    cards.find((c) => c.highlight) ??
    cards[0];
  const actionClass =
    "rounded-xl bg-gradient-to-r from-blue-500 to-blue-700 px-4 py-3 text-sm font-semibold text-white";
  if (!selected)
    return (
      <>
        <MarketingNav />
        <main className="mx-auto min-h-screen max-w-xl px-5 pt-24 text-center">
          <h1 className="text-2xl font-bold">
            {isChinese ? "选择套餐" : "Choose a plan"}
          </h1>
          <Suspense fallback={null}>
            <CheckoutStatusBanner />
          </Suspense>
          <p role="status" className="my-6">
            {loading
              ? isChinese
                ? "正在获取套餐价格…"
                : "Loading prices…"
              : isChinese
                ? "未能获取套餐价格，请刷新重试。"
                : "Could not load prices. Please refresh."}
          </p>
          {!loading && (
            <button
              className={actionClass}
              onClick={() => window.location.reload()}
            >
              {isChinese ? "刷新" : "Refresh"}
            </button>
          )}
        </main>
        <Footer />
      </>
    );
  if (mobile && selected)
    return (
      <>
        <MarketingNav />
        <main className="bg-surface-muted px-4 pb-24 pt-4">
          <h1 className="mb-3 text-2xl font-bold">
            {isChinese ? "选择套餐" : "Choose a plan"}
          </h1>
          <details className="mb-4 rounded-2xl bg-surface p-4 text-sm">
            <summary className="font-semibold text-blue-600 dark:text-blue-400">
              {isChinese
                ? "新用户可体验 5 GB 公共节点流量"
                : "5 GB public node trial for new users"}
            </summary>
            <p className="mt-2 text-text-muted">
              {isChinese
                ? `每个新账号限一次，不含私有节点。欠费宽限期为 ${effectiveGraceDays} 天。流量用尽或订阅到期后暂停流量，仍可登录控制台。`
                : `One trial per account, excluding private nodes. Payments have a ${effectiveGraceDays}-day grace period. Traffic pauses on expiry or quota exhaustion. Console access remains available.`}
            </p>
          </details>
          <Suspense fallback={null}>
            <CheckoutStatusBanner />
          </Suspense>
          <div className="grid grid-cols-2 gap-3">
            {cards.map((c) => (
              <MobilePlan
                key={c.key}
                id={c.key}
                name={c.name}
                amount={c.price}
                period={c.period}
                daily={c.daily}
                badge={c.badge}
                detail={c.features[0]}
                selected={selected.key === c.key}
                onSelect={() => setChoice(c.key)}
              />
            ))}
          </div>
          <DailyPriceNote zh={isChinese} />
          <PlanSummary
            zh={isChinese}
            name={selected.name}
            features={
              selected.features.length
                ? selected.features
                : [selected.description]
            }
          />
          <DeviceSupportNotice lang={isChinese ? "zh" : "en"} />
          <PlanBar>
            <strong className="text-lg">
              {selected.price}
              <small>{selected.period}</small>
            </strong>
            {selected.billingPlan && !selected.billingPlan.stripePriceId ? (
              <button disabled className={actionClass + " opacity-60"}>
                {selected.button}
              </button>
            ) : selected.billingPlan ? (
              <a
                className={actionClass}
                href={`/panel/subscription?plan=${encodeURIComponent(selected.key)}`}
              >
                {isChinese ? "下一步" : "Continue"}
              </a>
            ) : (
              <BoundaryLink className={actionClass} href={selected.href || "/"}>
                {selected.button}
              </BoundaryLink>
            )}
          </PlanBar>
        </main>
        <div className="pb-28">
          <Footer />
        </div>
      </>
    );
  return (
    <div className="min-h-screen bg-background text-text transition-colors duration-150 flex flex-col">
      <MarketingNav />

      <main className="flex-1 relative overflow-hidden pt-24 pb-20">
        <div
          className="absolute inset-0 bg-gradient-app-from opacity-20 pointer-events-none"
          aria-hidden
        />

        <div className="relative mx-auto max-w-7xl px-6">
          <div className="text-center max-w-3xl mx-auto mb-10 space-y-4">
            <h1 className="text-4xl font-bold tracking-tight text-heading sm:text-6xl">
              {isChinese ? "定价方案" : "Pricing"}
            </h1>
            <p className="text-lg text-text-muted">
              {isChinese
                ? `提供 Plus、Pro 与定制（Custom）三个商业系列，实时同步套餐目录。订阅欠费享有 ${effectiveGraceDays} 天宽限期，到期或用尽后进入暂停流量模式。`
                : `Three commercial plan families — Plus, Pro, and Custom — synced live from the billing catalog with a ${effectiveGraceDays}-day payment grace period before traffic pauses.`}
            </p>
          </div>

          <div className="mx-auto mb-8 max-w-4xl rounded-xl border border-primary/20 bg-primary/5 px-5 py-4 text-sm text-text">
            <p className="font-semibold text-heading">
              {isChinese
                ? "新用户一次性 5 GB 公共节点体验 · 无永久免费降级"
                : "One-Time 5 GB Public-Node Trial · Paused Mode on Exhaustion"}
            </p>
            <p className="mt-1 text-xs leading-5 text-text-muted">
              {isChinese
                ? "新注册账号即获一次性 5 GB 体验流量，支持全部公共节点（Media-Pool + Pro-EC2-Pool，不含私有独享节点）。体验流量用尽或订阅到期后将进入「暂停流量」模式（控制台登录不受影响），订阅任意付费方案后立即恢复节点流量。"
                : "New registrations receive a one-time 5 GB allowance across all public pools (Media-Pool + Pro-EC2-Pool, excluding private dedicated nodes). When exhausted or when a subscription ends, traffic pauses while console sign-in remains active until you subscribe."}
            </p>
          </div>

          <Suspense fallback={null}>
            <CheckoutStatusBanner className="mx-auto mb-6 max-w-3xl" />
          </Suspense>
          {statusMessage ? (
            <p className="mx-auto mb-6 max-w-3xl rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
              {statusMessage}
            </p>
          ) : null}

          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            {cards.map(renderPricingCard)}
          </div>
          <DailyPriceNote zh={isChinese} />

          <div className="mx-auto mt-10 max-w-4xl">
            <DeviceSupportNotice lang={isChinese ? "zh" : "en"} />
          </div>

          <div className="mt-20 max-w-4xl mx-auto text-center space-y-8">
            <div className="inline-flex items-center gap-2 rounded-full border border-surface-border bg-surface px-4 py-2 text-xs font-medium text-text-muted">
              <Shield size={14} />
              {isChinese
                ? "所有支付由 Stripe 安全处理"
                : "Payments secured by Stripe"}
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
