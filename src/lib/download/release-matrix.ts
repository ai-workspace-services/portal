import "server-only";

import {
  type DownloadChannelsConfig,
  type DownloadPlatformId,
  type MirrorRegion,
  type ReleaseChannelName,
  type ReleaseMatrixDocument,
  type ReleaseMatrixEntry,
  type ReleaseMatrixHistoryItem,
  type ReleaseMatrixPackage,
  type ReleaseMatrixPlatform,
  type ReleasePackageAudience,
} from "./channels-types";

const MATRIX_REVALIDATE_SECONDS = 300;
const MATRIX_FETCH_TIMEOUT_MS = 3000;

export type FetchedReleaseMatrix = {
  matrix: ReleaseMatrixDocument;
  fetchedFrom: MirrorRegion;
};

const VALID_PLATFORMS = new Set<DownloadPlatformId>([
  "macos",
  "windows",
  "linux",
  "ios",
  "android",
]);

const VALID_AUDIENCES = new Set<ReleasePackageAudience>([
  "end_user",
  "sideload",
  "store_only",
  "internal",
]);

const VALID_CHANNELS = new Set<ReleaseChannelName>([
  "stable",
  "latest",
  "release-branch",
  "build",
]);

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parsePackage(raw: unknown): ReleaseMatrixPackage | undefined {
  if (!isPlainRecord(raw)) return undefined;
  if (
    typeof raw.name !== "string" ||
    typeof raw.format !== "string" ||
    typeof raw.path !== "string"
  ) {
    return undefined;
  }
  const audience =
    typeof raw.audience === "string" &&
    VALID_AUDIENCES.has(raw.audience as ReleasePackageAudience)
      ? (raw.audience as ReleasePackageAudience)
      : "end_user";
  return {
    name: raw.name,
    format: raw.format,
    arch: typeof raw.arch === "string" ? raw.arch : "",
    path: raw.path,
    size: typeof raw.size === "number" ? raw.size : undefined,
    sha256: typeof raw.sha256 === "string" ? raw.sha256 : undefined,
    primary: Boolean(raw.primary),
    audience,
    githubUrl: typeof raw.githubUrl === "string" ? raw.githubUrl : undefined,
  };
}

function parsePlatform(raw: unknown): ReleaseMatrixPlatform | undefined {
  if (!isPlainRecord(raw)) return undefined;
  if (
    typeof raw.id !== "string" ||
    !VALID_PLATFORMS.has(raw.id as DownloadPlatformId)
  ) {
    return undefined;
  }
  const packages = Array.isArray(raw.packages)
    ? raw.packages
        .map(parsePackage)
        .filter((pkg): pkg is ReleaseMatrixPackage => Boolean(pkg))
    : [];
  const supportStatus =
    raw.supportStatus === "unsupported" ? "unsupported" : "supported";
  const label = typeof raw.label === "string" ? raw.label : raw.id;
  return {
    id: raw.id as DownloadPlatformId,
    label,
    labelZh: typeof raw.labelZh === "string" ? raw.labelZh : label,
    arch: typeof raw.arch === "string" ? raw.arch : undefined,
    supportStatus,
    packages,
  };
}

function parseEntry(raw: unknown): ReleaseMatrixEntry | undefined {
  if (!isPlainRecord(raw)) return undefined;
  if (
    typeof raw.tag !== "string" ||
    typeof raw.version !== "string" ||
    !Array.isArray(raw.platforms)
  ) {
    return undefined;
  }
  const platforms = raw.platforms
    .map(parsePlatform)
    .filter((platform): platform is ReleaseMatrixPlatform => Boolean(platform));
  const channel =
    typeof raw.channel === "string" &&
    VALID_CHANNELS.has(raw.channel as ReleaseChannelName)
      ? (raw.channel as ReleaseChannelName)
      : "latest";
  let mirrors: ReleaseMatrixEntry["mirrors"];
  if (isPlainRecord(raw.mirrors)) {
    mirrors = {};
    for (const key of ["cn", "global"] as const) {
      const m = raw.mirrors[key];
      if (isPlainRecord(m) && typeof m.synced === "boolean") {
        mirrors[key] = { synced: m.synced };
      }
    }
  }
  return {
    tag: raw.tag,
    version: raw.version,
    buildNumber:
      typeof raw.buildNumber === "string" ? raw.buildNumber : undefined,
    msiVersion: typeof raw.msiVersion === "string" ? raw.msiVersion : undefined,
    channel,
    commitSha: typeof raw.commitSha === "string" ? raw.commitSha : undefined,
    publishedAt:
      typeof raw.publishedAt === "string" ? raw.publishedAt : undefined,
    releaseUrl: typeof raw.releaseUrl === "string" ? raw.releaseUrl : undefined,
    workflowRunUrl:
      typeof raw.workflowRunUrl === "string" ? raw.workflowRunUrl : undefined,
    mirrors,
    platforms,
  };
}

