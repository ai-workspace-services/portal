import { render } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { headersMock } = vi.hoisted(() => ({
  headersMock: vi.fn(),
}));

vi.mock("next/headers", () => ({
  headers: headersMock,
}));

vi.mock("@/components/products/OpenPlatformSolutionView", () => ({
  default: () => <main>Open Platform solution</main>,
}));

import OpenPlatformPage, { generateMetadata } from "./page";

function mockHost(host: string) {
  headersMock.mockResolvedValue({
    get: (name: string) =>
      name.toLowerCase() === "host" ? host : null,
  });
}

describe("Open Platform solution route metadata", () => {
  beforeEach(() => {
    headersMock.mockReset();
  });

  it("uses host-aware canonical and bilingual hreflang alternates", async () => {
    mockHost("xworktech.com");
    const brandMeta = await generateMetadata();
    expect(brandMeta.alternates?.canonical).toBe(
      "https://xworktech.com/products/open-platform",
    );
    expect(brandMeta.alternates?.languages).toEqual({
      zh: "https://xworktech.com/products/open-platform",
      en: "https://xworktech.com/products/open-platform",
      "x-default": "https://xworktech.com/products/open-platform",
    });

    mockHost("www.svc.plus");
    const svcPlusMeta = await generateMetadata();
    expect(svcPlusMeta.alternates?.canonical).toBe(
      "https://www.svc.plus/products/open-platform",
    );

    const { container } = render(<OpenPlatformPage />);
    const ldJson = container.querySelector('script[type="application/ld+json"]');
    expect(ldJson).toBeTruthy();
    const parsed = JSON.parse(ldJson!.textContent!);
    expect(parsed["@type"]).toBe("BreadcrumbList");
    expect(parsed.itemListElement).toHaveLength(3);
  });
});
