import { describe, expect, it } from "vitest";

import type { DocCollectionPayload } from "./docsServiceClient";
import { docCatalogEntries, publicSlugPath } from "./public-sitemap";

describe("public sitemap", () => {
  it("includes nested documentation routes with only valid source dates", () => {
    const entries = docCatalogEntries("https://xworktech.com", [
      {
        slug: "xworkmate",
        versions: [
          { slug: "guide/中文", updatedAt: "invalid" },
          { slug: "guide/start", updatedAt: "2026-10-06" },
        ],
      } as DocCollectionPayload,
    ]);

    expect(entries[0].url).toBe(
      "https://xworktech.com/docs/xworkmate/guide/%E4%B8%AD%E6%96%87",
    );
    expect(entries[0].lastModified).toBeUndefined();
    expect(entries[1].url).toBe(
      "https://xworktech.com/docs/xworkmate/guide/start",
    );
    expect(entries[1].lastModified).toEqual(new Date("2026-10-06"));
    expect(() => publicSlugPath("../panel")).toThrow();
  });
});
