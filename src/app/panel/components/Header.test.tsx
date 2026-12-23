import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";

const mocks = vi.hoisted(() => ({
  logout: vi.fn(),
  user: {
    name: "haitaopan",
    username: "haitaopan",
    email: "haitaopanhq@gmail.com",
    role: "user" as const,
    isAdmin: false,
    groups: ["segment:quota:free-5gb"],
  } as Record<string, unknown> | null,
}));

vi.mock("@i18n/LanguageProvider", () => ({
  useLanguage: () => ({ language: "zh" }),
}));

vi.mock("@/lib/use-public-navigation", () => ({
  usePublicNavigation: () => ({ home: "/" }),
}));

vi.mock("@lib/userStore", () => ({
  useUserStore: (
    selector: (state: {
      user: typeof mocks.user;
      logout: typeof mocks.logout;
      isLoading: boolean;
    }) => unknown,
  ) => selector({ user: mocks.user, logout: mocks.logout, isLoading: false }),
}));

vi.mock("@/components/common/BoundaryLink", () => ({
  default: ({ children, ...props }: { children: ReactNode }) => (
    <a {...props}>{children}</a>
  ),
}));

vi.mock("@components/LanguageToggle", () => ({
  default: () => <div data-testid="lang-toggle" />,
}));

vi.mock("./Breadcrumbs", () => ({
  default: () => <nav data-testid="breadcrumbs" />,
}));

import Header from "./Header";

describe("Panel Header account menu", () => {
  const originalLocation = window.location;
  const assignMock = vi.fn();

  beforeEach(() => {
    mocks.logout.mockReset().mockResolvedValue(undefined);
    assignMock.mockReset();
    mocks.user = {
      name: "haitaopan",
      username: "haitaopan",
      email: "haitaopanhq@gmail.com",
      role: "user",
      isAdmin: false,
      groups: ["segment:quota:free-5gb"],
    };
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { ...originalLocation, assign: assignMock },
    });
  });

  afterEach(() => {
    Object.defineProperty(window, "location", {
      configurable: true,
      value: originalLocation,
    });
    vi.restoreAllMocks();
  });

  it("opens dropdown menu with account link, sign out, and Free account cancel", () => {
    render(<Header onMenu={vi.fn()} />);

    const trigger = screen.getByRole("button", { name: "打开账户菜单" });
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(trigger);

    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("menuitem", { name: "账户与安全" })).toHaveAttribute(
      "href",
      "/panel/account",
    );
    expect(screen.getByRole("menuitem", { name: "退出登录" })).toBeInTheDocument();
    expect(
      screen.getByRole("menuitem", { name: "注销 Free 账户" }),
    ).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("signs out and redirects to same-origin /login", async () => {
    render(<Header onMenu={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "打开账户菜单" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "退出登录" }));

    await waitFor(() => expect(mocks.logout).toHaveBeenCalledTimes(1));
    expect(assignMock).toHaveBeenCalledWith("/login");
  });

  it("cancels Free account via DELETE /api/auth/account after confirmation", async () => {
    const confirmMock = vi.spyOn(window, "confirm").mockReturnValue(true);
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response("{}", { status: 200 }));

    render(<Header onMenu={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "打开账户菜单" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "注销 Free 账户" }));

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith("/api/auth/account", {
        method: "DELETE",
        credentials: "include",
      }),
    );
    expect(confirmMock).toHaveBeenCalledTimes(1);
    expect(mocks.logout).toHaveBeenCalledTimes(1);
    expect(assignMock).toHaveBeenCalledWith("/");
  });

  it("hides Free account cancel for non-Free users", () => {
    mocks.user = {
      name: "paiduser",
      username: "paiduser",
      email: "paid@example.com",
      role: "user",
      isAdmin: false,
      groups: ["segment:plan:plus"],
    };
    render(<Header onMenu={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "打开账户菜单" }));

    expect(
      screen.queryByRole("menuitem", { name: "注销 Free 账户" }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "退出登录" })).toBeInTheDocument();
  });
});
