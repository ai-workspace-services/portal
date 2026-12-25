// @vitest-environment node
import { describe, expect, it } from "vitest";

import {
  CONSOLE_HOST,
  OPEN_PLATFORM_HOST,
  XCONNECT_HOST,
  XCONNECT_ZERO_HOST,
  XWORKMATE_HOST,
} from "@/lib/seoHostPolicy";
import {
  SURFACE_MANIFESTS,
  isSidebarItemAllowed,
  resolveSurfaceManifest,
} from "./surface-manifests";

describe("surface-manifests", () => {
  it("defines all five product surface profiles with required metadata", () => {
    expect(Object.keys(SURFACE_MANIFESTS).sort()).toEqual([
      "console",
      "openplatform",
      "xconnect",
      "xconnect-zero",
      "xworkmate",
    ]);

    for (const manifest of Object.values(SURFACE_MANIFESTS)) {
      expect(manifest.brandName.length).toBeGreaterThan(0);
      expect(typeof manifest.storeReviewSafe).toBe("boolean");
      expect(typeof manifest.showTrialBanner).toBe("boolean");
      expect(["banner", "page"]).toContain(manifest.maintenanceNoticeMode);
    }
  });

  it("configures xconnect strictly for essential sidebar items and store review safety", () => {
    const manifest = resolveSurfaceManifest(XCONNECT_HOST);
    expect(manifest.key).toBe("xconnect");
    expect(manifest.brandName).toBe("XConnect");
    expect(manifest.brandMarkSrc).toBe("/marketing/xconnect/brand-mark.png");
    expect(manifest.sidebarItemAllowlist).toEqual([
      "dashboard",
      "subscription",
      "ldp",
      "appearance",
    ]);
    expect(manifest.storeReviewSafe).toBe(true);
    expect(manifest.showTrialBanner).toBe(true);
    expect(manifest.maintenanceNoticeMode).toBe("banner");

    for (const allowed of ["dashboard", "subscription", "ldp", "appearance"]) {
      expect(isSidebarItemAllowed(manifest, allowed)).toBe(true);
    }
    for (const hidden of [
      undefined,
      "xconnect-zero",
      "finops",
      "cloud-hub",
      "cloud-hub-topology",
      "api",
      "ai-aggregator",
      "team",
      "gateway",
      "agents",
      "platformOperations",
      "infra",
    ]) {
      expect(isSidebarItemAllowed(manifest, hidden)).toBe(false);
    }
  });

  it.each([
    { host: CONSOLE_HOST, key: "console", brandName: "XWorkmate" },
    { host: XWORKMATE_HOST, key: "xworkmate", brandName: "XWorkmate" },
    { host: XCONNECT_ZERO_HOST, key: "xconnect-zero", brandName: "XConnect Zero" },
    { host: OPEN_PLATFORM_HOST, key: "openplatform", brandName: "Open Platform" },
  ])(
    "resolves $host to $key with unrestricted sidebar and storeReviewSafe=false",
    ({ host, key, brandName }) => {
      const manifest = resolveSurfaceManifest(host);
      expect(manifest.key).toBe(key);
      expect(manifest.brandName).toBe(brandName);
      expect(manifest.sidebarItemAllowlist).toBeNull();
      expect(manifest.storeReviewSafe).toBe(false);
      expect(isSidebarItemAllowed(manifest, "gateway")).toBe(true);
      expect(isSidebarItemAllowed(manifest, undefined)).toBe(true);
    },
  );

  it("handles case-insensitive, port-bearing, and proxied Host headers", () => {
    expect(
      resolveSurfaceManifest("XCONNECT.SVC.PLUS:443, proxy.internal").key,
    ).toBe("xconnect");
    expect(resolveSurfaceManifest("CONSOLE.SVC.PLUS:8443").key).toBe("console");
    expect(resolveSurfaceManifest("XWORKMATE.SVC.PLUS:443").key).toBe(
      "xworkmate",
    );
  });

  it("falls back to console manifest for brand, svc-plus, internal, and empty hosts", () => {
    for (const host of [
      undefined,
      null,
      "",
      "xworktech.com",
      "www.svc.plus",
      "preview-123.svc.plus",
    ]) {
      const manifest = resolveSurfaceManifest(host);
      expect(manifest).toBe(SURFACE_MANIFESTS.console);
      expect(manifest.brandName).toBe("XWorkmate");
      expect(manifest.sidebarItemAllowlist).toBeNull();
    }
  });
});
