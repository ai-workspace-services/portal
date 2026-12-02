import { describe, expect, it, vi } from "vitest";

vi.mock("@/components/products/OpenPlatformSolutionView", () => ({
  default: () => <main>Open Platform solution</main>,
}));

import OpenPlatformPage, { metadata } from "./page";

describe("Open Platform solution route metadata", () => {
  it("uses its canonical brand URL", () => {
    expect(metadata.alternates?.canonical).toBe(
      "https://xworktech.com/products/open-platform",
    );
    expect(OpenPlatformPage()).toBeTruthy();
  });
});
