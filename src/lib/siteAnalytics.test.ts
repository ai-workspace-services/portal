import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  resolveSiteAnalytics,
  XWORKTECH_GOOGLE_ANALYTICS_ID,
  XWORKTECH_GTM_ID,
} from "./siteAnalytics";

const TRACKED_ENV_KEYS = [
  "NEXT_PUBLIC_ANALYTICS_DISABLED",
  "NEXT_PUBLIC_ANALYTICS_GOOGLE_ID",
  "NEXT_PUBLIC_ANALYTICS_GTM_ID",
  "NEXT_PUBLIC_ANALYTICS_BRAND_GOOGLE_ID",
  "NEXT_PUBLIC_ANALYTICS_BRAND_GTM_ID",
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

  it("binds xworktech.com brand profile to GTM-MZRZN4V9 and G-8VDD1HV3XP by default", () => {
    process.env.NEXT_PUBLIC_ANALYTICS_GOOGLE_ID = "G-T4VM8G4Q42";

    expect(resolveSiteAnalytics("brand")).toEqual({
      googleId: XWORKTECH_GOOGLE_ANALYTICS_ID,
      googleTagManagerId: XWORKTECH_GTM_ID,
      cloudflareToken: undefined,
      vercel: false,
    });
  });

  it("allows disabling or overriding brand analytics explicitly via brand env vars", () => {
    process.env.NEXT_PUBLIC_ANALYTICS_BRAND_GOOGLE_ID = "off";
    process.env.NEXT_PUBLIC_ANALYTICS_BRAND_GTM_ID = "GTM-CUSTOM01";

    expect(resolveSiteAnalytics("brand")).toEqual({
      googleId: undefined,
      googleTagManagerId: "GTM-CUSTOM01",
      cloudflareToken: undefined,
      vercel: false,
    });
  });

  it("does not leak xworktech.com analytics IDs to svc.plus, xconnect, console, or internal hosts", () => {
    expect(resolveSiteAnalytics("svc-plus")).toEqual({
      googleId: undefined,
      googleTagManagerId: undefined,
      cloudflareToken: undefined,
      vercel: false,
    });
    expect(resolveSiteAnalytics("xconnect").googleId).toBeUndefined();
    expect(resolveSiteAnalytics("console").googleTagManagerId).toBeUndefined();
    expect(resolveSiteAnalytics("internal").googleId).toBeUndefined();
    expect(resolveSiteAnalytics().googleId).toBeUndefined();

    process.env.NEXT_PUBLIC_ANALYTICS_GOOGLE_ID = "G-T4VM8G4Q42";
    process.env.NEXT_PUBLIC_ANALYTICS_GTM_ID = "GTM-SVCPLUS1";
    expect(resolveSiteAnalytics("svc-plus")).toEqual({
      googleId: "G-T4VM8G4Q42",
      googleTagManagerId: "GTM-SVCPLUS1",
      cloudflareToken: undefined,
      vercel: false,
    });
  });

  it("respects NEXT_PUBLIC_ANALYTICS_DISABLED=1 across all profiles including brand", () => {
    process.env.NEXT_PUBLIC_ANALYTICS_DISABLED = "1";
    process.env.NEXT_PUBLIC_ANALYTICS_GOOGLE_ID = "G-T4VM8G4Q42";

    expect(resolveSiteAnalytics("brand")).toEqual({ vercel: false });
    expect(resolveSiteAnalytics("svc-plus")).toEqual({ vercel: false });
  });
});
