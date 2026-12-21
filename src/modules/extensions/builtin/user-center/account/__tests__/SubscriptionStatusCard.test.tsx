import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import SubscriptionStatusCard, {
  subscriptionExpired,
} from "../SubscriptionStatusCard";

describe("SubscriptionStatusCard", () => {
  it("shows the assigned plan, quota, validity and retained history", () => {
    render(
      <SubscriptionStatusCard
        zh
        records={[
          {
            id: "subscription-1",
            status: "active",
            meta: { expiresAt: "2030-05-01T00:00:00.000Z" },
          },
          { id: "subscription-0", status: "expired" },
        ]}
        usageSummary={{
          accountUuid: "account-1",
          totalBytes: 2 * 1024 ** 3,
          usedBytes: 2 * 1024 ** 3,
          usagePercent: 10,
          periodEnd: "2030-04-01T00:00:00.000Z",
          planAssignmentStatus: "assigned",
          currentPlan: {
            planId: "PLUS-20GB",
            displayName: "Plus 20GB",
            packageName: "plus",
            maxTrafficBytes: 20 * 1024 ** 3,
            unlimited: false,
            assigned: true,
            source: "account_entitlement",
          },
        }}
      />,
    );

    expect(screen.getByText("我的订阅")).toBeInTheDocument();
    expect(screen.getByText("Plus 20GB")).toBeInTheDocument();
    expect(screen.getAllByText(/20 GB/).length).toBeGreaterThan(0);
    expect(screen.getByText("2")).toBeInTheDocument();
    expect(screen.getByText("正常")).toBeInTheDocument();
  });

  it("makes quota exhaustion and disconnect explicit", () => {
    render(
      <SubscriptionStatusCard
        zh
        records={[]}
        usageSummary={{
          accountUuid: "account-1",
          totalBytes: 5 * 1024 ** 3,
          usedBytes: 5 * 1024 ** 3,
          usagePercent: 100,
          planAssignmentStatus: "assigned",
          networkAccessState: "paused",
          networkAccessReason: "quota_exhausted",
          currentPlan: {
            planId: "FREE-5GB",
            displayName: "Free 5GB",
            packageName: "free",
            maxTrafficBytes: 5 * 1024 ** 3,
            unlimited: false,
            assigned: true,
            source: "account_entitlement",
          },
        }}
      />,
    );

    expect(screen.getAllByText("额度已用尽 · 已暂停")).toHaveLength(2);
    expect(
      screen.getByText(
        "可通过升级套餐恢复；新套餐支付成功并生效后，按新额度恢复访问。配额续期或调整后也会自动恢复。",
      ),
    ).toBeInTheDocument();
  });

  it("explains one-time 5GB trial exhaustion and reactivation via subscription", () => {
    render(
      <SubscriptionStatusCard
        zh
        records={[]}
        usageSummary={{
          accountUuid: "account-trial",
          totalBytes: 5 * 1024 ** 3,
          usedBytes: 5 * 1024 ** 3,
          usagePercent: 100,
          planAssignmentStatus: "assigned",
          networkAccessState: "paused",
          networkAccessReason: "trial_exhausted",
          currentPlan: {
            planId: "TRIAL-5GB-ONCE",
            displayName: "一次性 5GB 体验",
            packageName: "trial",
            maxTrafficBytes: 5 * 1024 ** 3,
            unlimited: false,
            assigned: true,
            source: "account_entitlement",
          },
        }}
      />,
    );

    expect(screen.getAllByText("体验流量已用尽 · 已暂停")).toHaveLength(2);
    expect(
      screen.getByText(
        "5 GB 一次性体验流量已用尽，节点流量已暂停（控制台登录正常）。订阅任意付费套餐后立即恢复访问。",
      ),
    ).toBeInTheDocument();
  });

  it("explains paused mode when subscription is required", () => {
    render(
      <SubscriptionStatusCard
        zh
        records={[]}
        usageSummary={{
          accountUuid: "account-paused",
          totalBytes: 0,
          usedBytes: 0,
          usagePercent: 0,
          planAssignmentStatus: "assigned",
          networkAccessState: "paused",
          networkAccessReason: "subscription_required",
          currentPlan: {
            planId: "PAUSED",
            displayName: "暂停流量",
            packageName: "paused",
            maxTrafficBytes: 0,
            unlimited: false,
            assigned: true,
            source: "account_entitlement",
          },
        }}
      />,
    );

    expect(screen.getAllByText("暂无有效订阅 · 已暂停")).toHaveLength(2);
    expect(
      screen.getByText(
        "当前暂无有效付费订阅，节点流量已暂停（控制台登录正常）。选择套餐并完成订阅后自动开启流量。",
      ),
    ).toBeInTheDocument();
  });

  it("shows canceling status and allows resuming a canceling Stripe subscription", () => {
    const onResume = vi.fn();
    render(
      <SubscriptionStatusCard
        zh
        records={[
          {
            id: "sub-local-1",
            provider: "stripe",
            kind: "subscription",
            externalId: "sub_canceling_1",
            status: "canceling",
            meta: { expiresAt: "2030-05-01T00:00:00.000Z" },
          },
        ]}
        usageSummary={{
          accountUuid: "account-canceling",
          totalBytes: 1 * 1024 ** 3,
          usedBytes: 1 * 1024 ** 3,
          usagePercent: 5,
          periodEnd: "2030-05-01T00:00:00.000Z",
          planAssignmentStatus: "assigned",
          currentPlan: {
            planId: "PLUS-20GB",
            displayName: "Plus 20GB",
            packageName: "plus",
            maxTrafficBytes: 20 * 1024 ** 3,
            unlimited: false,
            assigned: true,
            source: "account_entitlement",
          },
        }}
        onResume={onResume}
        mfaReady
      />,
    );

    expect(screen.getAllByText("已安排到期取消")).toHaveLength(2);
    const resumeBtn = screen.getByRole("button", { name: "重启开启订阅" });
    expect(resumeBtn).not.toBeDisabled();
    fireEvent.click(resumeBtn);
    expect(onResume).toHaveBeenCalledWith("sub_canceling_1");
  });

  it("renders paused unknown provenance instead of falling back to normal", () => {
    render(
      <SubscriptionStatusCard
        zh
        records={[{ id: "sub-1", status: "active" }]}
        usageSummary={{
          accountUuid: "account-legacy-paused",
          totalBytes: 0,
          usedBytes: 0,
          usagePercent: 0,
          planAssignmentStatus: "assigned",
          networkAccessState: "paused",
          networkAccessReason: "unknown",
          currentPlan: {
            planId: "PLUS-30GB",
            displayName: "Plus 30GB",
            packageName: "plus",
            maxTrafficBytes: 30 * 1024 ** 3,
            unlimited: false,
            assigned: true,
            source: "account_entitlement",
          },
        }}
      />,
    );

    expect(screen.getByText("已暂停 · 原因未知")).toBeInTheDocument();
    expect(screen.queryByText("正常")).toBeNull();
  });

  it("shows Apple App Store managed badge and hides Stripe resume action", () => {
    const onResume = vi.fn();
    render(
      <SubscriptionStatusCard
        zh
        records={[
          {
            id: "sub-apple-1",
            provider: "apple",
            kind: "subscription",
            externalId: "orig_tx_123",
            status: "canceling",
            meta: { expiresAt: "2030-05-01T00:00:00.000Z" },
          },
        ]}
        usageSummary={{
          accountUuid: "account-apple",
          totalBytes: 1 * 1024 ** 3,
          usedBytes: 1 * 1024 ** 3,
          usagePercent: 5,
          planAssignmentStatus: "assigned",
          currentPlan: {
            planId: "PLUS-20GB",
            displayName: "Plus 20GB",
            packageName: "plus",
            maxTrafficBytes: 20 * 1024 ** 3,
            unlimited: false,
            assigned: true,
            source: "account_entitlement",
          },
        }}
        onResume={onResume}
        mfaReady
      />,
    );

    expect(
      screen.getAllByText("由 Apple App Store 订阅与管理").length,
    ).toBeGreaterThanOrEqual(2);
    expect(
      screen.getByText(/iPhone「设置 → Apple 账户 → 订阅」/),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "重启开启订阅" })).toBeNull();
    expect(onResume).not.toHaveBeenCalled();
  });

  it("shows Google Play managed badge and hint in English", () => {
    render(
      <SubscriptionStatusCard
        zh={false}
        records={[
          {
            id: "sub-gp-1",
            provider: "google_play",
            kind: "subscription",
            externalId: "gpa.1234",
            status: "active",
            meta: { expiresAt: "2030-05-01T00:00:00.000Z" },
          },
        ]}
      />,
    );

    expect(
      screen.getAllByText("Managed via Google Play").length,
    ).toBeGreaterThanOrEqual(2);
    expect(
      screen.getByText(/Google Play Store → Profile → Payments & subscriptions/),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Resume subscription" })).toBeNull();
  });
});

it("distinguishes expired subscriptions from quota and operator pauses", () => {
  const records = [{ id: "old", kind: "subscription", status: "expired" }];
  const usage = {
    accountUuid: "demo",
    totalBytes: 0,
    networkAccessState: "paused",
    networkAccessReason: "subscription_required",
  } as const;
  expect(subscriptionExpired(records, usage)).toBe(true);
  expect(subscriptionExpired([], usage)).toBe(false);
  expect(
    subscriptionExpired(
      [...records, { id: "new", kind: "subscription", status: "active" }],
      usage,
    ),
  ).toBe(false);
  for (const networkAccessReason of [
    "quota_exhausted",
    "trial_exhausted",
    "operator_paused",
    "billing_suspended",
  ] as const) {
    expect(
      subscriptionExpired(records, { ...usage, networkAccessReason }),
    ).toBe(false);
  }
});
