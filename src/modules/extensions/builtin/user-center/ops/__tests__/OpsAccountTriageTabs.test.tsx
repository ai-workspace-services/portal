import React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import OpsAccountTriage from "../components/OpsAccountTriage";

const state = vi.hoisted(() => ({
  role: "operator" as "user" | "operator" | "admin",
  pathname: "/panel/ops/accounts",
  language: "zh" as "zh" | "en",
}));

vi.mock("next/navigation", () => ({
  usePathname: () => state.pathname,
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("@i18n/LanguageProvider", () => ({
  useLanguage: () => ({
    language: state.language,
    setLanguage: vi.fn(),
  }),
}));

vi.mock("@lib/userStore", () => ({
  useUserStore: (selector: (s: unknown) => unknown) =>
    selector({
      user: {
        role: state.role,
        isRoot: false,
        isAdmin: state.role === "admin",
        groups: [],
      },
    }),
}));

vi.mock("../components/OpsAuditConsole", () => ({ default: () => <div>AuditMock</div> }));
vi.mock("../components/OpsPlanCatalog", () => ({ default: () => <div>PlansMock</div> }));
vi.mock("../components/AiBotPolicyCenter", () => ({ default: () => <div>AiBotMock</div> }));
vi.mock("../components/OpsTrafficDispatch", () => ({ default: () => <div>TrafficMock</div> }));
vi.mock("../components/OpsTracingDebugConsole", () => ({
  default: () => <div data-testid="tracing-debug-console">TracingDebugConsole</div>,
}));

vi.mock("swr", () => ({
  default: () => ({ isLoading: false, mutate: vi.fn(), data: [] }),
}));

describe("OpsAccountTriage tabs & tracing RBAC", () => {
  it("hides tracing tab for operator in ZH and EN", () => {
    state.role = "operator";
    state.pathname = "/panel/ops/accounts";
    state.language = "zh";
    const { rerender } = render(<OpsAccountTriage />);

    const navZh = screen.getByRole("navigation", { name: "运营模块" });
    expect(navZh.className).toContain("overflow-x-auto");
    expect(navZh.className).toContain("flex-nowrap");
    expect(screen.queryByRole("link", { name: "链路调试" })).toBeNull();
    expect(screen.getByRole("link", { name: "运营工作台" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "AI Bot 与 SEO/GEO 策略" })).toBeTruthy();

    const firstTab = screen.getByRole("link", { name: "运营工作台" });
    expect(firstTab.className).toContain("shrink-0");
    expect(firstTab.className).toContain("whitespace-nowrap");
    expect(firstTab.className).toContain("min-h-[44px]");

    state.language = "en";
    rerender(<OpsAccountTriage />);

    expect(screen.getByRole("navigation", { name: "Operations modules" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Tracing Debug" })).toBeNull();
    expect(screen.getByRole("link", { name: "Operations" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Accounts" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Plans & Billing" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Billing Ledger" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Audit & System" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "AI Bot & SEO/GEO" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Traffic Dispatch" })).toBeTruthy();
  });

  it("shows all 8 tabs including tracing for admin", () => {
    state.role = "admin";
    state.pathname = "/panel/ops/accounts";
    state.language = "en";
    render(<OpsAccountTriage />);

    const nav = screen.getByRole("navigation", { name: "Operations modules" });
    expect(nav.querySelectorAll("a").length).toBe(8);
    expect(screen.getByRole("link", { name: "Tracing Debug" })).toBeTruthy();
  });

  it("blocks direct tracing route for operator with bilingual notice", () => {
    state.role = "operator";
    state.pathname = "/panel/ops/tracing";
    state.language = "zh";
    const { rerender } = render(<OpsAccountTriage />);

    expect(screen.queryByTestId("tracing-debug-console")).toBeNull();
    expect(screen.getByRole("alert").textContent).toContain("无权访问链路调试");

    state.language = "en";
    rerender(<OpsAccountTriage />);
    expect(screen.queryByTestId("tracing-debug-console")).toBeNull();
    expect(screen.getByRole("alert").textContent).toContain("Access Denied: Tracing Debug");
  });

  it("mounts tracing debug console for admin on /panel/ops/tracing", () => {
    state.role = "admin";
    state.pathname = "/panel/ops/tracing";
    state.language = "zh";
    render(<OpsAccountTriage />);

    expect(screen.getByTestId("tracing-debug-console")).toBeTruthy();
    expect(screen.getByRole("link", { name: "链路调试" })).toBeTruthy();
  });

  it("hides tracing quick action on /panel/ops workbench for operator and shows for admin", () => {
    state.role = "operator";
    state.pathname = "/panel/ops";
    state.language = "zh";
    const { rerender } = render(<OpsAccountTriage />);
    expect(screen.queryByRole("link", { name: /链路调试/ })).toBeNull();

    state.role = "admin";
    rerender(<OpsAccountTriage />);
    expect(screen.getAllByRole("link", { name: /链路调试/ }).length).toBeGreaterThanOrEqual(2);
  });
});
