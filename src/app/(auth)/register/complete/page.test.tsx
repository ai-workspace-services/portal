import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@i18n/LanguageProvider", () => ({
  useLanguage: () => ({ language: "zh" }),
}));

import RegistrationCompletePage from "./page";
import {
  hasSeenXConnectReturnNotice,
  markXConnectReturnNoticeShown,
} from "@/lib/xconnect-return-notice";

describe("RegistrationCompletePage", () => {
  const originalLocation = window.location;
  const replaceMock = vi.fn();

  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    replaceMock.mockReset();
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { ...originalLocation, replace: replaceMock },
    });
  });

  afterEach(() => {
    Object.defineProperty(window, "location", {
      configurable: true,
      value: originalLocation,
    });
  });

  it("shows the return notice popup once and full-page redirects to User Center on dismiss", async () => {
    render(<RegistrationCompletePage />);

    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText("返回 XConnect")).toBeInTheDocument();
    expect(screen.getByText("请返回 XConnect 应用并登录。")).toBeInTheDocument();
    expect(replaceMock).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "前往用户中心" }));

    await waitFor(() => expect(replaceMock).toHaveBeenCalledWith("/panel"));
    expect(hasSeenXConnectReturnNotice()).toBe(true);
  });

  it("full-page redirects straight to User Center without showing the popup when already seen", async () => {
    markXConnectReturnNoticeShown();
    render(<RegistrationCompletePage />);

    await waitFor(() => expect(replaceMock).toHaveBeenCalledWith("/panel"));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
