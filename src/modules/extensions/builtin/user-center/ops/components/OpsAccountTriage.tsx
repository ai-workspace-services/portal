"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import useSWR from "swr";
import {
  Activity,
  AlertTriangle,
  ArrowLeftRight,
  BarChart3,
  ArrowRight,
  Ban,
  Bug,
  Check,
  ClipboardCheck,
  ChevronDown,
  CircleDollarSign,
  CreditCard,
  Download,
  FileClock,
  Gift,
  Gauge,
  LineChart,
  Loader2,
  ListFilter,
  Package,
  ReceiptText,
  RefreshCw,
  Search,
  Settings2,
  ShieldCheck,
  SlidersHorizontal,
  TrendingUp,
  UserCircle2,
  Users,
  WalletCards,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

import { resolveAccess, resolveEffectiveRole } from "@lib/accessControl";
import { useLanguage } from "@i18n/LanguageProvider";
import { useUserStore } from "@lib/userStore";
import OpsAuditConsole from "./OpsAuditConsole";
import AiBotPolicyCenter from "./AiBotPolicyCenter";
import OpsPlanCatalog from "./OpsPlanCatalog";
import OpsTracingDebugConsole from "./OpsTracingDebugConsole";
import OpsTrafficDispatch from "./OpsTrafficDispatch";

import { ADMIN_API_BASE } from "../../lib/adminApi";

import type { AccountUsageSummary } from "../../lib/fetchAccountUsage";
import { networkAccessLabel } from "../../lib/accountSyncPresentation";

type ManagedUser = {
  id: string;
  email: string;
  username?: string;
  name?: string;
  role?: string;
  groups?: string[];
  active?: boolean;
  created_at?: string;
};

type BillingSummary = {
  planId?: string;
  packageName?: string;
  currentBalance?: number;
  arrears?: boolean;
  arrearsSince?: string;
  suspendState?: string;
  remainingIncludedQuota?: number;
  includedQuotaBytes?: number;
  trialEndsAt?: string;
};

type BillingAccountResponse = Pick<AccountUsageSummary, "networkAccessState" | "networkAccessReason"> & {
  user?: ManagedUser;
  billingProfile?: {
    planId?: string;
    packageName?: string;
    includedQuotaBytes?: number;
  };
  quotaState?: {
    currentBalance?: number;
    arrears?: boolean;
    arrearsSince?: string;
    suspendState?: string;
    remainingIncludedQuota?: number;
  };
  subscriptions?: Array<{
    id?: string;
    provider?: string;
    environment?: string;
    granted?: boolean;
    planId?: string;
    status?: string;
    externalId?: string;
    currentPeriodStart?: string;
    currentPeriodEnd?: string;
  }>;
  ledger?: Array<{
    id?: string;
    entryType?: string;
    amountDelta?: number;
    balanceAfter?: number;
    createdAt?: string;
  }>;
};

type OperationsOverviewResponse = {
  mrr?: number;
  activeSubscriptions?: number;
  arrearsAmount?: number;
  pendingActions?: number;
  usageTopN?: Array<{ label?: string; value?: number }>;
  trend?: Array<{ date?: string; active?: number; newAccounts?: number; churned?: number }>;
};

type BillingLedgerItem = {
  paymentReference?: string;
  accountId?: string;
  accountEmail?: string;
  provider?: string;
  exceptionType?: string;
  amount?: number;
  ledgerStatus?: string;
  processingStatus?: string;
  updatedAt?: string;
};

type AppSubscriptionAuditItem = {
  subscriptionId?: string;
  accountId?: string;
  accountEmail?: string;
  provider?: string;
  environment?: string;
  planId?: string;
  productId?: string;
  transactionId?: string;
  externalId?: string;
  status?: string;
  granted?: boolean;
  proxyAccessState?: string;
  purchaseDate?: string;
  expiresAt?: string;
  amountMinor?: number;
  currency?: string;
  auditStatus?: string;
  updatedAt?: string;
};

type BillingLedgerResponse = {
  items?: BillingLedgerItem[];
  appSubscriptions?: AppSubscriptionAuditItem[];
  cashflow?: {
    collected?: number;
    credited?: number;
    refunded?: number;
    chargedOut?: number;
    unposted?: number;
    reconciliationRate?: number;
  };
  pendingApprovals?: Array<{ title?: string; target?: string; requestedBy?: string; createdAt?: string }>;
  updatedAt?: string;
};

type BillingReconciliationBucket = {
  count?: number;
  grossMinorByCurrency?: Record<string, number>;
  refundedMinorByCurrency?: Record<string, number>;
  netMinorByCurrency?: Record<string, number>;
};

type BillingReconciliationItem = {
  invoiceId?: string;
  providerInvoiceId?: string;
  accountId?: string;
  accountEmail?: string;
  planId?: string;
  planFamily?: string;
  stripeProfile?: string;
  merchantEntity?: string;
  businessLine?: string;
  reconciliationTag?: string;
  regionScope?: string;
  currency?: string;
  amountMinor?: number;
  refundedMinor?: number;
  netMinor?: number;
  status?: string;
  issuedAt?: string;
};

type BillingReconciliationResponse = {
  items?: BillingReconciliationItem[];
  summary?: {
    totalCount?: number;
    byProfile?: Record<string, BillingReconciliationBucket>;
    byTag?: Record<string, BillingReconciliationBucket>;
  };
};

type ActionName = "reset-monthly-usage" | "plan" | "grant-trial" | "quota" | "balance" | "clear-arrears";

type AttentionState = "normal" | "arrears" | "suspended" | "payg-low" | "trial-ending" | "syncing";

type AttentionRow = ManagedUser & {
  displayName: string;
  state: AttentionState;
  planLabel: string;
  balance?: number;
  lastActivity: string;
  billing?: BillingSummary;
};

const surface =
  "rounded-[var(--radius-xl)] border border-[color:var(--color-surface-border)] bg-[var(--color-surface-elevated)]";

const navItems: Array<{
  href: string;
  labelZh: string;
  labelEn: string;
  icon: LucideIcon;
  adminOnly?: boolean;
}> = [
  { href: "/panel/ops", labelZh: "运营工作台", labelEn: "Operations", icon: Settings2 },
  { href: "/panel/ops/accounts", labelZh: "账号", labelEn: "Accounts", icon: UserCircle2 },
  { href: "/panel/ops/billing/plans", labelZh: "套餐与订阅", labelEn: "Plans & Billing", icon: Package },
  { href: "/panel/ops/billing/ledger", labelZh: "账单与对账", labelEn: "Billing Ledger", icon: CreditCard },
  { href: "/panel/ops/audit", labelZh: "审计与系统", labelEn: "Audit & System", icon: FileClock },
  { href: "/panel/ops/ai-bot-policy", labelZh: "AI Bot 与 SEO/GEO 策略", labelEn: "AI Bot & SEO/GEO", icon: ShieldCheck },
  { href: "/panel/ops/traffic-dispatch", labelZh: "流量调度", labelEn: "Traffic Dispatch", icon: ArrowLeftRight },
  { href: "/panel/ops/tracing", labelZh: "链路调试", labelEn: "Tracing Debug", icon: Bug, adminOnly: true },
];

async function jsonFetcher<T>(input: RequestInfo): Promise<T> {
  const response = await fetch(input, {
    credentials: "include",
    headers: { Accept: "application/json" },
    cache: "no-store",
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(
      (payload as { error?: string } | null)?.error ?? response.statusText,
    );
  }
  return payload as T;
}

function displayName(user: ManagedUser) {
  return user.username?.trim() || user.name?.trim() || user.email;
}

function normalizeBilling(
  profile?: BillingAccountResponse["billingProfile"],
  quota?: BillingAccountResponse["quotaState"],
): BillingSummary | undefined {
  if (!profile && !quota) return undefined;
  return {
    planId: profile?.planId,
    packageName: profile?.packageName,
    includedQuotaBytes: profile?.includedQuotaBytes,
    currentBalance: quota?.currentBalance,
    arrears: quota?.arrears,
    arrearsSince: quota?.arrearsSince,
    suspendState: quota?.suspendState,
    remainingIncludedQuota: quota?.remainingIncludedQuota,
  };
}

function stateFor(user: ManagedUser, billing?: BillingSummary): AttentionState {
  if (!billing) return user.active === false ? "suspended" : "syncing";
  if (billing.suspendState === "suspended" || user.active === false) return "suspended";
  if (billing.arrears) return "arrears";
  if (billing.planId?.toLowerCase().startsWith("payg") && (billing.currentBalance ?? 0) < 10) {
    return "payg-low";
  }
  if (billing.trialEndsAt) {
    const days = (new Date(billing.trialEndsAt).getTime() - Date.now()) / 86_400_000;
    if (days >= 0 && days < 3) return "trial-ending";
  }
  return "normal";
}

function stateLabel(state: AttentionState) {
  return {
    normal: "正常",
    arrears: "欠费",
    suspended: "停机",
    "payg-low": "历史余额异常",
    "trial-ending": "试用将到期",
    syncing: "计费待同步",
  }[state];
}

function stateClass(state: AttentionState) {
  return {
    normal: "border-emerald-200 bg-emerald-50 text-emerald-700",
    arrears: "border-red-200 bg-red-50 text-red-700",
    suspended: "border-red-200 bg-red-50 text-red-700",
    "payg-low": "border-orange-200 bg-orange-50 text-orange-700",
    "trial-ending": "border-amber-200 bg-amber-50 text-amber-700",
    syncing: "border-slate-200 bg-slate-50 text-slate-600",
  }[state];
}

function formatMoney(value?: number) {
  if (value === undefined || Number.isNaN(value)) return "—";
  return new Intl.NumberFormat("zh-CN", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
  }).format(value);
}

function formatMoneyOrPending(value?: number) {
  return value === undefined || Number.isNaN(value) ? "待同步" : formatMoney(value);
}

function formatBytes(value?: number) {
  if (value === undefined || Number.isNaN(value)) return "—";
  if (value < 1024 ** 3) return `${(value / 1024 ** 2).toFixed(1)} MB`;
  return `${(value / 1024 ** 3).toFixed(2)} GB`;
}

function formatDate(value?: string) {
  if (!value) return "—";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "—";
  return new Intl.DateTimeFormat("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(parsed);
}

export default function OpsAccountTriage() {
  const user = useUserStore((state) => state.user);
  const { language } = useLanguage();
  const isZh = language !== "en";
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const isAccountsRoute = pathname === "/panel/ops" || pathname === "/panel/ops/accounts";

  useEffect(() => {
    if (pathname === "/panel/ops/crawler-protection") {
      router.replace("/panel/ops/ai-bot-policy");
    }
  }, [pathname, router]);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | AttentionState>("all");
  const [planFilter, setPlanFilter] = useState("all");
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | undefined>(searchParams.get("uuid") ?? undefined);
  const [action, setAction] = useState<ActionName | null>(null);
  const [resetTarget, setResetTarget] = useState<{id: string; email: string} | null>(null);
  const [reason, setReason] = useState("");
  const [actionValue, setActionValue] = useState("");
  const [actionStatus, setActionStatus] = useState<string | undefined>();
  const [actionError, setActionError] = useState<string | undefined>();

  const canAccess = Boolean(user);
  const isAdmin = user
    ? resolveAccess(user, { requireLogin: true, roles: ["admin"] }).allowed
    : false;
  const effectiveRole = user
    ? resolveEffectiveRole(user.role ?? "user", user.groups)
    : "user";
  const canResetUsage = Boolean(
    user?.isRoot ||
      user?.isAdmin ||
      effectiveRole === "admin" ||
      effectiveRole === "operator",
  );
  const usersSWR = useSWR<ManagedUser[]>(canAccess ? `${ADMIN_API_BASE}/billing/accounts` : null, jsonFetcher, {
    revalidateOnFocus: false,
  });
  const selected = selectedId ?? usersSWR.data?.[0]?.id;
  const billingSWR = useSWR<BillingAccountResponse>(
    selected ? `${ADMIN_API_BASE}/billing/accounts/${encodeURIComponent(selected)}` : null,
    jsonFetcher,
    { revalidateOnFocus: false },
  );

  const attentionRows = useMemo<AttentionRow[]>(() => {
    return (usersSWR.data ?? []).map((item) => {
      const isSelected = item.id === selected;
      const billing = isSelected
        ? normalizeBilling(billingSWR.data?.billingProfile, billingSWR.data?.quotaState)
        : undefined;
      return {
        ...item,
        displayName: displayName(item),
        billing,
        state: stateFor(item, billing),
        planLabel: billing?.packageName ?? billing?.planId ?? "计费待同步",
        balance: billing?.currentBalance,
        lastActivity: item.created_at ? formatDate(item.created_at) : "—",
      };
    });
  }, [billingSWR.data, selected, usersSWR.data]);

  const filteredRows = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return attentionRows
      .filter((row) => {
        if (!normalized) return true;
        return [row.email, row.id, row.displayName].some((value) =>
          value.toLowerCase().includes(normalized),
        );
      })
      .filter((row) => statusFilter === "all" || row.state === statusFilter)
      .filter((row) => planFilter === "all" || row.planLabel === planFilter)
      .sort((a, b) => {
        const rank: Record<AttentionState, number> = {
          arrears: 0,
          suspended: 1,
          "payg-low": 2,
          "trial-ending": 3,
          syncing: 4,
          normal: 5,
        };
        return rank[a.state] - rank[b.state];
      });
  }, [attentionRows, planFilter, query, statusFilter]);

  const selectedUser = attentionRows.find((row) => row.id === selected);
  const detailUser = billingSWR.data?.user ?? selectedUser;
  const billing = normalizeBilling(billingSWR.data?.billingProfile, billingSWR.data?.quotaState) ?? selectedUser?.billing;
  const subscription =
    billingSWR.data?.subscriptions?.find(
      (s) => s.status === "active" || s.status === "trialing",
    ) ?? billingSWR.data?.subscriptions?.[0];

  const planOptions = Array.from(
    new Set(attentionRows.map((row) => row.planLabel).filter((value) => value !== "计费待同步")),
  );

  const openAction = (nextAction: ActionName) => {
    setResetTarget(nextAction === "reset-monthly-usage" && selected && detailUser?.email ? {id: selected, email: detailUser.email} : null);
    setAction(nextAction);
    setActionValue("");
    setReason("");
    setActionStatus(undefined);
    setActionError(undefined);
  };

  const submitAction = async () => {
    if (!selected || !action) return;
    if (!reason.trim()) {
      setActionError("请填写操作原因，变更会写入审计流水。");
      return;
    }

    const payload: Record<string, unknown> = { reason: reason.trim() };
    if (action === "reset-monthly-usage") {
      if (!canResetUsage || !resetTarget || resetTarget.id !== selected || resetTarget.email !== detailUser?.email) { setActionError("请按邮箱选择可操作的账号"); return; }
      payload.email = resetTarget.email;
    }
    if (action === "plan") payload.planId = actionValue.trim();
    if (action === "grant-trial") {
      payload.planId = actionValue.trim() || "TRIAL-7D";
      payload.days = 7;
    }
    if (action === "quota") payload.remainingIncludedQuota = Number(actionValue);
    if (action === "balance") payload.delta = Number(actionValue);

    if (["plan", "quota", "balance"].includes(action) && !actionValue.trim()) {
      setActionError("请填写变更值。");
      return;
    }

    setActionStatus("提交中…");
    setActionError(undefined);
    try {
      const response = await fetch(`${ADMIN_API_BASE}/billing/accounts/${encodeURIComponent(selected)}/${action}`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(payload),
      });
      const responsePayload = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error((responsePayload as { error?: string } | null)?.error ?? "操作失败");
      }
      setActionStatus("操作已提交，审计记录已写入。");
      await billingSWR.mutate();
      setTimeout(() => setAction(null), 800);
    } catch (error) {
      setActionStatus(undefined);
      setActionError(error instanceof Error ? error.message : "操作失败");
    }
  };

  if (!canAccess) return null;

  if (pathname === "/panel/ops") {
    return <OpsWorkbench users={usersSWR.data ?? []} loading={usersSWR.isLoading} />;
  }

  if (!isAccountsRoute) {
    if (pathname === "/panel/ops/crawler-protection") {
      return null;
    }
    if (pathname === "/panel/ops/ai-bot-policy") {
      return <div className="space-y-5 pb-8"><OpsNavigation active={pathname} /><AiBotPolicyCenter /></div>;
    }
    if (pathname === "/panel/ops/traffic-dispatch") {
      return <div className="space-y-5 pb-8"><OpsNavigation active={pathname} /><OpsTrafficDispatch /></div>;
    }
    if (pathname === "/panel/ops/tracing") {
      return (
        <div className="space-y-5 pb-8">
          <OpsNavigation active={pathname} />
          {isAdmin ? (
            <OpsTracingDebugConsole />
          ) : (
            <section
              className={`${surface} flex min-h-[320px] flex-col items-center justify-center p-8 text-center`}
              role="alert"
            >
              <ShieldCheck className="h-8 w-8 text-[var(--color-danger)]" />
              <h1 className="mt-4 text-xl font-semibold text-[var(--color-heading)]">
                {isZh ? "无权访问链路调试" : "Access Denied: Tracing Debug"}
              </h1>
              <p className="mt-2 max-w-md text-sm leading-6 text-[var(--color-text-muted)]">
                {isZh
                  ? "此页面仅限管理员（admin）访问。如需排查链路采样配置，请联系平台管理员。"
                  : "This page is restricted to administrators (admin). Please contact a platform administrator if you need tracing configuration access."}
              </p>
              <Link
                href="/panel/ops"
                className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[var(--color-primary)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--color-primary-hover)] dark:bg-[var(--color-action)] dark:hover:bg-[var(--color-action-hover)]"
              >
                {isZh ? "返回运营工作台" : "Back to Operations"}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </section>
          )}
        </div>
      );
    }
    if (pathname === "/panel/ops/billing/plans") {
      return <OpsPlanCatalog />;
    }
    if (pathname === "/panel/ops/audit") {
      return <OpsAuditConsole />;
    }
    if (pathname === "/panel/ops/billing/ledger") {
      return <BillingOperationsOverview />;
    }
    const title = pathname.includes("billing/plans")
      ? "套餐与订阅"
      : pathname.includes("billing/ledger")
        ? "账单与对账"
        : pathname.includes("audit")
          ? "审计与系统"
          : "系统管理";
    return <OpsModulePlaceholder title={title} />;
  }

  return (
    <div className="space-y-5 pb-8">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <p className="text-eyebrow font-semibold uppercase tracking-[0.18em] text-[var(--color-primary)]">Operations / account triage</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[var(--color-heading)] sm:text-3xl">账号处置台</h1>
          <p className="mt-1 text-sm text-[var(--color-text-muted)]">快速定位异常账号，完成权益、配额和账务处置。</p>
        </div>
        <div className="flex items-center gap-2 text-xs text-[var(--color-text-subtle)]">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[color:var(--color-surface-border)] bg-[var(--color-surface)] px-3 py-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-[var(--color-success)]" /> 操作全程留痕
          </span>
          <span>数据更新于 {new Intl.DateTimeFormat("zh-CN", { hour: "2-digit", minute: "2-digit" }).format(new Date())}</span>
        </div>
      </div>

      <OpsNavigation active="/panel/ops/accounts" />

      <section className={`${surface} p-4 sm:p-5`} aria-labelledby="account-search-heading">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="min-w-0 flex-1">
            <label id="account-search-heading" htmlFor="ops-account-search" className="sr-only">搜索账号</label>
            <div className="flex items-center gap-3 rounded-xl border border-[color:var(--color-primary-border)] bg-[var(--color-surface)] px-4 py-3 shadow-sm focus-within:ring-2 focus-within:ring-[color:var(--color-primary-muted)]">
              <Search className="h-5 w-5 shrink-0 text-[var(--color-primary)]" />
              <input
                id="ops-account-search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="输入邮箱、UUID 或订阅编号"
                className="min-w-0 flex-1 bg-transparent text-sm text-[var(--color-heading)] outline-none placeholder:text-[var(--color-text-subtle)]"
              />
              {query ? <button type="button" onClick={() => setQuery("")} aria-label="清除搜索"><X className="h-4 w-4 text-[var(--color-text-subtle)]" /></button> : null}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setAdvancedOpen((value) => !value)}
            aria-expanded={advancedOpen}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-[color:var(--color-surface-border)] bg-[var(--color-surface)] px-4 py-3 text-sm font-medium text-[var(--color-text-muted)] transition hover:border-[color:var(--color-primary-border)] hover:text-[var(--color-primary)]"
          >
            <SlidersHorizontal className="h-4 w-4" /> 高级筛选 <ChevronDown className={`h-4 w-4 transition-transform ${advancedOpen ? "rotate-180" : ""}`} />
          </button>
        </div>
        {advancedOpen ? (
          <div className="mt-4 grid gap-3 border-t border-[color:var(--color-surface-border)] pt-4 sm:grid-cols-2 lg:grid-cols-4">
            <label className="space-y-1 text-xs font-medium text-[var(--color-text-muted)]">状态
              <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as typeof statusFilter)} className="w-full rounded-lg border border-[color:var(--color-surface-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-heading)] outline-none focus:border-[color:var(--color-primary)]">
                <option value="all">全部状态</option>
                <option value="arrears">欠费</option>
                <option value="suspended">停机</option>
                <option value="payg-low">历史余额异常</option>
                <option value="trial-ending">试用将到期</option>
                <option value="syncing">计费待同步</option>
              </select>
            </label>
            <label className="space-y-1 text-xs font-medium text-[var(--color-text-muted)]">套餐
              <select value={planFilter} onChange={(event) => setPlanFilter(event.target.value)} className="w-full rounded-lg border border-[color:var(--color-surface-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-heading)] outline-none focus:border-[color:var(--color-primary)]">
                <option value="all">全部套餐</option>
                {planOptions.map((plan) => <option key={plan} value={plan}>{plan}</option>)}
              </select>
            </label>
            <div className="flex items-end sm:col-span-2">
              <button type="button" onClick={() => { setStatusFilter("all"); setPlanFilter("all"); setQuery(""); }} className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-[var(--color-primary)] hover:bg-[var(--color-primary-muted)]"><RefreshCw className="h-4 w-4" /> 重置筛选</button>
            </div>
          </div>
        ) : null}
      </section>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.15fr)_minmax(360px,0.85fr)]">
        <section className={`${surface} overflow-hidden`} aria-labelledby="attention-heading">
          <div className="flex items-center justify-between border-b border-[color:var(--color-surface-border)] px-4 py-4 sm:px-5">
            <div>
              <h2 id="attention-heading" className="text-base font-semibold text-[var(--color-heading)]">需要关注的账号</h2>
              <p className="mt-1 text-xs text-[var(--color-text-subtle)]">优先显示欠费、停机和余额异常账号</p>
            </div>
            <button type="button" onClick={() => usersSWR.mutate()} className="rounded-lg p-2 text-[var(--color-text-subtle)] transition hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-primary)]" aria-label="刷新账号列表"><RefreshCw className={`h-4 w-4 ${usersSWR.isLoading ? "animate-spin" : ""}`} /></button>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-[760px] w-full text-left text-sm">
              <caption className="sr-only">需要关注的账号列表</caption>
              <thead className="bg-[var(--color-surface-muted)] text-xs text-[var(--color-text-muted)]">
                <tr>
                  <th scope="col" className="px-4 py-3 font-medium sm:px-5">状态</th>
                  <th scope="col" className="px-3 py-3 font-medium">用户（邮箱）</th>
                  <th scope="col" className="px-3 py-3 font-medium">套餐</th>
                  <th scope="col" className="px-3 py-3 font-medium">余额</th>
                  <th scope="col" className="px-3 py-3 font-medium">最近活动</th>
                  <th scope="col" className="px-4 py-3 text-right font-medium sm:px-5">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[color:var(--color-surface-border)]">
                {usersSWR.isLoading ? Array.from({ length: 6 }).map((_, index) => <tr key={index} className="animate-pulse"><td colSpan={6} className="px-4 py-5"><div className="h-4 rounded bg-[var(--color-surface-muted)]" /></td></tr>) : null}
                {!usersSWR.isLoading && filteredRows.length === 0 ? <tr><td colSpan={6} className="px-5 py-12 text-center text-sm text-[var(--color-text-muted)]">未找到匹配的账号</td></tr> : null}
                {!usersSWR.isLoading ? filteredRows.slice(0, 10).map((row) => {
                  const isSelected = row.id === selected;
                  return <tr key={row.id} className={`cursor-pointer transition hover:bg-[var(--color-surface-hover)] ${isSelected ? "bg-[var(--color-primary-muted)]/45" : ""}`} onClick={() => setSelectedId(row.id)}>
                    <td className="px-4 py-3 sm:px-5"><span className={`inline-flex whitespace-nowrap rounded-full border px-2 py-1 text-eyebrow font-medium ${stateClass(row.state)}`}>{stateLabel(row.state)}</span></td>
                    <td className="max-w-[220px] px-3 py-3"><div className="truncate font-medium text-[var(--color-heading)]" title={row.displayName}>{row.displayName}</div><div className="truncate text-xs text-[var(--color-text-subtle)]" title={row.email}>{row.email}</div></td>
                    <td className="px-3 py-3 text-[var(--color-text-muted)]">{row.planLabel}</td>
                    <td className={`px-3 py-3 font-medium ${row.balance !== undefined && row.balance < 0 ? "text-[var(--color-danger)]" : "text-[var(--color-heading)]"}`}>{formatMoneyOrPending(row.balance)}</td>
                    <td className="whitespace-nowrap px-3 py-3 text-xs text-[var(--color-text-subtle)]">{row.lastActivity}</td>
                    <td className="px-4 py-3 text-right sm:px-5"><button type="button" onClick={(event) => { event.stopPropagation(); setSelectedId(row.id); }} className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-primary)] hover:text-[var(--color-primary-hover)]">打开处置台 <ArrowRight className="h-3.5 w-3.5" /></button></td>
                  </tr>;
                }) : null}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between border-t border-[color:var(--color-surface-border)] px-4 py-3 text-xs text-[var(--color-text-subtle)] sm:px-5"><span>共 {filteredRows.length} 个账号</span><span>默认显示前 10 条</span></div>
        </section>

        <aside className={`${surface} p-4 sm:p-5`} aria-labelledby="account-preview-heading">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--color-primary-muted)] text-sm font-semibold text-[var(--color-primary)]">{detailUser?.email?.slice(0, 1).toUpperCase() ?? "?"}</div>
              <div className="min-w-0"><h2 id="account-preview-heading" className="truncate text-base font-semibold text-[var(--color-heading)]">{detailUser ? displayName(detailUser) : "选择一个账号"}</h2><p className="truncate text-xs text-[var(--color-text-subtle)]">{detailUser?.email ?? "从左侧列表选择账号"}</p><p className="mt-1 truncate font-mono text-eyebrow text-[var(--color-text-subtle)]">UUID: {detailUser?.id ?? "—"}</p></div>
            </div>
            {detailUser ? <Link href={`/panel/ops/accounts?uuid=${encodeURIComponent(detailUser.id)}`} className="shrink-0 rounded-lg border border-[color:var(--color-surface-border)] px-3 py-2 text-xs font-medium text-[var(--color-text-muted)] hover:border-[color:var(--color-primary-border)] hover:text-[var(--color-primary)]">查看详情 <ArrowRight className="ml-1 inline h-3.5 w-3.5" /></Link> : null}
          </div>

          <div className="mt-5 border-t border-[color:var(--color-surface-border)] pt-4">
            <div className="flex items-center justify-between"><h3 className="text-sm font-semibold text-[var(--color-heading)]">订阅与套餐</h3><span className={`rounded-full px-2 py-1 text-eyebrow font-medium ${stateClass(selectedUser?.state ?? "syncing")}`}>{stateLabel(selectedUser?.state ?? "syncing")}</span></div>
            <dl className="mt-3 grid grid-cols-2 gap-x-5 gap-y-3 text-sm"><div><dt className="text-xs text-[var(--color-text-subtle)]">当前套餐</dt><dd className="mt-1 font-medium text-[var(--color-heading)]">{billing?.packageName ?? billing?.planId ?? "计费待同步"}</dd></div><div><dt className="text-xs text-[var(--color-text-subtle)]">订阅状态</dt><dd className="mt-1 font-medium text-[var(--color-heading)]">{subscription ? `${subscription.status ?? "—"}${subscription.provider ? ` · ${subscription.provider === "apple" ? "Apple App Store" : subscription.provider === "google_play" || subscription.provider === "google" ? "Google Play" : "Stripe"}` : ""}${subscription.environment ? ` (${subscription.environment})` : ""}` : "—"}</dd></div><div><dt className="text-xs text-[var(--color-text-subtle)]">订阅编号</dt><dd className="mt-1 truncate font-mono text-xs text-[var(--color-text-muted)]" title={subscription?.externalId}>{subscription?.externalId ?? "—"}</dd></div><div><dt className="text-xs text-[var(--color-text-subtle)]">有效期</dt><dd className="mt-1 font-medium text-[var(--color-heading)]">{formatDate(subscription?.currentPeriodEnd)}</dd></div></dl>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
            <div className="rounded-xl border border-[color:var(--color-surface-border)] p-4"><div className="flex items-center justify-between"><h3 className="text-sm font-semibold text-[var(--color-heading)]">账户概览</h3><WalletCards className="h-4 w-4 text-[var(--color-primary)]" /></div><dl className="mt-3 space-y-3 text-sm"><div className="flex items-center justify-between"><dt className="text-[var(--color-text-muted)]">账户余额</dt><dd className={`font-semibold ${billing?.currentBalance !== undefined && billing.currentBalance < 0 ? "text-[var(--color-danger)]" : "text-[var(--color-heading)]"}`}>{formatMoneyOrPending(billing?.currentBalance)}</dd></div><div className="flex items-center justify-between"><dt className="text-[var(--color-text-muted)]">剩余配额</dt><dd className="font-medium text-[var(--color-heading)]">{formatBytes(billing?.remainingIncludedQuota)}</dd></div><div className="flex items-center justify-between"><dt className="text-[var(--color-text-muted)]">账务状态</dt><dd className="font-medium text-[var(--color-heading)]">{billing?.suspendState === "active" ? "正常" : billing?.suspendState === "suspended" ? "已停机" : "状态未知"}</dd></div><div className="flex items-center justify-between"><dt className="text-[var(--color-text-muted)]">代理访问</dt><dd className="font-medium text-[var(--color-heading)]">{networkAccessLabel(billingSWR.data?.networkAccessState, billingSWR.data?.networkAccessReason, true)}</dd></div></dl></div>
            <div className="rounded-xl border border-[color:var(--color-warning-muted)] bg-[var(--color-warning-muted)]/20 p-4"><div className="flex items-center justify-between"><h3 className="text-sm font-semibold text-[var(--color-heading)]">账号操作</h3><Settings2 className="h-4 w-4 text-[var(--color-warning)]" /></div><div className="mt-3 grid gap-2"><ActionButton icon={Package} label="指派套餐" onClick={() => openAction("plan")} primary /><ActionButton icon={Gift} label="发放试用" onClick={() => openAction("grant-trial")} /><ActionButton icon={Gauge} label="调整配额" onClick={() => openAction("quota")} />{canResetUsage && selectedId && selectedUser ? <ActionButton icon={RefreshCw} label="重置本月配额用量" onClick={() => openAction("reset-monthly-usage")} /> : null}<div className="mt-1 border-t border-[color:var(--color-warning-muted)] pt-2"><ActionButton icon={CircleDollarSign} label="调整余额" onClick={() => openAction("balance")} /><ActionButton icon={Ban} label="清欠费" onClick={() => openAction("clear-arrears")} /></div><p className="pt-1 text-center text-eyebrow text-[var(--color-warning-foreground)]">所有变更必须填写原因</p></div></div>
          </div>

          <div className="mt-4 rounded-xl bg-[var(--color-surface-muted)] p-4"><div className="flex items-center justify-between"><h3 className="text-sm font-semibold text-[var(--color-heading)]">最近操作审计</h3><Link href={`/panel/ops/audit?target=${encodeURIComponent(detailUser?.id ?? "")}`} className="text-xs font-semibold text-[var(--color-primary)]">查看全部</Link></div>{billingSWR.data?.ledger?.slice(0, 3).map((entry) => <div key={entry.id ?? `${entry.entryType}-${entry.createdAt}`} className="mt-3 flex items-center justify-between gap-3 text-xs"><span className="truncate text-[var(--color-text-muted)]">{entry.entryType ?? "账务变更"}</span><span className="font-medium text-[var(--color-heading)]">{entry.amountDelta !== undefined ? formatMoneyOrPending(entry.amountDelta) : "待同步"}</span><span className="shrink-0 text-[var(--color-text-subtle)]">{formatDate(entry.createdAt)}</span></div>)}{!billingSWR.data?.ledger?.length ? <p className="mt-3 text-xs text-[var(--color-text-subtle)]">暂无账号级操作记录</p> : null}</div>
        </aside>
      </div>

      {action ? <ActionDialog accountEmail={resetTarget?.email ?? detailUser?.email ?? ""} action={action} value={actionValue} reason={reason} status={actionStatus} error={actionError} onValueChange={setActionValue} onReasonChange={setReason} onClose={() => setAction(null)} onSubmit={submitAction} /> : null}
    </div>
  );
}

