import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import UserGroupManagement from "../components/UserGroupManagement";
import { BillingFacts } from "../components/SubscriptionDetails";

describe("subscription management", () => {
  it("counts persisted Free quota assignments without requiring a manual segment label", () => {
    render(
      <UserGroupManagement
        users={[
          {
            id: "free-quota",
            email: "free-quota@example.invalid",
            groups: ["User", "segment:quota:free-3gb"],
          },
        ]}
        canEditRoles={false}
      />,
    );
    expect(screen.getByRole("button", { name: /Free 用户/ })).toHaveTextContent(
      "1",
    );
    expect(
      screen.getAllByText("free-quota@example.invalid").length,
    ).toBeGreaterThan(0);
  });
  it("derives annual membership from persisted subscription facts and restores only the temporary marker", async () => {
    const groups = [
      "User",
      "segment:yearly",
      "segment:quota:plus-20gb",
      "segment:subscription:unlimited",
    ];
    const preview = vi.fn(async () => ({
      requestId: "restore",
      previewToken: "reviewed",
      expiresAt: "2030-01-01",
      changes: [],
    }));
    render(
      <UserGroupManagement
        users={[
          {
            id: "annual",
            email: "annual@example.invalid",
            groups,
            temporaryUnlimited: true,
            subscriptionRecord: {
              userId: "annual",
              subscriptionType: "year",
              monthlyQuotaBytes: 20 * 1024 ** 3,
              annualQuotaBytes: 240 * 1024 ** 3,
              feeMinor: 20000,
              paymentStatus: "paid",
              note: "gift",
            },
          },
        ]}
        canEditRoles
        onPlanGroupPreview={preview}
        onPlanGroupApply={async () => undefined}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /年付/ }));
    expect(
      screen.getAllByText("annual@example.invalid").length,
    ).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: /撤销临时不限量/ }));
    fireEvent.click(screen.getByRole("button", { name: /生成预览|预览变更/ }));
    await waitFor(() =>
      expect(preview).toHaveBeenCalledWith(
        "single",
        [
          {
            userId: "annual",
            groups: groups.filter(
              (group) => group !== "segment:subscription:unlimited",
            ),
          },
        ],
        expect.any(String),
      ),
    );
  });
  it("submits the original CSV to Accounts and applies only after confirmation", async () => {
    const source = "邮箱,费用\nmember@example.invalid,200元";
    const preview = {
      requestId: "request-email-upsert",
      previewToken: "server-token",
      expiresAt: "2030-10-15T12:00:00Z",
      changes: [
        {
          userId: "member",
          planId: "PLUS",
          usedBytesPreserved: 3 * 1024 ** 3,
          remainingIncludedQuota: 17 * 1024 ** 3,
          configurationSyncWillPause: false,
          after: { validFrom: "2026-08-01", validUntil: "2027-07-30" },
        },
      ],
    };
    const upload = vi.fn(async () => preview);
    const apply = vi.fn(async () => undefined);
    const { container } = render(
      <UserGroupManagement
        users={[{ id: "member", email: "member@example.invalid" }]}
        canEditRoles
        onSubscriptionRecordsImport={upload}
        onPlanGroupApply={apply}
      />,
    );
    const file = new File([source], "subscriptions.csv", { type: "text/csv" });
    Object.defineProperty(file, "text", { value: async () => source });
    fireEvent.change(container.querySelector('input[type="file"]')!, {
      target: { files: [file] },
    });
    await waitFor(() =>
      expect(upload).toHaveBeenCalledWith(source, expect.any(String)),
    );
    expect(await screen.findByRole("dialog")).toHaveTextContent(
      "2026-08-01 — 2027-07-30",
    );
    expect(apply).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "确认并应用" }));
    await waitFor(() =>
      expect(apply).toHaveBeenCalledWith(
        "batch",
        [{ userId: "member", planId: "PLUS" }],
        preview.requestId,
        preview.previewToken,
        expect.any(String),
      ),
    );
  });
  it("shows import failure even when custom user creation is unavailable", async () => {
    const { container } = render(
      <UserGroupManagement
        canEditRoles
        onSubscriptionRecordsImport={async () => {
          throw new Error("row 2: duplicate email");
        }}
      />,
    );
    const file = new File(["bad"], "bad.csv");
    Object.defineProperty(file, "text", { value: async () => "bad" });
    fireEvent.change(container.querySelector('input[type="file"]')!, {
      target: { files: [file] },
    });
    expect(await screen.findByRole("status")).toHaveTextContent(
      "duplicate email",
    );
  });
  it("displays persisted zero remaining quota and missing configuration distinctly", () => {
    const { rerender } = render(
      <BillingFacts
        snapshot={{
          billingProfile: {
            packageName: "custom-team",
            includedQuotaBytes: 40 * 1024 ** 3,
            pricingRuleVersion: "plan:custom",
          },
          quotaState: {
            remainingIncludedQuota: 0,
            proxyAccessState: "paused",
            suspendState: "active",
          },
          subscriptionValidFrom: "2026-10-15",
          subscriptionValidUntil: "2027-10-15",
        }}
      />,
    );
    expect(screen.getByText("custom-team")).toBeInTheDocument();
    expect(screen.getByText("40 GB")).toBeInTheDocument();
    expect(screen.getByText("0 GB")).toBeInTheDocument();
    expect(screen.getByText("paused / active")).toBeInTheDocument();
    rerender(<BillingFacts snapshot={{}} />);
    expect(screen.queryByText("0 GB")).not.toBeInTheDocument();
    expect(screen.getAllByText("未配置").length).toBeGreaterThan(1);
  });
});