function parseHistoryItem(raw: unknown): ReleaseMatrixHistoryItem | undefined {
  if (!isPlainRecord(raw)) return undefined;
  if (
    typeof raw.tag !== "string" ||
    typeof raw.version !== "string" ||
    typeof raw.matrixPath !== "string"
  ) {
    return undefined;
  }
  const channel =
    typeof raw.channel === "string" &&
    VALID_CHANNELS.has(raw.channel as ReleaseChannelName)
      ? (raw.channel as ReleaseChannelName)
      : "latest";
  return {
    tag: raw.tag,
    version: raw.version,
    buildNumber:
      typeof raw.buildNumber === "string" ? raw.buildNumber : undefined,
    channel,
    publishedAt:
      typeof raw.publishedAt === "string" ? raw.publishedAt : undefined,
    matrixPath: raw.matrixPath,
  };
}

export function parseReleaseMatrixDocument(
  raw: unknown,
): ReleaseMatrixDocument | undefined {
  if (!isPlainRecord(raw)) return undefined;
  if (raw.schemaVersion !== 1 || typeof raw.product !== "string") {
    return undefined;
  }
  if (!isPlainRecord(raw.channels)) return undefined;

  const stable = raw.channels.stable ? parseEntry(raw.channels.stable) : null;
  const latest = raw.channels.latest ? parseEntry(raw.channels.latest) : null;
  if (!stable && !latest) return undefined;

  const defaultChannel =
    raw.defaultChannel === "stable" && stable ? "stable" : "latest";
  const history = Array.isArray(raw.history)
    ? raw.history
        .map(parseHistoryItem)
        .filter((item): item is ReleaseMatrixHistoryItem => Boolean(item))
    : [];

  return {
    schemaVersion: 1,
    product: raw.product,
    generatedAt:
      typeof raw.generatedAt === "string" ? raw.generatedAt : undefined,
    defaultChannel,
    channels: {
      stable: stable ?? null,
      latest: latest ?? null,
    },
    history,
  };
}

const DISTRIBUTION_INDEX: Record<MirrorRegion, string> = {
  cn: "https://cn-repo.svc.plus/repo-index.json",
  global: "https://repo.svc.plus/repo-index.json",
};

async function distributionMatrixUrl(
  productId: string,
  region: MirrorRegion,
  mirrorBase: string,
  fetchImpl: typeof fetch,
): Promise<{ url: string; latestTag?: string; stableTag?: string | null } | undefined> {
  try {
    const response = await fetchImpl(DISTRIBUTION_INDEX[region], {
      signal: AbortSignal.timeout(MATRIX_FETCH_TIMEOUT_MS),
      next: { revalidate: MATRIX_REVALIDATE_SECONDS },
    });
    if (!response.ok) return undefined;
    const index: unknown = await response.json();
    if (!isPlainRecord(index) || index.schemaVersion !== 1 || !isPlainRecord(index.products)) return undefined;
    const product = index.products[productId];
    if (!isPlainRecord(product) || (typeof product.id === "string" && product.id !== productId) || typeof product.releaseMatrixUrl !== "string")
      return undefined;
    const url = new URL(product.releaseMatrixUrl);
    const base = new URL(mirrorBase);
    if (url.protocol !== "https:" || url.origin !== base.origin || url.username || url.password)
      return undefined;
    const latestTag = isPlainRecord(product.latest) && typeof product.latest.tag === "string"
      ? product.latest.tag : undefined;
    const stableTag = product.stable === null
      ? null
      : isPlainRecord(product.stable) && typeof product.stable.tag === "string"
        ? product.stable.tag : undefined;
    return { url: url.toString(), latestTag, stableTag };
  } catch {
    return undefined;
  }
}

