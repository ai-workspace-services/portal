import { copyFile, mkdir, readdir, rm, stat, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const exportRoot = path.join(projectRoot, "static-dashboard", "out");
const targetRoot = path.join(projectRoot, "static-dashboard", "xconnect-out");
const routePath = "products/xconnect";
const routeRoot = path.join(exportRoot, routePath);
const pagePath = path.join(routeRoot, "index.html");

await stat(pagePath);
await rm(targetRoot, { recursive: true, force: true });
await mkdir(targetRoot, { recursive: true });

// Keep only the XConnect page's route payload. Other exported Portal pages,
// including panel/login/API documents, are deliberately absent from this site.
await copyTree(routeRoot, path.join(targetRoot, routePath));
await mkdir(path.join(targetRoot, "products"), { recursive: true });
// Pages serves a flat HTML file at the extensionless URL used by the VPS.
await copyFile(pagePath, path.join(targetRoot, `${routePath}.html`));
await copyIfPresent(path.join(exportRoot, "_headers"), path.join(targetRoot, "_headers"));

const html = await readFile(pagePath, "utf8");
const pending = new Set(extractHtmlReferences(html));
const copied = new Set();

while (pending.size > 0) {
  const reference = pending.values().next().value;
  pending.delete(reference);
  const source = resolveExportFile(reference);
  if (!source) {
    if (isStaticAssetReference(reference)) throw new Error(`Static asset escapes export root: ${reference}`);
    continue;
  }
  if (copied.has(source)) continue;

  let fileStat;
  try {
    fileStat = await stat(source);
  } catch {
    if (isStaticAssetReference(reference)) throw new Error(`Missing XConnect static asset: ${reference}`);
    continue;
  }
  if (!fileStat.isFile()) {
    if (isStaticAssetReference(reference)) throw new Error(`XConnect asset is not a file: ${reference}`);
    continue;
  }

  const relative = path.relative(exportRoot, source);
  const destination = path.join(targetRoot, relative);
  await mkdir(path.dirname(destination), { recursive: true });
  await copyFile(source, destination);
  copied.add(source);

  if (source.endsWith(".css")) {
    const css = await readFile(source, "utf8");
    for (const dependency of extractCssReferences(css, reference)) pending.add(dependency);
  }
}

const outputFiles = await listFiles(targetRoot);
const unexpectedPages = outputFiles.filter((file) =>
  /^(?:about|company|contact|login|panel|prices|products\/(?!xconnect(?:\/|$))|register|support|api)(?:\/|$)/.test(file),
);
if (unexpectedPages.length > 0) {
  throw new Error(`XConnect Pages artifact includes unrelated routes: ${unexpectedPages.join(", ")}`);
}

console.log(
  `Prepared XConnect Pages artifact: ${outputFiles.length} files (${formatBytes(await totalBytes(outputFiles))}) at static-dashboard/xconnect-out`,
);

function extractHtmlReferences(htmlText) {
  const references = new Set();
  const attributes = /\b(?:src|href|poster|imagesrc|content)="([^"]+)"/g;
  for (const match of htmlText.matchAll(attributes)) {
    const value = match[1];
    if (value.startsWith("/")) references.add(value);
  }
  const srcsets = /\bsrcset="([^"]+)"/g;
  for (const match of htmlText.matchAll(srcsets)) {
    for (const candidate of match[1].split(",")) {
      const value = candidate.trim().split(/\s+/, 1)[0];
      if (value.startsWith("/")) references.add(value);
    }
  }
  return references;
}

function extractCssReferences(css, stylesheetPath) {
  const references = new Set();
  const urls = /url\((?:["']?)([^)"']+)(?:["']?)\)/g;
  for (const match of css.matchAll(urls)) {
    const value = match[1].trim();
    if (value.startsWith("data:") || value.startsWith("http:") || value.startsWith("https:")) continue;
    references.add(resolveUrl(value, stylesheetPath));
  }
  const imports = /@import\s+(?:url\()?\s*["']([^"']+)["']\s*\)?/g;
  for (const match of css.matchAll(imports)) references.add(resolveUrl(match[1], stylesheetPath));
  return references;
}

function resolveUrl(value, basePath) {
  return new URL(value, `https://xconnect-pages.invalid${basePath}`).pathname;
}

function resolveExportFile(reference) {
  const pathname = decodeURIComponent(new URL(reference, "https://xconnect-pages.invalid").pathname);
  const absolute = path.resolve(exportRoot, `.${pathname}`);
  if (absolute !== exportRoot && !absolute.startsWith(`${exportRoot}${path.sep}`)) return undefined;
  return absolute;
}

function isStaticAssetReference(reference) {
  const pathname = new URL(reference, "https://xconnect-pages.invalid").pathname;
  return (
    pathname.startsWith("/_next/") ||
    pathname.startsWith("/marketing/") ||
    /\.(?:avif|css|gif|ico|jpe?g|js|map|png|svg|webp|woff2?)$/i.test(pathname)
  );
}

async function copyTree(source, destination) {
  await mkdir(destination, { recursive: true });
  for (const entry of await readdir(source, { withFileTypes: true })) {
    const from = path.join(source, entry.name);
    const to = path.join(destination, entry.name);
    if (entry.isDirectory()) {
      await copyTree(from, to);
    } else if (entry.isFile() && from !== pagePath) {
      await copyFile(from, to);
    }
  }
}

async function copyIfPresent(source, destination) {
  try {
    await stat(source);
  } catch {
    return;
  }
  await copyFile(source, destination);
}

async function listFiles(directory, prefix = "") {
  const files = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const relative = path.posix.join(prefix, entry.name);
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...(await listFiles(absolute, relative)));
    else if (entry.isFile()) files.push(relative);
  }
  return files;
}

async function totalBytes(files) {
  let total = 0;
  for (const file of files) total += (await stat(path.join(targetRoot, file))).size;
  return total;
}

function formatBytes(value) {
  return `${(value / 1024).toFixed(1)} KiB`;
}
