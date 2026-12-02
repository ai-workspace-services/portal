import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { getDocCollections } = vi.hoisted(() => ({
  getDocCollections: vi.fn(),
}));
vi.mock("@/components/public/PublicPageShell", () => ({
  PublicPageIntro: ({
    title,
    subtitle,
  }: {
    title: string;
    subtitle?: string;
  }) => (
    <header>
      <h1>{title}</h1>
      <p>{subtitle}</p>
    </header>
  ),
}));
vi.mock("@server/contentLanguage", () => ({
  getContentLanguage: async () => "zh",
}));
vi.mock("@/app/docs/resources.server", () => ({ getDocCollections }));

import DocsHomePage, { metadata } from "@/app/docs/page";

describe("/docs hub", () => {
  beforeEach(() => getDocCollections.mockReset());

  it("presents the three canonical destinations and canonicalizes on xworktech.com", async () => {
    getDocCollections.mockResolvedValue([{ slug: "reference" }]);
    render(await DocsHomePage());

    expect(screen.getByRole("heading", { name: "文档中心" })).toBeTruthy();
    expect(
      screen.getByRole("link", { name: /产品文档/ }).getAttribute("href"),
    ).toBe("/docs/reference");
    expect(
      screen.getByRole("link", { name: /电子书/ }).getAttribute("href"),
    ).toBe("/ebooks");
    expect(
      screen.getByRole("link", { name: /解决方案合集/ }).getAttribute("href"),
    ).toBe("/products/open-platform");
    expect(metadata.alternates?.canonical).toBe("https://xworktech.com/docs");
  });
});
