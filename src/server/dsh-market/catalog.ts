import "server-only";

import {
  DEFAULT_DSH_PLUGINS,
  DSH_PLUGIN_CATALOG_URL,
  officialInstallCommand,
  reservedDshDbotRemoteEntry,
  isDshDbotClassPlugin,
  type DefaultDshPluginSpec,
} from "@/config/dshDefaultPlugins";

export type CatalogPlugin = {
  name: string;
  title?: string;
  description?: string;
  homepage?: string;
  repositoryUrl?: string;
  latestVersion?: string;
  inOfficialCatalog: boolean;
};

type CatalogCache = {
  fetchedAt: number;
  plugins: CatalogPlugin[];
};

const CACHE_TTL_MS = 60 * 60 * 1000;
let cache: CatalogCache | null = null;

function localizedText(value: unknown): string | undefined {
  if (typeof value === "string" && value.trim()) {
    return value.trim();
  }
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    for (const key of ["zh", "en"]) {
      const text = record[key];
      if (typeof text === "string" && text.trim()) {
        return text.trim();
      }
    }
  }
  return undefined;
}

function mapPlugin(raw: unknown): CatalogPlugin | null {
  if (!raw || typeof raw !== "object") {
    return null;
  }
  const item = raw as Record<string, unknown>;
  const name = typeof item.name === "string" ? item.name.trim() : "";
  if (!name) {
    return null;
  }
  const repository = item.repository as { url?: unknown } | undefined;
  const versions = Array.isArray(item.versions) ? item.versions : [];
  const latest = versions[0] as { version?: unknown } | undefined;
  return {
    name,
    title: localizedText(item.title) ?? (typeof item.title === "string" ? item.title : undefined),
    description: localizedText(item.description),
    homepage: typeof item.homepage === "string" ? item.homepage : undefined,
    repositoryUrl:
      typeof repository?.url === "string" ? repository.url : undefined,
    latestVersion:
      typeof latest?.version === "string" ? latest.version : undefined,
    inOfficialCatalog: true,
  };
}

export async function loadOfficialCatalog(
  now = Date.now(),
): Promise<CatalogPlugin[]> {
  if (cache && now - cache.fetchedAt < CACHE_TTL_MS) {
    return cache.plugins;
  }
  const response = await fetch(DSH_PLUGIN_CATALOG_URL, {
    cache: "no-store",
    headers: { Accept: "application/json" },
  });
  if (!response.ok) {
    throw new Error(`Official plugin catalog HTTP ${response.status}`);
  }
  const payload = (await response.json()) as { plugins?: unknown };
  const plugins = Array.isArray(payload.plugins)
    ? payload.plugins
        .map(mapPlugin)
        .filter((item): item is CatalogPlugin => item !== null)
    : [];
  cache = { fetchedAt: now, plugins };
  return plugins;
}

export function withDbotRemoteEntry<T extends { name?: string; installName?: string }>(
  plugin: T,
): T & { remoteEntry?: ReturnType<typeof reservedDshDbotRemoteEntry> } {
  const name = plugin.installName ?? plugin.name ?? "";
  if (!isDshDbotClassPlugin(name)) {
    return plugin;
  }
  return { ...plugin, remoteEntry: reservedDshDbotRemoteEntry() };
}

export function searchCatalog(
  plugins: CatalogPlugin[],
  query: string,
  limit = 40,
): Array<CatalogPlugin & { remoteEntry?: ReturnType<typeof reservedDshDbotRemoteEntry> }> {
  const needle = query.trim().toLowerCase();
  const filtered = needle
    ? plugins.filter((plugin) => {
        const hay = [
          plugin.name,
          plugin.title,
          plugin.description,
          plugin.repositoryUrl,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        return hay.includes(needle);
      })
    : plugins;
  return filtered
    .slice(0, Math.min(Math.max(limit, 1), 100))
    .map((plugin) => withDbotRemoteEntry(plugin));
}

export function resolveDefaultPlugins(
  plugins: CatalogPlugin[],
  specs: DefaultDshPluginSpec[] = DEFAULT_DSH_PLUGINS,
) {
  const byName = new Map(plugins.map((plugin) => [plugin.name, plugin]));
  return specs.map((spec) => {
    const catalog = byName.get(spec.installName);
    return withDbotRemoteEntry({
      ...spec,
      installCommand: officialInstallCommand(spec.installName),
      inOfficialCatalog: Boolean(catalog),
      title: catalog?.title,
      homepage: catalog?.homepage,
      repositoryUrl: catalog?.repositoryUrl,
      latestVersion: catalog?.latestVersion,
      description: catalog?.description ?? spec.summary,
    });
  });
}
