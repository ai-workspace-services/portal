import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";

const navigation = vi.hoisted(() => ({
  push: vi.fn(),
  refresh: vi.fn(),
  params: new URLSearchParams(),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => navigation,
  useSearchParams: () => navigation.params,
}));
vi.mock("@i18n/LanguageProvider", () => ({
  useLanguage: () => ({ language: "zh" }),
}));
vi.mock("@/components/common/BoundaryLink", () => ({
  default: ({ children, ...props }: { children: ReactNode }) => (
    <a {...props}>{children}</a>
  ),
}));
vi.mock("@components/auth/AuthLayout", () => ({
  AuthLayout: ({
    children,
    alert,
    description,
    bottomNote,
    socialButtons = [],
  }: {
    children: ReactNode;
    alert?: { message: string };
    description?: string;
    bottomNote?: string;
    socialButtons?: {
      label: string;
      href?: string;
      disabled?: boolean;
      badge?: string;
    }[];
  }) => (
    <div>
      {socialButtons.map((button) =>
        button.disabled || !button.href ? (
          <button
            key={button.label}
            type="button"
            data-testid="social-button"
            disabled
            aria-disabled="true"
          >
            {button.label}
            {button.badge ? ` ${button.badge}` : ""}
          </button>
        ) : (
          <a key={button.label} data-testid="social-button" href={button.href}>
            {button.label}
          </a>
        ),
      )}
      {description && <p>{description}</p>}
      {alert && <div role="alert">{alert.message}</div>}
      {children}
      {bottomNote && <p>{bottomNote}</p>}
    </div>
  ),
  AUTH_CHECKBOX_CLASS: "",
  AUTH_CODE_INPUT_CLASS: "",
  AUTH_HINT_PANEL_CLASS: "",
  AUTH_INPUT_CLASS: "",
  AUTH_PRIMARY_BUTTON_CLASS: "",
  AUTH_TEXT_LINK_CLASS: "",
}));
import RegisterContent from "./RegisterContent";

function fillForm() {
  for (const [id, value] of Object.entries({
    username: "NewUser",
    email: "new@example.com",
    password: "testpass123",
    "confirm-password": "testpass123",
  })) {
    fireEvent.change(document.getElementById(id)!, { target: { value } });
  }
  fireEvent.click(screen.getByRole("checkbox"));
}

