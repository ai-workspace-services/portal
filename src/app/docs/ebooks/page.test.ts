import { describe, expect, it, vi } from "vitest";

const { permanentRedirect } = vi.hoisted(() => ({
  permanentRedirect: vi.fn((href: string): never => {
    throw new Error(`redirect:${href}`);
  }),
}));
vi.mock("next/navigation", () => ({ permanentRedirect }));

import LegacyEbooksPage from "./page";

describe("legacy ebook route", () => {
  it("permanently redirects to the canonical /ebooks route", () => {
    expect(() => LegacyEbooksPage()).toThrow("redirect:/ebooks");
    expect(permanentRedirect).toHaveBeenCalledWith("/ebooks");
  });
});
