import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { resolveSiteAnalytics } from "./siteAnalytics";

const TRACKED_ENV_KEYS = [
  "ANALYTICS_DISABLED",
  "ANALYTICS_GOOGLE_ID",
  "ANALYTICS_GTM_ID",
  "ANALYTICS_BRAND_GOOGLE_ID",
  "ANALYTICS_BRAND_GTM_ID",
  "ANALYTICS_BRAND_CLOUDFLARE_SITE_TAG",
  "ANALYTICS_XCONNECT_CLOUDFLARE_SITE_TAG",
  "ANALYTICS_XWORKMATE_CLOUDFLARE_SITE_TAG",
  "ANALYTICS_SVC_PLUS_CLOUDFLARE_SITE_TAG",
  "ANALYTICS_CLOUDFLARE_SITE_TAG",
  "NEXT_PUBLIC_ANALYTICS_DISABLED",
  "NEXT_PUBLIC_ANALYTICS_GOOGLE_ID",
  "NEXT_PUBLIC_ANALYTICS_GTM_ID",
  "NEXT_PUBLIC_ANALYTICS_BRAND_GOOGLE_ID",
  "NEXT_PUBLIC_ANALYTICS_BRAND_GTM_ID",
  "NEXT_PUBLIC_ANALYTICS_BRAND_CLOUDFLARE_TOKEN",
  "NEXT_PUBLIC_ANALYTICS_XCONNECT_CLOUDFLARE_TOKEN",
  "NEXT_PUBLIC_ANALYTICS_XWORKMATE_CLOUDFLARE_TOKEN",
  "NEXT_PUBLIC_ANALYTICS_SVC_PLUS_CLOUDFLARE_TOKEN",
  "NEXT_PUBLIC_ANALYTICS_CLOUDFLARE_TOKEN",
  "NEXT_PUBLIC_ANALYTICS_VERCEL",
] as const;

describe("resolveSiteAnalytics", () => {
  const originalEnv: Record<string, string | undefined> = {};

  beforeEach(() => {
    for (const key of TRACKED_ENV_KEYS) {
      originalEnv[key] = process.env[key];
      delete process.env[key];
    }
  });

  afterEach(() => {
    for (const key of TRACKED_ENV_KEYS) {
      const value = originalEnv[key];
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
  });

  it("disables all trackers by default with no hardcoded vendor IDs", () => {
    for (const profile of [
      "brand",
      "svc-plus",
      "xconnect",
      "xworkmate",
      "console",
      "internal",
    ] as const) {
      expect(resolveSiteAnalytics(profile)).toEqual({
        googleId: undefined,
        googleTagManagerId: undefined,
        cloudflareToken: undefined,
        vercel: false,
      });
    }
  });

  it("reads GitOps runtime env vars ahead of build-time NEXT_PUBLIC_ values without leaking brand IDs", () => {
    process.env.NEXT_PUBLIC_ANALYTICS_BRAND_GOOGLE_ID = "G-BUILD00001";
    process.env.ANALYTICS_BRAND_GOOGLE_ID = "G-RUNTIME001";
    process.env.ANALYTICS_BRAND_GTM_ID = "GTM-RUNTIME1";
    process.env.ANALYTICS_BRAND_CLOUDFLARE_SITE_TAG = "cf-brand-tag";
    process.env.ANALYTICS_XCONNECT_CLOUDFLARE_SITE_TAG = "cf-xconnect-tag";
    process.env.ANALYTICS_XWORKMATE_CLOUDFLARE_SITE_TAG = "cf-xworkmate-tag";
    process.env.ANALYTICS_GOOGLE_ID = "G-PLATFORM01";

    expect(resolveSiteAnalytics("brand")).toEqual({
      googleId: "G-RUNTIME001",
      googleTagManagerId: "GTM-RUNTIME1",
      cloudflareToken: "cf-brand-tag",
      vercel: false,
    });
    expect(resolveSiteAnalytics("xconnect")).toEqual({
      googleId: "G-PLATFORM01",
      googleTagManagerId: undefined,
      cloudflareToken: "cf-xconnect-tag",
      vercel: false,
    });
    expect(resolveSiteAnalytics("xworkmate")).toEqual({
      googleId: "G-PLATFORM01",
      googleTagManagerId: undefined,
      cloudflareToken: "cf-xworkmate-tag",
      vercel: false,
    });
    expect(resolveSiteAnalytics("svc-plus")).toEqual({
      googleId: "G-PLATFORM01",
      googleTagManagerId: undefined,
      cloudflareToken: undefined,
      vercel: false,
    });
  });

  it("allows disabling a single tracker via empty string or off at runtime even when build-time env is set", () => {
    process.env.NEXT_PUBLIC_ANALYTICS_BRAND_GOOGLE_ID = "G-BUILD00001";
    process.env.ANALYTICS_BRAND_GOOGLE_ID = "off";
    process.env.ANALYTICS_SVC_PLUS_CLOUDFLARE_SITE_TAG = "";
    process.env.ANALYTICS_CLOUDFLARE_SITE_TAG = "cf-generic-tag";

    expect(resolveSiteAnalytics("brand").googleId).toBeUndefined();
    expect(resolveSiteAnalytics("svc-plus").cloudflareToken).toBeUndefined();
  });

  it("respects ANALYTICS_DISABLED and NEXT_PUBLIC_ANALYTICS_DISABLED across all profiles", () => {
    process.env.ANALYTICS_DISABLED = "true";
    process.env.ANALYTICS_BRAND_GOOGLE_ID = "G-RUNTIME001";
    process.env.ANALYTICS_GOOGLE_ID = "G-PLATFORM01";

    expect(resolveSiteAnalytics("brand")).toEqual({ vercel: false });
    expect(resolveSiteAnalytics("svc-plus")).toEqual({ vercel: false });

    delete process.env.ANALYTICS_DISABLED;
    process.env.NEXT_PUBLIC_ANALYTICS_DISABLED = "1";
    expect(resolveSiteAnalytics("brand")).toEqual({ vercel: false });
  });
});