function ActionButton({ icon: Icon, label, onClick, primary = false }: { icon: LucideIcon; label: string; onClick: () => void; primary?: boolean }) {
  return <button type="button" onClick={onClick} className={`inline-flex min-h-9 items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition ${primary ? "bg-[var(--color-primary)] text-white hover:bg-[var(--color-primary-hover)] dark:bg-[var(--color-action)] dark:hover:bg-[var(--color-action-hover)]" : "border border-[color:var(--color-surface-border)] bg-[var(--color-surface)] text-[var(--color-text-muted)] hover:border-[color:var(--color-primary-border)] hover:text-[var(--color-primary)]"}`}><Icon className="h-4 w-4" />{label}</button>;
}

function OpsModulePlaceholder({ title }: { title: string }) {
  return <div className="space-y-5 pb-8"><section className={`${surface} flex min-h-[420px] flex-col items-center justify-center p-8 text-center`}><Settings2 className="h-8 w-8 text-[var(--color-primary)]" /><h1 className="mt-4 text-2xl font-semibold text-[var(--color-heading)]">{title}</h1><p className="mt-2 max-w-md text-sm leading-6 text-[var(--color-text-muted)]">页面骨架已接入运营导航，后续接入对应的分页查询、写操作和审计详情。</p><Link href="/panel/ops/accounts" className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[var(--color-primary)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--color-primary-hover)] dark:bg-[var(--color-action)] dark:hover:bg-[var(--color-action-hover)]">返回账号处置台 <ArrowRight className="h-4 w-4" /></Link></section></div>;
}

