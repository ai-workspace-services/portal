"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Bug,
  CheckCircle2,
  Clock,
  Power,
  RefreshCw,
  ShieldAlert,
  Terminal,
} from "lucide-react";

import { resolveEffectiveRole } from "@lib/accessControl";
import { useUserStore } from "@lib/userStore";

type ServiceTracingItem = {
  key: "console" | "accounts" | "billing" | "content";
  service: string;
  reachable: boolean;
  provider: string;
  enabled: boolean;
  defaultEnabled: boolean;
  agentAddr?: string;
  expiresAt?: string;
  remainingSeconds: number;
  error?: string;
};

type TracingResponse = {
  services: ServiceTracingItem[];
  checkedAt?: string;
  updatedAt?: string;
};

const TTL_OPTIONS = [
  { value: "5m", label: "5 分钟" },
  { value: "15m", label: "15 分钟（推荐）" },
  { value: "30m", label: "30 分钟" },
  { value: "60m", label: "60 分钟（上限）" },
];

const surface =
  "rounded-[var(--radius-xl)] border border-[color:var(--color-surface-border)] bg-[var(--color-surface-elevated)]";

function formatRemaining(seconds: number): string {
  if (!seconds || seconds <= 0) return "—";
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
}

export default function OpsTracingDebugConsole() {
  const user = useUserStore((state) => state.user);
  const isAdmin = Boolean(user?.role) && resolveEffectiveRole(user!.role) === "admin";

  const [services, setServices] = useState<ServiceTracingItem[]>([]);
  const [ttl, setTtl] = useState("15m");
  const [loading, setLoading] = useState(true);
  const [mutatingTarget, setMutatingTarget] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  const loadStatus = useCallback(async () => {
    if (!isAdmin) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMessage(null);
    try {
      const res = await fetch("/api/ops/tracing", {
        credentials: "include",
        cache: "no-store",
        headers: { Accept: "application/json" },
      });
      const payload = (await res.json().catch(() => null)) as
        | (TracingResponse & { error?: string })
        | null;
      if (!res.ok || !payload?.services) {
        throw new Error(payload?.error || `HTTP ${res.status}`);
      }
      setServices(payload.services);
      setLastSyncedAt(payload.checkedAt ?? new Date().toISOString());
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "加载链路状态失败");
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const toggleTracing = async (
    target: "all" | ServiceTracingItem["key"],
    enabled: boolean,
  ) => {
    if (!isAdmin) return;
    setMutatingTarget(`${target}:${enabled}`);
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const res = await fetch("/api/ops/tracing", {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ target, enabled, ttl }),
      });
      const payload = (await res.json().catch(() => null)) as
        | (TracingResponse & { error?: string })
        | null;
      if (!res.ok || !payload?.services) {
        throw new Error(payload?.error || `HTTP ${res.status}`);
      }
      setServices(payload.services);
      setLastSyncedAt(payload.updatedAt ?? new Date().toISOString());
      setStatusMessage(
        enabled
          ? `已临时开启 ${target === "all" ? "全部核心服务" : target} 链路追踪（TTL ${ttl} 到期自动关闭）`
          : `已关闭 ${target === "all" ? "全部核心服务" : target} 临时链路追踪`,
      );
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "切换失败");
    } finally {
      setMutatingTarget(null);
    }
  };

  if (!isAdmin) {
    return (
      <section className={`${surface} p-6`}>
        <div className="flex items-start gap-3">
          <ShieldAlert className="mt-0.5 h-5 w-5 text-amber-500" />
          <div>
            <h2 className="text-base font-semibold text-[var(--color-heading)]">
              仅管理员可操作链路调试开关
            </h2>
            <p className="mt-1 text-sm text-[var(--color-text-muted)]">
              内网控制面接口 <code>POST /internal/debug/tracing</code> 仅对{" "}
              <strong>admin</strong> 角色开放，防止误操作导致轻量宿主机采样开销上升。
            </p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <p className="text-eyebrow font-semibold uppercase tracking-[0.18em] text-[var(--color-primary)]">
            Operations / Runtime APM Debug
          </p>
          <h1 className="mt-1 flex items-center gap-2 text-2xl font-semibold tracking-tight text-[var(--color-heading)] sm:text-3xl">
            <Bug className="h-6 w-6 text-[var(--color-primary)]" />
            链路调试（热切换 · TTL 自动回退）
          </h1>
          <p className="mt-1 text-sm text-[var(--color-text-muted)]">
            通过内网控制面 <code>POST /internal/debug/tracing</code> 按需临时开启 APM 采样，
            无需修改 ConfigMap 或重启 Pod，到期自动恢复默认关闭状态。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="临时开启时长"
            value={ttl}
            onChange={(e) => setTtl(e.target.value)}
            className="rounded-lg border border-[color:var(--color-surface-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-heading)]"
          >
            {TTL_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                TTL：{opt.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={mutatingTarget !== null}
            onClick={() => void toggleTracing("all", true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--color-primary)] px-3.5 py-2 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-50"
          >
            <Activity className="h-4 w-4" />
            临时开启全部 ({ttl})
          </button>

          <button
            type="button"
            disabled={mutatingTarget !== null}
            onClick={() => void toggleTracing("all", false)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[color:var(--color-surface-border)] bg-[var(--color-surface)] px-3.5 py-2 text-sm font-medium text-[var(--color-heading)] transition hover:bg-[var(--color-surface-muted)] disabled:opacity-50"
          >
            <Power className="h-4 w-4" />
            立即全部关闭
          </button>

          <button
            type="button"
            disabled={loading}
            onClick={() => void loadStatus()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[color:var(--color-surface-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text-muted)] transition hover:text-[var(--color-heading)]"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            刷新
          </button>
        </div>
      </div>

      {statusMessage && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div className="flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {services.map((svc) => (
          <section key={svc.key} className={`${surface} p-5`}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-mono text-base font-semibold text-[var(--color-heading)]">
                    {svc.service}
                  </h2>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      !svc.reachable
                        ? "bg-amber-500/15 text-amber-600 dark:text-amber-300"
                        : svc.enabled
                          ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                          : "bg-slate-500/15 text-slate-600 dark:text-slate-300"
                    }`}
                  >
                    {!svc.reachable ? "内网未连通" : svc.enabled ? "采集中" : "已关闭"}
                  </span>
                </div>
                <p className="mt-1 text-xs text-[var(--color-text-subtle)]">
                  Provider: <code>{svc.provider}</code> · Agent:{" "}
                  <code>{svc.agentAddr || "default"}</code>
                </p>
              </div>

              <button
                type="button"
                disabled={mutatingTarget !== null || (!svc.reachable && svc.key !== "console")}
                onClick={() => void toggleTracing(svc.key, !svc.enabled)}
                className="rounded-lg border border-[color:var(--color-surface-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs font-medium text-[var(--color-heading)] transition hover:bg-[var(--color-surface-muted)] disabled:opacity-50"
              >
                {svc.enabled ? "立即关闭" : `开启 (${ttl})`}
              </button>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-[var(--color-text-muted)]">
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" />
                剩余回退时间：{formatRemaining(svc.remainingSeconds)}
              </span>
              <span>默认启动状态：{svc.defaultEnabled ? "开启" : "关闭"}</span>
            </div>

            {svc.error && (
              <p className="mt-2 rounded-lg bg-amber-500/10 px-2.5 py-1.5 font-mono text-xs text-amber-700 dark:text-amber-300">
                {svc.error}
              </p>
            )}
          </section>
        ))}
      </div>

      <section className={`${surface} p-5`}>
        <div className="flex items-center gap-2 text-sm font-semibold text-[var(--color-heading)]">
          <Terminal className="h-4 w-4 text-[var(--color-primary)]" />
          三层动态开关对照（仅内网可见，不暴露公网 Ingress）
        </div>
        <ul className="mt-3 space-y-2 text-xs leading-relaxed text-[var(--color-text-muted)]">
          <li>
            <strong>方案 A · 边缘长连接节点（xconnect-edge-agent）：</strong>
            Ansible 下发 <code>/etc/agent/telemetry.yaml</code> 并执行{" "}
            <code>systemctl reload xconnect-edge-agent</code>（<code>kill -HUP</code> /{" "}
            <code>fsnotify</code> + <code>atomic.Bool</code>），零断流秒级切换。
          </li>
          <li>
            <strong>方案 B · K8s 无状态持久开关（GitOps）：</strong>
            修改 <code>web-saas-tracing-config</code> ConfigMap 中的{" "}
            <code>DD_TRACE_ENABLED</code>，Stakater Reloader 自动触发无损滚动重启。
          </li>
          <li>
            <strong>方案 C · 本页内网临时排障（TTL）：</strong>
            调用集群内网 <code>POST /internal/debug/tracing?enabled=true&amp;ttl=15m</code>{" "}
            热切换，过期自动回退默认关闭，保护 2C4G 宿主机内存。
          </li>
        </ul>
        {lastSyncedAt && (
          <p className="mt-3 text-[11px] text-[var(--color-text-subtle)]">
            最近同步：{lastSyncedAt}
          </p>
        )}
      </section>
    </div>
  );
}
