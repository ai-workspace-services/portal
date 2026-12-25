import { resolveHostProfile, type SiteHostProfile } from "@/lib/seoHostPolicy";

export type SurfaceKey =
  | "xconnect"
  | "console"
  | "xworkmate"
  | "xconnect-zero"
  | "openplatform";

export type MaintenanceNoticeMode = "banner" | "page";

export interface SurfaceManifest {
  readonly key: SurfaceKey;
  readonly hostProfile: SiteHostProfile;
  readonly brandName: string;
  readonly brandMarkSrc?: string;
  /**
   * Explicit allowlist of sidebar route IDs visible in /panel on this surface.
   * `null` keeps the full extension-registry sidebar (subject to RBAC guards).
   */
  readonly sidebarItemAllowlist: readonly string[] | null;
  /**
   * When true, keep UI/copy/download surfaces isolated for app-store review neutrality.
   */
  readonly storeReviewSafe: boolean;
  /**
   * Controls whether free-trial notices/banners are shown on this surface.
   */
  readonly showTrialBanner: boolean;
  /**
   * Metadata ready for future maintenance fallback presentation.
   */
  readonly maintenanceNoticeMode: MaintenanceNoticeMode;
}

/**
 * Single declarative source of truth for per-host product surface profiles.
 * Keep xconnect.svc.plus focused on XConnect-essential routes without mutating
 * capabilities.generated.ts or trimming console.svc.plus / xworkmate surfaces.
 */
export const SURFACE_MANIFESTS = {
  xconnect: {
    key: "xconnect",
    hostProfile: "xconnect",
    brandName: "XConnect",
    brandMarkSrc: "/marketing/xconnect/brand-mark.png",
    sidebarItemAllowlist: [
      "dashboard",
      "subscription",
      "ldp",
      "appearance",
    ],
    storeReviewSafe: true,
    showTrialBanner: true,
    maintenanceNoticeMode: "banner",
  },
  console: {
    key: "console",
    hostProfile: "console",
    brandName: "XWorkmate",
    sidebarItemAllowlist: null,
    storeReviewSafe: false,
    showTrialBanner: true,
    maintenanceNoticeMode: "banner",
  },
  xworkmate: {
    key: "xworkmate",
    hostProfile: "xworkmate",
    brandName: "XWorkmate",
    sidebarItemAllowlist: null,
    storeReviewSafe: false,
    showTrialBanner: true,
    maintenanceNoticeMode: "banner",
  },
  "xconnect-zero": {
    key: "xconnect-zero",
    hostProfile: "xconnect-zero",
    brandName: "XConnect Zero",
    sidebarItemAllowlist: null,
    storeReviewSafe: false,
    showTrialBanner: false,
    maintenanceNoticeMode: "banner",
  },
  openplatform: {
    key: "openplatform",
    hostProfile: "open-platform",
    brandName: "Open Platform",
    sidebarItemAllowlist: null,
    storeReviewSafe: false,
    showTrialBanner: false,
    maintenanceNoticeMode: "banner",
  },
} as const satisfies Record<SurfaceKey, SurfaceManifest>;

export function resolveSurfaceManifest(
  rawHost: string | null | undefined,
): SurfaceManifest {
  const profile = resolveHostProfile(rawHost);
  switch (profile) {
    case "xconnect":
      return SURFACE_MANIFESTS.xconnect;
    case "xworkmate":
      return SURFACE_MANIFESTS.xworkmate;
    case "xconnect-zero":
      return SURFACE_MANIFESTS["xconnect-zero"];
    case "open-platform":
      return SURFACE_MANIFESTS.openplatform;
    case "console":
    case "brand":
    case "svc-plus":
    case "internal":
      return SURFACE_MANIFESTS.console;
  }
}

export function isSidebarItemAllowed(
  manifest: SurfaceManifest,
  itemId: string | undefined,
): boolean {
  if (manifest.sidebarItemAllowlist === null) {
    return true;
  }
  return Boolean(itemId && manifest.sidebarItemAllowlist.includes(itemId));
}
