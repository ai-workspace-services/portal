import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@i18n/LanguageProvider", () => ({
  useLanguage: () => ({ language: "zh" }),
}));

import { XConnectReturnNoticeModal } from "./XConnectReturnNoticeModal";

describe("XConnectReturnNoticeModal", () => {
  it("renders nothing when closed", () => {
    render(<XConnectReturnNoticeModal open={false} onDismiss={vi.fn()} />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("dismisses on button click, Escape key, and backdrop click", () => {
    const onDismiss = vi.fn();
    render(<XConnectReturnNoticeModal open onDismiss={onDismiss} />);

    fireEvent.click(screen.getByRole("button", { name: "知道了" }));
    fireEvent.keyDown(window, { key: "Escape" });
    fireEvent.click(screen.getByRole("presentation"));

    expect(onDismiss).toHaveBeenCalledTimes(3);
  });

  it("does not dismiss when clicking inside the dialog card", () => {
    const onDismiss = vi.fn();
    render(<XConnectReturnNoticeModal open onDismiss={onDismiss} />);

    fireEvent.click(screen.getByRole("dialog"));
    expect(onDismiss).not.toHaveBeenCalled();
  });
});
