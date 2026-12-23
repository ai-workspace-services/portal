#!/usr/bin/env node
/**
 * Dynamic Route, SSR & Backend API Discovery Tool (`Core API v1` Convergence).
 *
 * Scans:
 *   1. `portal` (Next.js pages, API/protocol route handlers, middleware,
 *      cloudflare-boundaries.json, ssr-boundary-routes, ssr-bff-boundaries,
 *      builtinExtensions + capabilities.generated.ts, feature_flags.yaml)
 *   2. `accounts` (Go Gin route groups, guards, auth middleware)
 *   3. `billing-service` (Go net/http ServeMux routes)
 *   4. `content-service` (Go net/http ServeMux public & /api/v1 routes)
 *   5. `frontend-router` (Cloudflare Worker edge dispatch & static sections)
 *   6. `observability` (Grafana plugin xconnect-user-diagnostics-app)
 *   7. `gitops` (EdgeRoutingConfig runtime-topology.yaml & Grafana dashboards)
 *
 * Zero external runtime npm dependencies (pure Node.js ESM).
 */

import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  buildBoundaryRoutes,
  resolveBoundaryForPath,
  routeUrlPath,
} from "./ssr-boundary-routes.mjs";
import { bffBoundaryForRoute } from "./ssr-bff-boundaries.mjs";

export const SCHEMA_VERSION = "1.0.0";

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_PORTAL_DIR = path.resolve(SCRIPT_DIR, "..");

const REPO_ORDER = [
  "portal",
  "accounts",
  "billing-service",
  "content-service",
  "frontend-router",
  "observability",
  "gitops",
];

// ---------------------------------------------------------------------------
// Source Reader (working_tree or strictly read-only git_ref)
// ---------------------------------------------------------------------------

function walkDirectory(rootDir, currentDir = rootDir, out = []) {
  for (const entry of readdirSync(currentDir, { withFileTypes: true })) {
    if (
      entry.name === ".git" ||
      entry.name === "node_modules" ||
      entry.name === ".next" ||
      entry.name === "dist" ||
      entry.name === "out"
    ) {
      continue;
    }
    const full = path.join(currentDir, entry.name);
    if (entry.isDirectory()) {
      walkDirectory(rootDir, full, out);
    } else if (entry.isFile()) {
      out.push(path.relative(rootDir, full).split(path.sep).join("/"));
    }
  }
  return out;
}

function tryGitOutput(dir, args) {
  try {
    return execFileSync("git", ["-C", dir, ...args], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
      maxBuffer: 64 * 1024 * 1024,
    }).trim();
  } catch {
    return null;
  }
}

export function createSourceReader(repoName, dir, gitRef = null) {
  if (!dir || !existsSync(dir)) {
    return {
      repo: repoName,
      available: false,
      reason: dir ? "directory_not_found" : "not_configured",
      refInfo: null,
      listFiles: () => [],
      hasFile: () => false,
      readFile: () => null,
    };
  }

  let stat;
  try {
    stat = statSync(dir);
  } catch {
    stat = null;
  }
  if (!stat?.isDirectory()) {
    return {
      repo: repoName,
      available: false,
      reason: "not_a_directory",
      refInfo: null,
      listFiles: () => [],
      hasFile: () => false,
      readFile: () => null,
    };
  }

  if (gitRef) {
    const commit = tryGitOutput(dir, ["rev-parse", "--verify", gitRef]);
    if (!commit) {
      return {
        repo: repoName,
        available: false,
        reason: `git_ref_not_found:${gitRef}`,
        refInfo: null,
        listFiles: () => [],
        hasFile: () => false,
        readFile: () => null,
      };
    }
    const treeRaw = tryGitOutput(dir, ["ls-tree", "-r", "--name-only", gitRef]);
    const files = treeRaw ? treeRaw.split("\n").filter(Boolean) : [];
    const fileSet = new Set(files);
    return {
      repo: repoName,
      available: true,
      dir,
      refInfo: {
        ref: gitRef,
        commit,
        sourceType: "git_ref",
      },
      listFiles: (prefix = "") =>
        prefix ? files.filter((f) => f.startsWith(prefix)) : files,
      hasFile: (relPath) => fileSet.has(relPath),
      readFile: (relPath) => {
        if (!fileSet.has(relPath)) return null;
        try {
          return execFileSync("git", ["-C", dir, "show", `${gitRef}:${relPath}`], {
            encoding: "utf8",
            stdio: ["ignore", "pipe", "pipe"],
            maxBuffer: 64 * 1024 * 1024,
          });
        } catch {
          return null;
        }
      },
    };
  }

  const branch = tryGitOutput(dir, ["rev-parse", "--abbrev-ref", "HEAD"]);
  const commit = tryGitOutput(dir, ["rev-parse", "HEAD"]);
  const files = walkDirectory(dir).sort();
  const fileSet = new Set(files);
  return {
    repo: repoName,
    available: true,
    dir,
    refInfo: {
      ref: branch || "working_tree",
      commit: commit || "unknown",
      sourceType: "working_tree",
    },
    listFiles: (prefix = "") =>
      prefix ? files.filter((f) => f.startsWith(prefix)) : files,
    hasFile: (relPath) => fileSet.has(relPath),
    readFile: (relPath) => {
      if (!fileSet.has(relPath)) return null;
      try {
        return readFileSync(path.join(dir, relPath), "utf8");
      } catch {
        return null;
      }
    },
  };
}

function isMainRef(refInfo) {
  if (!refInfo) return false;
  return (
    refInfo.ref === "main" ||
    refInfo.ref === "origin/main" ||
    refInfo.ref === "refs/remotes/origin/main" ||
    refInfo.ref === "refs/heads/main"
  );
}

// ---------------------------------------------------------------------------
// Generic Text / Balanced Delimiter / YAML Helpers (Zero External Deps)
// ---------------------------------------------------------------------------

function lineNumberAt(text, index) {
  let line = 1;
  for (let i = 0; i < index && i < text.length; i++) {
    if (text.charCodeAt(i) === 10) line++;
  }
  return line;
}

function normalizeUrlPath(raw) {
  if (!raw) return "/";
  let p = raw.trim().replace(/\/+/g, "/");
  if (!p.startsWith("/")) p = `/${p}`;
  if (p.length > 1 && p.endsWith("/")) p = p.slice(0, -1);
  return p;
}

function joinUrlPaths(prefix, sub) {
  const cleanPrefix =
    !prefix || prefix === "/" ? "" : `/${prefix.replace(/^\/+|\/+$/g, "")}`;
  const cleanSub =
    !sub || sub === "/" ? "" : `/${sub.replace(/^\/+|\/+$/g, "")}`;
  const combined = `${cleanPrefix}${cleanSub}`;
  return combined === "" ? "/" : combined;
}

function extractBalanced(text, openIndex, openChar, closeChar) {
  if (text[openIndex] !== openChar) return null;
  let depth = 0;
  let inSingle = false;
  let inDouble = false;
  let inBacktick = false;
  let inLineComment = false;
  let inBlockComment = false;

  for (let i = openIndex; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inLineComment) {
      if (ch === "\n") inLineComment = false;
      continue;
    }
    if (inBlockComment) {
      if (ch === "*" && next === "/") {
        inBlockComment = false;
        i++;
      }
      continue;
    }
    if (inSingle) {
      if (ch === "\\") {
        i++;
      } else if (ch === "'") {
        inSingle = false;
      }
      continue;
    }
    if (inDouble) {
      if (ch === "\\") {
        i++;
      } else if (ch === '"') {
        inDouble = false;
      }
      continue;
    }
    if (inBacktick) {
      if (ch === "\\") {
        i++;
      } else if (ch === "`") {
        inBacktick = false;
      }
      continue;
    }

    if (ch === "/" && next === "/") {
      inLineComment = true;
      i++;
      continue;
    }
    if (ch === "/" && next === "*") {
      inBlockComment = true;
      i++;
      continue;
    }
    if (ch === "'") {
      inSingle = true;
      continue;
    }
    if (ch === '"') {
      inDouble = true;
      continue;
    }
    if (ch === "`") {
      inBacktick = true;
      continue;
    }

    if (ch === openChar) depth++;
    else if (ch === closeChar) {
      depth--;
      if (depth === 0) {
        return {
          text: text.slice(openIndex, i + 1),
          start: openIndex,
          end: i + 1,
        };
      }
    }
  }
  return null;
}

function splitTopLevelArgs(argsText) {
  const args = [];
  let current = "";
  let paren = 0;
  let brace = 0;
  let bracket = 0;
  let inSingle = false;
  let inDouble = false;
  let inBacktick = false;

  for (let i = 0; i < argsText.length; i++) {
    const ch = argsText[i];
    if (inSingle) {
      current += ch;
      if (ch === "\\") current += argsText[++i] ?? "";
      else if (ch === "'") inSingle = false;
      continue;
    }
    if (inDouble) {
      current += ch;
      if (ch === "\\") current += argsText[++i] ?? "";
      else if (ch === '"') inDouble = false;
      continue;
    }
    if (inBacktick) {
      current += ch;
      if (ch === "\\") current += argsText[++i] ?? "";
      else if (ch === "`") inBacktick = false;
      continue;
    }
    if (ch === "'") {
      inSingle = true;
      current += ch;
      continue;
    }
    if (ch === '"') {
      inDouble = true;
      current += ch;
      continue;
    }
    if (ch === "`") {
      inBacktick = true;
      current += ch;
      continue;
    }
    if (ch === "(") paren++;
    else if (ch === ")") paren--;
    else if (ch === "{") brace++;
    else if (ch === "}") brace--;
    else if (ch === "[") bracket++;
    else if (ch === "]") bracket--;
    else if (ch === "," && paren === 0 && brace === 0 && bracket === 0) {
      args.push(current.trim());
      current = "";
      continue;
    }
    current += ch;
  }
  if (current.trim().length > 0) args.push(current.trim());
  return args;
}

/**
 * Unescape a YAML 1.2 double-quoted scalar body (without outer quotes).
 * Handles multi-line `\` continuations, folded newlines, and YAML escapes (`\ `, `\"`, `\n`, etc.).
 */
