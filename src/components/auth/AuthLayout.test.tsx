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
});
