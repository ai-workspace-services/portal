import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const navState = vi.hoisted(() => ({
  pathname: "/",
  push: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => navState.pathname,
  useRouter: () => ({ push: navState.push, replace: vi.fn(), prefetch: vi.fn() }),
}));

import LanguageToggle from "@/components/LanguageToggle";
import { LanguageProvider, useLanguage, useLanguageStore } from "./LanguageProvider";

function LanguageReadout() {
  const { language } = useLanguage();
  return <span data-testid="lang">{language}</span>;
}

describe("LanguageProvider & LanguageToggle route-aware bilingual behavior", () => {
  beforeEach(() => {
    window.localStorage.clear();
    navState.pathname = "/";
    navState.push.mockReset();
    useLanguageStore.setState({ language: "zh" });
    document.documentElement.lang = "zh";
    window.history.replaceState({}, "", "/");
  });

  afterEach(() => {
    cleanup();
  });

  it("forces en on /en even when localStorage is zh and does not overwrite localStorage", () => {
    window.localStorage.setItem("cloudnative-suite.language", "zh");
    navState.pathname = "/en";

    render(
      <LanguageProvider>
        <LanguageReadout />
      </LanguageProvider>,
    );

    expect(screen.getByTestId("lang")).toHaveTextContent("en");
    expect(document.documentElement.lang).toBe("en");
    expect(window.localStorage.getItem("cloudnative-suite.language")).toBe("zh");
  });

  it("navigates from / to /en preserving query params when selecting English", () => {
    navState.pathname = "/";
    window.history.replaceState({}, "", "/?intent=xconnect&utm_source=test");

    render(
      <LanguageProvider>
        <LanguageToggle size="md" />
      </LanguageProvider>,
    );

    fireEvent.change(screen.getByLabelText("Language switcher"), {
      target: { value: "en" },
    });

    expect(navState.push).toHaveBeenCalledWith("/en?intent=xconnect&utm_source=test");
  });

  it("navigates from /en to / preserving query params when selecting Chinese", () => {
    navState.pathname = "/en";
    window.history.replaceState({}, "", "/en?intent=open-platform&utm_source=ads");

    render(
      <LanguageProvider>
        <LanguageToggle size="md" />
      </LanguageProvider>,
    );

    fireEvent.change(screen.getByLabelText("Language switcher"), {
      target: { value: "zh" },
    });

    expect(navState.push).toHaveBeenCalledWith("/?intent=open-platform&utm_source=ads");
  });
});