export function unescapeYamlDoubleQuoted(rawInner) {
  const lines = rawInner.split(/\r?\n/);
  let joined = "";

  for (let i = 0; i < lines.length; i++) {
    const line = i === 0 ? lines[i] : lines[i].replace(/^[ \t]+/, "");
    if (i === lines.length - 1) {
      joined += line;
      break;
    }

    // Count trailing backslashes to detect odd (escaping newline) vs even (literal backslash).
    let trailingBackslashes = 0;
    for (let j = line.length - 1; j >= 0 && line[j] === "\\"; j--) {
      trailingBackslashes++;
    }
    if (trailingBackslashes % 2 === 1) {
      joined += line.slice(0, -1);
    } else if (line === "" && i > 0) {
      joined += "\n";
    } else {
      joined += line + " ";
    }
  }

  let out = "";
  for (let i = 0; i < joined.length; i++) {
    const ch = joined[i];
    if (ch !== "\\") {
      out += ch;
      continue;
    }
    const next = joined[++i];
    if (next === undefined) break;
    switch (next) {
      case "0":
        out += "\0";
        break;
      case "a":
        out += "\x07";
        break;
      case "b":
        out += "\b";
        break;
      case "t":
      case "\t":
        out += "\t";
        break;
      case "n":
        out += "\n";
        break;
      case "v":
        out += "\v";
        break;
      case "f":
        out += "\f";
        break;
      case "r":
        out += "\r";
        break;
      case "e":
        out += "\x1b";
        break;
      case " ":
        out += " ";
        break;
      case '"':
        out += '"';
        break;
      case "/":
        out += "/";
        break;
      case "\\":
        out += "\\";
        break;
      case "N":
        out += "\u0085";
        break;
      case "_":
        out += "\u00a0";
        break;
      case "L":
        out += "\u2028";
        break;
      case "P":
        out += "\u2029";
        break;
      case "x": {
        const hex = joined.slice(i + 1, i + 3);
        if (/^[0-9a-fA-F]{2}$/.test(hex)) {
          out += String.fromCharCode(parseInt(hex, 16));
          i += 2;
        } else {
          out += "x";
        }
        break;
      }
      case "u": {
        const hex = joined.slice(i + 1, i + 5);
        if (/^[0-9a-fA-F]{4}$/.test(hex)) {
          out += String.fromCharCode(parseInt(hex, 16));
          i += 4;
        } else {
          out += "u";
        }
        break;
      }
      case "U": {
        const hex = joined.slice(i + 1, i + 9);
        if (/^[0-9a-fA-F]{8}$/.test(hex)) {
          out += String.fromCodePoint(parseInt(hex, 16));
          i += 8;
        } else {
          out += "U";
        }
        break;
      }
      default:
        out += next;
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Core API v1 Classifier
// ---------------------------------------------------------------------------

export function makeEntry(fields) {
  const pathNormalized = fields.path;
  const method = fields.method;
  const repo = fields.repo;
  return {
    id: fields.id ?? `${repo}:${method}:${pathNormalized}`,
    repo,
    kind: fields.kind,
    method,
    path: pathNormalized,
    sourceFile: fields.sourceFile,
    surfaceLayer: fields.surfaceLayer,
    ssrBoundary: fields.ssrBoundary ?? "none",
    authMode: fields.authMode,
    coreV1Group: fields.coreV1Group,
    disposition: fields.disposition,
    coreV1Target: fields.coreV1Target ?? null,
    notes: fields.notes ?? "",
  };
}

function classifyAccountsRoute({ method, path: p, authMode, guards }) {
  const hasOverlayGuard = guards.some((g) => g.includes("disableLegacyOverlayRoutes"));
  const hasAgentServerGuard = guards.some((g) =>
    g.includes("disableLegacyAgentServerRoutes"),
  );
  const hasMarketingEmailGuard = guards.some((g) =>
    g.includes("disableLegacyMarketingEmailRoutes"),
  );

  // Health & observability probes
  if (p === "/healthz" || p === "/readyz" || p === "/api/ping") {
    return {
      coreV1Group: "Out-of-Scope/Static",
      disposition: "observability_probe",
      coreV1Target: null,
    };
  }
  if (p === "/api/observability/internal/xconnect/identity") {
    return {
      coreV1Group: "Product-Owned",
      disposition: "observability_probe",
      coreV1Target: null,
    };
  }

  // Canonical Core API v1 Identity JWKS
  if (p === "/.well-known/jwks.json") {
    return {
      coreV1Group: "Identity & Tenant",
      disposition: "converge_to_core_v1",
      coreV1Target: "GET /.well-known/jwks.json",
    };
  }

  // Feature-flagged Legacy Cutover routes
  if (
    hasOverlayGuard ||
    p.startsWith("/api/overlay") ||
    p.startsWith("/api/internal/overlay")
  ) {
    const target = p.includes("/heartbeat")
      ? "POST /v1/internal/usage/events"
      : null;
    return {
      coreV1Group: "Legacy Cutover",
      disposition: "legacy_cutover_retire",
      coreV1Target: target,
    };
  }
  if (
    hasAgentServerGuard ||
    p.startsWith("/api/agent-server/") ||
    p === "/api/agent/nodes" ||
    p === "/api/internal/nodes/heartbeat"
  ) {
    const target =
      p === "/api/agent-server/v1/status" || p === "/api/internal/nodes/heartbeat"
        ? "POST /v1/internal/usage/events"
        : p === "/api/agent-server/v1/subscription"
          ? "GET /v1/tenants/{tid}/entitlements?product_id="
          : null;
    return {
      coreV1Group: "Legacy Cutover",
      disposition: "legacy_cutover_retire",
      coreV1Target: target,
    };
  }
  if (
    hasMarketingEmailGuard ||
    p.includes("/email-preferences") ||
    p.includes("/email-unsubscribe") ||
    p.includes("/admin/email-")
  ) {
    return {
      coreV1Group: "Legacy Cutover",
      disposition: "legacy_cutover_retire",
      coreV1Target: null,
    };
  }

  // Usage & Audit
  if (p === "/api/account/usage/summary" || p === "/api/account/usage/buckets") {
    return {
      coreV1Group: "Usage & Audit",
      disposition: "converge_to_core_v1",
      coreV1Target: "POST /v1/internal/usage/events",
    };
  }
  if (p === "/api/auth/admin/audit") {
    return {
      coreV1Group: "Usage & Audit",
      disposition: "converge_to_core_v1",
      coreV1Target: "GET /v1/tenants/{tid}/audit-events",
    };
  }
  if (
    p.startsWith("/api/auth/admin/billing/ledger") ||
    p.startsWith("/api/auth/admin/billing/reconciliation") ||
    p.startsWith("/api/admin/traffic/") ||
    p === "/api/admin/collector/status" ||
    p === "/api/admin/scheduler/status"
  ) {
    return {
      coreV1Group: "Usage & Audit",
      disposition: "legacy_cutover_retire",
      coreV1Target: "GET /v1/tenants/{tid}/audit-events",
    };
  }

  // Provisioning & Entitlements (transitional accounts -> billing-service single writer)
  if (
    p === "/api/account/policy" ||
    p === "/api/internal/policy/:accountUUID" ||
    p === "/api/account/service-readiness" ||
    p === "/api/auth/sandbox/binding" ||
    p === "/api/internal/sandbox/guest"
  ) {
    return {
      coreV1Group: "Provisioning & Entitlements",
      disposition: "converge_to_core_v1",
      coreV1Target: "GET /v1/tenants/{tid}/entitlements?product_id=",
    };
  }
  if (
    p.startsWith("/api/auth/subscriptions") ||
    p.startsWith("/api/auth/stripe/") ||
    p.startsWith("/api/billing/") ||
    p === "/api/account/billing/summary" ||
    p.startsWith("/api/auth/admin/billing/") ||
    p.includes("/plan-group") ||
    p.includes("/plan-groups") ||
    p.includes("/subscription-validity") ||
    p.includes("/subscription-records") ||
    p.includes("/agents/grants") ||
    p.includes("/sandbox/bind") ||
    p === "/api/admin/sandbox/binding" ||
    p === "/api/auth/admin/sandbox/binding"
  ) {
    let target = "GET /v1/tenants/{tid}/entitlements?product_id=";
    if (
      method === "POST" ||
      method === "PUT" ||
      method === "DELETE"
    ) {
      target = p.includes("/cancel") || p.includes("/refund") || p.includes("/grants") && method === "DELETE"
        ? "POST /v1/internal/entitlements/revocations"
        : "POST /v1/internal/entitlements/grants";
    }
    if (p === "/api/billing/plans" || p.startsWith("/api/auth/admin/billing/plans")) {
      return {
        coreV1Group: "Provisioning & Entitlements",
        disposition: "legacy_cutover_retire",
        coreV1Target: "GET /v1/catalog/products",
      };
    }
    return {
      coreV1Group: "Provisioning & Entitlements",
      disposition: "legacy_cutover_retire",
      coreV1Target: target,
    };
  }

  // Catalog
  if (p === "/api/auth/registration-policy" || p === "/api/internal/public-overview") {
    return {
      coreV1Group: "Catalog",
      disposition: "converge_to_core_v1",
      coreV1Target: "GET /v1/catalog/capabilities",
    };
  }

  // Identity & Tenant
  if (p === "/api/internal/bridge/credentials/introspect") {
    return {
      coreV1Group: "Identity & Tenant",
      disposition: "converge_to_core_v1",
      coreV1Target: "POST /v1/introspect",
    };
  }
  if (p === "/api/auth/session") {
    return {
      coreV1Group: "Identity & Tenant",
      disposition: "converge_to_core_v1",
      coreV1Target: "GET /v1/principal",
    };
  }
  if (p === "/api/auth/users" || p === "/api/users") {
    return {
      coreV1Group: "Identity & Tenant",
      disposition: p === "/api/auth/users" ? "legacy_cutover_retire" : "converge_to_core_v1",
      coreV1Target: "GET /v1/tenants/{id}/members",
    };
  }
  if (p === "/api/auth/admin/tenants/bootstrap") {
    return {
      coreV1Group: "Identity & Tenant",
      disposition: "converge_to_core_v1",
      coreV1Target: "GET /v1/tenants",
    };
  }
  if (p.startsWith("/api/auth/admin/assume")) {
    return {
      coreV1Group: "Identity & Tenant",
      disposition: "legacy_cutover_retire",
      coreV1Target: "POST /v1/tenants/{id}/switch",
    };
  }
  if (p.startsWith("/api/auth/admin/users")) {
    return {
      coreV1Group: "Legacy Cutover",
      disposition: "legacy_cutover_retire",
      coreV1Target: "GET /v1/tenants/{id}/members",
    };
  }
  if (p.startsWith("/api/admin/users") || p.startsWith("/api/admin/blacklist") || p.startsWith("/api/auth/admin/blacklist")) {
    return {
      coreV1Group: "Identity & Tenant",
      disposition: "converge_to_core_v1",
      coreV1Target: "GET /v1/tenants/{id}/members",
    };
  }
  if (
    p.startsWith("/api/auth/login") ||
    p.startsWith("/api/auth/register") ||
    p.startsWith("/api/auth/token") ||
    p === "/api/auth/refresh" ||
    p.startsWith("/api/auth/oauth/") ||
    p.startsWith("/api/auth/mfa/") ||
    p.startsWith("/api/auth/admin/mfa-recovery") ||
    p.startsWith("/api/auth/password/") ||
    p.startsWith("/api/auth/account") ||
    p === "/api/admin/migration/authorize"
  ) {
    const target =
      p.includes("token") || p.includes("refresh")
        ? "POST /v1/tenants/{id}/switch"
        : "GET /v1/principal";
    return {
      coreV1Group: "Identity & Tenant",
      disposition: "converge_to_core_v1",
      coreV1Target: target,
    };
  }

  // Product-owned domains inside accounts (XWorkmate tasks, network teams, referrals, config sync)
  if (
    p.startsWith("/api/v1/") ||
    p.startsWith("/api/task-sessions") ||
    p.startsWith("/api/internal/task-scheduler") ||
    p.startsWith("/api/auth/xworkmate/") ||
    p.startsWith("/api/auth/network-") ||
    p.startsWith("/api/auth/admin/network-") ||
    p.startsWith("/api/auth/referrals") ||
    p.startsWith("/api/auth/admin/referrals") ||
    p === "/api/referrals/campaign" ||
    p.startsWith("/api/auth/sync/") ||
    p === "/api/auth/config/sync" ||
    p === "/api/internal/network/identities" ||
    p.startsWith("/api/auth/admin/agents/") ||
    p.startsWith("/api/admin/agents/") ||
    p === "/api/auth/admin/settings" ||
    p === "/api/auth/admin/homepage-video"
  ) {
    return {
      coreV1Group: "Product-Owned",
      disposition: "keep_product_owned",
      coreV1Target: null,
    };
  }

  return {
    coreV1Group: authMode === "admin_rbac" ? "Identity & Tenant" : "Product-Owned",
    disposition: "keep_product_owned",
    coreV1Target: null,
  };
}

function classifyPortalRouteHandler(urlPath, kind, surfaceLayer) {
  if (kind === "protocol_route") {
    if (
      urlPath === "/.well-known/oauth-authorization-server" ||
      urlPath === "/.well-known/oauth-protected-resource" ||
      urlPath === "/.well-known/openid-configuration"
    ) {
      return {
        coreV1Group: "Identity & Tenant",
        disposition: "keep_edge_or_static",
        coreV1Target: null,
        authMode: "public",
      };
    }
    return {
      coreV1Group: "Out-of-Scope/Static",
      disposition: "keep_edge_or_static",
      coreV1Target: null,
      authMode: "public",
    };
  }

  // BFF routes under /api/*
  if (urlPath === "/api/ping") {
    return {
      coreV1Group: "Out-of-Scope/Static",
      disposition: "observability_probe",
      coreV1Target: null,
      authMode: "public",
    };
  }
  if (urlPath === "/api/ops/tracing") {
    return {
      coreV1Group: "Usage & Audit",
      disposition: "observability_probe",
      coreV1Target: null,
      authMode: "admin_rbac",
    };
  }
  if (
    urlPath === "/api/auth/session" ||
    urlPath === "/api/auth/login" ||
    urlPath.startsWith("/api/auth/register") ||
    urlPath.startsWith("/api/auth/verify-email") ||
    urlPath === "/api/auth/token/exchange" ||
    urlPath.startsWith("/api/auth/mfa/") ||
    urlPath.startsWith("/api/auth/password/") ||
    urlPath.startsWith("/api/auth/oauth/") ||
    urlPath.startsWith("/api/auth/account") ||
    urlPath === "/api/users" ||
    urlPath.startsWith("/api/admin/users") ||
    urlPath.startsWith("/api/admin/blacklist")
  ) {
    const isAdmin =
      urlPath.startsWith("/api/admin/") || urlPath === "/api/users";
    return {
      coreV1Group: "Identity & Tenant",
      disposition: "keep_bff_facade",
      coreV1Target: isAdmin
        ? "GET /v1/tenants/{id}/members"
        : "GET /v1/principal",
      authMode: isAdmin ? "admin_rbac" : urlPath.includes("login") || urlPath.includes("register") || urlPath.includes("forgot") || urlPath.includes("registration-policy") ? "public" : "cookie_csrf_bff",
    };
  }
  if (urlPath === "/api/auth/registration-policy") {
    return {
      coreV1Group: "Catalog",
      disposition: "keep_bff_facade",
      coreV1Target: "GET /v1/catalog/capabilities",
      authMode: "public",
    };
  }
  if (
    urlPath === "/api/operations/catalog" ||
    urlPath === "/api/ai-workspace/plugins/catalog" ||
    urlPath === "/api/ai-workspace/tasks/catalog"
  ) {
    return {
      coreV1Group: "Catalog",
      disposition: "keep_bff_facade",
      coreV1Target: "GET /v1/catalog/products",
      authMode: urlPath.startsWith("/api/operations") ? "admin_rbac" : "cookie_csrf_bff",
    };
  }
  if (
    urlPath.startsWith("/api/auth/subscriptions") ||
    urlPath.startsWith("/api/auth/stripe/") ||
    urlPath === "/api/billing/plans" ||
    urlPath.startsWith("/api/account/") ||
    urlPath.startsWith("/api/admin/billing/accounts") ||
    urlPath.startsWith("/api/admin/billing/plans") ||
    urlPath.startsWith("/api/admin/billing/overview") ||
    urlPath.startsWith("/api/admin/billing/whitelist-groups")
  ) {
    const isAdmin = urlPath.startsWith("/api/admin/");
    return {
      coreV1Group: "Provisioning & Entitlements",
      disposition: "keep_bff_facade",
      coreV1Target: "GET /v1/tenants/{tid}/entitlements?product_id=",
      authMode: isAdmin
        ? "admin_rbac"
        : urlPath === "/api/billing/plans"
          ? "public"
          : "cookie_csrf_bff",
    };
  }
  if (
    urlPath === "/api/admin/audit" ||
    urlPath === "/api/admin/billing/ledger" ||
    urlPath.startsWith("/api/admin/traffic/") ||
    urlPath.startsWith("/api/admin/collector/") ||
    urlPath.startsWith("/api/admin/scheduler/")
  ) {
    return {
      coreV1Group: "Usage & Audit",
      disposition: "keep_bff_facade",
      coreV1Target: "GET /v1/tenants/{tid}/audit-events",
      authMode: "admin_rbac",
    };
  }
  if (
    urlPath.startsWith("/api/auth/email-") ||
    urlPath.startsWith("/api/auth/admin/") ||
    urlPath.startsWith("/api/agent-server/") ||
    urlPath.startsWith("/api/agent/")
  ) {
    return {
      coreV1Group: "Legacy Cutover",
      disposition: "legacy_cutover_retire",
      coreV1Target: null,
      authMode: urlPath.includes("/admin/") ? "admin_rbac" : "cookie_csrf_bff",
    };
  }

  const isAdmin =
    urlPath.startsWith("/api/admin/") ||
    urlPath.startsWith("/api/operations/") ||
    urlPath.startsWith("/api/ops/");
  const isPublic =
    urlPath === "/api/referrals/campaign" ||
    urlPath.startsWith("/api/global-mesh/") ||
    urlPath.startsWith("/api/docs/") ||
    urlPath.startsWith("/api/dl-index/") ||
    urlPath === "/api/blogs/latest" ||
    urlPath === "/api/content-meta" ||
    urlPath === "/api/homepage-video" ||
    urlPath === "/api/marketing/home-stats" ||
    urlPath === "/api/render-markdown";
  return {
    coreV1Group: "Product-Owned",
    disposition: "keep_bff_facade",
    coreV1Target: null,
    authMode: isAdmin ? "admin_rbac" : isPublic ? "public" : "cookie_csrf_bff",
  };
}

// ---------------------------------------------------------------------------
// Scanner 1: Portal (Next.js App Router, Middleware, Boundaries, Extensions)
// ---------------------------------------------------------------------------

export function parseCapabilitiesModule(sourceText) {
  const marker = "export const capabilities =";
  const idx = sourceText.indexOf(marker);
  if (idx === -1) return null;
  const braceStart = sourceText.indexOf("{", idx);
  if (braceStart === -1) return null;
  const balanced = extractBalanced(sourceText, braceStart, "{", "}");
  if (!balanced) return null;

  // Replace non-JSON JS identifier references like `cloudHubCopy.zh.navTopology`
  const jsonSafe = balanced.text.replace(
    /:\s*(?!true\b|false\b|null\b)([A-Za-z_$][\w$.]*)\s*(?=[,}\]])/g,
    ': "$1"',
  );
  try {
    return JSON.parse(jsonSafe);
  } catch {
    return null;
  }
}

export function parseFeatureFlagsYaml(yamlText) {
  const xconnectPages = new Set();
  const xconnectRouteHandlers = new Set();
  if (!yamlText) return { xconnectPages, xconnectRouteHandlers };

  const lines = yamlText.split(/\r?\n/);
  let inXconnect = false;
  let section = null;
  for (const line of lines) {
    if (/^  xconnect:\s*$/.test(line)) {
      inXconnect = true;
      section = null;
      continue;
    }
    if (inXconnect && /^[^\s#]/.test(line)) {
      inXconnect = false;
      section = null;
      continue;
    }
    if (!inXconnect) continue;

    if (/^\s{4}pages:\s*$/.test(line)) {
      section = "pages";
      continue;
    }
    if (/^\s{4}route_handlers:\s*$/.test(line)) {
      section = "route_handlers";
      continue;
    }
    if (/^\s{4}[a-zA-Z_]+:/.test(line)) {
      section = null;
      continue;
    }
    const itemMatch = line.match(/^\s{6}-\s+([^\s#]+)/);
    if (itemMatch) {
      if (section === "pages") xconnectPages.add(itemMatch[1]);
      else if (section === "route_handlers") xconnectRouteHandlers.add(itemMatch[1]);
    }
  }
  return { xconnectPages, xconnectRouteHandlers };
}

export function parseMiddlewareRules(sourceText) {
  if (!sourceText) return { protectedPrefixes: [], noindexPrefixes: [], productHostRoutes: [] };
  const protectedPrefixes = [];
  const noindexPrefixes = [];
  const productHostRoutes = [];

  const noindexMatch = sourceText.match(/NOINDEX_PATH_PREFIXES\s*=\s*\[([\s\S]*?)\]/);
  if (noindexMatch) {
    for (const m of noindexMatch[1].matchAll(/"([^"]+)"|'([^']+)'/g)) {
      noindexPrefixes.push(m[1] || m[2]);
    }
  }

  const protectedMatch = sourceText.match(/function isProtectedPath[\s\S]*?\{([\s\S]*?)\n\}/);
  if (protectedMatch) {
    for (const m of protectedMatch[1].matchAll(/"(\/[^"]+)"|'(\/[^']+)'/g)) {
      const val = (m[1] || m[2]).replace(/\/$/, "");
      if (!protectedPrefixes.includes(val)) protectedPrefixes.push(val);
    }
  }

  const hostRoutesMatch = sourceText.match(/productHostRoutes[\s\S]*?=\s*\{([\s\S]*?)\};/);
  if (hostRoutesMatch) {
    for (const m of hostRoutesMatch[1].matchAll(/\[([A-Z0-9_]+)\]\s*:\s*["']([^"']+)["']/g)) {
      productHostRoutes.push({ hostConst: m[1], path: m[2] });
    }
  }

  return { protectedPrefixes, noindexPrefixes, productHostRoutes };
}

function detectExportedHttpMethods(sourceText) {
  const methods = new Set();
  const re = /\bexport\s+(?:async\s+)?(?:function|const)\s+(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\b/g;
  for (const match of sourceText.matchAll(re)) {
    methods.add(match[1]);
  }
  if (methods.size === 0) methods.add("ROUTE");
  return [...methods];
}

function detectPortalUpstreamTargets(sourceText) {
  const targets = [];
  if (/getAccountServiceApiBaseUrl|getAccountServiceBaseUrl/.test(sourceText)) {
    targets.push("accounts");
  }
  if (/getXConnectZeroServiceBaseUrl|\/api\/overlay\/v1/.test(sourceText)) {
    targets.push("accounts:/api/overlay/v1");
  }
  if (/getContentServiceBaseUrl|CONTENT_SERVICE_URL/.test(sourceText)) {
    targets.push("content-service");
  }
  if (/bridgeServerUrl|xworkmate-bridge|resolveAuthenticatedUserBridge/.test(sourceText)) {
    targets.push("xworkmate-bridge");
  }
  if (/stripe/i.test(sourceText) && /\/stripe\//.test(sourceText)) {
    targets.push("accounts:stripe");
  }
  if (/billing/i.test(sourceText) && /BILLING_SERVICE_URL|billing-service/.test(sourceText)) {
    targets.push("billing-service");
  }
  return targets;
}

export function scanPortal(reader) {
  const entries = [];
  const metadata = {
    boundaries: {},
    boundaryRoutes: [],
    xconnectPages: new Set(),
    xconnectRouteHandlers: new Set(),
    middlewareRules: { protectedPrefixes: [], noindexPrefixes: [], productHostRoutes: [] },
    extensionRoutes: new Map(),
    portalBffRoutes: [],
  };

  if (!reader.available) return { entries, metadata };

  const boundaryRaw = reader.readFile("config/cloudflare-boundaries.json");
  if (boundaryRaw) {
    try {
      const parsed = JSON.parse(boundaryRaw);
      metadata.boundaries = parsed.boundaries ?? {};
      metadata.boundaryRoutes = buildBoundaryRoutes(metadata.boundaries);
    } catch {
      // keep empty
    }
  }

  const featureFlagsRaw = reader.readFile("config/feature_flags.yaml");
  const { xconnectPages, xconnectRouteHandlers } = parseFeatureFlagsYaml(featureFlagsRaw);
  metadata.xconnectPages = xconnectPages;
  metadata.xconnectRouteHandlers = xconnectRouteHandlers;

  const middlewareRaw = reader.readFile("src/middleware.ts");
  metadata.middlewareRules = parseMiddlewareRules(middlewareRaw);

  const capabilitiesRaw = reader.readFile("src/config/capabilities.generated.ts");
  if (capabilitiesRaw) {
    const caps = parseCapabilitiesModule(capabilitiesRaw);
    if (caps?.builtinRouteContracts) {
      for (const [moduleId, contracts] of Object.entries(caps.builtinRouteContracts)) {
        for (const c of contracts) {
          metadata.extensionRoutes.set(c.path, {
            moduleId,
            id: c.id,
            guard: c.guard ?? {},
            featureFlag: c.featureFlag ?? null,
          });
        }
      }
    }
  }

  // Fallback / enrichment: also scan src/modules/extensions/builtin/*/index.ts
  const extIndexFiles = reader
    .listFiles("src/modules/extensions/builtin/")
    .filter((f) => /^src\/modules\/extensions\/builtin\/[^/]+\/index\.ts$/.test(f))
    .sort();
  for (const extFile of extIndexFiles) {
    const extSrc = reader.readFile(extFile) ?? "";
    const extIdMatch = extSrc.match(/id:\s*["']([^"']+)["']/);
    const extModuleId = extIdMatch?.[1] ?? path.basename(path.dirname(extFile));
    for (const m of extSrc.matchAll(/path:\s*["'](\/[^"']+)["']/g)) {
      const extPath = m[1];
      if (!metadata.extensionRoutes.has(extPath)) {
        metadata.extensionRoutes.set(extPath, {
          moduleId: extModuleId,
          id: extPath,
          guard: { requireLogin: true },
          featureFlag: null,
        });
      }
    }
  }
  const featureTogglesRaw = reader.readFile("src/config/feature-toggles.json");
  let featureToggles = null;
  if (featureTogglesRaw) {
    try {
      featureToggles = JSON.parse(featureTogglesRaw);
    } catch {
      featureToggles = null;
    }
  }

  // 1. Next.js App Router pages
  const pageFiles = reader
    .listFiles("src/app/")
    .filter((f) => /^src\/app\/(?:.+\/)?page\.(tsx|ts|jsx|js)$/.test(f))
    .sort();

  const seenPagePaths = new Set();
  for (const file of pageFiles) {
    const relFromApp = file.slice("src/app/".length);
    const urlPath = routeUrlPath(relFromApp);
    seenPagePaths.add(urlPath);
    const ssrBoundary =
      resolveBoundaryForPath(urlPath, metadata.boundaryRoutes) ?? "public";
    const isProtected = metadata.middlewareRules.protectedPrefixes.some(
      (p) => urlPath === p || urlPath.startsWith(`${p}/`),
    );
    const extMeta = metadata.extensionRoutes.get(urlPath);
    const isAdminGuard = Boolean(
      !extMeta?.guard?.roles?.includes("user") &&
        (extMeta?.guard?.roles?.includes("admin") ||
          extMeta?.guard?.roles?.includes("operator")),
    );

    const noteParts = [];
    if (xconnectPages.has(relFromApp)) noteParts.push("build_profile:xconnect");
    if (extMeta) {
      noteParts.push(`extension:${extMeta.moduleId}:${extMeta.id}`);
      if (extMeta.featureFlag?.envVar) {
        noteParts.push(`flag:${extMeta.featureFlag.envVar}`);
      }
    }
    if (
      metadata.middlewareRules.productHostRoutes.some((r) => r.path === urlPath)
    ) {
      noteParts.push("middleware:product_host_rewrite");
    }
    if (featureToggles?.appModules?.children) {
      const seg = urlPath.split("/")[1];
      if (seg && featureToggles.appModules.children[seg]) {
        noteParts.push(
          `toggle:appModules.${seg}(${featureToggles.appModules.children[seg].channel ?? "stable"})`,
        );
      }
    }

    entries.push(
      makeEntry({
        repo: "portal",
        kind: "frontend_page",
        method: "PAGE",
        path: urlPath,
        sourceFile: file,
        surfaceLayer: "Frontend SSR",
        ssrBoundary,
        authMode: isAdminGuard
          ? "admin_rbac"
          : isProtected || extMeta?.guard?.requireLogin
            ? "cookie_csrf_bff"
            : "public",
        coreV1Group: "Out-of-Scope/Static",
        disposition: "keep_edge_or_static",
        coreV1Target: null,
        notes: noteParts.join("; "),
      }),
    );
  }

  // Dynamic extension routes projected via /panel/[...segments]
  for (const [extPath, extMeta] of [...metadata.extensionRoutes.entries()].sort((a, b) =>
    a[0].localeCompare(b[0]),
  )) {
    if (seenPagePaths.has(extPath)) continue;
    const ssrBoundary =
      resolveBoundaryForPath(extPath, metadata.boundaryRoutes) ?? "console";
    const isAdminGuard = Boolean(
      !extMeta.guard?.roles?.includes("user") &&
        (extMeta.guard?.roles?.includes("admin") ||
          extMeta.guard?.roles?.includes("operator")),
    );
    const noteParts = [
      "dynamic_catch_all:/panel/[...segments]",
      `extension:${extMeta.moduleId}:${extMeta.id}`,
    ];
    if (extMeta.featureFlag?.envVar) {
      noteParts.push(`flag:${extMeta.featureFlag.envVar}`);
    }
    entries.push(
      makeEntry({
        repo: "portal",
        kind: "frontend_page",
        method: "PAGE",
        path: extPath,
        sourceFile: "src/config/capabilities.generated.ts",
        surfaceLayer: "Frontend SSR",
        ssrBoundary,
        authMode: isAdminGuard ? "admin_rbac" : "cookie_csrf_bff",
        coreV1Group: "Out-of-Scope/Static",
        disposition: "keep_edge_or_static",
        coreV1Target: null,
        notes: noteParts.join("; "),
      }),
    );
  }

  // 2. Next.js App Router route handlers (API + .well-known + agent-markdown/auth.md/robots.txt)
  const routeFiles = reader
    .listFiles("src/app/")
    .filter((f) => /^src\/app\/(?:.+\/)?route\.(ts|tsx|js|jsx)$/.test(f))
    .sort();

  for (const file of routeFiles) {
    const relFromApp = file.slice("src/app/".length);
    const urlPath = routeUrlPath(relFromApp);
    const source = reader.readFile(file) ?? "";
    const methods = detectExportedHttpMethods(source);
    const upstreams = detectPortalUpstreamTargets(source);

    const isBffApi = urlPath === "/api" || urlPath.startsWith("/api/");
    const kind = isBffApi ? "bff_api" : "protocol_route";
    let surfaceLayer;
    let ssrBoundary;
    if (isBffApi) {
      surfaceLayer = "Browser/BFF /api/*";
      ssrBoundary = bffBoundaryForRoute(relFromApp) ?? "none";
      metadata.portalBffRoutes.push({
        relFromApp,
        urlPath,
        ssrBoundary,
      });
    } else if (urlPath === "/agent-markdown" || urlPath === "/auth.md") {
      surfaceLayer = "Frontend SSR";
      ssrBoundary =
        resolveBoundaryForPath(urlPath, metadata.boundaryRoutes) ?? "public";
    } else {
      surfaceLayer = "Edge/Router";
      ssrBoundary =
        resolveBoundaryForPath(urlPath, metadata.boundaryRoutes) ?? "public";
    }

    const cls = classifyPortalRouteHandler(urlPath, kind, surfaceLayer);
    const noteParts = [];
    if (xconnectRouteHandlers.has(relFromApp)) noteParts.push("build_profile:xconnect");
    if (upstreams.length > 0) noteParts.push(`upstream:${upstreams.join(",")}`);
    if (isBffApi && ssrBoundary === "none") {
      noteParts.push("bff_worker_bundle:excluded_or_fallback_to_api_origin");
    }

    for (const method of methods) {
      entries.push(
        makeEntry({
          repo: "portal",
          kind,
          method,
          path: urlPath,
          sourceFile: file,
          surfaceLayer,
          ssrBoundary,
          authMode: cls.authMode,
          coreV1Group: cls.coreV1Group,
          disposition: cls.disposition,
          coreV1Target: cls.coreV1Target,
          notes: noteParts.join("; "),
        }),
      );
    }
  }

  return { entries, metadata };
}

// ---------------------------------------------------------------------------
// Scanner 2: Accounts (Go Gin static AST-like block & call-graph parser)
// ---------------------------------------------------------------------------

function extractGoFunctions(sourceText) {
  const funcs = [];
  const fnRe = /\bfunc\s+(?:\([^)]*\)\s*)?([A-Za-z_]\w*)\s*\(([^)]*)\)/g;
  for (const match of sourceText.matchAll(fnRe)) {
    const name = match[1];
    const paramsRaw = match[2];
    let braceIdx = sourceText.indexOf("{", match.index + match[0].length);
    if (braceIdx === -1) continue;
    // Skip return type list up to opening `{` of function body
    const headerSlice = sourceText.slice(match.index + match[0].length, braceIdx);
    if (headerSlice.includes(";") || headerSlice.includes("\nfunc ")) continue;
    const body = extractBalanced(sourceText, braceIdx, "{", "}");
    if (!body) continue;
    const params = paramsRaw
      .split(",")
      .map((p) => p.trim().split(/\s+/)[0])
      .filter(Boolean);
    funcs.push({
      name,
      params,
      bodyStart: braceIdx,
      body: body.text,
    });
  }
  return funcs;
}

function stripGoCommentsKeepLines(src) {
  let out = "";
  let inSingle = false;
  let inDouble = false;
  let inBacktick = false;
  let inLineComment = false;
  let inBlockComment = false;

  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    const next = src[i + 1];

    if (inLineComment) {
      if (ch === "\n") {
        inLineComment = false;
        out += "\n";
      }
      continue;
    }
    if (inBlockComment) {
      if (ch === "\n") out += "\n";
      if (ch === "*" && next === "/") {
        inBlockComment = false;
        i++;
      }
      continue;
    }
    if (inSingle) {
      out += ch;
      if (ch === "\\") out += src[++i] ?? "";
      else if (ch === "'") inSingle = false;
      continue;
    }
    if (inDouble) {
      out += ch;
      if (ch === "\\") out += src[++i] ?? "";
      else if (ch === '"') inDouble = false;
      continue;
    }
    if (inBacktick) {
      out += ch;
      if (ch === "`") inBacktick = false;
      continue;
    }

    if (ch === "/" && next === "/") {
      inLineComment = true;
      i++;
      continue;
    }
    if (ch === "/" && next === "*") {
      inBlockComment = true;
      i++;
      continue;
    }
    if (ch === "'") inSingle = true;
    else if (ch === '"') inDouble = true;
    else if (ch === "`") inBacktick = true;

    out += ch;
  }
  return out;
}

function parseFirstStringArg(argsText) {
  const args = splitTopLevelArgs(argsText);
  if (args.length === 0) return { path: null, args };
  const first = args[0].trim();
  const strMatch = first.match(/^"([^"]*)"|^`([^`]*)`/);
  return {
    path: strMatch ? strMatch[1] ?? strMatch[2] : null,
    args,
  };
}

