import type { DownloadCatalogProduct } from "./catalog";

const PRODUCT_ID_ALIASES: Record<string, string> = {
  xconnect: "xconnect-app",
  xworkmate: "xworkmate-app",
  "xconnect-one": "xconnect-one",
  "xconnect-zero": "xconnect-one",
  "ai-workspace": "xconnect-one",
  "ai-workspace-offline": "xconnect-one",
  "open-platform": "open-platform-solutions",
  "open-platform-offline": "open-platform-solutions",
};

const PLUGINS_ONLY_VALUES = new Set(["plugins", "agent-plugins"]);

/** Returns true when ?product requests the focused Agent Plugins view. */
export function isPluginsOnlyRequest(
  requested: string | string[] | undefined,
): boolean {
  if (typeof requested !== "string") return false;
  return PLUGINS_ONLY_VALUES.has(requested.trim().toLowerCase());
}

/** A recognized product query scopes the catalog to that product. */
export function filterDownloadProducts(
  catalog: DownloadCatalogProduct[],
  requested: string | string[] | undefined,
): DownloadCatalogProduct[] {
  if (typeof requested !== "string") return catalog;
  const resolvedId = Object.hasOwn(PRODUCT_ID_ALIASES, requested)
    ? PRODUCT_ID_ALIASES[requested]
    : requested;
  const product = catalog.find(
    (entry) => entry.id === requested || entry.id === resolvedId,
  );
  if (!product) return catalog;
  return [product];
}
