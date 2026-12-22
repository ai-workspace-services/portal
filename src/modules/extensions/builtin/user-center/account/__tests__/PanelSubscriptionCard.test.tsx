import React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import PanelSubscriptionCard, {
  resolveActiveStoreProvider,
} from "../PanelSubscriptionCard";

vi.mock("@/components/common/BoundaryLink", () => ({
  default: ({ children, ...props }: { children: React.ReactNode }) => (
    <a {...props}>{children}</a>
  ),
}));

const future = new Date(Date.now() + 30 * 86_400_000).toISOString();
const usage = {
  accountUuid: "a",
  totalBytes: 0,
  currentPlan: { displayName: "Pro" },
} as never;

describe("PanelSubscriptionCard", () => {
  it("shows the synced Apple App Store subscription", () => {
    const records = [
      {
        id: "1",
        provider: "apple",
        kind: "subscription",
        status: "active",
        meta: { expiresAt: future },
      },
    ];
    render(<PanelSubscriptionCard records={records} usageSummary={usage} zh />);
    expect(screen.getByText("Pro")).toBeInTheDocument();
    expect(screen.getByText("订阅有效")).toBeInTheDocument();
    expect(screen.getByText("由 Apple App Store 订阅与管理")).toBeInTheDocument();
    expect(screen.getByText(/设置 → Apple 账户 → 订阅/)).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "查看订阅详情" }),
    ).toHaveAttribute("href", "/panel/subscription");
    expect(resolveActiveStoreProvider(records)).toBe("apple");
  });

  it("labels active Stripe subscriptions as web-only", () => {
    render(
      <PanelSubscriptionCard
        records={[
          { id: "2", provider: "stripe", kind: "subscription", status: "active" },
        ]}
        usageSummary={usage}
        zh={false}
      />,
    );
    expect(screen.getByText("Web subscription (Stripe)")).toBeInTheDocument();
    expect(screen.getByText(/do not sync to App Store/)).toBeInTheDocument();
    expect(screen.queryByText(/Managed via/)).toBeNull();
  });

  it("ignores expired store records", () => {
    expect(
      resolveActiveStoreProvider([
        {
          id: "3",
          provider: "google_play",
          status: "active",
          meta: { expiresAt: new Date(Date.now() - 1000).toISOString() },
        },
      ]),
    ).toBeNull();
  });
});
