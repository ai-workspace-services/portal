"use client";

import {
  DailyPriceNote,
  MobilePlan,
  PlanSummary,
  PlanBar,
} from "@/components/billing/MobilePlan";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSWRConfig } from "swr";
import * as Dialog from "@radix-ui/react-dialog";

import CheckoutStatusBanner from "@components/billing/CheckoutStatusBanner";
import {
  getSubscriptionPurchase,
  isEmailNotVerifiedError,
  previewSubscription,
  retrySubscriptionPurchase,
  startStripeCheckout,
  type SubscriptionPreview,
  type StripeCheckoutPayload,
} from "@components/billing/stripe-client";
import BoundaryLink from "@components/common/BoundaryLink";
import Card from "../components/Card";
import {
  billingPlans,
  canUpgradeSubscription,
  dailyPrice,
  formatPlanPrice,
  formatPlanQuota,
  graceDays,
  isPurchasable,
  planCheckoutMode,
  planCtaHref,
  planCtaMode,
  planDescription,
  planFamily,
  useBillingCatalog,
  XCONNECT_PRODUCT_SLUG,
  type CatalogPlan,
} from "@modules/billing/catalog";
import { useLanguage } from "@i18n/LanguageProvider";
import { isAccountNodeCacheKey } from "../lib/agent-nodes-key";
import MembershipTierMark from "../components/MembershipTierMark";
import {
  storeProviderManageHint,
  storeProviderShortLabel,
  type StoreSubscriptionProvider,
} from "./SubscriptionStatusCard";

function storeDuplicateCheckoutWarning(
  provider: StoreSubscriptionProvider,
  zh: boolean,
): string {
  const name = storeProviderShortLabel(provider);
  return zh
    ? `当前账号已存在生效中的 ${name} 订阅。请勿在此重复发起 Stripe 网页订阅，以免产生双重扣费。${storeProviderManageHint(provider, true)}`
    : `This account already has an active ${name} subscription. Do not start a duplicate Stripe web subscription to avoid double billing. ${storeProviderManageHint(provider, false)}`;
}

