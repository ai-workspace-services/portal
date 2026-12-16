"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Globe,
  Lock,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from "lucide-react";

import {
  ANTHROPIC_BLOCKED_AGENTS,
  BASELINE_MANAGED_SITES,
  VISIBLE_SEARCH_AND_AI_AGENTS,
} from "@/lib/seoHostPolicy";
import type {
  CloudflarePlanTier,
  WafActionMode,
  WafConnectionTestResult,
  WafProviderConfig,
  WafProviderType,
  WafRemoteStatusResult,
  WafSyncResult,
} from "@server/waf/types";

const OPTIONAL_GROUPS = [
  { name: "百度", bots: ["Baiduspider"] },
  { name: "字节跳动", bots: ["Bytespider", "TikTokSpider", "Doubaobot"] },
] as const;

const QUICK_DOMAINS = [
  "xworktech.com",
  "svc.plus",
  "www.svc.plus",
  "xconnect.svc.plus",
] as const;

const panel =
  "rounded-xl border border-[color:var(--color-surface-border)] bg-[var(--color-surface)] p-5";
const field =
  "w-full rounded-lg border border-[color:var(--color-surface-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-heading)]";
const btnSecondary =
  "rounded-lg border border-[color:var(--color-surface-border)] px-3 py-2 text-sm font-medium text-[var(--color-heading)] hover:bg-[var(--color-surface-border)]/20 disabled:opacity-50";

type ProviderFormState = {
  id?: string;
  type: WafProviderType;
  name: string;
  enabled: boolean;
  domain: string;
  zoneId: string;
  planTier: CloudflarePlanTier;
  endpointUrl: string;
  credentialSource: "env" | "custom";
  secret: string;
};

type RawBaselineSite = {
  key?: string;
  domain: string;
  origin?: string;
  label?: string;
  role?: string;
  checkedAt?: string;
  error?: string;
  robotsOk?: boolean;
  robotsStatus?: number | null;
  cloudflareManagedRobots?: boolean;
  anthropicBlockedAgents?: string[];
  missingAnthropicAgents?: string[];
  missingAnthropicUas?: string[];
  anthropicAllBlocked?: boolean;
  anthropicBlockedAll?: boolean;
  sitemaps?: string[];
  sitemapOk?: boolean;
  sitemapStatus?: number | null;
  sitemapUrl?: string;
  llmsTxtOk?: boolean;
  llmsTxtStatus?: number | null;
  llmsTxtUrl?: string;
  canonical?: string | null;
  canonicalSelfConsistent?: boolean;
  canonicalMatchesSelf?: boolean;
  canonicalPointsToConsole?: boolean;
  leaksConsoleDomain?: boolean;
  jsonLdTypes?: string[];
  robots?: {
    ok?: boolean;
    status?: number;
    url?: string;
    cloudflareManagedRobots?: boolean;
    blockedAnthropicAgents?: string[];
    missingAnthropicAgents?: string[];
    anthropicAllBlocked?: boolean;
    sitemaps?: string[];
    error?: string;
  };
  sitemap?: {
    ok?: boolean;
    status?: number;
    url?: string;
    error?: string;
  };
  llmsTxt?: {
    ok?: boolean;
    status?: number;
    url?: string;
    error?: string;
  };
  homepage?: {
    ok?: boolean;
    status?: number;
    canonical?: string | null;
    canonicalSelfConsistent?: boolean;
    canonicalPointsToConsole?: boolean;
    jsonLdTypes?: string[];
    error?: string;
  };
};

type BaselineApiResponse = {
  ok?: boolean;
  checkedAt?: string;
  sites?: RawBaselineSite[];
  results?: RawBaselineSite[];
  error?: string;
  message?: string;
};

type NormalizedBaselineSite = {
  key: string;
  domain: string;
  origin: string;
  label: string;
  role: string;
  error?: string;
  robotsOk: boolean | null;
  robotsStatus?: number;
  cloudflareManagedRobots: boolean;
  missingAnthropicAgents: string[];
  anthropicAllBlocked: boolean | null;
  sitemapOk: boolean | null;
  sitemapStatus?: number;
  llmsTxtOk: boolean | null;
  llmsTxtStatus?: number;
  canonical: string | null;
  canonicalSelfConsistent: boolean | null;
  canonicalPointsToConsole: boolean;
  jsonLdTypes: string[];
};

function emptyForm(type: WafProviderType = "cloudflare"): ProviderFormState {
  return {
    type,
    name: "",
    enabled: true,
    domain: "",
    zoneId: "",
    planTier: "free",
    endpointUrl: "",
    credentialSource: "env",
    secret: "",
  };
}

function formFromProvider(p: WafProviderConfig): ProviderFormState {
  return {
    id: p.id,
    type: p.type,
    name: p.name,
    enabled: p.enabled,
    domain: p.domain || "",
    zoneId: p.zoneId || "",
    planTier: p.planTier || "free",
    endpointUrl: p.endpointUrl || "",
    credentialSource: p.credentialSource,
    secret: "",
  };
}