function OpsNavigation({ active }: { active: string }) {
  const user = useUserStore((state) => state.user);
  const { language } = useLanguage();
  const isZh = language !== "en";
  const isAdmin = user
    ? resolveAccess(user, { requireLogin: true, roles: ["admin"] }).allowed
    : false;
  const visibleItems = navItems.filter((item) => !item.adminOnly || isAdmin);
  return (
    <nav
      className="flex flex-nowrap gap-1 overflow-x-auto rounded-xl border border-[color:var(--color-surface-border)] bg-[var(--color-surface-muted)] p-1"
      aria-label={isZh ? "运营模块" : "Operations modules"}
    >
      {visibleItems.map(({ href, labelZh, labelEn, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          className={`inline-flex min-h-[44px] shrink-0 whitespace-nowrap items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition ${active === href ? "bg-[var(--color-surface)] text-[var(--color-primary)] shadow-sm" : "text-[var(--color-text-muted)] hover:bg-[var(--color-surface)] hover:text-[var(--color-heading)]"}`}
        >
          <Icon className="h-4 w-4 shrink-0" />
          {isZh ? labelZh : labelEn}
        </Link>
      ))}
    </nav>
  );
}

function OpsWorkbench({ users, loading }: { users: ManagedUser[]; loading: boolean }) {
  const user = useUserStore((state) => state.user);
  const isAdmin = user
    ? resolveAccess(user, { requireLogin: true, roles: ["admin"] }).allowed
    : false;
  const overviewSWR = useSWR<OperationsOverviewResponse>(`${ADMIN_API_BASE}/billing/overview`, jsonFetcher, { revalidateOnFocus: false });
  const overview = overviewSWR.data;
  const activeUsers = users.filter((item) => item.active !== false).length;
  return <div className="space-y-5 pb-8">
    <div className="flex flex-col gap-3 xl:flex-row xl:items-end xl:justify-between"><div><p className="text-eyebrow font-semibold uppercase tracking-[0.18em] text-[var(--color-primary)]">Operations / signal tower</p><h1 className="mt-1 text-2xl font-semibold tracking-tight text-[var(--color-heading)] sm:text-3xl">运营工作台</h1><p className="mt-1 text-sm text-[var(--color-text-muted)]">先看经营状态，再处理最需要关注的账号和账务异常。</p></div><span className="inline-flex w-fit items-center gap-2 rounded-full border border-[color:var(--color-surface-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs text-[var(--color-text-muted)]"><ShieldCheck className="h-3.5 w-3.5 text-[var(--color-success)]" />运营角色可见 · 变更全量审计</span></div>
    <OpsNavigation active="/panel/ops" />
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4"><OverviewMetric icon={TrendingUp} label="MRR" value={overview?.mrr !== undefined ? formatMoney(overview.mrr) : "待同步"} hint="计费聚合数据" tone="blue" /><OverviewMetric icon={Users} label="活跃订阅" value={loading ? "加载中" : overview?.activeSubscriptions !== undefined ? String(overview.activeSubscriptions) : String(activeUsers)} hint="订阅与账号活跃状态" tone="green" /><OverviewMetric icon={CircleDollarSign} label="欠费金额" value={overview?.arrearsAmount !== undefined ? formatMoney(overview.arrearsAmount) : "待同步"} hint="账本欠费汇总" tone="red" /><OverviewMetric icon={ClipboardCheck} label="待处理事项" value={overview?.pendingActions !== undefined ? String(overview.pendingActions) : "待同步"} hint="账单异常与审批队列" tone="orange" /></div>
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(300px,0.65fr)]"><section className={`${surface} p-5`}><div className="flex items-start justify-between"><div><h2 className="text-base font-semibold text-[var(--color-heading)]">经营趋势</h2><p className="mt-1 text-xs text-[var(--color-text-subtle)]">活跃账号、新增账号与流失账号 · 数据待同步</p></div><LineChart className="h-5 w-5 text-[var(--color-primary)]" /></div><div className="mt-6 flex h-56 items-center justify-center rounded-xl border border-dashed border-[color:var(--color-surface-border)] bg-[var(--color-surface-muted)] text-sm text-[var(--color-text-subtle)]">趋势聚合接口接入后展示近 7 天曲线</div></section><section className={`${surface} p-5`}><div className="flex items-center justify-between"><div><h2 className="text-base font-semibold text-[var(--color-heading)]">快捷处置</h2><p className="mt-1 text-xs text-[var(--color-text-subtle)]">从异常直接进入账号工作流</p></div><Activity className="h-5 w-5 text-[var(--color-primary)]" /></div><div className="mt-5 space-y-3"><QuickAction href="/panel/ops/accounts" label="检索并处置账号" detail={`${users.length} 个账号可检索`} icon={Search} /><QuickAction href="/panel/ops/billing/ledger" label="检查账单异常" detail="打开计费运营总览" icon={ReceiptText} /><QuickAction href="/panel/ops/audit" label="查看变更审计" detail="按操作者和目标账号筛选" icon={FileClock} /><QuickAction href="/panel/ops/traffic-dispatch" label="手动流量调度" detail="滚动升级排水与慢节点紧急切流" icon={ArrowLeftRight} />{isAdmin ? <QuickAction href="/panel/ops/tracing" label="链路调试 (Admin)" detail="内网热切换 APM 采样，TTL 自动关闭" icon={Bug} /> : null}</div></section></div>
    <div className="grid gap-5 xl:grid-cols-2"><section className={`${surface} p-5`}><div className="flex items-center justify-between"><div><h2 className="text-base font-semibold text-[var(--color-heading)]">近期审计记录</h2><p className="mt-1 text-xs text-[var(--color-text-subtle)]">所有金额和权益变更都必须可追溯</p></div><Link href="/panel/ops/audit" className="text-xs font-semibold text-[var(--color-primary)]">查看全部 <ArrowRight className="ml-1 inline h-3.5 w-3.5" /></Link></div><EmptyPanel icon={FileClock} label="暂无可展示的审计记录" /></section><section className={`${surface} p-5`}><div className="flex items-center justify-between"><div><h2 className="text-base font-semibold text-[var(--color-heading)]">用量 TopN</h2><p className="mt-1 text-xs text-[var(--color-text-subtle)]">按账号或租户查看资源消耗</p></div><BarChart3 className="h-5 w-5 text-[var(--color-primary)]" /></div><EmptyPanel icon={BarChart3} label="用量聚合接口接入后展示" /></section></div>
  </div>;
}