export default function BillingOptionsPanel({
  accountId,
  proxyUuid,
  currentPlanId,
  activeStoreProvider,
  cancelingExternalId,
  cancelingExpiresAt,
  onResumeSubscription,
  resuming = false,
  mfaReady = true,
  refreshNonce = 0,
  mobile = false,
  initialPlanId,
}: {
  accountId?: string;
  proxyUuid?: string;
  currentPlanId?: string;
  activeStoreProvider?: StoreSubscriptionProvider | null;
  cancelingExternalId?: string;
  cancelingExpiresAt?: string | null;
  onResumeSubscription?: (externalId: string) => void | Promise<void>;
  resuming?: boolean;
  mfaReady?: boolean;
  refreshNonce?: number;
  mobile?: boolean;
  initialPlanId?: string;
}) {
  const { language } = useLanguage();
  const zh = language === "zh";
  const locale = zh ? "zh" : "en";
  const catalog = useBillingCatalog();
  const { mutate } = useSWRConfig();
  const lastPurchase = useRef<
    { pending: boolean; planId?: string } | undefined
  >(undefined);
  const [choice, setChoice] = useState<string>();
  const [message, setMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<string | null>(null);
  const [purchasePending, setPurchasePending] = useState<boolean | null>(null);
  const [pendingUrl, setPendingUrl] = useState<string | undefined>();
  const [canRetry, setCanRetry] = useState(false);
  const [cooldownUntil, setCooldownUntil] = useState<string>();
  const [reviewPending, setReviewPending] = useState(false);
  const [pendingPlanId, setPendingPlanId] = useState<string>();
  const [remoteCancelingExternalId, setRemoteCancelingExternalId] = useState<
    string | undefined
  >();
  const [remoteEffectiveAt, setRemoteEffectiveAt] = useState<
    string | undefined
  >();
  const [confirmation, setConfirmation] = useState<{
    quote: SubscriptionPreview;
    payload: StripeCheckoutPayload;
    name: string;
  } | null>(null);
  const [settledPlanId, setSettledPlanId] = useState<string | undefined>();
  const selectedPlanId = settledPlanId ?? currentPlanId;

  const currentCatalogPlan = selectedPlanId
    ? catalog.get(selectedPlanId)
    : undefined;
  const currentFamily = planFamily(currentCatalogPlan);
  const hasPaidSubscription = Boolean(
    selectedPlanId &&
    currentFamily !== null &&
    (currentCatalogPlan?.kind ?? "subscription") === "subscription",
  );

  useEffect(() => {
    let active = true;
    const check = async () => {
      try {
        const status = await getSubscriptionPurchase();
        if (active) {
          const previous = lastPurchase.current;
          const settled =
            !status.pending &&
            status.planId &&
            (previous?.pending ||
              (!previous && status.planId !== currentPlanId) ||
              (previous && previous.planId !== status.planId));
          lastPurchase.current = {
            pending: status.pending,
            planId: status.planId,
          };
          if (settled) {
            void mutate((key) => {
              if (isAccountNodeCacheKey(key, accountId, proxyUuid)) return true;
              const name = Array.isArray(key) ? key[0] : key;
              return (
                typeof name === "string" &&
                [
                  "/api/auth/subscriptions",
                  "account-usage-summary",
                  "account-billing-summary",
                  "account-policy",
                ].includes(name)
              );
            }).catch(() => undefined);
          }
          setPurchasePending(status.pending);
          setPendingUrl(status.pending ? status.url : undefined);
          setCanRetry(status.pending && status.retryable === true);
          setCooldownUntil(status.cooldownUntil);
          setReviewPending(status.refundReviewPending === true);
          setPendingPlanId(status.pendingPlanId);
          setRemoteCancelingExternalId(
            status.subscriptionStatus === "canceling"
              ? status.externalId
              : undefined,
          );
          setRemoteEffectiveAt(status.effectiveAt);
          if (!status.pending) setSettledPlanId(status.planId || undefined);
        }
      } catch {
        if (active) setPurchasePending(null);
      }
    };
    void check();
    const timer = window.setInterval(() => {
      void check();
    }, 5000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [accountId, currentPlanId, mutate, proxyUuid, refreshNonce]);

  const catalogOptions = useMemo(
    () => billingPlans(catalog).map(({ plan }) => plan),
    [catalog],
  );

  const canSelect = (plan: CatalogPlan) => {
    const mode = planCheckoutMode(plan);
    const restricted = hasPaidSubscription && mode === "subscription";
    return (
      isPurchasable(plan) &&
      !submitting &&
      purchasePending === false &&
      !reviewPending &&
      !pendingPlanId &&
      plan.planId !== selectedPlanId &&
      (!restricted ||
        (canUpgradeSubscription(currentCatalogPlan, plan) &&
          (!cooldownUntil || Date.parse(cooldownUntil) <= Date.now())))
    );
  };
  const selectedChoice = choice ?? initialPlanId;
  const chosenPlan = mobile
    ? catalogOptions.find((plan) => plan.planId === selectedChoice)
    : undefined;
  const chosenPrice = formatPlanPrice(chosenPlan, locale);

  const handleCheckout = async (plan: CatalogPlan) => {
    if (!isPurchasable(plan)) {
      setMessage(
        zh
          ? "该套餐尚未配置可用的 Stripe 价格。"
          : "This plan is not configured for Stripe checkout yet.",
      );
      return;
    }
    setSubmitting(plan.planId);
    setMessage(null);
    const checkoutMode = planCheckoutMode(plan);
    try {
      const payload: StripeCheckoutPayload = {
        planId: plan.planId,
        stripePriceId: plan.stripePriceId ?? "",
        mode: checkoutMode,
        productSlug: XCONNECT_PRODUCT_SLUG,
        sourcePath: mobile
          ? "/panel/subscription?site=xconnect"
          : "/panel/subscription",
      };
      if (checkoutMode === "subscription") {
        const quote = await previewSubscription(payload);
        setConfirmation({
          quote,
          payload,
          name: plan.displayName || plan.planId,
        });
      } else {
        await startStripeCheckout(payload);
      }
    } catch (error) {
      console.warn("Failed to start Stripe checkout", error);
      setMessage(
        isEmailNotVerifiedError(error)
          ? zh
            ? "请先完成邮箱验证后再发起支付或订阅"
            : "Please verify your email address before purchasing or managing a subscription"
          : zh
            ? "暂时无法打开在线结算，请稍后重试。"
            : "Could not open checkout. Please try again.",
      );
    } finally {
      setSubmitting(null);
    }
  };

  const effectiveCancelingExternalId = activeStoreProvider
    ? cancelingExternalId
    : cancelingExternalId || remoteCancelingExternalId;

  const Options = mobile ? "section" : Card;
  return (
    <Options className="space-y-5" data-testid="fixed-currency-billing-options">
      <div className={mobile ? "hidden" : undefined}>
        <h2 className="text-lg font-semibold text-[var(--color-heading)]">
          {zh ? "选择或升级方案" : "Choose or upgrade your plan"}
        </h2>
        <p className="mt-1 text-sm text-[var(--color-text-subtle)]">
          {zh
            ? "实时同步套餐目录（Plus / Pro / Custom），订阅欠费保留 3 天宽限期，到期或用尽后进入暂停流量模式。"
            : "Synced live from the commercial billing catalog (Plus / Pro / Custom) with a 3-day payment grace period before traffic pauses."}
        </p>
      </div>

      <CheckoutStatusBanner />
      <div
        role="note"
        data-testid="web-subscription-notice"
        className="col-span-full rounded-lg border border-[color:var(--color-surface-border)] bg-[var(--color-primary-muted)] p-3 text-xs leading-5 text-[var(--color-text-muted)]"
      >
        {zh
          ? "网页订阅（Stripe）仅在网页端计费管理，不会同步到 Apple App Store 或 Google Play 应用内订阅（单向隔离）。选择网页订阅后，在客户端使用邮箱或用户名登录即可同步节点与额度；应用内订阅则会自动同步至控制台展示。"
          : "Web subscriptions (Stripe) are billed on the web and do not sync to Apple App Store or Google Play in-app subscriptions (one-way). Sign in to the app with your email or username to sync nodes and quota; in-app store subscriptions sync back to this console automatically."}
      </div>
      {activeStoreProvider ? (
        <div
          role="alert"
          className="col-span-full rounded-lg border border-amber-300/80 bg-amber-50/90 p-3.5 text-sm leading-6 text-amber-950 dark:border-amber-500/40 dark:bg-amber-950/35 dark:text-amber-100"
        >
          {storeDuplicateCheckoutWarning(activeStoreProvider, zh)}
        </div>
      ) : null}
      {(pendingPlanId === "FREE" || pendingPlanId === "PAUSED") &&
      effectiveCancelingExternalId ? (
        <div
          role="status"
          className="col-span-full flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-300/70 bg-amber-50/70 p-3 text-sm text-amber-950 dark:border-amber-500/40 dark:bg-amber-950/30 dark:text-amber-100"
        >
          <p className="max-w-xl">
            {zh
              ? `当前订阅已安排在${cancelingExpiresAt || remoteEffectiveAt ? ` ${new Date(cancelingExpiresAt || remoteEffectiveAt!).toLocaleDateString()} ` : "当前周期"}结束后取消。你可以随时重启开启自动续费，恢复后可继续使用或升级套餐。`
              : `Your subscription is scheduled to cancel at period end${cancelingExpiresAt || remoteEffectiveAt ? ` (${new Date(cancelingExpiresAt || remoteEffectiveAt!).toLocaleDateString()})` : ""}. Resume renewal anytime to keep your plan active or unlock upgrades.`}
          </p>
          {onResumeSubscription ? (
            <button
              type="button"
              disabled={!mfaReady || resuming || reviewPending}
              onClick={() =>
                void onResumeSubscription(effectiveCancelingExternalId)
              }
              className="rounded-md bg-[var(--color-primary)] px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[var(--color-action)]"
            >
              {resuming
                ? zh
                  ? "重启中…"
                  : "Resuming…"
                : zh
                  ? "重启开启订阅"
                  : "Resume subscription"}
            </button>
          ) : null}
        </div>
      ) : null}
      {purchasePending !== false && (
        <p role="status" className="text-sm text-[var(--color-text-subtle)]">
          {purchasePending
            ? zh
              ? "支付或权益同步中，请勿重复购买。确认后将恢复操作。"
              : "Payment or entitlement synchronization is pending. Do not purchase again."
            : zh
              ? "正在核验支付状态，暂不可重复购买。"
              : "Checking payment status before another purchase."}
          {pendingUrl && (
            <a className="ml-2 underline" href={pendingUrl}>
              {zh ? "继续本次支付" : "Continue this payment"}
            </a>
          )}
          {canRetry && (
            <button
              type="button"
              disabled={Boolean(submitting)}
              className="ml-2 underline disabled:opacity-50"
              onClick={async () => {
                setSubmitting("retry");
                try {
                  await retrySubscriptionPurchase();
                  setMessage(
                    zh
                      ? "已重试原支付请求，正在核验结果。"
                      : "The original payment was retried; checking its result.",
                  );
                } catch {
                  setMessage(
                    zh
                      ? "暂未确认支付结果，请勿新建订单；可稍后重试原请求。"
                      : "The payment result is still unconfirmed. Retry this request, not a new order.",
                  );
                } finally {
                  setSubmitting(null);
                }
              }}
            >
              {zh ? "重试本次支付" : "Retry this payment"}
            </button>
          )}
        </p>
      )}
      <Dialog.Root
        open={confirmation !== null}
        onOpenChange={(open) => {
          if (!open && !submitting) setConfirmation(null);
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/30" />
          <Dialog.Content
            className={
              mobile
                ? "fixed inset-x-0 bottom-0 z-50 max-h-[85dvh] space-y-4 overflow-y-auto rounded-t-2xl bg-[var(--color-surface)] px-5 pt-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-xl"
                : "fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 space-y-4 rounded-xl bg-[var(--color-surface)] p-6 shadow-xl"
            }
          >
            <Dialog.Title className="text-lg font-semibold">
              {zh ? "确认套餐与费用" : "Confirm plan and payment"}
            </Dialog.Title>
            <Dialog.Description className="text-sm text-[var(--color-text-subtle)]">
              {confirmation?.name} ·{" "}
              {confirmation?.quote.action === "upgrade"
                ? zh
                  ? "同周期升级，保留已用流量，不叠加额度。"
                  : "Same-period upgrade; usage is retained, allowances are not stacked."
                : zh
                  ? "全新订阅，自动续费。"
                  : "New subscription with automatic renewal."}
            </Dialog.Description>
            {activeStoreProvider &&
            confirmation?.payload.mode === "subscription" ? (
              <div
                role="alert"
                className="rounded-lg border border-amber-300/80 bg-amber-50/90 p-3 text-xs leading-5 text-amber-950 dark:border-amber-500/40 dark:bg-amber-950/35 dark:text-amber-100"
              >
                {storeDuplicateCheckoutWarning(activeStoreProvider, zh)}
              </div>
            ) : null}
            {confirmation && (
              <dl className="space-y-3 text-sm">
                <div className="flex justify-between">
                  <dt>{zh ? "本次应付" : "Due now"}</dt>
                  <dd>
                    {new Intl.NumberFormat(zh ? "zh-CN" : "en-US", {
                      style: "currency",
                      currency: confirmation.quote.currency,
                    }).format(confirmation.quote.amountDue / 100)}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt>{zh ? "生效时间" : "Effective"}</dt>
                  <dd>{zh ? "付款确认后" : "After payment is confirmed"}</dd>
                </div>
                <div className="flex justify-between">
                  <dt>{zh ? "下次续费金额" : "Next renewal"}</dt>
                  <dd>
                    {new Intl.NumberFormat(zh ? "zh-CN" : "en-US", {
                      style: "currency",
                      currency: confirmation.quote.currency,
                    }).format(confirmation.quote.renewalAmount / 100)}
                  </dd>
                </div>
                <div className="flex justify-between text-[var(--color-text-subtle)]">
                  <dt>{zh ? "下次续费日期" : "Next renewal date"}</dt>
                  <dd>
                    {confirmation.quote.renewalAt
                      ? new Date(
                          confirmation.quote.renewalAt * 1000,
                        ).toLocaleDateString(zh ? "zh-CN" : "en-US")
                      : zh
                        ? "付款确认后确定"
                        : "Established after payment"}
                  </dd>
                </div>
              </dl>
            )}
            <div className="flex justify-end gap-3">
              <Dialog.Close
                disabled={Boolean(submitting)}
                className="rounded-md border px-4 py-2 text-sm"
              >
                {zh ? "暂不支付" : "Not now"}
              </Dialog.Close>
              <button
                type="button"
                disabled={Boolean(submitting) || purchasePending !== false}
                className="rounded-md bg-[var(--color-primary)] px-4 py-2 text-sm text-white disabled:opacity-50 dark:bg-[var(--color-action)]"
                onClick={async () => {
                  if (!confirmation || submitting) return;
                  setSubmitting(confirmation.payload.planId);
                  try {
                    await startStripeCheckout({
                      ...confirmation.payload,
                      previewToken: confirmation.quote.previewToken,
                    });
                    setPurchasePending(true);
                    setConfirmation(null);
                  } catch (error) {
                    if (isEmailNotVerifiedError(error)) {
                      setMessage(
                        zh
                          ? "请先完成邮箱验证后再发起支付或订阅"
                          : "Please verify your email address before purchasing or managing a subscription",
                      );
                    } else {
                      setMessage(
                        zh
                          ? "支付结果需要重新核验，请刷新状态，勿重复购买。"
                          : "Recheck the payment result before trying again.",
                      );
                      setPurchasePending(null);
                    }
                    setConfirmation(null);
                  } finally {
                    setSubmitting(null);
                  }
                }}
              >
                {submitting
                  ? zh
                    ? "确认中…"
                    : "Confirming…"
                  : zh
                    ? "确认并支付"
                    : "Confirm and pay"}
              </button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
      {message ? (
        <p
          role="status"
          className="text-sm text-[color:var(--color-danger-foreground)]"
        >
          {message}
        </p>
      ) : null}

      <div className={mobile ? "grid grid-cols-2 gap-3" : "space-y-3"}>
        {catalogOptions.length ? (
          catalogOptions.map((plan) => {
            const price = formatPlanPrice(plan, locale);
            const daily = dailyPrice(plan, locale);
            const quotaText = formatPlanQuota(plan, locale);
            const description = planDescription(plan, locale);
            const ready = isPurchasable(plan);
            const ctaMode = planCtaMode(plan);
            const checkoutMode = planCheckoutMode(plan);
            const isCurrent = plan.planId === selectedPlanId;
            const upgradeEligible =
              !hasPaidSubscription ||
              checkoutMode === "payment" ||
              canUpgradeSubscription(currentCatalogPlan, plan);
            const cooldownActive =
              hasPaidSubscription &&
              checkoutMode === "subscription" &&
              Boolean(cooldownUntil) &&
              Date.parse(cooldownUntil!) > Date.now();

            if (mobile && ctaMode !== "contact_sales") {
              return (
                <MobilePlan
                  key={plan.planId}
                  id={plan.planId}
                  name={plan.displayName || plan.planId}
                  amount={price?.amount || "—"}
                  period={price?.period}
                  daily={daily}
                  detail={quotaText}
                  badge={
                    isCurrent
                      ? zh
                        ? "当前套餐"
                        : "Current"
                      : !ready
                        ? zh
                          ? "暂不可购买"
                          : "Unavailable"
                        : typeof plan.features?.badge === "string"
                          ? plan.features.badge
                          : undefined
                  }
                  selected={selectedChoice === plan.planId}
                  disabled={!canSelect(plan)}
                  onSelect={() => setChoice(plan.planId)}
                />
              );
            }

            return (
              <div
                key={plan.planId}
                className="col-span-full flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[color:var(--color-surface-border)] p-4"
              >
                <div className="max-w-xl">
                  <p className="flex items-center gap-2 font-semibold text-[var(--color-heading)]">
                    <MembershipTierMark plan={plan} />
                    {plan.displayName || plan.planId}
                  </p>
                  <p className="mt-0.5 text-sm text-[var(--color-text-subtle)]">
                    {price
                      ? `${price.amount}${price.period}`
                      : zh
                        ? "价格待配置"
                        : "Price not configured"}
                    {quotaText ? ` · ${quotaText}` : ""}
                    {checkoutMode === "subscription"
                      ? ` · ${graceDays(plan)} ${zh ? "天宽限期" : "day grace"}`
                      : ""}
                  </p>
                  {daily && (
                    <p className="mt-1 inline-block rounded-lg bg-blue-50 px-2 py-1 text-sm font-semibold text-blue-700">
                      {daily}
                    </p>
                  )}
                  {description ? (
                    <p className="mt-1 text-xs text-[var(--color-text-subtle)]">
                      {description}
                    </p>
                  ) : null}
                </div>

                {ctaMode === "contact_sales" ? (
                  <BoundaryLink
                    href={planCtaHref(plan)}
                    className="rounded-md border border-[color:var(--color-surface-border)] px-4 py-2 text-sm font-semibold text-[var(--color-heading)] hover:bg-[var(--color-surface)]"
                  >
                    {zh ? "联系 / 预约" : "Contact us"}
                  </BoundaryLink>
                ) : (
                  <button
                    type="button"
                    disabled={
                      !ready ||
                      Boolean(submitting) ||
                      purchasePending !== false ||
                      reviewPending ||
                      Boolean(pendingPlanId) ||
                      cooldownActive ||
                      !upgradeEligible ||
                      isCurrent
                    }
                    onClick={() => void handleCheckout(plan)}
                    className="rounded-md bg-[var(--color-primary)] px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[var(--color-action)]"
                  >
                    {isCurrent
                      ? zh
                        ? "当前套餐"
                        : "Current plan"
                      : purchasePending === true
                        ? zh
                          ? "同步中"
                          : "Synchronizing"
                        : pendingPlanId === "FREE" || pendingPlanId === "PAUSED"
                          ? zh
                            ? "已安排取消"
                            : "Cancellation scheduled"
                          : reviewPending
                            ? zh
                              ? "退款待审核"
                              : "Refund under review"
                            : cooldownActive && cooldownUntil
                              ? zh
                                ? `可于 ${new Date(cooldownUntil).toLocaleString()} 变更`
                                : `Available ${new Date(cooldownUntil).toLocaleString()}`
                              : submitting === plan.planId
                                ? zh
                                  ? "跳转中…"
                                  : "Opening…"
                                : hasPaidSubscription &&
                                    checkoutMode === "subscription" &&
                                    !upgradeEligible
                                  ? zh
                                    ? "暂不支持此变更"
                                    : "Change unavailable"
                                  : ready
                                    ? checkoutMode === "payment"
                                      ? zh
                                        ? "立即购买"
                                        : "Purchase"
                                      : zh
                                        ? hasPaidSubscription
                                          ? `升级到 ${plan.displayName || plan.planId}`
                                          : `订阅 ${plan.displayName || plan.planId}`
                                        : `${hasPaidSubscription ? "Upgrade to" : "Subscribe to"} ${plan.displayName || plan.planId}`
                                    : zh
                                      ? "暂不可购买"
                                      : "Unavailable"}
                  </button>
                )}
              </div>
            );
          })
        ) : (
          <p className="col-span-full rounded-lg border border-dashed border-[color:var(--color-surface-border)] p-4 text-sm text-[var(--color-text-subtle)]">
            {zh
              ? "暂未获取到套餐，请稍后刷新。"
              : "No plans loaded. Please refresh shortly."}
          </p>
        )}
      </div>
      <DailyPriceNote zh={zh} />
      {mobile && purchasePending === false ? (
        <>
          {chosenPlan && (
            <PlanSummary
              zh={zh}
              name={chosenPlan.displayName || chosenPlan.planId}
              features={[
                planDescription(chosenPlan, locale),
                formatPlanQuota(chosenPlan, locale),
              ]}
            />
          )}
          <PlanBar>
            <span className="text-sm">
              {chosenPrice
                ? `${zh ? "套餐价格" : "Plan price"} ${chosenPrice.amount}${chosenPrice.period}`
                : zh
                  ? "请先选择套餐"
                  : "Select a plan"}
            </span>
            <button
              type="button"
              className="xds-btn xds-btn-primary min-h-12 shrink-0 disabled:opacity-50"
              disabled={!chosenPlan || !canSelect(chosenPlan)}
              onClick={() => chosenPlan && void handleCheckout(chosenPlan)}
            >
              {chosenPlan && planCheckoutMode(chosenPlan) === "payment"
                ? zh
                  ? "继续支付"
                  : "Continue to payment"
                : zh
                  ? "确认金额"
                  : "Review amount"}
            </button>
          </PlanBar>
        </>
      ) : null}
    </Options>
  );
}
