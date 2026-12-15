import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import EmailOnboardingPanel from "../components/EmailOnboardingPanel";

const mocks = vi.hoisted(() => ({
  request: vi.fn(),
  mutate: vi.fn(),
  swrData: { steps: [] } as {
    steps: unknown[];
    presets?: unknown[];
  },
}));
vi.mock("@i18n/LanguageProvider", () => ({
  useLanguage: () => ({ language: "zh" }),
}));
vi.mock("swr", () => ({
  default: () => ({
    data: mocks.swrData,
    mutate: mocks.mutate,
  }),
}));
vi.mock("@/lib/email-preferences", async (original) => ({
  ...(await original<typeof import("@/lib/email-preferences")>()),
  emailRequest: mocks.request,
}));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.swrData = { steps: [] };
});

describe("EmailOnboardingPanel", () => {
  it("defaults to Chinese tab, switches to English to edit subjectEn, renders bilingual preview, and locks discover_more skipPaid", async () => {
    mocks.request.mockResolvedValueOnce({ ok: true });
    render(<EmailOnboardingPanel />);

    const tablists = screen.getAllByRole("tablist", { name: "邮件内容语言" });
    expect(tablists).toHaveLength(3);

    const firstTablist = tablists[0];
    const zhTab = within(firstTablist).getByRole("tab", { name: "中文" });
    const enTab = within(firstTablist).getByRole("tab", { name: "English" });
    expect(zhTab).toHaveAttribute("aria-selected", "true");
    expect(enTab).toHaveAttribute("aria-selected", "false");

    const firstForm = firstTablist.closest("form")!;
    expect(
      within(firstForm).getByLabelText("邮件标题"),
    ).toHaveValue("{{name}}，欢迎使用 XConnect：三步开始");

    fireEvent.click(enTab);
    expect(zhTab).toHaveAttribute("aria-selected", "false");
    expect(enTab).toHaveAttribute("aria-selected", "true");

    const subjectInput = within(firstForm).getByLabelText("邮件标题");
    expect(subjectInput).toHaveValue(
      "Welcome to XConnect, {{name}}: start in 3 steps",
    );
    fireEvent.change(subjectInput, {
      target: { value: "Updated English subject" },
    });

    const previewPre = firstForm.querySelector("details pre");
    expect(previewPre?.textContent).toContain(
      "{{name}}，欢迎使用 XConnect：三步开始 | Updated English subject",
    );
    expect(previewPre?.textContent).toContain(
      "----------------------------------------\nEnglish",
    );
    expect(previewPre?.textContent).toContain(
      "下载客户端 / Download XConnect",
    );

    fireEvent.click(within(firstForm).getByRole("button", { name: "保存步骤" }));
    await waitFor(() =>
      expect(mocks.request).toHaveBeenCalledWith(
        "/api/auth/admin/email-onboarding/hello",
        expect.objectContaining({
          method: "PUT",
        }),
      ),
    );
    const putBody = JSON.parse(mocks.request.mock.calls[0][1].body);
    expect(putBody.subject).toBe("{{name}}，欢迎使用 XConnect：三步开始");
    expect(putBody.subjectEn).toBe("Updated English subject");

    const thirdForm = tablists[2].closest("form")!;
    const skipPaidCheckbox = within(thirdForm).getByLabelText(
      "跳过已付费订阅与团队用户",
    );
    expect(skipPaidCheckbox).toBeChecked();
    expect(skipPaidCheckbox).toBeDisabled();
    expect(
      within(thirdForm).getByText(
        /启用前请确认订阅页已显示 Plus 年付 8 折价格/,
      ),
    ).toBeInTheDocument();
  });

  it("requires preview and explicit confirmation before batch sending, and invalidates preview when checkbox changes", async () => {
    mocks.request
      .mockResolvedValueOnce({
        generatedAt: "2026-12-15T08:00:00Z",
        totalEligible: 12,
        steps: [
          {
            stepId: "hello",
            enabled: true,
            windowConfigured: true,
            windowMatched: 15,
            skippedPaid: 2,
            skippedAlreadyQueued: 1,
            skippedIneligible: 0,
            eligible: 12,
            recipients: [
              {
                userId: "u-1",
                name: "Alice",
                email: "alice@example.com",
                createdAt: "2026-12-15T07:00:00Z",
              },
            ],
            renderedPreview: {
              subject: "欢迎 Alice",
              body: "你好 Alice，欢迎加入！",
              actionLabel: "立即开始",
              actionUrl: "https://example.com/start",
            },
          },
        ],
      })
      .mockResolvedValueOnce({
        generatedAt: "2026-12-15T08:01:00Z",
        totalEligible: 8,
        steps: [
          {
            stepId: "hello",
            enabled: true,
            windowConfigured: true,
            windowMatched: 10,
            skippedPaid: 0,
            skippedAlreadyQueued: 2,
            skippedIneligible: 0,
            eligible: 8,
          },
        ],
      })
      .mockResolvedValueOnce({
        enrolled: 8,
        dispatched: 7,
        steps: [
          {
            stepId: "hello",
            enabled: true,
            windowConfigured: true,
            windowMatched: 10,
            skippedPaid: 0,
            skippedAlreadyQueued: 2,
            skippedIneligible: 0,
            eligible: 8,
            enrolled: 8,
          },
        ],
      });

    render(<EmailOnboardingPanel />);

    const batchHeading = screen.getByRole("heading", { name: "自动化批量发送" });
    const batchCard = batchHeading.closest("section")!;
    const batchSkipPaid = within(batchCard).getByLabelText(
      "跳过已付费订阅与团队用户",
    );
    expect(batchSkipPaid).toBeChecked();
    expect(
      within(batchCard).queryByRole("button", { name: "确认批量入队并发送" }),
    ).toBeNull();

    fireEvent.click(
      within(batchCard).getByRole("button", { name: "预览可发送名单" }),
    );
    await waitFor(() =>
      expect(mocks.request).toHaveBeenCalledWith(
        "/api/auth/admin/email-onboarding-batch/preview",
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({ skipPaidSubscribers: true }),
        }),
      ),
    );

    const openConfirmBtn = await within(batchCard).findByRole("button", {
      name: "确认批量入队并发送",
    });
    expect(within(batchCard).getByText("可接收人数: 12")).toBeInTheDocument();
    expect(within(batchCard).getByText("可发送: 12")).toBeInTheDocument();
    expect(
      within(batchCard).getByText("待发送注册用户名单（最多展示前 100 位）"),
    ).toBeInTheDocument();
    expect(
      within(batchCard).getByText("Alice (alice@example.com)"),
    ).toBeInTheDocument();
    expect(within(batchCard).getByText("变量替换后内容预览")).toBeInTheDocument();
    expect(within(batchCard).getByText("欢迎 Alice")).toBeInTheDocument();
    expect(
      within(batchCard).getByText("你好 Alice，欢迎加入！"),
    ).toBeInTheDocument();
    expect(within(batchCard).getByText("立即开始")).toBeInTheDocument();
    expect(
      within(batchCard).getByText(/https:\/\/example\.com\/start/),
    ).toBeInTheDocument();

    // Changing skip-paid invalidates the preview
    fireEvent.click(batchSkipPaid);
    expect(
      within(batchCard).queryByRole("button", { name: "确认批量入队并发送" }),
    ).toBeNull();

    // Preview again and complete send flow
    fireEvent.click(
      within(batchCard).getByRole("button", { name: "预览可发送名单" }),
    );
    fireEvent.click(
      await within(batchCard).findByRole("button", {
        name: "确认批量入队并发送",
      }),
    );

    const confirmGroup = within(batchCard).getByRole("group", {
      name: "确认批量入队并发送",
    });
    expect(
      mocks.request.mock.calls.some(([path]) => path.endsWith("/send")),
    ).toBe(false);

    fireEvent.click(
      within(confirmGroup).getByRole("button", { name: "确认批量入队并发送" }),
    );

    await waitFor(() =>
      expect(mocks.request).toHaveBeenCalledWith(
        "/api/auth/admin/email-onboarding-batch/send",
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({
            skipPaidSubscribers: false,
            confirm: true,
            dispatchNow: true,
          }),
        }),
      ),
    );
    expect(
      await within(batchCard).findByText("本次入队: 8 · 本次投递: 7"),
    ).toBeInTheDocument();
    expect(openConfirmBtn).not.toBeInTheDocument();
  });

  it("hides load-preset button when presets missing and loads preset into form without auto-saving when confirmed", async () => {
    render(<EmailOnboardingPanel />);
    expect(
      screen.queryByRole("button", { name: "载入内置模版" }),
    ).toBeNull();

    mocks.swrData = {
      steps: [
        {
          id: "hello",
          version: 1,
          enabled: true,
          subject: "Hello, welcome to XWorkmate",
          body: "Legacy body",
          actionLabel: "",
          actionUrl: "",
          subjectEn: "",
          bodyEn: "",
          actionLabelEn: "",
          delayHours: 0,
          maxAgeHours: 0,
          skipPaidSubscribers: false,
        },
      ],
      presets: [
        {
          id: "hello",
          version: 1,
          enabled: true,
          subject: "欢迎加入 XConnect，你的账户已就绪",
          body: "你好 {{name}}，内置中文正文",
          actionLabel: "打开控制台",
          actionUrl: "https://xconnect.svc.plus/panel",
          subjectEn: "Welcome to XConnect — your account is ready",
          bodyEn: "Hi {{name}}, built-in English body",
          actionLabelEn: "Open console",
          delayHours: 0,
          maxAgeHours: 24,
          skipPaidSubscribers: false,
        },
      ],
    };

    render(<EmailOnboardingPanel />);
    const loadButtons = screen.getAllByRole("button", { name: "载入内置模版" });
    expect(loadButtons).toHaveLength(1);

    const firstForm = loadButtons[0].closest("form")!;
    fireEvent.click(loadButtons[0]);

    const confirmGroup = within(firstForm).getByRole("group", {
      name: "载入内置模版",
    });
    expect(mocks.request).not.toHaveBeenCalled();

    fireEvent.click(
      within(confirmGroup).getByRole("button", { name: "载入内置模版" }),
    );
    expect(mocks.request).not.toHaveBeenCalled();

    expect(within(firstForm).getByLabelText("邮件标题")).toHaveValue(
      "欢迎加入 XConnect，你的账户已就绪",
    );
    expect(
      within(firstForm).getByLabelText("截止窗口（注册后小时，0 为不限）"),
    ).toHaveValue(24);
    expect(within(firstForm).getByLabelText("按钮链接（HTTPS，可选）")).toHaveValue(
      "https://xconnect.svc.plus/panel",
    );

    fireEvent.click(within(firstForm).getByRole("tab", { name: "English" }));
    expect(within(firstForm).getByLabelText("邮件标题")).toHaveValue(
      "Welcome to XConnect — your account is ready",
    );
  });

  it("sends a single test email for a step without batch queueing", async () => {
    mocks.request.mockResolvedValueOnce({
      sent: true,
      stepId: "hello",
      email: "156405189@qq.com",
      subject: "[TEST] 欢迎加入 XConnect",
    });

    render(<EmailOnboardingPanel />);
    const inputs = screen.getAllByLabelText("测试收件邮箱");
    const firstForm = inputs[0].closest("form")!;
    const sendButton = within(firstForm).getByRole("button", {
      name: "发送测试邮件",
    });
    expect(sendButton).toBeDisabled();

    fireEvent.change(inputs[0], { target: { value: " 156405189@qq.com " } });
    expect(sendButton).toBeEnabled();

    fireEvent.click(sendButton);
    await waitFor(() =>
      expect(mocks.request).toHaveBeenCalledWith(
        "/api/auth/admin/email-onboarding/hello/test-send",
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({ email: "156405189@qq.com" }),
        }),
      ),
    );
    expect(
      await within(firstForm).findByText("测试邮件已发送: 156405189@qq.com"),
    ).toBeInTheDocument();
  });
});
