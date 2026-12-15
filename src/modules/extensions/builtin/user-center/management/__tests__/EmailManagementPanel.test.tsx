import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import EmailManagementPanel from "../components/EmailManagementPanel";

const mocks = vi.hoisted(() => ({ request: vi.fn(), mutate: vi.fn() }));
vi.mock("@i18n/LanguageProvider", () => ({
  useLanguage: () => ({ language: "zh" }),
}));
vi.mock("swr", () => ({
  default: () => ({
    data: {
      version: 2,
      companyName: "XWorkTech",
      postalAddress: "123 Market St",
      contactEmail: "support@xworktech.com",
      consoleUrl: "https://xconnect.svc.plus",
      slackInviteUrl: "",
      slackInviteExpiresAt: null,
    },
    isLoading: false,
    mutate: mocks.mutate,
  }),
}));
vi.mock("@/lib/email-preferences", async (original) => ({
  ...(await original<typeof import("@/lib/email-preferences")>()),
  emailRequest: mocks.request,
}));
vi.mock("../components/EmailCampaignWorkspace", () => ({
  default: () => <div>Campaigns</div>,
}));
vi.mock("../components/EmailOnboardingPanel", () => ({
  default: () => <div>Onboarding</div>,
}));
vi.mock("../components/EmailDeliveryPanel", () => ({
  default: () => <div>Deliveries</div>,
}));
vi.mock("../components/EmailSuppressionPanel", () => ({
  default: () => <div>Suppressions</div>,
}));

beforeEach(() => {
  vi.clearAllMocks();
});

describe("EmailSenderSettings Slack invite fields", () => {
  it("submits optional slackInviteUrl and RFC3339 slackInviteExpiresAt with only expected keys", async () => {
    mocks.request.mockResolvedValueOnce({
      version: 3,
      companyName: "XWorkTech",
      postalAddress: "123 Market St",
      contactEmail: "support@xworktech.com",
      consoleUrl: "https://xconnect.svc.plus",
      slackInviteUrl: "https://join.slack.com/t/example/shared_invite/abc",
      slackInviteExpiresAt: new Date("2026-12-31T12:30").toISOString(),
    });

    render(<EmailManagementPanel />);
    fireEvent.click(screen.getByRole("button", { name: "发件与页脚" }));

    const urlInput = screen.getByLabelText("Slack 社区邀请链接（HTTPS，可选）");
    const expiresInput = screen.getByLabelText("Slack 邀请链接过期时间（可选）");

    fireEvent.change(urlInput, {
      target: { value: "https://join.slack.com/t/example/shared_invite/abc" },
    });
    fireEvent.change(expiresInput, {
      target: { value: "2026-12-31T12:30" },
    });

    fireEvent.click(screen.getByRole("button", { name: "保存设置" }));

    await waitFor(() =>
      expect(mocks.request).toHaveBeenCalledWith(
        "/api/auth/admin/email-management",
        expect.objectContaining({
          method: "PUT",
        }),
      ),
    );
    const payload = JSON.parse(mocks.request.mock.calls[0][1].body);
    expect(payload.slackInviteUrl).toBe(
      "https://join.slack.com/t/example/shared_invite/abc",
    );
    expect(payload.slackInviteExpiresAt).toBe(
      new Date("2026-12-31T12:30").toISOString(),
    );
    expect(Object.keys(payload).sort()).toEqual([
      "companyName",
      "consoleUrl",
      "contactEmail",
      "postalAddress",
      "slackInviteExpiresAt",
      "slackInviteUrl",
      "version",
    ]);
  });
});
