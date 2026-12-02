import { execFile } from "node:child_process";
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
const repository = "https://github.com/ai-workspace-services/ebooks.git";
const sourceCommit = "922b8f22f19a140aa19eb5742ed70a6ee125123c";
const releaseTag = "v2026.11.03";
const releaseBase = `https://github.com/ai-workspace-services/ebooks/releases/download/${releaseTag}`;
const output = path.resolve("src/data/ebooks.json");

type Ebook = {
  slug: string;
  title: string;
  version: string;
  readme: string;
  download: string;
  sha256: string;
};

export async function buildEbookCatalog(sourceRoot: string, sumsText: string) {
  const checksums = new Map<string, string>();
  for (const line of sumsText.split(/\r?\n/)) {
    const match = line.trim().match(/^([a-f0-9]{64})\s+\*?(.+\.zip)$/i);
    if (match) checksums.set(match[2], match[1].toLowerCase());
  }

  const booksRoot = path.join(sourceRoot, "books");
  const slugs = (await readdir(booksRoot, { withFileTypes: true }))
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
  const books: Ebook[] = [];
  for (const slug of slugs) {
    const [versionRaw, readme] = await Promise.all([
      readFile(path.join(booksRoot, slug, "VERSION"), "utf8"),
      readFile(path.join(booksRoot, slug, "README.md"), "utf8"),
    ]);
    const version = versionRaw.trim();
    const title = readme.match(/^#\s+(.+)$/m)?.[1]?.trim();
    const asset = `${slug}-${version}.zip`;
    const sha256 = checksums.get(asset);
    if (!version || !title || !sha256) {
      throw new Error(
        `Release ${releaseTag} is missing valid metadata for ${slug}`,
      );
    }
    books.push({
      slug,
      title,
      version,
      readme: `https://github.com/ai-workspace-services/ebooks/blob/${sourceCommit}/books/${slug}/README.md`,
      download: `${releaseBase}/${asset}`,
      sha256,
    });
  }
  if (books.length === 0)
    throw new Error("Pinned ebooks source contains no books");
  return {
    schemaVersion: 1,
    source: {
      repository: "ai-workspace-services/ebooks",
      commit: sourceCommit,
      release: releaseTag,
    },
    release: { version: releaseTag },
    books,
  };
}

async function main() {
  const tempRoot = await mkdtemp(path.join(os.tmpdir(), "portal-ebooks-"));
  const clonePath = path.join(tempRoot, "source");
  try {
    await execFileAsync("git", ["init", "-q", clonePath]);
    await execFileAsync("git", [
      "-C",
      clonePath,
      "remote",
      "add",
      "origin",
      repository,
    ]);
    await execFileAsync("git", [
      "-C",
      clonePath,
      "fetch",
      "--depth=1",
      "origin",
      `refs/tags/${releaseTag}`,
    ]);
    await execFileAsync("git", [
      "-C",
      clonePath,
      "checkout",
      "--detach",
      "FETCH_HEAD",
    ]);
    const resolved = (
      await execFileAsync("git", ["-C", clonePath, "rev-parse", "HEAD"])
    ).stdout.trim();
    if (resolved !== sourceCommit)
      throw new Error("Pinned ebooks source commit did not resolve exactly");
    const response = await fetch(`${releaseBase}/SHA256SUMS`);
    if (!response.ok)
      throw new Error(
        `Cannot fetch ebook release checksums: HTTP ${response.status}`,
      );
    const catalog = await buildEbookCatalog(clonePath, await response.text());
    await writeFile(output, `${JSON.stringify(catalog, null, 2)}\n`);
    console.log(
      `Generated ${catalog.books.length} ebooks from ${sourceCommit} (${releaseTag})`,
    );
  } finally {
    await rm(tempRoot, { recursive: true, force: true });
  }
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(__filename)
) {
  main().catch((error: unknown) => {
    console.error("Unable to sync pinned ebook release", error);
    process.exitCode = 1;
  });
}