function inferAuthFromMiddlewares(mwText, currentAuth) {
  if (/InternalAuthMiddleware/.test(mwText)) return "service_token";
  if (/taskSchedulerAuth|xconnectObservabilitySearchAuth/.test(mwText)) {
    return "scoped_token";
  }
  if (/AuthMiddleware|RequireActiveUser/.test(mwText)) {
    return currentAuth === "public" ? "oidc_jwt" : currentAuth;
  }
  return currentAuth;
}

export function scanAccounts(reader) {
  const entries = [];
  if (!reader.available) return entries;

  const goFiles = reader
    .listFiles("api/")
    .filter((f) => f.endsWith(".go") && !f.endsWith("_test.go"))
    .sort();

  const funcMap = new Map();
  for (const file of goFiles) {
    const raw = reader.readFile(file);
    if (!raw) continue;
    const clean = stripGoCommentsKeepLines(raw);
    for (const fn of extractGoFunctions(clean)) {
      funcMap.set(fn.name, { ...fn, file, raw });
    }
  }

  const visited = new Set();

  function walkGoFunction(fnName, initialCtx, inheritedGuards = []) {
    const fn = funcMap.get(fnName);
    if (!fn) return;
    const visitKey = `${fnName}|${initialCtx.prefix}|${initialCtx.authMode}|${inheritedGuards.join(",")}`;
    if (visited.has(visitKey)) return;
    visited.add(visitKey);

    const vars = new Map();
    if (fn.params[0]) {
      vars.set(fn.params[0], { ...initialCtx });
    } else if (fnName === "RegisterRoutes") {
      vars.set("r", { ...initialCtx });
    }

    const body = fn.body;
    const ifGuardStack = [];
    let braceDepth = 0;

    // Scan token-by-token through function body so nested `if` blocks and
    // multi-line inline `func(c *gin.Context) { ... }` handlers don't break depth.
    let i = 1; // skip opening `{` of function body
    braceDepth = 1;

    while (i < body.length && braceDepth > 0) {
      const ch = body[i];

      // Skip strings
      if (ch === '"' || ch === "'" || ch === "`") {
        const quote = ch;
        i++;
        while (i < body.length) {
          if (quote !== "`" && body[i] === "\\") {
            i += 2;
            continue;
          }
          if (body[i] === quote) {
            i++;
            break;
          }
          i++;
        }
        continue;
      }

      if (ch === "{") {
        braceDepth++;
        i++;
        continue;
      }
      if (ch === "}") {
        braceDepth--;
        while (
          ifGuardStack.length > 0 &&
          ifGuardStack[ifGuardStack.length - 1].depth > braceDepth
        ) {
          ifGuardStack.pop();
        }
        i++;
        continue;
      }

      // Detect `if <cond> {`
      if (body.slice(i, i + 3) === "if " && (i === 0 || /[\s;{}]/.test(body[i - 1]))) {
        const braceIdx = body.indexOf("{", i);
        if (braceIdx !== -1) {
          const cond = body.slice(i + 3, braceIdx).trim();
          const guardName =
            cond.match(/!?h\.(disableLegacy[A-Za-z0-9_]+|accountDeletionRequestsEnabled)/)?.[0] ??
            null;
          braceDepth++;
          if (guardName) {
            ifGuardStack.push({ depth: braceDepth, guard: guardName });
          }
          i = braceIdx + 1;
          continue;
        }
      }

      // Detect `<lhs> := <recv>.Group(...)`
      const groupAssignMatch = body
        .slice(i)
        .match(/^([A-Za-z_]\w*)\s*:=\s*([A-Za-z_]\w*)\.Group\s*\(/);
      if (groupAssignMatch && (i === 0 || /[\s;{}]/.test(body[i - 1]))) {
        const [full, lhs, recv] = groupAssignMatch;
        const parenStart = i + full.length - 1;
        const paren = extractBalanced(body, parenStart, "(", ")");
        if (paren) {
          const parentCtx = vars.get(recv) ?? { prefix: "", authMode: "public" };
          const { path: subPath, args } = parseFirstStringArg(paren.text.slice(1, -1));
          const mwText = args.slice(1).join(",");
          vars.set(lhs, {
            prefix: joinUrlPaths(parentCtx.prefix, subPath ?? ""),
            authMode: inferAuthFromMiddlewares(mwText, parentCtx.authMode),
          });
          i = paren.end;
          continue;
        }
      }

      // Detect `<recv>.Use(...)`
      const useMatch = body.slice(i).match(/^([A-Za-z_]\w*)\.Use\s*\(/);
      if (useMatch && (i === 0 || /[\s;{}]/.test(body[i - 1]))) {
        const [full, recv] = useMatch;
        const parenStart = i + full.length - 1;
        const paren = extractBalanced(body, parenStart, "(", ")");
        if (paren) {
          const ctx = vars.get(recv);
          if (ctx) {
            ctx.authMode = inferAuthFromMiddlewares(
              paren.text.slice(1, -1),
              ctx.authMode,
            );
          }
          i = paren.end;
          continue;
        }
      }

      // Detect `<recv>.(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS|Any)(...)`
      const routeMatch = body
        .slice(i)
        .match(
          /^([A-Za-z_]\w*)\.(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS|Any)\s*\(/,
        );
      if (routeMatch && (i === 0 || /[\s;{}]/.test(body[i - 1]))) {
        const [full, recv, rawMethod] = routeMatch;
        const parenStart = i + full.length - 1;
        const paren = extractBalanced(body, parenStart, "(", ")");
        if (paren) {
          const ctx = vars.get(recv) ?? { prefix: "", authMode: "public" };
          const { path: subPath, args } = parseFirstStringArg(
            paren.text.slice(1, -1),
          );
          if (subPath !== null) {
            const fullPath = normalizeUrlPath(joinUrlPaths(ctx.prefix, subPath));
            const method = rawMethod === "Any" ? "ANY" : rawMethod;
            const activeGuards = [
              ...inheritedGuards,
              ...ifGuardStack.map((g) => g.guard),
            ];
            const mwArgs = args.slice(1).join(",");
            let authMode = inferAuthFromMiddlewares(mwArgs, ctx.authMode);

            if (fullPath.startsWith("/api/internal/") && authMode === "public") {
              authMode = "service_token";
            } else if (fullPath.startsWith("/api/billing/stripe/webhook")) {
              authMode = "scoped_token";
            } else if (
              fullPath === "/api/admin/migration/authorize"
            ) {
              authMode = "admin_rbac";
            } else if (
              fullPath.startsWith("/api/account/") ||
              fullPath.startsWith("/api/agent-server/v1/")
            ) {
              authMode = "oidc_jwt";
            } else if (
              fullPath.includes("/admin/") ||
              fullPath.startsWith("/api/admin/")
            ) {
              authMode = "admin_rbac";
            }

            let surfaceLayer = "Client/Product /v1/*";
            if (
              fullPath.startsWith("/api/internal/") ||
              fullPath === "/api/observability/internal/xconnect/identity"
            ) {
              surfaceLayer = "Internal S2S /v1/internal/*";
            } else if (fullPath === "/healthz" || fullPath === "/readyz") {
              surfaceLayer = "Edge/Router";
            }

            const cls = classifyAccountsRoute({
              method,
              path: fullPath,
              authMode,
              guards: activeGuards,
            });
            const line = lineNumberAt(fn.raw, fn.bodyStart + i);
            const handlerName = args[args.length - 1]?.startsWith("func(")
              ? "inline_handler"
              : args[args.length - 1];
            const noteParts = [];
            if (activeGuards.length > 0) {
              noteParts.push(`guards:${activeGuards.join(",")}`);
            }
            if (handlerName) {
              noteParts.push(`handler:${handlerName}`);
            }

            entries.push(
              makeEntry({
                repo: "accounts",
                kind: "backend_api",
                method,
                path: fullPath,
                sourceFile: `${fn.file}:${line}`,
                surfaceLayer,
                ssrBoundary: "none",
                authMode,
                coreV1Group: cls.coreV1Group,
                disposition: cls.disposition,
                coreV1Target: cls.coreV1Target,
                notes: noteParts.join("; "),
              }),
            );
          }
          i = paren.end;
          continue;
        }
      }

      // Detect helper calls like `registerAdminRoutes(apiGroup, h)` or `h.registerOverlayRoutes(overlayGroup)`
      const callMatch = body
        .slice(i)
        .match(/^(?:h\.)?([A-Za-z_]\w*)\s*\(/);
      if (callMatch && (i === 0 || /[\s;{}]/.test(body[i - 1]))) {
        const [full, targetFn] = callMatch;
        if (funcMap.has(targetFn) && targetFn !== fnName) {
          const parenStart = i + full.length - 1;
          const paren = extractBalanced(body, parenStart, "(", ")");
          if (paren) {
            const callArgs = splitTopLevelArgs(paren.text.slice(1, -1));
            const firstArg = callArgs[0]?.trim();
            const passCtx = vars.get(firstArg) ?? {
              prefix: "",
              authMode: "public",
            };
            const activeGuards = [
              ...inheritedGuards,
              ...ifGuardStack.map((g) => g.guard),
            ];
            walkGoFunction(targetFn, passCtx, activeGuards);
            i = paren.end;
            continue;
          }
        }
      }

      i++;
    }
  }

  walkGoFunction("RegisterRoutes", { prefix: "", authMode: "public" }, []);
  return entries;
}

// ---------------------------------------------------------------------------
// Scanner 3: Billing Service (`internal/httpapi/*.go`)
// ---------------------------------------------------------------------------

export function scanBillingService(reader) {
  const entries = [];
  if (!reader.available) return entries;

  const goFiles = reader
    .listFiles("internal/httpapi/")
    .filter((f) => f.endsWith(".go") && !f.endsWith("_test.go"))
    .sort();

  const fnSources = new Map();
  for (const file of goFiles) {
    const raw = reader.readFile(file);
    if (!raw) continue;
    for (const fn of extractGoFunctions(raw)) {
      fnSources.set(fn.name, { ...fn, file, raw });
    }
  }

  for (const file of goFiles) {
    const raw = reader.readFile(file);
    if (!raw) continue;
    const handleRe =
      /\b([A-Za-z_]\w*)\.(HandleFunc|Handle)\(\s*"([^"]+)"\s*,\s*([^)]+)\)/g;
    for (const match of raw.matchAll(handleRe)) {
      const routePath = normalizeUrlPath(match[3]);
      const targetExpr = match[4].trim();
      const line = lineNumberAt(raw, match.index);

      const handlerMethodName = targetExpr.match(/^h\.([A-Za-z_]\w*)$/)?.[1];
      const handlerBody = handlerMethodName
        ? fnSources.get(handlerMethodName)?.body ?? ""
        : "";

      let method = "GET";
      if (/http\.MethodPost/.test(handlerBody)) method = "POST";
      else if (/DebugTracingHandler/.test(targetExpr)) method = "ANY";

      const requiresToken =
        /Authorization|DebugTracingHandler/.test(handlerBody) ||
        /DebugTracingHandler/.test(targetExpr);
      const authMode = requiresToken ? "service_token" : "public";

      let coreV1Group = "Out-of-Scope/Static";
      let disposition = "observability_probe";
      let coreV1Target = null;
      let surfaceLayer = "Internal S2S /v1/internal/*";
      let notes = `handler:${targetExpr}`;

      if (routePath === "/healthz" || routePath === "/readyz" || routePath === "/api/ping") {
        surfaceLayer = "Edge/Router";
      } else if (routePath === "/internal/debug/tracing") {
        coreV1Group = "Usage & Audit";
        notes += "; token:INTERNAL_SERVICE_TOKEN";
      } else if (routePath === "/v1/ingest/snapshots" || routePath === "/v1/jobs/collect-and-rate") {
        coreV1Group = "Usage & Audit";
        disposition = "converge_to_core_v1";
        coreV1Target = "POST /v1/internal/usage/events";
        if (!requiresToken) notes += "; note:unauthenticated_job_trigger";
      } else if (routePath === "/v1/jobs/reconcile" || routePath === "/v1/status") {
        coreV1Group = "Provisioning & Entitlements";
        disposition = "converge_to_core_v1";
        coreV1Target = "GET /v1/tenants/{tid}/entitlements?product_id=";
        if (!requiresToken) notes += "; note:target_single_writer_reconcile";
      }

      entries.push(
        makeEntry({
          repo: "billing-service",
          kind: "backend_api",
          method,
          path: routePath,
          sourceFile: `${file}:${line}`,
          surfaceLayer,
          ssrBoundary: "none",
          authMode,
          coreV1Group,
          disposition,
          coreV1Target,
          notes,
        }),
      );
    }
  }

  return entries;
}

// ---------------------------------------------------------------------------
// Scanner 4: Content Service (`internal/http/*.go`)
// ---------------------------------------------------------------------------

export function scanContentService(reader) {
  const entries = [];
  if (!reader.available) return entries;

  const goFiles = reader
    .listFiles("internal/http/")
    .filter((f) => f.endsWith(".go") && !f.endsWith("_test.go"))
    .sort();

  const fnSources = new Map();
  for (const file of goFiles) {
    const raw = reader.readFile(file);
    if (!raw) continue;
    for (const fn of extractGoFunctions(raw)) {
      fnSources.set(fn.name, { ...fn, file, raw });
    }
  }

  for (const file of goFiles) {
    const raw = reader.readFile(file);
    if (!raw) continue;
    const handleRe =
      /\b(mux|api)\.(HandleFunc|Handle)\(\s*"([^"]+)"\s*,\s*([^)]+)\)/g;
    for (const match of raw.matchAll(handleRe)) {
      const routerVar = match[1];
      const rawPath = match[3];
      const targetExpr = match[4].trim();
      const line = lineNumberAt(raw, match.index);

      // Skip wrapper mount `mux.Handle("/api/", RequireServiceToken(...))`
      if (routerVar === "mux" && rawPath === "/api/") continue;

      const handlerName = targetExpr.match(/^a\.([A-Za-z_]\w*)$/)?.[1];
      const handlerBody = handlerName
        ? fnSources.get(handlerName)?.body ?? ""
        : "";

      let method = "GET";
      if (/http\.MethodPost/.test(handlerBody)) method = "POST";
      else if (/DebugTracingHandler/.test(targetExpr)) method = "ANY";

      const isTokenProtected =
        routerVar === "api" || /DebugTracingHandler/.test(targetExpr);
      const isProbe =
        rawPath === "/healthz" ||
        rawPath === "/readyz" ||
        rawPath === "/internal/debug/tracing";

      entries.push(
        makeEntry({
          repo: "content-service",
          kind: "backend_api",
          method,
          path: rawPath,
          sourceFile: `${file}:${line}`,
          surfaceLayer:
            routerVar === "api"
              ? "Internal S2S /v1/internal/*"
              : rawPath === "/internal/debug/tracing"
                ? "Internal S2S /v1/internal/*"
                : "Frontend SSR",
          ssrBoundary:
            rawPath.startsWith("/docs") || rawPath.startsWith("/blog")
              ? "content"
              : "none",
          authMode: isTokenProtected ? "service_token" : "public",
          coreV1Group: isProbe ? "Out-of-Scope/Static" : "Product-Owned",
          disposition: isProbe ? "observability_probe" : "keep_product_owned",
          coreV1Target: null,
          notes: `router:${routerVar}; handler:${targetExpr}`,
        }),
      );
    }
  }

  return entries;
}

// ---------------------------------------------------------------------------
// Scanner 5: Frontend Router (`src/routes.ts`)
// ---------------------------------------------------------------------------

function extractTsStringArray(sourceText, constName) {
  const re = new RegExp(`(?:export\\s+)?const\\s+${constName}\\s*=\\s*\\[([\\s\\S]*?)\\]`);
  const match = sourceText.match(re);
  if (!match) return [];
  const items = [];
  for (const m of match[1].matchAll(/"([^"]+)"|'([^']+)'/g)) {
    items.push(m[1] || m[2]);
  }
  return items;
}

export function scanFrontendRouter(reader) {
  const entries = [];
  const metadata = {
    boundaryPrefixes: {
      auth: [],
      content: [],
      console: [],
      workspace: [],
    },
    bffPaths: [],
    authApiPrefixes: [],
    staticSections: [],
  };

  if (!reader.available) return { entries, metadata };
  const raw = reader.readFile("src/routes.ts");
  if (!raw) return { entries, metadata };

  metadata.staticSections = extractTsStringArray(raw, "STATIC_SECTIONS");
  metadata.authApiPrefixes = extractTsStringArray(raw, "AUTH_API_PREFIXES");
  metadata.boundaryPrefixes.auth = extractTsStringArray(raw, "AUTH_PREFIXES");
  metadata.boundaryPrefixes.content = extractTsStringArray(raw, "CONTENT_PREFIXES");
  metadata.boundaryPrefixes.console = extractTsStringArray(raw, "CONSOLE_PREFIXES");
  metadata.boundaryPrefixes.workspace = extractTsStringArray(
    raw,
    "WORKSPACE_PREFIXES",
  );

  const bffConstants = [
    { name: "PORTAL_BFF_AUTH_PATHS", target: "ssr-auth" },
    { name: "PORTAL_BFF_AGENT_PATHS", target: "ssr-console" },
    { name: "PORTAL_BFF_ACCOUNT_PATHS", target: "ssr-console" },
    { name: "PORTAL_BFF_REFERRAL_PATHS", target: "ssr-console" },
    { name: "PORTAL_BFF_XCONNECT_ZERO_PATHS", target: "ssr-console" },
    { name: "PORTAL_BFF_GLOBAL_MESH_PATHS", target: "ssr-public" },
    { name: "PORTAL_BFF_WORKSPACE_PATHS", target: "ssr-workspace" },
  ];

  // Inline literals in routeForPath
  const mfaMatch = raw.match(/const\s+MFA_BFF_PREFIX\s*=\s*["']([^"']+)["']/);
  if (mfaMatch) {
    metadata.bffPaths.push({ path: mfaMatch[1], target: "ssr-auth", rule: "MFA_BFF_PREFIX" });
  }
  for (const { name, target } of bffConstants) {
    for (const p of extractTsStringArray(raw, name)) {
      metadata.bffPaths.push({ path: p, target, rule: name });
    }
  }

  // Inline operations/referral literals inside routeForPath
  const inlineOpsMatch = raw.match(/\[([^\]]+\/api\/operations\/[^\]]+)\]\.includes\(pathname\)/);
  if (inlineOpsMatch) {
    for (const m of inlineOpsMatch[1].matchAll(/["']([^"']+)["']/g)) {
      metadata.bffPaths.push({ path: m[1], target: "ssr-console", rule: "inline_operations" });
    }
  }
  if (raw.includes("'/api/referrals/campaign'")) {
    metadata.bffPaths.push({
      path: "/api/referrals/campaign",
      target: "ssr-public",
      rule: "inline_referral_campaign",
    });
  }

  const dispatchRules = [
    ...metadata.bffPaths.map((b) => ({
      path: b.path,
      ssrBoundary: b.target.replace(/^ssr-/, ""),
      notes: `worker_target:${b.target}; rule:${b.rule}`,
    })),
    ...metadata.authApiPrefixes.map((p) => ({
      path: `${p}/*`,
      ssrBoundary: "auth",
      notes: "worker_target:api-auth; precedence:after_portal_bff",
    })),
    ...metadata.boundaryPrefixes.auth.map((p) => ({
      path: `${p}*`,
      ssrBoundary: "auth",
      notes: "worker_target:ssr-auth; rule:AUTH_PREFIXES",
    })),
    ...metadata.boundaryPrefixes.content.map((p) => ({
      path: `${p}*`,
      ssrBoundary: "content",
      notes: `worker_target:ssr-content; rule:CONTENT_PREFIXES; static_sections:${metadata.staticSections.join(",")}`,
    })),
    ...metadata.boundaryPrefixes.console.map((p) => ({
      path: `${p}*`,
      ssrBoundary: "console",
      notes: "worker_target:ssr-console; rule:CONSOLE_PREFIXES",
    })),
    ...metadata.boundaryPrefixes.workspace.map((p) => ({
      path: `${p}*`,
      ssrBoundary: "workspace",
      notes: "worker_target:ssr-workspace; rule:WORKSPACE_PREFIXES",
    })),
    {
      path: "/.well-known/*",
      ssrBoundary: "public",
      notes: "worker_target:ssr-public; precedence:before_static_extension",
    },
    {
      path: "/api/*",
      ssrBoundary: "none",
      notes: "worker_target:api; fallback_for_non_bff_apis",
    },
    {
      path: "/_edge/*",
      ssrBoundary: "public",
      notes: "worker_target:ssr-*; rule:BOUNDARY_ASSET_ROUTES",
    },
    {
      path: "/*",
      ssrBoundary: "public",
      notes: "worker_target:ssr-public; fallback",
    },
  ];

  for (const rule of dispatchRules) {
    entries.push(
      makeEntry({
        repo: "frontend-router",
        kind: "edge_route",
        method: "ROUTE",
        path: rule.path,
        sourceFile: "src/routes.ts",
        surfaceLayer: "Edge/Router",
        ssrBoundary: rule.ssrBoundary,
        authMode: "public",
        coreV1Group: "Out-of-Scope/Static",
        disposition: "keep_edge_or_static",
        coreV1Target: null,
        notes: rule.notes,
      }),
    );
  }

  return { entries, metadata };
}

