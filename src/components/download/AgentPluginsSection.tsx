"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ExternalLink,
  Package,
  Puzzle,
  Search,
  TerminalSquare,
} from "lucide-react";

import CopyButton from "@/components/download/CopyButton";
import { Github } from "@/components/icons/brand";
import { useLanguage } from "@i18n/LanguageProvider";
import {
  AGENT_PLUGIN_CATEGORY_LABELS,
  AGENT_PLUGIN_HOST_LABELS,
  AGENT_PLUGIN_HOST_ORDER,
  INSTALL_COMMAND_MODES,
  buildPluginInstallCommand,
  type AgentPluginCategory,
  type AgentPluginCollection,
  type AgentPluginHost,
  type InstallCommandMode,
  type ResolvedAgentPlugin,
} from "@lib/download/agent-plugins";

type AgentPluginsSectionProps = {
  plugins: ResolvedAgentPlugin[];
  id?: string;
  focused?: boolean;
};

type CategoryFilter = "all" | AgentPluginCategory;
type HostFilter = "all" | AgentPluginHost;

export default function AgentPluginsSection({
  plugins,
  id = "plugins",
  focused = false,
}: AgentPluginsSectionProps) {
  const { language } = useLanguage();
  const isChinese = language === "zh";

  const [activeTab, setActiveTab] =
    useState<AgentPluginCollection>("first_party");
  const [selectedCategory, setSelectedCategory] =
    useState<CategoryFilter>("all");
  const [selectedHost, setSelectedHost] = useState<HostFilter>("all");
  const [installMode, setInstallMode] = useState<InstallCommandMode>("dsh");
  const [query, setQuery] = useState("");

  const firstPartyPlugins = useMemo(
    () => plugins.filter((item) => item.collection === "first_party"),
    [plugins],
  );
  const communityPlugins = useMemo(
    () => plugins.filter((item) => item.collection === "community"),
    [plugins],
  );

  const tabPlugins =
    activeTab === "first_party" ? firstPartyPlugins : communityPlugins;

  const availableCategories = useMemo(() => {
    const seen = new Set<AgentPluginCategory>();
    for (const item of tabPlugins) seen.add(item.category);
    return Array.from(seen);
  }, [tabPlugins]);

  const hostCounts = useMemo(() => {
    const counts = new Map<AgentPluginHost, number>();
    for (const item of tabPlugins) {
      for (const host of item.hosts) {
        counts.set(host, (counts.get(host) ?? 0) + 1);
      }
    }
    return counts;
  }, [tabPlugins]);

  const availableHosts = useMemo(
    () => AGENT_PLUGIN_HOST_ORDER.filter((host) => (hostCounts.get(host) ?? 0) > 0),
    [hostCounts],
  );

  const effectiveCategory: CategoryFilter =
    selectedCategory === "all" || availableCategories.includes(selectedCategory)
      ? selectedCategory
      : "all";

  const effectiveHost: HostFilter =
    selectedHost === "all" || availableHosts.includes(selectedHost)
      ? selectedHost
      : "all";

  const filteredPlugins = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return tabPlugins.filter((plugin) => {
      if (effectiveCategory !== "all" && plugin.category !== effectiveCategory) {
        return false;
      }
      if (effectiveHost !== "all" && !plugin.hosts.includes(effectiveHost)) {
        return false;
      }
      if (!normalized) return true;
      const haystack = [
        plugin.packageName,
        plugin.label,
        plugin.labelZh,
        plugin.description,
        plugin.descriptionZh,
        plugin.note ?? "",
        plugin.noteZh ?? "",
        ...plugin.hosts,
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(normalized);
    });
  }, [effectiveCategory, effectiveHost, query, tabPlugins]);

  const handleTabChange = (nextTab: AgentPluginCollection) => {
    setActiveTab(nextTab);
    setSelectedCategory("all");
    setSelectedHost("all");
  };

  const HeadingTag = focused ? "h1" : "h2";

  return (
    <section
      id={id}
      aria-labelledby={`${id}-heading`}
      className="mx-auto max-w-6xl px-4 pb-12 pt-4 sm:px-6 lg:px-8"
    >
      <div className="rounded-[12px] border border-[color:var(--color-surface-border)] bg-white p-5 shadow-sm sm:p-6 dark:bg-surface">
        {focused ? (
          <div className="mb-4">
            <Link
              href="/download"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-text-muted transition hover:text-primary"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
              {isChinese ? "返回全部客户端下载" : "Back to client downloads"}
            </Link>
          </div>
        ) : null}

        <div className="flex flex-col gap-4 border-b border-[color:var(--color-surface-border)] pb-5 md:flex-row md:items-end md:justify-between">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-0.5 text-eyebrow font-semibold text-primary">
              <Puzzle className="h-3.5 w-3.5" aria-hidden />
              <span>{isChinese ? "Agent 插件矩阵" : "Agent Plugin Matrix"}</span>
            </div>
            <HeadingTag
              id={`${id}-heading`}
              className="mt-2 text-2xl font-semibold tracking-tight text-heading"
            >
              {isChinese ? "Agent 插件中心" : "Agent Plugins"}
            </HeadingTag>
            <p className="mt-1.5 max-w-2xl text-sm leading-6 text-text-muted">
              {isChinese
                ? "覆盖 shipyard-products 自有 @ai-workspace-lab/* 插件与官方 npm 推荐社区 DSH 插件，标注原生 AGY (Antigravity)、Codex、GPT Actions、DSH 与 XWorkmate 支持并支持一键复制安装。"
                : "Curated shipyard-products @ai-workspace-lab/* plugins and recommended community DSH packages from npm, with native AGY, Codex, GPT Actions, DSH, and XWorkmate badges."}
            </p>
          </div>

          {!focused ? (
            <Link
              href="/download?product=plugins"
              className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-[6px] border border-[color:var(--color-surface-border)] px-3 py-1.5 text-xs font-semibold text-heading transition hover:border-primary/40 hover:text-primary md:self-auto"
            >
              {isChinese ? "独立视图" : "Standalone view"}
              <ExternalLink className="h-3.5 w-3.5" aria-hidden />
            </Link>
          ) : null}
        </div>

        <div
          role="tablist"
          aria-label={isChinese ? "插件来源分类" : "Plugin collections"}
          className="mt-5 flex flex-wrap gap-2"
        >
          <button
            type="button"
            role="tab"
            id={`${id}-tab-first-party`}
            aria-selected={activeTab === "first_party"}
            aria-controls={`${id}-panel`}
            onClick={() => handleTabChange("first_party")}
            className={`inline-flex items-center gap-2 rounded-[8px] border px-4 py-2 text-sm font-semibold transition ${
              activeTab === "first_party"
                ? "border-primary bg-primary text-white shadow-sm"
                : "border-[color:var(--color-surface-border)] bg-[var(--color-surface-muted)]/50 text-heading hover:border-primary/40 hover:text-primary"
            }`}
          >
            <span>
              {isChinese
                ? `自有插件 (shipyard-products · ${firstPartyPlugins.length})`
                : `First-party (shipyard-products · ${firstPartyPlugins.length})`}
            </span>
          </button>
          <button
            type="button"
            role="tab"
            id={`${id}-tab-community`}
            aria-selected={activeTab === "community"}
            aria-controls={`${id}-panel`}
            onClick={() => handleTabChange("community")}
            className={`inline-flex items-center gap-2 rounded-[8px] border px-4 py-2 text-sm font-semibold transition ${
              activeTab === "community"
                ? "border-primary bg-primary text-white shadow-sm"
                : "border-[color:var(--color-surface-border)] bg-[var(--color-surface-muted)]/50 text-heading hover:border-primary/40 hover:text-primary"
            }`}
          >
            <span>
              {isChinese
                ? "推荐社区 DSH 插件 (官方 npm)"
                : "Recommended Community DSH Plugins (npm)"}
            </span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-eyebrow font-medium ${
                activeTab === "community"
                  ? "bg-white/20 text-white"
                  : "bg-white text-text-muted dark:bg-surface"
              }`}
            >
              {communityPlugins.length}
            </span>
          </button>
        </div>

        <div className="mt-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedCategory("all")}
              className={`rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                effectiveCategory === "all"
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-[color:var(--color-surface-border)] text-text-muted hover:border-primary/40 hover:text-heading"
              }`}
            >
              {isChinese ? "全部" : "All"}
            </button>
            {availableCategories.map((category) => {
              const label = AGENT_PLUGIN_CATEGORY_LABELS[category];
              const active = effectiveCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => setSelectedCategory(category)}
                  className={`rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                    active
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-[color:var(--color-surface-border)] text-text-muted hover:border-primary/40 hover:text-heading"
                  }`}
                >
                  {isChinese ? label.zh : label.en}
                </button>
              );
            })}
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-subtle"
                aria-hidden
              />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={
                  isChinese
                    ? "搜索插件名、包名或宿主..."
                    : "Search plugin, package, or host..."
                }
                aria-label={isChinese ? "搜索插件" : "Search plugins"}
                className="w-full rounded-[6px] border border-[color:var(--color-surface-border)] bg-white py-1.5 pl-8 pr-3 text-xs text-heading placeholder:text-text-subtle focus:border-primary focus:outline-none sm:w-56 dark:bg-surface"
              />
            </div>

            <div
              role="group"
              aria-label={isChinese ? "安装命令格式" : "Install command mode"}
              className="inline-flex shrink-0 rounded-[6px] border border-[color:var(--color-surface-border)] bg-[var(--color-surface-muted)]/50 p-0.5"
            >
              {INSTALL_COMMAND_MODES.map((mode) => {
                const active = installMode === mode.id;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setInstallMode(mode.id)}
                    className={`rounded-[5px] px-2.5 py-1 font-mono text-eyebrow font-semibold transition ${
                      active
                        ? "bg-white text-primary shadow-sm dark:bg-surface"
                        : "text-text-muted hover:text-heading"
                    }`}
                  >
                    {mode.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {availableHosts.length > 0 ? (
          <div
            role="group"
            aria-label={isChinese ? "按支持宿主筛选" : "Filter by host"}
            className="mt-3 flex flex-wrap items-center gap-1.5"
          >
            <span className="mr-1 text-xs font-medium text-text-muted">
              {isChinese ? "支持宿主：" : "Host:"}
            </span>
            <button
              type="button"
              aria-pressed={effectiveHost === "all"}
              onClick={() => setSelectedHost("all")}
              className={`rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                effectiveHost === "all"
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-[color:var(--color-surface-border)] text-text-muted hover:border-primary/40 hover:text-heading"
              }`}
            >
              {isChinese ? "全部宿主" : "All hosts"}
            </button>
            {availableHosts.map((host) => {
              const label = AGENT_PLUGIN_HOST_LABELS[host];
              const count = hostCounts.get(host) ?? 0;
              const active = effectiveHost === host;
              return (
                <button
                  key={host}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelectedHost(host)}
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                    active
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-[color:var(--color-surface-border)] text-text-muted hover:border-primary/40 hover:text-heading"
                  }`}
                >
                  <span>{isChinese ? label.zh : label.en}</span>
                  <span className="rounded-full bg-[var(--color-surface-muted)] px-1.5 text-eyebrow text-text-muted">
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        ) : null}

        <div
          id={`${id}-panel`}
          role="tabpanel"
          aria-labelledby={
            activeTab === "first_party"
              ? `${id}-tab-first-party`
              : `${id}-tab-community`
          }
          className="mt-5"
        >
          {filteredPlugins.length === 0 ? (
            <div className="rounded-[10px] border border-dashed border-[color:var(--color-surface-border)] bg-[var(--color-surface-muted)]/30 px-4 py-10 text-center">
              <p className="text-sm font-medium text-heading">
                {isChinese
                  ? "未找到匹配的插件"
                  : "No matching plugins found"}
              </p>
              <p className="mt-1 text-xs text-text-muted">
                {isChinese
                  ? "请尝试清空搜索词或切换分类筛选。"
                  : "Try clearing the search query or switching category filters."}
              </p>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {filteredPlugins.map((plugin) => {
                const command = buildPluginInstallCommand(
                  plugin.packageName,
                  installMode,
                );
                const categoryLabel =
                  AGENT_PLUGIN_CATEGORY_LABELS[plugin.category];
                return (
                  <article
                    key={plugin.id}
                    className="flex flex-col justify-between rounded-[10px] border border-[color:var(--color-surface-border)] bg-[var(--color-surface-muted)]/20 p-4 transition hover:border-primary/30"
                  >
                    <div>
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="text-sm font-semibold text-heading">
                            {isChinese ? plugin.labelZh : plugin.label}
                          </h3>
                          <p className="mt-0.5 break-all font-mono text-eyebrow text-text-muted">
                            {plugin.packageName}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <span className="rounded-full bg-[var(--color-surface-muted)] px-2 py-0.5 text-eyebrow font-medium text-text-muted">
                            {isChinese ? categoryLabel.zh : categoryLabel.en}
                          </span>
                          <span className="rounded-full bg-primary/10 px-2 py-0.5 font-mono text-eyebrow font-semibold text-primary">
                            v{plugin.version}
                          </span>
                        </div>
                      </div>

                      <p className="mt-2.5 text-xs leading-5 text-text-muted">
                        {isChinese ? plugin.descriptionZh : plugin.description}
                      </p>

                      {plugin.note || plugin.noteZh ? (
                        <p className="mt-2 text-eyebrow font-medium text-amber-700 dark:text-amber-400">
                          {isChinese ? plugin.noteZh : plugin.note}
                        </p>
                      ) : null}

                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {plugin.hosts.map((host) => (
                          <span
                            key={host}
                            className="rounded-[5px] border border-[color:var(--color-surface-border)] bg-white px-2 py-0.5 text-eyebrow font-medium text-heading dark:bg-surface"
                          >
                            {host}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="mt-4 space-y-2.5 border-t border-[color:var(--color-surface-border)] pt-3">
                      <div className="flex items-center gap-2">
                        <div className="flex min-w-0 flex-1 items-center gap-2 rounded-[6px] border border-[color:var(--color-surface-border)] bg-white px-3 py-2 dark:bg-surface">
                          <TerminalSquare
                            className="h-3.5 w-3.5 shrink-0 text-text-subtle"
                            aria-hidden
                          />
                          <code className="truncate font-mono text-eyebrow text-heading">
                            {command}
                          </code>
                        </div>
                        <CopyButton
                          text={command}
                          label={
                            isChinese
                              ? `复制 ${plugin.packageName} 安装命令`
                              : `Copy install command for ${plugin.packageName}`
                          }
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-3 text-xs font-medium">
                        <a
                          href={plugin.npmUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-primary hover:underline"
                        >
                          <Package className="h-3.5 w-3.5" aria-hidden />
                          <span>npm</span>
                          <ExternalLink className="h-3 w-3" aria-hidden />
                        </a>
                        <a
                          href={plugin.githubUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-text-muted transition hover:text-heading hover:underline"
                        >
                          <Github className="h-3.5 w-3.5" aria-hidden />
                          <span>GitHub</span>
                          <ExternalLink className="h-3 w-3" aria-hidden />
                        </a>
                        {plugin.hostGuides?.map((guide) => (
                          <a
                            key={`${plugin.id}-${guide.host}`}
                            href={guide.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-[5px] border border-primary/25 bg-primary/5 px-1.5 py-0.5 text-eyebrow font-semibold text-primary transition hover:border-primary/50 hover:bg-primary/10"
                          >
                            <span>{isChinese ? guide.labelZh : guide.label}</span>
                            <ExternalLink className="h-2.5 w-2.5" aria-hidden />
                          </a>
                        ))}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