function formatCurrencyMinorMap(map?: Record<string, number>) {
  if (!map) return "—";
  const entries = Object.entries(map).filter(([, value]) => Number.isFinite(value));
  if (!entries.length) return "0.00";
  return entries.map(([ccy, minor]) => `${ccy} ${(minor / 100).toFixed(2)}`).join(" · ");
}

export function BillingOperationsOverview() {
  const [profileFilter, setProfileFilter] = useState<"all" | "hk" | "us" | "app">("all");
  const [reconcilingAccountId, setReconcilingAccountId] = useState<string | null>(null);
  const [reconcileMessage, setReconcileMessage] = useState<string | null>(null);
  const [reconcileError, setReconcileError] = useState<string | null>(null);
  const recQuery = profileFilter === "all" ? "" : `?stripeProfile=${profileFilter}`;
  const recExportHref = `${ADMIN_API_BASE}/billing/reconciliation${recQuery ? `${recQuery}&format=csv` : "?format=csv"}`;
  const ledgerSWR = useSWR<BillingLedgerResponse>(`${ADMIN_API_BASE}/billing/ledger`, jsonFetcher, { revalidateOnFocus: false });
  const recSWR = useSWR<BillingReconciliationResponse>(`${ADMIN_API_BASE}/billing/reconciliation${recQuery}`, jsonFetcher, { revalidateOnFocus: false });
  const cashflow = ledgerSWR.data?.cashflow;
  const rows = ledgerSWR.data?.items ?? [];
  const appSubscriptions = ledgerSWR.data?.appSubscriptions ?? [];
  const recRows = Array.isArray(recSWR.data?.items) ? recSWR.data.items : [];
  const tagSummary = recSWR.data?.summary?.byTag ?? {};
  const tagEntries = Object.entries(tagSummary);

  const reconcileAccount = async (accountId?: string, email?: string) => {
    if (!accountId) return;
    setReconcilingAccountId(accountId);
    setReconcileMessage(null);
    setReconcileError(null);
    try {
      const response = await fetch(
        `${ADMIN_API_BASE}/billing/accounts/${encodeURIComponent(accountId)}/reconcile-subscriptions`,
        {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({ reason: "ops_billing_ledger_audit" }),
        },
      );
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { message?: string; error?: string };
        throw new Error(body.message || body.error || `HTTP ${response.status}`);
      }
      await Promise.all([ledgerSWR.mutate(), recSWR.mutate()]);
      setReconcileMessage(`已完成复核同步：${email || accountId}`);
    } catch (error) {
      setReconcileError(error instanceof Error ? error.message : "复核同步失败");
    } finally {
      setReconcilingAccountId(null);
    }
  };

  const providerBadge = (provider?: string) =>
    provider === "apple"
      ? "Apple App Store"
      : provider === "google_play" || provider === "google"
        ? "Google Play"
        : provider || "—";

  const auditStatusMeta = (status?: string): { label: string; cls: string } => {
    switch (status) {
      case "exception_ungranted":
        return { label: "待复核同步", cls: "border-orange-200 bg-orange-50 text-orange-700" };
      case "sandbox_active":
        return { label: "沙盒生效中", cls: "border-amber-200 bg-amber-50 text-amber-700" };
      case "active":
        return { label: "已同步放行", cls: "border-emerald-200 bg-emerald-50 text-emerald-700" };
      case "superseded":
        return { label: "已被高阶套餐覆盖", cls: "border-sky-200 bg-sky-50 text-sky-700" };
      case "expired":
        return { label: "已到期", cls: "border-slate-200 bg-slate-50 text-slate-600" };
      case "revoked":
        return { label: "已撤销", cls: "border-red-200 bg-red-50 text-red-700" };
      default:
        return { label: status || "—", cls: "border-slate-200 bg-slate-50 text-slate-600" };
    }
  };

  return <div className="space-y-5 pb-8"><div className="flex flex-col gap-3 xl:flex-row xl:items-end xl:justify-between"><div><p className="text-eyebrow font-semibold uppercase tracking-[0.18em] text-[var(--color-primary)]">Operations / billing control</p><h1 className="mt-1 text-2xl font-semibold tracking-tight text-[var(--color-heading)] sm:text-3xl">计费运营总览</h1><p className="mt-1 text-sm text-[var(--color-text-muted)]">以对账可信度为起点，快速定位异常与影响范围。</p></div><a href={recExportHref} download className="inline-flex w-fit items-center gap-2 rounded-lg bg-[var(--color-primary)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--color-primary-hover)] dark:bg-[var(--color-action)] dark:hover:bg-[var(--color-action-hover)]"><Download className="h-4 w-4" />对账导出</a></div><OpsNavigation active="/panel/ops/billing/ledger" />{reconcileMessage ? <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-700" role="status">{reconcileMessage}</p> : null}{reconcileError ? <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700" role="alert">{reconcileError}</p> : null}<div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4"><OverviewMetric icon={WalletCards} label="今日收款" value={cashflow?.collected !== undefined ? formatMoneyOrPending(cashflow.collected) : "待同步"} hint="支付服务汇总" tone="green" /><OverviewMetric icon={AlertTriangle} label="待入账异常" value={cashflow?.unposted !== undefined ? String(cashflow.unposted) : "待同步"} hint="充值入账状态" tone="red" /><OverviewMetric icon={CircleDollarSign} label="欠费金额" value={cashflow?.chargedOut !== undefined ? formatMoneyOrPending(cashflow.chargedOut) : "待同步"} hint="账本欠费汇总" tone="red" /><OverviewMetric icon={Users} label="需人工复核" value={ledgerSWR.data?.pendingApprovals ? String(ledgerSWR.data.pendingApprovals.length) : "待同步"} hint="审批队列" tone="orange" /></div><section className={`${surface} overflow-hidden`}><div className="flex flex-col gap-3 border-b border-[color:var(--color-surface-border)] px-5 py-4 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="text-base font-semibold text-[var(--color-heading)]">App 端内置订阅审核</h2><p className="mt-1 text-xs text-[var(--color-text-subtle)]">核对 Apple App Store（含 Sandbox）与 Google Play 订阅是否已同步放行到账号权益</p></div><button type="button" onClick={() => ledgerSWR.mutate()} className="rounded-lg p-2 text-[var(--color-text-subtle)] hover:bg-[var(--color-surface-muted)]" aria-label="刷新 App 订阅"><RefreshCw className={`h-4 w-4 ${ledgerSWR.isLoading ? "animate-spin" : ""}`} /></button></div><div className="overflow-x-auto"><table className="min-w-[900px] w-full text-left text-sm"><caption className="sr-only">App 端内置订阅审核列表</caption><thead className="bg-[var(--color-surface-muted)] text-xs text-[var(--color-text-muted)]"><tr><th className="px-5 py-3 font-medium">账户</th><th className="px-3 py-3 font-medium">订阅渠道 / 环境</th><th className="px-3 py-3 font-medium">套餐</th><th className="px-3 py-3 font-medium">交易参考号</th><th className="px-3 py-3 font-medium">订阅状态</th><th className="px-3 py-3 font-medium">权益同步状态</th><th className="px-3 py-3 font-medium">有效期</th><th className="px-5 py-3 text-right font-medium">审核操作</th></tr></thead><tbody className="divide-y divide-[color:var(--color-surface-border)]">{appSubscriptions.length ? appSubscriptions.map((sub) => { const audit = auditStatusMeta(sub.auditStatus); return <tr key={sub.subscriptionId ?? sub.externalId}><td className="px-5 py-3 text-xs text-[var(--color-heading)]">{sub.accountEmail || sub.accountId || "—"}</td><td className="px-3 py-3 text-xs"><span className="font-medium text-[var(--color-heading)]">{providerBadge(sub.provider)}</span>{sub.environment ? <span className={`ml-1.5 rounded-full px-1.5 py-0.5 text-[11px] ${sub.environment === "Sandbox" ? "bg-amber-50 text-amber-700" : "bg-sky-50 text-sky-700"}`}>{sub.environment}</span> : null}</td><td className="px-3 py-3 text-xs font-medium text-[var(--color-heading)]">{sub.planId || "—"}</td><td className="px-3 py-3 font-mono text-xs text-[var(--color-text-muted)]">{sub.transactionId || sub.externalId || "—"}</td><td className="px-3 py-3 text-xs text-[var(--color-text-muted)]">{sub.status || "—"}</td><td className="px-3 py-3"><span className={`rounded-full border px-2 py-0.5 text-eyebrow ${audit.cls}`}>{audit.label}</span></td><td className="px-3 py-3 text-xs text-[var(--color-text-muted)]">{sub.expiresAt ? sub.expiresAt.slice(0, 10) : "—"}</td><td className="px-5 py-3 text-right"><div className="inline-flex items-center gap-2"><button type="button" disabled={!sub.accountId || reconcilingAccountId === sub.accountId} onClick={() => reconcileAccount(sub.accountId, sub.accountEmail)} className="rounded-lg border border-[color:var(--color-primary-border)] px-2.5 py-1 text-xs font-medium text-[var(--color-primary)] hover:bg-[var(--color-primary-muted)]/40 disabled:opacity-50">{reconcilingAccountId === sub.accountId ? "同步中…" : "复核同步"}</button><Link href="/panel/management" className="rounded-lg border border-[color:var(--color-surface-border)] px-2.5 py-1 text-xs font-medium text-[var(--color-text-muted)] hover:text-[var(--color-heading)]">查看账户</Link></div></td></tr>; }) : <tr><td colSpan={8}><EmptyPanel icon={ReceiptText} label={ledgerSWR.isLoading ? "App 订阅加载中" : "暂无 App 端内置订阅记录"} compact /></td></tr>}</tbody></table></div></section><section className={`${surface} overflow-hidden`}><div className="flex flex-col gap-3 border-b border-[color:var(--color-surface-border)] px-5 py-4 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="text-base font-semibold text-[var(--color-heading)]">多主体财务对账（HK / US / App 标签汇总）</h2><p className="mt-1 text-xs text-[var(--color-text-subtle)]">按收款主体与对账标签隔离统计（用户前台无感知路由）</p></div><div className="flex flex-wrap items-center gap-2">{([["all", "全部主体"], ["hk", "HK（Plus / APAC）"], ["us", "US（Pro+ / US 边缘）"], ["app", "App 内置订阅 (Apple / Play)"]] as const).map(([key, label]) => <button key={key} type="button" onClick={() => setProfileFilter(key)} className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${profileFilter === key ? "border-[color:var(--color-primary)] bg-[var(--color-primary-muted)] text-[var(--color-primary)]" : "border-[color:var(--color-surface-border)] text-[var(--color-text-muted)] hover:text-[var(--color-heading)]"}`}>{label}</button>)}<button type="button" onClick={() => recSWR.mutate()} className="rounded-lg p-2 text-[var(--color-text-subtle)] hover:bg-[var(--color-surface-muted)]" aria-label="刷新对账"><RefreshCw className={`h-4 w-4 ${recSWR.isLoading ? "animate-spin" : ""}`} /></button></div></div><div className="grid gap-3 border-b border-[color:var(--color-surface-border)] p-5 md:grid-cols-2 xl:grid-cols-3">{tagEntries.length ? tagEntries.map(([tag, bucket]) => <div key={tag} className="rounded-xl border border-[color:var(--color-surface-border)] bg-[var(--color-surface-muted)]/40 p-4 text-xs"><div className="flex items-center justify-between gap-2"><span className="font-mono font-semibold text-[var(--color-heading)]">{tag}</span><span className="rounded-full bg-[var(--color-primary-muted)] px-2 py-0.5 text-[11px] font-medium text-[var(--color-primary)]">{bucket?.count ?? 0} 笔</span></div><div className="mt-3 space-y-1 text-[var(--color-text-muted)]"><div className="flex justify-between gap-2"><span>实收总额</span><span className="font-medium text-[var(--color-heading)]">{formatCurrencyMinorMap(bucket?.grossMinorByCurrency)}</span></div><div className="flex justify-between gap-2"><span>退款</span><span>{formatCurrencyMinorMap(bucket?.refundedMinorByCurrency)}</span></div><div className="flex justify-between gap-2"><span>净额</span><span className="font-semibold text-[var(--color-success)]">{formatCurrencyMinorMap(bucket?.netMinorByCurrency)}</span></div></div></div>) : <div className="col-span-full rounded-xl border border-dashed border-[color:var(--color-surface-border)] p-4 text-xs text-[var(--color-text-subtle)]">{recSWR.isLoading ? "正在加载多主体对账汇总..." : "当前筛选条件下暂无已打标账单（预设标签：FIN-HK-PLUS-APAC / FIN-US-PRO-EDGE / APP-APPLE-IAP）"}</div>}</div><div className="overflow-x-auto"><table className="min-w-[820px] w-full text-left text-sm"><caption className="sr-only">多主体财务对账明细</caption><thead className="bg-[var(--color-surface-muted)] text-xs text-[var(--color-text-muted)]"><tr><th className="px-5 py-3 font-medium">时间</th><th className="px-3 py-3 font-medium">收款主体</th><th className="px-3 py-3 font-medium">对账标签</th><th className="px-3 py-3 font-medium">业务线 / 地区</th><th className="px-3 py-3 font-medium">套餐</th><th className="px-3 py-3 font-medium">账户</th><th className="px-3 py-3 font-medium">账单金额</th><th className="px-5 py-3 text-right font-medium">状态</th></tr></thead><tbody className="divide-y divide-[color:var(--color-surface-border)]">{recRows.length ? recRows.slice(0, 15).map((item) => <tr key={item.invoiceId ?? item.providerInvoiceId}><td className="px-5 py-3 text-xs text-[var(--color-text-muted)]">{item.issuedAt ? item.issuedAt.slice(0, 19).replace("T", " ") : "—"}</td><td className="px-3 py-3 text-xs font-semibold uppercase text-[var(--color-heading)]">{item.stripeProfile || "hk"}</td><td className="px-3 py-3 font-mono text-xs text-[var(--color-primary)]">{item.reconciliationTag || "—"}</td><td className="px-3 py-3 text-xs text-[var(--color-text-muted)]">{item.businessLine || "—"}{item.regionScope ? ` · ${item.regionScope}` : ""}</td><td className="px-3 py-3 text-xs text-[var(--color-heading)]">{item.planId || "—"}</td><td className="px-3 py-3 text-xs text-[var(--color-text-muted)]">{item.accountEmail || item.accountId || "—"}</td><td className="px-3 py-3 font-medium text-[var(--color-heading)]">{item.currency || "USD"} {((item.netMinor ?? item.amountMinor ?? 0) / 100).toFixed(2)}</td><td className="px-5 py-3 text-right text-xs text-[var(--color-text-muted)]">{item.status || "—"}</td></tr>) : <tr><td colSpan={8}><EmptyPanel icon={ReceiptText} label={recSWR.isLoading ? "对账明细加载中" : "暂无多主体对账流水"} compact /></td></tr>}</tbody></table></div></section><div className="grid gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(300px,0.65fr)]"><section className={`${surface} overflow-hidden`}><div className="flex items-center justify-between border-b border-[color:var(--color-surface-border)] px-5 py-4"><div><h2 className="text-base font-semibold text-[var(--color-heading)]">账单例外</h2><p className="mt-1 text-xs text-[var(--color-text-subtle)]">优先处理支付成功但账本状态未闭环的记录</p></div><button type="button" onClick={() => ledgerSWR.mutate()} className="rounded-lg p-2 text-[var(--color-text-subtle)] hover:bg-[var(--color-surface-muted)]" aria-label="刷新账单"><RefreshCw className={`h-4 w-4 ${ledgerSWR.isLoading ? "animate-spin" : ""}`} /></button></div><div className="flex items-center gap-2 border-b border-[color:var(--color-surface-border)] px-5 py-3 text-xs text-[var(--color-text-muted)]"><ListFilter className="h-4 w-4" />日期、异常类型、账务状态、处理状态和金额区间</div><div className="overflow-x-auto"><table className="min-w-[760px] w-full text-left text-sm"><caption className="sr-only">账单例外列表</caption><thead className="bg-[var(--color-surface-muted)] text-xs text-[var(--color-text-muted)]"><tr><th className="px-5 py-3 font-medium">支付参考号</th><th className="px-3 py-3 font-medium">账户</th><th className="px-3 py-3 font-medium">异常类型</th><th className="px-3 py-3 font-medium">金额</th><th className="px-3 py-3 font-medium">账务状态</th><th className="px-5 py-3 text-right font-medium">处理</th></tr></thead><tbody className="divide-y divide-[color:var(--color-surface-border)]">{rows.length ? rows.slice(0, 10).map((row) => <tr key={`${row.paymentReference}-${row.updatedAt}`}><td className="px-5 py-3 font-mono text-xs text-[var(--color-heading)]">{row.paymentReference ?? "—"}</td><td className="px-3 py-3 text-xs text-[var(--color-text-muted)]">{row.accountEmail ?? "—"}</td><td className="px-3 py-3"><span className="rounded-full border border-orange-200 bg-orange-50 px-2 py-1 text-eyebrow text-orange-700">{row.exceptionType ?? "待确认"}</span></td><td className="px-3 py-3 font-medium text-[var(--color-heading)]">{row.amount !== undefined ? formatMoneyOrPending(row.amount) : "待同步"}</td><td className="px-3 py-3 text-xs text-[var(--color-text-muted)]">{row.ledgerStatus ?? "—"}</td><td className="px-5 py-3 text-right"><button type="button" disabled={!row.accountId || reconcilingAccountId === row.accountId} onClick={() => reconcileAccount(row.accountId, row.accountEmail)} className="rounded-lg border border-[color:var(--color-surface-border)] px-3 py-1.5 text-xs font-medium text-[var(--color-text-muted)] hover:border-[color:var(--color-primary-border)] hover:text-[var(--color-primary)] disabled:opacity-50">{reconcilingAccountId === row.accountId ? "核对中…" : "核对"}</button></td></tr>) : <tr><td colSpan={6}><EmptyPanel icon={ReceiptText} label={ledgerSWR.isLoading ? "账单数据加载中" : "暂无账单例外，或账单接口待接入"} /></td></tr>}</tbody></table></div></section><aside className="space-y-5"><section className={`${surface} p-5`}><div className="flex items-center justify-between"><h2 className="text-base font-semibold text-[var(--color-heading)]">本日资金流</h2><WalletCards className="h-5 w-5 text-[var(--color-success)]" /></div><div className="mt-4 space-y-3 text-sm"><CashflowRow label="收款总额" value={cashflow?.collected !== undefined ? formatMoneyOrPending(cashflow.collected) : "待同步"} /><CashflowRow label="已入账金额" value={cashflow?.credited !== undefined ? formatMoneyOrPending(cashflow.credited) : "待同步"} /><CashflowRow label="退款金额" value={cashflow?.refunded !== undefined ? formatMoneyOrPending(cashflow.refunded) : "待同步"} danger /><CashflowRow label="未入账金额" value={cashflow?.unposted !== undefined ? formatMoneyOrPending(cashflow.unposted) : "待同步"} danger /></div><div className="mt-4 flex items-center justify-between border-t border-[color:var(--color-surface-border)] pt-4 text-sm"><span className="text-[var(--color-text-muted)]">对账可信度</span><strong className="text-[var(--color-success)]">{cashflow?.reconciliationRate !== undefined ? `${cashflow.reconciliationRate.toFixed(2)}%` : "待同步"}</strong></div></section><section className={`${surface} p-5`}><div className="flex items-center justify-between"><h2 className="text-base font-semibold text-[var(--color-heading)]">需审批的变更</h2><span className="rounded-full bg-[var(--color-primary-muted)] px-2 py-1 text-eyebrow font-semibold text-[var(--color-primary)]">{ledgerSWR.data?.pendingApprovals?.length ?? "—"}</span></div>{ledgerSWR.data?.pendingApprovals?.length ? ledgerSWR.data.pendingApprovals.slice(0, 3).map((item) => <div key={`${item.title}-${item.createdAt}`} className="mt-3 rounded-lg border border-[color:var(--color-surface-border)] p-3 text-xs"><p className="font-semibold text-[var(--color-heading)]">{item.title ?? "待审批变更"}</p><p className="mt-1 text-[var(--color-text-muted)]">{item.target ?? "—"} · {item.requestedBy ?? "—"}</p></div>) : <EmptyPanel icon={ClipboardCheck} label="暂无待审批变更" compact />}</section></aside></div><section className={`${surface} flex items-center gap-3 p-4 text-sm`}><AlertTriangle className="h-5 w-5 shrink-0 text-[var(--color-warning)]" /><p className="text-[var(--color-text-muted)]">订阅入账、退款审核和对账必须形成闭环；链路未通过前，任何“已入账”状态均以账本事实为准。</p></section></div>;
}

