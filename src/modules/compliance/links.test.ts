import { describe, expect, it } from "vitest";

import { ACCOUNT_DELETION_COPY } from "./accountDeletionContent";
import { DEVICE_SUPPORT_NOTICE } from "./deviceSupport";
import { getComplianceLinks, getXConnectEntryLinks } from "./links";

describe("compliance module", () => {
  it("exposes all required app store compliance routes in zh and en", () => {
    for (const lang of ["zh", "en"] as const) {
      const hrefs = getComplianceLinks(lang).map((item) => item.href);
      expect(hrefs).toEqual([
        "/privacy",
        "/terms",
        "/support",
        "/account-deletion",
        "/contact",
      ]);
    }
  });

  it("exposes XConnect entry links for pricing, download, and user center", () => {
    expect(getXConnectEntryLinks("zh").map((item) => item.href)).toEqual([
      "/prices",
      "/download?product=xconnect",
      "/panel",
    ]);
    expect(getXConnectEntryLinks("en").map((item) => item.href)).toEqual([
      "/prices",
      "/download?product=xconnect",
      "/panel",
    ]);
  });

  it("provides out-of-app email deletion without misleading /panel/account or unverified SLAs", () => {
    for (const lang of ["zh", "en"] as const) {
      const copy = ACCOUNT_DELETION_COPY[lang];
      const text = JSON.stringify(copy);
      expect(text).not.toContain("/panel/account");
      expect(text).not.toContain("7 个工作日");
      expect(text).not.toContain("7 business days");
      expect(text).not.toContain("30 天");
      expect(text).not.toContain("30 days");
      expect(copy.primaryCta.href).toBe(
        "mailto:support@xworktech.com?subject=Account%20Deletion%20Request",
      );
      expect(copy.emailHref).toBe(
        "mailto:support@xworktech.com?subject=Account%20Deletion%20Request",
      );
      expect(text).toContain("support@xworktech.com");
      expect(text).toContain("Account Deletion Request");
      expect(text).toContain("XConnect");
      expect(text).toContain("XWork Technologies LLC");
      expect(copy.requestCard.steps.length).toBeGreaterThanOrEqual(3);
      expect(copy.requestCard.securityNote).toMatch(/password|密码/);
      expect(copy.sections.length).toBeGreaterThanOrEqual(3);
    }
  });

  it("declares supported mainstream OSes and unsupported HarmonyOS in zh and en", () => {
    expect(DEVICE_SUPPORT_NOTICE.zh.supported).toContain("macOS");
    expect(DEVICE_SUPPORT_NOTICE.zh.supported).toContain("Android");
    expect(DEVICE_SUPPORT_NOTICE.zh.unsupported).toContain("华为鸿蒙系统");
    expect(DEVICE_SUPPORT_NOTICE.en.supported).toContain("macOS");
    expect(DEVICE_SUPPORT_NOTICE.en.supported).toContain("Android");
    expect(DEVICE_SUPPORT_NOTICE.en.unsupported).toContain("HarmonyOS");
  });
});
