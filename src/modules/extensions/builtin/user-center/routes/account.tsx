"use client";

import { cloudHubCopy } from "@/lib/cloud-hub-copy";

import { useCallback, useMemo } from "react";
import BoundaryLink from "@/components/common/BoundaryLink";
import { usePathname, useRouter } from "next/navigation";
import useSWR from "swr";
import {
  Activity,
  ArrowRight,
  BookOpen,
  Check,
  Copy,
  ExternalLink,
  Globe,
  Network,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";

import CheckoutStatusBanner from "@/components/billing/CheckoutStatusBanner";
import { getSubscriptionPurchase } from "@/components/billing/stripe-client";
import { useXConnectMobile } from "@/lib/use-xconnect-mobile";
import { XCONNECT_DOWNLOAD, XCONNECT_ORIGIN } from "@/lib/xconnect-site";
import { formatBytes } from "@lib/format";
import { isUserCenterFeatureEnabled } from "@lib/featureToggles";
import { useUserStore } from "@lib/userStore";
import { useLanguage } from "@i18n/LanguageProvider";
import { hasPublicUserEmail } from "@lib/publicUserIdentity";
import { resolveAccess } from "@lib/accessControl";
import { platformOperationsAccessRule } from "../../platform-operations";
import {
  XdsBadge,
  XdsButton,
  XdsCard,
  XdsCardBody,
  XdsCardHead,
} from "@/components/ui/xds";

import {
  getStoreSubscriptionProvider,
  isActiveSubscriptionRecord,
  storeProviderLabel,
  storeProviderManageHint,
  storeProviderShortLabel,
  type SubscriptionStatusRecord,
} from "../account/SubscriptionStatusCard";
import AccountUsagePolicyNotice from "../components/AccountUsagePolicyNotice";
import {
  OnboardingProgress,
  VlessConnectionCard,
} from "../components/xds/AccountPanels";
import {
  fetchAccountPolicy,
  fetchAccountUsageBuckets,
  fetchAccountUsageSummary,
} from "../lib/fetchAccountUsage";
import { accountSyncPresentation } from "../lib/accountSyncPresentation";
import { agentNodesKey } from "../lib/agent-nodes-key";
import { fetchAgentNodes } from "../lib/fetchAgentNodes";
import type { VlessNode } from "../lib/vless";

const DASH = "—";

async function fetchSubscriptionRecords(
  url: string,
): Promise<{ subscriptions?: SubscriptionStatusRecord[] }> {
  const response = await fetch(url, {
    credentials: "include",
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`subscriptions_${response.status}`);
  return (await response.json()) as {
    subscriptions?: SubscriptionStatusRecord[];
  };
}

function summarizeUsageBuckets(
  buckets: { bucketStart: string; totalBytes: number }[] | undefined,
) {
  const now = Date.now();
  const hourAgo = now - 60 * 60 * 1000;
  const dayAgo = now - 24 * 60 * 60 * 1000;
  let last1Hour = 0;
  let last24Hours = 0;
  let monthToDate = 0;
  for (const bucket of buckets ?? []) {
    const ts = new Date(bucket.bucketStart).getTime();
    if (Number.isNaN(ts)) continue;
    monthToDate += bucket.totalBytes;
    if (ts >= dayAgo) last24Hours += bucket.totalBytes;
    if (ts >= hourAgo) last1Hour += bucket.totalBytes;
  }
  return { last1Hour, last24Hours, monthToDate };
}

function formatDateShort(value: string | null | undefined, zh: boolean) {
  if (!value || !Number.isFinite(Date.parse(value))) return DASH;
  return new Date(value).toLocaleDateString(zh ? "zh-CN" : "en");
}

function formatBytesSafe(value: number | null | undefined) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? formatBytes(value)
    : DASH;
}

export default function UserCenterAccountRoute() {
  const router = useRouter();
  const pathname = usePathname();
  const mobile = useXConnectMobile() && pathname === "/panel";
  const { language } = useLanguage();
  const zh = language !== "en";

  const user = useUserStore((state) => state.user);
  const isReadOnlyRole = Boolean(user?.isReadOnly);
  const showCloudHubTopology = isUserCenterFeatureEnabled(
    "open_platform",
    "cloud_hub_topology",
  );
  const canAccessOperations = resolveAccess(
    user,
    platformOperationsAccessRule,
  ).allowed;
  // VLESS 访问凭据用 proxyUuid，不是账户身份 uuid（见 #220）
  const proxyUuid = user?.proxyUuid || null;

  const { data: usageSummary, mutate: mutateUsage } = useSWR(
    "account-usage-summary",
    fetchAccountUsageSummary,
    { refreshInterval: mobile ? 5_000 : 60_000, revalidateOnFocus: true },
  );
  const { data: accountPolicy, mutate: mutatePolicy } = useSWR(
    "account-policy",
    fetchAccountPolicy,
    { revalidateOnFocus: true },
  );
  const { data: subscriptionData, mutate: mutateSubscriptions } = useSWR(
    user ? "/api/auth/subscriptions" : null,
    fetchSubscriptionRecords,
    { refreshInterval: mobile ? 5_000 : 60_000, revalidateOnFocus: true },
  );
  const subscriptionRecords = useMemo(
    () => subscriptionData?.subscriptions ?? [],
    [subscriptionData?.subscriptions],
  );
  const activeStoreProvider = getStoreSubscriptionProvider(
    subscriptionRecords
      .filter(isActiveSubscriptionRecord)
      .find((record) => getStoreSubscriptionProvider(record.provider) !== null)
      ?.provider,
  );
  const {
    data: nodes,
    error: nodesError,
    mutate: mutateNodes,
  } = useSWR<VlessNode[]>(
    agentNodesKey(user?.id, user?.proxyUuid),
    fetchAgentNodes,
    { refreshInterval: 30_000, keepPreviousData: false },
  );

  const monthStart = useMemo(() => {
    const d = new Date();
    d.setDate(1);
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);
  const { data: usageBuckets, mutate: mutateBuckets } = useSWR(
    ["account-usage-buckets", monthStart.toISOString()],
    () => fetchAccountUsageBuckets(monthStart),
  );
  const breakdown = useMemo(
    () => summarizeUsageBuckets(usageBuckets?.buckets),
    [usageBuckets?.buckets],
  );
  const hasTraffic =
    breakdown.last1Hour + breakdown.last24Hours + breakdown.monthToDate > 0;

  const nodeList = nodesError ? [] : (nodes ?? []);
  const accessPaused =
    usageSummary?.networkAccessState === "paused" ||
    usageSummary?.networkAccessState === "blocked" ||
    usageSummary?.quotaExhausted === true;
  const credentialsReady =
    Boolean(proxyUuid) && !accessPaused && nodeList.length > 0;
  const connectionVerified = !accessPaused && nodeList.length > 0 && hasTraffic;

  const { data: purchase, error: purchaseError } = useSWR(
    mobile && user && !isReadOnlyRole ? "xconnect-purchase-status" : null,
    getSubscriptionPurchase,
    { refreshInterval: 5000 },
  );

  const showEmail = hasPublicUserEmail({
    email: user?.email,
    role: user?.role,
  });

  const handleSetupMfa = useCallback(() => {
    router.push("/panel/account?setupMfa=1");
  }, [router]);

  const handleCopyProxyUuid = useCallback(async () => {
    if (!proxyUuid) return;
    try {
      await navigator.clipboard.writeText(proxyUuid);
    } catch (err) {
      console.warn("Failed to copy proxy UUID", err);
    }
  }, [proxyUuid]);

  const handleRefresh = useCallback(() => {
    void mutateUsage();
    void mutateBuckets();
    void mutateSubscriptions();
    void mutatePolicy();
    void mutateNodes();
  }, [
    mutateBuckets,
    mutateNodes,
    mutatePolicy,
    mutateSubscriptions,
    mutateUsage,
  ]);

  const onboarding = !isReadOnlyRole ? (
    <OnboardingProgress
      zh={zh}
      mobile={mobile}
      onRefresh={handleRefresh}
      onSetupMfa={handleSetupMfa}
      connectionContent={
        <VlessConnectionCard
          accountId={user?.id}
          proxyUuid={proxyUuid}
          nodes={nodeList}
          zh={zh}
          mobile={mobile}
          onRefresh={handleRefresh}
          embedded
          accessPaused={accessPaused}
        />
      }
      state={{
        emailVerified: mobile ? Boolean(user?.emailVerified) : Boolean(user?.email),
        mfaEnabled: Boolean(user?.mfaEnabled),
        mfaPending: Boolean(user?.mfaPending),
        credentialsReady,
        connectionVerified,
      }}
    />
  ) : null;

  if (mobile) {
    const plan = usageSummary?.currentPlan;
    const remaining = usageSummary?.remainingIncludedQuota;
    const expiry = accountPolicy?.expiresAt ?? usageSummary?.periodEnd;
    const hasPaidPlan = [
      "active",
      "trialing",
      "canceling",
      "past_due",
    ].includes(purchase?.subscriptionStatus ?? "");
    const action = purchase?.pending
      ? purchase.url
        ? zh
          ? "继续支付"
          : "Continue payment"
        : zh
          ? "查看支付状态"
          : "View payment status"
      : hasPaidPlan
        ? zh
          ? "续费"
          : "Renew"
        : zh
          ? "选择套餐"
          : "Choose a plan";

    return (
      <div className="xds space-y-4">
        <h1 className="xds-page-title">
          {zh ? "我的订阅" : "My subscription"}
        </h1>
        <CheckoutStatusBanner />
        <dl className="grid grid-cols-2 gap-3 rounded-xl bg-[var(--color-primary-muted)] p-4">
          <div className="col-span-2">
            <dt>{zh ? "当前套餐" : "Current plan"}</dt>
            <dd className="font-semibold">{plan?.displayName ?? DASH}</dd>
          </div>
          <div>
            <dt>{zh ? "剩余流量" : "Remaining data"}</dt>
            <dd className="text-lg font-bold">
              {plan?.unlimited
                ? zh
                  ? "不限量"
                  : "Unlimited"
                : typeof remaining === "number"
                  ? formatBytes(remaining)
                  : DASH}
            </dd>
          </div>
          <div>
            <dt>{zh ? "到期日" : "Expires on"}</dt>
            <dd className="font-semibold">
              {expiry && Number.isFinite(Date.parse(expiry))
                ? new Date(expiry).toLocaleDateString(zh ? "zh-CN" : "en")
                : DASH}
            </dd>
          </div>
        </dl>
        {activeStoreProvider ? (
          <div className="space-y-2 rounded-xl border border-[color:var(--color-surface-border)] p-4 text-sm">
            <XdsBadge tone="success">
              {storeProviderShortLabel(activeStoreProvider)}
            </XdsBadge>
            <p className="font-medium">
              {storeProviderLabel(activeStoreProvider, zh)}
            </p>
            <p className="text-[var(--color-text-muted)]">
              {storeProviderManageHint(activeStoreProvider, zh)}
            </p>
            <BoundaryLink
              className="xds-btn xds-btn-primary flex min-h-12 w-full justify-center"
              href="/panel/subscription"
            >
              {zh ? "查看订阅详情" : "View subscription details"}
            </BoundaryLink>
          </div>
        ) : !isReadOnlyRole && purchase ? (
          <a
            className="xds-btn xds-btn-primary flex min-h-12 w-full justify-center"
            href={
              purchase.url ??
              (hasPaidPlan
                ? "/panel/subscription#renewal"
                : "/panel/subscription")
            }
          >
            {action}
          </a>
        ) : null}
        {purchaseError ? (
          <p role="status">
            {zh ? "暂时无法获取支付状态" : "Payment status unavailable"}
          </p>
        ) : null}
        <ul className="divide-y divide-[color:var(--color-surface-border)]">
          <li>
            <a
              className="flex min-h-12 items-center justify-between"
              href={`${XCONNECT_ORIGIN}/panel/subscription?view=records`}
            >
              {zh ? "订单与支付记录" : "Orders and payments"}
              <ArrowRight size={16} aria-hidden />
            </a>
          </li>
          <li>
            <a
              className="flex min-h-12 items-center justify-between"
              href={XCONNECT_DOWNLOAD}
            >
              {zh ? "下载客户端" : "Download client"}
              <ArrowRight size={16} aria-hidden />
            </a>
          </li>
        </ul>
        <AccountUsagePolicyNotice zh={zh} />
        {onboarding}
      </div>
    );
  }

  // ── Desktop Compact Overview Data ───────────────────────────────────────
  const emailDone = Boolean(user?.email);
  const mfaDone = Boolean(user?.mfaEnabled) && !Boolean(user?.mfaPending);
  const setupStep1Done = emailDone;
  const setupStep2Done = credentialsReady;
  const setupStep3Done = connectionVerified;
  const completedSteps = [setupStep1Done, setupStep2Done, setupStep3Done].filter(
    Boolean,
  ).length;
  const allReady = completedSteps === 3;

  const plan = usageSummary?.currentPlan;
  const isUnassignedDefault =
    usageSummary?.planAssignmentStatus === "unassigned" ||
    plan?.assigned === false ||
    plan?.source === "local_catalog_default";
  const periodEndTs =
    typeof usageSummary?.periodEnd === "string"
      ? Date.parse(usageSummary.periodEnd)
      : Number.NaN;
  const periodExpired =
    Number.isFinite(periodEndTs) && periodEndTs <= Date.now();

  const planBadge: {
    tone: "neutral" | "success" | "warning" | "danger";
    label: string;
  } =
    usageSummary?.networkAccessReason === "trial_exhausted"
      ? { tone: "danger", label: zh ? "体验已用尽" : "Trial exhausted" }
      : usageSummary?.quotaExhausted === true
        ? { tone: "danger", label: zh ? "配额已用尽" : "Quota exhausted" }
        : isUnassignedDefault || !plan
          ? { tone: "neutral", label: zh ? "无订阅" : "No plan" }
          : periodExpired
            ? { tone: "neutral", label: zh ? "已到期" : "Expired" }
            : accessPaused
              ? { tone: "warning", label: zh ? "已暂停" : "Paused" }
              : usageSummary?.isOneTimeTrial
                ? { tone: "warning", label: zh ? "试用中" : "Trial" }
                : { tone: "success", label: zh ? "有效" : "Active" };

  const quotaLimit =
    usageSummary?.includedQuotaBytes ?? plan?.maxTrafficBytes ?? null;
  const quotaUsed =
    usageSummary?.usedBytes ?? usageSummary?.vpsUsedBytes ?? null;
  const quotaRemaining = usageSummary?.remainingIncludedQuota ?? null;
  const rawPct =
    typeof usageSummary?.usagePercent === "number" &&
    Number.isFinite(usageSummary.usagePercent)
      ? Math.min(100, Math.max(0, usageSummary.usagePercent))
      : typeof quotaUsed === "number" &&
          typeof quotaLimit === "number" &&
          quotaLimit > 0
        ? Math.min(100, Math.max(0, (quotaUsed / quotaLimit) * 100))
        : null;
  const quotaPctLabel = rawPct !== null ? `${rawPct.toFixed(1)}%` : DASH;

  const syncInfo = accountSyncPresentation(usageSummary, accountPolicy, zh);
  const balanceValue =
    typeof usageSummary?.currentBalance === "number" &&
    Number.isFinite(usageSummary.currentBalance)
      ? usageSummary.currentBalance.toFixed(2)
      : DASH;

  const identitySub = [user?.username, showEmail ? user?.email : null]
    .filter(Boolean)
    .join(" · ");

  const roleSummary = isReadOnlyRole
    ? zh
      ? "只读体验 · 仅查看"
      : "Read-only demo · View only"
    : canAccessOperations
      ? zh
        ? `${user?.role ?? "admin"} · 运营管理权限`
        : `${user?.role ?? "admin"} · Operations access`
      : zh
        ? "标准用户 · 使用与查看"
        : "Standard · Use and view";

  const securityBadgeTone: "success" | "warning" =
    emailDone && mfaDone ? "success" : "warning";
  const securityBadgeLabel =
    emailDone && mfaDone
      ? zh
        ? "良好"
        : "Strong"
      : zh
        ? "待加固"
        : "Improve";

  return (
    <div className="xds min-w-0 max-w-full" style={{ background: "transparent" }}>
      <div className="flex min-w-0 flex-col gap-3">
        {/* 1. Compact Header */}
        <header className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="m-0 text-xl font-bold tracking-tight text-[var(--color-heading)]">
                {zh ? "总览" : "Overview"}
              </h1>
              {!isReadOnlyRole ? (
                <XdsBadge tone={allReady ? "success" : "warning"}>
                  {allReady
                    ? zh
                      ? "已就绪 3/3"
                      : "Ready 3/3"
                    : zh
                      ? `待完成 ${completedSteps}/3`
                      : `Setup ${completedSteps}/3`}
                </XdsBadge>
              ) : null}
            </div>
            <p className="mt-0.5 truncate text-xs text-[var(--color-text-subtle)]">
              {identitySub || DASH}
              {" · "}
              {zh ? "服务端实时同步" : "Synced with accounts API"}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <XdsButton size="sm" onClick={handleRefresh}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              {zh ? "刷新" : "Refresh"}
            </XdsButton>
            <BoundaryLink
              href="/docs"
              className="xds-btn xds-btn-secondary xds-btn-sm"
            >
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
              {zh ? "部署向导" : "Guide"}
            </BoundaryLink>
            <BoundaryLink
              href="/panel/subscription"
              className="xds-btn xds-btn-primary xds-btn-sm"
            >
              {zh ? "管理订阅" : "Subscription"}
            </BoundaryLink>
          </div>
        </header>

        {/* Slim Operations Entry Bar (admin / operator only) */}
        {canAccessOperations ? (
          <section
            className="flex flex-wrap items-center justify-between gap-2.5 rounded-[var(--radius-lg)] border border-[color:var(--color-primary-border)] bg-[var(--color-primary-muted)] px-3.5 py-2"
            aria-labelledby="platform-operations-entry-title"
          >
            <div className="flex min-w-0 flex-wrap items-center gap-2 text-xs">
              <XdsBadge tone="warning">
                <ShieldCheck className="mr-1 h-3 w-3" aria-hidden="true" />
                {zh ? "受保护操作" : "Protected"}
              </XdsBadge>
              <span
                id="platform-operations-entry-title"
                className="font-semibold text-[var(--color-heading)]"
              >
                <Activity
                  className="mr-1 inline h-3.5 w-3.5 text-[var(--color-primary)]"
                  aria-hidden="true"
                />
                {zh ? "运营操作中心" : "Platform Operations"}
              </span>
              <span className="truncate text-[var(--color-text-muted)]">
                {zh
                  ? "跨仓库发布 · UAT / PROD 环境 · 运行态监控"
                  : "Releases · UAT / PROD · Runtime health"}
              </span>
            </div>
            <BoundaryLink
              href="/panel/operations"
              className="xds-btn xds-btn-primary xds-btn-sm shrink-0"
            >
              {zh ? "打开 Operations" : "Open Operations"}
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </BoundaryLink>
          </section>
        ) : null}

        {/* Compact Inline Onboarding Bar (ONLY when < 3/3 completed) */}
        {!isReadOnlyRole && !allReady ? (
          <section className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-lg)] border border-[color:var(--color-primary-border)] bg-[linear-gradient(90deg,var(--color-primary-muted),var(--color-surface))] px-3.5 py-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-3">
              {[
                { label: zh ? "验证邮箱" : "Verify email", done: setupStep1Done },
                {
                  label: zh ? "获取 VLESS 连接" : "Get VLESS config",
                  done: setupStep2Done,
                },
                {
                  label: zh ? "产生连接验证" : "Verify connection",
                  done: setupStep3Done,
                },
              ].map((step, idx) => (
                <span
                  key={step.label}
                  className={`inline-flex items-center gap-1.5 ${
                    step.done
                      ? "font-medium text-emerald-700 dark:text-emerald-400"
                      : "text-[var(--color-text-muted)]"
                  }`}
                >
                  <span
                    className={`inline-flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold ${
                      step.done
                        ? "bg-emerald-600 text-white"
                        : "bg-[var(--color-surface-muted)] text-[var(--color-text-subtle)]"
                    }`}
                  >
                    {step.done ? <Check className="h-2.5 w-2.5" /> : idx + 1}
                  </span>
                  {step.label}
                </span>
              ))}
            </div>
            {!mfaDone ? (
              <XdsButton size="sm" onClick={handleSetupMfa}>
                {zh ? "绑定 MFA" : "Enable MFA"}
              </XdsButton>
            ) : null}
          </section>
        ) : null}

        {/* 2. 4-KPI Summary Row */}
        <section className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
          <XdsCard className="min-w-0">
            <XdsCardBody className="flex h-full flex-col justify-between gap-1.5 px-3.5 py-3">
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-xs font-medium text-[var(--color-text-subtle)]">
                  {zh ? "当前套餐" : "Current plan"}
                </span>
                <XdsBadge tone={planBadge.tone}>{planBadge.label}</XdsBadge>
              </div>
              <div className="truncate text-lg font-bold text-[var(--color-heading)]">
                {plan?.displayName ?? DASH}
              </div>
              <div className="flex items-center justify-between gap-2 truncate text-[11.5px] text-[var(--color-text-muted)]">
                <span>
                  {zh ? "重置 " : "Resets "}
                  {formatDateShort(usageSummary?.periodEnd, zh)}
                </span>
                <span className="truncate">
                  {activeStoreProvider
                    ? storeProviderShortLabel(activeStoreProvider)
                    : zh
                      ? "跨五端同步"
                      : "5-platform sync"}
                </span>
              </div>
            </XdsCardBody>
          </XdsCard>

          <XdsCard className="min-w-0">
            <XdsCardBody className="flex h-full flex-col justify-between gap-1.5 px-3.5 py-3">
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-xs font-medium text-[var(--color-text-subtle)]">
                  {usageSummary?.isOneTimeTrial
                    ? zh
                      ? "试用额度"
                      : "Trial quota"
                    : zh
                      ? "月度配额"
                      : "Monthly quota"}
                </span>
                <span className="text-[11.5px] font-semibold tabular-nums text-[var(--color-heading)]">
                  {plan?.unlimited ? (zh ? "不限量" : "∞") : quotaPctLabel}
                </span>
              </div>
              <div className="truncate text-lg font-bold tabular-nums text-[var(--color-heading)]">
                {formatBytesSafe(quotaUsed)}
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--color-surface-muted)]">
                <div
                  className={`h-full rounded-full ${
                    rawPct !== null && rawPct >= 80
                      ? "bg-amber-500"
                      : "bg-[var(--color-primary)]"
                  }`}
                  style={{ width: `${rawPct ?? 0}%` }}
                />
              </div>
              <div className="flex items-center justify-between gap-2 truncate text-[11.5px] text-[var(--color-text-muted)]">
                <span>
                  {zh ? "上限 " : "Cap "}
                  {plan?.unlimited
                    ? zh
                      ? "不限量"
                      : "Unlimited"
                    : formatBytesSafe(quotaLimit)}
                </span>
                <span>
                  {zh ? "剩 " : "Left "}
                  {formatBytesSafe(quotaRemaining)}
                </span>
              </div>
            </XdsCardBody>
          </XdsCard>

          <XdsCard className="min-w-0">
            <XdsCardBody className="flex h-full flex-col justify-between gap-1.5 px-3.5 py-3">
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-xs font-medium text-[var(--color-text-subtle)]">
                  {zh ? "实时流量" : "Live traffic"}
                </span>
                <span className="text-[11px] tabular-nums text-[var(--color-text-subtle)]">
                  1h: {formatBytes(breakdown.last1Hour)}
                </span>
              </div>
              <div className="truncate text-lg font-bold tabular-nums text-[var(--color-heading)]">
                {formatBytes(breakdown.last24Hours)}
              </div>
              <div className="flex items-center justify-between gap-2 truncate text-[11.5px] text-[var(--color-text-muted)]">
                <span>{zh ? "最近 24 小时" : "Last 24h"}</span>
                <span className="tabular-nums">
                  {zh ? "本月 " : "MTD "}
                  {formatBytes(breakdown.monthToDate)}
                </span>
              </div>
            </XdsCardBody>
          </XdsCard>

          <XdsCard className="min-w-0">
            <XdsCardBody className="flex h-full flex-col justify-between gap-1.5 px-3.5 py-3">
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-xs font-medium text-[var(--color-text-subtle)]">
                  {zh ? "账户安全" : "Security"}
                </span>
                <XdsBadge tone={securityBadgeTone}>
                  {securityBadgeLabel}
                </XdsBadge>
              </div>
              <div className="text-sm font-semibold leading-snug text-[var(--color-heading)]">
                <div>
                  {emailDone
                    ? zh
                      ? "邮箱已验证"
                      : "Email verified"
                    : zh
                      ? "邮箱待验证"
                      : "Email unverified"}
                </div>
                <div>
                  {mfaDone
                    ? zh
                      ? "MFA 已启用"
                      : "MFA enabled"
                    : user?.mfaPending
                      ? zh
                        ? "MFA 待确认"
                        : "MFA pending"
                      : zh
                        ? "MFA 未启用"
                        : "MFA not set"}
                </div>
              </div>
              <div className="truncate text-[11.5px] text-[var(--color-text-muted)]">
                {roleSummary}
              </div>
            </XdsCardBody>
          </XdsCard>
        </section>

        {/* 3. Two-Column Core Workspace */}
        <section className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {/* Left: Quick Connect */}
          <XdsCard className="min-w-0">
            <XdsCardHead
              title={zh ? "快速连接" : "Quick connect"}
              actions={
                <XdsBadge tone={credentialsReady ? "success" : "warning"}>
                  {credentialsReady
                    ? zh
                      ? "节点已下发"
                      : "Ready"
                    : accessPaused
                      ? zh
                        ? "已暂停"
                        : "Paused"
                      : zh
                        ? "待配置"
                        : "Pending"}
                </XdsBadge>
              }
            />
            <XdsCardBody className="flex flex-col gap-3 px-3.5 pb-3.5 pt-0">
              <VlessConnectionCard
                accountId={user?.id}
                proxyUuid={proxyUuid}
                nodes={nodeList}
                zh={zh}
                onRefresh={handleRefresh}
                embedded
                accessPaused={accessPaused}
              />
              <div className="flex items-center justify-between border-t border-[color:var(--color-surface-border)] pt-2.5 text-xs text-[var(--color-text-muted)]">
                <span>
                  {zh ? "数据来源：accounts.svc.plus" : "Source: accounts.svc.plus"}
                </span>
                <BoundaryLink
                  href="/panel/subscription?section=usage"
                  className="font-medium text-[var(--color-primary)] hover:underline"
                >
                  {zh ? "用量明细 ›" : "Usage details ›"}
                </BoundaryLink>
              </div>
            </XdsCardBody>
          </XdsCard>

          {/* Right: Proxy UUID & Sync Runtime */}
          <XdsCard className="min-w-0">
            <XdsCardHead
              title={zh ? "代理凭据与同步状态" : "Credentials & sync"}
              actions={
                <XdsButton
                  variant="ghost"
                  size="sm"
                  onClick={handleCopyProxyUuid}
                  disabled={!proxyUuid}
                  aria-label={zh ? "复制代理 UUID" : "Copy proxy UUID"}
                >
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  {zh ? "复制 UUID" : "Copy UUID"}
                </XdsButton>
              }
            />
            <XdsCardBody className="flex flex-col gap-3 px-3.5 pb-3.5 pt-0">
              <div className="flex items-center justify-between gap-2 rounded-lg border border-[color:var(--color-surface-border)] bg-[var(--color-surface-muted)] px-2.5 py-2 font-mono text-xs text-[var(--color-heading)]">
                <span className="truncate">{proxyUuid ?? DASH}</span>
                <span className="shrink-0 font-sans text-[11px] text-[var(--color-text-subtle)]">
                  proxyUuid
                </span>
              </div>

              <dl className="grid grid-cols-1 gap-x-4 gap-y-1.5 text-xs sm:grid-cols-2">
                <div className="flex items-center justify-between gap-2 border-b border-dashed border-[color:var(--color-surface-border)] py-1.5">
                  <dt className="text-[var(--color-text-subtle)]">
                    {zh ? "策略组" : "Groups"}
                  </dt>
                  <dd className="truncate font-medium text-[var(--color-heading)]">
                    {syncInfo.groupsLabel}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2 border-b border-dashed border-[color:var(--color-surface-border)] py-1.5">
                  <dt className="text-[var(--color-text-subtle)]">
                    {zh ? "同步状态" : "Sync"}
                  </dt>
                  <dd>
                    <XdsBadge tone={syncInfo.tone}>{syncInfo.label}</XdsBadge>
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2 py-1.5">
                  <dt className="text-[var(--color-text-subtle)]">
                    {zh ? "账户余额" : "Balance"}
                  </dt>
                  <dd className="font-medium tabular-nums text-[var(--color-heading)]">
                    {balanceValue}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2 py-1.5">
                  <dt className="text-[var(--color-text-subtle)]">
                    {zh ? "统计延迟" : "Sync delay"}
                  </dt>
                  <dd className="font-medium tabular-nums text-[var(--color-heading)]">
                    {syncInfo.delayLabel}
                  </dd>
                </div>
              </dl>

              <p className="m-0 text-[11.5px] leading-relaxed text-[var(--color-text-muted)]">
                {zh
                  ? "访问代理节点的凭据，可独立于账户身份轮换。MFA、OAuth 绑定与邮件偏好已统一收拢至「身份平面」。"
                  : "Proxy credential rotates independently of account identity. Manage MFA, OAuth links, and email preferences under Identity."}
              </p>

              <div className="mt-auto flex items-center justify-between border-t border-[color:var(--color-surface-border)] pt-2.5 text-xs text-[var(--color-text-muted)]">
                <span>
                  {zh ? "安全与账号设置" : "Security & account settings"}
                </span>
                <BoundaryLink
                  href="/panel/account"
                  className="font-medium text-[var(--color-primary)] hover:underline"
                >
                  {zh ? "前往身份平面 ›" : "Open Identity ›"}
                </BoundaryLink>
              </div>
            </XdsCardBody>
          </XdsCard>
        </section>

        {/* ── Cloud hub 全球算力网格（默认关闭特性） ── */}
        {showCloudHubTopology ? (
          <XdsCard className="overflow-hidden border border-slate-200/80 bg-gradient-to-r from-blue-50/40 via-white to-indigo-50/40 dark:border-slate-800 dark:from-slate-900 dark:via-slate-900 dark:to-slate-850">
            <XdsCardHead
              title={
                <div className="flex items-center gap-2">
                  <Globe className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                  <span>{cloudHubCopy[language].computeTopology}</span>
                  <XdsBadge tone="success">
                    {zh ? "48+ PoPs 已联通" : "48+ PoPs Connected"}
                  </XdsBadge>
                </div>
              }
              actions={
                <div className="flex flex-wrap items-center gap-2">
                  <BoundaryLink
                    href="/panel/cloud-hub"
                    className="xds-btn xds-btn-primary xds-btn-sm inline-flex items-center gap-1.5"
                  >
                    <Network className="h-3.5 w-3.5" />
                    <span>{zh ? "控制台拓扑" : "Console Topology"}</span>
                  </BoundaryLink>
                  <BoundaryLink
                    href="/products/cloud-hub"
                    className="xds-btn xds-btn-secondary xds-btn-sm inline-flex items-center gap-1.5"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>{zh ? "产品全景页" : "Product Showcase"}</span>
                  </BoundaryLink>
                </div>
              }
            />
            <XdsCardBody>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-xl border border-slate-200/70 bg-white/70 p-3.5 dark:border-slate-800 dark:bg-slate-850/70">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {zh ? "核心 PoP 节点" : "Core PoPs"}
                  </div>
                  <div className="mt-1 text-lg font-bold text-slate-900 dark:text-slate-100">
                    48+ 节点
                  </div>
                  <div className="mt-0.5 text-xs text-slate-500">
                    亚太 (18) · 欧洲 (15) · 美洲 (15)
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200/70 bg-white/70 p-3.5 dark:border-slate-800 dark:bg-slate-850/70">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {zh ? "算力规格池" : "Compute Pool"}
                  </div>
                  <div className="mt-1 text-lg font-bold text-slate-900 dark:text-slate-100">
                    512+ vCPU
                  </div>
                  <div className="mt-0.5 text-xs text-slate-500">
                    AMD EPYC · Ampere ARM64
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200/70 bg-white/70 p-3.5 dark:border-slate-800 dark:bg-slate-850/70">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {zh ? "AI 加速卡" : "AI Acceleration"}
                  </div>
                  <div className="mt-1 text-lg font-bold text-slate-900 dark:text-slate-100">
                    H100 / Ada / A100
                  </div>
                  <div className="mt-0.5 text-xs text-slate-500">
                    Tensor Core · vLLM / Ollama
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200/70 bg-white/70 p-3.5 dark:border-slate-800 dark:bg-slate-850/70">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {zh ? "多云 VPS 矩阵" : "VPS Matrix"}
                  </div>
                  <div className="mt-1 text-lg font-bold text-slate-900 dark:text-slate-100">
                    5 大主流厂商
                  </div>
                  <div className="mt-0.5 text-xs text-slate-500">
                    Vultr · Linode · Hetzner · Contabo · UCloud
                  </div>
                </div>
              </div>
            </XdsCardBody>
          </XdsCard>
        ) : null}

        {/* 4. Collapsible Single-Line Policy Strip */}
        <AccountUsagePolicyNotice zh={zh} collapsible />
      </div>
    </div>
  );
}
