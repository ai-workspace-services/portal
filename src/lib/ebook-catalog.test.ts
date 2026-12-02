import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { buildEbookCatalog } from "../../scripts/sync-ebooks";

const tempRoots: string[] = [];
async function fixture() {
  const root = await mkdtemp(path.join(os.tmpdir(), "ebooks-catalog-test-"));
  tempRoots.push(root);
  await mkdir(path.join(root, "books", "sample"), { recursive: true });
  await writeFile(path.join(root, "books", "sample", "VERSION"), "v1.2\n");
  await writeFile(
    path.join(root, "books", "sample", "README.md"),
    "# Sample book\n",
  );
  return root;
}

afterEach(async () => {
  await Promise.all(
    tempRoots
      .splice(0)
      .map((root) => rm(root, { recursive: true, force: true })),
  );
});

describe("pinned ebook release catalog", () => {
  it("includes only books that have matching versioned release assets and checksums", async () => {
    const root = await fixture();
    const catalog = await buildEbookCatalog(
      root,
      `${"a".repeat(64)}  sample-v1.2.zip\n`,
    );
    expect(catalog.source.commit).toBe(
      "922b8f22f19a140aa19eb5742ed70a6ee125123c",
    );
    expect(catalog.release.version).toBe("v2026.11.03");
    expect(catalog.books).toEqual([
      expect.objectContaining({
        slug: "sample",
        title: "Sample book",
        version: "v1.2",
        download: expect.stringContaining("/sample-v1.2.zip"),
        sha256: "a".repeat(64),
      }),
    ]);
  });

  it("fails closed when a pinned release lacks a book asset checksum", async () => {
    const root = await fixture();
    await expect(buildEbookCatalog(root, "")).rejects.toThrow(
      /missing valid metadata/,
    );
  });
});