function normalizeBaselineSites(
  rawSites: RawBaselineSite[] | undefined,
): NormalizedBaselineSite[] {
  const byDomain = new Map<string, RawBaselineSite>();
  for (const item of rawSites ?? []) {
    if (item?.domain) {
      byDomain.set(item.domain.toLowerCase(), item);
    }
  }

  return BASELINE_MANAGED_SITES.map((managed) => {
    const raw = byDomain.get(managed.domain.toLowerCase());
    if (!raw) {
      return {
        key: managed.key,
        domain: managed.domain,
        origin: managed.origin,
        label: managed.label,
        role: managed.role,
        robotsOk: null,
        cloudflareManagedRobots: false,
        missingAnthropicAgents: [],
        anthropicAllBlocked: null,
        sitemapOk: null,
        llmsTxtOk: null,
        canonical: null,
        canonicalSelfConsistent: null,
        canonicalPointsToConsole: false,
        jsonLdTypes: [],
      };
    }

    const robotsStatus = raw.robots?.status ?? raw.robotsStatus ?? undefined;
    const robotsOk =
      raw.robots?.ok ??
      raw.robotsOk ??
      (typeof robotsStatus === "number"
        ? robotsStatus >= 200 && robotsStatus < 400
        : null);
    const cloudflareManagedRobots = Boolean(
      raw.cloudflareManagedRobots ?? raw.robots?.cloudflareManagedRobots,
    );

    const explicitMissing =
      raw.missingAnthropicUas ??
      raw.missingAnthropicAgents ??
      raw.robots?.missingAnthropicAgents;
    const blockedList =
      raw.anthropicBlockedAgents ?? raw.robots?.blockedAnthropicAgents;
    const missingAnthropicAgents = Array.isArray(explicitMissing)
      ? explicitMissing
      : Array.isArray(blockedList)
        ? ANTHROPIC_BLOCKED_AGENTS.filter(
            (ua) =>
              !blockedList.some((b) => b.toLowerCase() === ua.toLowerCase()),
          )
        : [];

    const anthropicAllBlocked =
      raw.anthropicBlockedAll ??
      raw.anthropicAllBlocked ??
      raw.robots?.anthropicAllBlocked ??
      (Array.isArray(explicitMissing) || Array.isArray(blockedList)
        ? missingAnthropicAgents.length === 0
        : robotsOk === true
          ? true
          : null);

    const declaredSitemaps = Array.isArray(raw.sitemaps)
      ? raw.sitemaps
      : Array.isArray(raw.robots?.sitemaps)
        ? raw.robots.sitemaps
        : null;
    const sitemapOk =
      raw.sitemap?.ok ??
      raw.sitemapOk ??
      (declaredSitemaps !== null ? declaredSitemaps.length > 0 : null);
    const sitemapStatus = raw.sitemap?.status ?? raw.sitemapStatus ?? undefined;
    const llmsTxtOk = raw.llmsTxt?.ok ?? raw.llmsTxtOk ?? null;
    const llmsTxtStatus = raw.llmsTxt?.status ?? raw.llmsTxtStatus ?? undefined;

    const canonical =
      raw.homepage?.canonical ?? raw.canonical ?? null;
    const canonicalPointsToConsole = Boolean(
      raw.leaksConsoleDomain ??
        raw.canonicalPointsToConsole ??
        raw.homepage?.canonicalPointsToConsole ??
        canonical?.toLowerCase().includes("console.svc.plus"),
    );

    let canonicalSelfConsistent: boolean | null =
      raw.canonicalMatchesSelf ??
      raw.canonicalSelfConsistent ??
      raw.homepage?.canonicalSelfConsistent ??
      null;
    if (canonicalSelfConsistent === null && canonical) {
      try {
        const parsed = new URL(canonical);
        canonicalSelfConsistent =
          parsed.host.toLowerCase() === managed.domain.toLowerCase();
      } catch {
        canonicalSelfConsistent = false;
      }
    }

    const jsonLdTypes = Array.isArray(raw.homepage?.jsonLdTypes)
      ? raw.homepage.jsonLdTypes
      : Array.isArray(raw.jsonLdTypes)
        ? raw.jsonLdTypes
        : [];

    return {
      key: raw.key || managed.key,
      domain: raw.domain || managed.domain,
      origin: raw.origin || managed.origin,
      label: raw.label || managed.label,
      role: raw.role || managed.role,
      error: raw.error || raw.robots?.error || raw.homepage?.error,
      robotsOk,
      robotsStatus,
      cloudflareManagedRobots,
      missingAnthropicAgents,
      anthropicAllBlocked,
      sitemapOk,
      sitemapStatus,
      llmsTxtOk,
      llmsTxtStatus,
      canonical,
      canonicalSelfConsistent,
      canonicalPointsToConsole,
      jsonLdTypes,
    };
  });
}

