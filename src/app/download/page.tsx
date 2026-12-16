// Keep the page request-aware so a newly published GitHub Release can appear
// without rebuilding the marketing site. The upstream fetches remain cached
// for an hour in the server data cache.
export const dynamic = "force-dynamic";
export const revalidate = 3600;

import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";

import DownloadCatalog from "@/components/download/DownloadCatalog";
import XConnectDownloads from "@/components/download/XConnectDownloads";
import { PublicPageShell } from "@/components/public/PublicPageShell";
import { BreadcrumbJsonLd } from "@/components/seo/BreadcrumbJsonLd";
import DeviceSupportNotice from "@/modules/compliance/DeviceSupportNotice";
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
import { filterDownloadProducts } from "@/lib/download/product-entry";
import {
  XCONNECT_ORIGIN,
  buildLanguageAlternates,
  resolveHostProfile,
  resolvePublicOrigin,
} from "@/lib/seoHostPolicy";

const CATALOG_TITLE = "下载 XWorkmate 与 XConnect 官方客户端";
const CATALOG_DESCRIPTION =
  "下载 XWorkmate、XConnect 与 AI Workspace 官方客户端及离线安装包，支持 macOS、Windows、Linux、iOS 与 Android，提供国内与全球镜像加速及 SHA-256 校验。";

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
  const [{ product }, requestHeaders] = await Promise.all([
    searchParams,
    headers(),
  ]);
  const requestHost =
    requestHeaders.get("x-forwarded-host") || requestHeaders.get("host");
  const profile = resolveHostProfile(requestHost);
  const origin = resolvePublicOrigin(requestHost);

  if (product === "xconnect" || product === "xconnect-app") {
    const xconnectUrl = `${XCONNECT_ORIGIN}/download?product=xconnect`;
    const title = "XConnect APP";
    const description =
      "下载 XConnect 官方客户端，支持 macOS、Windows、Linux、iOS 与 Android，提供实时连接诊断与多区域加速。";
    return {
      title,
      description,
      alternates: buildLanguageAlternates(xconnectUrl),
      openGraph: {
        type: "website",
        url: xconnectUrl,
        title,
        description,
      },
    };
  }

  const url = `${origin}/download`;
  const title =
    profile === "xconnect" ? "下载 XConnect 官方客户端" : CATALOG_TITLE;
  const description =
    profile === "xconnect"
      ? "下载 XConnect 官方客户端及离线安装包，支持 macOS、Windows、Linux、iOS 与 Android，提供国内与全球镜像加速及 SHA-256 校验。"
      : CATALOG_DESCRIPTION;

  return {
    title,
    description,
    alternates: buildLanguageAlternates(url),
    openGraph: {
      type: "website",
      url,
      title,
      description,
    },
  };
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

  const requestHost =
    reqHeaders.get("x-forwarded-host") || reqHeaders.get("host");
  const profile = resolveHostProfile(requestHost);
  const origin = resolvePublicOrigin(requestHost);
  const breadcrumbItems =
    profile === "xconnect"
      ? [
          { name: "XConnect", path: "/" },
          { name: "Download", path: "/download" },
        ]
      : [
          { name: "Home", path: "/" },
          { name: "Download", path: "/download" },
        ];

  return (
    <PublicPageShell>
      <BreadcrumbJsonLd items={breadcrumbItems} origin={origin} />
      {catalog.length === 1 && catalog[0].id === "xconnect-app" ? (
        <XConnectDownloads
          product={catalog[0]}
          mirrors={channelsConfig.mirrors}
          region={initialRegion}
          track={initialTrack}
        />
      ) : (
        <DownloadCatalog
          catalog={catalog}
          mirrors={channelsConfig.mirrors}
          initialRegion={initialRegion}
          initialChannel={initialChannel}
          initialTrack={initialTrack}
        />
      )}
      <div className="mx-auto max-w-6xl px-4 pb-10 sm:px-6 lg:px-8">
        <DeviceSupportNotice />
      </div>
    </PublicPageShell>
  );
}
