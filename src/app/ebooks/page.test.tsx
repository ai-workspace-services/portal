import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/components/products/ProductSolutions", () => ({
  default: ({ language }: { language: string }) => (
    <section data-language={language}>Solutions collection</section>
  ),
}));
vi.mock("@server/contentLanguage", () => ({
  getContentLanguage: async () => "zh",
}));

import EbooksPage, { metadata } from "./page";

describe("/ebooks", () => {
  it("renders release-backed books and sourced solution groups with a brand canonical", async () => {
    render(await EbooksPage());
    expect(screen.getByRole("heading", { name: "电子书" })).toBeTruthy();
    expect(screen.getAllByRole("link", { name: "下载源码包" })).toHaveLength(9);
    expect(screen.getByText("Solutions collection")).toBeTruthy();
    expect(metadata.alternates?.canonical).toBe("https://xworktech.com/ebooks");
  });
});
