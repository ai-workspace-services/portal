// Keep the page request-aware so a newly published GitHub Release can appear
// without rebuilding the marketing site. The upstream fetches remain cached
// for an hour in the server data cache.
export const dynamic = "force-dynamic";
export const revalidate = 3600;

import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";

import AgentPluginsSection from "@/components/download/AgentPluginsSection";
import DownloadCatalog from "@/components/download/DownloadCatalog";
import XConnectDownloads from "@/components/download/XConnectDownloads";
import { PublicPageShell } from "@/components/public/PublicPageShell";
import DeviceSupportNotice from "@/modules/compliance/DeviceSupportNotice";
import { resolveAgentPluginVersions } from "@/lib/download/agent-plugins";
import { getDownloadListings } from "@/lib/download/dl-index-data-artifacts";
import { getOfflinePackageListings } from "@/lib/download/dl-index-data-offline-package";
import {
  buildDownloadCatalog,
  getGithubReleaseTargets,
} from "@/lib/download/catalog";
import { loadDownloadChannelsConfig } from "@/lib/download/channels";
import {
  inferRegionFromHeaders,
  parseChannelPreference,
  parseMirrorRegion,
  parseReleaseTrack,
} from "@/lib/download/channels-types";
import { getGithubReleaseListings } from "@/lib/download/github-releases";
import { fetchProductReleaseMatrix } from "@/lib/download/release-matrix";
import { isFeatureEnabled } from "@lib/featureToggles";
import {
  filterDownloadProducts,
  isPluginsOnlyRequest,
} from "@/lib/download/product-entry";

const catalogMetadata: Metadata = {
  title: "下载 XWorkmate 与 XConnect 官方客户端",
  description:
    "下载 XWorkmate、XConnect 与 AI Workspace 官方客户端及离线安装包，支持 macOS、Windows、Linux、iOS 与 Android，提供国内与全球镜像加速及 SHA-256 校验。",
  alternates: { canonical: "https://xworktech.com/download" },
};

const pluginsMetadata: Metadata = {
  title: "Agent 插件中心 — XWorkmate 与 DSH 插件矩阵",
  description:
    "浏览并安装 shipyard-products 自有 @ai-workspace-lab/* 插件与官方 npm 推荐社区 DSH 插件，支持 DSH、XWorkmate、Antigravity、Codex 与 QMD。",
  alternates: { canonical: "https://xworktech.com/download?product=plugins" },
};

type DownloadSearchParams = {
  product?: string | string[];
  region?: string | string[];
  channel?: string | string[];
  track?: string | string[];
};

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<DownloadSearchParams>;
}): Promise<Metadata> {
  const { product } = await searchParams;
  if (isPluginsOnlyRequest(product)) {
    return pluginsMetadata;
  }
  if (product === "xconnect" || product === "xconnect-app") {
    return {
      title: "XConnect APP",
      alternates: {
        canonical: "https://xconnect.svc.plus/download?product=xconnect",
      },
    };
  }
  return catalogMetadata;
}

export default async function DownloadHome({
  searchParams,
}: {
  searchParams: Promise<DownloadSearchParams>;
}) {
  if (!isFeatureEnabled("appModules", "/download")) {
    notFound();
  }

  const [resolvedSearchParams, reqHeaders, channelsConfig] = await Promise.all([
    searchParams,
    headers(),
    loadDownloadChannelsConfig(),
  ]);

  if (isPluginsOnlyRequest(resolvedSearchParams.product)) {
    const plugins = await resolveAgentPluginVersions();
    return (
      <PublicPageShell>
        <AgentPluginsSection id="plugins" plugins={plugins} focused />
        <div className="mx-auto max-w-6xl px-4 pb-10 sm:px-6 lg:px-8">
          <DeviceSupportNotice />
        </div>
      </PublicPageShell>
    );
  }

  const initialRegion =
    parseMirrorRegion(resolvedSearchParams.region) ??
    inferRegionFromHeaders(
      reqHeaders.get("cf-ipcountry"),
      reqHeaders.get("accept-language"),
    );
  const initialChannel =
    parseChannelPreference(resolvedSearchParams.channel) ??
    (initialRegion === "cn" ? "direct" : "store");
  const initialTrack = parseReleaseTrack(resolvedSearchParams.track);

  const matrixProductIds = Object.entries(channelsConfig.products)
    .filter(([, cfg]) => Boolean(cfg.matrixPath))
    .map(([productId]) => productId);

  const [
    allListings,
    offlinePackageListings,
    githubReleaseListings,
    matrixEntries,
  ] = await Promise.all([
    getDownloadListings(),
    getOfflinePackageListings(),
    getGithubReleaseListings(getGithubReleaseTargets()),
    Promise.all(
      matrixProductIds.map(
        async (productId) =>
          [
            productId,
            await fetchProductReleaseMatrix(
              productId,
              channelsConfig,
              initialRegion,
            ),
          ] as const,
      ),
    ),
  ]);

  const releaseMatrices = Object.fromEntries(matrixEntries);

  const catalog = filterDownloadProducts(
    buildDownloadCatalog(
      [...githubReleaseListings, ...allListings, ...offlinePackageListings],
      {
        channelsConfig,
        releaseMatrices,
      },
    ),
    resolvedSearchParams.product,
  );

  // Keep ?product=xconnect isolated to preserve App Store review neutrality.
  const isXConnectOnly =
    catalog.length === 1 && catalog[0].id === "xconnect-app";
  const plugins = isXConnectOnly ? [] : await resolveAgentPluginVersions();

  return (
    <PublicPageShell>
      {isXConnectOnly ? (
        <XConnectDownloads
          product={catalog[0]}
          mirrors={channelsConfig.mirrors}
          region={initialRegion}
          track={initialTrack}
        />
      ) : (
        <>
          <DownloadCatalog
            catalog={catalog}
            mirrors={channelsConfig.mirrors}
            initialRegion={initialRegion}
            initialChannel={initialChannel}
            initialTrack={initialTrack}
          />
          <AgentPluginsSection id="plugins" plugins={plugins} />
        </>
      )}
      <div className="mx-auto max-w-6xl px-4 pb-10 sm:px-6 lg:px-8">
        <DeviceSupportNotice />
      </div>
    </PublicPageShell>
  );
}
