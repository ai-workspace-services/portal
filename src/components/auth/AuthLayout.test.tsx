import { render, screen } from "@testing-library/react";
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

describe("AuthLayout xconnectAppFlow", () => {
  it("hides homepage link and bottomNote in app flow", () => {
    const { container } = render(
      <AuthLayout
        mode="register"
        title="Create account"
        bottomNote="Select only the capabilities you need."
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
      screen.queryByText("Select only the capabilities you need."),
    ).toBeNull();
  });

  it("keeps homepage link and bottomNote for standalone web auth", () => {
    const { container } = render(
      <AuthLayout
        mode="register"
        title="Create account"
        bottomNote="Use your account across workspaces."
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
    expect(
      screen.getByText("Use your account across workspaces."),
    ).toBeInTheDocument();
  });

  it("renders fullWidth social buttons and socialNotice below the grid", () => {
    render(
      <AuthLayout
        mode="login"
        title="Sign in"
        socialButtons={[
          {
            label: "GitHub",
            href: "/api/auth/token/exchange?provider=github",
            icon: <span aria-hidden>GH</span>,
          },
          {
            label: "Google",
            href: "/api/auth/token/exchange?provider=google",
            icon: <span aria-hidden>G</span>,
          },
          {
            label: "Continue with Apple",
            href: "/api/auth/token/exchange?provider=apple",
            icon: <span aria-hidden>A</span>,
            fullWidth: true,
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

    const appleLink = screen.getByRole("link", { name: "Continue with Apple" });
    expect(appleLink).toHaveClass("col-span-2");
    expect(screen.getByRole("link", { name: "GitHub" })).not.toHaveClass(
      "col-span-2",
    );

    const notice = screen.getByRole("note");
    expect(notice).toHaveTextContent(
      "Sign in with Apple supports non-Mainland China (Global) Apple Accounts only.",
    );
  });

  it("does not render socialNotice when socialButtons is empty", () => {
    render(
      <AuthLayout
        mode="login"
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

    expect(screen.queryByRole("note")).toBeNull();
  });
});