describe("open registration", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.sessionStorage.clear();
    window.localStorage.clear();
    navigation.push.mockReset();
    navigation.refresh.mockReset();
    navigation.params = new URLSearchParams();
  });
  it("logs in app signups, full-page redirects to User Center, and queues one-time return notice", async () => {
    navigation.params.set("returnTo", "/register/complete");
    navigation.params.set("redirect", "/panel/subscription");
    const assignMock = vi.fn();
    const originalLocation = window.location;
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { ...originalLocation, assign: assignMock },
    });
    try {
      const fetchMock = vi
        .spyOn(globalThis, "fetch")
        .mockImplementation(
          async (input) =>
            new Response(
              JSON.stringify(
                input === "/api/auth/registration-policy"
                  ? { mode: "email", emailVerificationRequired: false }
                  : { success: true },
              ),
            ),
        );
      render(
        <RegisterContent accountServiceBaseUrl="https://accounts.example" />,
      );
      expect(screen.queryByText(/Pay AS GO|pay as you go/i)).toBeNull();
      expect(screen.queryByText(/登录桌面端与移动端工作区/)).toBeNull();
      const submit = await screen.findByRole("button", { name: "完成注册" });
      await waitFor(() => expect(submit).toBeEnabled());
      fillForm();
      fireEvent.click(submit);

      await waitFor(() =>
        expect(assignMock).toHaveBeenCalledWith("/panel"),
      );
      expect(navigation.push).not.toHaveBeenCalledWith("/panel");
      expect(
        window.sessionStorage.getItem("xconnect_return_notice_pending"),
      ).toBe("1");
      expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
        "/api/auth/registration-policy",
        "/api/auth/register",
        "/api/auth/login",
      ]);
    } finally {
      Object.defineProperty(window, "location", {
        configurable: true,
        value: originalLocation,
      });
    }
  });
  it("queues one-time return notice even when auto-login fails or needs MFA", async () => {
    navigation.params.set("returnTo", "/register/complete");
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      if (input === "/api/auth/registration-policy") {
        return new Response(
          JSON.stringify({ mode: "email", emailVerificationRequired: false }),
        );
      }
      if (input === "/api/auth/login") {
        return new Response(JSON.stringify({ success: false, needMfa: true }), {
          status: 401,
        });
      }
      return new Response(JSON.stringify({ success: true }));
    });
    render(
      <RegisterContent accountServiceBaseUrl="https://accounts.example" />,
    );
    const submit = await screen.findByRole("button", { name: "完成注册" });
    await waitFor(() => expect(submit).toBeEnabled());
    fillForm();
    fireEvent.click(submit);

    await waitFor(() =>
      expect(navigation.push).toHaveBeenCalledWith("/login?redirect=%2Fpanel"),
    );
    expect(window.sessionStorage.getItem("xconnect_return_notice_pending")).toBe(
      "1",
    );
  });
  it.each([
    { success: true },
    { token: "test-session", user: { active: true } },
  ])(
    "hides email code and accepts the successful login response %s",
    async (loginResult) => {
      const fetchMock = vi
        .spyOn(globalThis, "fetch")
        .mockImplementation(async (input) => {
          if (String(input).endsWith("registration-policy"))
            return new Response(
              JSON.stringify({
                mode: "open",
                emailVerificationRequired: false,
              }),
            );
          if (String(input).endsWith("/login"))
            return new Response(JSON.stringify(loginResult));
          return new Response(JSON.stringify({ success: true }));
        });
      render(
        <RegisterContent accountServiceBaseUrl="https://accounts.example" />,
      );
      const submit = await screen.findByRole("button", { name: "完成注册" });
      await waitFor(() => expect(submit).toBeEnabled());
      expect(
        screen.queryByText(/先提交邮箱和密码获取验证码/),
      ).not.toBeInTheDocument();
      fillForm();
      fireEvent.click(submit);
      await waitFor(() => expect(navigation.push).toHaveBeenCalledWith("/"));
      expect(fetchMock.mock.calls.map(([url]) => String(url))).toEqual([
        "/api/auth/registration-policy",
        "/api/auth/register",
        "/api/auth/login",
      ]);
      expect(
        document.querySelector('input[autocomplete="one-time-code"]'),
      ).toBeNull();
      expect(JSON.parse(fetchMock.mock.calls[1][1]?.body as string).code).toBe(
        "",
      );
    },
  );
  it("shows send-code CTA and transitions to Step 1 OTP hiding OAuth buttons", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      if (String(input).endsWith("registration-policy")) {
        return new Response(
          JSON.stringify({ mode: "email", emailVerificationRequired: true }),
        );
      }
      return new Response(JSON.stringify({ success: true }));
    });
    render(
      <RegisterContent accountServiceBaseUrl="https://accounts.example" />,
    );
    const next = await screen.findByRole("button", { name: "发送验证码" });
    expect(next).toBeEnabled();
    expect(screen.getAllByTestId("social-button")).toHaveLength(4);

    fillForm();
    fireEvent.click(next);

    const otpInputs = await screen.findAllByLabelText(/验证码第 \d 位/);
    expect(otpInputs).toHaveLength(6);
    expect(otpInputs[0]).toHaveAttribute("inputmode", "numeric");
    expect(otpInputs[0]).toHaveAttribute("autocomplete", "one-time-code");
    expect(screen.queryAllByTestId("social-button")).toHaveLength(0);

    // Paste works from non-zero index and fills all 6 digits
    fireEvent.paste(otpInputs[2], {
      clipboardData: { getData: () => "123456" },
    });
    expect(otpInputs.map((el) => (el as HTMLInputElement).value).join("")).toBe(
      "123456",
    );

    // Back to edit details restores Step 0 and OAuth buttons
    fireEvent.click(screen.getByRole("button", { name: "← 返回修改信息" }));
    expect(await screen.findAllByTestId("social-button")).toHaveLength(4);
  });
  it("shows duplicate email and does not attempt login", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (input) =>
        String(input).endsWith("registration-policy")
          ? new Response(
              JSON.stringify({
                mode: "open",
                emailVerificationRequired: false,
              }),
            )
          : new Response(JSON.stringify({ error: "email_already_exists" }), {
              status: 409,
            }),
      );
    render(
      <RegisterContent accountServiceBaseUrl="https://accounts.example" />,
    );
    expect(screen.queryByText(/Pay AS GO|pay as you go/i)).toBeNull();
    const submit = await screen.findByRole("button", { name: "完成注册" });
    await waitFor(() => expect(submit).toBeEnabled());
    fillForm();
    fireEvent.click(submit);
    expect(
      await screen.findByText("该邮箱已注册，请直接登录或找回密码。"),
    ).toBeInTheDocument();
    expect(fetchMock.mock.calls).toHaveLength(2);
    expect(navigation.push).not.toHaveBeenCalled();
    expect(submit).toBeEnabled();
  });
  it("keeps registration disabled if policy is unavailable", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response("{}", { status: 503 }),
    );
    render(
      <RegisterContent accountServiceBaseUrl="https://accounts.example" />,
    );
    expect(
      await screen.findByText("注册服务暂不可用，请稍后重试。"),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "完成注册" })).toBeDisabled();
  });
  it("offers Google, GitHub, Apple and disabled Microsoft registration on web and XConnect app Step 0", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({ mode: "open", emailVerificationRequired: false }),
      ),
    );
    render(
      <RegisterContent accountServiceBaseUrl="https://accounts.example" />,
    );
    const buttons = await screen.findAllByTestId("social-button");
    expect(buttons).toHaveLength(4);
    expect(
      buttons.slice(0, 3).map((b) => b.getAttribute("href")),
    ).toEqual(
      ["google", "github", "apple"].map(
        (provider) => `/api/auth/token/exchange?provider=${provider}`,
      ),
    );
    expect(buttons[3]).toBeDisabled();
    expect(buttons[3]).toHaveAttribute("aria-disabled", "true");
    expect(buttons[3]).toHaveTextContent("即将支持");
  });
  it("shows the OAuth accordion entries on XConnect app Step 0 without bottomNote", async () => {
    navigation.params.set("returnTo", "/register/complete");
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({ mode: "email", emailVerificationRequired: false }),
      ),
    );
    render(
      <RegisterContent accountServiceBaseUrl="https://accounts.example" />,
    );
    await screen.findByRole("button", { name: "完成注册" });
    const buttons = screen.getAllByTestId("social-button");
    expect(buttons).toHaveLength(4);
    expect(buttons[3]).toBeDisabled();
    expect(
      screen.queryByText("使用同一 accounts.svc.plus 邮箱账户跨平台同步订阅"),
    ).toBeNull();
  });
});
