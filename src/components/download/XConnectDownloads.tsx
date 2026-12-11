"use client";

import Link from "next/link";
import { Apple, ArrowUpRight } from "lucide-react";

import CopyButton from "./CopyButton";

import { useLanguage } from "@i18n/LanguageProvider";
import type {
  DownloadCatalogProduct,
  DownloadPlatformId,
} from "@lib/download/catalog";
import {
  resolvePackageDownloadUrl,
  type MirrorConfig,
  type MirrorRegion,
  type StoreChannelConfig,
} from "@lib/download/channels-types";

type Props = {
  product: DownloadCatalogProduct;
  mirrors: Record<MirrorRegion, MirrorConfig>;
  region: MirrorRegion;
  track?: "stable" | "latest";
};

const STORE_BADGES = [
  {
    id: "app-store",
    platform: "ios",
    label: "App Store",
    devices: "iPhone · iPad · Mac",
  },
  {
    id: "google-play",
    platform: "android",
    label: "Google Play",
    devices: "Android",
  },
  {
    id: "microsoft-store",
    platform: "windows",
    label: "Microsoft Store",
    devices: "Windows",
  },
] as const;

const PLATFORM_ORDER: DownloadPlatformId[] = [
  "ios",
  "macos",
  "android",
  "windows",
  "linux",
];

function normalizeArchitecture(architecture: string) {
  if (["amd64", "x86_64", "x64"].includes(architecture)) return "x64";
  if (architecture === "aarch64" || architecture === "arm64-v8a")
    return "arm64";
  return architecture;
}

function canOpenStore(store?: StoreChannelConfig): store is StoreChannelConfig {
  return Boolean(
    store?.url && (store.status === "live" || store.status === "testflight"),
  );
}

const linkClassName =
  "inline-flex items-center gap-0.5 text-primary underline underline-offset-2 hover:text-primary-hover";
const cellClassName =
  "border border-[color:var(--color-surface-border)] px-3 py-3 sm:px-5 sm:py-4";

