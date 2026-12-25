"use client";

/**
 * 订阅与计费 —— Micro SaaS 模版第 3 页
 *
 * 设计稿：shipyard-kit/.github → design-system/micro-saas-模版/03-billing.html
 *
 * 相对原版的三处改动：
 * 1. MFA 限制原本同时以「右上角灰紫禁用按钮」和「黄色横幅」两种形式出现，
 *    禁用按钮读起来像坏了。现在合并成单处、可行动的 alert：左侧说明受限范围，
 *    右侧一个 primary「去绑定 MFA」。
 * 2. 全 0 的数据卡不再是死值 —— 空态给出口按钮，说明下一步该做什么。
 * 3. 退款与取消收进 danger zone，每项都写清后果（退款窗口、降级结果）。
 *
 * 数据与 API 契约完全沿用既有实现（/api/auth/subscriptions、accounts 用量与
 * 计费接口、Stripe 客户门户），没有新增字段。
 */

import { networkAccessLabel } from "../lib/accountSyncPresentation";
import { useRouter, useSearchParams } from "next/navigation";
import { useXConnectMobile } from "@/lib/use-xconnect-mobile";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import billingPolicy from "@/data/content/billing-policy.json";
import NetworkTeamsPanel from "../components/NetworkTeamsPanel";
import BoundaryLink from "@/components/common/BoundaryLink";
import useSWR, { useSWRConfig } from "swr";
import {
  ChevronRight,
  CreditCard,
  ExternalLink,
  FileText,
  Info,
} from "lucide-react";

import {
  getRefundReview,
  isEmailNotVerifiedError,
  openStripePortal,
  requestRefundReview,
} from "@components/billing/stripe-client";
import PaymentMfaNotice, {
  useMfaMissing,
} from "@components/billing/PaymentMfaNotice";
import { formatBytes } from "@lib/format";
import { useLanguage } from "@i18n/LanguageProvider";
import { translations } from "@i18n/translations";
import { useUserStore } from "@lib/userStore";
import {
  XdsAlert,
  XdsBadge,
  XdsButton,
  XdsCard,
  XdsCardBody,
  XdsCardFoot,
  XdsCardHead,
  XdsEmpty,
  XdsMeter,
  XdsStat,
} from "@/components/ui/xds";

import RenewalPlanChange from "../account/RenewalPlanChange";
import BillingOptionsPanel from "../account/BillingOptionsPanel";
import SubscriptionStatusCard, {
  getStoreSubscriptionProvider,
  isActiveSubscriptionRecord,
  storeProviderLabel,
  storeProviderManageHint,
  storeProviderShortLabel,
  subscriptionExpired,
} from "../account/SubscriptionStatusCard";
import { isAccountNodeCacheKey } from "../lib/agent-nodes-key";
import {
  fetchAccountBillingSummary,
  fetchAccountPolicy,
  fetchAccountUsageSummary,
} from "../lib/fetchAccountUsage";

import { accountSyncPresentation } from "../lib/accountSyncPresentation";

const DASH = "—";

type SubscriptionRecord = {
  id: string;
  provider: string;
  kind?: string;
  planId?: string;
  status: string;
  paymentMethod?: string;
  externalId: string;
  createdAt?: string;
  updatedAt?: string;
  cancelledAt?: string;
  meta?: Record<string, unknown>;
};

type SubscriptionResponse = {
  subscriptions?: SubscriptionRecord[];
  error?: string;
  message?: string;
};

const fetcher = (url: string) =>
  fetch(url, {
    credentials: "include",
    headers: { Accept: "application/json" },
  }).then((res) => res.json());

function formatDate(value?: string | null): string {
  if (!value) return DASH;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? String(value) : d.toLocaleDateString();
}

function bytesOrDash(value?: number | null): string {
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? formatBytes(value)
    : DASH;
}

/** 订阅状态到语义色的映射，颜色和文字同时表达，不靠色点区分 */
function statusTone(
  status: string,
): "success" | "warning" | "danger" | "neutral" {
  const s = status.toLowerCase();
  if (s === "active" || s === "paid" || s === "succeeded") return "success";
  if (s === "cancelled" || s === "canceled" || s === "failed") return "danger";
  if (
    s === "canceling" ||
    s === "pending" ||
    s === "processing" ||
    s === "past_due"
  )
    return "warning";
  return "neutral";
}