// ---------------------------------------------------------------------------
// Scanner 6: Observability (`xconnect-user-diagnostics-app`)
// ---------------------------------------------------------------------------

export function scanObservability(reader) {
  const entries = [];
  if (!reader.available) return entries;

  const basePluginDir = "grafana/plugins/xconnect-user-diagnostics-app";
  const pluginJsonRaw = reader.readFile(`${basePluginDir}/src/plugin.json`);
  let pluginId = "aiworkspace-xconnectuserdiagnostics-app";

  if (pluginJsonRaw) {
    try {
      const pluginJson = JSON.parse(pluginJsonRaw);
      if (pluginJson.id) pluginId = pluginJson.id;
      for (const inc of pluginJson.includes ?? []) {
        if (!inc.path) continue;
        const resolvedPath = inc.path.replace(/%PLUGIN_ID%/g, pluginId);
        entries.push(
          makeEntry({
            repo: "observability",
            kind: "observability_plugin",
            method: "PAGE",
            path: resolvedPath,
            sourceFile: `${basePluginDir}/src/plugin.json`,
            surfaceLayer: "Observability/Plugin",
            ssrBoundary: "none",
            authMode: inc.role === "Admin" ? "admin_rbac" : "oidc_jwt",
            coreV1Group: "Out-of-Scope/Static",
            disposition: "observability_probe",
            coreV1Target: null,
            notes: `plugin:${pluginId}; name:${inc.name ?? ""}`,
          }),
        );
      }
    } catch {
      // ignore malformed json
    }
  }

  const resourcesGoRaw = reader.readFile(`${basePluginDir}/pkg/plugin/resources.go`);
  if (resourcesGoRaw) {
    const routeRe = /mux\.HandleFunc\(\s*"([^"]+)"\s*,/g;
    for (const m of resourcesGoRaw.matchAll(routeRe)) {
      const subPath = m[1];
      const resourcePath = `/api/plugins/${pluginId}/resources${subPath}`;
      const line = lineNumberAt(resourcesGoRaw, m.index);
      entries.push(
        makeEntry({
          repo: "observability",
          kind: "observability_plugin",
          method: "POST",
          path: resourcePath,
          sourceFile: `${basePluginDir}/pkg/plugin/resources.go:${line}`,
          surfaceLayer: "Observability/Plugin",
          ssrBoundary: "none",
          authMode: "admin_rbac",
          coreV1Group: "Out-of-Scope/Static",
          disposition: "observability_probe",
          coreV1Target: null,
          notes: "grafana_call_resource; role:Admin",
        }),
      );
    }

    if (resourcesGoRaw.includes("/api/observability/internal/xconnect/identity")) {
      entries.push(
        makeEntry({
          repo: "observability",
          kind: "observability_plugin",
          method: "POST",
          path: "/api/observability/internal/xconnect/identity",
          sourceFile: `${basePluginDir}/pkg/plugin/resources.go`,
          surfaceLayer: "Observability/Plugin",
          ssrBoundary: "none",
          authMode: "scoped_token",
          coreV1Group: "Product-Owned",
          disposition: "observability_probe",
          coreV1Target: null,
          notes: "downstream_call:accounts; header:X-XConnect-Observability-Token",
        }),
      );
    }

    if (resourcesGoRaw.includes("/select/jaeger/api/traces")) {
      entries.push(
        makeEntry({
          repo: "observability",
          kind: "observability_plugin",
          method: "GET",
          path: "/select/jaeger/api/traces",
          sourceFile: `${basePluginDir}/pkg/plugin/resources.go`,
          surfaceLayer: "Observability/Plugin",
          ssrBoundary: "none",
          authMode: "service_token",
          coreV1Group: "Out-of-Scope/Static",
          disposition: "observability_probe",
          coreV1Target: null,
          notes: "downstream_call:VictoriaTraces; tag:xconnect.proxy_identity_ref",
        }),
      );
    }
  }

  return entries;
}

