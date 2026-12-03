import { describe, expect, it } from "vitest";
import { filterDownloadProducts } from "./product-entry";
import type { DownloadCatalogProduct } from "./catalog";

const catalog = [
  { id: "xconnect-app" },
  { id: "xconnect-one" },
  { id: "xworkmate-app" },
  { id: "open-platform-solutions" },
] as DownloadCatalogProduct[];
describe("product download entry", () => {
  it("shows only the requested product for an ID or alias", () => {
    expect(
      filterDownloadProducts(catalog, "xconnect-app").map((entry) => entry.id),
    ).toEqual(["xconnect-app"]);
    expect(
      filterDownloadProducts(catalog, "xconnect").map((entry) => entry.id),
    ).toEqual(["xconnect-app"]);
    expect(
      filterDownloadProducts(catalog, "xworkmate").map((entry) => entry.id),
    ).toEqual(["xworkmate-app"]);
    expect(
      filterDownloadProducts(catalog, "xconnect-one").map((entry) => entry.id),
    ).toEqual(["xconnect-one"]);
  });
  it("keeps defaults for missing, invalid or repeated query values", () => {
    for (const value of [undefined, "unknown", ["xconnect", "xworkmate"]]) {
      expect(filterDownloadProducts(catalog, value)).toBe(catalog);
    }
  });
});
