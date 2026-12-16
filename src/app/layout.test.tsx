import { beforeEach, describe, expect, it, vi } from "vitest";

const { headersMock } = vi.hoisted(() => ({
  headersMock: vi.fn(),
}));

vi.mock("next/headers", () => ({
  headers: headersMock,
}));

vi.mock("./AppProviders", () => ({
  AppProviders: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock("@/components/analytics/SiteAnalytics", () => ({
  SiteAnalyticsScripts: () => null,
  SiteAnalyticsBody: () => null,
}));

vi.mock("@/server/consoleIntegrations", () => ({
  getConsoleIntegrationDefaults: () => ({}),
}));

import RootLayout, { generateMetadata } from "./layout";

function mockHeaders(values: Record<string, string>) {
  const normalized = Object.fromEntries(
    Object.entries(values).map(([key, value]) => [key.toLowerCase(), value]),
  );
  headersMock.mockResolvedValue({
    get: (name: string) => normalized[name.toLowerCase()] ?? null,
  });
}

describe("RootLayout dynamic html lang", () => {
  beforeEach(() => {
    headersMock.mockReset();
  });

  it("defaults html lang to zh and keeps suppressHydrationWarning", async () => {
    mockHeaders({ host: "xworktech.com" });
    const element = await RootLayout({ children: <div>child</div> });
    expect(element.type).toBe("html");
    expect(element.props.lang).toBe("zh");
    expect(element.props.suppressHydrationWarning).toBe(true);

    const meta = await generateMetadata();
    expect(meta.openGraph?.locale).toBe("zh_CN");
  });

  it("resolves html lang=en from cookie, x-language, and accept-language", async () => {
    mockHeaders({
      host: "xworktech.com",
      cookie: "cloudnative-suite.language=en",
    });
    const fromCookie = await RootLayout({ children: <div>child</div> });
    expect(fromCookie.props.lang).toBe("en");

    mockHeaders({ host: "xconnect.svc.plus", "x-language": "en" });
    const fromHeader = await RootLayout({ children: <div>child</div> });
    expect(fromHeader.props.lang).toBe("en");

    mockHeaders({
      host: "www.svc.plus",
      "accept-language": "en-US,en;q=0.9,zh-CN;q=0.8",
    });
    const fromAccept = await RootLayout({ children: <div>child</div> });
    expect(fromAccept.props.lang).toBe("en");

    const meta = await generateMetadata();
    expect(meta.openGraph?.locale).toBe("en_US");
  });
});