export default function AiBotPolicyCenter() {
  const [baselineSites, setBaselineSites] = useState<NormalizedBaselineSite[]>(
    () => normalizeBaselineSites(undefined),
  );
  const [baselineCheckedAt, setBaselineCheckedAt] = useState<string | null>(
    null,
  );
  const [loadingBaseline, setLoadingBaseline] = useState(true);
  const [baselineError, setBaselineError] = useState<string | null>(null);

  const [providers, setProviders] = useState<WafProviderConfig[]>([]);
  const [loadingProviders, setLoadingProviders] = useState(true);
  const [selectedProviderId, setSelectedProviderId] =
    useState("cloudflare-default");

  const [domain, setDomain] = useState("");
  const [mode, setMode] = useState<WafActionMode>("block");
  const [selectedOptionalBots, setSelectedOptionalBots] = useState<string[]>(
    OPTIONAL_GROUPS.flatMap((group) => [...group.bots]),
  );
  const [exceptionsText, setExceptionsText] = useState(
    "/robots.txt\n/.well-known/*",
  );

  const [editingForm, setEditingForm] = useState<ProviderFormState | null>(null);
  const [savingProvider, setSavingProvider] = useState(false);

  const [busyAction, setBusyAction] = useState<
    null | "test" | "publish" | "status"
  >(null);
  const [feedback, setFeedback] = useState<{
    kind: "success" | "error" | "info";
    text: string;
  } | null>(null);
  const [testResult, setTestResult] = useState<WafConnectionTestResult | null>(
    null,
  );
  const [syncResult, setSyncResult] = useState<WafSyncResult | null>(null);
  const [remoteStatus, setRemoteStatus] =
    useState<WafRemoteStatusResult | null>(null);

  const [userAgent, setUserAgent] = useState("ClaudeBot/1.0");
  const [path, setPath] = useState("/");
  const [simResult, setSimResult] = useState("");

  const activeProvider = useMemo(
    () => providers.find((p) => p.id === selectedProviderId) ?? null,
    [providers, selectedProviderId],
  );

  const selectedBots = useMemo(
    () =>
      Array.from(new Set([...ANTHROPIC_BLOCKED_AGENTS, ...selectedOptionalBots])),
    [selectedOptionalBots],
  );

  const managedRobotsOverrideSites = useMemo(
    () => baselineSites.filter((site) => site.cloudflareManagedRobots),
    [baselineSites],
  );

  const loadBaseline = useCallback(async () => {
    setLoadingBaseline(true);
    setBaselineError(null);
    try {
      const res = await fetch("/api/ops/ai-bot-policy/baseline", {
        cache: "no-store",
      });
      const data = (await res.json().catch(() => ({}))) as BaselineApiResponse;
      if (!res.ok) {
        throw new Error(data.message || data.error || `HTTP ${res.status}`);
      }
      const list = Array.isArray(data.sites)
        ? data.sites
        : Array.isArray(data.results)
          ? data.results
          : [];
      setBaselineSites(normalizeBaselineSites(list));
      setBaselineCheckedAt(data.checkedAt || new Date().toISOString());
    } catch (err) {
      setBaselineError(
        `加载多站点基线巡检失败：${err instanceof Error ? err.message : String(err)}`,
      );
    } finally {
      setLoadingBaseline(false);
    }
  }, []);

  const loadProviders = useCallback(
    async (preferId?: string) => {
      setLoadingProviders(true);
      try {
        const res = await fetch("/api/ops/ai-bot-policy/providers", {
          cache: "no-store",
        });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const data = (await res.json()) as { providers?: WafProviderConfig[] };
        const list = Array.isArray(data.providers) ? data.providers : [];
        setProviders(list);
        if (list.length > 0) {
          const targetId =
            preferId && list.some((p) => p.id === preferId)
              ? preferId
              : list.some((p) => p.id === selectedProviderId)
                ? selectedProviderId
                : list[0].id;
          setSelectedProviderId(targetId);
          const chosen = list.find((p) => p.id === targetId);
          if (chosen?.domain && !domain) {
            setDomain(chosen.domain);
          }
        }
      } catch (err) {
        setFeedback({
          kind: "error",
          text: `加载 WAF Provider 列表失败：${err instanceof Error ? err.message : String(err)}`,
        });
      } finally {
        setLoadingProviders(false);
      }
    },
    [domain, selectedProviderId],
  );

  useEffect(() => {
    void loadBaseline();
    void loadProviders();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const domainValid = useMemo(
    () => /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/i.test(domain),
    [domain],
  );

  const exceptions = useMemo(
    () =>
      exceptionsText
        .split(/[\n,]+/)
        .map((s) => s.trim())
        .filter(Boolean),
    [exceptionsText],
  );

  function toggleOptionalBot(bot: string) {
    if ((ANTHROPIC_BLOCKED_AGENTS as readonly string[]).includes(bot)) {
      return;
    }
    setSelectedOptionalBots((prev) =>
      prev.includes(bot) ? prev.filter((item) => item !== bot) : [...prev, bot],
    );
    setSimResult("");
  }

  async function handleSaveProvider(event: React.FormEvent) {
    event.preventDefault();
    if (!editingForm) return;
    setSavingProvider(true);
    setFeedback(null);
    try {
      const method = editingForm.id ? "PUT" : "POST";
      const res = await fetch("/api/ops/ai-bot-policy/providers", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingForm.id,
          type: editingForm.type,
          name: editingForm.name,
          enabled: editingForm.enabled,
          domain: editingForm.domain,
          zoneId: editingForm.zoneId,
          planTier: editingForm.planTier,
          endpointUrl: editingForm.endpointUrl,
          credentialSource: editingForm.credentialSource,
          secret: editingForm.secret || undefined,
        }),
      });
      const data = (await res.json()) as {
        provider?: WafProviderConfig;
        message?: string;
        error?: string;
      };
      if (!res.ok || !data.provider) {
        throw new Error(data.message || data.error || `HTTP ${res.status}`);
      }
      setEditingForm(null);
      setFeedback({
        kind: "success",
        text: `已保存 WAF Provider：${data.provider.name}`,
      });
      if (data.provider.domain && !domain) {
        setDomain(data.provider.domain);
      }
      await loadProviders(data.provider.id);
    } catch (err) {
      setFeedback({
        kind: "error",
        text: `保存 Provider 失败：${err instanceof Error ? err.message : String(err)}`,
      });
    } finally {
      setSavingProvider(false);
    }
  }

  async function handleDeleteProvider(id: string) {
    setFeedback(null);
    try {
      const res = await fetch(
        `/api/ops/ai-bot-policy/providers?id=${encodeURIComponent(id)}`,
        { method: "DELETE" },
      );
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || `HTTP ${res.status}`);
      }
      setEditingForm(null);
      setFeedback({ kind: "success", text: `已删除 Provider：${id}` });
      await loadProviders("cloudflare-default");
    } catch (err) {
      setFeedback({
        kind: "error",
        text: `删除 Provider 失败：${err instanceof Error ? err.message : String(err)}`,
      });
    }
  }

  async function handleTestConnection() {
    if (!activeProvider) return;
    setBusyAction("test");
    setFeedback(null);
    setTestResult(null);
    try {
      const res = await fetch("/api/ops/ai-bot-policy/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          providerId: activeProvider.id,
          domain: domain || activeProvider.domain || undefined,
        }),
      });
      const data = (await res.json()) as WafConnectionTestResult;
      setTestResult(data);
      setFeedback({
        kind: data.ok ? "success" : "error",
        text: data.message,
      });
    } catch (err) {
      setFeedback({
        kind: "error",
        text: `连接测试失败：${err instanceof Error ? err.message : String(err)}`,
      });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleFetchStatus() {
    if (!activeProvider) return;
    setBusyAction("status");
    setFeedback(null);
    try {
      const params = new URLSearchParams({ providerId: activeProvider.id });
      if (domain) params.set("domain", domain);
      const res = await fetch(
        `/api/ops/ai-bot-policy/publish?${params.toString()}`,
        { cache: "no-store" },
      );
      const data = (await res.json()) as WafRemoteStatusResult;
      setRemoteStatus(data);
      setFeedback({
        kind: data.ok ? "info" : "error",
        text: data.message,
      });
    } catch (err) {
      setFeedback({
        kind: "error",
        text: `查询远端状态失败：${err instanceof Error ? err.message : String(err)}`,
      });
    } finally {
      setBusyAction(null);
    }
  }

  async function handlePublish() {
    if (!activeProvider || !domainValid || selectedBots.length === 0) return;
    setBusyAction("publish");
    setFeedback(null);
    try {
      const res = await fetch("/api/ops/ai-bot-policy/publish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          providerId: activeProvider.id,
          domain,
          mode,
          bots: selectedBots,
          exceptions,
        }),
      });
      const data = (await res.json()) as WafSyncResult & { error?: string };
      if (!res.ok || !data.ok) {
        throw new Error(data.message || data.error || `HTTP ${res.status}`);
      }
      setSyncResult(data);
      setFeedback({ kind: "success", text: data.message });
    } catch (err) {
      setFeedback({
        kind: "error",
        text: `规则下发失败：${err instanceof Error ? err.message : String(err)}`,
      });
    } finally {
      setBusyAction(null);
    }
  }

  function simulate() {
    const matchedAllowed = VISIBLE_SEARCH_AND_AI_AGENTS.find((bot) =>
      userAgent.toLowerCase().includes(bot.toLowerCase()),
    );
    const providerLabel = activeProvider?.name || selectedProviderId;
    if (matchedAllowed) {
      setSimResult(
        `白名单锁定放行：命中 ${matchedAllowed}，路径 ${path || "/"} (${providerLabel})`,
      );
      return;
    }

    const matched = selectedBots.find((bot) =>
      userAgent.toLowerCase().includes(bot.toLowerCase()),
    );
    if (!matched) {
      setSimResult(
        `允许：${path || "/"} 未命中已选爬虫特征 (${providerLabel})`,
      );
      return;
    }
    const label =
      mode === "block"
        ? "拒绝"
        : mode === "challenge"
          ? "托管质询 (Challenge)"
          : "观察放行";
    setSimResult(
      `${label}：命中 ${matched}，路径 ${path || "/"} (${providerLabel})`,
    );
  }

  function downloadDraft() {
    const draft = {
      domain,
      providerId: selectedProviderId,
      providerType: activeProvider?.type,
      mode,
      bots: selectedBots,
      allowedSearchAndAiAgents: [...VISIBLE_SEARCH_AND_AI_AGENTS],
      exceptions,
    };
    const blob = new Blob([JSON.stringify(draft, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${domain || "ai-bot-policy"}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-[var(--color-heading)]">
            SEO / AEO / GEO &amp; AI Bot 策略中心
          </h1>
          <p className="mt-1 text-sm text-[var(--color-text-muted)]">
            统一巡检多站点 SEO/AEO/GEO 可见度基线，锁定搜索与 AI 引用白名单，并通过 Cloudflare WAF 或自建边缘下发 Anthropic 全系硬拦截规则。
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className={btnSecondary}
            onClick={() => setEditingForm(emptyForm("cloudflare"))}
          >
            + 新增 WAF Provider
          </button>
        </div>
      </header>

      {/* 分区 1 · 多站点 SEO / AEO / GEO 可见度基线（只读实时巡检） */}
      <section className={`${panel} space-y-4`} aria-labelledby="baseline-section-heading">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2
              id="baseline-section-heading"
              className="flex items-center gap-2 text-base font-semibold text-[var(--color-heading)]"
            >
              <Globe className="h-4 w-4 text-[var(--color-primary)]" />
              分区 1 · 多站点 SEO / AEO / GEO 可见度基线（只读实时巡检）
            </h2>
            <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
              实时探测 xworktech.com、www.svc.plus 与 xconnect.svc.plus 的 robots.txt、Cloudflare Managed 覆盖状态、Sitemap、llms.txt、Canonical 与 JSON-LD。
              {baselineCheckedAt
                ? ` · 最近巡检：${new Date(baselineCheckedAt).toLocaleString("zh-CN")}`
                : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadBaseline()}
            disabled={loadingBaseline}
            className={`inline-flex items-center gap-1.5 ${btnSecondary}`}
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loadingBaseline ? "animate-spin" : ""}`}
            />
            {loadingBaseline ? "巡检中..." : "重新巡检"}
          </button>
        </div>

        {baselineError && (
          <div
            role="alert"
            className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-300"
          >
            {baselineError}
          </div>
        )}

        {managedRobotsOverrideSites.length > 0 && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-lg border border-amber-500/50 bg-amber-500/10 p-3.5 text-sm text-amber-800 dark:text-amber-200"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-300" />
            <div className="space-y-1">
              <p className="font-semibold">
                检测到 Cloudflare Managed robots.txt 覆盖源站配置（
                {managedRobotsOverrideSites.map((s) => s.domain).join("、")}）
              </p>
              <p className="text-xs leading-relaxed">
                当 Cloudflare Dashboard 启用了 Managed robots.txt（常见于 www.svc.plus 等域名），源站 `/robots.txt` 的 Anthropic 禁爬声明可能被边缘改写。请前往 Cloudflare Dashboard 检查 Managed robots.txt 设置，并在下方分区 3 强制下发 WAF「拒绝 (block)」规则进行边缘硬拦截。
              </p>
            </div>
          </div>
        )}

        <div className="grid gap-4 lg:grid-cols-3">
          {baselineSites.map((site) => (
            <article
              key={site.domain}
              className="flex flex-col justify-between space-y-3 rounded-xl border border-[color:var(--color-surface-border)] bg-[var(--color-surface-muted)]/30 p-4"
            >
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-mono text-sm font-semibold text-[var(--color-heading)]">
                    {site.domain}
                  </h3>
                  {site.cloudflareManagedRobots ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-xs font-medium text-amber-700 dark:text-amber-300">
                      <AlertTriangle className="h-3 w-3" />
                      CF Managed robots.txt 覆盖
                    </span>
                  ) : site.robotsOk === true ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                      <CheckCircle2 className="h-3 w-3" />
                      源站直出
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-slate-500/15 px-2 py-0.5 text-xs font-medium text-[var(--color-text-muted)]">
                      {loadingBaseline ? "检测中" : "待确认"}
                    </span>
                  )}
                </div>
                <p className="text-xs text-[var(--color-text-muted)]">
                  {site.role}
                </p>
              </div>

              {site.error && (
                <div className="rounded-md border border-red-500/30 bg-red-500/10 px-2.5 py-1.5 text-xs text-red-700 dark:text-red-300">
                  探测异常：{site.error}
                </div>
              )}

              <dl className="space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[var(--color-text-muted)]">robots.txt</dt>
                  <dd className="font-medium text-[var(--color-heading)]">
                    {site.robotsOk === null
                      ? "—"
                      : site.robotsOk
                        ? `正常 (${site.robotsStatus ?? 200})`
                        : `异常 (${site.robotsStatus ?? "ERR"})`}
                  </dd>
                </div>

                <div className="flex items-start justify-between gap-2">
                  <dt className="shrink-0 text-[var(--color-text-muted)]">
                    Anthropic 4-UA 封禁
                  </dt>
                  <dd className="text-right">
                    {site.anthropicAllBlocked === null ? (
                      <span className="text-[var(--color-text-muted)]">—</span>
                    ) : site.anthropicAllBlocked &&
                      site.missingAnthropicAgents.length === 0 ? (
                      <span className="font-medium text-emerald-600 dark:text-emerald-400">
                        4/4 全部声明 Disallow
                      </span>
                    ) : (
                      <span className="font-medium text-red-600 dark:text-red-400">
                        缺少：
                        {site.missingAnthropicAgents.length > 0
                          ? site.missingAnthropicAgents.join(", ")
                          : "未声明"}
                      </span>
                    )}
                  </dd>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[var(--color-text-muted)]">Sitemap</dt>
                  <dd>
                    {site.sitemapOk === null ? (
                      <span className="text-[var(--color-text-muted)]">—</span>
                    ) : site.sitemapOk ? (
                      <span className="inline-flex items-center gap-1 font-medium text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 className="h-3 w-3" />
                        {site.sitemapStatus !== undefined
                          ? `正常 (${site.sitemapStatus})`
                          : "已声明"}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-medium text-red-600 dark:text-red-400">
                        <XCircle className="h-3 w-3" />
                        {site.sitemapStatus !== undefined
                          ? `异常 (${site.sitemapStatus})`
                          : "未声明"}
                      </span>
                    )}
                  </dd>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <dt className="text-[var(--color-text-muted)]">llms.txt</dt>
                  <dd>
                    {site.llmsTxtOk === null ? (
                      <span className="text-[var(--color-text-muted)]">—</span>
                    ) : site.llmsTxtOk ? (
                      <span className="inline-flex items-center gap-1 font-medium text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 className="h-3 w-3" />
                        正常 ({site.llmsTxtStatus ?? 200})
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-medium text-amber-600 dark:text-amber-400">
                        <AlertTriangle className="h-3 w-3" />
                        缺失 ({site.llmsTxtStatus ?? 404})
                      </span>
                    )}
                  </dd>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-[var(--color-text-muted)]">
                      Canonical 自洽
                    </dt>
                    <dd>
                      {site.canonicalSelfConsistent === null ? (
                        <span className="text-[var(--color-text-muted)]">—</span>
                      ) : site.canonicalSelfConsistent &&
                        !site.canonicalPointsToConsole ? (
                        <span className="font-medium text-emerald-600 dark:text-emerald-400">
                          自洽
                        </span>
                      ) : (
                        <span className="font-medium text-red-600 dark:text-red-400">
                          {site.canonicalPointsToConsole
                            ? "告警：指向 console.svc.plus"
                            : "告警：Host 不一致"}
                        </span>
                      )}
                    </dd>
                  </div>
                  {site.canonical && (
                    <div className="truncate font-mono text-xs text-[var(--color-text-muted)]" title={site.canonical}>
                      {site.canonical}
                    </div>
                  )}
                </div>

                <div className="space-y-1">
                  <dt className="text-[var(--color-text-muted)]">JSON-LD 类型</dt>
                  <dd className="flex flex-wrap gap-1">
                    {site.jsonLdTypes.length > 0 ? (
                      site.jsonLdTypes.map((typeName) => (
                        <span
                          key={typeName}
                          className="rounded border border-[color:var(--color-surface-border)] bg-[var(--color-surface)] px-1.5 py-0.5 font-mono text-xs text-[var(--color-heading)]"
                        >
                          {typeName}
                        </span>
                      ))
                    ) : (
                      <span className="text-[var(--color-text-muted)]">
                        {loadingBaseline ? "检测中" : "未检测到"}
                      </span>
                    )}
                  </dd>
                </div>
              </dl>
            </article>
          ))}
        </div>
      </section>

      {/* 分区 2 · 搜索与 AI 引用放行白名单（SEO / AEO / GEO 目标可见群） */}
      <section className={`${panel} space-y-3`} aria-labelledby="allowlist-section-heading">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2
              id="allowlist-section-heading"
              className="flex items-center gap-2 text-base font-semibold text-[var(--color-heading)]"
            >
              <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              分区 2 · 搜索与 AI 引用放行白名单（SEO / AEO / GEO 目标可见群）
            </h2>
            <p className="mt-1 text-xs text-[var(--color-text-muted)]">
              以下搜索引擎与 AI 检索/引用爬虫为 SEO / AEO / GEO 核心曝光通道，已全局锁定放行；前端 UI 与后端{" "}
              <code>/api/ops/ai-bot-policy/publish</code> 均禁止将其加入 WAF 拦截或质询规则。
            </p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-300">
            <Lock className="h-3 w-3" />
            只读锁定放行
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          {VISIBLE_SEARCH_AND_AI_AGENTS.map((agent) => (
            <span
              key={agent}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 font-mono text-xs font-medium text-emerald-700 dark:text-emerald-300"
            >
              <Lock className="h-3 w-3" />
              {agent}
            </span>
          ))}
        </div>
      </section>

      {feedback && (
        <div
          role="status"
          className={`rounded-lg border p-3 text-sm ${
            feedback.kind === "error"
              ? "border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300"
              : feedback.kind === "success"
                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                : "border-[color:var(--color-surface-border)] bg-[var(--color-surface)] text-[var(--color-heading)]"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {editingForm && (
        <form onSubmit={handleSaveProvider} className={`${panel} space-y-4`}>
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-[var(--color-heading)]">
              {editingForm.id
                ? `编辑 WAF Provider (${editingForm.id})`
                : "新增 WAF Provider"}
            </h2>
            <button
              type="button"
              className="text-xs text-[var(--color-text-muted)] hover:underline"
              onClick={() => setEditingForm(null)}
            >
              取消
            </button>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <label className="block space-y-1 text-sm">
              Provider 类型
              <select
                className={field}
                value={editingForm.type}
                disabled={Boolean(editingForm.id)}
                onChange={(e) =>
                  setEditingForm({
                    ...editingForm,
                    type: e.target.value as WafProviderType,
                  })
                }
              >
                <option value="cloudflare">Cloudflare WAF (Rulesets API)</option>
                <option value="webhook">Open Webhook / 自建边缘 WAF</option>
              </select>
            </label>

            <label className="block space-y-1 text-sm">
              显示名称
              <input
                required
                className={field}
                value={editingForm.name}
                onChange={(e) =>
                  setEditingForm({ ...editingForm, name: e.target.value })
                }
                placeholder="例如：Cloudflare Prod / 东京自建 WAF"
              />
            </label>

            {editingForm.type === "cloudflare" ? (
              <>
                <label className="block space-y-1 text-sm">
                  默认域名 (可选，用于自动查找 Zone)
                  <input
                    className={field}
                    value={editingForm.domain}
                    onChange={(e) =>
                      setEditingForm({
                        ...editingForm,
                        domain: e.target.value.trim(),
                      })
                    }
                    placeholder="svc.plus"
                  />
                </label>

                <label className="block space-y-1 text-sm">
                  Cloudflare Zone ID (可选)
                  <input
                    className={field}
                    value={editingForm.zoneId}
                    onChange={(e) =>
                      setEditingForm({
                        ...editingForm,
                        zoneId: e.target.value.trim(),
                      })
                    }
                    placeholder="留空则按域名自动解析"
                  />
                </label>

                <label className="block space-y-1 text-sm">
                  Cloudflare 套餐等级
                  <select
                    className={field}
                    value={editingForm.planTier}
                    onChange={(e) =>
                      setEditingForm({
                        ...editingForm,
                        planTier: e.target.value as CloudflarePlanTier,
                      })
                    }
                  >
                    <option value="free">Free</option>
                    <option value="pro">Pro</option>
                    <option value="business">Business</option>
                    <option value="enterprise">Enterprise</option>
                  </select>
                </label>
              </>
            ) : (
              <label className="block space-y-1 text-sm md:col-span-2">
                Webhook Endpoint URL (HTTPS)
                <input
                  required
                  type="url"
                  className={field}
                  value={editingForm.endpointUrl}
                  onChange={(e) =>
                    setEditingForm({
                      ...editingForm,
                      endpointUrl: e.target.value.trim(),
                    })
                  }
                  placeholder="https://waf.internal.example/v1/ai-bot-policy"
                />
              </label>
            )}

            <label className="block space-y-1 text-sm">
              凭据来源
              <select
                className={field}
                value={editingForm.credentialSource}
                onChange={(e) =>
                  setEditingForm({
                    ...editingForm,
                    credentialSource: e.target.value as "env" | "custom",
                  })
                }
              >
                <option value="env">
                  服务端环境变量 (
                  {editingForm.type === "cloudflare"
                    ? "CLOUDFLARE_API_TOKEN"
                    : "WAF_WEBHOOK_SECRET"}
                  )
                </option>
                <option value="custom">自定义加密存储凭据</option>
              </select>
            </label>

            {editingForm.credentialSource === "custom" && (
              <label className="block space-y-1 text-sm">
                {editingForm.type === "cloudflare"
                  ? "Cloudflare API Token"
                  : "Webhook HMAC Secret"}
                <input
                  type="password"
                  autoComplete="off"
                  className={field}
                  value={editingForm.secret}
                  onChange={(e) =>
                    setEditingForm({ ...editingForm, secret: e.target.value })
                  }
                  placeholder="留空则保留当前已存凭据"
                />
              </label>
            )}
          </div>

          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={editingForm.enabled}
              onChange={(e) =>
                setEditingForm({ ...editingForm, enabled: e.target.checked })
              }
            />
            启用该 WAF Provider
          </label>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={savingProvider}
              className="rounded-lg bg-[var(--color-primary)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
            >
              {savingProvider ? "保存中..." : "保存 Provider 配置"}
            </button>
            {editingForm.id &&
              editingForm.id !== "cloudflare-default" &&
              editingForm.id !== "open-webhook" && (
                <button
                  type="button"
                  onClick={() => handleDeleteProvider(editingForm.id!)}
                  className="rounded-lg border border-red-500/40 px-3 py-2 text-sm text-red-600 hover:bg-red-500/10"
                >
                  删除该 Provider
                </button>
              )}
          </div>
        </form>
      )}

      {/* 分区 3 · AI 爬虫与搜索引擎边缘拦截（WAF 下发台） */}
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(320px,0.6fr)]">
        <section className={`${panel} space-y-4`} aria-labelledby="waf-section-heading">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2
              id="waf-section-heading"
              className="flex items-center gap-2 font-semibold text-[var(--color-heading)]"
            >
              <ShieldAlert className="h-4 w-4 text-[var(--color-primary)]" />
              分区 3 · AI 爬虫与搜索引擎边缘拦截（WAF 下发台）
            </h2>
            {activeProvider && (
              <div className="flex items-center gap-2 text-xs text-[var(--color-text-muted)]">
                <span
                  className={`rounded-full px-2 py-0.5 font-medium ${
                    activeProvider.hasSecret
                      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                      : "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                  }`}
                >
                  {activeProvider.hasSecret ? "凭据就绪" : "未配置凭据"}
                </span>
                <button
                  type="button"
                  className="underline hover:text-[var(--color-heading)]"
                  onClick={() => setEditingForm(formFromProvider(activeProvider))}
                >
                  配置 Provider
                </button>
              </div>
            )}
          </div>

          <label className="block space-y-1 text-sm">
            WAF Provider
            <select
              className={field}
              aria-label="WAF Provider"
              disabled={loadingProviders}
              value={selectedProviderId}
              onChange={(event) => {
                const nextId = event.target.value;
                setSelectedProviderId(nextId);
                setTestResult(null);
                setRemoteStatus(null);
                setSyncResult(null);
                const found = providers.find((p) => p.id === nextId);
                if (found?.domain && !domain) {
                  setDomain(found.domain);
                }
              }}
            >
              {providers.length === 0 ? (
                <option value="cloudflare-default">Cloudflare WAF (加载中)</option>
              ) : (
                providers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.type === "cloudflare" ? "Cloudflare" : "Webhook"}
                    {!p.enabled ? " - 已禁用" : ""})
                  </option>
                ))
              )}
            </select>
          </label>

          {activeProvider?.capabilities.note && (
            <p className="text-xs text-[var(--color-text-muted)]">
              {activeProvider.capabilities.note}
            </p>
          )}

          <div className="space-y-2">
            <label className="block space-y-1 text-sm">
              站点域名
              <input
                className={field}
                value={domain}
                onChange={(event) => setDomain(event.target.value.trim())}
                placeholder="www.svc.plus"
              />
            </label>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-[var(--color-text-muted)]">快捷填充：</span>
              {QUICK_DOMAINS.map((quickDomain) => (
                <button
                  key={quickDomain}
                  type="button"
                  onClick={() => setDomain(quickDomain)}
                  className={`rounded-md border px-2 py-1 font-mono transition ${
                    domain === quickDomain
                      ? "border-[color:var(--color-primary)] bg-[var(--color-primary-muted)] text-[var(--color-primary)]"
                      : "border-[color:var(--color-surface-border)] text-[var(--color-text-muted)] hover:text-[var(--color-heading)]"
                  }`}
                >
                  {quickDomain}
                </button>
              ))}
            </div>
          </div>

          <label className="block space-y-1 text-sm">
            执行模式
            <select
              className={field}
              value={mode}
              onChange={(event) => {
                setMode(event.target.value as WafActionMode);
                setSimResult("");
              }}
            >
              <option value="block">拒绝模式 (block)</option>
              <option value="challenge">
                托管质询 (challenge / managed_challenge)
              </option>
              <option value="observe">
                观察模式 (observe
                {activeProvider?.type === "cloudflare" &&
                !activeProvider.capabilities.supportsObserveMode
                  ? " - 仅 Enterprise 支持"
                  : ""}
                )
              </option>
            </select>
          </label>

          <fieldset className="rounded-lg border border-red-500/35 bg-red-500/5 p-3">
            <legend className="flex items-center gap-1.5 px-1 text-sm font-semibold text-red-700 dark:text-red-300">
              <Lock className="h-3.5 w-3.5" />
              Anthropic 必拦组（强制锁定，不可取消）
            </legend>
            <div className="flex flex-wrap gap-x-5 gap-y-2">
              {ANTHROPIC_BLOCKED_AGENTS.map((bot) => (
                <label
                  key={bot}
                  className="flex items-center gap-2 text-sm text-[var(--color-heading)]"
                >
                  <input
                    type="checkbox"
                    checked
                    disabled
                    aria-label={`${bot}（强制拦截）`}
                  />
                  <span className="font-mono">{bot}</span>
                </label>
              ))}
            </div>
          </fieldset>

          {OPTIONAL_GROUPS.map((group) => (
            <fieldset
              key={group.name}
              className="rounded-lg border border-[color:var(--color-surface-border)] p-3"
            >
              <legend className="px-1 text-sm font-semibold">
                可选拦截组 · {group.name}
              </legend>
              <div className="flex flex-wrap gap-x-5 gap-y-2">
                {group.bots.map((bot) => (
                  <label key={bot} className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={selectedOptionalBots.includes(bot)}
                      onChange={() => toggleOptionalBot(bot)}
                    />
                    {bot}
                  </label>
                ))}
              </div>
            </fieldset>
          ))}

          <label className="block space-y-1 text-sm">
            例外路径 (每行或逗号分隔，跳过拦截)
            <textarea
              rows={2}
              className={field}
              value={exceptionsText}
              onChange={(e) => setExceptionsText(e.target.value)}
              placeholder="/robots.txt"
            />
          </label>

          <p className="text-xs text-[var(--color-text-muted)]">
            建议保留 `/robots.txt` 与 `/.well-known/*` 例外；Anthropic 4 个 UA 将始终随策略下发。
          </p>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handlePublish}
              disabled={
                busyAction !== null ||
                !activeProvider ||
                !activeProvider.enabled ||
                !domainValid ||
                selectedBots.length === 0
              }
              className="rounded-lg bg-[var(--color-primary)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
            >
              {busyAction === "publish" ? "下发中..." : "下发规则到 WAF"}
            </button>
            <button
              type="button"
              onClick={handleTestConnection}
              disabled={busyAction !== null || !activeProvider}
              className={btnSecondary}
            >
              {busyAction === "test" ? "测试中..." : "测试连接"}
            </button>
            <button
              type="button"
              onClick={handleFetchStatus}
              disabled={busyAction !== null || !activeProvider}
              className={btnSecondary}
            >
              {busyAction === "status" ? "查询中..." : "查询远端状态"}
            </button>
            <button
              type="button"
              onClick={downloadDraft}
              disabled={!domainValid}
              className={btnSecondary}
            >
              导出草稿
            </button>
          </div>
        </section>

        <div className="space-y-5">
          <section className={`${panel} space-y-3`}>
            <h2 className="font-semibold text-[var(--color-heading)]">
              WAF 远端状态与同步记录
            </h2>
            {syncResult ? (
              <div className="space-y-1.5 text-xs">
                <div className="font-medium text-emerald-600 dark:text-emerald-400">
                  已下发：{syncResult.appliedAction} ({syncResult.domain})
                </div>
                {syncResult.ruleId && (
                  <div className="text-[var(--color-text-muted)]">
                    Rule ID: <code>{syncResult.ruleId}</code>
                  </div>
                )}
                {syncResult.expression && (
                  <pre className="overflow-x-auto rounded bg-black/5 p-2 text-xs dark:bg-white/5">
                    {syncResult.expression}
                  </pre>
                )}
              </div>
            ) : remoteStatus ? (
              <div className="space-y-1.5 text-xs">
                <div>
                  状态：
                  {remoteStatus.configured ? (
                    <span className="font-medium text-emerald-600 dark:text-emerald-400">
                      已部署 ({remoteStatus.action})
                    </span>
                  ) : (
                    <span className="text-[var(--color-text-muted)]">
                      未部署
                    </span>
                  )}
                </div>
                {remoteStatus.expression && (
                  <pre className="overflow-x-auto rounded bg-black/5 p-2 text-xs dark:bg-white/5">
                    {remoteStatus.expression}
                  </pre>
                )}
              </div>
            ) : testResult ? (
              <div className="text-xs text-[var(--color-text-muted)]">
                {testResult.message}
                {testResult.zoneId ? ` (Zone: ${testResult.zoneId})` : ""}
              </div>
            ) : (
              <p className="text-xs text-[var(--color-text-muted)]">
                点击“测试连接”、“查询远端状态”或“下发规则到 WAF”查看实时同步结果。
              </p>
            )}
          </section>

          <section className={`${panel} space-y-4`}>
            <h2 className="font-semibold text-[var(--color-heading)]">
              模拟请求
            </h2>
            <label className="block space-y-1 text-sm">
              User-Agent
              <input
                className={field}
                value={userAgent}
                onChange={(event) => {
                  setUserAgent(event.target.value);
                  setSimResult("");
                }}
              />
            </label>
            <label className="block space-y-1 text-sm">
              请求路径
              <input
                className={field}
                value={path}
                onChange={(event) => {
                  setPath(event.target.value);
                  setSimResult("");
                }}
              />
            </label>
            <button
              type="button"
              onClick={simulate}
              className="rounded-lg border border-[color:var(--color-surface-border)] px-4 py-2 text-sm font-semibold"
            >
              模拟请求
            </button>
            {simResult && (
              <div className="rounded-lg border border-[color:var(--color-surface-border)] p-3 text-sm">
                {simResult}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