export async function fetchProductReleaseMatrix(
  productId: string,
  config: DownloadChannelsConfig,
  preferredRegion: MirrorRegion,
  fetchImpl: typeof fetch = fetch,
): Promise<FetchedReleaseMatrix | undefined> {
  const matrixPath = config.products[productId]?.matrixPath;
  if (!matrixPath) return undefined;

  const normalizedPath = matrixPath.startsWith("/")
    ? matrixPath
    : `/${matrixPath}`;
  const order: MirrorRegion[] =
    preferredRegion === "cn" ? ["cn", "global"] : ["global", "cn"];

  for (const region of order) {
    const mirror = config.mirrors[region];
    if (!mirror?.enabled || !mirror.baseUrl) continue;

    const configuredUrl = `${mirror.baseUrl.replace(/\/+$/, "")}${normalizedPath}`;
    const distribution = productId === "xconnect"
      ? await distributionMatrixUrl(productId, region, mirror.baseUrl, fetchImpl)
      : undefined;
    if (productId === "xconnect" && !distribution) continue;
    const url = distribution?.url ?? configuredUrl;
    try {
      const response = await fetchImpl(url, {
        signal: AbortSignal.timeout(MATRIX_FETCH_TIMEOUT_MS),
        next: { revalidate: MATRIX_REVALIDATE_SECONDS },
      });
      if (!response.ok) continue;

      const json = (await response.json()) as unknown;
      const matrix = parseReleaseMatrixDocument(json);
      if (matrix && matrix.product === productId) {
        const managedTag = distribution?.latestTag;
        if (managedTag && matrix.channels.latest?.tag !== managedTag) {
          const managed = matrix.history.find((item) => item.tag === managedTag);
          if (!managed || !managed.matrixPath.startsWith(`/releases/${productId}/`)) continue;
          const managedUrl = new URL(managed.matrixPath, mirror.baseUrl);
          if (managedUrl.origin !== new URL(mirror.baseUrl).origin) continue;
          const managedResponse = await fetchImpl(managedUrl.toString(), {
            signal: AbortSignal.timeout(MATRIX_FETCH_TIMEOUT_MS),
            next: { revalidate: MATRIX_REVALIDATE_SECONDS },
          });
          if (!managedResponse.ok) continue;
          const entry = parseEntry(await managedResponse.json());
          if (!entry || entry.tag !== managedTag) continue;
          matrix.channels.latest = entry;
        }
        const stableTag = distribution?.stableTag;
        if (stableTag === null) matrix.channels.stable = null;
        if (stableTag && matrix.channels.stable?.tag !== stableTag) {
          const managed = matrix.history.find((item) => item.tag === stableTag);
          if (!managed || !managed.matrixPath.startsWith(`/releases/${productId}/`)) continue;
          const managedUrl = new URL(managed.matrixPath, mirror.baseUrl);
          if (managedUrl.origin !== new URL(mirror.baseUrl).origin) continue;
          const managedResponse = await fetchImpl(managedUrl.toString(), {
            signal: AbortSignal.timeout(MATRIX_FETCH_TIMEOUT_MS),
            next: { revalidate: MATRIX_REVALIDATE_SECONDS },
          });
          if (!managedResponse.ok) continue;
          const entry = parseEntry(await managedResponse.json());
          if (!entry || entry.tag !== stableTag) continue;
          matrix.channels.stable = entry;
        }
        return { matrix, fetchedFrom: region };
      }
    } catch {
      // Fall back to peer mirror or GitHub Release listings cleanly.
    }
  }

  return undefined;
}
