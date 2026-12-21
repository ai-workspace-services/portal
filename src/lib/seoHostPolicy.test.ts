// @vitest-environment node
import { describe, expect, it } from "vitest";

import {
  BRAND_ORIGIN,
  CONSOLE_ORIGIN,
  OPEN_PLATFORM_HOST,
  OPEN_PLATFORM_ORIGIN,
  SVC_PLUS_ORIGIN,
  XCONNECT_HOST,
  XCONNECT_ORIGIN,
  XCONNECT_ZERO_HOST,
  XCONNECT_ZERO_ORIGIN,
  XWORKMATE_HOST,
  XWORKMATE_ORIGIN,
  isNoindexHost,
  resolveCanonicalOrigin,
  resolveHostProfile,
} from "./seoHostPolicy";

describe("seoHostPolicy", () => {
  it.each([
    {
      host: "xworktech.com",
      profile: "brand",
      origin: BRAND_ORIGIN,
      noindex: false,
    },
    {
      host: "www.xworktech.com",
      profile: "brand",
      origin: BRAND_ORIGIN,
      noindex: false,
    },
    {
      host: "svc.plus",
      profile: "svc-plus",
      origin: SVC_PLUS_ORIGIN,
      noindex: false,
    },
    {
      host: "www.svc.plus",
      profile: "svc-plus",
      origin: SVC_PLUS_ORIGIN,
      noindex: false,
    },
    {
      host: XCONNECT_HOST,
      profile: "xconnect",
      origin: XCONNECT_ORIGIN,
      noindex: false,
    },
    {
      host: XWORKMATE_HOST,
      profile: "xworkmate",
      origin: XWORKMATE_ORIGIN,
      noindex: false,
    },
    {
      host: XCONNECT_ZERO_HOST,
      profile: "xconnect-zero",
      origin: XCONNECT_ZERO_ORIGIN,
      noindex: false,
    },
    {
      host: OPEN_PLATFORM_HOST,
      profile: "open-platform",
      origin: OPEN_PLATFORM_ORIGIN,
      noindex: false,
    },
    {
      host: "console.svc.plus",
      profile: "console",
      origin: CONSOLE_ORIGIN,
      noindex: true,
    },
    {
      host: "account.svc.plus",
      profile: "internal",
      origin: CONSOLE_ORIGIN,
      noindex: true,
    },
    {
      host: "console-preview.svc.plus",
      profile: "internal",
      origin: CONSOLE_ORIGIN,
      noindex: true,
    },
  ])(
    "classifies $host as profile=$profile origin=$origin noindex=$noindex",
    ({ host, profile, origin, noindex }) => {
      expect(resolveHostProfile(host)).toBe(profile);
      expect(resolveHostProfile(`${host.toUpperCase()}:443, proxy.local`)).toBe(
        profile,
      );
      expect(resolveCanonicalOrigin(host)).toBe(origin);
      expect(isNoindexHost(host)).toBe(noindex);
    },
  );
});