function OverviewMetric({ icon: Icon, label, value, hint, tone }: { icon: LucideIcon; label: string; value: string; hint: string; tone: "blue" | "green" | "red" | "orange" }) {
  const toneClass = { blue: "text-blue-600 bg-blue-50", green: "text-emerald-600 bg-emerald-50", red: "text-red-600 bg-red-50", orange: "text-orange-600 bg-orange-50" }[tone];
  return <section className={`${surface} p-4`}><div className="flex items-start justify-between"><div><p className="text-xs text-[var(--color-text-muted)]">{label}</p><p className="mt-2 text-2xl font-semibold tracking-tight text-[var(--color-heading)]">{value}</p><p className="mt-2 text-eyebrow text-[var(--color-text-subtle)]">{hint}</p></div><span className={`flex h-10 w-10 items-center justify-center rounded-xl ${toneClass}`}><Icon className="h-5 w-5" /></span></div></section>;
}

function QuickAction({ href, label, detail, icon: Icon }: { href: string; label: string; detail: string; icon: LucideIcon }) {
  return <Link href={href} className="flex items-center gap-3 rounded-xl border border-[color:var(--color-surface-border)] p-3 transition hover:border-[color:var(--color-primary-border)] hover:bg-[var(--color-primary-muted)]/30"><span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--color-primary-muted)] text-[var(--color-primary)]"><Icon className="h-4 w-4" /></span><span className="min-w-0 flex-1"><span className="block text-sm font-medium text-[var(--color-heading)]">{label}</span><span className="mt-0.5 block truncate text-xs text-[var(--color-text-subtle)]">{detail}</span></span><ArrowRight className="h-4 w-4 text-[var(--color-text-subtle)]" /></Link>;
}

