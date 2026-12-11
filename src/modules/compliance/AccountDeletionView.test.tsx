// @vitest-environment jsdom

import type { ReactNode } from "react";
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const langState = vi.hoisted(() => ({ language: "zh" as "zh" | "en" }));

vi.mock("@/i18n/LanguageProvider", () => ({
  useLanguage: () => ({ language: langState.language }),
}));

vi.mock("@/components/marketing/MarketingNav", () => ({
  default: () => <nav data-testid="marketing-nav" />,
}));

vi.mock("@/components/Footer", () => ({
  default: () => <footer data-testid="site-footer" />,
}));

vi.mock("@/components/common/BoundaryLink", () => ({
  default: ({
    href,
    children,
    className,
  }: {
    href: string;
    children: ReactNode;
    className?: string;
  }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
}));

import AccountDeletionView from "./AccountDeletionView";

describe("AccountDeletionView", () => {
  beforeEach(() => {
    langState.language = "zh";
  });

  it("renders above-the-fold out-of-app email deletion entry without /panel/account link in zh and en", () => {
    for (const lang of ["zh", "en"] as const) {
      langState.language = lang;
      const { container, unmount } = render(<AccountDeletionView />);

      const links = Array.from(container.querySelectorAll("a"));
      const hrefs = links.map((link) => link.getAttribute("href"));

      expect(hrefs).not.toContain("/panel/account");
      expect(hrefs).toContain("/privacy");
      expect(hrefs).toContain(
        "mailto:support@xworktech.com?subject=Account%20Deletion%20Request",
      );

      expect(screen.getAllByText("support@xworktech.com").length).toBeGreaterThanOrEqual(1);
      expect(screen.getByText("Account Deletion Request")).toBeTruthy();
      expect(
        screen.getByText(
          lang === "zh"
            ? /请勿在邮件中发送账号密码、MFA 动态码或任何邮箱验证码/
            : /Never include your password, MFA code, or verification codes in your email/,
        ),
      ).toBeTruthy();

      unmount();
    }
  });
});