// ---------------------------------------------------------------------------
// Scanner 7: GitOps (`EdgeRoutingConfig` & Imported Grafana Dashboards)
// ---------------------------------------------------------------------------

export function parseEdgeRoutingYaml(yamlText) {
  if (!yamlText) return null;
  const lines = yamlText.split(/\r?\n/);

  let env = null;
  let mode = null;
  const ssr = [];
  const edgeGatewayBoundaries = [];

  let inMetadata = false;
  let inServerless = false;
  let inSsr = false;
  let inEdgeGateway = false;
  let inEgBoundaries = false;
  let currentSsr = null;
  let inRouteSuffixes = false;
  let currentEg = null;

  for (const line of lines) {
    if (/^\s*#/.test(line) || line.trim() === "") continue;

    if (/^metadata:\s*$/.test(line)) {
      inMetadata = true;
      inServerless = false;
      continue;
    }
    if (/^spec:\s*$/.test(line)) {
      inMetadata = false;
      continue;
    }
    if (inMetadata) {
      const mEnv = line.match(/^\s{2}environment:\s*(\S+)/);
      if (mEnv) env = mEnv[1];
      const mMode = line.match(/^\s{2}mode:\s*(\S+)/);
      if (mMode) mode = mMode[1];
    }

    if (/^\s{2}serverless:\s*$/.test(line)) {
      inServerless = true;
      inSsr = false;
      inEdgeGateway = false;
      continue;
    }
    if (inServerless && /^\s{2}[a-zA-Z0-9_]+:/.test(line) && !/^\s{2}serverless:/.test(line)) {
      inServerless = false;
      inSsr = false;
      inEdgeGateway = false;
      continue;
    }
    if (!inServerless) continue;

    if (/^\s{4}ssr:\s*$/.test(line)) {
      inSsr = true;
      inEdgeGateway = false;
      inEgBoundaries = false;
      currentSsr = null;
      continue;
    }
    if (/^\s{4}edge_gateway:\s*$/.test(line)) {
      inSsr = false;
      inEdgeGateway = true;
      inEgBoundaries = false;
      currentSsr = null;
      continue;
    }
    if (/^\s{4}[a-zA-Z0-9_]+:/.test(line)) {
      inSsr = false;
      inEdgeGateway = false;
      inEgBoundaries = false;
      continue;
    }

    if (inSsr) {
      const itemId = line.match(/^\s{6}-\s+id:\s*(\S+)/);
      if (itemId) {
        currentSsr = { id: itemId[1], worker_name: "", route_suffixes: [] };
        ssr.push(currentSsr);
        inRouteSuffixes = false;
        continue;
      }
      if (!currentSsr) continue;
      const wMatch = line.match(/^\s{8}worker_name:\s*(\S+)/);
      if (wMatch) {
        currentSsr.worker_name = wMatch[1];
        continue;
      }
      if (/^\s{8}route_suffixes:\s*$/.test(line)) {
        inRouteSuffixes = true;
        continue;
      }
      if (inRouteSuffixes) {
        const sMatch = line.match(/^\s{10}-\s+(\S+)/);
        if (sMatch) {
          currentSsr.route_suffixes.push(sMatch[1]);
        } else if (/^\s{8}[a-zA-Z0-9_]+:/.test(line)) {
          inRouteSuffixes = false;
        }
      }
    }

    if (inEdgeGateway) {
      if (/^\s{6}boundaries:\s*$/.test(line)) {
        inEgBoundaries = true;
        currentEg = null;
        continue;
      }
      if (/^\s{6}[a-zA-Z0-9_]+:/.test(line)) {
        inEgBoundaries = false;
        continue;
      }
      if (inEgBoundaries) {
        const itemId = line.match(/^\s{8}-\s+id:\s*(\S+)/);
        if (itemId) {
          currentEg = { id: itemId[1], worker_name: "", route: "" };
          edgeGatewayBoundaries.push(currentEg);
          continue;
        }
        if (!currentEg) continue;
        const wMatch = line.match(/^\s{10}worker_name:\s*(\S+)/);
        if (wMatch) currentEg.worker_name = wMatch[1];
        const rMatch = line.match(/^\s{10}route:\s*(\S+)/);
        if (rMatch) currentEg.route = rMatch[1];
      }
    }
  }

  return { environment: env, mode, ssr, edgeGatewayBoundaries };
}

export function parseGrafanaConfigMapDashboards(yamlText) {
  const dashboards = [];
  if (!yamlText) return dashboards;

  const lines = yamlText.split(/\r?\n/);
  let inData = false;
  let currentKey = null;
  let currentStartLine = 0;
  let bufferLines = [];
  let inQuoted = false;

  const flushCurrent = () => {
    if (!currentKey) return;
    const rawScalar = bufferLines.join("\n");
    const unescaped = unescapeYamlDoubleQuoted(rawScalar);
    try {
      const parsed = JSON.parse(unescaped);
      dashboards.push({
        key: currentKey,
        line: currentStartLine,
        dashboard: parsed,
      });
    } catch {
      dashboards.push({
        key: currentKey,
        line: currentStartLine,
        dashboard: null,
      });
    }
    currentKey = null;
    bufferLines = [];
    inQuoted = false;
  };

  for (let idx = 0; idx < lines.length; idx++) {
    const line = lines[idx];
    if (!inData) {
      if (/^data:\s*$/.test(line)) inData = true;
      continue;
    }
    if (/^[A-Za-z0-9_.-]+:/.test(line)) {
      flushCurrent();
      inData = false;
      continue;
    }

    if (!inQuoted) {
      const keyMatch = line.match(/^\s{2}([A-Za-z0-9_.-]+):\s*"(.*)$/);
      if (keyMatch) {
        currentKey = keyMatch[1];
        currentStartLine = idx + 1;
        const rest = keyMatch[2];
        // Check if single-line quoted scalar
        if (/(?<!\\)"\s*$/.test(rest)) {
          bufferLines = [rest.replace(/"\s*$/, "")];
          flushCurrent();
        } else {
          bufferLines = [rest];
          inQuoted = true;
        }
      }
    } else {
      // Check if closing quote appears at end of this line (unescaped `"`)
      let trailingBackslashesBeforeEndQuote = 0;
      const trimmedEnd = line.replace(/\s+$/, "");
      if (trimmedEnd.endsWith('"')) {
        for (
          let j = trimmedEnd.length - 2;
          j >= 0 && trimmedEnd[j] === "\\";
          j--
        ) {
          trailingBackslashesBeforeEndQuote++;
        }
        if (trailingBackslashesBeforeEndQuote % 2 === 0) {
          bufferLines.push(trimmedEnd.slice(0, -1));
          flushCurrent();
          continue;
        }
      }
      bufferLines.push(line);
    }
  }
  flushCurrent();
  return dashboards;
}

function collectDashboardSignals(dashboard) {
  const routes = new Set();
  const refs = new Set();
  if (!dashboard) return { routes: [], refs: [] };

  const textChunks = [];
  const visit = (node) => {
    if (!node) return;
    if (typeof node === "string") {
      textChunks.push(node);
      return;
    }
    if (Array.isArray(node)) {
      for (const item of node) visit(item);
      return;
    }
    if (typeof node === "object") {
      for (const val of Object.values(node)) visit(val);
    }
  };
  visit(dashboard.links);
  visit(dashboard.panels);

  const combined = textChunks.join("\n");
  for (const m of combined.matchAll(/(\/(?:a|api|select|v1)\/[A-Za-z0-9_./:-]+)/g)) {
    routes.add(m[1]);
  }
  for (const keyword of [
    "canary",
    "edge-gateway",
    "xhttp",
    "xconnect",
    "serverless",
    "hybrid",
    "caddy",
    "accounts",
  ]) {
    if (combined.toLowerCase().includes(keyword)) refs.add(keyword);
  }
  return {
    routes: [...routes].sort(),
    refs: [...refs].sort(),
  };
}

export function scanGitops(reader) {
  const entries = [];
  const metadata = {
    topologies: [],
  };
  if (!reader.available) return { entries, metadata };

  const topoFiles = reader
    .listFiles("topology/")
    .filter((f) => f.endsWith("/runtime-topology.yaml"))
    .sort();

  for (const file of topoFiles) {
    const raw = reader.readFile(file);
    const parsed = parseEdgeRoutingYaml(raw);
    if (!parsed) continue;
    const env = parsed.environment || file.split("/")[1] || "unknown";
    const mode = parsed.mode || file.split("/")[2] || "unknown";
    metadata.topologies.push({ file, environment: env, mode, ...parsed });

    for (const ssr of parsed.ssr) {
      entries.push(
        makeEntry({
          repo: "gitops",
          kind: "topology_boundary",
          method: "ROUTE",
          path: `/topology/${env}/${mode}/ssr/${ssr.id}`,
          sourceFile: file,
          surfaceLayer: "Edge/Router",
          ssrBoundary: ssr.id,
          authMode: "public",
          coreV1Group: "Out-of-Scope/Static",
          disposition: "keep_edge_or_static",
          coreV1Target: null,
          notes: `worker:${ssr.worker_name}; suffixes:${ssr.route_suffixes.join(",")}`,
        }),
      );
    }

    for (const eg of parsed.edgeGatewayBoundaries) {
      entries.push(
        makeEntry({
          repo: "gitops",
          kind: "topology_boundary",
          method: "ROUTE",
          path: `/topology/${env}/${mode}/edge-gateway/${eg.id}`,
          sourceFile: file,
          surfaceLayer: "Edge/Router",
          ssrBoundary: "none",
          authMode: eg.id === "admin" ? "admin_rbac" : "public",
          coreV1Group: "Out-of-Scope/Static",
          disposition: "keep_edge_or_static",
          coreV1Target: null,
          notes: `worker:${eg.worker_name}; route:${eg.route}`,
        }),
      );
    }
  }

  const grafanaPath =
    "services/platform-observability/prod/imported-grafana/source-grafana-general-0.yaml";
  const grafanaRaw = reader.readFile(grafanaPath);
  if (grafanaRaw) {
    for (const item of parseGrafanaConfigMapDashboards(grafanaRaw)) {
      const d = item.dashboard;
      const uid = d?.uid ?? item.key.replace(/\.json$/, "");
      const title = d?.title ?? item.key;
      const tags = Array.isArray(d?.tags) ? d.tags : [];
      const signals = collectDashboardSignals(d);
      const noteParts = [`key:${item.key}`, `title:${title}`];
      if (tags.length > 0) noteParts.push(`tags:${tags.join(",")}`);
      if (signals.routes.length > 0) {
        noteParts.push(`routes:${signals.routes.join(",")}`);
      }
      if (signals.refs.length > 0) {
        noteParts.push(`signals:${signals.refs.join(",")}`);
      }

      entries.push(
        makeEntry({
          repo: "gitops",
          kind: "observability_dashboard",
          method: "ROUTE",
          path: `/d/${uid}`,
          sourceFile: `${grafanaPath}:${item.line}`,
          surfaceLayer: "Observability/Plugin",
          ssrBoundary: "none",
          authMode: "admin_rbac",
          coreV1Group: "Out-of-Scope/Static",
          disposition: "observability_probe",
          coreV1Target: null,
          notes: noteParts.join("; "),
        }),
      );
    }
  }

  return { entries, metadata };
}

// ---------------------------------------------------------------------------
// Cross-Repo Boundary Drift Detector
// ---------------------------------------------------------------------------

export function detectBoundaryDrifts(portalMeta, routerMeta, gitopsMeta) {
  const drifts = [];

  const portalBoundarySuffixes = {};
  for (const [id, cfg] of Object.entries(portalMeta.boundaries ?? {})) {
    portalBoundarySuffixes[id] = (cfg?.route_suffixes ?? []).filter(
      (s) => typeof s === "string" && !s.startsWith("/_edge/") && s !== "/*",
    );
  }

  // 1. Compare portal cloudflare-boundaries.json vs frontend-router src/routes.ts
  for (const [boundaryId, suffixes] of Object.entries(portalBoundarySuffixes)) {
    const routerPrefixes = routerMeta.boundaryPrefixes?.[boundaryId];
    if (!routerPrefixes) continue;
    for (const suffix of suffixes) {
      const normalized = suffix.endsWith("*") ? suffix.slice(0, -1) : suffix;
      if (!routerPrefixes.includes(normalized)) {
        drifts.push({
          type: "ssr_prefix_missing_in_frontend_router",
          boundary: boundaryId,
          prefix: suffix,
          expectedIn: "frontend-router:src/routes.ts",
          declaredIn: "portal:config/cloudflare-boundaries.json",
        });
      }
    }
    for (const rp of routerPrefixes) {
      const wildcard = `${rp}*`;
      if (!suffixes.includes(wildcard) && !suffixes.includes(rp)) {
        drifts.push({
          type: "ssr_prefix_missing_in_portal_config",
          boundary: boundaryId,
          prefix: wildcard,
          expectedIn: "portal:config/cloudflare-boundaries.json",
          declaredIn: "frontend-router:src/routes.ts",
        });
      }
    }
  }

  // 2. Compare portal cloudflare-boundaries.json vs gitops EdgeRoutingConfig
  for (const topo of gitopsMeta.topologies ?? []) {
    if (!topo.ssr || topo.ssr.length === 0) continue;
    for (const ssr of topo.ssr) {
      const portalSuffixes = portalBoundarySuffixes[ssr.id] ?? [];
      const topoSuffixes = (ssr.route_suffixes ?? []).filter(
        (s) => !s.startsWith("/_edge/") && s !== "/*",
      );
      for (const expected of portalSuffixes) {
        if (!topoSuffixes.includes(expected)) {
          drifts.push({
            type: "ssr_prefix_missing_in_gitops_topology",
            boundary: ssr.id,
            prefix: expected,
            environment: topo.environment,
            mode: topo.mode,
            expectedIn: `gitops:${topo.file}`,
            declaredIn: "portal:config/cloudflare-boundaries.json",
          });
        }
      }
    }
  }

  // 3. Compare portal ssr-bff-boundaries.mjs vs frontend-router PORTAL_BFF_* dispatch
  if ((routerMeta.bffPaths ?? []).length > 0) {
    for (const bff of portalMeta.portalBffRoutes ?? []) {
      if (bff.ssrBoundary === "none") continue;
      const catchAllIdx = bff.urlPath.indexOf("/[");
      const catchAllBase =
        catchAllIdx !== -1 ? bff.urlPath.slice(0, catchAllIdx) : null;
      const matchedRouterRule = routerMeta.bffPaths.find(
        (rp) =>
          bff.urlPath === rp.path ||
          bff.urlPath.startsWith(`${rp.path}/`) ||
          (catchAllBase !== null &&
            (rp.path === catchAllBase || rp.path.startsWith(`${catchAllBase}/`))),
      );
      if (!matchedRouterRule) {
        drifts.push({
          type: "portal_bff_missing_in_frontend_router",
          boundary: bff.ssrBoundary,
          prefix: bff.urlPath,
          expectedIn: "frontend-router:src/routes.ts",
          declaredIn: `portal:src/app/${bff.relFromApp}`,
        });
      } else {
        const routerBoundary = matchedRouterRule.target.replace(/^ssr-/, "");
        if (routerBoundary !== bff.ssrBoundary) {
          drifts.push({
            type: "portal_bff_boundary_mismatch",
            boundary: bff.ssrBoundary,
            prefix: bff.urlPath,
            expectedIn: `frontend-router:${matchedRouterRule.target}`,
            declaredIn: `portal:scripts/ssr-bff-boundaries.mjs (${bff.ssrBoundary})`,
          });
        }
      }
    }
  }

  return drifts.sort((a, b) =>
    JSON.stringify(a).localeCompare(JSON.stringify(b)),
  );
}

// ---------------------------------------------------------------------------
// Aggregation & Deterministic Output (JSON + Markdown)
// ---------------------------------------------------------------------------

function sortEntries(entries) {
  return [...entries].sort((a, b) => {
    if (a.repo !== b.repo) return a.repo.localeCompare(b.repo);
    if (a.path !== b.path) return a.path.localeCompare(b.path);
    if (a.method !== b.method) return a.method.localeCompare(b.method);
    return a.id.localeCompare(b.id);
  });
}

function countBy(items, keyFn) {
  const counts = {};
  for (const item of items) {
    const key = keyFn(item);
    counts[key] = (counts[key] ?? 0) + 1;
  }
  return Object.fromEntries(
    Object.entries(counts).sort((a, b) => a[0].localeCompare(b[0])),
  );
}

export function discoverSurfaceInventory(options = {}) {
  const portalDir = path.resolve(options.portalDir ?? DEFAULT_PORTAL_DIR);
  const parentDir = path.dirname(portalDir);
  const gitRef = options.gitRef ?? null;

  const repoConfigs = [
    { name: "portal", dir: portalDir, required: true },
    {
      name: "accounts",
      dir: options.accountsDir
        ? path.resolve(options.accountsDir)
        : path.join(parentDir, "accounts"),
      required: Boolean(options.accountsDir),
    },
    {
      name: "billing-service",
      dir: options.billingDir
        ? path.resolve(options.billingDir)
        : path.join(parentDir, "billing-service"),
      required: Boolean(options.billingDir),
    },
    {
      name: "content-service",
      dir: options.contentDir
        ? path.resolve(options.contentDir)
        : path.join(parentDir, "content-service"),
      required: Boolean(options.contentDir),
    },
    {
      name: "frontend-router",
      dir: options.frontendRouterDir
        ? path.resolve(options.frontendRouterDir)
        : path.join(parentDir, "frontend-router"),
      required: Boolean(options.frontendRouterDir),
    },
    {
      name: "observability",
      dir: options.observabilityDir
        ? path.resolve(options.observabilityDir)
        : path.join(parentDir, "observability"),
      required: Boolean(options.observabilityDir),
    },
    {
      name: "gitops",
      dir: options.gitopsDir
        ? path.resolve(options.gitopsDir)
        : path.join(parentDir, "gitops"),
      required: Boolean(options.gitopsDir),
    },
  ];

  const readers = {};
  const generatedFromRefs = {};
  const missingSources = [];
  const nonMainSources = [];

  for (const cfg of repoConfigs) {
    const reader = createSourceReader(cfg.name, cfg.dir, gitRef);
    readers[cfg.name] = reader;
    if (!reader.available) {
      missingSources.push(cfg.name);
    } else {
      generatedFromRefs[cfg.name] = reader.refInfo;
      if (!isMainRef(reader.refInfo)) {
        nonMainSources.push({
          repo: cfg.name,
          ref: reader.refInfo.ref,
          commit: reader.refInfo.commit,
        });
      }
    }
  }

  if (options.failOnMissingSources && missingSources.length > 0) {
    throw new Error(
      `Missing required discovery sources: ${missingSources.join(", ")}`,
    );
  }
  if (!readers.portal.available) {
    throw new Error(`Portal directory is unavailable: ${portalDir}`);
  }

  const portalRes = scanPortal(readers.portal);
  const accountsEntries = scanAccounts(readers.accounts);
  const billingEntries = scanBillingService(readers["billing-service"]);
  const contentEntries = scanContentService(readers["content-service"]);
  const routerRes = scanFrontendRouter(readers["frontend-router"]);
  const obsEntries = scanObservability(readers.observability);
  const gitopsRes = scanGitops(readers.gitops);

  const rawEntries = [
    ...portalRes.entries,
    ...accountsEntries,
    ...billingEntries,
    ...contentEntries,
    ...routerRes.entries,
    ...obsEntries,
    ...gitopsRes.entries,
  ];
  const entries = sortEntries(rawEntries);
  const boundaryDrifts = detectBoundaryDrifts(
    portalRes.metadata,
    routerRes.metadata,
    gitopsRes.metadata,
  );

  const sortedRefs = Object.fromEntries(
    Object.entries(generatedFromRefs).sort((a, b) => a[0].localeCompare(b[0])),
  );

  return {
    schemaVersion: SCHEMA_VERSION,
    generatedFromRefs: sortedRefs,
    summary: {
      total: entries.length,
      byRepo: countBy(entries, (e) => e.repo),
      bySurfaceLayer: countBy(entries, (e) => e.surfaceLayer),
      byCoreV1Group: countBy(entries, (e) => e.coreV1Group),
      byDisposition: countBy(entries, (e) => e.disposition),
      missingSources: missingSources.sort(),
      nonMainSources: nonMainSources.sort((a, b) =>
        a.repo.localeCompare(b.repo),
      ),
      boundaryDrifts,
    },
    entries,
  };
}

function mdEscape(val) {
  return String(val ?? "")
    .replace(/\|/g, "\\|")
    .replace(/\r?\n/g, " ");
}

export function formatInventoryMarkdown(inventory) {
  const { summary, generatedFromRefs, entries } = inventory;
  const lines = [];

  lines.push("---");
  lines.push("title: Core API v1 全量路由、SSR 与后端 API 动态盘点清单");
  lines.push("slug: core-api-v1-surface-inventory");
  lines.push("---");
  lines.push("");
  lines.push("# Core API v1 全量路由、SSR 与后端 API 动态盘点清单");
  lines.push("");
  lines.push(
    "> 本文档由 `portal/scripts/discover-surface-inventory.mjs` 自动生成，严禁手工修改条目；任何路由、SSR Boundary、Worker 规则或后端 API 变更均应重新运行扫描脚本刷新。",
  );
  lines.push("");
  lines.push("## 1. 扫描来源与基线校验（Provenance）");
  lines.push("");
  lines.push(`- Schema Version: \`${inventory.schemaVersion}\``);
  lines.push(`- Total Discovered Surfaces: **${summary.total}**`);
  lines.push(
    `- Missing Sources: ${summary.missingSources.length > 0 ? summary.missingSources.map((s) => `\`${s}\``).join(", ") : "无"}`,
  );
  lines.push(
    `- Non-Main Sources: ${summary.nonMainSources.length > 0 ? summary.nonMainSources.map((s) => `\`${s.repo}\` (${s.ref} @ ${s.commit})`).join(", ") : "无（全部命中主线基线）"}`,
  );
  lines.push("");
  lines.push("| Repository | Ref | Commit | Source Type |");
  lines.push("| --- | --- | --- | --- |");
  for (const [repo, info] of Object.entries(generatedFromRefs)) {
    lines.push(
      `| \`${repo}\` | \`${info.ref}\` | \`${info.commit}\` | \`${info.sourceType}\` |`,
    );
  }
  lines.push("");

  lines.push("## 2. 分层与收敛处置汇总");
  lines.push("");
  lines.push("### 2.1 按仓库统计");
  lines.push("");
  lines.push("| Repository | Count |");
  lines.push("| --- | ---: |");
  for (const [k, v] of Object.entries(summary.byRepo)) {
    lines.push(`| \`${k}\` | ${v} |`);
  }
  lines.push("");

  lines.push("### 2.2 按调用面分层（3-Layer + Edge/Observability）");
  lines.push("");
  lines.push("| Surface Layer | Count |");
  lines.push("| --- | ---: |");
  for (const [k, v] of Object.entries(summary.bySurfaceLayer)) {
    lines.push(`| ${mdEscape(k)} | ${v} |`);
  }
  lines.push("");

  lines.push("### 2.3 按 Core API v1 领域分组与处置结论");
  lines.push("");
  lines.push("| Core API v1 Group | Count |");
  lines.push("| --- | ---: |");
  for (const [k, v] of Object.entries(summary.byCoreV1Group)) {
    lines.push(`| ${mdEscape(k)} | ${v} |`);
  }
  lines.push("");
  lines.push("| Disposition | Count |");
  lines.push("| --- | ---: |");
  for (const [k, v] of Object.entries(summary.byDisposition)) {
    lines.push(`| \`${k}\` | ${v} |`);
  }
  lines.push("");

  lines.push("## 3. 跨仓库边界漂移告警（Boundary Drifts）");
  lines.push("");
  if (summary.boundaryDrifts.length === 0) {
    lines.push("未检测到边界配置漂移。");
  } else {
    lines.push(
      "| Type | Boundary | Prefix / Path | Declared In | Expected / Missing In | Scope |",
    );
    lines.push("| --- | --- | --- | --- | --- | --- |");
    for (const d of summary.boundaryDrifts) {
      const scope = d.environment ? `${d.environment}/${d.mode}` : "global";
      lines.push(
        `| \`${d.type}\` | \`${d.boundary}\` | \`${mdEscape(d.prefix)}\` | \`${mdEscape(d.declaredIn)}\` | \`${mdEscape(d.expectedIn)}\` | \`${scope}\` |`,
      );
    }
  }
  lines.push("");

  lines.push("## 4. 全量表面盘点明细（按仓库分组）");
  lines.push("");
  for (const repo of REPO_ORDER) {
    const repoEntries = entries.filter((e) => e.repo === repo);
    if (repoEntries.length === 0) continue;
    lines.push(`### 4.${REPO_ORDER.indexOf(repo) + 1} \`${repo}\` (${repoEntries.length})`);
    lines.push("");
    lines.push(
      "| Method | Path | Kind | Surface Layer | SSR Boundary | Auth Mode | Core v1 Group | Disposition | Core v1 Target | Source | Notes |",
    );
    lines.push(
      "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |",
    );
    for (const e of repoEntries) {
      lines.push(
        `| \`${e.method}\` | \`${mdEscape(e.path)}\` | \`${e.kind}\` | ${mdEscape(e.surfaceLayer)} | \`${e.ssrBoundary}\` | \`${e.authMode}\` | ${mdEscape(e.coreV1Group)} | \`${e.disposition}\` | ${e.coreV1Target ? `\`${mdEscape(e.coreV1Target)}\`` : "—"} | \`${mdEscape(e.sourceFile)}\` | ${mdEscape(e.notes)} |`,
      );
    }
    lines.push("");
  }

  return lines.join("\n");
}

