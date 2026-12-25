import { fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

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

import { AuthLayout } from "./AuthLayout";

describe("AuthLayout", () => {
  it("hides homepage link and bottomNote in xconnectAppFlow", () => {
    const { container } = render(
      <AuthLayout
        mode="register"
        title="Create account"
        bottomNote="Sync your subscription across all devices."
        xconnectAppFlow
        switchAction={{
          text: "Already have an account?",
          linkLabel: "Sign in",
          href: "/login?returnTo=%2Fregister%2Fcomplete",
        }}
      >
        <div>form</div>
      </AuthLayout>,
    );

    expect(container.querySelector('a[href="/"]')).toBeNull();
    expect(
      screen.queryByText("Sync your subscription across all devices."),
    ).toBeNull();
  });

  it("keeps homepage link and bottomNote for standalone web auth", () => {
    const { container } = render(
      <AuthLayout
        mode="register"
        title="Create account"
        bottomNote="Use your account across workspaces."
        backHomeLabel="← Home"
        switchAction={{
          text: "Already have an account?",
          linkLabel: "Sign in",
          href: "/login",
        }}
      >
        <div>form</div>
      </AuthLayout>,
    );

    expect(container.querySelector('a[href="/"]')).not.toBeNull();
    expect(screen.getByText("← Home")).toBeInTheDocument();
    expect(
      screen.getByText("Use your account across workspaces."),
    ).toBeInTheDocument();
  });

  it("collapses OAuth accordion by default and expands with all 4 providers in order", () => {
    render(
      <AuthLayout
        mode="login"
        title="Sign in"
        socialHeading="OR"
        socialToggleLabel="Advanced options"
        socialButtons={[
          {
            label: "Sign in with Google",
            href: "/api/auth/token/exchange?provider=google",
            icon: <span aria-hidden>G</span>,
          },
          {
            label: "Sign in with GitHub",
            href: "/api/auth/token/exchange?provider=github",
            icon: <span aria-hidden>GH</span>,
          },
          {
            label: "Sign in with Apple (Global)",
            href: "/api/auth/token/exchange?provider=apple",
            icon: <span aria-hidden>A</span>,
          },
          {
            label: "Sign in with Microsoft",
            icon: <span aria-hidden>MS</span>,
            badge: "Coming soon",
            disabled: true,
          },
        ]}
        socialNotice="Sign in with Apple supports non-Mainland China (Global) Apple Accounts only."
        switchAction={{
          text: "New here?",
          linkLabel: "Create account",
          href: "/register",
        }}
      >
        <div>form</div>
      </AuthLayout>,
    );

    const toggle = screen.getByRole("button", { name: "Advanced options" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    const panelId = toggle.getAttribute("aria-controls");
    expect(panelId).toBeTruthy();
    const panel = document.getElementById(panelId!);
    expect(panel).toHaveAttribute("aria-hidden", "true");
    // Links stay non-focusable while collapsed
    const googleLink = screen.getByRole("link", {
      name: "Sign in with Google",
      hidden: true,
    });
    expect(googleLink).toHaveAttribute("tabindex", "-1");

    // Expand accordion
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(panel).toHaveAttribute("aria-hidden", "false");

    const links = screen.getAllByRole("link");
    const oauthLinks = links.filter((el) =>
      el.getAttribute("href")?.startsWith("/api/auth/token/exchange"),
    );
    expect(
      oauthLinks.map((el) => el.getAttribute("href")),
    ).toEqual([
      "/api/auth/token/exchange?provider=google",
      "/api/auth/token/exchange?provider=github",
      "/api/auth/token/exchange?provider=apple",
    ]);

    const msButton = screen.getByRole("button", {
      name: /Sign in with Microsoft/,
    });
    expect(msButton).toBeDisabled();
    expect(msButton).toHaveAttribute("aria-disabled", "true");
    expect(msButton).toHaveTextContent("Coming soon");

    const notice = screen.getByRole("note");
    expect(notice).toHaveTextContent(
      "Sign in with Apple supports non-Mainland China (Global) Apple Accounts only.",
    );

    // Collapse again
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(panel).toHaveAttribute("aria-hidden", "true");
  });

  it("omits duplicate tabs, badges, and social accordion when socialButtons is empty", () => {
    render(
      <AuthLayout
        mode="login"
        badge="Secure login"
        title="Sign in"
        socialButtons={[]}
        socialNotice="Should stay hidden."
        switchAction={{
          text: "New here?",
          linkLabel: "Create account",
          href: "/register",
        }}
      >
        <div>form</div>
      </AuthLayout>,
    );

    expect(screen.queryByText("Secure login")).toBeNull();
    expect(screen.queryByText("Account access")).toBeNull();
    expect(screen.queryByText("Sign Up")).toBeNull();
    expect(screen.queryByRole("button", { name: /Advanced options|高级选项/ })).toBeNull();
    expect(screen.queryByRole("note")).toBeNull();
  });
});
