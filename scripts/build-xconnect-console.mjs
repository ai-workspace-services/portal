import { cp, mkdir, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import yaml from "js-yaml";

const repositoryRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sourceApp = path.join(repositoryRoot, "src", "app");
const buildRoot = path.join(repositoryRoot, ".xconnect-console-build");
const profileName = readProfileName(process.argv.slice(2));
if (profileName !== "xconnect") throw new Error(`Unsupported PORTAL_BUILD_PROFILE=${profileName}; expected xconnect`);
const featureFlags = yaml.load(await readFile(path.join(repositoryRoot, "config", "feature_flags.yaml"), "utf8"));
const profile = featureFlags?.build_profiles?.[profileName];
if (!profile) throw new Error(`config/feature_flags.yaml has no build_profiles.${profileName} allowlist`);
const entries = await findEntries(sourceApp);
const declared = [
  ...profile.pages.map((sourcePath) => ["page", sourcePath]),
  ...profile.route_handlers.map((sourcePath) => ["route", sourcePath]),
];

for (const [kind, sourcePath] of declared) {
  if (!entries.some((entry) => entry.kind === kind && entry.sourcePath === sourcePath)) {
    throw new Error(`XConnect profile ${kind} does not exist: ${sourcePath}`);
  }
}

await rm(buildRoot, { recursive: true, force: true });
const appRoot = path.join(buildRoot, "src", "app");
await mkdir(appRoot, { recursive: true });
await writeFile(path.join(buildRoot, "package.json"), `${JSON.stringify({ private: true, type: "module" }, null, 2)}\n`);

const selected = new Set(["layout.tsx", "not-found.tsx"]);
for (const [kind, sourcePath] of declared) {
  selected.add(sourcePath);
  if (kind === "page") {
    for (const ancestor of parentPaths(sourcePath)) {
      for (const name of ["layout.tsx", "loading.tsx", "error.tsx", "template.tsx"]) {
        const candidate = ancestor ? `${ancestor}/${name}` : name;
        if (entries.some((entry) => entry.sourcePath === candidate)) selected.add(candidate);
      }
    }
  }
}

for (const sourcePath of selected) {
  const source = path.join(sourceApp, sourcePath);
  try {
    if (!(await stat(source)).isFile()) continue;
  } catch {
    continue;
  }
  const target = path.join(appRoot, routeDestination(sourcePath));
  await mkdir(path.dirname(target), { recursive: true });
  if (sourcePath === "layout.tsx") {
    const appProvidersImport = relativeImport(target, path.join(sourceApp, "AppProviders.tsx"));
    const layout = (await readFile(source, "utf8"))
      .replace("import './globals.css'", "import './globals.compiled.css'")
      .replace("from './AppProviders'", `from ${JSON.stringify(appProvidersImport)}`);
    await writeFile(target, layout);
    await cp(path.join(sourceApp, "globals.css"), path.join(appRoot, "globals.css"));
    await cp(path.join(sourceApp, "xds.css"), path.join(appRoot, "xds.css"));
    continue;
  }
  const importPath = JSON.stringify(relativeImport(target, source));
  const exports = sourcePath.endsWith("/route.ts")
    ? `export * from ${importPath};\n`
    : `export { default } from ${importPath};\nexport * from ${importPath};\n`;
  await writeFile(target, exports);
}

await writeFile(path.join(buildRoot, "middleware.ts"), [
  'import type { NextRequest } from "next/server";',
  'import { NextResponse } from "next/server";',
  'import { SESSION_COOKIE_NAME } from "../src/lib/authGateway";',
  "",
  "export function middleware(request: NextRequest) {",
  '  if (request.nextUrl.pathname !== "/panel" && !request.nextUrl.pathname.startsWith("/panel/")) return undefined;',
  '  if (request.cookies.get(SESSION_COOKIE_NAME)?.value?.trim()) return undefined;',
  '  const login = new URL("/login", request.url);',
  '  login.searchParams.set("redirect", `${request.nextUrl.pathname}${request.nextUrl.search}`);',
  "  return NextResponse.redirect(login);",
  "}",
  "",
  'export const config = { matcher: ["/panel/:path*"] };',
  "",
].join("\n"));
await writeFile(path.join(buildRoot, "instrumentation.ts"), "export async function register() {}\n");

await writeFile(path.join(buildRoot, "tsconfig.json"), `${JSON.stringify({
  extends: "../tsconfig.json",
  compilerOptions: { baseUrl: ".." },
  include: ["../src", "../types", "./**/*.ts", "./**/*.tsx"],
}, null, 2)}\n`);
await writeFile(path.join(buildRoot, "tailwind.config.js"), [
  'import baseConfig from "../tailwind.config.js";',
  "",
  "export default { ...baseConfig, content: [",
  '  "../src/app/products/xconnect/**/*.{js,ts,jsx,tsx,mdx}",',
  '  "../src/app/(auth)/**/*.{js,ts,jsx,tsx,mdx}",',
  '  "../src/app/panel/**/*.{js,ts,jsx,tsx,mdx}",',
  '  "../src/modules/extensions/builtin/user-center/**/*.{js,ts,jsx,tsx,mdx}",',
  '  "../src/components/**/*.{js,ts,jsx,tsx,mdx}",',
  '  "../src/lib/**/*.{js,ts,jsx,tsx,mdx}",',
  '  "./src/app/**/*.{js,ts,jsx,tsx,mdx}",',
  "] };",
  "",
].join("\n"));
await writeFile(path.join(buildRoot, "postcss.config.mjs"), [
  "export default {",
  "  plugins: {",
  '    tailwindcss: { config: "./tailwind.config.js" },',
  "    autoprefixer: {},",
  "  },",
  "};",
  "",
].join("\n"));
await writeFile(path.join(buildRoot, "next.config.mjs"), [
  'import baseConfig from "../next.config.mjs";',
  'import path from "node:path";',
  'import { fileURLToPath } from "node:url";',
  "",
  "const repositoryRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');",
  "export default { ...baseConfig, outputFileTracingRoot: repositoryRoot, generateBuildId: async () => `xconnect-console-${(process.env.GITHUB_SHA || process.env.SOURCE_VERSION || 'local').slice(0, 16)}` };",
  "",
].join("\n"));

for (const assetPath of profile.public_assets) {
  const source = path.join(repositoryRoot, "public", assetPath);
  const target = path.join(buildRoot, "public", assetPath);
  await mkdir(path.dirname(target), { recursive: true });
  await cp(source, target, { recursive: true, dereference: true });
}

await run("bash", ["scripts/prebuild.sh"], repositoryRoot, {
  ...process.env,
  SKIP_CONTENTLAYER: "true",
  CONTENT_LANGUAGE_MODE: "static",
});
await run("yarn", ["exec", "tailwindcss", "--config", path.join(buildRoot, "tailwind.config.js"), "--input", path.join(appRoot, "globals.css"), "--output", path.join(appRoot, "globals.compiled.css"), "--minify"], repositoryRoot);
await run("yarn", ["exec", "next", "build", buildRoot], repositoryRoot, {
  ...process.env,
  CONTENT_LANGUAGE_MODE: "static",
});

console.log(`Built ${profile.name}: ${profile.pages.length} pages, ${profile.route_handlers.length} API handlers, ${selected.size} generated app files`);

async function findEntries(directory, prefix = "") {
  const found = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const sourcePath = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) found.push(...await findEntries(path.join(directory, entry.name), sourcePath));
    else if (entry.isFile()) found.push({ sourcePath, kind: entry.name === "page.tsx" ? "page" : entry.name === "route.ts" ? "route" : "entry" });
  }
  return found;
}

function parentPaths(sourcePath) {
  const segments = sourcePath.split("/").slice(0, -1);
  return Array.from({ length: segments.length + 1 }, (_, index) => segments.slice(0, index).join("/"));
}

function routeDestination(sourcePath) {
  return sourcePath === "products/xconnect/page.tsx" ? "page.tsx" : sourcePath;
}

function relativeImport(fromFile, toFile) {
  const importPath = path.relative(path.dirname(fromFile), toFile).replaceAll(path.sep, "/").replace(/\.(tsx|ts)$/, "");
  return importPath.startsWith(".") ? importPath : `./${importPath}`;
}

function run(command, args, cwd, env = process.env) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd, stdio: "inherit", env });
    child.once("error", reject);
    child.once("exit", (code) => code === 0 ? resolve() : reject(new Error(`${command} ${args.join(" ")} exited with code ${code}`)));
  });
}

function readProfileName(args) {
  const index = args.indexOf("--profile");
  return index >= 0 ? args[index + 1] : process.env.PORTAL_BUILD_PROFILE;
}
