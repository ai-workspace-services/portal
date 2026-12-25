#!/usr/bin/env node
/**
 * Dynamic Route, SSR & Backend API Discovery Tool (`Core API v1` Convergence).
 *
 * Scans:
 *   Core 7 repos:
 *   1. `portal` (Next.js pages, API/protocol route handlers, middleware,
 *      cloudflare-boundaries.json, ssr-boundary-routes, ssr-bff-boundaries,
 *      builtinExtensions + capabilities.generated.ts, feature_flags.yaml,
 *      MCP tools & A2A agent cards)
 *   2. `accounts` (Go Gin route groups, guards, auth middleware, webhooks, DB contracts)
 *   3. `billing-service` (Go net/http ServeMux routes, webhooks, DB contracts)
 *   4. `content-service` (Go net/http ServeMux public & /api/v1 routes)
 *   5. `frontend-router` (Cloudflare Worker edge dispatch & static sections)
 *   6. `observability` (Grafana plugin xconnect-user-diagnostics-app)
 *   7. `gitops` (EdgeRoutingConfig runtime-topology.yaml & Grafana dashboards)
 *
 *   Extended interface categories (optional sibling/flag repos & cross-repo scanners):
 *   - Webhook / Async Callbacks & Event Contracts (`webhook_callback`, `workflow_dispatch`)
 *   - Additional Independent Backend / Edge Service APIs (`xconnect-controller`,
 *     `marketing-email-service`, `task-session-orchestrator`, `fluxgate`, `ai-aggregator-gateway`)
 *   - Non-HTTP Interface Surfaces (`mcp_tool`, `client_protocol`, `db_contract`)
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

export const SCHEMA_VERSION = "1.1.0";

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_PORTAL_DIR = path.resolve(SCRIPT_DIR, "..");

const CORE_REPO_ORDER = [
  "portal",
  "accounts",
  "billing-service",
  "content-service",
  "frontend-router",
  "observability",
  "gitops",
];

const EXTENDED_REPO_ORDER = [
  "xconnect-controller",
  "marketing-email-service",
  "task-session-orchestrator",
  "fluxgate",
  "ai-aggregator-gateway",
  "xconnect-one",
  "xconnect-app",
  "xworkmate-app",
  ".github",
];

const REPO_ORDER = [...CORE_REPO_ORDER, ...EXTENDED_REPO_ORDER];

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
      entry.name === "out" ||
      entry.name === "target" ||
      entry.name === ".dart_tool" ||
      entry.name === "build" ||
      entry.name === "vendor" ||
      entry.name === ".turbo"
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
    extendedCategory: fields.extendedCategory ?? null,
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

function detectWebhookCallbackInfo(routePath, handlerExpr = "", handlerBody = "") {
  const lowerPath = String(routePath ?? "").toLowerCase();
  const lowerExpr = String(handlerExpr ?? "").toLowerCase();
  const lowerBody = String(handlerBody ?? "").toLowerCase();

  const isStripeWebhook =
    (lowerPath.includes("stripe") && lowerPath.includes("webhook")) ||
    lowerExpr.includes("stripewebhook");
  if (isStripeWebhook) {
    const notes = [
      "webhook:stripe",
      "sig_verify:Stripe-Signature/HMAC-SHA256",
      "idempotency:event_id_dedup",
    ];
    if (lowerBody.includes("beginstripewebhookevent") || lowerBody.includes("idempoten")) {
      notes.push("idempotency_verified_in_code:true");
    }
    return {
      provider: "stripe",
      notes,
    };
  }

  const isAppleNotification =
    (lowerPath.includes("apple") &&
      (lowerPath.includes("notification") || lowerPath.includes("webhook"))) ||
    lowerPath.includes("/iap/notification") ||
    lowerExpr.includes("applenotification");
  if (isAppleNotification) {
    const notes = [
      "webhook:apple_iap",
      "sig_verify:JWS_x5c_AppStore",
      "idempotency:notification_uuid_dedup",
    ];
    if (lowerBody.includes("notificationuuid") || lowerBody.includes("signedpayload")) {
      notes.push("idempotency_verified_in_code:true");
    }
    return {
      provider: "apple_iap",
      notes,
    };
  }

  if (lowerPath.includes("/webhook") || lowerPath.includes("/callbacks/")) {
    return {
      provider: "generic",
      notes: [
        "webhook:generic",
        "sig_verify:s2s_signature_required",
        "idempotency:replay_guard_required",
      ],
    };
  }

  return null;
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
            const handlerFnName = handlerName?.match(/^(?:h\.)?([A-Za-z_]\w*)$/)?.[1];
            const handlerBody = handlerFnName
              ? funcMap.get(handlerFnName)?.body ?? ""
              : "";
            const webhookInfo = detectWebhookCallbackInfo(
              fullPath,
              handlerName,
              handlerBody,
            );
            const noteParts = [];
            if (activeGuards.length > 0) {
              noteParts.push(`guards:${activeGuards.join(",")}`);
            }
            if (handlerName) {
              noteParts.push(`handler:${handlerName}`);
            }
            if (webhookInfo) {
              noteParts.push(...webhookInfo.notes);
            }

            entries.push(
              makeEntry({
                repo: "accounts",
                kind: webhookInfo ? "webhook_callback" : "backend_api",
                extendedCategory: webhookInfo ? "webhook_async_event" : null,
                method,
                path: fullPath,
                sourceFile: `${fn.file}:${line}`,
                surfaceLayer: webhookInfo
                  ? "Internal S2S /v1/internal/*"
                  : surfaceLayer,
                ssrBoundary: "none",
                authMode: webhookInfo ? "webhook_signature" : authMode,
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
      const rawPattern = match[3].trim();
      const patternMethodMatch = rawPattern.match(
        /^(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\s+(.+)$/,
      );
      const routePath = normalizeUrlPath(
        patternMethodMatch ? patternMethodMatch[2] : rawPattern,
      );
      const targetExpr = match[4].trim();
      const line = lineNumberAt(raw, match.index);

      const handlerMethodName = targetExpr.match(/^h\.([A-Za-z_]\w*)$/)?.[1];
      const handlerBody = handlerMethodName
        ? fnSources.get(handlerMethodName)?.body ?? ""
        : "";

      let method = patternMethodMatch ? patternMethodMatch[1] : "GET";
      if (!patternMethodMatch) {
        if (/http\.MethodPost/.test(handlerBody)) method = "POST";
        else if (/DebugTracingHandler/.test(targetExpr)) method = "ANY";
      }

      const webhookInfo = detectWebhookCallbackInfo(
        routePath,
        targetExpr,
        handlerBody,
      );

      const requiresToken =
        /Authorization|DebugTracingHandler/.test(handlerBody) ||
        /DebugTracingHandler/.test(targetExpr);
      const authMode = webhookInfo
        ? "webhook_signature"
        : requiresToken
          ? "service_token"
          : "public";

      let coreV1Group = "Out-of-Scope/Static";
      let disposition = "observability_probe";
      let coreV1Target = null;
      let surfaceLayer = "Internal S2S /v1/internal/*";
      let notes = `handler:${targetExpr}`;

      if (webhookInfo) {
        coreV1Group = "Provisioning & Entitlements";
        disposition = "keep_product_owned";
        coreV1Target = "POST /v1/internal/entitlements/grants";
        notes += `; ${webhookInfo.notes.join("; ")}`;
      } else if (routePath === "/healthz" || routePath === "/readyz" || routePath === "/api/ping") {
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
          kind: webhookInfo ? "webhook_callback" : "backend_api",
          extendedCategory: webhookInfo ? "webhook_async_event" : null,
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
// Extended Scanner A: GitHub Actions Workflow & Repository Dispatches
// ---------------------------------------------------------------------------

export function parseWorkflowDispatches(yamlText) {
  const result = {
    workflowName: "",
    workflowDispatch: null,
    repositoryDispatches: [],
  };
  if (!yamlText) return result;

  const lines = yamlText.split(/\r?\n/);
  for (const line of lines) {
    const nameMatch = line.match(/^name:\s*["']?([^"'#]+?)["']?\s*(?:#.*)?$/);
    if (nameMatch) {
      result.workflowName = nameMatch[1].trim();
      break;
    }
  }

  let inOn = false;
  let onIndent = 0;
  let activeTrigger = null;
  let triggerIndent = 0;
  let inInputs = false;
  let inputsIndent = 0;
  let inputKeyIndent = null;
  let inRepoTypes = false;
  let repoTypesIndent = 0;
  let sawRepoDispatch = false;
  let repoDispatchLine = 1;

  for (let idx = 0; idx < lines.length; idx++) {
    const rawLine = lines[idx];
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;

    const indent = rawLine.search(/\S/);

    // Inline `on: workflow_dispatch` or `on: [push, workflow_dispatch]`
    if (indent === 0 && /^on:\s*\S/.test(rawLine)) {
      const rest = rawLine.replace(/^on:\s*/, "").replace(/#.*$/, "").trim();
      if (/\bworkflow_dispatch\b/.test(rest)) {
        result.workflowDispatch = { line: idx + 1, inputs: [] };
      }
      if (/\brepository_dispatch\b/.test(rest)) {
        sawRepoDispatch = true;
        repoDispatchLine = idx + 1;
      }
      inOn = false;
      continue;
    }

    if (indent === 0 && /^on:\s*(?:#.*)?$/.test(rawLine)) {
      inOn = true;
      onIndent = 0;
      activeTrigger = null;
      inInputs = false;
      inRepoTypes = false;
      continue;
    }

    if (inOn && indent <= onIndent) {
      inOn = false;
      activeTrigger = null;
      inInputs = false;
      inRepoTypes = false;
      continue;
    }

    if (!inOn) continue;

    // Reset sub-sections when indentation decreases
    if (activeTrigger && indent <= triggerIndent) {
      activeTrigger = null;
      inInputs = false;
      inRepoTypes = false;
    }
    if (inInputs && indent <= inputsIndent) {
      inInputs = false;
      inputKeyIndent = null;
    }
    if (inRepoTypes && indent <= repoTypesIndent) {
      inRepoTypes = false;
    }

    const wdMatch = trimmed.match(/^workflow_dispatch:\s*(?:#.*)?$/);
    if (wdMatch && !activeTrigger) {
      activeTrigger = "workflow_dispatch";
      triggerIndent = indent;
      if (!result.workflowDispatch) {
        result.workflowDispatch = { line: idx + 1, inputs: [] };
      }
      continue;
    }

    const rdMatch = trimmed.match(/^repository_dispatch:\s*(?:#.*)?$/);
    if (rdMatch && !activeTrigger) {
      activeTrigger = "repository_dispatch";
      triggerIndent = indent;
      sawRepoDispatch = true;
      repoDispatchLine = idx + 1;
      continue;
    }

    if (activeTrigger === "workflow_dispatch") {
      if (/^inputs:\s*(?:#.*)?$/.test(trimmed)) {
        inInputs = true;
        inputsIndent = indent;
        inputKeyIndent = null;
        continue;
      }
      if (inInputs && indent > inputsIndent) {
        if (inputKeyIndent === null) inputKeyIndent = indent;
        if (indent === inputKeyIndent) {
          const inputKey = trimmed.match(/^([A-Za-z0-9_-]+):\s*/);
          if (inputKey && result.workflowDispatch) {
            result.workflowDispatch.inputs.push(inputKey[1]);
          }
        }
      }
    }

    if (activeTrigger === "repository_dispatch") {
      const inlineTypes = trimmed.match(/^types:\s*\[([^\]]*)\]/);
      if (inlineTypes) {
        for (const item of inlineTypes[1].split(",")) {
          const clean = item.trim().replace(/^["']|["']$/g, "");
          if (clean) {
            result.repositoryDispatches.push({ type: clean, line: idx + 1 });
          }
        }
        continue;
      }
      const singleType = trimmed.match(/^types:\s*["']?([A-Za-z0-9_.:/-]+)["']?\s*(?:#.*)?$/);
      if (singleType) {
        result.repositoryDispatches.push({ type: singleType[1], line: idx + 1 });
        continue;
      }
      if (/^types:\s*(?:#.*)?$/.test(trimmed)) {
        inRepoTypes = true;
        repoTypesIndent = indent;
        continue;
      }
      if (inRepoTypes) {
        const itemMatch = trimmed.match(/^-\s*["']?([^"'#]+?)["']?\s*(?:#.*)?$/);
        if (itemMatch) {
          result.repositoryDispatches.push({
            type: itemMatch[1].trim(),
            line: idx + 1,
          });
        }
      }
    }
  }

  if (sawRepoDispatch && result.repositoryDispatches.length === 0) {
    result.repositoryDispatches.push({ type: "*", line: repoDispatchLine });
  }

  return result;
}

export function scanWorkflowDispatches(reader) {
  const entries = [];
  if (!reader.available) return entries;

  const wfFiles = reader
    .listFiles(".github/workflows/")
    .filter((f) => /\.ya?ml$/i.test(f))
    .sort();

  for (const file of wfFiles) {
    const raw = reader.readFile(file);
    if (!raw) continue;
    const parsed = parseWorkflowDispatches(raw);
    const filename = path.basename(file);

    for (const rd of parsed.repositoryDispatches) {
      const noteParts = [
        "trigger:repository_dispatch",
        `event_type:${rd.type}`,
      ];
      if (parsed.workflowName) noteParts.push(`workflow:${parsed.workflowName}`);
      entries.push(
        makeEntry({
          repo: reader.repo,
          kind: "workflow_dispatch",
          extendedCategory: "webhook_async_event",
          method: "EVENT",
          path: `/workflows/${filename}#repository_dispatch:${rd.type}`,
          sourceFile: `${file}:${rd.line}`,
          surfaceLayer: "Async/Workflow",
          ssrBoundary: "none",
          authMode: "github_token",
          coreV1Group: "Out-of-Scope/Static",
          disposition: "keep_edge_or_static",
          coreV1Target: null,
          notes: noteParts.join("; "),
        }),
      );
    }

    if (parsed.workflowDispatch) {
      const inputs = [...new Set(parsed.workflowDispatch.inputs)].sort();
      const noteParts = [
        "trigger:workflow_dispatch",
        `inputs:${inputs.length > 0 ? inputs.join(",") : "none"}`,
      ];
      if (parsed.workflowName) noteParts.push(`workflow:${parsed.workflowName}`);
      entries.push(
        makeEntry({
          repo: reader.repo,
          kind: "workflow_dispatch",
          extendedCategory: "webhook_async_event",
          method: "DISPATCH",
          path: `/workflows/${filename}#workflow_dispatch`,
          sourceFile: `${file}:${parsed.workflowDispatch.line}`,
          surfaceLayer: "Async/Workflow",
          ssrBoundary: "none",
          authMode: "github_token",
          coreV1Group: "Out-of-Scope/Static",
          disposition: "keep_edge_or_static",
          coreV1Target: null,
          notes: noteParts.join("; "),
        }),
      );
    }
  }

  return entries;
}

// ---------------------------------------------------------------------------
// Extended Scanner B: Independent Go / Worker / Rust-Pingora / AI Services
// ---------------------------------------------------------------------------

function scanHonoWorkerRoutes(reader, { repo, extendedCategory = "independent_service_api" }) {
  const entries = [];
  if (!reader.available) return entries;

  const workerFiles = reader
    .listFiles("workers/")
    .filter(
      (f) =>
        /\.(ts|tsx|js|mjs)$/.test(f) &&
        !f.includes(".test.") &&
        !f.includes(".spec.") &&
        !f.includes("/test/"),
    )
    .sort();

  const seen = new Set();
  for (const file of workerFiles) {
    const raw = reader.readFile(file);
    if (!raw) continue;
    const routeRe =
      /\b(?:app|router)\.(get|post|put|patch|delete|head|options|all)\s*\(\s*["'](\/[^"']*)["']\s*,([^)]*)/gi;
    for (const m of raw.matchAll(routeRe)) {
      const rawMethod = m[1].toUpperCase();
      const method = rawMethod === "ALL" ? "ANY" : rawMethod;
      const routePath = normalizeUrlPath(m[2]);
      const handlerSnippet = m[3] ?? "";
      const key = `${method}:${routePath}`;
      if (seen.has(key)) continue;
      seen.add(key);

      const line = lineNumberAt(raw, m.index);
      const isProbe = routePath === "/healthz" || routePath === "/readyz";
      let authMode = "public";
      if (!isProbe) {
        if (
          routePath.startsWith("/api/internal/") ||
          /scheduler|internal|serviceToken/i.test(handlerSnippet)
        ) {
          authMode = "scoped_token";
        } else if (/userAuth|bearer|auth/i.test(handlerSnippet)) {
          authMode = "oidc_jwt";
        }
      }

      entries.push(
        makeEntry({
          id: `${repo}:worker:${method}:${routePath}`,
          repo,
          kind: "edge_route",
          extendedCategory,
          method,
          path: routePath,
          sourceFile: `${file}:${line}`,
          surfaceLayer: "Edge/Router",
          ssrBoundary: "none",
          authMode,
          coreV1Group: isProbe ? "Out-of-Scope/Static" : "Product-Owned",
          disposition: isProbe ? "observability_probe" : "keep_product_owned",
          coreV1Target: null,
          notes: "runtime:cloudflare-worker; framework:hono",
        }),
      );
    }
  }

  return entries;
}

function scanGenericGoService(reader, { repo, classifyRoute }) {
  const entries = [];
  if (!reader.available) return entries;

  const goFiles = reader
    .listFiles()
    .filter((f) => f.endsWith(".go") && !f.endsWith("_test.go"))
    .sort();

  const fnSources = new Map();
  const seen = new Set();

  for (const file of goFiles) {
    const raw = reader.readFile(file);
    if (!raw) continue;
    const clean = stripGoCommentsKeepLines(raw);
    for (const fn of extractGoFunctions(clean)) {
      fnSources.set(`${file}::${fn.name}`, { ...fn, file, raw });
      fnSources.set(fn.name, { ...fn, file, raw });
    }
  }

  const emitRoute = ({ method, routePath, sourceFile, handlerExpr, handlerBody, authHint, runtimeNote }) => {
    const key = `${method}:${routePath}`;
    if (seen.has(key)) return;
    seen.add(key);

    const webhookInfo = detectWebhookCallbackInfo(routePath, handlerExpr, handlerBody);
    const isProbe =
      routePath === "/healthz" ||
      routePath === "/readyz" ||
      routePath === "/metrics" ||
      routePath === "/api/ping";

    let authMode = authHint || "public";
    if (webhookInfo) {
      authMode = "webhook_signature";
    } else if (!isProbe && authMode === "public") {
      if (
        routePath.startsWith("/api/internal/") ||
        /withSchedulerAuth|InternalAuth|RequireServiceToken|ServiceToken/i.test(
          `${handlerExpr} ${handlerBody}`,
        )
      ) {
        authMode = /scheduler/i.test(`${routePath} ${handlerExpr}`)
          ? "scoped_token"
          : "service_token";
      } else if (
        routePath.includes("/admin/") ||
        routePath.startsWith("/api/admin/")
      ) {
        authMode = "admin_rbac";
      } else if (
        /withUserAuth|AuthMiddleware|VerifyBearerToken|RequireActiveUser/i.test(
          `${handlerExpr} ${handlerBody}`,
        )
      ) {
        authMode = "oidc_jwt";
      }
    }

    const custom = classifyRoute
      ? classifyRoute({ method, routePath, authMode, isProbe, webhookInfo })
      : null;

    const surfaceLayer =
      custom?.surfaceLayer ??
      (isProbe
        ? "Edge/Router"
        : webhookInfo || routePath.startsWith("/api/internal/")
          ? "Internal S2S /v1/internal/*"
          : "Client/Product /v1/*");
    const coreV1Group =
      custom?.coreV1Group ??
      (isProbe ? "Out-of-Scope/Static" : "Product-Owned");
    const disposition =
      custom?.disposition ??
      (isProbe ? "observability_probe" : "keep_product_owned");
    const coreV1Target = custom?.coreV1Target ?? null;

    const noteParts = [];
    if (runtimeNote) noteParts.push(runtimeNote);
    if (handlerExpr) noteParts.push(`handler:${handlerExpr}`);
    if (webhookInfo) noteParts.push(...webhookInfo.notes);
    if (custom?.notes) noteParts.push(custom.notes);

    entries.push(
      makeEntry({
        repo,
        kind: webhookInfo ? "webhook_callback" : "backend_api",
        extendedCategory: webhookInfo
          ? "webhook_async_event"
          : "independent_service_api",
        method,
        path: routePath,
        sourceFile,
        surfaceLayer,
        ssrBoundary: "none",
        authMode,
        coreV1Group,
        disposition,
        coreV1Target,
        notes: noteParts.join("; "),
      }),
    );
  };

  for (const file of goFiles) {
    const raw = reader.readFile(file);
    if (!raw) continue;
    const clean = stripGoCommentsKeepLines(raw);

    // 1. Go http.ServeMux HandleFunc / Handle (including Go 1.22+ "METHOD /path" patterns)
    const muxRe =
      /\b([A-Za-z_][\w.]*)\.(HandleFunc|Handle)\s*\(\s*"([^"]+)"\s*,/g;
    for (const match of clean.matchAll(muxRe)) {
      const parenStart = clean.indexOf("(", match.index);
      const paren = parenStart !== -1 ? extractBalanced(clean, parenStart, "(", ")") : null;
      const args = paren ? splitTopLevelArgs(paren.text.slice(1, -1)) : [];
      const rawPattern = match[3].trim();
      const methodPattern = rawPattern.match(
        /^(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\s+(.+)$/,
      );
      const routePath = normalizeUrlPath(
        methodPattern ? methodPattern[2] : rawPattern,
      );
      const targetExpr = (args[1] ?? "").trim();
      const handlerName = targetExpr.match(/(?:^|\.)([A-Za-z_]\w*)\s*\)*$/)?.[1];
      const handlerBody = handlerName
        ? fnSources.get(`${file}::${handlerName}`)?.body ??
          fnSources.get(handlerName)?.body ??
          ""
        : "";

      let method = methodPattern ? methodPattern[1] : "GET";
      if (!methodPattern) {
        if (/http\.MethodPost/.test(handlerBody)) method = "POST";
        else if (/http\.MethodPut/.test(handlerBody)) method = "PUT";
        else if (/http\.MethodDelete/.test(handlerBody)) method = "DELETE";
        else if (/DebugTracingHandler/.test(targetExpr)) method = "ANY";
      }

      emitRoute({
        method,
        routePath,
        sourceFile: `${file}:${lineNumberAt(clean, match.index)}`,
        handlerExpr: targetExpr,
        handlerBody,
        authHint: "public",
        runtimeNote: "runtime:go-origin",
      });
    }

    // 2. Gin Router / RouterGroup routes (per-function variable tracking)
    for (const fn of extractGoFunctions(clean)) {
      const body = fn.body;
      const vars = new Map();
      if (fn.params[0]) vars.set(fn.params[0], { prefix: "", authMode: "public" });
      vars.set("r", vars.get("r") ?? { prefix: "", authMode: "public" });

      let i = 1;
      while (i < body.length) {
        const ch = body[i];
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

        const groupMatch = body
          .slice(i)
          .match(/^([A-Za-z_]\w*)\s*:=\s*([A-Za-z_]\w*)\.Group\s*\(/);
        if (groupMatch && (i === 0 || /[\s;{}]/.test(body[i - 1]))) {
          const [full, lhs, recv] = groupMatch;
          const paren = extractBalanced(body, i + full.length - 1, "(", ")");
          if (paren) {
            const parentCtx = vars.get(recv) ?? { prefix: "", authMode: "public" };
            const { path: subPath, args } = parseFirstStringArg(paren.text.slice(1, -1));
            vars.set(lhs, {
              prefix: joinUrlPaths(parentCtx.prefix, subPath ?? ""),
              authMode: inferAuthFromMiddlewares(args.slice(1).join(","), parentCtx.authMode),
            });
            i = paren.end;
            continue;
          }
        }

        const useMatch = body.slice(i).match(/^([A-Za-z_]\w*)\.Use\s*\(/);
        if (useMatch && (i === 0 || /[\s;{}]/.test(body[i - 1]))) {
          const [full, recv] = useMatch;
          const paren = extractBalanced(body, i + full.length - 1, "(", ")");
          if (paren) {
            const ctx = vars.get(recv);
            if (ctx) {
              ctx.authMode = inferAuthFromMiddlewares(paren.text.slice(1, -1), ctx.authMode);
            }
            i = paren.end;
            continue;
          }
        }

        const ginRouteMatch = body
          .slice(i)
          .match(/^([A-Za-z_]\w*)\.(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS|Any)\s*\(/);
        if (ginRouteMatch && (i === 0 || /[\s;{}]/.test(body[i - 1]))) {
          const [full, recv, rawMethod] = ginRouteMatch;
          const paren = extractBalanced(body, i + full.length - 1, "(", ")");
          if (paren) {
            const ctx = vars.get(recv) ?? { prefix: "", authMode: "public" };
            const { path: subPath, args } = parseFirstStringArg(paren.text.slice(1, -1));
            if (subPath !== null) {
              const routePath = normalizeUrlPath(joinUrlPaths(ctx.prefix, subPath));
              const method = rawMethod === "Any" ? "ANY" : rawMethod;
              const handlerExpr = args[args.length - 1]?.startsWith("func(")
                ? "inline_handler"
                : args[args.length - 1] ?? "";
              const mwAuth = inferAuthFromMiddlewares(args.slice(1).join(","), ctx.authMode);
              emitRoute({
                method,
                routePath,
                sourceFile: `${file}:${lineNumberAt(clean, fn.bodyStart + i)}`,
                handlerExpr,
                handlerBody: "",
                authHint: mwAuth,
                runtimeNote: "runtime:go-gin",
              });
            }
            i = paren.end;
            continue;
          }
        }
        i++;
      }
    }
  }

  return entries;
}

export function scanXConnectController(reader) {
  if (!reader.available) return [];
  const goEntries = scanGenericGoService(reader, {
    repo: "xconnect-controller",
    classifyRoute: ({ routePath, isProbe }) => {
      if (isProbe) {
        return {
          surfaceLayer: "Edge/Router",
          coreV1Group: "Out-of-Scope/Static",
          disposition: "observability_probe",
        };
      }
      if (routePath.includes("/heartbeat") || routePath.includes("/telemetry")) {
        return {
          coreV1Group: "Usage & Audit",
          disposition: "keep_product_owned",
          coreV1Target: "POST /v1/internal/usage/events",
        };
      }
      return {
        coreV1Group: "Product-Owned",
        disposition: "keep_product_owned",
      };
    },
  });
  const workerEntries = scanHonoWorkerRoutes(reader, {
    repo: "xconnect-controller",
  });
  return [...goEntries, ...workerEntries];
}

export function scanMarketingEmailService(reader) {
  if (!reader.available) return [];
  const goEntries = scanGenericGoService(reader, {
    repo: "marketing-email-service",
    classifyRoute: ({ isProbe }) => {
      if (isProbe) {
        return {
          surfaceLayer: "Edge/Router",
          coreV1Group: "Out-of-Scope/Static",
          disposition: "observability_probe",
        };
      }
      return {
        coreV1Group: "Product-Owned",
        disposition: "keep_product_owned",
      };
    },
  });
  const workerEntries = scanHonoWorkerRoutes(reader, {
    repo: "marketing-email-service",
  });
  return [...goEntries, ...workerEntries];
}

export function scanTaskSessionOrchestrator(reader) {
  if (!reader.available) return [];
  const goEntries = scanGenericGoService(reader, {
    repo: "task-session-orchestrator",
    classifyRoute: ({ isProbe }) => {
      if (isProbe) {
        return {
          surfaceLayer: "Edge/Router",
          coreV1Group: "Out-of-Scope/Static",
          disposition: "observability_probe",
        };
      }
      return {
        coreV1Group: "Product-Owned",
        disposition: "keep_product_owned",
      };
    },
  });
  const workerEntries = scanHonoWorkerRoutes(reader, {
    repo: "task-session-orchestrator",
  });
  return [...goEntries, ...workerEntries];
}

export function parseFluxgateConfig(configText) {
  const routes = [];
  if (!configText) return routes;

  const lines = configText.split(/\r?\n/);
  let i = 0;

  while (i < lines.length) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith("#") || trimmed.startsWith("import ")) {
      i++;
      continue;
    }

    // Global options block `{ ... }`
    if (trimmed === "{") {
      let depth = 1;
      i++;
      while (i < lines.length && depth > 0) {
        const l = lines[i].replace(/#.*$/, "");
        for (const c of l) {
          if (c === "{") depth++;
          else if (c === "}") depth--;
        }
        i++;
      }
      continue;
    }

    // Site block: `<host1> <host2> {`
    const siteMatch = trimmed.match(/^([A-Za-z0-9.*_: -]+?)\s*\{$/);
    if (!siteMatch) {
      i++;
      continue;
    }

    const hosts = siteMatch[1]
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    const siteBodyStart = i + 1;
    let depth = 1;
    i++;
    const siteLines = [];
    while (i < lines.length && depth > 0) {
      const l = lines[i];
      const noComment = l.replace(/#.*$/, "");
      for (const c of noComment) {
        if (c === "{") depth++;
        else if (c === "}") depth--;
      }
      if (depth > 0) siteLines.push({ text: l, lineNo: i + 1 });
      i++;
    }

    // 1. Collect named matchers inside this site block
    const matchers = new Map();
    for (let j = 0; j < siteLines.length; j++) {
      const t = siteLines[j].text.trim();
      const singleLineMatcher = t.match(/^(@[A-Za-z0-9_-]+)\s+path\s+(.+)$/);
      if (singleLineMatcher) {
        const paths = singleLineMatcher[2]
          .replace(/#.*$/, "")
          .trim()
          .split(/\s+/)
          .filter(Boolean);
        matchers.set(singleLineMatcher[1], paths);
        continue;
      }
      const blockMatcher = t.match(/^(@[A-Za-z0-9_-]+)\s*\{$/);
      if (blockMatcher) {
        const matcherName = blockMatcher[1];
        const paths = [];
        let mDepth = 1;
        j++;
        while (j < siteLines.length && mDepth > 0) {
          const mt = siteLines[j].text.replace(/#.*$/, "").trim();
          if (mt.includes("{")) mDepth++;
          if (mt.includes("}")) mDepth--;
          const pMatch = mt.match(/^path\s+(.+)$/);
          if (pMatch) {
            paths.push(...pMatch[1].trim().split(/\s+/).filter(Boolean));
          }
          if (mDepth > 0) j++;
        }
        matchers.set(matcherName, paths);
      }
    }

    // 2. Collect `handle` and `handle_path` directives
    for (let j = 0; j < siteLines.length; j++) {
      const t = siteLines[j].text.replace(/#.*$/, "").trim();
      const handleMatch = t.match(/^(handle_path|handle)\s+(\S+)\s*\{$/);
      if (!handleMatch) continue;

      const directive = handleMatch[1];
      const targetRef = handleMatch[2];
      const handleLine = siteLines[j].lineNo;
      const resolvedPaths = targetRef.startsWith("@")
        ? matchers.get(targetRef) ?? [targetRef]
        : [targetRef];

      let hDepth = 1;
      const blockLines = [];
      j++;
      while (j < siteLines.length && hDepth > 0) {
        const bl = siteLines[j].text.replace(/#.*$/, "").trim();
        for (const c of bl) {
          if (c === "{") hDepth++;
          else if (c === "}") hDepth--;
        }
        if (hDepth > 0) blockLines.push(bl);
        if (hDepth > 0) j++;
      }

      const upstreams = [];
      let proxyMode = "respond";
      let hybridMode = null;

      for (const bl of blockLines) {
        if (bl.startsWith("hybrid_proxy")) {
          proxyMode = "hybrid_proxy";
        }
        const modeMatch = bl.match(/^mode\s+(\S+)/);
        if (modeMatch && proxyMode === "hybrid_proxy") {
          hybridMode = modeMatch[1];
        }
        const rpMatch = bl.match(/^reverse_proxy\s+(\S+)/);
        if (rpMatch && rpMatch[1] !== "{") {
          if (proxyMode !== "hybrid_proxy") proxyMode = "reverse_proxy";
          upstreams.push(rpMatch[1]);
        }
        const upMatch = bl.match(/^upstream\s+([A-Za-z0-9_-]+)\s+(\S+)/);
        if (upMatch) {
          upstreams.push(`${upMatch[1]}=${upMatch[2]}`);
        }
      }

      for (const p of resolvedPaths) {
        routes.push({
          directive,
          hosts,
          path: normalizeUrlPath(p),
          proxyMode: hybridMode ? `${proxyMode}:${hybridMode}` : proxyMode,
          upstreams,
          line: handleLine || siteBodyStart,
        });
      }
    }
  }

  return routes;
}

export function scanFluxgate(reader) {
  const entries = [];
  if (!reader.available) return entries;

  const configFiles = reader
    .listFiles()
    .filter(
      (f) =>
        /(?:^|\/)Fluxgatefile(?:\.[^/]+)?$/i.test(f) ||
        /^(?:examples|deploy|charts|conf\.d)\/.*\.conf$/i.test(f),
    )
    .sort();

  const seen = new Set();
  for (const file of configFiles) {
    const raw = reader.readFile(file);
    if (!raw) continue;
    for (const r of parseFluxgateConfig(raw)) {
      const isProbe = r.path === "/healthz" || r.path === "/readyz" || r.path === "/metrics";
      const hostKey = r.hosts[0] ?? "default";
      const id = `fluxgate:ROUTE:${r.path}@${hostKey}`;
      if (seen.has(id)) continue;
      seen.add(id);

      const noteParts = [
        `directive:${r.directive}`,
        `mode:${r.proxyMode}`,
        `hosts:${r.hosts.join(",")}`,
      ];
      if (r.upstreams.length > 0) {
        noteParts.push(`upstreams:${r.upstreams.join(",")}`);
      }

      entries.push(
        makeEntry({
          id,
          repo: "fluxgate",
          kind: "edge_route",
          extendedCategory: "independent_service_api",
          method: "ROUTE",
          path: r.path,
          sourceFile: `${file}:${r.line}`,
          surfaceLayer: "Edge/Router",
          ssrBoundary: "none",
          authMode: "public",
          coreV1Group: "Out-of-Scope/Static",
          disposition: isProbe ? "observability_probe" : "keep_edge_or_static",
          coreV1Target: null,
          notes: noteParts.join("; "),
        }),
      );
    }
  }

  // Rust built-in telemetry endpoints (`src/metrics.rs`)
  const metricsRs = reader.readFile("src/metrics.rs");
  if (metricsRs) {
    for (const probePath of ["/metrics", "/healthz"]) {
      const idx = metricsRs.indexOf(probePath);
      if (idx === -1) continue;
      const line = lineNumberAt(metricsRs, idx);
      entries.push(
        makeEntry({
          repo: "fluxgate",
          kind: "edge_route",
          extendedCategory: "independent_service_api",
          method: "GET",
          path: probePath,
          sourceFile: `src/metrics.rs:${line}`,
          surfaceLayer: "Edge/Router",
          ssrBoundary: "none",
          authMode: "public",
          coreV1Group: "Out-of-Scope/Static",
          disposition: "observability_probe",
          coreV1Target: null,
          notes: "runtime:rust-pingora; builtin_metrics_listener",
        }),
      );
    }
  }

  return entries;
}

export function scanAiAggregatorGateway(reader) {
  if (!reader.available) return [];
  const entries = [];
  const seen = new Set();

  // 1. Go routes if present
  const goEntries = scanGenericGoService(reader, {
    repo: "ai-aggregator-gateway",
    classifyRoute: ({ routePath, isProbe }) => {
      if (isProbe) {
        return {
          surfaceLayer: "Edge/Router",
          coreV1Group: "Out-of-Scope/Static",
          disposition: "observability_probe",
        };
      }
      return {
        surfaceLayer: routePath.startsWith("/mcp") || routePath.startsWith("/sse")
          ? "Non-HTTP/MCP"
          : "Client/Product /v1/*",
        coreV1Group: "Product-Owned",
        disposition: "keep_product_owned",
      };
    },
  });
  for (const e of goEntries) {
    seen.add(`${e.method}:${e.path}`);
    entries.push(e);
  }

  // 2. Hono / Express / Caddy / YAML / Shell gateway route declarations
  const files = reader
    .listFiles()
    .filter(
      (f) =>
        /\.(ts|js|mjs|py|conf|ya?ml|sh)$/.test(f) ||
        /(?:^|\/)(?:Caddyfile|Fluxgatefile)/i.test(f),
    )
    .filter((f) => !f.includes(".test.") && !f.includes(".spec."))
    .sort();

  const knownGatewayPaths = [
    { re: /["'`\s](\/v1\/chat\/completions)\b/, method: "POST", path: "/v1/chat/completions", layer: "Client/Product /v1/*", auth: "scoped_token", note: "llm_gateway:openai_chat" },
    { re: /["'`\s](\/v1\/responses)\b/, method: "POST", path: "/v1/responses", layer: "Client/Product /v1/*", auth: "scoped_token", note: "llm_gateway:openai_responses" },
    { re: /["'`\s](\/v1\/messages)\b/, method: "POST", path: "/v1/messages", layer: "Client/Product /v1/*", auth: "scoped_token", note: "llm_gateway:anthropic_messages" },
    { re: /["'`\s](\/v1\/models)\b/, method: "GET", path: "/v1/models", layer: "Client/Product /v1/*", auth: "scoped_token", note: "llm_gateway:models_list" },
    { re: /["'`\s](\/v1\/embeddings)\b/, method: "POST", path: "/v1/embeddings", layer: "Client/Product /v1/*", auth: "scoped_token", note: "llm_gateway:embeddings" },
    { re: /["'`\s](\/api\/mcp|\/mcp)(?:["'`\s/*]|$)/, method: "POST", path: "/mcp", layer: "Non-HTTP/MCP", auth: "service_token", note: "mcp_gateway_entrypoint" },
    { re: /["'`\s](\/sse)(?:["'`\s/*]|$)/, method: "GET", path: "/sse", layer: "Non-HTTP/MCP", auth: "service_token", note: "mcp_sse_entrypoint" },
    { re: /["'`\s](\/healthz)\b/, method: "GET", path: "/healthz", layer: "Edge/Router", auth: "public", note: "health_probe" },
  ];

  for (const file of files) {
    const raw = reader.readFile(file);
    if (!raw) continue;

    // Hono/Express route handlers
    const httpRe =
      /\b(?:app|router)\.(get|post|put|patch|delete|all)\s*\(\s*["'](\/[^"']*)["']/gi;
    for (const m of raw.matchAll(httpRe)) {
      const method = m[1].toUpperCase() === "ALL" ? "ANY" : m[1].toUpperCase();
      const routePath = normalizeUrlPath(m[2]);
      const key = `${method}:${routePath}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const isProbe = routePath === "/healthz" || routePath === "/readyz";
      entries.push(
        makeEntry({
          repo: "ai-aggregator-gateway",
          kind: "backend_api",
          extendedCategory: "independent_service_api",
          method,
          path: routePath,
          sourceFile: `${file}:${lineNumberAt(raw, m.index)}`,
          surfaceLayer: isProbe
            ? "Edge/Router"
            : routePath.includes("/mcp")
              ? "Non-HTTP/MCP"
              : "Client/Product /v1/*",
          ssrBoundary: "none",
          authMode: isProbe ? "public" : "scoped_token",
          coreV1Group: isProbe ? "Out-of-Scope/Static" : "Product-Owned",
          disposition: isProbe ? "observability_probe" : "keep_product_owned",
          coreV1Target: null,
          notes: "runtime:gateway",
        }),
      );
    }

    for (const spec of knownGatewayPaths) {
      const m = raw.match(spec.re);
      if (!m) continue;
      const matchedPath = normalizeUrlPath(m[1] || spec.path);
      const key = `${spec.method}:${matchedPath}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const isProbe = matchedPath === "/healthz" || matchedPath === "/readyz";
      entries.push(
        makeEntry({
          repo: "ai-aggregator-gateway",
          kind: "backend_api",
          extendedCategory: "independent_service_api",
          method: spec.method,
          path: matchedPath,
          sourceFile: `${file}:${lineNumberAt(raw, m.index ?? 0)}`,
          surfaceLayer: spec.layer,
          ssrBoundary: "none",
          authMode: spec.auth,
          coreV1Group: isProbe ? "Out-of-Scope/Static" : "Product-Owned",
          disposition: isProbe ? "observability_probe" : "keep_product_owned",
          coreV1Target: null,
          notes: spec.note,
        }),
      );
    }
  }

  return entries;
}

// ---------------------------------------------------------------------------
// ---------------------------------------------------------------------------
// Core API v1 MCP Manifest, Facade & OpenAPI x-mcp Drift Scanner (`accounts`)
// ---------------------------------------------------------------------------

export const CORE_V1_OPENAPI_PATH = "api/openapi/core-v1.yaml";
export const CORE_V1_MCP_MANIFEST_PATH = "sdk/mcp/core-v1-tools.gen.json";
export const CORE_V1_MCP_FACADE_PATH = "edge-services/workers/mcp-facade/src/app.ts";

export const FORBIDDEN_MCP_FIELD_TOKENS = [
  "stripe_price_id",
  "stripe_product_id",
  "stripe_customer_id",
  "apple_product_id",
  "google_product_id",
  "wireguard_private_key",
  "wireguard",
  "wg_",
  "llm_model",
  "model_name",
  "gpt-",
  "claude-",
  "service_token",
  "private_key",
  "client_secret",
  "password",
];

const OPENAPI_HTTP_METHODS = new Set([
  "get",
  "post",
  "put",
  "patch",
  "delete",
  "head",
  "options",
]);

function stripYamlInlineComment(val) {
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < val.length; i++) {
    const ch = val[i];
    if (inSingle) {
      if (ch === "'" && val[i + 1] === "'") i++;
      else if (ch === "'") inSingle = false;
      continue;
    }
    if (inDouble) {
      if (ch === "\\") {
        i++;
        continue;
      }
      if (ch === '"') inDouble = false;
      continue;
    }
    if (ch === "'") inSingle = true;
    else if (ch === '"') inDouble = true;
    else if (ch === "#" && (i === 0 || /\s/.test(val[i - 1]))) {
      return val.slice(0, i).trim();
    }
  }
  return val.trim();
}

function parseSimpleYamlScalar(raw) {
  const cleaned = stripYamlInlineComment(raw);
  if (cleaned === "" || cleaned === "null" || cleaned === "~") return null;
  if (cleaned === "true") return true;
  if (cleaned === "false") return false;
  if (
    (cleaned.startsWith('"') && cleaned.endsWith('"')) ||
    (cleaned.startsWith("'") && cleaned.endsWith("'"))
  ) {
    const inner = cleaned.slice(1, -1);
    return cleaned.startsWith('"')
      ? unescapeYamlDoubleQuoted(inner)
      : inner.replace(/''/g, "'");
  }
  return cleaned;
}

function parseFlowYamlObject(text) {
  const out = {};
  const inner = text.trim().replace(/^\{/, "").replace(/\}$/, "").trim();
  if (!inner) return out;
  for (const part of splitTopLevelArgs(inner)) {
    const colonIdx = part.indexOf(":");
    if (colonIdx === -1) continue;
    const key = String(parseSimpleYamlScalar(part.slice(0, colonIdx)) ?? "").trim();
    const rawVal = part.slice(colonIdx + 1).trim();
    if (!key) continue;
    if (rawVal.startsWith("{") && rawVal.endsWith("}")) {
      out[key] = parseFlowYamlObject(rawVal);
    } else {
      out[key] = parseSimpleYamlScalar(rawVal);
    }
  }
  return out;
}

export function parseOpenApiCoreV1McpOps(yamlText) {
  const ops = [];
  if (!yamlText) return ops;

  const lines = yamlText.split(/\r?\n/);
  let inPaths = false;
  let pathIndent = null;
  let methodIndent = null;
  let opFieldIndent = null;

  let currentPath = null;
  let currentOp = null;

  let inSecurity = false;
  let securityIndent = null;
  let inXMcp = false;
  let xMcpIndent = null;
  let xMcpFieldIndent = null;
  let inXMcpAnnotations = false;
  let xMcpAnnotationsIndent = null;

  let blockScalarIndent = null;

  const flushOp = () => {
    if (currentOp) {
      ops.push(currentOp);
      currentOp = null;
    }
    inSecurity = false;
    securityIndent = null;
    inXMcp = false;
    xMcpIndent = null;
    xMcpFieldIndent = null;
    inXMcpAnnotations = false;
    xMcpAnnotationsIndent = null;
    opFieldIndent = null;
  };

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;

    const indent = rawLine.length - rawLine.trimStart().length;

    // Skip indented content belonging to YAML block scalars (`|`, `>`, `>-`, `|-`, etc.)
    if (blockScalarIndent !== null) {
      if (indent > blockScalarIndent) continue;
      blockScalarIndent = null;
    }

    if (!inPaths) {
      if (indent === 0 && /^paths\s*:\s*(?:#.*)?$/.test(trimmed)) {
        inPaths = true;
      }
      continue;
    }

    // Exiting top-level `paths:` section (e.g., `components:`)
    if (indent === 0) {
      flushOp();
      break;
    }

    // Exit nested op subsections when indentation unwinds
    if (inXMcpAnnotations && indent <= xMcpAnnotationsIndent) {
      inXMcpAnnotations = false;
      xMcpAnnotationsIndent = null;
    }
    if (inXMcp && indent <= xMcpIndent) {
      inXMcp = false;
      xMcpIndent = null;
      xMcpFieldIndent = null;
      inXMcpAnnotations = false;
      xMcpAnnotationsIndent = null;
    }
    if (inSecurity && indent <= securityIndent) {
      inSecurity = false;
      securityIndent = null;
    }

    // First key under `paths:` defines pathIndent
    if (pathIndent === null) {
      pathIndent = indent;
    }

    // New path entry (handles colons inside path template, e.g. `/v1/tenants/{tid}/entitlements:check:`)
    if (indent === pathIndent) {
      flushOp();
      const pathMatch = trimmed.match(/^(['"]?)(.+?)\1:\s*(?:#.*)?$/);
      if (pathMatch) {
        currentPath = pathMatch[2];
      } else {
        currentPath = null;
      }
      methodIndent = null;
      continue;
    }

    if (!currentPath) continue;

    if (methodIndent === null && indent > pathIndent) {
      methodIndent = indent;
    }

    // New HTTP method entry under current path
    if (indent === methodIndent) {
      flushOp();
      const methodMatch = trimmed.match(/^([A-Za-z]+)\s*:\s*(?:#.*)?$/);
      if (methodMatch && OPENAPI_HTTP_METHODS.has(methodMatch[1].toLowerCase())) {
        currentOp = {
          path: currentPath,
          method: methodMatch[1].toUpperCase(),
          line: i + 1,
          operationId: null,
          security: null,
          hasXMcp: false,
          xMcp: null,
        };
      }
      continue;
    }

    if (!currentOp) continue;

    // Inside `x-mcp.annotations`
    if (inXMcpAnnotations && indent > xMcpAnnotationsIndent) {
      const kv = trimmed.match(/^([A-Za-z0-9_-]+)\s*:\s*(.*)$/);
      if (kv) {
        currentOp.xMcp.annotations[kv[1]] = parseSimpleYamlScalar(kv[2]);
      }
      continue;
    }

    // Inside `x-mcp`
    if (inXMcp && indent > xMcpIndent) {
      if (xMcpFieldIndent === null) xMcpFieldIndent = indent;
      if (indent === xMcpFieldIndent) {
        const kv = trimmed.match(/^([A-Za-z0-9_-]+)\s*:\s*(.*)$/);
        if (kv) {
          const [, key, rawVal] = kv;
          const cleaned = stripYamlInlineComment(rawVal);
          if (key === "annotations") {
            if (cleaned.startsWith("{") && cleaned.endsWith("}")) {
              currentOp.xMcp.annotations = parseFlowYamlObject(cleaned);
            } else {
              inXMcpAnnotations = true;
              xMcpAnnotationsIndent = indent;
            }
          } else if (/^[|>][+-]?\d*$/.test(cleaned)) {
            blockScalarIndent = indent;
            currentOp.xMcp[key] = "";
          } else {
            currentOp.xMcp[key] = parseSimpleYamlScalar(rawVal);
          }
        }
      }
      continue;
    }

    // Inside `security:` list
    if (inSecurity && indent > securityIndent) {
      const listMatch = trimmed.match(/^-\s*(.+)$/);
      if (listMatch) {
        const entry = stripYamlInlineComment(listMatch[1]);
        const schemeMatch = entry.match(/^([A-Za-z0-9_.-]+)\s*:/);
        if (schemeMatch && !currentOp.security.includes(schemeMatch[1])) {
          currentOp.security.push(schemeMatch[1]);
        }
      }
      continue;
    }

    if (opFieldIndent === null && indent > methodIndent) {
      opFieldIndent = indent;
    }

    // Operation-level fields
    if (indent === opFieldIndent) {
      const kv = trimmed.match(/^([A-Za-z0-9_.-]+)\s*:\s*(.*)$/);
      if (!kv) continue;
      const [, key, rawVal] = kv;
      const cleaned = stripYamlInlineComment(rawVal);

      if (/^[|>][+-]?\d*$/.test(cleaned)) {
        blockScalarIndent = indent;
        continue;
      }

      if (key === "operationId") {
        currentOp.operationId = parseSimpleYamlScalar(rawVal);
      } else if (key === "security") {
        currentOp.security = [];
        if (cleaned === "[]") {
          inSecurity = false;
        } else if (cleaned.startsWith("[") && cleaned.endsWith("]")) {
          const inner = cleaned.slice(1, -1).trim();
          for (const item of splitTopLevelArgs(inner)) {
            const schemeMatch = item.match(/\{?\s*([A-Za-z0-9_.-]+)\s*:/);
            if (schemeMatch && !currentOp.security.includes(schemeMatch[1])) {
              currentOp.security.push(schemeMatch[1]);
            }
          }
        } else {
          inSecurity = true;
          securityIndent = indent;
        }
      } else if (key === "x-mcp") {
        currentOp.hasXMcp = true;
        currentOp.xMcp = { annotations: {} };
        if (cleaned.startsWith("{") && cleaned.endsWith("}")) {
          const parsed = parseFlowYamlObject(cleaned);
          currentOp.xMcp = {
            ...parsed,
            annotations:
              parsed.annotations && typeof parsed.annotations === "object"
                ? parsed.annotations
                : {},
          };
        } else {
          inXMcp = true;
          xMcpIndent = indent;
          xMcpFieldIndent = null;
        }
      }
    }
  }

  flushOp();
  return ops;
}

export function checkMcpPathViolation(rawPath) {
  if (typeof rawPath !== "string" || !rawPath.trim()) {
    return "empty_path";
  }
  const pathStr = rawPath.trim();
  if (!pathStr.startsWith("/")) return "non_relative_path";
  if (pathStr.includes("://")) return "absolute_url_path";

  let candidate = pathStr.split("?")[0]?.split("#")[0] ?? "";
  for (let i = 0; i < 2; i += 1) {
    try {
      const decoded = decodeURIComponent(candidate);
      if (decoded === candidate) break;
      candidate = decoded;
    } catch {
      return "malformed_encoding";
    }
  }
  const normalized = candidate
    .replaceAll("\\", "/")
    .replace(/\/{2,}/g, "/")
    .toLowerCase();

  if (
    normalized.includes("/../") ||
    normalized.endsWith("/..") ||
    normalized === ".."
  ) {
    return "path_traversal";
  }
  if (normalized === "/api" || normalized.startsWith("/api/")) {
    return "layer1_api_path";
  }
  if (normalized === "/v1/internal" || normalized.startsWith("/v1/internal/")) {
    return "layer3_internal_path";
  }
  if (
    normalized === "/v1/introspect" ||
    normalized.startsWith("/v1/introspect/")
  ) {
    return "layer3_introspect_path";
  }
  if (normalized === "/.well-known" || normalized.startsWith("/.well-known/")) {
    return "well_known_path";
  }
  if (normalized.endsWith("/switch") || normalized.includes("/switch/")) {
    return "tenant_switch_path";
  }
  return null;
}

function matchForbiddenMcpToken(fieldName) {
  const lower = String(fieldName ?? "").toLowerCase();
  for (const token of FORBIDDEN_MCP_FIELD_TOKENS) {
    if (lower.includes(token)) return token;
  }
  return null;
}

export function findForbiddenMcpFields(schema, trail = "inputSchema") {
  const findings = [];
  const seen = new Set();

  const record = (fieldName, fieldPath, token) => {
    const key = `${fieldPath}|${token}`;
    if (seen.has(key)) return;
    seen.add(key);
    findings.push({
      field: fieldName,
      fieldPath,
      matchedToken: token,
    });
  };

  const walk = (node, currentPath) => {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) {
      node.forEach((item, idx) => walk(item, `${currentPath}[${idx}]`));
      return;
    }

    if (
      node.properties &&
      typeof node.properties === "object" &&
      !Array.isArray(node.properties)
    ) {
      for (const [propName, propSchema] of Object.entries(node.properties)) {
        const propPath = `${currentPath}.properties.${propName}`;
        const token = matchForbiddenMcpToken(propName);
        if (token) record(propName, propPath, token);
        walk(propSchema, propPath);
      }
    }

    if (
      node.patternProperties &&
      typeof node.patternProperties === "object" &&
      !Array.isArray(node.patternProperties)
    ) {
      for (const [pattern, propSchema] of Object.entries(node.patternProperties)) {
        const propPath = `${currentPath}.patternProperties.${pattern}`;
        const token = matchForbiddenMcpToken(pattern);
        if (token) record(pattern, propPath, token);
        walk(propSchema, propPath);
      }
    }

    if (Array.isArray(node.required)) {
      for (const reqField of node.required) {
        if (typeof reqField !== "string") continue;
        const token = matchForbiddenMcpToken(reqField);
        if (token) record(reqField, `${currentPath}.required.${reqField}`, token);
      }
    }

    for (const key of [
      "items",
      "additionalProperties",
      "not",
      "if",
      "then",
      "else",
      "propertyNames",
    ]) {
      if (node[key] && typeof node[key] === "object") {
        walk(node[key], `${currentPath}.${key}`);
      }
    }

    for (const arrKey of ["allOf", "anyOf", "oneOf", "prefixItems"]) {
      if (Array.isArray(node[arrKey])) {
        walk(node[arrKey], `${currentPath}.${arrKey}`);
      }
    }

    for (const defsKey of ["$defs", "definitions"]) {
      if (node[defsKey] && typeof node[defsKey] === "object" && !Array.isArray(node[defsKey])) {
        for (const [defName, defSchema] of Object.entries(node[defsKey])) {
          walk(defSchema, `${currentPath}.${defsKey}.${defName}`);
        }
      }
    }
  };

  walk(schema, trail);
  return findings;
}

function classifyCoreV1McpGroup(pathTemplate) {
  const p = String(pathTemplate ?? "");
  if (p.startsWith("/v1/catalog/")) return "Catalog";
  if (p.includes("/entitlements")) return "Provisioning & Entitlements";
  if (p.includes("/audit-events") || p.includes("/usage/")) return "Usage & Audit";
  if (
    p === "/v1/principal" ||
    p.startsWith("/v1/tenants") ||
    p === "/v1/introspect" ||
    p.startsWith("/.well-known/")
  ) {
    return "Identity & Tenant";
  }
  return "Product-Owned";
}

export function parseMcpFacadeRoutes(sourceText) {
  const routes = [];
  if (!sourceText) return routes;

  const routeRegex = /if\s*\(\s*url\.pathname\s*===\s*["']([^"']+)["']\s*\)\s*\{/g;
  for (const m of sourceText.matchAll(routeRegex)) {
    const routePath = normalizeUrlPath(m[1]);
    const braceStart = (m.index ?? 0) + m[0].length - 1;
    const block = extractBalanced(sourceText, braceStart, "{", "}");
    if (!block) continue;

    const line = lineNumberAt(sourceText, m.index ?? 0);
    const body = block.text;
    const methods = [];

    const neqMatch = body.match(/if\s*\(\s*method\s*!==[^)]+\)/);
    if (neqMatch) {
      for (const mm of neqMatch[0].matchAll(/method\s*!==\s*["']([A-Z]+)["']/g)) {
        if (!methods.includes(mm[1])) methods.push(mm[1]);
      }
    }
    if (methods.length === 0) {
      const allowMatch = body.match(/Allow\s*:\s*["']([^"']+)["']/);
      if (allowMatch) {
        for (const token of allowMatch[1].split(",")) {
          const verb = token.trim().toUpperCase();
          if (verb && verb !== "OPTIONS" && !methods.includes(verb)) {
            methods.push(verb);
          }
        }
      }
    }
    if (methods.length === 0) methods.push("POST");

    const usesBearerJwks = /verifyBearerToken\s*\(/.test(body);
    const usesMcpJsonRpc = /handleMcpJsonRpc\s*\(/.test(body);
    routes.push({
      path: routePath,
      methods,
      line,
      authMode: usesBearerJwks ? "oidc_jwt" : "public",
      protocol: usesMcpJsonRpc ? "mcp_streamable_http" : "http",
    });
  }

  return routes;
}

export function scanAccountsMcp(reader) {
  const entries = [];
  const metadata = {
    hasOpenApiSpec: false,
    openApiFile: CORE_V1_OPENAPI_PATH,
    openApiOps: [],
    hasManifest: false,
    manifestFile: CORE_V1_MCP_MANIFEST_PATH,
    manifest: null,
    manifestParseError: null,
    hasFacade: false,
    facadeFile: CORE_V1_MCP_FACADE_PATH,
    facadeRoutes: [],
  };

  if (!reader.available) {
    return { entries, metadata };
  }

  // 1. OpenAPI Core API v1 x-mcp annotations
  if (reader.hasFile(CORE_V1_OPENAPI_PATH)) {
    const yamlText = reader.readFile(CORE_V1_OPENAPI_PATH);
    if (yamlText !== null) {
      metadata.hasOpenApiSpec = true;
      metadata.openApiOps = parseOpenApiCoreV1McpOps(yamlText);
    }
  }

  // 2. Generated Core API v1 MCP tool manifest
  if (reader.hasFile(CORE_V1_MCP_MANIFEST_PATH)) {
    metadata.hasManifest = true;
    const rawManifest = reader.readFile(CORE_V1_MCP_MANIFEST_PATH);
    if (rawManifest !== null) {
      try {
        const parsed = JSON.parse(rawManifest);
        metadata.manifest = parsed;
        const tools = Array.isArray(parsed?.tools) ? parsed.tools : [];
        const bindings =
          parsed?.httpBindings && typeof parsed.httpBindings === "object"
            ? parsed.httpBindings
            : {};

        for (const tool of tools) {
          if (typeof tool?.name !== "string" || !tool.name) continue;
          const binding = bindings[tool.name] ?? null;
          const escapedName = tool.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
          const lineMatch = rawManifest.match(
            new RegExp(`"name"\\s*:\\s*"${escapedName}"`),
          );
          const line = lineMatch ? lineNumberAt(rawManifest, lineMatch.index ?? 0) : 1;

          const authMode =
            binding?.auth === "BearerOIDC"
              ? "oidc_jwt"
              : binding?.auth === "ServiceToken"
                ? "service_token"
                : "unknown";
          const coreV1Target =
            binding?.method && binding?.pathTemplate
              ? `${binding.method} ${binding.pathTemplate}`
              : null;

          const noteParts = ["source:core_v1_mcp_manifest"];
          if (binding?.operationId) noteParts.push(`operationId:${binding.operationId}`);
          if (binding?.layer) noteParts.push(`layer:${binding.layer}`);
          if (binding?.mode) noteParts.push(`mode:${binding.mode}`);
          if (binding?.auth) noteParts.push(`auth:${binding.auth}`);
          if (typeof tool?.annotations?.readOnlyHint === "boolean") {
            noteParts.push(`read_only_hint:${tool.annotations.readOnlyHint}`);
          }
          if (binding?.hasBody) noteParts.push("has_body:true");
          if (parsed?.sourceSpec) noteParts.push(`spec:${parsed.sourceSpec}`);

          entries.push(
            makeEntry({
              repo: reader.repo,
              kind: "mcp_tool",
              extendedCategory: "non_http_surface",
              method: "MCP",
              path: `mcp://sdk/mcp/core-v1-tools.gen/${tool.name}`,
              sourceFile: `${CORE_V1_MCP_MANIFEST_PATH}:${line}`,
              surfaceLayer: "Non-HTTP/MCP",
              ssrBoundary: "none",
              authMode,
              coreV1Group: classifyCoreV1McpGroup(binding?.pathTemplate),
              disposition: "converge_to_core_v1",
              coreV1Target,
              notes: noteParts.join("; "),
            }),
          );
        }
      } catch (err) {
        metadata.manifestParseError = err?.message ?? String(err);
      }
    }
  }

  // 3. Portable Edge MCP Facade endpoints (`edge-services/workers/mcp-facade/src/app.ts`)
  if (reader.hasFile(CORE_V1_MCP_FACADE_PATH)) {
    const facadeText = reader.readFile(CORE_V1_MCP_FACADE_PATH);
    if (facadeText !== null) {
      metadata.hasFacade = true;
      const routes = parseMcpFacadeRoutes(facadeText);
      metadata.facadeRoutes = routes;
      for (const route of routes) {
        for (const method of route.methods) {
          const isHealth = route.path === "/healthz" || route.path === "/readyz";
          const noteParts = [
            "service:mcp-facade",
            "runtime:portable_fetch_handler",
          ];
          if (route.protocol === "mcp_streamable_http") {
            noteParts.push("protocol:mcp_streamable_http");
          }
          if (route.authMode === "oidc_jwt") {
            noteParts.push("auth:BearerOIDC_JWKS");
          }
          entries.push(
            makeEntry({
              id: `${reader.repo}:edge:mcp-facade:${method}:${route.path}`,
              repo: reader.repo,
              kind: "edge_route",
              extendedCategory: null,
              method,
              path: route.path,
              sourceFile: `${CORE_V1_MCP_FACADE_PATH}:${route.line}`,
              surfaceLayer: "Edge/Router",
              ssrBoundary: "none",
              authMode: route.authMode,
              coreV1Group: isHealth ? "Out-of-Scope/Static" : "Product-Owned",
              disposition: isHealth ? "observability_probe" : "keep_product_owned",
              coreV1Target: null,
              notes: noteParts.join("; "),
            }),
          );
        }
      }
    }
  }

  return { entries, metadata };
}

export function detectMcpDrifts(accountsMcpMeta) {
  const drifts = [];
  if (!accountsMcpMeta) return drifts;

  const {
    hasOpenApiSpec,
    openApiFile,
    openApiOps = [],
    hasManifest,
    manifestFile,
    manifest,
    manifestParseError,
  } = accountsMcpMeta;

  if (!hasOpenApiSpec && !hasManifest) {
    return drifts;
  }

  if (hasOpenApiSpec && !hasManifest) {
    drifts.push({
      type: "mcp_openapi_drift",
      boundary: "mcp",
      prefix: manifestFile,
      reason: "missing_mcp_manifest",
      declaredIn: `accounts:${openApiFile}`,
      expectedIn: `accounts:${manifestFile}`,
    });
    return drifts;
  }

  if (!hasOpenApiSpec && hasManifest) {
    drifts.push({
      type: "mcp_openapi_drift",
      boundary: "mcp",
      prefix: openApiFile,
      reason: "missing_openapi_spec",
      declaredIn: `accounts:${manifestFile}`,
      expectedIn: `accounts:${openApiFile}`,
    });
  }

  if (manifestParseError) {
    drifts.push({
      type: "mcp_openapi_drift",
      boundary: "mcp",
      prefix: manifestFile,
      reason: `invalid_manifest_json:${manifestParseError}`,
      declaredIn: `accounts:${manifestFile}`,
      expectedIn: `accounts:${openApiFile}`,
    });
    return drifts;
  }

  const tools = Array.isArray(manifest?.tools) ? manifest.tools : [];
  const bindings =
    manifest?.httpBindings && typeof manifest.httpBindings === "object"
      ? manifest.httpBindings
      : {};

  const toolsByName = new Map();
  for (const tool of tools) {
    if (typeof tool?.name !== "string" || !tool.name) {
      drifts.push({
        type: "mcp_openapi_drift",
        boundary: "mcp",
        prefix: "<unnamed_tool>",
        reason: "invalid_tool_name",
        declaredIn: `accounts:${manifestFile}`,
        expectedIn: `accounts:${openApiFile}`,
      });
      continue;
    }
    if (toolsByName.has(tool.name)) {
      drifts.push({
        type: "mcp_openapi_drift",
        boundary: "mcp",
        prefix: tool.name,
        reason: "duplicate_tool_in_manifest",
        declaredIn: `accounts:${manifestFile}`,
        expectedIn: `accounts:${openApiFile}`,
      });
      continue;
    }
    toolsByName.set(tool.name, tool);
  }

  // Check 1 (mcp_layer_violation) & Check 3 (mcp_forbidden_field) on every manifest tool
  for (const [toolName, tool] of toolsByName.entries()) {
    const binding = bindings[toolName];
    if (!binding || typeof binding !== "object") {
      drifts.push({
        type: "mcp_layer_violation",
        boundary: "mcp",
        prefix: toolName,
        reason: "missing_http_binding",
        declaredIn: `accounts:${manifestFile}`,
        expectedIn: `accounts:${manifestFile}#httpBindings.${toolName}`,
      });
    } else {
      const pathViolation = checkMcpPathViolation(binding.pathTemplate);
      if (pathViolation) {
        drifts.push({
          type: "mcp_layer_violation",
          boundary: "mcp",
          prefix: `${toolName}:${binding.pathTemplate ?? ""}`,
          reason: pathViolation,
          tool: toolName,
          declaredIn: `accounts:${manifestFile}`,
          expectedIn: `accounts:${openApiFile}`,
        });
      }
      if (binding.layer !== "client") {
        drifts.push({
          type: "mcp_layer_violation",
          boundary: "mcp",
          prefix: `${toolName}:layer=${binding.layer ?? "missing"}`,
          reason: "invalid_layer",
          tool: toolName,
          declaredIn: `accounts:${manifestFile}`,
          expectedIn: "layer=client",
        });
      }
      if (binding.auth !== "BearerOIDC") {
        drifts.push({
          type: "mcp_layer_violation",
          boundary: "mcp",
          prefix: `${toolName}:auth=${binding.auth ?? "missing"}`,
          reason: "invalid_auth",
          tool: toolName,
          declaredIn: `accounts:${manifestFile}`,
          expectedIn: "auth=BearerOIDC",
        });
      }
    }

    const forbiddenHits = findForbiddenMcpFields(tool.inputSchema, "inputSchema");
    for (const hit of forbiddenHits) {
      drifts.push({
        type: "mcp_forbidden_field",
        boundary: "mcp",
        prefix: `${toolName}:${hit.fieldPath}`,
        reason: `forbidden_token:${hit.matchedToken}`,
        tool: toolName,
        field: hit.field,
        matchedToken: hit.matchedToken,
        declaredIn: `accounts:${manifestFile}`,
        expectedIn: `accounts:${openApiFile}`,
      });
    }
  }

  // Also flag orphan httpBindings keys not present in tools[]
  for (const bindingKey of Object.keys(bindings)) {
    if (!toolsByName.has(bindingKey)) {
      drifts.push({
        type: "mcp_openapi_drift",
        boundary: "mcp",
        prefix: bindingKey,
        reason: "orphan_http_binding_in_manifest",
        declaredIn: `accounts:${manifestFile}`,
        expectedIn: `accounts:${manifestFile}#tools`,
      });
    }
  }

  // Check 2 (mcp_openapi_drift): compare OpenAPI x-mcp operations vs manifest tools/bindings
  if (hasOpenApiSpec) {
    const expectedExposedTools = new Set();
    const leakedToolNames = new Set();

    for (const op of openApiOps) {
      const opLabel = `${op.method} ${op.path}`;
      if (!op.hasXMcp) {
        drifts.push({
          type: "mcp_openapi_drift",
          boundary: "mcp",
          prefix: opLabel,
          reason: "missing_x_mcp_annotation",
          operationId: op.operationId ?? null,
          declaredIn: `accounts:${openApiFile}:${op.line}`,
          expectedIn: `accounts:${openApiFile} (x-mcp)`,
        });
        continue;
      }

      if (op.xMcp?.expose === true) {
        const expectedTool = op.xMcp.tool;
        if (typeof expectedTool !== "string" || !expectedTool) {
          drifts.push({
            type: "mcp_openapi_drift",
            boundary: "mcp",
            prefix: opLabel,
            reason: "exposed_op_missing_tool_name",
            operationId: op.operationId ?? null,
            declaredIn: `accounts:${openApiFile}:${op.line}`,
            expectedIn: `accounts:${manifestFile}`,
          });
          continue;
        }
        expectedExposedTools.add(expectedTool);

        const binding = bindings[expectedTool];
        if (!toolsByName.has(expectedTool) || !binding) {
          drifts.push({
            type: "mcp_openapi_drift",
            boundary: "mcp",
            prefix: `${expectedTool} (${opLabel})`,
            reason: "exposed_op_missing_in_manifest",
            operationId: op.operationId ?? null,
            declaredIn: `accounts:${openApiFile}:${op.line}`,
            expectedIn: `accounts:${manifestFile}`,
          });
          continue;
        }

        const mismatches = [];
        if (op.operationId && binding.operationId !== op.operationId) {
          mismatches.push(`operationId:${binding.operationId}!=${op.operationId}`);
        }
        if (String(binding.method ?? "").toUpperCase() !== op.method) {
          mismatches.push(`method:${binding.method}!=${op.method}`);
        }
        if (binding.pathTemplate !== op.path) {
          mismatches.push(`pathTemplate:${binding.pathTemplate}!=${op.path}`);
        }
        if (op.xMcp.layer && binding.layer !== op.xMcp.layer) {
          mismatches.push(`layer:${binding.layer}!=${op.xMcp.layer}`);
        }
        if (op.xMcp.mode && binding.mode !== op.xMcp.mode) {
          mismatches.push(`mode:${binding.mode}!=${op.xMcp.mode}`);
        }
        if (mismatches.length > 0) {
          drifts.push({
            type: "mcp_openapi_drift",
            boundary: "mcp",
            prefix: `${expectedTool} (${mismatches.join(",")})`,
            reason: "binding_mismatch_with_openapi",
            operationId: op.operationId ?? null,
            declaredIn: `accounts:${manifestFile}`,
            expectedIn: `accounts:${openApiFile}:${op.line}`,
          });
        }
      } else if (op.xMcp?.expose === false) {
        for (const [toolName, binding] of Object.entries(bindings)) {
          const matchesOpId =
            Boolean(op.operationId) && binding?.operationId === op.operationId;
          const matchesRoute =
            String(binding?.method ?? "").toUpperCase() === op.method &&
            binding?.pathTemplate === op.path;
          const matchesDeclaredTool =
            typeof op.xMcp.tool === "string" &&
            op.xMcp.tool !== "" &&
            toolName === op.xMcp.tool;
          if (matchesOpId || matchesRoute || matchesDeclaredTool) {
            leakedToolNames.add(toolName);
            drifts.push({
              type: "mcp_openapi_drift",
              boundary: "mcp",
              prefix: `${toolName} (${opLabel})`,
              reason: "blocked_op_leaked_into_manifest",
              operationId: op.operationId ?? null,
              declaredIn: `accounts:${manifestFile}`,
              expectedIn: `accounts:${openApiFile}:${op.line} (expose:false)`,
            });
          }
        }
      } else {
        drifts.push({
          type: "mcp_openapi_drift",
          boundary: "mcp",
          prefix: opLabel,
          reason: "invalid_x_mcp_expose_value",
          operationId: op.operationId ?? null,
          declaredIn: `accounts:${openApiFile}:${op.line}`,
          expectedIn: `accounts:${openApiFile} (x-mcp.expose boolean)`,
        });
      }
    }

    for (const toolName of toolsByName.keys()) {
      if (!expectedExposedTools.has(toolName) && !leakedToolNames.has(toolName)) {
        drifts.push({
          type: "mcp_openapi_drift",
          boundary: "mcp",
          prefix: toolName,
          reason: "manifest_tool_missing_in_openapi",
          declaredIn: `accounts:${manifestFile}`,
          expectedIn: `accounts:${openApiFile} (x-mcp.expose:true)`,
        });
      }
    }
  }

  return drifts;
}

// ---------------------------------------------------------------------------
// Extended Scanner C: Non-HTTP Surfaces (MCP Tools, Client/A2A, DB Contracts)
// ---------------------------------------------------------------------------

export function scanMcpTools(reader) {
  const entries = [];
  if (!reader.available) return entries;

  const repo = reader.repo;
  const seen = new Set();

  const candidateFiles = reader
    .listFiles()
    .filter((f) => {
      if (
        f.includes(".test.") ||
        f.includes(".spec.") ||
        f.endsWith("_test.go") ||
        /(?:^|\/)test_[^/]+\.py$/.test(f)
      ) {
        return false;
      }
      return (
        /(?:^|\/)mcp(?:\/|$)/i.test(f) ||
        /\.(ts|tsx|js|mjs|go|py|rs|json)$/.test(f)
      );
    })
    .sort();

  for (const file of candidateFiles) {
    const isMcpDir = /(?:^|\/)mcp(?:\/|$)/i.test(file);
    const isMcpRoute = /mcp/i.test(file);
    const raw = reader.readFile(file);
    if (!raw) continue;

    // Skip non-MCP files quickly unless they explicitly implement MCP tool contracts
    const hasMcpProtocolSignal =
      /tools\/list|tools\/call|mcp\.NewTool\s*\(|server\.tool\s*\(|registerTool\s*\(|@mcp\.tool|@server\.tool|server-card\.json/i.test(
        raw,
      );
    if (!isMcpDir && !isMcpRoute && !hasMcpProtocolSignal) continue;

    // Skip Core API v1 MCP manifest in accounts; handled richly by scanAccountsMcp()
    if (repo === "accounts" && file === CORE_V1_MCP_MANIFEST_PATH) {
      continue;
    }

    // 1. MCP Server Card route (e.g., src/app/.well-known/mcp/server-card.json/route.ts)
    if (/server-card\.json/i.test(file)) {
      const endpointMatch = raw.match(/endpoint:\s*[`"'](?:\$\{[^}]+\})?(\/[^`"']+)[`"']/);
      const endpoint = endpointMatch ? normalizeUrlPath(endpointMatch[1]) : "/api/mcp";
      const mcpPath = `mcp://${repo}/server-card${endpoint}`;
      if (!seen.has(mcpPath)) {
        seen.add(mcpPath);
        entries.push(
          makeEntry({
            repo,
            kind: "mcp_tool",
            extendedCategory: "non_http_surface",
            method: "MCP",
            path: mcpPath,
            sourceFile: `${file}:${lineNumberAt(raw, endpointMatch?.index ?? 0)}`,
            surfaceLayer: "Non-HTTP/MCP",
            ssrBoundary: "none",
            authMode: "public",
            coreV1Group: "Product-Owned",
            disposition: "keep_product_owned",
            coreV1Target: null,
            notes: `mcp_server_card; endpoint:${endpoint}`,
          }),
        );
      }
      continue;
    }

    // Determine logical MCP scope (Next.js route path or file path)
    let scope = file.replace(/\.(ts|tsx|js|mjs|go|py|rs|json)$/, "");
    if (file.startsWith("src/app/") && /\/route\.(ts|tsx|js|jsx)$/.test(file)) {
      scope = routeUrlPath(file.slice("src/app/".length));
    }

    const supportsList = /["'`]tools\/list["'`]/.test(raw);
    const supportsCall = /["'`]tools\/call["'`]/.test(raw);
    const authMode = /isOperationsUser|admin/i.test(raw)
      ? "admin_rbac"
      : /service_token|ServiceToken|INTERNAL_SERVICE_TOKEN/i.test(raw)
        ? "service_token"
        : /getAccountSession|cookie/i.test(raw)
          ? "cookie_csrf_bff"
          : "oidc_jwt";

    const discoveredTools = new Map();

    // Pattern 1: JS/TS `const tools = [ { name: "...", ... } ]`
    const toolsArrayMatch = raw.match(/\bconst\s+tools\s*(?::[^=]+)?=\s*\[/);
    if (toolsArrayMatch) {
      const bracketIdx = raw.indexOf("[", toolsArrayMatch.index);
      const balanced = extractBalanced(raw, bracketIdx, "[", "]");
      if (balanced) {
        for (const tm of balanced.text.matchAll(/\bname\s*:\s*["']([a-zA-Z0-9_.:-]+)["']/g)) {
          const toolName = tm[1];
          if (!discoveredTools.has(toolName)) {
            discoveredTools.set(toolName, {
              line: lineNumberAt(raw, bracketIdx + (tm.index ?? 0)),
              source: "tools_array",
            });
          }
        }
      }
    }

    // Pattern 2: `server.tool("name", ...)` / `registerTool("name", ...)` / `mcp.NewTool("name", ...)`
    for (const m of raw.matchAll(
      /\b(?:server\.tool|registerTool|AddTool|mcp\.NewTool)\s*\(\s*["']([a-zA-Z0-9_.:-]+)["']/g,
    )) {
      const toolName = m[1];
      if (!discoveredTools.has(toolName)) {
        discoveredTools.set(toolName, {
          line: lineNumberAt(raw, m.index ?? 0),
          source: "tool_registration",
        });
      }
    }

    // Pattern 3: Python `@mcp.tool(...)` / `@server.tool(...)` followed by `def tool_name(`
    for (const m of raw.matchAll(
      /@(?:mcp|server)\.tool\b[^\n]*\n\s*(?:async\s+)?def\s+([a-zA-Z_]\w*)\s*\(/g,
    )) {
      const toolName = m[1];
      if (!discoveredTools.has(toolName)) {
        discoveredTools.set(toolName, {
          line: lineNumberAt(raw, m.index ?? 0),
          source: "python_decorator",
        });
      }
    }

    // Pattern 4: JSON tool manifest under `mcp/*.json`
    if (isMcpDir && file.endsWith(".json")) {
      try {
        const parsed = JSON.parse(raw);
        const list = Array.isArray(parsed?.tools) ? parsed.tools : [];
        for (const item of list) {
          if (typeof item?.name === "string" && !discoveredTools.has(item.name)) {
            discoveredTools.set(item.name, { line: 1, source: "mcp_json_manifest" });
          }
        }
      } catch {
        // ignore invalid json
      }
    }

    for (const [toolName, info] of discoveredTools.entries()) {
      const mcpPath = `mcp://${scope}/${toolName}`;
      if (seen.has(mcpPath)) continue;
      seen.add(mcpPath);

      const protocols = [];
      if (supportsList) protocols.push("tools/list");
      if (supportsCall) protocols.push("tools/call");
      const noteParts = [`source:${info.source}`];
      if (protocols.length > 0) noteParts.push(`rpc:${protocols.join(",")}`);
      if (/readOnlyHint:\s*true/.test(raw)) noteParts.push("read_only_hint:true");

      entries.push(
        makeEntry({
          repo,
          kind: "mcp_tool",
          extendedCategory: "non_http_surface",
          method: "MCP",
          path: mcpPath,
          sourceFile: `${file}:${info.line}`,
          surfaceLayer: "Non-HTTP/MCP",
          ssrBoundary: "none",
          authMode,
          coreV1Group: "Product-Owned",
          disposition: "keep_product_owned",
          coreV1Target: null,
          notes: noteParts.join("; "),
        }),
      );
    }
  }

  return entries;
}

export function scanClientProtocols(reader) {
  const entries = [];
  if (!reader.available) return entries;

  const repo = reader.repo;
  const seen = new Set();

  // Portal A2A agent card discovery endpoints
  if (repo === "portal") {
    const a2aFiles = [
      {
        file: "src/app/.well-known/agent-card.json/route.ts",
        path: "a2a://portal/.well-known/agent-card.json",
      },
      {
        file: "src/app/.well-known/agent.json/route.ts",
        path: "a2a://portal/.well-known/agent.json",
      },
    ];
    for (const spec of a2aFiles) {
      if (!reader.hasFile(spec.file)) continue;
      const raw = reader.readFile(spec.file) ?? "";
      const hasJsonRpc = /jsonrpc|a2a|agent/i.test(raw);
      entries.push(
        makeEntry({
          repo,
          kind: "client_protocol",
          extendedCategory: "non_http_surface",
          method: "A2A",
          path: spec.path,
          sourceFile: spec.file,
          surfaceLayer: "Non-HTTP/Client",
          ssrBoundary: "public",
          authMode: "public",
          coreV1Group: "Product-Owned",
          disposition: "keep_edge_or_static",
          coreV1Target: null,
          notes: hasJsonRpc ? "protocol:a2a_agent_card" : "protocol:agent_discovery",
        }),
      );
    }
    return entries;
  }

  const files = reader
    .listFiles()
    .filter((f) => {
      if (
        f.includes(".test.") ||
        f.includes(".spec.") ||
        f.endsWith("_test.go") ||
        f.startsWith("test/") ||
        f.startsWith("tests/")
      ) {
        return false;
      }
      return /\.(plist|xml|json|ya?ml|dart|go|ts|tsx|js|mjs|swift|kt|rs|desktop|toml)$/i.test(
        f,
      );
    })
    .sort();

  const outboundApiFiles = new Map();

  for (const file of files) {
    const raw = reader.readFile(file);
    if (!raw) continue;

    // 1. iOS / macOS Info.plist URL schemes
    if (file.endsWith("Info.plist")) {
      const blockRe =
        /<key>CFBundleURLSchemes<\/key>\s*<array>([\s\S]*?)<\/array>/g;
      for (const bm of raw.matchAll(blockRe)) {
        for (const sm of bm[1].matchAll(/<string>([^<]+)<\/string>/g)) {
          const scheme = sm[1].trim();
          if (!scheme || scheme.startsWith("$(")) continue;
          const schemePath = `${scheme}://`;
          const key = `DEEPLINK:${schemePath}`;
          if (seen.has(key)) continue;
          seen.add(key);
          entries.push(
            makeEntry({
              repo,
              kind: "client_protocol",
              extendedCategory: "non_http_surface",
              method: "DEEPLINK",
              path: schemePath,
              sourceFile: `${file}:${lineNumberAt(raw, bm.index ?? 0)}`,
              surfaceLayer: "Non-HTTP/Client",
              ssrBoundary: "none",
              authMode: "public",
              coreV1Group: "Product-Owned",
              disposition: "keep_product_owned",
              coreV1Target: null,
              notes: "platform:apple_plist; protocol:url_scheme",
            }),
          );
        }
      }
    }

    // 2. AndroidManifest.xml URL schemes / App Links
    if (file.endsWith("AndroidManifest.xml")) {
      for (const dm of raw.matchAll(/<data\b([^>]+)\/?>/g)) {
        const attrs = dm[1];
        const schemeMatch = attrs.match(/android:scheme="([^"]+)"/);
        if (!schemeMatch) continue;
        const scheme = schemeMatch[1].trim();
        const hostMatch = attrs.match(/android:host="([^"]+)"/);
        const host = hostMatch ? hostMatch[1].trim() : "";
        if ((scheme === "http" || scheme === "https") && !host) continue;
        const schemePath = host ? `${scheme}://${host}` : `${scheme}://`;
        const key = `DEEPLINK:${schemePath}`;
        if (seen.has(key)) continue;
        seen.add(key);
        entries.push(
          makeEntry({
            repo,
            kind: "client_protocol",
            extendedCategory: "non_http_surface",
            method: "DEEPLINK",
            path: schemePath,
            sourceFile: `${file}:${lineNumberAt(raw, dm.index ?? 0)}`,
            surfaceLayer: "Non-HTTP/Client",
            ssrBoundary: "none",
            authMode: "public",
            coreV1Group: "Product-Owned",
            disposition: "keep_product_owned",
            coreV1Target: null,
            notes: "platform:android_manifest; protocol:deeplink",
          }),
        );
      }
    }

    // 3. Custom URL schemes in source/config (`xconnect://`, `xworkmate://`, `xstream://`, etc.)
    for (const sm of raw.matchAll(
      /\b(xconnect(?:-one|-zero)?|xworkmate|xstream|svcplus):\/\/([A-Za-z0-9_./-]*)/gi,
    )) {
      const scheme = sm[1].toLowerCase();
      const suffix = sm[2] ? sm[2].replace(/\/+$/, "") : "";
      const schemePath = suffix ? `${scheme}://${suffix}` : `${scheme}://`;
      const key = `DEEPLINK:${schemePath}`;
      if (seen.has(key)) continue;
      seen.add(key);
      entries.push(
        makeEntry({
          repo,
          kind: "client_protocol",
          extendedCategory: "non_http_surface",
          method: "DEEPLINK",
          path: schemePath,
          sourceFile: `${file}:${lineNumberAt(raw, sm.index ?? 0)}`,
          surfaceLayer: "Non-HTTP/Client",
          ssrBoundary: "none",
          authMode: "public",
          coreV1Group: "Product-Owned",
          disposition: "keep_product_owned",
          coreV1Target: null,
          notes: "protocol:custom_url_scheme",
        }),
      );
    }

    // 4. A2A JSON-RPC contracts
    for (const am of raw.matchAll(
      /["'`](\/\.well-known\/agent(?:-card)?\.json|\/a2a(?:\/[A-Za-z0-9_/-]*)?|tasks\/send|tasks\/get|message\/send)["'`]/g,
    )) {
      const a2aTarget = am[1];
      const a2aPath = a2aTarget.startsWith("/")
        ? `a2a://${repo}${a2aTarget}`
        : `a2a://${repo}/rpc/${a2aTarget}`;
      const key = `A2A:${a2aPath}`;
      if (seen.has(key)) continue;
      seen.add(key);
      entries.push(
        makeEntry({
          repo,
          kind: "client_protocol",
          extendedCategory: "non_http_surface",
          method: "A2A",
          path: a2aPath,
          sourceFile: `${file}:${lineNumberAt(raw, am.index ?? 0)}`,
          surfaceLayer: "Non-HTTP/Client",
          ssrBoundary: "none",
          authMode: "oidc_jwt",
          coreV1Group: "Product-Owned",
          disposition: "keep_product_owned",
          coreV1Target: null,
          notes: "protocol:a2a_jsonrpc",
        }),
      );
    }

    // 5. Outbound platform API base contracts (`https://*.svc.plus` / `https://*.xworktech.com`)
    for (const um of raw.matchAll(
      /https:\/\/([a-z0-9.-]+\.(?:svc\.plus|xworktech\.com))(\/[A-Za-z0-9_./-]*)?/gi,
    )) {
      const host = um[1].toLowerCase();
      const rawSub = (um[2] ?? "").replace(/\/+$/, "");
      const apiBase = `https://${host}${rawSub}`;
      if (!outboundApiFiles.has(apiBase)) {
        outboundApiFiles.set(apiBase, {
          sourceFile: `${file}:${lineNumberAt(raw, um.index ?? 0)}`,
          count: 1,
        });
      } else {
        outboundApiFiles.get(apiBase).count++;
      }
    }
  }

  for (const [apiBase, meta] of [...outboundApiFiles.entries()].sort((a, b) =>
    a[0].localeCompare(b[0]),
  )) {
    entries.push(
      makeEntry({
        repo,
        kind: "client_protocol",
        extendedCategory: "non_http_surface",
        method: "CLIENT_API",
        path: apiBase,
        sourceFile: meta.sourceFile,
        surfaceLayer: "Non-HTTP/Client",
        ssrBoundary: "none",
        authMode: "oidc_jwt",
        coreV1Group: "Product-Owned",
        disposition: "keep_product_owned",
        coreV1Target: null,
        notes: `protocol:outbound_api_base; references:${meta.count}`,
      }),
    );
  }

  return entries;
}

function stripSqlCommentsKeepLines(sql) {
  let out = "";
  let inSingle = false;
  let inLineComment = false;
  let inBlockComment = false;

  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i];
    const next = sql[i + 1];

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
      if (ch === "'" && next === "'") {
        out += next;
        i++;
      } else if (ch === "'") {
        inSingle = false;
      }
      continue;
    }

    if (ch === "-" && next === "-") {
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
    }
    out += ch;
  }
  return out;
}

export function parseSqlContracts(sqlText, file) {
  const views = [];
  const functions = [];
  let auditQuery = null;
  if (!sqlText) return { views, functions, auditQuery };

  const clean = stripSqlCommentsKeepLines(sqlText);

  // Views & materialized views
  const viewRe =
    /\bCREATE\s+(?:OR\s+REPLACE\s+)?(?:MATERIALIZED\s+)?VIEW\s+(?:IF\s+NOT\s+EXISTS\s+)?([A-Za-z_][\w."]*)/gi;
  for (const m of clean.matchAll(viewRe)) {
    const isMaterialized = /\bMATERIALIZED\b/i.test(m[0]);
    const name = m[1].replace(/"/g, "");
    views.push({
      name,
      materialized: isMaterialized,
      line: lineNumberAt(clean, m.index ?? 0),
    });
  }

  // Functions / RPCs / Triggers
  const fnRe =
    /\bCREATE\s+(?:OR\s+REPLACE\s+)?FUNCTION\s+([A-Za-z_][\w."]*)\s*\([^)]*\)\s*RETURNS\s+([A-Za-z0-9_.\s[\]]+?)(?:\s+LANGUAGE|\s+AS\b|\s+STABLE\b|\s+IMMUTABLE\b|\s+VOLATILE\b|\s+SECURITY\b|;)/gi;
  for (const m of clean.matchAll(fnRe)) {
    const name = m[1].replace(/"/g, "");
    const returns = m[2].trim().replace(/\s+/g, " ");
    functions.push({
      name,
      returns,
      isTrigger: /^trigger$/i.test(returns),
      line: lineNumberAt(clean, m.index ?? 0),
    });
  }

  // Read-only pg_stat inspection scripts
  const catalogs = [...new Set([...clean.matchAll(/\b(pg_stat_[a-z0-9_]+|pg_index)\b/gi)].map((m) => m[1].toLowerCase()))].sort();
  if (catalogs.length > 0 || /pg-unused-objects\.sql$/i.test(file)) {
    const hasMutatingSql = /\b(INSERT\s+INTO|UPDATE\s+\S+\s+SET|DELETE\s+FROM|DROP\s+|ALTER\s+|TRUNCATE\s+|CREATE\s+TABLE)\b/i.test(
      clean,
    );
    const ctes = [...new Set([...clean.matchAll(/(?:\bWITH|,)\s*([a-zA-Z_]\w*)\s+AS\s*\(/gi)].map((m) => m[1]))];
    auditQuery = {
      name: path.basename(file),
      readOnlyCatalogOnly: !hasMutatingSql,
      catalogs,
      ctes,
      line: 1,
    };
  }

  return { views, functions, auditQuery };
}

export function scanDbContracts(reader) {
  const entries = [];
  if (!reader.available) return entries;

  const repo = reader.repo;
  const sqlFiles = reader
    .listFiles()
    .filter((f) => {
      if (!f.endsWith(".sql") || f.endsWith(".down.sql")) return false;
      return (
        f.startsWith("sql/") ||
        f.startsWith("migrations/") ||
        f.startsWith("db/") ||
        f.startsWith("static-analysis/templates/sql/") ||
        /pg-unused-objects\.sql$/i.test(f)
      );
    })
    .sort();

  const seenViews = new Set();
  const seenFunctions = new Set();
  const seenAudits = new Set();

  for (const file of sqlFiles) {
    const raw = reader.readFile(file);
    if (!raw) continue;
    const { views, functions, auditQuery } = parseSqlContracts(raw, file);

    for (const v of views) {
      if (seenViews.has(v.name)) continue;
      seenViews.add(v.name);
      entries.push(
        makeEntry({
          repo,
          kind: "db_contract",
          extendedCategory: "non_http_surface",
          method: "VIEW",
          path: `db://view/${v.name}`,
          sourceFile: `${file}:${v.line}`,
          surfaceLayer: "Non-HTTP/DB",
          ssrBoundary: "none",
          authMode: "db_role",
          coreV1Group: "Product-Owned",
          disposition: "keep_product_owned",
          coreV1Target: null,
          notes: v.materialized ? "db_object:materialized_view" : "db_object:view",
        }),
      );
    }

    for (const fn of functions) {
      if (seenFunctions.has(fn.name)) continue;
      seenFunctions.add(fn.name);
      entries.push(
        makeEntry({
          repo,
          kind: "db_contract",
          extendedCategory: "non_http_surface",
          method: "RPC",
          path: `db://function/${fn.name}`,
          sourceFile: `${file}:${fn.line}`,
          surfaceLayer: "Non-HTTP/DB",
          ssrBoundary: "none",
          authMode: "db_role",
          coreV1Group: fn.name.includes("finance") || fn.name.includes("entitlement")
            ? "Provisioning & Entitlements"
            : fn.name.includes("account") || fn.name.includes("user")
              ? "Identity & Tenant"
              : "Product-Owned",
          disposition: "keep_product_owned",
          coreV1Target: null,
          notes: `db_object:${fn.isTrigger ? "trigger_function" : "rpc_function"}; returns:${fn.returns}`,
        }),
      );
    }

    if (auditQuery && !seenAudits.has(auditQuery.name)) {
      seenAudits.add(auditQuery.name);
      const noteParts = [
        `readonly_catalog_only:${auditQuery.readOnlyCatalogOnly}`,
      ];
      if (auditQuery.catalogs.length > 0) {
        noteParts.push(`catalogs:${auditQuery.catalogs.join(",")}`);
      }
      if (auditQuery.ctes.length > 0) {
        noteParts.push(`ctes:${auditQuery.ctes.join(",")}`);
      }
      entries.push(
        makeEntry({
          repo,
          kind: "db_contract",
          extendedCategory: "non_http_surface",
          method: "AUDIT_QUERY",
          path: `db://audit/${auditQuery.name}`,
          sourceFile: `${file}:${auditQuery.line}`,
          surfaceLayer: "Non-HTTP/DB",
          ssrBoundary: "none",
          authMode: "db_readonly_auditor",
          coreV1Group: "Usage & Audit",
          disposition: "observability_probe",
          coreV1Target: null,
          notes: noteParts.join("; "),
        }),
      );
    }
  }

  return entries;
}

// ---------------------------------------------------------------------------
// Cross-Repo Boundary Drift Detector
// ---------------------------------------------------------------------------

export function detectBoundaryDrifts(
  portalMeta,
  routerMeta,
  gitopsMeta,
  accountsMcpMeta = null,
) {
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

  if (accountsMcpMeta) {
    drifts.push(...detectMcpDrifts(accountsMcpMeta));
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

function resolveOptionalSiblingDir(explicitDir, parentDir, candidates) {
  if (explicitDir) return path.resolve(explicitDir);
  for (const name of candidates) {
    const candidatePath = path.join(parentDir, name);
    if (existsSync(candidatePath)) return candidatePath;
  }
  return path.join(parentDir, candidates[0]);
}

function deduplicateEntries(entries) {
  const seen = new Set();
  const out = [];
  for (const entry of entries) {
    if (seen.has(entry.id)) continue;
    seen.add(entry.id);
    out.push(entry);
  }
  return out;
}

export function discoverSurfaceInventory(options = {}) {
  const portalDir = path.resolve(options.portalDir ?? DEFAULT_PORTAL_DIR);
  const parentDir = path.dirname(portalDir);
  const gitRef = options.gitRef ?? null;

  const repoConfigs = [
    { name: "portal", dir: portalDir, core: true, explicit: true },
    {
      name: "accounts",
      dir: options.accountsDir
        ? path.resolve(options.accountsDir)
        : path.join(parentDir, "accounts"),
      core: true,
      explicit: Boolean(options.accountsDir),
    },
    {
      name: "billing-service",
      dir: options.billingDir
        ? path.resolve(options.billingDir)
        : path.join(parentDir, "billing-service"),
      core: true,
      explicit: Boolean(options.billingDir),
    },
    {
      name: "content-service",
      dir: options.contentDir
        ? path.resolve(options.contentDir)
        : path.join(parentDir, "content-service"),
      core: true,
      explicit: Boolean(options.contentDir),
    },
    {
      name: "frontend-router",
      dir: options.frontendRouterDir
        ? path.resolve(options.frontendRouterDir)
        : path.join(parentDir, "frontend-router"),
      core: true,
      explicit: Boolean(options.frontendRouterDir),
    },
    {
      name: "observability",
      dir: options.observabilityDir
        ? path.resolve(options.observabilityDir)
        : path.join(parentDir, "observability"),
      core: true,
      explicit: Boolean(options.observabilityDir),
    },
    {
      name: "gitops",
      dir: options.gitopsDir
        ? path.resolve(options.gitopsDir)
        : path.join(parentDir, "gitops"),
      core: true,
      explicit: Boolean(options.gitopsDir),
    },
    // Extended independent backend / edge services
    {
      name: "xconnect-controller",
      dir: resolveOptionalSiblingDir(options.xconnectControllerDir, parentDir, [
        "xconnect-controller",
      ]),
      core: false,
      explicit: Boolean(options.xconnectControllerDir),
    },
    {
      name: "marketing-email-service",
      dir: resolveOptionalSiblingDir(options.marketingEmailDir, parentDir, [
        "marketing-email-service",
      ]),
      core: false,
      explicit: Boolean(options.marketingEmailDir),
    },
    {
      name: "task-session-orchestrator",
      dir: resolveOptionalSiblingDir(options.taskOrchestratorDir, parentDir, [
        "task-session-orchestrator",
      ]),
      core: false,
      explicit: Boolean(options.taskOrchestratorDir),
    },
    {
      name: "fluxgate",
      dir: resolveOptionalSiblingDir(options.fluxgateDir, parentDir, ["fluxgate"]),
      core: false,
      explicit: Boolean(options.fluxgateDir),
    },
    {
      name: "ai-aggregator-gateway",
      dir: resolveOptionalSiblingDir(options.aiAggregatorDir, parentDir, [
        "ai-aggregator-gateway",
        "ai-aggregator",
      ]),
      core: false,
      explicit: Boolean(options.aiAggregatorDir),
    },
    // Extended client / SDK / DeepLink / A2A repos
    {
      name: "xconnect-one",
      dir: resolveOptionalSiblingDir(options.xconnectOneDir, parentDir, [
        "xconnect-one",
      ]),
      core: false,
      explicit: Boolean(options.xconnectOneDir),
    },
    {
      name: "xconnect-app",
      dir: resolveOptionalSiblingDir(options.xconnectAppDir, parentDir, [
        "xconnect-app",
      ]),
      core: false,
      explicit: Boolean(options.xconnectAppDir),
    },
    {
      name: "xworkmate-app",
      dir: resolveOptionalSiblingDir(options.xworkmateAppDir, parentDir, [
        "xworkmate-app",
      ]),
      core: false,
      explicit: Boolean(options.xworkmateAppDir),
    },
    // Extended org .github repo (workflows + DB read-only audit SQL templates)
    {
      name: ".github",
      dir: resolveOptionalSiblingDir(options.dotGithubDir, parentDir, [".github"]),
      core: false,
      explicit: Boolean(options.dotGithubDir),
      validateAutoDiscovered: (reader) =>
        reader.hasFile("static-analysis/templates/sql/pg-unused-objects.sql") ||
        reader.listFiles("static-analysis/").length > 0 ||
        reader.listFiles("workflow-templates/").length > 0,
    },
  ];

  const readers = {};
  const generatedFromRefs = {};
  const missingSources = [];
  const missingExtendedSources = [];
  const nonMainSources = [];

  for (const cfg of repoConfigs) {
    let reader = createSourceReader(cfg.name, cfg.dir, gitRef);
    if (
      reader.available &&
      !cfg.explicit &&
      typeof cfg.validateAutoDiscovered === "function" &&
      !cfg.validateAutoDiscovered(reader)
    ) {
      reader = createSourceReader(cfg.name, null, gitRef);
    }

    readers[cfg.name] = reader;
    if (!reader.available) {
      if (cfg.core) {
        missingSources.push(cfg.name);
      } else {
        missingExtendedSources.push(cfg.name);
        if (cfg.explicit) {
          missingSources.push(cfg.name);
        }
      }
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

  // Core 7 scanners
  const portalRes = scanPortal(readers.portal);
  const accountsEntries = scanAccounts(readers.accounts);
  const accountsMcpRes = scanAccountsMcp(readers.accounts);
  const billingEntries = scanBillingService(readers["billing-service"]);
  const contentEntries = scanContentService(readers["content-service"]);
  const routerRes = scanFrontendRouter(readers["frontend-router"]);
  const obsEntries = scanObservability(readers.observability);
  const gitopsRes = scanGitops(readers.gitops);

  // Extended Category 2: Independent Backend / Edge Services
  const xconnectControllerEntries = scanXConnectController(
    readers["xconnect-controller"],
  );
  const marketingEmailEntries = scanMarketingEmailService(
    readers["marketing-email-service"],
  );
  const taskOrchestratorEntries = scanTaskSessionOrchestrator(
    readers["task-session-orchestrator"],
  );
  const fluxgateEntries = scanFluxgate(readers.fluxgate);
  const aiAggregatorEntries = scanAiAggregatorGateway(
    readers["ai-aggregator-gateway"],
  );

  // Extended Category 1 (GitHub workflow_dispatch / repository_dispatch) & Category 3 (MCP, Client/A2A, DB)
  const workflowDispatchEntries = [];
  const mcpToolEntries = [];
  for (const cfg of repoConfigs) {
    const reader = readers[cfg.name];
    if (!reader.available) continue;
    workflowDispatchEntries.push(...scanWorkflowDispatches(reader));
    mcpToolEntries.push(...scanMcpTools(reader));
  }

  const clientProtocolEntries = [
    ...scanClientProtocols(readers.portal),
    ...scanClientProtocols(readers["xconnect-one"]),
    ...scanClientProtocols(readers["xconnect-app"]),
    ...scanClientProtocols(readers["xworkmate-app"]),
  ];

  const dbContractEntries = [
    ...scanDbContracts(readers.accounts),
    ...scanDbContracts(readers["billing-service"]),
    ...scanDbContracts(readers["task-session-orchestrator"]),
    ...scanDbContracts(readers["xconnect-controller"]),
    ...scanDbContracts(readers["marketing-email-service"]),
    ...scanDbContracts(readers[".github"]),
  ];

  const rawEntries = [
    ...portalRes.entries,
    ...accountsEntries,
    ...accountsMcpRes.entries,
    ...billingEntries,
    ...contentEntries,
    ...routerRes.entries,
    ...obsEntries,
    ...gitopsRes.entries,
    ...xconnectControllerEntries,
    ...marketingEmailEntries,
    ...taskOrchestratorEntries,
    ...fluxgateEntries,
    ...aiAggregatorEntries,
    ...workflowDispatchEntries,
    ...mcpToolEntries,
    ...clientProtocolEntries,
    ...dbContractEntries,
  ];
  const entries = sortEntries(deduplicateEntries(rawEntries));
  const boundaryDrifts = detectBoundaryDrifts(
    portalRes.metadata,
    routerRes.metadata,
    gitopsRes.metadata,
    accountsMcpRes.metadata,
  );

  const mcpDriftCounts = {
    total: 0,
    mcp_layer_violation: 0,
    mcp_openapi_drift: 0,
    mcp_forbidden_field: 0,
  };
  for (const d of boundaryDrifts) {
    if (
      d.type === "mcp_layer_violation" ||
      d.type === "mcp_openapi_drift" ||
      d.type === "mcp_forbidden_field"
    ) {
      mcpDriftCounts.total += 1;
      mcpDriftCounts[d.type] += 1;
    }
  }

  const sortedRefs = Object.fromEntries(
    Object.entries(generatedFromRefs).sort((a, b) => a[0].localeCompare(b[0])),
  );

  const byExtendedCategory = {
    independent_service_api: 0,
    non_http_surface: 0,
    webhook_async_event: 0,
    ...countBy(
      entries.filter((e) => e.extendedCategory !== null),
      (e) => e.extendedCategory,
    ),
  };

  return {
    schemaVersion: SCHEMA_VERSION,
    generatedFromRefs: sortedRefs,
    summary: {
      total: entries.length,
      byRepo: countBy(entries, (e) => e.repo),
      byKind: countBy(entries, (e) => e.kind),
      bySurfaceLayer: countBy(entries, (e) => e.surfaceLayer),
      byCoreV1Group: countBy(entries, (e) => e.coreV1Group),
      byDisposition: countBy(entries, (e) => e.disposition),
      byExtendedCategory,
      missingSources: missingSources.sort(),
      missingExtendedSources: missingExtendedSources.sort(),
      nonMainSources: nonMainSources.sort((a, b) =>
        a.repo.localeCompare(b.repo),
      ),
      boundaryDrifts,
      mcpDriftCounts,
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
  if (Array.isArray(summary.missingExtendedSources)) {
    lines.push(
      `- Missing Optional Extended Sources: ${summary.missingExtendedSources.length > 0 ? summary.missingExtendedSources.map((s) => `\`${s}\``).join(", ") : "无"}`,
    );
  }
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

  if (summary.byKind || summary.byExtendedCategory) {
    lines.push("### 2.4 按表面类型（Kind）与扩展接口类别汇总");
    lines.push("");
    if (summary.byKind) {
      lines.push("| Kind | Count |");
      lines.push("| --- | ---: |");
      for (const [k, v] of Object.entries(summary.byKind)) {
        lines.push(`| \`${k}\` | ${v} |`);
      }
      lines.push("");
    }
    if (summary.byExtendedCategory) {
      lines.push("| Extended Category | Count |");
      lines.push("| --- | ---: |");
      for (const [k, v] of Object.entries(summary.byExtendedCategory)) {
        lines.push(`| \`${k}\` | ${v} |`);
      }
      lines.push("");
    }
  }

  lines.push("## 3. 跨仓库边界漂移告警（Boundary Drifts）");
  lines.push("");
  if (summary.mcpDriftCounts) {
    lines.push(
      `- Core API v1 MCP Drifts: **${summary.mcpDriftCounts.total}** (\`mcp_layer_violation\`: ${summary.mcpDriftCounts.mcp_layer_violation}, \`mcp_openapi_drift\`: ${summary.mcpDriftCounts.mcp_openapi_drift}, \`mcp_forbidden_field\`: ${summary.mcpDriftCounts.mcp_forbidden_field})`,
    );
    lines.push("");
  }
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
    xconnectControllerDir: null,
    marketingEmailDir: null,
    taskOrchestratorDir: null,
    fluxgateDir: null,
    aiAggregatorDir: null,
    xconnectOneDir: null,
    xconnectAppDir: null,
    xworkmateAppDir: null,
    dotGithubDir: null,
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
      case "--xconnect-controller-dir":
        args.xconnectControllerDir = next();
        break;
      case "--marketing-email-dir":
        args.marketingEmailDir = next();
        break;
      case "--task-orchestrator-dir":
        args.taskOrchestratorDir = next();
        break;
      case "--fluxgate-dir":
        args.fluxgateDir = next();
        break;
      case "--ai-aggregator-dir":
        args.aiAggregatorDir = next();
        break;
      case "--xconnect-one-dir":
        args.xconnectOneDir = next();
        break;
      case "--xconnect-app-dir":
        args.xconnectAppDir = next();
        break;
      case "--xworkmate-app-dir":
        args.xworkmateAppDir = next();
        break;
      case "--dot-github-dir":
        args.dotGithubDir = next();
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
      case "--output-json":
        args.out = next();
        args.format = "json";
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
            "Core Options:",
            "  --portal-dir <path>",
            "  --accounts-dir <path>",
            "  --billing-dir <path>",
            "  --content-dir <path>",
            "  --frontend-router-dir <path>",
            "  --observability-dir <path>",
            "  --gitops-dir <path>",
            "",
            "Extended Surface Options (optional; auto-discovered as siblings if present):",
            "  --xconnect-controller-dir <path>",
            "  --marketing-email-dir <path>",
            "  --task-orchestrator-dir <path>",
            "  --fluxgate-dir <path>",
            "  --ai-aggregator-dir <path>",
            "  --xconnect-one-dir <path>",
            "  --xconnect-app-dir <path>",
            "  --xworkmate-app-dir <path>",
            "  --dot-github-dir <path>",
            "",
            "Output & Provenance Options:",
            "  --git-ref <ref>              Read files from git ref (e.g. origin/main)",
            "  --format <json|md>           Output format (default: json)",
            "  --out <path>                 Write output to file instead of stdout",
            "  --output-json <path>         Alias for --format json --out <path>",
            "  --fail-on-missing-sources    Exit non-zero if any required source repo is missing",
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
