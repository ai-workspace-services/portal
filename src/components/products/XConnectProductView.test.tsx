// @vitest-environment-options {"url":"https://xconnect.svc.plus/products/xconnect"}
import React from "react";
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach } from "vitest";

import xconnectContent from "@/data/content/xconnect.json";
import type { XConnectContent } from "@/lib/xconnectContent";
import XConnectProductView from "./XConnectProductView";

const mockUseXConnectMobile = vi.fn(() => false);

vi.mock("next/image", () => ({
  default: ({
    priority: _priority,
    ...props
  }: React.ImgHTMLAttributes<HTMLImageElement> & { priority?: boolean }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img {...props} alt={props.alt ?? ""} />
  ),
}));

vi.mock("@/components/LanguageToggle", () => ({
  default: () => <div data-testid="language-toggle" />,
}));

vi.mock("@/i18n/LanguageProvider", () => ({
  useLanguage: () => ({ language: "zh" as const, setLanguage: vi.fn() }),
}));

vi.mock("@/lib/userStore", () => ({
  useUserStore: (selector: (state: { user: null }) => unknown) =>
    selector({ user: null }),
}));

vi.mock("@/lib/use-xconnect-mobile", () => ({
  useXConnectMobile: () => mockUseXConnectMobile(),
}));

describe("XConnectProductView", () => {
  beforeEach(() => {
    mockUseXConnectMobile.mockReset();
  });

  it("merges plan and subscription CTAs into User Center on mobile without /prices links", () => {
    mockUseXConnectMobile.mockReturnValue(true);

    render(
      <XConnectProductView content={xconnectContent as XConnectContent} />,
    );

    expect(screen.queryByText("查看套餐")).not.toBeInTheDocument();
    expect(screen.queryByText("我的订阅")).not.toBeInTheDocument();
    expect(screen.queryByText("查看价格")).not.toBeInTheDocument();

    const accountCenterLink = within(
      document.querySelector("section")!,
    ).getByRole("link", { name: "用户中心" });
    expect(accountCenterLink).toHaveAttribute(
      "href",
      "https://console.svc.plus/panel",
    );
  });

  it("keeps desktop hero and pricing link when not in mobile view", () => {
    mockUseXConnectMobile.mockReturnValue(false);

    render(
      <XConnectProductView content={xconnectContent as XConnectContent} />,
    );

    expect(screen.getByRole("link", { name: "查看价格" })).toHaveAttribute(
      "href",
      "/prices",
    );
    const header = document.querySelector("header")!;
    for (const path of ["login", "register"]) {
      expect(
        header.querySelector(`a[href="https://console.svc.plus/${path}"]`),
      ).toBeInTheDocument();
    }
    expect(screen.getByRole("link", { name: "用户中心" })).toHaveAttribute(
      "href",
      "https://console.svc.plus/panel",
    );
  });
});