function EmptyPanel({ icon: Icon, label, compact = false }: { icon: LucideIcon; label: string; compact?: boolean }) {
  return <div className={`${compact ? "py-5" : "py-12"} flex flex-col items-center justify-center text-center`}><Icon className="h-6 w-6 text-[var(--color-text-subtle)]" /><p className="mt-2 text-xs text-[var(--color-text-subtle)]">{label}</p></div>;
}

function CashflowRow({ label, value, danger = false }: { label: string; value: string; danger?: boolean }) {
  return <div className="flex items-center justify-between gap-3"><span className="text-[var(--color-text-muted)]">{label}</span><span className={`font-medium ${danger ? "text-[var(--color-danger)]" : "text-[var(--color-heading)]"}`}>{value}</span></div>;
}

function ActionDialog({ accountEmail, action, value, reason, status, error, onValueChange, onReasonChange, onClose, onSubmit }: { accountEmail: string; action: ActionName; value: string; reason: string; status?: string; error?: string; onValueChange: (value: string) => void; onReasonChange: (value: string) => void; onClose: () => void; onSubmit: () => void }) {
  const copy: Record<ActionName, { title: string; description: string; placeholder: string }> = {
    "reset-monthly-usage": { title: "重置本月配额用量", description: `目标账号：${accountEmail}。按 UTC 自然月，下一分钟起重新计算用量，额度恢复为当前套餐月额度；下月 1 日 00:00 自动失效。原始流量、余额、欠费和停用状态保留。`, placeholder: "无需填写变更值" },
    plan: { title: "指派套餐", description: "为当前账号应用目录中的套餐权益。", placeholder: "例如 PRO-MONTHLY-V2" },
    "grant-trial": { title: "发放试用", description: "默认发放 7 天试用权益，可在后端按套餐策略校验。", placeholder: "可选：试用套餐 ID" },
    quota: { title: "调整配额", description: "请输入新的剩余配额，单位为字节。", placeholder: "例如 21474836480" },
    balance: { title: "调整余额", description: "正数为入账，负数为扣减；该操作需要资金权限。", placeholder: "例如 50 或 -20" },
    "clear-arrears": { title: "清欠费", description: "确认账号已完成付款或获得人工豁免。", placeholder: "无需填写变更值" },
  };
  const current = copy[action];
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/30 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section className="w-full max-w-lg rounded-2xl border border-[color:var(--color-surface-border)] bg-[var(--color-surface)] p-5 shadow-xl" role="dialog" aria-modal="true" aria-labelledby="ops-action-title"><div className="flex items-start justify-between gap-4"><div><h2 id="ops-action-title" className="text-lg font-semibold text-[var(--color-heading)]">{current.title}</h2><p className="mt-1 text-sm text-[var(--color-text-muted)]">{current.description}</p></div><button type="button" onClick={onClose} aria-label="关闭" className="rounded-lg p-2 text-[var(--color-text-subtle)] hover:bg-[var(--color-surface-muted)]"><X className="h-4 w-4" /></button></div>{action !== "clear-arrears" && action !== "reset-monthly-usage" ? <label className="mt-5 block space-y-1 text-sm font-medium text-[var(--color-text-muted)]">变更值<input value={value} onChange={(event) => onValueChange(event.target.value)} placeholder={current.placeholder} className="mt-1 w-full rounded-lg border border-[color:var(--color-surface-border)] bg-[var(--color-surface)] px-3 py-2.5 text-sm text-[var(--color-heading)] outline-none focus:border-[color:var(--color-primary)] focus:ring-2 focus:ring-[color:var(--color-primary-muted)]" /></label> : null}<label className="mt-4 block space-y-1 text-sm font-medium text-[var(--color-text-muted)]">操作原因<span className="text-[var(--color-danger)]"> *</span><textarea value={reason} onChange={(event) => onReasonChange(event.target.value)} rows={4} placeholder="说明这次变更的业务原因或工单号" className="mt-1 w-full resize-none rounded-lg border border-[color:var(--color-surface-border)] bg-[var(--color-surface)] px-3 py-2.5 text-sm text-[var(--color-heading)] outline-none focus:border-[color:var(--color-primary)] focus:ring-2 focus:ring-[color:var(--color-primary-muted)]" /></label>{error ? <p className="mt-3 rounded-lg bg-[var(--color-danger-muted)] px-3 py-2 text-sm text-[var(--color-danger-foreground)]" role="alert">{error}</p> : null}{status ? <p className="mt-3 flex items-center gap-2 rounded-lg bg-[var(--color-success-muted)] px-3 py-2 text-sm text-[var(--color-success-foreground)]" aria-live="polite"><Check className="h-4 w-4" />{status}</p> : null}<div className="mt-5 flex justify-end gap-2"><button type="button" onClick={onClose} className="rounded-lg border border-[color:var(--color-surface-border)] px-4 py-2 text-sm font-medium text-[var(--color-text-muted)] hover:bg-[var(--color-surface-muted)]">取消</button><button type="button" disabled={Boolean(status)} onClick={onSubmit} className="inline-flex items-center gap-2 rounded-lg bg-[var(--color-primary)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--color-primary-hover)] disabled:cursor-not-allowed disabled:opacity-60 dark:bg-[var(--color-action)] dark:hover:bg-[var(--color-action-hover)]">{status === "提交中…" ? <Loader2 className="h-4 w-4 animate-spin" /> : null}{status === "提交中…" ? "提交中…" : "确认变更"}</button></div></section></div>;
}