// ---------------------------------------------------------------------------
// CLI Entrypoint
// ---------------------------------------------------------------------------

export function parseCliArgs(argv) {
  const args = {
    portalDir: DEFAULT_PORTAL_DIR,
    accountsDir: null,
    billingDir: null,
    contentDir: null,
    frontendRouterDir: null,
    observabilityDir: null,
    gitopsDir: null,
    gitRef: null,
    format: "json",
    out: null,
    failOnMissingSources: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    const next = () => {
      if (i + 1 >= argv.length) {
        throw new Error(`Missing value for flag ${token}`);
      }
      return argv[++i];
    };
    switch (token) {
      case "--portal-dir":
        args.portalDir = next();
        break;
      case "--accounts-dir":
        args.accountsDir = next();
        break;
      case "--billing-dir":
        args.billingDir = next();
        break;
      case "--content-dir":
        args.contentDir = next();
        break;
      case "--frontend-router-dir":
        args.frontendRouterDir = next();
        break;
      case "--observability-dir":
        args.observabilityDir = next();
        break;
      case "--gitops-dir":
        args.gitopsDir = next();
        break;
      case "--git-ref":
        args.gitRef = next();
        break;
      case "--format": {
        const fmt = next();
        if (fmt !== "json" && fmt !== "md") {
          throw new Error(`Unsupported --format "${fmt}" (expected json|md)`);
        }
        args.format = fmt;
        break;
      }
      case "--out":
        args.out = next();
        break;
      case "--fail-on-missing-sources":
        args.failOnMissingSources = true;
        break;
      case "--help":
      case "-h":
        console.log(
          [
            "Usage: node scripts/discover-surface-inventory.mjs [options]",
            "",
            "Options:",
            "  --portal-dir <path>",
            "  --accounts-dir <path>",
            "  --billing-dir <path>",
            "  --content-dir <path>",
            "  --frontend-router-dir <path>",
            "  --observability-dir <path>",
            "  --gitops-dir <path>",
            "  --git-ref <ref>              Read files from git ref (e.g. origin/main)",
            "  --format <json|md>           Output format (default: json)",
            "  --out <path>                 Write output to file instead of stdout",
            "  --fail-on-missing-sources    Exit non-zero if any source repo is missing",
          ].join("\n"),
        );
        process.exit(0);
        break;
      default:
        throw new Error(`Unknown CLI flag: ${token}`);
    }
  }
  return args;
}

async function main() {
  const args = parseCliArgs(process.argv.slice(2));
  const inventory = discoverSurfaceInventory(args);
  const rendered =
    args.format === "md"
      ? formatInventoryMarkdown(inventory)
      : `${JSON.stringify(inventory, null, 2)}\n`;

  if (args.out) {
    const outPath = path.resolve(args.out);
    await mkdir(path.dirname(outPath), { recursive: true });
    await writeFile(outPath, rendered, "utf8");
  } else {
    process.stdout.on("error", (err) => {
      if (err?.code === "EPIPE") process.exit(0);
    });
    process.stdout.write(rendered);
  }
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  main().catch((err) => {
    console.error(`[discover-surface-inventory] ${err?.message ?? err}`);
    process.exit(1);
  });
}