describe("file import compatibility", () => {
  it("shows skipped rows for an all-unknown file without offering apply", async () => {
    const { container } = render(
      <UserGroupManagement
        canEditRoles={false}
        onSubscriptionRecordsImport={async () => ({
          requestId: "no-op",
          previewToken: "",
          expiresAt: "",
          noChanges: true,
          changes: [],
          skipped: [
            {
              row: 13,
              email: "unknown@example.invalid",
              reason: "user_not_found",
            },
          ],
        })}
      />,
    );
    const file = new File(["csv"], "subscriptions.tsv");
    Object.defineProperty(file, "text", { value: async () => "csv" });
    fireEvent.change(container.querySelector('input[type="file"]')!, {
      target: { files: [file] },
    });
    expect(await screen.findByRole("status")).toHaveTextContent("变化 0 条");
    expect(screen.getByRole("status")).toHaveTextContent("第 13 行");
    expect(screen.queryByRole("dialog")).toBeNull();
  });
  it("shows a paid custom record without adding subscription entitlement groups", () => {
    render(
      <UserGroupManagement
        canEditRoles={false}
        users={[
          {
            id: "dedicated",
            email: "dedicated@example.invalid",
            groups: ["access:dedicated-only"],
            subscriptionRecord: {
              userId: "dedicated",
              planCode: "CUSTOM",
              subscriptionType: "month",
              monthlyQuotaBytes: 50 * 1024 ** 3,
              annualQuotaBytes: 0,
              feeMinor: 5000,
              paymentStatus: "paid",
              note: "scope retained",
              validFrom: "2020-01-01",
              validUntil: "2099-12-31",
            },
          },
        ]}
      />,
    );
    expect(
      screen.getAllByText("dedicated@example.invalid").length,
    ).toBeGreaterThan(0);
  });

  it("explains clearly when import completes with zero changes so UI never feels silent", async () => {
    const { container } = render(
      <UserGroupManagement
        canEditRoles
        onSubscriptionRecordsImport={async () => ({
          requestId: "noop-all-synced",
          previewToken: "",
          expiresAt: "",
          noChanges: true,
          changes: [],
        })}
      />,
    );
    const file = new File(["email\nbuoudidi@outlook.com"], "roster.tsv");
    Object.defineProperty(file, "text", {
      value: async () => "email\nbuoudidi@outlook.com",
    });
    fireEvent.change(container.querySelector('input[type="file"]')!, {
      target: { files: [file] },
    });
    const status = await screen.findByRole("status");
    expect(status).toHaveTextContent("变化 0 条");
    expect(status).toHaveTextContent("无需更新");
  });

  it("aligns all, free, subscribed, paused, and archived counts with backend metrics", () => {
    render(
      <UserGroupManagement
        canEditRoles={false}
        users={[
          {
            id: "free-empty-groups",
            email: "free-empty@example.invalid",
            active: true,
            groups: [],
            subscriptionActive: false,
            proxyAccessState: "active",
          },
          {
            id: "paused-active",
            email: "paused-active@example.invalid",
            active: true,
            groups: [],
            subscriptionActive: false,
            proxyAccessState: "paused",
          },
          {
            id: "archived-and-paused",
            email: "archived@example.invalid",
            active: false,
            archivedAt: "2026-12-01T00:00:00Z",
            proxyAccessState: "paused",
            subscriptionActive: false,
          },
          {
            id: "sub-backend-month",
            email: "sub-month@example.invalid",
            active: true,
            groups: [],
            subscriptionActive: true,
            subscriptionKind: "month",
          },
          {
            id: "sub-backend-year",
            email: "sub-year@example.invalid",
            active: true,
            groups: [],
            subscriptionActive: true,
            subscriptionKind: "year",
          },
        ]}
      />,
    );

    expect(screen.getByRole("button", { name: /全部用户/ })).toHaveTextContent("5");
    expect(screen.getByRole("button", { name: /Free 用户/ })).toHaveTextContent("2");
    expect(screen.getByRole("button", { name: /订阅用户/ })).toHaveTextContent("2");
    expect(screen.getByRole("button", { name: /月付/ })).toHaveTextContent("1");
    expect(screen.getByRole("button", { name: /年付/ })).toHaveTextContent("1");
    expect(screen.getByRole("button", { name: /暂停用户/ })).toHaveTextContent("1");
    expect(screen.getByRole("button", { name: /归档（黑名单）/ })).toHaveTextContent("1");
  });

  it("renders Apple IAP subscription details and high-speed quota in BillingFacts and UserGroupManagement", () => {
    render(
      <BillingFacts
        snapshot={{
          billingProfile: {
            packageName: "pro",
            includedQuotaBytes: 60 * 1024 ** 3,
            highSpeedQuotaBytes: 30 * 1024 ** 3,
            pricingRuleVersion: "plan:PRO-MONTHLY-V2",
          },
          quotaState: {
            remainingIncludedQuota: 30 * 1024 ** 3,
            remainingHighSpeedQuota: 30 * 1024 ** 3,
            proxyAccessState: "active",
            suspendState: "active",
            periodStart: "2026-12-22T07:53:10Z",
            periodEnd: "2026-12-23T07:53:10Z",
          },
          subscriptions: [
            {
              id: "sub-apple-1",
              provider: "apple",
              planId: "PRO-MONTHLY-V2",
              status: "active",
              environment: "Sandbox",
              granted: true,
              externalId: "apple:Sandbox:2000001282201136",
              currentPeriodStart: "2026-12-22T07:53:10Z",
              currentPeriodEnd: "2026-12-23T07:53:10Z",
            },
          ],
        }}
      />,
    );
    expect(screen.getByText("Apple App Store")).toBeInTheDocument();
    expect(screen.getByText("Sandbox")).toBeInTheDocument();
    expect(screen.getByText("已同步放行")).toBeInTheDocument();
    expect(screen.getByText("高速额度")).toBeInTheDocument();
    expect(screen.getByText("apple:Sandbox:2000001282201136")).toBeInTheDocument();

    render(
      <UserGroupManagement
        canEditRoles={false}
        users={[
          {
            id: "apple-user",
            email: "apple-iap@example.invalid",
            active: true,
            subscriptionActive: true,
            subscriptionProvider: "apple",
            subscriptionEnvironment: "Sandbox",
            subscriptionPlanId: "PRO-MONTHLY-V2",
            subscriptionStartsAt: "2026-12-22T07:53:10Z",
            subscriptionExpiresAt: "2026-12-23T07:53:10Z",
            subscriptionValidUntil: "2026-11-14",
          },
        ]}
      />,
    );
    expect(screen.getByText("Apple Sandbox")).toBeInTheDocument();
    expect(screen.getAllByText("PRO-MONTHLY-V2").length).toBeGreaterThanOrEqual(2);
    expect(screen.queryByText("已降级 Free")).not.toBeInTheDocument();
  });
});
