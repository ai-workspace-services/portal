import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import RegistrationCompletePage from "./page";

vi.mock("@i18n/LanguageProvider", () => ({
  useLanguage: () => ({ language: "en" }),
}));

it("shows how to return to the app with no links or buttons", () => {
  render(<RegistrationCompletePage />);
  expect(
    screen.getByRole("heading", { name: "Return to XConnect" }),
  ).toBeInTheDocument();
  expect(
    screen.getByText("Go back to the XConnect app and sign in."),
  ).toBeInTheDocument();
  expect(screen.queryByRole("link")).toBeNull();
  expect(screen.queryByRole("button")).toBeNull();
});
