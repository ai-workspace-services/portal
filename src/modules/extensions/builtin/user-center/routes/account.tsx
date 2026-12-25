"use client";

import { emailCopy } from "@/lib/email-preferences";

import { cloudHubCopy } from "@/lib/cloud-hub-copy";

/**
 * 用户中心 —— Micro SaaS 模版第 2 页
 *
 * 设计稿：shipyard-kit/.github → design-system/micro-saas-模版/02-user-center.html
 *
 * 相对原版的三处结构性改动：
 * 1. 三个引导步骤原本挂三个同等权重的按钮（第 2 步还是最抢眼的蓝色实心），
 *    现在只有「当前待办」那一步用 primary，视线自然落到该点的地方。
 * 2. 加了完成度进度条，把抽象的步骤变成有终点的进度。
 * 3. 流量为空时给 empty state + 出口按钮，而不是留一片白。
 *
 * 数据来源全部沿用既有 SWR key 与 API，没有新增字段，也没有推断任何
 * 服务端未返回的指标。
 */

import { useCallback, useMemo } from "react";
import BoundaryLink from "@/components/common/BoundaryLink";
import { usePathname, useRouter } from "next/navigation";
import useSWR from "swr";
import {
  Activity,
  ArrowRight,
  BookOpen,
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
import { translations } from "@i18n/translations";
import { hasPublicUserEmail } from "@lib/publicUserIdentity";
import { resolveAccess } from "@lib/accessControl";
import { platformOperationsAccessRule } from "../../platform-operations";
import {
  XdsBadge,
  XdsButton,
  XdsCard,
  XdsCardBody,
  XdsCardHead,
  XdsValueBox,
} from "@/components/ui/xds";

import ConnectedAccountsCard from "../account/ConnectedAccountsCard";
import MfaSetupPanel from "../account/MfaSetupPanel";
import PanelSubscriptionCard from "../account/PanelSubscriptionCard";
import {
  getStoreSubscriptionProvider,
  isActiveSubscriptionRecord,
  storeProviderLabel,
  storeProviderManageHint,
  storeProviderShortLabel,
  type SubscriptionStatusRecord,
} from "../account/SubscriptionStatusCard";
import SelfServiceSecurityPanel from "../account/SelfServiceSecurityPanel";
import AccountPolicySecurityPanel from "../components/AccountPolicySecurityPanel";
import AccountUsagePolicyNotice from "../components/AccountUsagePolicyNotice";
import ServiceReadinessCard from "../components/ServiceReadinessCard";
import {
  IdentityStrip,
  OnboardingProgress,
  QuotaCard,
  UsageCard,
  VlessConnectionCard,
} from "../components/xds/AccountPanels";
import {
  fetchAccountPolicy,
  fetchAccountUsageBuckets,
  fetchAccountUsageSummary,
} from "../lib/fetchAccountUsage";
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

/**
 * 分钟级桶在客户端聚合成小时 / 天 / 月三档 —— accounts 没有单独的 rollup
 * 接口，这段逻辑与 SubscriptionPanel 保持一致。
 */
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

export default function UserCenterAccountRoute() {
  const router = useRouter();
  const pathname = usePathname();
  const mobile = useXConnectMobile() && pathname === "/panel";
  const { language } = useLanguage();
  const zh = language !== "en";
  const copy = translations[language].userCenter.account;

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
  // 「验证连接」只有在服务端确实下发了节点、且已经出现过用量时才算完成。
  // 没有连通性接口，所以不假装知道单个节点通不通。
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
  }, [mutateBuckets, mutateNodes, mutatePolicy, mutateSubscriptions, mutateUsage]);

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
            <a
              className="xds-btn xds-btn-primary flex min-h-12 w-full justify-center"
              href="/panel/subscription"
            >
              {zh ? "查看订阅详情" : "View subscription details"}
            </a>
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

  return (
    <div className="xds min-w-0 max-w-full" style={{ background: "transparent" }}>
      <div className="xds-stack min-w-0" style={{ gap: 12 }}>
        <header className="xds-page-head" style={{ marginBottom: 0, paddingBottom: 0 }}>
          <div className="xds-row-between">
            <div className="min-w-0">
              <h1 className="xds-page-title">
                {zh ? "开始使用" : "Get started"}
              </h1>
              <p className="xds-page-sub" style={{ marginTop: 2 }}>
                {zh
                  ? "按下面的步骤完成账户设置，即可安全使用 XConnect 服务。所有状态均以当前账号 API 返回为准。"
                  : "Follow the steps below to finish account setup. Every status here reflects what your account's API returns."}
              </p>
            </div>
            <div className="xds-row flex-wrap" style={{ gap: 8 }}>
              <XdsButton size="sm" onClick={handleRefresh}>
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                {zh ? "刷新状态" : "Refresh"}
              </XdsButton>
              <BoundaryLink
                href="/docs"
                className="xds-btn xds-btn-secondary xds-btn-sm"
              >
                <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                {zh ? "部署向导" : "Deployment guide"}
              </BoundaryLink>
            </div>
          </div>
        </header>

        {canAccessOperations ? (
          <section
            className="rounded-[var(--radius-xl)] border border-[color:var(--color-primary-border)] bg-[linear-gradient(135deg,var(--color-primary-muted),var(--color-surface))] p-3.5 shadow-[var(--shadow-sm)] sm:px-4 sm:py-3.5"
            aria-labelledby="platform-operations-entry-title"
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-primary)] text-[var(--color-primary-foreground)] dark:bg-[var(--color-action)]">
                  <Activity className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="xds-t-eyebrow text-[var(--color-primary)]">
                    Platform Operations
                  </p>
                  <h2
                    id="platform-operations-entry-title"
                    className="mt-1 text-lg font-semibold text-[var(--color-heading)]"
                  >
                    {zh ? "运营操作中心" : "Platform Operations"}
                  </h2>
                  <p className="mt-1 max-w-2xl text-sm leading-6 text-[var(--color-text-muted)]">
                    {zh
                      ? "统一查看跨仓库发布、UAT / PROD 环境与 XConnect 运行状态。敏感操作进入后仍需 MFA 与审批。"
                      : "Review cross-repository releases, UAT / PROD environments, and XConnect runtime health. Sensitive actions still require MFA and approval."}
                  </p>
                </div>
              </div>
              <XdsBadge tone="warning">
                <ShieldCheck className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                {zh ? "受保护操作" : "Protected operations"}
              </XdsBadge>
            </div>
            <div className="mt-4 flex flex-col gap-3 border-t border-[color:var(--color-primary-border)]/70 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-[var(--color-text-subtle)]">
                {zh
                  ? "仅运营角色可见 · 凭据只在 Workflow 运行时注入"
                  : "Visible to operations roles · credentials are injected only at workflow runtime"}
              </p>
              <BoundaryLink
                href="/panel/operations"
                className="xds-btn xds-btn-primary xds-btn-sm"
              >
                {zh ? "打开 Operations 首页" : "Open Operations"}
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </BoundaryLink>
            </div>
          </section>
        ) : null}

        {/* ── 账号、试用与跨端订阅说明 ── */}
        <AccountUsagePolicyNotice zh={zh} />

        {/* ── 三步引导 ── */}
        {onboarding}

        {/* ── 账户元信息条 ── */}
        <IdentityStrip
          items={[
            { k: zh ? "账户" : "Account", v: user?.username ?? DASH },
            {
              k: zh ? "账户类型" : "Account type",
              v: isReadOnlyRole
                ? zh
                  ? "只读体验"
                  : "Read-only demo"
                : zh
                  ? "标准用户"
                  : "Standard",
            },
            {
              k: zh ? "邮箱验证" : "Email",
              v: user?.email ? (
                <XdsBadge tone="success">{zh ? "已验证" : "Verified"}</XdsBadge>
              ) : (
                <XdsBadge tone="warning">
                  {zh ? "待验证" : "Unverified"}
                </XdsBadge>
              ),
            },
            {
              k: zh ? "安全强度" : "Security",
              v:
                user?.mfaEnabled && !user?.mfaPending ? (
                  <XdsBadge tone="success">
                    {zh ? "MFA 已启用" : "MFA on"}
                  </XdsBadge>
                ) : (
                  <XdsBadge tone="warning">
                    {zh ? "建议启用 MFA" : "Enable MFA"}
                  </XdsBadge>
                ),
            },
            {
              k: zh ? "账户权限" : "Permissions",
              v: isReadOnlyRole
                ? zh
                  ? "仅查看"
                  : "View only"
                : zh
                  ? "使用服务与查看"
                  : "Use and view",
            },
          ]}
        />

        {/* ── 连接凭据 ── */}
        <section
          className="xds-grid"
          style={{ gridTemplateColumns: "minmax(0, 1fr)" }}
        >
          <XdsCard className="xds-uuid-card">
            <XdsCardHead
              title={zh ? "代理 UUID" : "Proxy UUID"}
              actions={
                <XdsButton
                  variant="ghost"
                  size="sm"
                  onClick={handleCopyProxyUuid}
                  disabled={!proxyUuid}
                  aria-label={zh ? "复制代理 UUID" : "Copy proxy UUID"}
                >
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  {zh ? "复制" : "Copy"}
                </XdsButton>
              }
            />
            <XdsCardBody>
              <XdsValueBox>{proxyUuid ?? DASH}</XdsValueBox>
              <p className="xds-t-caption xds-mt-12">
                {zh
                  ? "访问代理节点的凭据，可独立于账户身份轮换。"
                  : "The credential used to reach proxy nodes; rotates independently of account identity."}
              </p>

              <div className="xds-divider" style={{ margin: "16px 0" }} />

              <div className="xds-sec-row">
                <span className="xds-t-caption">
                  {zh ? "用户名" : "Username"}
                </span>
                <span className="xds-t-body-sm" style={{ fontWeight: 500 }}>
                  {user?.username ?? DASH}
                </span>
              </div>
              <div className="xds-sec-row">
                <span className="xds-t-caption">{zh ? "邮箱" : "Email"}</span>
                <span className="xds-t-body-sm xds-t-mono">
                  {showEmail ? user?.email : DASH}
                </span>
              </div>
              <div className="xds-sec-row">
                <span className="xds-t-caption">
                  {zh ? "多因素认证" : "Multi-factor auth"}
                </span>
                {user?.mfaEnabled && !user?.mfaPending ? (
                  <XdsBadge tone="success">
                    {zh ? "已启用" : "Enabled"}
                  </XdsBadge>
                ) : user?.mfaPending ? (
                  <XdsBadge tone="warning">
                    {zh ? "待确认" : "Pending"}
                  </XdsBadge>
                ) : (
                  <XdsBadge tone="warning">
                    {zh ? "未设置" : "Not set"}
                  </XdsBadge>
                )}
              </div>
            </XdsCardBody>
          </XdsCard>
        </section>

        {/* ── Cloud hub 全球算力网格（默认关闭特性） ── */}
        {showCloudHubTopology ? (
          <section className="xds-grid" style={{ gridTemplateColumns: "minmax(0, 1fr)" }}>
            <XdsCard className="overflow-hidden border border-slate-200/80 dark:border-slate-800 bg-gradient-to-r from-blue-50/40 via-white to-indigo-50/40 dark:from-slate-900 dark:via-slate-900 dark:to-slate-850">
              <XdsCardHead
                title={
                  <div className="flex items-center gap-2">
                    <Globe className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                    <span>{cloudHubCopy[language].computeTopology}</span>
                    <XdsBadge tone="success">{zh ? "48+ PoPs 已联通" : "48+ PoPs Connected"}</XdsBadge>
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
                  <div className="rounded-xl border border-slate-200/70 dark:border-slate-800 bg-white/70 dark:bg-slate-850/70 p-3.5">
                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">{zh ? "核心 PoP 节点" : "Core PoPs"}</div>
                    <div className="mt-1 text-lg font-bold text-slate-900 dark:text-slate-100">48+ 节点</div>
                    <div className="mt-0.5 text-xs text-slate-500">亚太 (18) · 欧洲 (15) · 美洲 (15)</div>
                  </div>
                  <div className="rounded-xl border border-slate-200/70 dark:border-slate-800 bg-white/70 dark:bg-slate-850/70 p-3.5">
                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">{zh ? "算力规格池" : "Compute Pool"}</div>
                    <div className="mt-1 text-lg font-bold text-slate-900 dark:text-slate-100">512+ vCPU</div>
                    <div className="mt-0.5 text-xs text-slate-500">AMD EPYC · Ampere ARM64</div>
                  </div>
                  <div className="rounded-xl border border-slate-200/70 dark:border-slate-800 bg-white/70 dark:bg-slate-850/70 p-3.5">
                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">{zh ? "AI 加速卡" : "AI Acceleration"}</div>
                    <div className="mt-1 text-lg font-bold text-slate-900 dark:text-slate-100">H100 / Ada / A100</div>
                    <div className="mt-0.5 text-xs text-slate-500">Tensor Core · vLLM / Ollama</div>
                  </div>
                  <div className="rounded-xl border border-slate-200/70 dark:border-slate-800 bg-white/70 dark:bg-slate-850/70 p-3.5">
                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">{zh ? "多云 VPS 矩阵" : "VPS Matrix"}</div>
                    <div className="mt-1 text-lg font-bold text-slate-900 dark:text-slate-100">5 大主流厂商</div>
                    <div className="mt-0.5 text-xs text-slate-500">Vultr · Linode · Hetzner · Contabo · UCloud</div>
                  </div>
                </div>
              </XdsCardBody>
            </XdsCard>
          </section>
        ) : null}

        {isReadOnlyRole ? (
          <VlessConnectionCard
            accountId={user?.id}
            proxyUuid={proxyUuid}
            nodes={nodeList}
            zh={zh}
          />
        ) : null}

        {/* ── 订阅（含 App IAP / 网页订阅来源） ── */}
        <PanelSubscriptionCard
          records={subscriptionRecords}
          usageSummary={usageSummary}
          zh={zh}
        />

        {/* ── 实时流量 + 配额 ── */}
        <section className="xds-grid xds-usage-quota-grid">
          <UsageCard
            zh={zh}
            breakdown={breakdown}
            hasTraffic={hasTraffic}
            sourceOfTruth={usageSummary?.sourceOfTruth}
          />
          <QuotaCard zh={zh} usage={usageSummary} policy={accountPolicy} />
        </section>

        {/* ── 策略与安全 ── */}
        <section className="xds-stack">
          <div className="xds-sec-head" style={{ maxWidth: "none" }}>
            <span className="xds-t-eyebrow">Policy &amp; security</span>
            <h2 className="xds-t-h2">
              {zh ? "策略与安全" : "Policy and security"}
            </h2>
          </div>
          <BoundaryLink
            href="/email/preferences"
            className="inline-flex min-h-11 items-center rounded-md border border-[color:var(--color-surface-border)] px-4 py-2 text-sm font-medium"
          >
            {emailCopy(language).manageOwn}
          </BoundaryLink>
          <AccountPolicySecurityPanel
            mfaEnabled={Boolean(user?.mfaEnabled)}
            mfaPending={Boolean(user?.mfaPending)}
            canManageMfa={!isReadOnlyRole}
          />
          {!isReadOnlyRole ? <ConnectedAccountsCard zh={zh} /> : null}
          {!isReadOnlyRole ? <ServiceReadinessCard /> : null}
          {!isReadOnlyRole ? <SelfServiceSecurityPanel /> : null}
          {!isReadOnlyRole ? <MfaSetupPanel showSummary={false} /> : null}
        </section>
      </div>
    </div>
  );
}
