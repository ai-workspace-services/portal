"use client";

import { useEffect, useMemo, useState } from "react";

import {
  DSH_MARKET_REPO,
  DSH_MARKET_SITE,
  policyLabel,
  type DefaultPluginPolicy,
  type DshDbotRemoteEntry,
} from "@/config/dshDefaultPlugins";

type DefaultPlugin = {
  requestedName: string;
  installName: string;
  policy: DefaultPluginPolicy;
  summary: string;
  note?: string;
  installCommand: string;
  inOfficialCatalog: boolean;
  title?: string;
  homepage?: string;
  repositoryUrl?: string;
  latestVersion?: string;
  description?: string;
  remoteEntry?: DshDbotRemoteEntry;
};

type CatalogPlugin = {
  name: string;
  title?: string;
  description?: string;
  homepage?: string;
  repositoryUrl?: string;
  latestVersion?: string;
  inOfficialCatalog: boolean;
  remoteEntry?: DshDbotRemoteEntry;
};

function RemoteEntryNote({ entry }: { entry?: DshDbotRemoteEntry }) {
  if (!entry) {
    return null;
  }
  return (
    <p className="mt-1 text-xs leading-5 text-[#8a93a2]" data-testid="dbot-remote-entry">
      {entry.note}{" "}
      <a className="text-[#075ecc] underline" href={entry.url} target="_blank" rel="noreferrer">
        {entry.url}
      </a>
    </p>
  );
}

function policyClass(policy: DefaultPluginPolicy): string {
  if (policy === "installed_incompatible") {
    return "bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-200";
  }
  if (policy === "imported_disabled") {
    return "bg-slate-100 text-slate-600 dark:bg-surface-muted dark:text-text-muted";
  }
  return "bg-[#e8f1ff] text-[#3b6cb5] dark:bg-primary-muted dark:text-primary";
}