export default function UserCenterSubscriptionRoute() {
  const { language } = useLanguage();
  const zh = language !== "en";
  const mobile = useXConnectMobile();
  const router = useRouter();
  const searchParams = useSearchParams();
  const copy = translations[language].userCenter.account.subscription;

  const user = useUserStore((state) => state.user);
  const isReadOnlyRole = Boolean(user?.isReadOnly);
  // MFA remains required for the existing cancellation and refund actions.
  const mfaRequired = useMfaMissing();
  const mfaReady = !mfaRequired;

  const { data, isLoading, mutate } = useSWR<SubscriptionResponse>(
    "/api/auth/subscriptions",
    fetcher,
  );
  const { data: usageSummary } = useSWR(
    "account-usage-summary",
    fetchAccountUsageSummary,
    { refreshInterval: 60_000, revalidateOnFocus: true },
  );
  const { data: billingSummary } = useSWR(
    "account-billing-summary",
    fetchAccountBillingSummary,
  );
  const { data: accountPolicy } = useSWR("account-policy", fetchAccountPolicy);
  const sync = accountSyncPresentation(usageSummary, accountPolicy, zh);

  const records = useMemo(
    () => data?.subscriptions ?? [],
    [data?.subscriptions],
  );
  type SubscriptionSection =
    | "overview"
    | "plans"
    | "usage"
    | "records"
    | "manage";
  const urlSection = useMemo<SubscriptionSection>(() => {
    const raw = searchParams.get("section");
    if (
      raw === "overview" ||
      raw === "plans" ||
      raw === "usage" ||
      raw === "records" ||
      raw === "manage"
    ) {
      return raw;
    }
    if (mobile && searchParams.get("view") === "records") {
      return "records";
    }
    return "overview";
  }, [mobile, searchParams]);
  const [selectedTab, setSelectedTab] = useState<
    SubscriptionSection | undefined
  >();
  useEffect(() => {
    setSelectedTab(undefined);
  }, [urlSection]);
  const activeTab: SubscriptionSection = selectedTab ?? urlSection;
  const setActiveTab = useCallback(
    (next: SubscriptionSection) => {
      setSelectedTab(next);
      const params = new URLSearchParams(searchParams.toString());
      if (next === "overview") {
        params.delete("section");
      } else {
        params.set("section", next);
      }
      const query = params.toString();
      router.replace(query ? `/panel/subscription?${query}` : "/panel/subscription", {
        scroll: false,
      });
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("xconnect:subscription-section-change"));
      }
    },
    [router, searchParams],
  );
  const [submitting, setSubmitting] = useState<string | null>(null);
  const [resumingId, setResumingId] = useState<string | null>(null);
  const [refreshNonce, setRefreshNonce] = useState(0);
  const [portalLoading, setPortalLoading] = useState(false);
  const [refundSubmitting, setRefundSubmitting] = useState(false);
  const { data: refundReview, mutate: refreshRefundReview } = useSWR(
    "subscription-refund-review",
    getRefundReview,
    { refreshInterval: 10000 },
  );
  const { mutate: refreshCachedData } = useSWRConfig();
  const revalidateSubscriptionViews = useCallback(async () => {
    await mutate();
    setRefreshNonce((n) => n + 1);
    await refreshCachedData((key) => {
      if (isAccountNodeCacheKey(key, user?.id, user?.proxyUuid)) return true;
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
  }, [mutate, refreshCachedData, user?.id, user?.proxyUuid]);
  const previousRefundStatus = useRef<string | undefined>(undefined);
  const triggerSubscriptionCacheRefresh = useCallback(async () => {
    await fetch("/api/auth/subscriptions/refresh", {
      method: "POST",
      cache: "no-store",
    }).catch(() => undefined);
    await revalidateSubscriptionViews();
  }, [revalidateSubscriptionViews]);
  const handledCheckoutSuccess = useRef(false);
  const checkoutStatus = searchParams.get("checkout");
  useEffect(() => {
    if (checkoutStatus !== "success") {
      handledCheckoutSuccess.current = false;
      return;
    }
    if (handledCheckoutSuccess.current) return;
    handledCheckoutSuccess.current = true;
    void triggerSubscriptionCacheRefresh();
    const timer = window.setTimeout(() => {
      void triggerSubscriptionCacheRefresh();
    }, 3000);
    return () => {
      window.clearTimeout(timer);
    };
  }, [checkoutStatus, triggerSubscriptionCacheRefresh]);
  useEffect(() => {
    const status = refundReview?.status;
    if (!status || previousRefundStatus.current === status) return;
    previousRefundStatus.current = status;
    if (status !== "refunded" && status !== "partially_completed") return;
    // Revalidate every mounted account view after confirmed refund settlement.
    // Presentation remains unchanged; all consumers reload authoritative data.
    void revalidateSubscriptionViews();
  }, [refundReview?.status, revalidateSubscriptionViews]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const activeStripeRecord = useMemo(
    () =>
      records.find(
        (record) =>
          record.provider?.toLowerCase() === "stripe" &&
          (record.kind ?? "subscription") === "subscription" &&
          ["active", "trialing"].includes(record.status.toLowerCase()),
      ),
    [records],
  );
  const cancelingStripeRecord = useMemo(
    () =>
      records.find(
        (record) =>
          record.provider?.toLowerCase() === "stripe" &&
          (record.kind ?? "subscription") === "subscription" &&
          record.status.toLowerCase() === "canceling",
      ),
    [records],
  );
  const eligibleRefundRecords = useMemo(
    () =>
      records.filter(
        (record) =>
          record.provider?.toLowerCase() === "stripe" &&
          (record.kind ?? "subscription") === "subscription" &&
          ["active", "canceling"].includes(record.status.toLowerCase()),
      ),
    [records],
  );
  const activeStoreRecord = useMemo(
    () =>
      records.find(
        (record) =>
          getStoreSubscriptionProvider(record.provider) !== null &&
          (record.kind ?? "subscription") === "subscription" &&
          isActiveSubscriptionRecord(record),
      ),
    [records],
  );
  const activeStoreProvider = getStoreSubscriptionProvider(
    activeStoreRecord?.provider,
  );
  const hasStripeRecords = useMemo(
    () => records.some((record) => record.provider?.toLowerCase() === "stripe"),
    [records],
  );
  const hasLiveStripeSubscription = Boolean(
    activeStripeRecord || cancelingStripeRecord,
  );

  const handleCancel = useCallback(
    async (externalId: string) => {
      if (!externalId) return;
      setSubmitting(externalId);
      setError(null);
      setNotice(null);
      try {
        const response = await fetch("/api/auth/subscriptions/cancel", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ externalId }),
        });
        if (!response.ok) {
          const payload = await response.json().catch(() => ({}));
          setError(
            payload?.error === "email_not_verified"
              ? zh
                ? "请先完成邮箱验证后再发起支付或订阅"
                : "Please verify your email address before purchasing or managing a subscription"
              : (payload?.message as string) || copy.cancelError,
          );
          return;
        }
        await revalidateSubscriptionViews();
        setNotice(
          zh
            ? "已安排在当前周期结束后取消订阅；到期前可随时点击「重启开启订阅」恢复自动续费。"
            : "Cancellation scheduled at period end. You can resume automatic renewal anytime before the period ends.",
        );
      } catch (err) {
        console.warn("Failed to cancel subscription", err);
        setError(copy.cancelRequestError);
      } finally {
        setSubmitting(null);
      }
    },
    [
      copy.cancelError,
      copy.cancelRequestError,
      revalidateSubscriptionViews,
      zh,
    ],
  );

  const handleResume = useCallback(
    async (externalId: string) => {
      if (!externalId) return;
      setResumingId(externalId);
      setError(null);
      setNotice(null);
      try {
        const response = await fetch("/api/auth/subscriptions/resume", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ externalId }),
        });
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) {
          if (payload?.error === "subscription_already_ended") {
            await revalidateSubscriptionViews();
            setActiveTab("overview");
            setNotice(
              zh
                ? "该订阅周期已结束，请在下方选择套餐重新开启订阅。"
                : "This subscription has already ended. Choose a plan below to start a new subscription.",
            );
            return;
          }
          if (payload?.error === "refund_review_pending") {
            setError(
              zh
                ? "当前存在待处理的退款审核，暂不可重启该订阅。"
                : "Cannot resume this subscription while a refund review is pending.",
            );
            return;
          }
          if (payload?.error === "email_not_verified") {
            setError(
              zh
                ? "请先完成邮箱验证后再发起支付或订阅"
                : "Please verify your email address before purchasing or managing a subscription",
            );
            return;
          }
          setError(
            (payload?.message as string) ||
              (zh
                ? "重启订阅失败，请稍后重试。"
                : "Could not resume subscription. Please try again."),
          );
          return;
        }
        await triggerSubscriptionCacheRefresh();
        setNotice(
          zh
            ? "已重启开启订阅，当前周期结束后将继续自动续费。"
            : "Subscription resumed. Automatic renewal is active again.",
        );
      } catch (err) {
        console.warn("Failed to resume subscription", err);
        setError(
          zh
            ? "重启订阅请求失败，请检查网络后重试。"
            : "Failed to send resume request. Please try again.",
        );
      } finally {
        setResumingId(null);
      }
    },
    [revalidateSubscriptionViews, setActiveTab, triggerSubscriptionCacheRefresh, zh],
  );

  const handleOpenPortal = useCallback(async () => {
    setPortalLoading(true);
    setError(null);
    try {
      await openStripePortal({ returnPath: "/panel/subscription" });
    } catch (err) {
      console.warn("Failed to open Stripe portal", err);
      setError(
        isEmailNotVerifiedError(err)
          ? zh
            ? "请先完成邮箱验证后再发起支付或订阅"
            : "Please verify your email address before purchasing or managing a subscription"
          : copy.portalError,
      );
    } finally {
      setPortalLoading(false);
    }
  }, [copy.portalError, zh]);

  const handleRefundRequest = useCallback(async () => {
    if (eligibleRefundRecords.length !== 1) {
      setError(
        zh
          ? "无法确定待审核订阅，请联系支持核查。"
          : "The subscription needs verification. Contact support.",
      );
      return;
    }
    if (!window.confirm(billingPolicy[zh ? "zh" : "en"].refundSummary)) return;
    setRefundSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      await requestRefundReview(eligibleRefundRecords[0].externalId);
      await refreshRefundReview();
      setRefreshNonce((n) => n + 1);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      if (isEmailNotVerifiedError(err)) {
        setError(
          zh
            ? "请先完成邮箱验证后再发起支付或订阅"
            : "Please verify your email address before purchasing or managing a subscription",
        );
      } else if (
        msg.includes("72-hour") ||
        msg.includes("refund_window_expired")
      ) {
        setError(
          zh
            ? "首次订阅成功付款已超过 72 小时退款申请窗口，按退款规则暂不可申请退款。"
            : "The first successful payment is outside the 72-hour refund application window.",
        );
      } else if (
        msg.includes("subscription_operation_pending") ||
        msg.includes("Wait for the current")
      ) {
        setError(
          zh
            ? "当前有正在进行的订阅操作，请稍候刷新后再申请退款。"
            : "Wait for the current subscription operation to finish, then try again.",
        );
      } else if (msg.includes("mfa_required") || msg.includes("MFA")) {
        setError(
          zh
            ? "申请退款前请先完成 MFA 绑定。"
            : "MFA is required before requesting a refund.",
        );
      } else {
        setError(
          zh
            ? "无法确认申请状态，请刷新核查，不要重复付款。"
            : "Unable to confirm the request. Refresh to check its status; do not pay again.",
        );
      }
    } finally {
      setRefundSubmitting(false);
    }
  }, [eligibleRefundRecords, refreshRefundReview, zh]);

  const refundStatusText =
    refundReview?.status && refundReview.status !== "none"
      ? {
          pending_review: zh ? "待审核" : "Pending review",
          needs_investigation: zh ? "待核查" : "Needs investigation",
          rejected: zh ? "已拒绝" : "Rejected",
          executing: zh ? "退款中" : "Refund in progress",
          partially_completed: zh ? "部分完成" : "Partially completed",
          refunded: zh ? "已退款" : "Refunded",
        }[refundReview.status]
      : null;

  const needsSubscription =
    usageSummary?.networkAccessState === "paused" &&
    usageSummary.networkAccessReason === "subscription_required";
  const expired = subscriptionExpired(records, usageSummary);
  const PlanCard = mobile ? "section" : XdsCard;
  const PlanBody = mobile ? "div" : XdsCardBody;
  const RefundSection = mobile ? "details" : "div";

  if (isReadOnlyRole) {
    return (
      <div className="xds" style={{ background: "transparent" }}>
        <div className="xds-stack">
          <header className="xds-page-head">
            <h1 className="xds-page-title">
              {zh ? "订阅与配额" : "Subscription and quota"}
            </h1>
            <p className="xds-page-sub">
              {zh
                ? "Demo 体验账号为只读模式，无需订阅或付费。你可以继续浏览控制台并体验核心功能。"
                : "Demo accounts are read-only — no subscription or payment needed. Keep exploring the console."}
            </p>
          </header>
          <XdsCard>
            <XdsCardBody>
              <XdsEmpty
                icon={<CreditCard className="h-9 w-9" />}
                title={
                  zh ? "只读账号无计费" : "No billing on read-only accounts"
                }
                description={
                  zh
                    ? "想要真实配额与节点，请注册一个标准账户。"
                    : "Register a standard account for real quota and nodes."
                }
                action={
                  <BoundaryLink
                    href="/register"
                    className="xds-btn xds-btn-primary xds-btn-sm"
                  >
                    {zh ? "创建标准账户" : "Create an account"}
                  </BoundaryLink>
                }
              />
            </XdsCardBody>
          </XdsCard>
        </div>
      </div>
    );
  }

  return (
    <div className="xds" style={{ background: "transparent" }}>
      <div className="xds-stack">
        <header className="xds-page-head">
          <h1 className="xds-page-title">
            {mobile
              ? zh
                ? "选择套餐"
                : "Choose a plan"
              : zh
                ? "订阅与配额"
                : "Subscription and quota"}
          </h1>
          <p className={mobile && !isReadOnlyRole ? "hidden" : "xds-page-sub"}>
            {zh
              ? "套餐、用量、余额和账单分录均来自现有订阅与 accounts.svc.plus 接口。网页端订阅经 Stripe 结算；App Store / Google Play 订阅由对应应用商店管理。"
              : "Plans, usage, balance and ledger all come from the existing subscription and accounts.svc.plus APIs. Web subscriptions settle through Stripe; App Store / Google Play subscriptions are managed in their respective stores."}
          </p>
        </header>

        {mobile && activeTab === "overview" && usageSummary && (
          <section className="rounded-2xl border border-surface-border bg-surface p-4 shadow-sm">
            <div className="flex items-center justify-between gap-3">
              <span className="min-w-0 truncate text-sm">
                {user?.email || (zh ? "订阅账号" : "Account")}
              </span>
              <button
                type="button"
                onClick={() => void revalidateSubscriptionViews()}
                className="min-h-11 shrink-0 px-2 text-sm text-primary"
              >
                {zh ? "刷新" : "Refresh"}
              </button>
            </div>
            <div className="rounded-xl bg-surface-muted p-3">
              <strong
                className={
                  usageSummary.networkAccessState === "paused"
                    ? "text-orange-700 dark:text-orange-300"
                    : "text-heading"
                }
              >
                {expired
                  ? zh
                    ? "订阅已到期"
                    : "Subscription expired"
                  : networkAccessLabel(
                      usageSummary.networkAccessState,
                      usageSummary.networkAccessReason,
                      zh,
                    )}
              </strong>
              {needsSubscription && (
                <p className="mt-1 text-sm text-text-muted">
                  {zh
                    ? "选择下方套餐并确认费用，付款生效后即可恢复流量。"
                    : "Choose a plan and review the amount below. Traffic resumes once payment takes effect."}
                </p>
              )}
            </div>
          </section>
        )}
        {!mobile && activeTab === "plans" ? <NetworkTeamsPanel /> : null}

        <PaymentMfaNotice />

        {error ? (
          <XdsAlert tone="danger" icon={<Info className="h-4 w-4" />}>
            {error}
          </XdsAlert>
        ) : null}

        {notice ? (
          <XdsAlert tone="info" icon={<Info className="h-4 w-4" />}>
            {notice}
          </XdsAlert>
        ) : null}

        {!mobile && activeTab === "overview" && (usageSummary || data) ? (
          <SubscriptionStatusCard
            records={records}
            usageSummary={usageSummary}
            zh={zh}
            onResume={(externalId) => void handleResume(externalId)}
            resuming={Boolean(resumingId)}
            mfaReady={mfaReady}
          />
        ) : null}

        {/* ── Tabs ── */}
        <div
          className={
            mobile
              ? "xds-tabs flex-wrap"
              : "xds-tabs flex-nowrap overflow-x-auto"
          }
        >
          {(mobile
            ? ([
                {
                  key: "overview",
                  label: zh ? "套餐" : "Plans",
                },
                { key: "usage", label: zh ? "用量明细" : "Usage detail" },
                { key: "records", label: zh ? "订阅记录" : "Records" },
              ] as const)
            : ([
                { key: "overview", label: zh ? "我的订阅" : "My subscription" },
                { key: "plans", label: zh ? "选择套餐" : "Choose a plan" },
                { key: "usage", label: zh ? "用量明细" : "Usage detail" },
                { key: "records", label: zh ? "订阅记录" : "Records" },
                {
                  key: "manage",
                  label: zh ? "退款与取消" : "Refunds & cancel",
                },
              ] as const)
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              className={`xds-tab shrink-0 whitespace-nowrap${activeTab === tab.key ? " xds-is-active" : ""}`}
              aria-pressed={activeTab === tab.key}
              onClick={() => setActiveTab(tab.key)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* ── 概览：4 张数据卡 ── */}
        {activeTab === "overview" ? (
          <>
            <section
              hidden={mobile}
              className={mobile ? "hidden" : "xds-grid xds-g-4"}
              style={{ gap: 12, alignItems: "start" }}
            >
              <XdsStat
                label={zh ? "权威用量" : "Authoritative usage"}
                value={bytesOrDash(usageSummary?.totalBytes)}
                aside={
                  <span
                    className="xds-tag xds-t-mono"
                    style={{ fontSize: "var(--fs-eyebrow)" }}
                  >
                    {usageSummary?.sourceOfTruth || DASH}
                  </span>
                }
                meta={
                  zh
                    ? "由 accounts.svc.plus 汇总，不以本地客户端计数为准"
                    : "Aggregated by accounts.svc.plus, not the local client"
                }
              />

              <XdsStat
                label={zh ? "月度配额" : "Monthly quota"}
                value={
                  usageSummary?.currentPlan?.unlimited &&
                  usageSummary.currentPlan.assigned
                    ? "∞"
                    : usageSummary?.planAssignmentStatus !== "assigned"
                      ? DASH
                      : typeof usageSummary?.usagePercent === "number"
                        ? Math.min(
                            100,
                            Math.max(0, usageSummary.usagePercent),
                          ).toFixed(1)
                        : DASH
                }
                unit={
                  usageSummary?.planAssignmentStatus === "assigned" &&
                  !usageSummary.currentPlan?.unlimited &&
                  typeof usageSummary?.usagePercent === "number"
                    ? "%"
                    : undefined
                }
                meta={
                  usageSummary?.planAssignmentStatus === "assigned"
                    ? typeof usageSummary.highSpeedQuotaBytes === "number" &&
                      usageSummary.highSpeedQuotaBytes > 0 &&
                      !usageSummary.currentPlan?.unlimited
                      ? `${zh ? "高速" : "High-speed"} ${bytesOrDash(usageSummary.highSpeedUsedBytes)} / ${bytesOrDash(usageSummary.highSpeedQuotaBytes)} · VPS ${bytesOrDash(usageSummary.vpsUsedBytes ?? usageSummary.usedBytes)} / ${bytesOrDash(usageSummary.vpsQuotaBytes ?? usageSummary.currentPlan?.maxTrafficBytes ?? usageSummary.includedQuotaBytes)} · ${zh ? "本期重置" : "resets"} ${formatDate(usageSummary.periodEnd)}`
                      : `${zh ? "已用" : "Used"} ${bytesOrDash(usageSummary?.usedBytes)} / ${usageSummary.currentPlan?.unlimited ? (zh ? "无限制" : "Unlimited") : bytesOrDash(usageSummary?.currentPlan?.maxTrafficBytes ?? usageSummary?.includedQuotaBytes)} · ${zh ? "本期重置" : "resets"} ${formatDate(usageSummary?.periodEnd)}`
                    : `${zh ? "未分配" : "Unassigned"} · ${usageSummary?.defaultPlan?.displayName || "default"} ${zh ? "默认额度参考" : "default quota reference"} ${bytesOrDash(usageSummary?.defaultPlan?.maxTrafficBytes)}`
                }
              >
                {usageSummary?.planAssignmentStatus === "assigned" &&
                !usageSummary.currentPlan?.unlimited &&
                typeof usageSummary.highSpeedQuotaBytes === "number" &&
                usageSummary.highSpeedQuotaBytes > 0 ? (
                  <>
                    <XdsMeter
                      percent={usageSummary.highSpeedUsagePercent}
                      label={`${zh ? "高速流量 (Pro-EC2-Pool)" : "High-speed quota (Pro-EC2-Pool)"} · ${bytesOrDash(usageSummary.highSpeedUsedBytes)} / ${bytesOrDash(usageSummary.highSpeedQuotaBytes)}`}
                      className="xds-mt-12"
                    />
                    <XdsMeter
                      percent={
                        usageSummary.vpsUsagePercent ??
                        usageSummary.usagePercent
                      }
                      label={`${zh ? "VPS 流量 (Media-Pool)" : "VPS quota (Media-Pool)"} · ${bytesOrDash(usageSummary.vpsUsedBytes ?? usageSummary.usedBytes)} / ${bytesOrDash(usageSummary.vpsQuotaBytes ?? usageSummary.currentPlan?.maxTrafficBytes ?? usageSummary.includedQuotaBytes)}`}
                      className="xds-mt-12"
                    />
                  </>
                ) : (
                  <XdsMeter
                    percent={
                      usageSummary?.planAssignmentStatus === "assigned" &&
                      !usageSummary.currentPlan?.unlimited
                        ? usageSummary?.usagePercent
                        : undefined
                    }
                    label={zh ? "月度配额" : "Monthly quota"}
                    className="xds-mt-12"
                  />
                )}
              </XdsStat>

              <XdsStat
                label={zh ? "账户余额" : "Balance"}
                value={
                  typeof usageSummary?.currentBalance === "number"
                    ? `¥${usageSummary.currentBalance.toFixed(2)}`
                    : DASH
                }
                meta={`${zh ? "美元余额" : "USD wallet"} ${typeof usageSummary?.currentBalanceUsd === "number" ? `$${usageSummary.currentBalanceUsd.toFixed(2)}` : DASH} · ${zh ? "套餐" : "Plan"} ${usageSummary?.currentPlan?.displayName || billingSummary?.currentPlan?.displayName || usageSummary?.defaultPlan?.displayName || "default"} · ${zh ? "最大流量" : "Max"} ${usageSummary?.currentPlan?.unlimited ? (zh ? "无限制" : "Unlimited") : bytesOrDash(usageSummary?.currentPlan?.maxTrafficBytes ?? usageSummary?.defaultPlan?.maxTrafficBytes)} · ${zh ? "规则" : "rules"} ${usageSummary?.billingProfile?.pricingRuleVersion || DASH}`}
              />

              <XdsStat
                label={zh ? "策略 / 同步" : "Policy / sync"}
                value={<XdsBadge tone={sync.tone}>{sync.label}</XdsBadge>}
                meta={`${usageSummary?.networkAccessReason === "quota_exhausted" || usageSummary?.networkAccessReason === "trial_exhausted" || usageSummary?.networkAccessReason === "subscription_required" ? (zh ? "订阅激活后可恢复访问 · " : "Subscribe to restore access · ") : ""}${zh ? "统计延迟" : "Sync delay"} ${sync.delayLabel} · ${zh ? "策略组" : "groups"} ${sync.groupsLabel}`}
              />
            </section>
          </>
        ) : null}

        {/* ── 套餐选择（桌面端独立 section=plans，移动端随 overview 展示） ── */}
        {(mobile ? activeTab === "overview" : activeTab === "plans") ? (
          <PlanCard id={mobile ? "renewal" : undefined}>
              {!mobile ? (
                <XdsCardHead
                  title={zh ? "选择套餐" : "Choose a plan"}
                  description={
                    billingPolicy[zh ? "zh" : "en"].planSelectionDescription
                  }
                />
              ) : null}
              <PlanBody>
                <BillingOptionsPanel
                  accountId={user?.id}
                  proxyUuid={user?.proxyUuid}
                  mobile={mobile}
                  initialPlanId={
                    mobile ? (searchParams.get("plan") ?? undefined) : undefined
                  }
                  currentPlanId={
                    usageSummary?.currentPlan?.assigned
                      ? usageSummary.currentPlan.planId
                      : undefined
                  }
                  activeStoreProvider={activeStoreProvider}
                  cancelingExternalId={cancelingStripeRecord?.externalId}
                  cancelingExpiresAt={
                    typeof cancelingStripeRecord?.meta?.expiresAt === "string"
                      ? cancelingStripeRecord.meta.expiresAt
                      : undefined
                  }
                  onResumeSubscription={handleResume}
                  resuming={Boolean(resumingId)}
                  mfaReady={mfaReady}
                  refreshNonce={refreshNonce}
                />
                {records.some(
                  (record) =>
                    record.provider === "stripe" &&
                    record.kind === "subscription" &&
                    record.status === "active",
                ) && (
                  <RenewalPlanChange
                    onApplied={triggerSubscriptionCacheRefresh}
                  />
                )}
                <XdsAlert
                  tone="info"
                  icon={<Info className="h-4 w-4" />}
                  title={zh ? "支付如何进行" : "How payment works"}
                  className="xds-mt-20"
                >
                  {billingPolicy[zh ? "zh" : "en"].purchaseHelp}
                </XdsAlert>
              </PlanBody>
            </PlanCard>
        ) : null}

        {/* ── 用量明细：计费分录 ── */}
        {activeTab === "usage" ? (
          <XdsCard>
            <XdsCardHead
              title={zh ? "计费分录" : "Billing ledger"}
              description={`${copy.recentLedgerDescription} · ${copy.source}: ${billingSummary?.sourceOfTruth || DASH}`}
            />
            {billingSummary?.ledger?.length ? (
              <div className="xds-scroll-x">
                <table className="xds-table">
                  <thead>
                    <tr>
                      <th>{zh ? "类型" : "Type"}</th>
                      <th>{zh ? "计费周期" : "Period"}</th>
                      <th>{zh ? "规则版本" : "Rule version"}</th>
                      <th style={{ textAlign: "right" }}>
                        {zh ? "计费流量" : "Rated"}
                      </th>
                      <th style={{ textAlign: "right" }}>
                        {zh ? "金额" : "Amount"}
                      </th>
                      <th style={{ textAlign: "right" }}>
                        {zh ? "结余" : "Balance"}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {billingSummary.ledger.map((entry) => (
                      <tr key={entry.id}>
                        <td style={{ fontWeight: 500 }}>{entry.entryType}</td>
                        <td className="xds-subtle">
                          {formatDate(entry.bucketStart)}
                        </td>
                        <td className="xds-t-mono xds-subtle">
                          {entry.pricingRuleVersion || DASH}
                        </td>
                        <td className="xds-num">
                          {bytesOrDash(entry.ratedBytes)}
                        </td>
                        <td className="xds-num">
                          {typeof entry.amountDelta === "number"
                            ? `${entry.currency === "USD" ? "$" : "¥"}${entry.amountDelta.toFixed(2)}`
                            : DASH}
                        </td>
                        <td className="xds-num">
                          {typeof entry.balanceAfter === "number"
                            ? `${entry.currency === "USD" ? "$" : "¥"}${entry.balanceAfter.toFixed(2)}`
                            : DASH}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <XdsCardBody>
                <XdsEmpty
                  icon={<FileText className="h-9 w-9" />}
                  title={zh ? "暂无计费分录" : "No ledger entries yet"}
                  description={
                    zh
                      ? "产生用量后，按周期结算的分录会在这里列出，可用于对账。"
                      : "Once usage accrues, per-period entries appear here for reconciliation."
                  }
                  action={
                    <BoundaryLink
                      href="/panel/account"
                      className="xds-btn xds-btn-secondary xds-btn-sm"
                    >
                      {zh ? "去建立连接" : "Set up a connection"}
                    </BoundaryLink>
                  }
                />
              </XdsCardBody>
            )}
          </XdsCard>
        ) : null}

        {/* ── 订阅记录 ── */}
        {activeTab === "records" ? (
          <XdsCard>
            <XdsCardHead
              title={zh ? "订阅记录" : "Subscription records"}
              description={
                zh
                  ? "购买记录与订阅分录，状态由回调、webhook 与应用商店通知同步。"
                  : "Purchases and subscription entries, synced by callback, webhook, and store notifications."
              }
              actions={
                records.length === 0 || hasStripeRecords ? (
                  <XdsButton
                    size="sm"
                    onClick={handleOpenPortal}
                    disabled={portalLoading}
                  >
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    {portalLoading ? copy.openingBilling : copy.manageBilling}
                  </XdsButton>
                ) : activeStoreProvider ? (
                  <XdsBadge tone="info">
                    {storeProviderLabel(activeStoreProvider, zh)}
                  </XdsBadge>
                ) : undefined
              }
            />

            {isLoading ? (
              <XdsCardBody>
                <p className="xds-t-caption">{copy.loading}</p>
              </XdsCardBody>
            ) : records.length === 0 ? (
              <XdsCardBody>
                <XdsEmpty
                  icon={<FileText className="h-9 w-9" />}
                  title={zh ? "暂无订阅记录" : "No subscriptions yet"}
                  description={
                    zh
                      ? "完成首次购买后，账单与发票会在这里按周期列出，并可申请退款。"
                      : "After the first purchase, invoices are listed per period here and refunds can be requested."
                  }
                  action={
                    <XdsButton
                      size="sm"
                      onClick={() => setActiveTab("overview")}
                    >
                      {zh ? "查看套餐" : "See plans"}
                    </XdsButton>
                  }
                />
              </XdsCardBody>
            ) : (
              <div className="xds-scroll-x">
                <table className="xds-table">
                  <thead>
                    <tr>
                      <th>{zh ? "渠道 / 类型" : "Provider / kind"}</th>
                      <th>{zh ? "套餐" : "Plan"}</th>
                      <th>{zh ? "外部 ID" : "External ID"}</th>
                      <th>{zh ? "创建" : "Created"}</th>
                      <th>{zh ? "状态" : "Status"}</th>
                      <th style={{ width: "1%" }} />
                    </tr>
                  </thead>
                  <tbody>
                    {records.map((record) => {
                      const storeProvider = getStoreSubscriptionProvider(
                        record.provider,
                      );
                      const isStripeSubscription =
                        record.provider?.toLowerCase() === "stripe" &&
                        (record.kind ?? "subscription") === "subscription";
                      const normalizedStatus = record.status.toLowerCase();
                      const canCancel =
                        isStripeSubscription &&
                        (normalizedStatus === "active" ||
                          normalizedStatus === "trialing");
                      const canResume =
                        isStripeSubscription &&
                        normalizedStatus === "canceling";
                      const canResubscribe =
                        isStripeSubscription &&
                        !hasLiveStripeSubscription &&
                        [
                          "cancelled",
                          "canceled",
                          "refunded",
                          "expired",
                        ].includes(normalizedStatus);
                      const isActiveStoreRecord =
                        storeProvider !== null &&
                        isActiveSubscriptionRecord(record);
                      return (
                        <tr key={record.id}>
                          <td>
                            <div
                              className="flex flex-wrap items-center gap-1.5"
                              style={{ fontWeight: 500 }}
                            >
                              <span>
                                {storeProvider
                                  ? storeProviderShortLabel(storeProvider)
                                  : record.provider}
                              </span>
                              {storeProvider ? (
                                <XdsBadge tone="info">
                                  {zh ? "商店管理" : "Store"}
                                </XdsBadge>
                              ) : null}
                            </div>
                            <div className="xds-t-caption">
                              {record.kind ?? "subscription"}
                              {record.paymentMethod
                                ? ` · ${record.paymentMethod}`
                                : ""}
                            </div>
                          </td>
                          <td>{record.planId || DASH}</td>
                          <td
                            className="xds-t-mono xds-subtle"
                            style={{ wordBreak: "break-all", maxWidth: 220 }}
                          >
                            {record.externalId}
                          </td>
                          <td className="xds-subtle">
                            {formatDate(record.createdAt)}
                          </td>
                          <td>
                            <XdsBadge tone={statusTone(record.status)}>
                              {record.status}
                            </XdsBadge>
                          </td>
                          <td style={{ textAlign: "right" }}>
                            {canResume ? (
                              <XdsButton
                                variant="primary"
                                size="sm"
                                onClick={() =>
                                  void handleResume(record.externalId)
                                }
                                disabled={
                                  !mfaReady || resumingId === record.externalId
                                }
                              >
                                {resumingId === record.externalId
                                  ? zh
                                    ? "重启中…"
                                    : "Resuming…"
                                  : zh
                                    ? "重启开启订阅"
                                    : "Resume"}
                              </XdsButton>
                            ) : canCancel ? (
                              <XdsButton
                                variant="ghost"
                                size="sm"
                                onClick={() =>
                                  void handleCancel(record.externalId)
                                }
                                disabled={
                                  !mfaReady || submitting === record.externalId
                                }
                              >
                                {submitting === record.externalId
                                  ? copy.processing
                                  : copy.stop}
                              </XdsButton>
                            ) : canResubscribe ? (
                              <XdsButton
                                variant="secondary"
                                size="sm"
                                onClick={() => setActiveTab("overview")}
                              >
                                {zh ? "重新订阅" : "Resubscribe"}
                              </XdsButton>
                            ) : isActiveStoreRecord ? (
                              <XdsButton variant="ghost" size="sm" disabled>
                                {zh ? "前往商店管理" : "Manage in store"}
                              </XdsButton>
                            ) : (
                              <XdsButton variant="ghost" size="sm" disabled>
                                {copy.historical}
                              </XdsButton>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            <XdsCardFoot>
              <div className="xds-row-between">
                <span className="xds-t-caption">
                  {zh
                    ? `共 ${records.length} 条`
                    : `${records.length} record(s)`}
                </span>
                <BoundaryLink
                  href="/docs"
                  className="xds-link-arrow xds-t-caption"
                >
                  {zh ? "计费与退款说明" : "Billing and refund policy"}
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </BoundaryLink>
              </div>
            </XdsCardFoot>
          </XdsCard>
        ) : null}

        {/* ── 退款与取消：破坏性操作必须解释后果（桌面端独立 section=manage） ── */}
        {mobile || activeTab === "manage" ? (
        <RefundSection
          className={
            mobile
              ? "rounded-xl border border-[color:var(--color-surface-border)]"
              : "contents"
          }
        >
          {mobile ? (
            <summary className="min-h-12 cursor-pointer p-3">
              {zh ? "退款与取消订阅" : "Refunds and cancellation"}
            </summary>
          ) : null}
          <XdsCard className="xds-danger-zone">
            <XdsCardHead
              title={
                <span style={{ color: "var(--danger)" }}>
                  {zh ? "退款与取消订阅" : "Refunds and cancellation"}
                </span>
              }
              description={
                <span style={{ color: "var(--danger)", opacity: 0.85 }}>
                  {zh
                    ? "变更订阅和申请退款前需要完成 MFA 验证。到期取消前可随时重启续费；退款按 72 小时规则审核执行。"
                    : "MFA is required before changing a subscription or requesting a refund. Scheduled cancellations can be resumed before period end; refunds follow the 72-hour review policy."}
                </span>
              }
            />
            <XdsCardBody>
              {activeStoreProvider && !hasLiveStripeSubscription ? (
                <div className="xds-sec-row">
                  <div style={{ maxWidth: "64ch" }}>
                    <div className="xds-t-body-sm" style={{ fontWeight: 500 }}>
                      {storeProviderLabel(activeStoreProvider, zh)}
                    </div>
                    <p className="xds-t-caption" style={{ marginTop: 3 }}>
                      {storeProviderManageHint(activeStoreProvider, zh)}
                    </p>
                  </div>
                  <XdsBadge tone="info">
                    {storeProviderShortLabel(activeStoreProvider)}
                  </XdsBadge>
                </div>
              ) : (
                <>
                  {activeStoreProvider ? (
                    <XdsAlert
                      tone="warning"
                      icon={<Info className="h-4 w-4" />}
                      title={storeProviderLabel(activeStoreProvider, zh)}
                      className="mb-4"
                    >
                      {storeProviderManageHint(activeStoreProvider, zh)}
                    </XdsAlert>
                  ) : null}
                  <div className="xds-sec-row">
                    <div style={{ maxWidth: "64ch" }}>
                      <div className="xds-t-body-sm" style={{ fontWeight: 500 }}>
                        {zh ? "申请退款" : "Request a refund"}
                      </div>
                      <p className="xds-t-caption" style={{ marginTop: 3 }}>
                        {billingPolicy[zh ? "zh" : "en"].refundSummary}
                      </p>
                      {refundStatusText && (
                        <p role="status" className="xds-t-caption">
                          {refundStatusText}
                        </p>
                      )}
                    </div>
                    <XdsButton
                      onClick={handleRefundRequest}
                      disabled={
                        !mfaReady ||
                        refundSubmitting ||
                        !refundReview ||
                        refundReview.status !== "none" ||
                        eligibleRefundRecords.length !== 1
                      }
                      style={{ flex: "none" }}
                    >
                      {refundSubmitting
                        ? zh
                          ? "提交中…"
                          : "Submitting…"
                        : refundStatusText || (zh ? "申请退款" : "Request refund")}
                    </XdsButton>
                  </div>
                  <div className="xds-sec-row">
                    <div style={{ maxWidth: "64ch" }}>
                      <div className="xds-t-body-sm" style={{ fontWeight: 500 }}>
                        {cancelingStripeRecord
                          ? zh
                            ? "重启开启订阅"
                            : "Resume subscription"
                          : zh
                            ? "取消订阅"
                            : "Cancel subscription"}
                      </div>
                      <p className="xds-t-caption" style={{ marginTop: 3 }}>
                        {cancelingStripeRecord
                          ? zh
                            ? "当前订阅已安排在周期结束后取消。点击右侧按钮可立即恢复自动续费，不会重复扣费。"
                            : "Your subscription is scheduled to cancel at period end. Resume automatic renewal now without being charged again."
                          : zh
                            ? "当前周期结束前服务保持可用，到期前可随时重启开启订阅；周期结束后进入暂停流量模式（控制台仍可正常登录），重新选择套餐即可开启流量。"
                            : "Service stays available until the period ends and can be resumed anytime before expiry; afterward traffic pauses (console login stays active) until a paid subscription reactivates access."}
                      </p>
                    </div>
                    {cancelingStripeRecord ? (
                      <XdsButton
                        variant="primary"
                        onClick={() =>
                          void handleResume(cancelingStripeRecord.externalId)
                        }
                        disabled={
                          !mfaReady ||
                          resumingId === cancelingStripeRecord.externalId
                        }
                        style={{ flex: "none" }}
                      >
                        {resumingId === cancelingStripeRecord.externalId
                          ? zh
                            ? "重启中…"
                            : "Resuming…"
                          : zh
                            ? "重启开启订阅"
                            : "Resume subscription"}
                      </XdsButton>
                    ) : activeStripeRecord ? (
                      <XdsButton
                        variant="danger"
                        onClick={() => setActiveTab("records")}
                        disabled={!mfaReady}
                        style={{ flex: "none" }}
                      >
                        {zh ? "去订阅记录取消" : "Cancel in records"}
                      </XdsButton>
                    ) : (
                      <XdsButton
                        variant="secondary"
                        onClick={() => setActiveTab(mobile ? "overview" : "plans")}
                        style={{ flex: "none" }}
                      >
                        {zh ? "重新开启订阅" : "Start a subscription"}
                      </XdsButton>
                    )}
                  </div>
                </>
              )}
            </XdsCardBody>
          </XdsCard>
        </RefundSection>
        ) : null}
      </div>
    </div>
  );
}
