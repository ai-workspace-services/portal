import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const navigation = vi.hoisted(() => ({
  replace: vi.fn(),
  params: new URLSearchParams(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => navigation,
  useSearchParams: () => navigation.params,
}));
vi.mock("@i18n/LanguageProvider", async () => {
  const actual = await vi.importActual<typeof import("@i18n/LanguageProvider")>(
    "@i18n/LanguageProvider",
  );
  return {
    ...actual,
    useLanguage: () => ({ language: "zh", setLanguage: vi.fn() }),
  };
});
vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: ReactNode;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));
vi.mock("@/components/common/BoundaryLink", () => ({
  default: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: ReactNode;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

import LoginContent from "../LoginContent";
import { LoginForm } from "../LoginForm";

describe("LoginContent & LoginForm UE", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ user: null }), { status: 401 }),
    );
    navigation.replace.mockReset();
    navigation.params = new URLSearchParams("redirect=%2Fpanel");
  });

  it("renders collapsed OAuth accordion with Google, GitHub, Apple and disabled Microsoft", () => {
    render(
      <LoginContent accountServiceBaseUrl="https://accounts.example">
        <LoginForm />
      </LoginContent>,
    );

    const identifier = document.getElementById(
      "login-identifier",
    ) as HTMLInputElement;
    expect(identifier).toHaveAttribute("inputmode", "email");
    expect(identifier).toHaveAttribute("autocapitalize", "none");
    expect(identifier).toHaveAttribute("autocorrect", "off");
    expect(identifier).toHaveAttribute("spellcheck", "false");

    const password = document.getElementById(
      "login-password",
    ) as HTMLInputElement;
    expect(password.type).toBe("password");
    fireEvent.click(screen.getByRole("button", { name: "显示密码" }));
    expect(password.type).toBe("text");
    fireEvent.click(screen.getByRole("button", { name: "隐藏密码" }));
    expect(password.type).toBe("password");

    const toggle = screen.getByRole("button", { name: "高级选项" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");

    const google = screen.getByRole("link", { name: "使用 Google 登录" });
    const github = screen.getByRole("link", { name: "使用 GitHub 登录" });
    const apple = screen.getByRole("link", {
      name: "使用 Apple 登录（国际版）",
    });
    expect(google.getAttribute("href")).toBe(
      "/api/auth/token/exchange?provider=google&return_to=%2Fpanel",
    );
    expect(github.getAttribute("href")).toBe(
      "/api/auth/token/exchange?provider=github&return_to=%2Fpanel",
    );
    expect(apple.getAttribute("href")).toBe(
      "/api/auth/token/exchange?provider=apple&return_to=%2Fpanel",
    );

    const microsoft = screen.getByRole("button", {
      name: /使用微软账户登录/,
    });
    expect(microsoft).toBeDisabled();
    expect(microsoft).toHaveAttribute("aria-disabled", "true");
    expect(microsoft).toHaveTextContent("即将支持");
    expect(screen.getByRole("note")).toBeInTheDocument();
  });

  it("hides OAuth accordion during OAuthEmailBinding flow", async () => {
    navigation.params = new URLSearchParams("exchange_code=test-code");
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          requiresEmailBinding: true,
          email: "oauth@example.com",
          emailSent: true,
        }),
      ),
    );

    render(
      <LoginContent accountServiceBaseUrl="https://accounts.example">
        <LoginForm />
      </LoginContent>,
    );

    await waitFor(() =>
      expect(screen.getByDisplayValue("oauth@example.com")).toBeInTheDocument(),
    );
    expect(screen.queryByRole("button", { name: "高级选项" })).toBeNull();
  });
});