export function PluginMarketPanel({
  section,
  bridgeStatus,
  bridgeError,
  onRetryBridge,
}: {
  section: "plugins" | "marketplace";
  bridgeStatus: "checking" | "connected" | "error";
  bridgeError?: string;
  onRetryBridge: () => void;
}) {
  const [defaults, setDefaults] = useState<DefaultPlugin[]>([]);
  const [catalog, setCatalog] = useState<CatalogPlugin[]>([]);
  const [total, setTotal] = useState(0);
  const [query, setQuery] = useState("");
  const [loadingDefaults, setLoadingDefaults] = useState(true);
  const [loadingCatalog, setLoadingCatalog] = useState(section === "marketplace");
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    setLoadingDefaults(true);
    void fetch("/api/ai-workspace/plugins/defaults", {
      credentials: "include",
      cache: "no-store",
    })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(`无法加载默认插件（${response.status}）`);
        }
        return (await response.json()) as { plugins: DefaultPlugin[] };
      })
      .then((body) => {
        if (!cancelled) {
          setDefaults(body.plugins ?? []);
        }
      })
      .catch((cause: unknown) => {
        if (!cancelled) {
          setError(cause instanceof Error ? cause.message : "无法加载默认插件");
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingDefaults(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (section !== "marketplace") {
      return;
    }
    let cancelled = false;
    const handle = window.setTimeout(() => {
      setLoadingCatalog(true);
      const params = new URLSearchParams({ limit: "40" });
      if (query.trim()) {
        params.set("q", query.trim());
      }
      void fetch(`/api/ai-workspace/plugins/catalog?${params.toString()}`, {
        credentials: "include",
        cache: "no-store",
      })
        .then(async (response) => {
          if (!response.ok) {
            throw new Error(`无法加载官方插件目录（${response.status}）`);
          }
          return (await response.json()) as {
            total: number;
            plugins: CatalogPlugin[];
          };
        })
        .then((body) => {
          if (!cancelled) {
            setCatalog(body.plugins ?? []);
            setTotal(body.total ?? 0);
            setError("");
          }
        })
        .catch((cause: unknown) => {
          if (!cancelled) {
            setError(cause instanceof Error ? cause.message : "无法加载官方插件目录");
          }
        })
        .finally(() => {
          if (!cancelled) {
            setLoadingCatalog(false);
          }
        });
    }, 200);
    return () => {
      cancelled = true;
      window.clearTimeout(handle);
    };
  }, [query, section]);

  const title = section === "marketplace" ? "插件市场" : "插件";
  const connected = bridgeStatus === "connected";
  const hostNote = useMemo(() => {
    if (connected) {
      return "浏览官方目录不依赖 Bridge。把默认插件真正写入 Host，仍需通过官方 `dsh plugin --profile web add`（或已连接的 DSH Host），本页不会假装已经装进不可达的 Bridge。";
    }
    return "浏览官方目录与查看默认导入清单不需要先 ping 通 Bridge。向云端 Host 实际安装会在 Bridge 恢复后进行。";
  }, [connected]);

  return (
    <div className="mx-auto flex w-full max-w-[860px] flex-col gap-4" data-testid="plugin-market-panel">
      <div>
        <h1 className="text-xl font-semibold text-[#17181c] dark:text-text">{title}</h1>
        <p className="mt-1 text-sm leading-6 text-[#566174] dark:text-text-muted">
          接入官方市场{" "}
          <a className="text-[#075ecc] underline" href={DSH_MARKET_REPO} target="_blank" rel="noreferrer">
            dsh-market/dsh-market
          </a>
          ，目录来自官方 dsh-plugin-catalog，站点{" "}
          <a className="text-[#075ecc] underline" href={DSH_MARKET_SITE} target="_blank" rel="noreferrer">
            dshmarket.com
          </a>
          。安装命令使用官方机制：
          <code className="ml-1 rounded bg-[#f1f5f9] px-1 text-[11px]">dsh plugin --profile web add &lt;name&gt;</code>
        </p>
        <p className="mt-1 text-xs leading-5 text-[#8a93a2]">{hostNote}</p>
      </div>

      {bridgeStatus === "error" ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-900/40 dark:bg-amber-950/30 dark:text-amber-100">
          <div className="font-medium">Bridge 当前不可用，但不阻止浏览插件市场。</div>
          {bridgeError ? <div className="mt-1 text-xs">{bridgeError}</div> : null}
          <button
            type="button"
            onClick={onRetryBridge}
            className="mt-2 inline-flex h-7 items-center rounded-lg bg-white px-2.5 text-xs font-medium text-[#17181c] ring-1 ring-amber-200"
          >
            重试连接
          </button>
        </div>
      ) : null}

      {error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>
      ) : null}

      <section>
        <h2 className="text-sm font-semibold text-[#17181c] dark:text-text">默认导入清单</h2>
        {loadingDefaults ? (
          <div className="mt-2 text-sm text-[#8a93a2]">正在加载默认插件…</div>
        ) : (
          <ul className="mt-2 space-y-2">
            {defaults.map((plugin) => (
              <li
                key={plugin.installName}
                className="rounded-xl border border-[#e4e8ef] bg-white p-3 dark:border-surface-border dark:bg-surface"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <div className="font-medium text-[#17181c] dark:text-text">{plugin.installName}</div>
                  <span className={`rounded-md px-1.5 py-0.5 text-[11px] font-medium ${policyClass(plugin.policy)}`}>
                    {policyLabel(plugin.policy)}
                  </span>
                  {!plugin.inOfficialCatalog ? (
                    <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-600">
                      未出现在官方目录
                    </span>
                  ) : null}
                  {plugin.requestedName !== plugin.installName ? (
                    <span className="text-[11px] text-[#8a93a2]">请求名 {plugin.requestedName}</span>
                  ) : null}
                </div>
                <p className="mt-1 text-sm text-[#566174] dark:text-text-muted">
                  {plugin.description || plugin.summary}
                </p>
                {plugin.note ? (
                  <p className="mt-1 text-xs text-[#8a93a2]">{plugin.note}</p>
                ) : null}
                <RemoteEntryNote entry={plugin.remoteEntry} />
                <code className="mt-2 block overflow-x-auto rounded-lg bg-[#f8fafc] px-2 py-1 text-[11px] text-[#3d4553]">
                  {plugin.installCommand}
                </code>
              </li>
            ))}
          </ul>
        )}
      </section>

      {section === "marketplace" ? (
        <section>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-semibold text-[#17181c] dark:text-text">官方目录</h2>
            <span className="text-xs text-[#8a93a2]">{total ? `共 ${total} 个插件` : null}</span>
          </div>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="搜索官方插件目录"
            className="mt-2 h-9 w-full rounded-lg border border-[#e4e8ef] bg-white px-3 text-sm outline-none focus:border-[#1260cc] dark:border-surface-border dark:bg-surface"
          />
          {loadingCatalog ? (
            <div className="mt-2 text-sm text-[#8a93a2]">正在加载官方目录…</div>
          ) : (
            <ul className="mt-2 space-y-2">
              {catalog.map((plugin) => (
                <li
                  key={plugin.name}
                  className="rounded-xl border border-[#e4e8ef] bg-white p-3 dark:border-surface-border dark:bg-surface"
                >
                  <div className="font-medium text-[#17181c] dark:text-text">{plugin.name}</div>
                  {plugin.description ? (
                    <p className="mt-1 text-sm text-[#566174] dark:text-text-muted">{plugin.description}</p>
                  ) : null}
                  <RemoteEntryNote entry={plugin.remoteEntry} />
                  <code className="mt-2 block overflow-x-auto rounded-lg bg-[#f8fafc] px-2 py-1 text-[11px] text-[#3d4553]">
                    dsh plugin --profile web add {plugin.name}
                  </code>
                  {plugin.homepage ? (
                    <a
                      className="mt-2 inline-block text-xs text-[#075ecc] underline"
                      href={plugin.homepage}
                      target="_blank"
                      rel="noreferrer"
                    >
                      在官方市场查看
                    </a>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}
    </div>
  );
}
