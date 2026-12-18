import { cp, lstat, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

import { resolveIncrementalCacheTarget } from "./incremental-cache-target.mjs";
import { patchOpenNextMiddlewareForwardedHost } from "./open-next-forwarded-host.mjs";
import { buildBoundaryRoutes, resolveBoundaryForPath, routeUrlPath } from "./ssr-boundary-routes.mjs";
import { bffBoundaryForRoute } from "./ssr-bff-boundaries.mjs";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const appRoot = path.join(projectRoot, "src", "app");
const generatedRoot = path.join(projectRoot, ".edge-build");
const boundary = readBoundary(process.argv.slice(2));
const cloudflareConfigPath = process.env.CLOUDFLARE_BOUNDARY_CONFIG
  ? path.resolve(projectRoot, process.env.CLOUDFLARE_BOUNDARY_CONFIG)
  : path.join(projectRoot, "config", "cloudflare-boundaries.json");
const cloudflareConfig = normaliseCloudflareConfig(JSON.parse(await readFile(cloudflareConfigPath, "utf8")));
const deploymentEnvironment = process.env.PORTAL_DEPLOYMENT_ENV || "uat";
const environmentConfig = cloudflareConfig.environments?.[deploymentEnvironment];
const boundaryConfig = cloudflareConfig.boundaries?.[boundary];
if (!environmentConfig || !boundaryConfig) {
  throw new Error(`Cloudflare boundary config is missing environment=${deploymentEnvironment} boundary=${boundary}`);
}
// console_host was previously resolved and validated here, then discarded:
// nothing read it after this point, so every environment's build fell
// through to consoleNavigation.ts's hardcoded prod origin. A UAT build
// linked its own login/register/panel hrefs at https://console.svc.plus --
// the real PROD console -- so a UAT visitor following one left UAT
// entirely. Failing loudly here (rather than letting undefined flow into
// NEXT_PUBLIC_CONSOLE_HOST) keeps that class of bug from recurring under a
// different name.
if (!environmentConfig.console_host) {
  throw new Error(`Cloudflare boundary config is missing console_host for environment=${deploymentEnvironment}`);
}

// 页面归属只有一份真相：GitOps EdgeRoutingConfig 里的 route_suffixes，
// 也就是 frontend-router 实际分发用的那张表。以前这里另抄了一份目录前缀清单，
// 两边一旦漂移就会出现「router 把请求送到 A worker，可 A 的 build 里没这个页面」。
// 同一张表还会注入到客户端（见下面的 next.config），供 BoundaryLink 判断跨界。
const boundaryRoutes = buildBoundaryRoutes(cloudflareConfig.boundaries);
if (boundaryRoutes.length === 0) {
  throw new Error("Cloudflare boundary config declares no route_suffixes; cannot derive page ownership");
}

const boundaries = Object.fromEntries(
  Object.keys(cloudflareConfig.boundaries ?? {}).map((id) => [id, {
    workerName: cloudflareConfig.boundaries[id].worker_name,
    owns: (relativePath) => {
      // These are same-origin BFF handlers: they read or update Portal cookies
      // before calling Accounts. Bundle each in the auth/console Worker that
      // frontend-router selects, never the generic API origin.
      const bffBoundary = bffBoundaryForRoute(relativePath);
      if (bffBoundary) return id === bffBoundary;
      return !isApi(relativePath) && resolveBoundaryForPath(routeUrlPath(relativePath), boundaryRoutes) === id;
    },
  }]),
);

const definition = boundaries[boundary];
if (!definition) {
  throw new Error(`Unknown SSR boundary: ${boundary}. Expected one of ${Object.keys(boundaries).join(", ")}.`);
}

const boundaryRoot = path.join(generatedRoot, boundary);
await rm(boundaryRoot, { recursive: true, force: true });
await mkdir(path.join(boundaryRoot, "src", "app"), { recursive: true });

await writeFile(
  path.join(boundaryRoot, "package.json"),
  `${JSON.stringify({ private: true, type: "module" }, null, 2)}\n`,
);
await writeFile(path.join(boundaryRoot, "tsconfig.json"), `${JSON.stringify({
  extends: "../../tsconfig.json",
  compilerOptions: { baseUrl: "../.." },
  include: ["../../src", "../../types", "./**/*.ts", "./**/*.tsx"],
}, null, 2)}\n`);
await writeFile(
  path.join(boundaryRoot, "tailwind.config.js"),
  [
    'import baseConfig from "../../tailwind.config.js";',
    "",
    "export default {",
    "  ...baseConfig,",
    "};",
    "",
  ].join("\n"),
);
await writeFile(
  path.join(boundaryRoot, "postcss.config.mjs"),
  [
    "export default {",
    "  plugins: {",
    '    tailwindcss: { config: "./tailwind.config.js" },',
    "    autoprefixer: {},",
    "  },",
    "};",
    "",
  ].join("\n"),
);
await writeFile(
  path.join(boundaryRoot, "next.config.mjs"),
  [
    'import baseConfig from "../../next.config.mjs";',
    "",
    "export default {",
    "  ...baseConfig,",
    `  assetPrefix: process.env.NEXT_PUBLIC_STATIC_CDN_URL ? \`\${process.env.NEXT_PUBLIC_STATIC_CDN_URL.replace(/\\/$/, "")}/_edge/${boundary}\` : "/_edge/${boundary}",`,
    `  generateBuildId: async () => "${boundary}-${releaseId()}-cf-edge",`,
    "  serverExternalPackages: Array.from(new Set([",
    "    ...(baseConfig.serverExternalPackages ?? []),",
    '    "dd-trace",',
    '    "pdfjs-dist",',
    '    "react-pdf",',
    "  ])),",
    "  outputFileTracingExcludes: {",
    '    "*": [',
    '      "**/node_modules/dd-trace/**",',
    '      "**/node_modules/@datadog/**",',
    '      "**/node_modules/@opentelemetry/sdk-node/**",',
    '      "**/node_modules/@opentelemetry/sdk-trace-base/**",',
    '      "**/node_modules/@opentelemetry/sdk-trace-node/**",',
    '      "**/node_modules/@opentelemetry/exporter-trace-otlp-grpc/**",',
    '      "**/node_modules/@opentelemetry/exporter-trace-otlp-proto/**",',
    '      "**/node_modules/@opentelemetry/otlp-exporter-base/**",',
    '      "**/node_modules/@opentelemetry/otlp-transformer/**",',
    '      "**/node_modules/@opentelemetry/instrumentation-http/**",',
    '      "**/node_modules/@opentelemetry/instrumentation-undici/**",',
    '      "**/node_modules/@opentelemetry/resources/**",',
    '      "**/node_modules/pdfjs-dist/**",',
    '      "**/node_modules/react-pdf/**",',
    '      "**/node_modules/next/dist/compiled/@vercel/og/**",',
    "    ],",
    "  },",
    // 客户端要知道「我是哪个 boundary」和「哪个前缀归谁」，BoundaryLink 才能在
    // 跨界时退回原生 <a>。单体构建不写这两个变量，于是全站继续走 next/link。
    //
    // NEXT_PUBLIC_CONSOLE_HOST is this same per-environment fact for the
    // *target* of an <a> that crosses to the console boundary: which
    // console_host it should land on. Same reasoning applies -- a monolith
    // build gets none of these three and consoleNavigation.ts leaves such
    // hrefs untouched (same-origin, no cross-domain concept applies there).
    "  env: {",
    "    ...(baseConfig.env ?? {}),",
    `    NEXT_PUBLIC_SSR_BOUNDARY: ${JSON.stringify(boundary)},`,
    `    NEXT_PUBLIC_SSR_BOUNDARY_ROUTES: ${JSON.stringify(JSON.stringify(boundaryRoutes))},`,
    `    NEXT_PUBLIC_CONSOLE_HOST: ${JSON.stringify(environmentConfig.console_host)},`,
    `    NEXT_PUBLIC_RUNTIME_ENVIRONMENT: ${JSON.stringify(deploymentEnvironment)},`,
    `    RUNTIME_ENV: ${JSON.stringify(deploymentEnvironment)},`,
    "  },",
    "};",
    "",
  ].join("\n"),
);
// One source of truth for the cache overrides: the boundary reuses the repo
// level config instead of shipping a second, silently diverging copy.
await writeFile(
  path.join(boundaryRoot, "open-next.config.ts"),
  [
    'export { default } from "../../open-next.config";',
    "",
  ].join("\n"),
);
if (boundary === "console") {
  await writeFile(path.join(boundaryRoot, "src", "middleware.ts"), [
    'import type { NextRequest } from "next/server";',
    'import { NextResponse } from "next/server";',
    'import { SESSION_COOKIE_NAME } from "../../../src/lib/authGateway";',
    "",
    "export function middleware(request: NextRequest) {",
    '  const { pathname } = request.nextUrl;',
    '  if (pathname !== "/panel" && !pathname.startsWith("/panel/") && pathname !== "/referrals" && !pathname.startsWith("/referrals/")) return undefined;',
    '  if (request.cookies.get(SESSION_COOKIE_NAME)?.value?.trim()) return undefined;',
    '  const loginUrl = new URL("/login", request.url);',
    '  const redirect = `${pathname}${request.nextUrl.search}`;',
    '  if (redirect !== "/login") loginUrl.searchParams.set("redirect", redirect);',
    '  return NextResponse.redirect(loginUrl);',
    "}",
    "",
    "export const config = {",
    '  matcher: ["/panel/:path*", "/referrals/:path*"],',
    "};",
    "",
  ].join("\n"));
}
await writeFile(path.join(boundaryRoot, "instrumentation.ts"), [
  "// CF Worker boundaries disable Node-only dd-trace / OpenTelemetry instrumentation.",
  "export async function register() {}",
  "",
].join("\n"));
await writeFile(
  path.join(boundaryRoot, "wrangler.jsonc"),
  `${JSON.stringify({
    "$schema": "../../node_modules/wrangler/config-schema.json",
    name: definition.workerName,
    main: ".open-next/worker.js",
    compatibility_date: "2026-08-17",
    compatibility_flags: ["nodejs_compat", "global_fetch_strictly_public"],
    assets: { directory: ".open-next/assets", binding: "ASSETS" },
    services: [{ binding: "WORKER_SELF_REFERENCE", service: definition.workerName }],
    images: { binding: "IMAGES" },
    ...incrementalCacheBinding(),
    vars: {
      // The Worker process does not inherit the build shell's RUNTIME_ENV.
      // Inject the selected deployment environment so server-only API routes
      // resolve the matching Accounts endpoint at request time.
      RUNTIME_ENV: deploymentEnvironment,
      CONTENT_LANGUAGE_MODE: process.env.CONTENT_LANGUAGE_MODE || "static",
      DD_TRACE_ENABLED: "false",
      OTEL_SDK_DISABLED: "true",
      TRACING_PROVIDER: "none",
      PORTAL_RELEASE_VARIANT: "cf-edge",
      PORTAL_RELEASE_TAG: `${releaseId()}-cf-edge`,
      ...(process.env.CONTENT_REVALIDATE_SECONDS
        ? { CONTENT_REVALIDATE_SECONDS: process.env.CONTENT_REVALIDATE_SECONDS }
        : {}),
    },
  }, null, 2)}\n`,
);

const entries = await findRouteEntries(appRoot);
const selectedPages = entries.filter((entry) => entry.kind === "page" && definition.owns(entry.relativePath));
const selectedRouteHandlers = entries.filter((entry) => entry.kind === "route" && definition.owns(entry.relativePath));
if (selectedPages.length === 0) {
  throw new Error(`SSR boundary ${boundary} selected no pages`);
}

const selected = new Set(["layout.tsx", "not-found.tsx"]);
for (const page of selectedPages) {
  selected.add(page.relativePath);
  for (const ancestor of parentPaths(page.relativePath)) {
    for (const layoutName of ["layout.tsx", "loading.tsx", "error.tsx", "template.tsx"]) {
      const candidate = ancestor ? `${ancestor}/${layoutName}` : layoutName;
      if (entries.some((entry) => entry.relativePath === candidate)) selected.add(candidate);
    }
  }
}
for (const routeHandler of selectedRouteHandlers) {
  selected.add(routeHandler.relativePath);
}
if (boundary === "public") {
  for (const entry of entries) {
    if (entry.relativePath === "sitemap.ts" || entry.relativePath === "robots.ts") selected.add(entry.relativePath);
  }
}

for (const relativePath of selected) {
  const source = path.join(appRoot, relativePath);
  try {
    const sourceStats = await lstat(source);
    if (!sourceStats.isFile()) continue;
  } catch {
    continue;
  }
  const target = path.join(boundaryRoot, "src", "app", relativePath);
  await mkdir(path.dirname(target), { recursive: true });
  if (relativePath.endsWith("/route.ts") || relativePath === "route.ts") {
    await cp(source, target);
    continue;
  }
  if (relativePath === "layout.tsx") {
    const appProvidersImport = relativeImport(target, path.join(appRoot, "AppProviders.tsx"));
    const layoutSource = (await readFile(source, "utf8"))
      .replace("import './globals.css'", "import './globals.compiled.css'")
      .replace("from './AppProviders'", `from ${JSON.stringify(appProvidersImport)}`);
    await writeFile(target, layoutSource);
    await cp(path.join(appRoot, "globals.css"), path.join(path.dirname(target), "globals.css"));
    await cp(path.join(appRoot, "xds.css"), path.join(path.dirname(target), "xds.css"));
    continue;
  }
  const importPath = relativeImport(target, source);
  await writeFile(target, `export { default } from ${JSON.stringify(importPath)};\nexport * from ${JSON.stringify(importPath)};\n`);
}

await run(
  "yarn",
  [
    "exec",
    "tailwindcss",
    "--config",
    path.join(projectRoot, "tailwind.config.js"),
    "--input",
    path.join(boundaryRoot, "src", "app", "globals.css"),
    "--output",
    path.join(boundaryRoot, "src", "app", "globals.compiled.css"),
    "--minify",
  ],
  projectRoot,
);
await copyPublicAssets(path.join(projectRoot, "public"), path.join(boundaryRoot, "public"));
await run("yarn", ["exec", "next", "build", boundaryRoot], projectRoot);
await run("node", [path.join(projectRoot, "scripts", "prepare-open-next-build.mjs")], boundaryRoot);
await run(
  process.execPath,
  [
    path.join(projectRoot, "node_modules", "@opennextjs", "cloudflare", "dist", "cli", "index.js"),
    "build",
    "--skipNextBuild",
    "--config",
    "wrangler.jsonc",
  ],
  boundaryRoot,
);
await patchOpenNextMiddlewareForwardedHost(
  path.join(boundaryRoot, ".open-next", "middleware", "handler.mjs"),
);
await namespaceStaticAssets(boundaryRoot, boundary);

console.log(`Built SSR boundary ${boundary}: ${selectedPages.length} page entries, ${selectedRouteHandlers.length} route handlers`);

function readBoundary(args) {
  const index = args.indexOf("--boundary");
  return index >= 0 ? args[index + 1] : "";
}

// Binding for whichever incremental cache open-next.config.ts selected. Both
// read the same resolver so the override and the binding cannot drift apart.
function incrementalCacheBinding() {
  const target = resolveIncrementalCacheTarget();
  switch (target.store) {
    case "kv":
      return { kv_namespaces: [{ binding: "NEXT_INC_CACHE_KV", id: target.kvId }] };
    case "r2":
      return { r2_buckets: [{ binding: "NEXT_INC_CACHE_R2_BUCKET", bucket_name: target.bucket }] };
    default:
      return {};
  }
}

function normaliseCloudflareConfig(config) {
  if (config.kind !== "EdgeRoutingConfig") return config;
  const spec = config.spec ?? {};
  const cloudflare = spec.cloudflare ?? {};
  const serverless = spec.serverless ?? {};
  const environment = config.metadata?.environment ?? process.env.CLOUDFLARE_ENV ?? "uat";
  const boundaries = Object.fromEntries((serverless.ssr ?? []).map((item) => [item.id, {
    worker_name: item.worker_name,
    route_suffixes: item.route_suffixes,
  }]));
  const rawConsoleHost = serverless.console_host;
  const consoleHost =
    rawConsoleHost?.toLowerCase() === "console-serverless-prod.svc.plus"
      ? "console.svc.plus"
      : rawConsoleHost;
  return {
    environments: {
      [environment]: {
        console_host: consoleHost,
        zone_name: cloudflare.zone_name,
      },
    },
    boundaries,
  };
}

function releaseId() {
  return (process.env.GITHUB_SHA || process.env.SOURCE_VERSION || "local").slice(0, 16);
}

function isApi(relativePath) {
  return relativePath === "api" || relativePath.startsWith("api/");
}

function parentPaths(relativePath) {
  const parentPaths = [];
  const segments = relativePath.split("/").slice(0, -1);
  for (let index = 0; index <= segments.length; index += 1) {
    parentPaths.push(segments.slice(0, index).join("/"));
  }
  return parentPaths;
}

async function findRouteEntries(directory, prefix = "") {
  const entries = [];
  for (const directoryEntry of await readdir(directory, { withFileTypes: true })) {
    const relativePath = prefix ? `${prefix}/${directoryEntry.name}` : directoryEntry.name;
    const absolutePath = path.join(directory, directoryEntry.name);
    if (directoryEntry.isDirectory()) {
      entries.push(...await findRouteEntries(absolutePath, relativePath));
      continue;
    }
    if (!directoryEntry.isFile()) continue;
    const kind = directoryEntry.name === "page.tsx" ? "page" : directoryEntry.name === "route.ts" ? "route" : "entry";
    entries.push({ relativePath, kind });
  }
  return entries;
}

async function copyPublicAssets(source, target) {
  await cp(source, target, { recursive: true, dereference: true });
}

async function namespaceStaticAssets(buildRoot, name) {
  const assetsRoot = path.join(buildRoot, ".open-next", "assets");
  const nextAssets = path.join(assetsRoot, "_next");
  const namespacedNextAssets = path.join(assetsRoot, "_edge", name, "_next");
  await mkdir(path.dirname(namespacedNextAssets), { recursive: true });
  await cp(nextAssets, namespacedNextAssets, { recursive: true, dereference: true });
}

function relativeImport(fromFile, toFile) {
  const source = path.relative(path.dirname(fromFile), toFile).replaceAll(path.sep, "/");
  return source.startsWith(".") ? source.replace(/\.(tsx|ts)$/, "") : `./${source.replace(/\.(tsx|ts)$/, "")}`;
}

function run(command, args, cwd) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd, stdio: "inherit", env: process.env });
    child.once("error", reject);
    child.once("exit", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${command} ${args.join(" ")} exited with code ${code}`));
    });
  });
}