export default function XConnectDownloads({
  product,
  mirrors,
  region,
  track,
}: Props) {
  const { language } = useLanguage();
  const zh = language === "zh";
  const matrix = product.releaseMatrix;
  const selectedTrack = track && matrix?.channels[track]
    ? track
    : matrix?.channels.latest ? "latest" : "stable";
  const entry = matrix?.channels[selectedTrack] ?? undefined;
  const storeBadges = STORE_BADGES.map((badge) => {
    const store = product.stores?.[badge.platform]?.find(
      (item) => item.id === badge.id,
    );
    const androidTesting =
      badge.platform === "android"
        ? product.stores?.android?.find((item) => item.id === "google-play-testing")
        : undefined;
    const iosTesting =
      badge.platform === "ios"
        ? product.stores?.ios?.find((item) => item.id === "testflight")
        : undefined;
    const windowsTesting =
      badge.platform === "windows"
        ? product.stores?.windows?.find(
            (item) => item.id === "microsoft-store-testing",
          )
        : undefined;
    const macStore =
      badge.platform === "ios"
        ? product.stores?.macos?.find((item) => item.id === "mac-app-store")
        : undefined;
    return {
      ...badge,
      links: [
        ...(canOpenStore(store)
          ? [
              {
                href: store.url,
                devices:
                  badge.platform === "ios" ? "iPhone · iPad" : badge.devices,
              },
            ]
          : []),
        ...(canOpenStore(androidTesting)
          ? [{ href: androidTesting.url, devices: zh ? "加入测试" : "Join testing" }]
          : []),
        ...(canOpenStore(iosTesting)
          ? [{ href: iosTesting.url, devices: zh ? "加入测试" : "Join testing" }]
          : []),
        ...(canOpenStore(windowsTesting)
          ? [
              {
                href: windowsTesting.url,
                devices: zh ? "加入测试" : "Join testing",
              },
            ]
          : []),
        ...(canOpenStore(macStore)
          ? [{ href: macStore.url, devices: "Mac" }]
          : []),
      ],
    };
  });

  const rows = PLATFORM_ORDER.flatMap((id) => {
    const platform = product.platforms.find((item) => item.id === id);
    if (!platform?.supported) return [];

    const packagesByArchitecture = new Map<
      string,
      { label: string; href: string; fallbackLabel?: string; sha256?: string }[]
    >();
    for (const build of entry?.platforms ?? []) {
      if (build.id !== id || build.supportStatus !== "supported") continue;
      for (const pkg of build.packages) {
        if (pkg.audience !== "end_user" && pkg.audience !== "sideload")
          continue;
        const arch = normalizeArchitecture(pkg.arch || build.arch || "");
        if (id === "linux" && arch === "x64" && !/\.(?:deb|rpm|tar\.gz)$/i.test(pkg.name))
          continue;
        const resolved = resolvePackageDownloadUrl(
          pkg,
          region,
          mirrors,
          entry?.mirrors,
        );
        if (!resolved.href) continue;
        const links = packagesByArchitecture.get(arch) ?? [];
        links.push({
          label: pkg.format.toUpperCase(),
          href: resolved.href,
          sha256: pkg.sha256,
          fallbackLabel: resolved.fallback
            ? resolved.sourceRegion === "cn"
              ? "CN"
              : resolved.sourceRegion === "global"
                ? "Global"
                : "GitHub"
            : undefined,
        });
        packagesByArchitecture.set(arch, links);
      }
    }

    const architectures = packagesByArchitecture.size
      ? [...packagesByArchitecture]
      : ([["", []]] as const);
    return architectures.map(([arch, links]) => ({
      id: `${id}:${arch}`,
      label:
        id === "ios" ? "iPhone / iPad" : zh ? platform.labelZh : platform.label,
      architecture: arch || "—",
      links,
    }));
  });

  return (
    <section className="mx-auto max-w-5xl space-y-8 pb-8 pt-4 sm:space-y-10 sm:pt-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-2">
          <h1 className="text-3xl font-semibold tracking-tight text-heading sm:text-4xl">
            XConnect APP
          </h1>
          {entry && (
            <p className="font-mono text-sm text-text-muted">
              v{entry.version} · {entry.channel}
            </p>
          )}
        </div>
        <a
          href={product.releaseUrl}
          className="inline-flex items-center gap-2 rounded-md bg-primary px-3 py-2 text-sm font-semibold text-white hover:bg-primary-hover"
        >
          {zh ? "历史版本" : "Release history"} <ArrowUpRight className="h-4 w-4" aria-hidden />
        </a>
      </header>

      {matrix && (
        <nav aria-label={zh ? "版本选择" : "Release channel"} className="flex flex-wrap items-center gap-2 text-sm">
          {(["latest", "stable"] as const).map((channel) => {
            const version = matrix.channels[channel];
            const label = channel === "latest" ? (zh ? "最新构建" : "Latest build") : (zh ? "稳定版" : "Stable");
            return version ? (
              <Link key={channel} href={{ pathname: "/download", query: { product: "xconnect", region, track: channel } }} scroll={false}
                aria-current={channel === selectedTrack ? "page" : undefined}
                className={`rounded-md border border-[color:var(--color-surface-border)] px-3 py-2 ${channel === selectedTrack ? "bg-primary/10 text-primary" : "text-text-muted"}`}>
                {label} · v{version.version}
              </Link>
            ) : (
              <span key={channel} className="rounded-md border border-[color:var(--color-surface-border)] px-3 py-2 text-text-muted" aria-disabled="true">
                {label} · {zh ? "暂无" : "Unavailable"}
              </span>
            );
          })}
        </nav>
      )}

      <section aria-labelledby="xconnect-stores" className="space-y-3">
        <h2 id="xconnect-stores" className="text-lg font-semibold text-heading">
          {zh ? "海外应用商店" : "International app stores"}
        </h2>
        <ul className="grid gap-6 sm:grid-cols-3">
          {storeBadges.map(({ id, links, label, devices }) => {
            const primary = links[0];
            const badge = (
              <span className="inline-flex min-h-[76px] w-full max-w-[270px] items-center gap-3 rounded-xl border-2 border-neutral-400 bg-neutral-950 px-4 py-2 text-left text-white">
                {id === "app-store" ? (
                  <Apple className="h-10 w-10 shrink-0 fill-white stroke-white" aria-hidden />
                ) : (
                  <img src={`/images/store/${id}.svg`} className="h-10 w-10 shrink-0 object-contain" alt="" aria-hidden="true" />
                )}
                <span className="min-w-0 leading-tight">
                  <span className="block text-xs">{id === "google-play" ? "GET IT ON" : id === "app-store" ? "Download on the" : "Download from the"}</span>
                  <span className="block whitespace-nowrap text-2xl font-semibold tracking-tight">{label}</span>
                </span>
              </span>
            );
            return (
              <li key={id} className="flex flex-col items-center gap-2 text-center">
                {primary ? <a href={primary.href} aria-label={`${label} · ${primary.devices}`}>{badge}</a> : badge}
                <p className="text-sm text-text-muted">{devices}{!primary && (zh ? " · 暂未上架" : " · Coming soon")}</p>
                {links.slice(1).map((link) => (
                  <a key={link.href} href={link.href} className={linkClassName}>{link.devices}<ArrowUpRight className="h-3.5 w-3.5" aria-hidden /></a>
                ))}
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="xconnect-direct" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2
            id="xconnect-direct"
            className="text-lg font-semibold text-heading"
          >
            {zh ? "下载安装包" : "Direct downloads"}
          </h2>
          <nav
            aria-label={zh ? "下载镜像" : "Download mirrors"}
            className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap"
          >
            {(["cn", "global"] as const).map((mirrorRegion) => (
              <Link
                key={mirrorRegion}
                href={{
                  pathname: "/download",
                  query: {
                    product: "xconnect",
                    region: mirrorRegion,
                    ...(track && { track }),
                  },
                }}
                scroll={false}
                aria-current={region === mirrorRegion ? "true" : undefined}
                className={`inline-flex min-h-[44px] items-center justify-center rounded-md border border-[color:var(--color-surface-border)] px-3 py-2 text-center text-sm font-medium hover:text-primary sm:min-h-0 ${region === mirrorRegion ? "bg-primary/10 text-primary" : "text-text-muted"}`}
              >
                {mirrorRegion === "cn"
                  ? zh
                    ? "CN · 中国大陆"
                    : "CN · Mainland China"
                  : zh
                    ? "Global · 海外"
                    : "Global · International"}
              </Link>
            ))}
          </nav>
        </div>
        <div className="overflow-x-auto">
          <table className="block w-full border-collapse text-left text-sm text-heading sm:table sm:table-fixed sm:text-base">
            <caption className="sr-only">XConnect APP</caption>
            <thead className="hidden bg-surface-muted text-center sm:table-header-group">
              <tr>
                <th scope="col" className={`${cellClassName} w-[27%]`}>
                  {zh ? "平台" : "Platform"}
                </th>
                <th scope="col" className={`${cellClassName} w-[26%]`}>
                  {zh ? "架构" : "Architecture"}
                </th>
                <th scope="col" className={cellClassName}>
                  {zh ? "下载" : "Downloads"}
                </th>
              </tr>
            </thead>
            <tbody className="block space-y-3 sm:table-row-group sm:space-y-0 sm:bg-surface">
              {rows.map(({ id, label, architecture, links }) => (
                <tr
                  key={id}
                  className="block rounded-xl border border-[color:var(--color-surface-border)] bg-surface p-3 sm:table-row sm:rounded-none sm:border-0 sm:bg-transparent sm:p-0"
                >
                  <th
                    scope="row"
                    className="block break-words pb-1 text-base font-semibold sm:table-cell sm:border sm:border-[color:var(--color-surface-border)] sm:px-5 sm:py-4 sm:text-base sm:font-medium"
                  >
                    {label}
                  </th>
                  <td className="block break-words pb-2 font-mono text-xs text-text-muted sm:table-cell sm:border sm:border-[color:var(--color-surface-border)] sm:px-5 sm:py-4 sm:font-sans sm:text-base">
                    {architecture}
                  </td>
                  <td className="block pt-1 sm:table-cell sm:border sm:border-[color:var(--color-surface-border)] sm:px-5 sm:py-4 sm:pt-4">
                    <ul className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      {links.map(({ label, href, fallbackLabel }) => (
                        <li key={href}>
                          <a href={href} className={linkClassName}>
                            {label}
                            {fallbackLabel && ` · ${fallbackLabel}`}
                            <ArrowUpRight
                              className="h-3.5 w-3.5 shrink-0"
                              aria-hidden
                            />
                          </a>
                        </li>
                      ))}
                      {links.length === 0 && (
                        <li>
                          <a
                            href={product.releaseUrl}
                            className={linkClassName}
                          >
                            {zh ? "查看发布" : "View releases"}
                          </a>
                        </li>
                      )}
                    </ul>
                    {links.some((link) => link.sha256) && (
                      <details className="mt-2 text-xs text-text-muted">
                        <summary className="cursor-pointer">SHA-256</summary>
                        <ul className="mt-2 space-y-2">
                          {links.map(
                            ({ href, label, sha256 }) =>
                              sha256 && (
                                <li
                                  key={href}
                                  className="flex items-center justify-between gap-2"
                                >
                                  <span className="min-w-0 break-all font-mono">
                                    {label} · {sha256}
                                  </span>
                                  <div className="shrink-0">
                                    <CopyButton
                                      text={sha256}
                                      label={
                                        zh
                                          ? `复制 ${label} SHA-256`
                                          : `Copy ${label} SHA-256`
                                      }
                                    />
                                  </div>
                                </li>
                              ),
                          )}
                        </ul>
                      </details>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </section>
  );
}
