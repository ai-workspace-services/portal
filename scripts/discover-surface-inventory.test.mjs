import assert from "node:assert/strict";
import { existsSync, mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import {
  CORE_V1_MCP_FACADE_PATH,
  CORE_V1_MCP_MANIFEST_PATH,
  CORE_V1_OPENAPI_PATH,
  SCHEMA_VERSION,
  checkMcpPathViolation,
  createSourceReader,
  detectMcpDrifts,
  discoverSurfaceInventory,
  findForbiddenMcpFields,
  formatInventoryMarkdown,
  parseCapabilitiesModule,
  parseCliArgs,
  parseEdgeRoutingYaml,
  parseFluxgateConfig,
  parseGrafanaConfigMapDashboards,
  parseMcpFacadeRoutes,
  parseOpenApiCoreV1McpOps,
  parseSqlContracts,
  parseWorkflowDispatches,
  scanAccountsMcp,
  unescapeYamlDoubleQuoted,
} from "./discover-surface-inventory.mjs";

function writeFiles(root, files) {
  for (const [rel, content] of Object.entries(files)) {
    const full = path.join(root, rel);
    mkdirSync(path.dirname(full), { recursive: true });
    writeFileSync(full, content, "utf8");
  }
}

function createFixtureFleet() {
  const tmpRoot = mkdtempSync(path.join(os.tmpdir(), "surface-discovery-test-"));

  const portalDir = path.join(tmpRoot, "portal");
  const accountsDir = path.join(tmpRoot, "accounts");
  const billingDir = path.join(tmpRoot, "billing-service");
  const contentDir = path.join(tmpRoot, "content-service");
  const routerDir = path.join(tmpRoot, "frontend-router");
  const obsDir = path.join(tmpRoot, "observability");
  const gitopsDir = path.join(tmpRoot, "gitops");

  writeFiles(portalDir, {
    "config/cloudflare-boundaries.json": JSON.stringify({
      boundaries: {
        public: {
          worker_name: "frontend-ssr-public",
          route_suffixes: ["/*", "/_edge/public/*"],
        },
        auth: {
          worker_name: "frontend-ssr-auth",
          route_suffixes: ["/login*", "/register*", "/_edge/auth/*"],
        },
        console: {
          worker_name: "frontend-ssr-console",
          route_suffixes: ["/panel*", "/dashboard*", "/referrals*", "/_edge/console/*"],
        },
        workspace: {
          worker_name: "frontend-ssr-workspace",
          route_suffixes: ["/ai-workspace*", "/xworkmate*", "/_edge/workspace/*"],
        },
      },
    }),
    "config/feature_flags.yaml": `
build_profiles:
  xconnect:
    pages:
      - (auth)/login/page.tsx
      - panel/page.tsx
    route_handlers:
      - api/auth/session/route.ts
`,
    "src/config/feature-toggles.json": JSON.stringify({
      appModules: { children: { docs: { enabled: true, channel: "beta" } } },
    }),
    "src/config/capabilities.generated.ts": `
import { cloudHubCopy } from "@/lib/cloud-hub-copy";
export const capabilities = {
  "builtinRouteContracts": {
    "portal.builtin.user_center": [
      {
        "id": "globalMesh",
        "path": "/panel/cloud-hub",
        "label": cloudHubCopy.zh.navTopology,
        "guard": { "requireLogin": true }
      },
      {
        "id": "ops",
        "path": "/panel/ops",
        "label": "Ops",
        "guard": { "requireLogin": true, "roles": ["admin", "operator"] }
      }
    ],
    "portal.builtin.xconnect_zero": [
      {
        "id": "xconnectZero",
        "path": "/panel/xconnect-zero",
        "label": "XConnect Zero",
        "guard": { "requireLogin": true, "roles": ["admin", "operator", "user"] },
        "featureFlag": { "envVar": "NEXT_PUBLIC_FEATURE_XCONNECT_ZERO_MODULE" }
      }
    ]
  }
} as const
`,
    "src/middleware.ts": `
const NOINDEX_PATH_PREFIXES = ["/panel", "/login", "/referrals"] as const;
function isProtectedPath(pathname: string): boolean {
  return pathname === "/panel" || pathname.startsWith("/panel/") || pathname === "/referrals";
}
const productHostRoutes = {
  [XCONNECT_HOST]: "/products/xconnect",
};
`,
    "src/app/page.tsx": "export default function Home() { return null; }\n",
    "src/app/(auth)/login/page.tsx": "export default function Login() { return null; }\n",
    "src/app/panel/page.tsx": "export default function Panel() { return null; }\n",
    "src/app/panel/[...segments]/page.tsx": "export default function PanelCatchAll() { return null; }\n",
    "src/app/api/auth/session/route.ts": `
import { getAccountServiceApiBaseUrl } from "@server/serviceConfig";
export async function GET() { return new Response("{}"); }
export async function DELETE() { return new Response("{}"); }
`,
    "src/app/api/auth/password/forgot/route.ts": `
export async function POST() { return new Response("{}"); }
`,
    "src/app/api/xconnect-zero/[...segments]/route.ts": `
import { getXConnectZeroServiceBaseUrl } from "@server/serviceConfig";
export async function GET() { return new Response("{}"); }
`,
    "src/app/.well-known/oauth-authorization-server/route.ts": `
export async function GET() { return new Response("{}"); }
export async function HEAD() { return new Response(null); }
`,
    "src/app/.well-known/security.txt/route.ts": `
export async function GET() { return new Response(""); }
`,
    "src/app/agent-markdown/route.ts": `
export async function GET() { return new Response(""); }
export async function HEAD() { return new Response(null); }
`,
    "src/app/auth.md/route.ts": `
export async function GET() { return new Response(""); }
`,
    "src/app/robots.txt/route.ts": `
export async function GET() { return new Response(""); }
`,
  });

  writeFiles(accountsDir, {
    "api/api.go": `package api
func RegisterRoutes(r *gin.Engine, h *handler) {
	r.GET("/healthz", h.healthz)
	r.GET("/.well-known/jwks.json", h.jwks)

	authGroup := r.Group("/api/auth")
	authGroup.POST("/login", h.login)
	if !h.disableLegacyMarketingEmailRoutes {
		authGroup.GET("/email-preferences", h.getEmailPreferences)
	}
	if h.accountDeletionRequestsEnabled {
		authGroup.POST("/account/deletion-request", h.requestAccountDeletion)
	}

	authProtected := authGroup.Group("")
	authProtected.Use(h.tokenService.AuthMiddleware())
	authProtected.GET("/session", h.session)
	authProtected.GET("/admin/audit", h.adminListAuditLogs)

	internalGroup := r.Group("/api/internal")
	internalGroup.Use(auth.InternalAuthMiddleware())
	internalGroup.POST("/bridge/credentials/introspect", h.introspectBridgeCredential)

	if !h.disableLegacyAgentServerRoutes {
		r.POST("/api/observability/internal/xconnect/identity", xconnectObservabilitySearchAuth(), h.resolveXConnectTelemetryIdentity)
	}

	apiGroup := r.Group("/api")
	apiGroup.Use(h.tokenService.AuthMiddleware())
	apiGroup.GET("/users", h.listUsers)
	registerAdminRoutes(apiGroup, h)

	if !h.disableLegacyOverlayRoutes {
		h.registerOverlayV1Routes(r)
	}
}
`,
    "api/admin_users_metrics.go": `package api
func registerAdminRoutes(group *gin.RouterGroup, h *handler) {
	admin := group.Group("/admin")
	admin.GET("/users/metrics", h.adminUsersMetrics)
}
`,
    "api/overlay_v1.go": `package api
func (h *handler) registerOverlayV1Routes(r *gin.Engine) {
	group := r.Group("/api/overlay/v1")
	group.POST("/registrations", overlayHTTP.Register)
	userGroup := r.Group("/api/overlay/v1")
	userGroup.Use(h.tokenService.AuthMiddleware())
	userGroup.GET("/gateways", func(c *gin.Context) {
		overlayHTTP.UserGateways(c, "u1")
	})
}
`,
  });

  writeFiles(billingDir, {
    "internal/httpapi/handler.go": `package httpapi
func (h *Handler) Routes() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("/healthz", h.healthz)
	mux.HandleFunc("/v1/jobs/reconcile", h.reconcile)
	mux.HandleFunc("/v1/ingest/snapshots", h.ingestSnapshot)
	mux.Handle("/internal/debug/tracing", observability.DebugTracingHandler("web-saas-billing", h.token))
	return mux
}
func (h *Handler) healthz(w http.ResponseWriter, r *http.Request) {}
func (h *Handler) reconcile(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost { return }
}
func (h *Handler) ingestSnapshot(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost { return }
	if strings.TrimSpace(r.Header.Get("Authorization")) != "Bearer "+h.token { return }
}
`,
  });

  writeFiles(contentDir, {
    "internal/http/routes.go": `package httpapi
func (a *App) Routes() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("/healthz", a.handleHealth)
	mux.HandleFunc("/docs", a.handlePublicDocs)
	api := http.NewServeMux()
	api.HandleFunc("/api/v1/docs/home", a.handleDocsHome)
	api.HandleFunc("/api/v1/admin/reload", a.handleReload)
	mux.Handle("/api/", RequireServiceToken(a.cfg.InternalServiceToken, api))
	return mux
}
func (a *App) handleHealth(w http.ResponseWriter, r *http.Request) {}
func (a *App) handlePublicDocs(w http.ResponseWriter, r *http.Request) {}
func (a *App) handleDocsHome(w http.ResponseWriter, r *http.Request) {}
func (a *App) handleReload(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost { return }
}
`,
  });

  writeFiles(routerDir, {
    "src/routes.ts": `
const AUTH_PREFIXES = ['/login', '/register'] as const;
const AUTH_API_PREFIXES = ['/api/auth', '/api/v1/auth'] as const;
const MFA_BFF_PREFIX = '/api/auth/mfa';
const PORTAL_BFF_AUTH_PATHS = ['/api/auth/session'] as const;
const PORTAL_BFF_XCONNECT_ZERO_PATHS = ['/api/xconnect-zero'] as const;
const CONTENT_PREFIXES = ['/blogs', '/docs'] as const;
const CONSOLE_PREFIXES = ['/panel', '/dashboard', '/referrals'] as const;
const WORKSPACE_PREFIXES = ['/ai-workspace', '/xworkmate'] as const;
export const STATIC_SECTIONS = ['blogs', 'docs', 'products', 'support'] as const;
`,
  });

  writeFiles(obsDir, {
    "grafana/plugins/xconnect-user-diagnostics-app/src/plugin.json": JSON.stringify({
      id: "aiworkspace-xconnectuserdiagnostics-app",
      includes: [
        {
          type: "page",
          name: "XConnect Diagnostics",
          path: "/a/%PLUGIN_ID%",
          role: "Admin",
        },
      ],
    }),
    "grafana/plugins/xconnect-user-diagnostics-app/pkg/plugin/resources.go": `package plugin
func callDeps() {
	_ = baseURL + "/api/observability/internal/xconnect/identity"
	_ = baseURL + "/select/jaeger/api/traces?"
}
func (a *App) registerRoutes(mux *http.ServeMux) {
	mux.HandleFunc("/connections/search", a.handleConnectionSearch)
}
`,
  });

  writeFiles(gitopsDir, {
    "topology/prod/hybrid/runtime-topology.yaml": `apiVersion: gitops.svc.plus/v1alpha1
kind: EdgeRoutingConfig
metadata:
  name: web-saas
  environment: prod
  mode: hybrid
spec:
  serverless:
    ssr:
      - id: console
        worker_name: frontend-ssr-console-prod
        route_suffixes:
          - /panel*
          - /dashboard*
          - /_edge/console/*
    edge_gateway:
      boundaries:
        - id: auth
          worker_name: edge-gateway-auth-prod
          route: /api/auth/*
`,
    "topology/prod/selfhost/runtime-topology.yaml": `apiVersion: gitops.svc.plus/v1alpha1
kind: EdgeRoutingConfig
metadata:
  name: web-saas
  environment: prod
  mode: selfhost
spec:
  vps:
    stack: full-stack
`,
    "services/platform-observability/prod/imported-grafana/source-grafana-general-0.yaml": `apiVersion: v1
kind: ConfigMap
metadata:
  name: source-grafana-general-0
data:
  xconnect-user-connection-diagnostics.json: "{\\n  \\"panels\\": [\\n    {\\n      \\"options\\": {\\n        \\"content\\": \\"[Open](/a/aiworkspace-xconnectuserdiagnostics-app)\\"\\n      }\\n    }\\n  ],\\n  \\"tags\\": [\\"xconnect\\", \\"traces\\"],\\n  \\"title\\": \\"XConnect 用户慢连接诊断\\",\\n  \\"uid\\": \\"xconnect-user-connection-diagnostics\\"\\n}\\n"
`,
  });

  return {
    tmpRoot,
    portalDir,
    accountsDir,
    billingDir,
    contentDir,
    routerDir,
    obsDir,
    gitopsDir,
  };
}

test("parseCapabilitiesModule handles non-JSON JS identifiers safely", () => {
  const parsed = parseCapabilitiesModule(`
import { cloudHubCopy } from "@/lib/cloud-hub-copy";
export const capabilities = {
  "builtinRouteContracts": {
    "portal.builtin.user_center": [
      { "id": "globalMesh", "path": "/panel/cloud-hub", "label": cloudHubCopy.zh.navTopology }
    ]
  }
} as const
export type Foo = string;
`);
  assert.ok(parsed);
  assert.equal(
    parsed.builtinRouteContracts["portal.builtin.user_center"][0].label,
    "cloudHubCopy.zh.navTopology",
  );
});

test("unescapeYamlDoubleQuoted + parseGrafanaConfigMapDashboards parses multi-line YAML scalars", () => {
  const unescaped = unescapeYamlDoubleQuoted(
    '{\\n  "title": "XConnect",\n  \\\n    \\ "uid": "xc-1"\\n}',
  );
  assert.deepEqual(JSON.parse(unescaped), { title: "XConnect", uid: "xc-1" });

  const dashboards = parseGrafanaConfigMapDashboards(`apiVersion: v1
kind: ConfigMap
data:
  diag.json: "{\\n  \\"uid\\": \\"xconnect-diag\\",\\n  \\"title\\": \\"Diag\\",\\n  \\"panels\\": [{\\"content\\": \\"/a/aiworkspace-xconnectuserdiagnostics-app\\"}]\\n}\\n"
`);
  assert.equal(dashboards.length, 1);
  assert.equal(dashboards[0].dashboard?.uid, "xconnect-diag");
});

test("parseEdgeRoutingYaml treats ssr and edge_gateway as optional in mode:selfhost", () => {
  const selfhost = parseEdgeRoutingYaml(`
metadata:
  environment: prod
  mode: selfhost
spec:
  vps:
    stack: full-stack
`);
  assert.equal(selfhost.environment, "prod");
  assert.equal(selfhost.mode, "selfhost");
  assert.deepEqual(selfhost.ssr, []);
  assert.deepEqual(selfhost.edgeGatewayBoundaries, []);
});

test("full fixture discovery covers all 7 surfaces, Gap 1-4 fixes, boundary drifts, sorting & formatting", () => {
  const f = createFixtureFleet();
  try {
    const inv = discoverSurfaceInventory({
      portalDir: f.portalDir,
      accountsDir: f.accountsDir,
      billingDir: f.billingDir,
      contentDir: f.contentDir,
      frontendRouterDir: f.routerDir,
      observabilityDir: f.obsDir,
      gitopsDir: f.gitopsDir,
    });

    assert.equal(inv.schemaVersion, SCHEMA_VERSION);
    assert.deepEqual(inv.summary.missingSources, []);
    // Fixture dirs are non-git working trees, so provenance marks them non-main transparently
    assert.equal(inv.summary.nonMainSources.length, 7);

    // Gap 1: Portal protocol routes (.well-known/*, agent-markdown, auth.md, robots.txt)
    const wellKnownOauth = inv.entries.find(
      (e) => e.repo === "portal" && e.method === "GET" && e.path === "/.well-known/oauth-authorization-server",
    );
    assert.equal(wellKnownOauth?.kind, "protocol_route");
    assert.equal(wellKnownOauth?.surfaceLayer, "Edge/Router");
    assert.equal(wellKnownOauth?.coreV1Group, "Identity & Tenant");

    const agentMd = inv.entries.find(
      (e) => e.repo === "portal" && e.method === "GET" && e.path === "/agent-markdown",
    );
    assert.equal(agentMd?.kind, "protocol_route");
    assert.equal(agentMd?.surfaceLayer, "Frontend SSR");

    // Dynamic extension catch-all route + user role check for xconnect-zero
    const xcz = inv.entries.find(
      (e) => e.repo === "portal" && e.method === "PAGE" && e.path === "/panel/xconnect-zero",
    );
    assert.equal(xcz?.authMode, "cookie_csrf_bff");
    assert.match(xcz?.notes ?? "", /dynamic_catch_all:\/panel\/\[\.\.\.segments\]/);

    // Gap 2: Accounts cross-function group (/api/admin/users/metrics), inline handler (/api/overlay/v1/gateways),
    // inline middleware (/api/observability/internal/xconnect/identity), and feature-flag guards
    const adminMetrics = inv.entries.find(
      (e) => e.repo === "accounts" && e.path === "/api/admin/users/metrics",
    );
    assert.ok(adminMetrics);
    assert.equal(adminMetrics.authMode, "admin_rbac");

    const overlayGateways = inv.entries.find(
      (e) => e.repo === "accounts" && e.path === "/api/overlay/v1/gateways",
    );
    assert.ok(overlayGateways);
    assert.equal(overlayGateways.authMode, "oidc_jwt");
    assert.equal(overlayGateways.coreV1Group, "Legacy Cutover");
    assert.match(overlayGateways.notes, /!h\.disableLegacyOverlayRoutes/);

    const obsIdentity = inv.entries.find(
      (e) => e.repo === "accounts" && e.path === "/api/observability/internal/xconnect/identity",
    );
    assert.ok(obsIdentity);
    assert.equal(obsIdentity.authMode, "scoped_token");
    assert.equal(obsIdentity.surfaceLayer, "Internal S2S /v1/internal/*");

    const jwks = inv.entries.find(
      (e) => e.repo === "accounts" && e.path === "/.well-known/jwks.json",
    );
    assert.equal(jwks?.coreV1Group, "Identity & Tenant");
    assert.equal(jwks?.coreV1Target, "GET /.well-known/jwks.json");

    // Billing & Content ServeMux routes
    const ingest = inv.entries.find(
      (e) => e.repo === "billing-service" && e.path === "/v1/ingest/snapshots",
    );
    assert.equal(ingest?.method, "POST");
    assert.equal(ingest?.authMode, "service_token");
    assert.equal(ingest?.coreV1Target, "POST /v1/internal/usage/events");

    const contentReload = inv.entries.find(
      (e) => e.repo === "content-service" && e.path === "/api/v1/admin/reload",
    );
    assert.equal(contentReload?.method, "POST");
    assert.equal(contentReload?.authMode, "service_token");
    assert.equal(contentReload?.disposition, "keep_product_owned");

    // Observability plugin + GitOps Grafana dashboard
    const pluginSearch = inv.entries.find(
      (e) =>
        e.repo === "observability" &&
        e.path === "/api/plugins/aiworkspace-xconnectuserdiagnostics-app/resources/connections/search",
    );
    assert.equal(pluginSearch?.method, "POST");
    assert.equal(pluginSearch?.surfaceLayer, "Observability/Plugin");

    const grafanaDash = inv.entries.find(
      (e) => e.repo === "gitops" && e.path === "/d/xconnect-user-connection-diagnostics",
    );
    assert.equal(grafanaDash?.kind, "observability_dashboard");
    assert.match(grafanaDash?.notes ?? "", /\/a\/aiworkspace-xconnectuserdiagnostics-app/);

    // Boundary drifts: /referrals* missing in gitops, /api/auth/password/forgot missing in frontend-router
    assert.ok(
      inv.summary.boundaryDrifts.some(
        (d) =>
          d.type === "ssr_prefix_missing_in_gitops_topology" &&
          d.prefix === "/referrals*",
      ),
    );
    assert.ok(
      inv.summary.boundaryDrifts.some(
        (d) =>
          d.type === "portal_bff_missing_in_frontend_router" &&
          d.prefix === "/api/auth/password/forgot",
      ),
    );

    // Deterministic sorting: repo -> path -> method -> id
    for (let i = 1; i < inv.entries.length; i++) {
      const prev = inv.entries[i - 1];
      const curr = inv.entries[i];
      const cmp =
        prev.repo.localeCompare(curr.repo) ||
        prev.path.localeCompare(curr.path) ||
        prev.method.localeCompare(curr.method) ||
        prev.id.localeCompare(curr.id);
      assert.ok(cmp <= 0, `Entries not sorted at index ${i}`);
    }

    // Markdown rendering
    const md = formatInventoryMarkdown(inv);
    assert.match(md, /# Core API v1 全量路由、SSR 与后端 API 动态盘点清单/);
    assert.match(md, /跨仓库边界漂移告警/);
    assert.match(md, /`\/referrals\*`/);
  } finally {
    rmSync(f.tmpRoot, { recursive: true, force: true });
  }
});

test("failOnMissingSources throws when optional sibling repos are missing, default mode records missingSources", () => {
  const soloRoot = mkdtempSync(path.join(os.tmpdir(), "surface-discovery-solo-"));
  const soloPortal = path.join(soloRoot, "portal");
  writeFiles(soloPortal, {
    "config/cloudflare-boundaries.json": JSON.stringify({
      boundaries: { public: { worker_name: "frontend-ssr-public", route_suffixes: ["/*"] } },
    }),
    "src/app/page.tsx": "export default function Home() { return null; }\n",
  });
  try {
    const inv = discoverSurfaceInventory({ portalDir: soloPortal });
    assert.equal(inv.summary.missingSources.length, 6);
    assert.deepEqual(inv.summary.missingSources, [
      "accounts",
      "billing-service",
      "content-service",
      "frontend-router",
      "gitops",
      "observability",
    ]);

    assert.throws(
      () =>
        discoverSurfaceInventory({
          portalDir: soloPortal,
          failOnMissingSources: true,
        }),
      /Missing required discovery sources/,
    );
  } finally {
    rmSync(soloRoot, { recursive: true, force: true });
  }
});

test("parseCliArgs rejects unknown flags and invalid format", () => {
  assert.throws(() => parseCliArgs(["--unknown"]), /Unknown CLI flag/);
  assert.throws(() => parseCliArgs(["--format", "xml"]), /Unsupported --format/);
  const parsed = parseCliArgs([
    "--git-ref",
    "origin/main",
    "--format",
    "md",
    "--fail-on-missing-sources",
    "--xconnect-controller-dir",
    "/tmp/xc-ctrl",
    "--marketing-email-dir",
    "/tmp/mkt-email",
    "--task-orchestrator-dir",
    "/tmp/task-orch",
    "--fluxgate-dir",
    "/tmp/fluxgate",
    "--ai-aggregator-dir",
    "/tmp/ai-agg",
    "--xconnect-one-dir",
    "/tmp/xc-one",
    "--xconnect-app-dir",
    "/tmp/xc-app",
    "--xworkmate-app-dir",
    "/tmp/xwm-app",
    "--dot-github-dir",
    "/tmp/dot-github",
  ]);
  assert.equal(parsed.gitRef, "origin/main");
  assert.equal(parsed.format, "md");
  assert.equal(parsed.failOnMissingSources, true);
  assert.equal(parsed.xconnectControllerDir, "/tmp/xc-ctrl");
  assert.equal(parsed.marketingEmailDir, "/tmp/mkt-email");
  assert.equal(parsed.taskOrchestratorDir, "/tmp/task-orch");
  assert.equal(parsed.fluxgateDir, "/tmp/fluxgate");
  assert.equal(parsed.aiAggregatorDir, "/tmp/ai-agg");
  assert.equal(parsed.xconnectOneDir, "/tmp/xc-one");
  assert.equal(parsed.xconnectAppDir, "/tmp/xc-app");
  assert.equal(parsed.xworkmateAppDir, "/tmp/xwm-app");
  assert.equal(parsed.dotGithubDir, "/tmp/dot-github");

  const outJson = parseCliArgs(["--output-json", "/tmp/out.json"]);
  assert.equal(outJson.out, "/tmp/out.json");
  assert.equal(outJson.format, "json");
});

test("parseWorkflowDispatches parses repository_dispatch types and workflow_dispatch inputs", () => {
  const parsed = parseWorkflowDispatches(`
name: Content Sync Pipeline
on:
  repository_dispatch:
    types:
      - content-updated
      - docs-rebuild
  workflow_dispatch:
    inputs:
      release_tag:
        description: Immutable release tag
      dry_run:
        default: "true"
jobs:
  build:
    runs-on: ubuntu-latest
`);
  assert.equal(parsed.workflowName, "Content Sync Pipeline");
  assert.deepEqual(
    parsed.repositoryDispatches.map((r) => r.type),
    ["content-updated", "docs-rebuild"],
  );
  assert.deepEqual(parsed.workflowDispatch?.inputs, ["release_tag", "dry_run"]);
});

test("parseFluxgateConfig parses named matchers, handle_path, reverse_proxy, and hybrid_proxy upstreams", () => {
  const routes = parseFluxgateConfig(`
{
    metrics 0.0.0.0:9102
}
accounts.svc.plus {
    @health path /healthz
    handle @health {
        respond "ok" 200
    }
    @xconnect_dual {
        path /api/agent-server/v1/* /api/overlay/v1/*
    }
    handle @xconnect_dual {
        hybrid_proxy {
            mode weighted_failover
            upstream cf_worker https://edge.workers.dev {
                weight 80
            }
            upstream go_origin http://go.internal:80 {
                weight 20
            }
        }
    }
    handle_path /xray-exporter/* {
        reverse_proxy 127.0.0.1:8080
    }
}
`);
  assert.equal(routes.length, 4);
  const dual = routes.find((r) => r.path === "/api/overlay/v1/*");
  assert.ok(dual);
  assert.equal(dual.proxyMode, "hybrid_proxy:weighted_failover");
  assert.deepEqual(dual.upstreams, [
    "cf_worker=https://edge.workers.dev",
    "go_origin=http://go.internal:80",
  ]);
  const exporter = routes.find((r) => r.path === "/xray-exporter/*");
  assert.equal(exporter?.proxyMode, "reverse_proxy");
  assert.deepEqual(exporter?.upstreams, ["127.0.0.1:8080"]);
});

test("parseSqlContracts parses views, RPC functions, and read-only pg_stat audit queries", () => {
  const parsed = parseSqlContracts(
    `
-- Read-only catalog query
CREATE OR REPLACE VIEW public.v_active_entitlements AS SELECT 1;
CREATE FUNCTION public.guard_pending_account_deletion() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN END; $$;
WITH db_stats AS (SELECT * FROM pg_stat_database),
unused_indexes AS (SELECT * FROM pg_stat_user_indexes JOIN pg_index ON true)
SELECT * FROM unused_indexes;
`,
    "static-analysis/templates/sql/pg-unused-objects.sql",
  );
  assert.equal(parsed.views.length, 1);
  assert.equal(parsed.views[0].name, "public.v_active_entitlements");
  assert.equal(parsed.functions.length, 1);
  assert.equal(parsed.functions[0].name, "public.guard_pending_account_deletion");
  assert.equal(parsed.functions[0].isTrigger, true);
  assert.equal(parsed.auditQuery?.readOnlyCatalogOnly, true);
  assert.deepEqual(parsed.auditQuery?.catalogs, [
    "pg_index",
    "pg_stat_database",
    "pg_stat_user_indexes",
  ]);
});

test("extended 3-category discovery covers webhooks, workflow dispatches, independent services, MCP, client protocols, and DB contracts", () => {
  const f = createFixtureFleet();
  try {
    // Augment core repos with webhooks, workflows, MCP tools, A2A card, and SQL contracts
    writeFiles(f.portalDir, {
      ".github/workflows/content-sync.yml": `
name: Sync Content
on:
  repository_dispatch:
    types: [content-updated]
  workflow_dispatch:
    inputs:
      deploy_env:
        description: Target env
jobs: {}
`,
      "src/app/api/operations/mcp/route.ts": `
const tools = [
  { name: "operations_get_catalog", description: "Read catalog", annotations: { readOnlyHint: true } },
  { name: "operations_create_plan", description: "Create plan" }
];
export async function POST(req) {
  if (body.method === "tools/list") return Response.json({ tools });
  if (body.method === "tools/call") return Response.json({});
}
`,
      "src/app/.well-known/mcp/server-card.json/route.ts": `
export async function GET() {
  return Response.json({ transport: { endpoint: \`\${origin}/api/mcp\` } });
}
`,
      "src/app/.well-known/agent-card.json/route.ts": `
export async function GET() {
  return Response.json({ protocol: "a2a", jsonrpc: "2.0" });
}
`,
    });

    writeFiles(f.accountsDir, {
      "api/webhooks.go": `package api
func registerWebhookRoutes(r *gin.Engine, h *handler) {
	r.POST("/api/billing/stripe/webhook", h.stripeWebhook)
	r.POST("/api/billing/apple/notifications", h.appleNotification)
}
func (h *handler) stripeWebhook(c *gin.Context) {
	_ = h.store.BeginStripeWebhookEvent(c, nil)
}
func (h *handler) appleNotification(c *gin.Context) {
	_ = "signedPayload notificationUUID"
}
`,
      "api/api.go": `package api
func RegisterRoutes(r *gin.Engine, h *handler) {
	r.GET("/healthz", h.healthz)
	registerWebhookRoutes(r, h)
}
`,
      "sql/migrations/20261201_entitlements_view.up.sql": `
CREATE OR REPLACE VIEW public.v_tenant_entitlements AS SELECT 1;
CREATE FUNCTION public.sync_entitlement_version() RETURNS void LANGUAGE plpgsql AS $$ BEGIN END; $$;
`,
    });

    writeFiles(f.billingDir, {
      "internal/httpapi/webhooks.go": `package httpapi
func (h *Handler) WebhookRoutes() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("POST /v1/webhooks/stripe", h.handleStripeWebhook)
	return mux
}
func (h *Handler) handleStripeWebhook(w http.ResponseWriter, r *http.Request) {}
`,
    });

    // Category 2: Independent backend / edge service repos
    const xconnectCtrlDir = path.join(f.tmpRoot, "xconnect-controller");
    const marketingEmailDir = path.join(f.tmpRoot, "marketing-email-service");
    const taskOrchDir = path.join(f.tmpRoot, "task-session-orchestrator");
    const fluxgateDir = path.join(f.tmpRoot, "fluxgate");
    const aiAggDir = path.join(f.tmpRoot, "ai-aggregator-gateway");

    writeFiles(xconnectCtrlDir, {
      "internal/http/routes.go": `package httpapi
func Register(r *gin.Engine) {
	r.GET("/healthz", healthz)
	g := r.Group("/api/overlay/v1")
	g.Use(AuthMiddleware())
	g.POST("/nodes/register", registerNode)
	g.POST("/nodes/heartbeat", nodeHeartbeat)
}
`,
    });

    writeFiles(marketingEmailDir, {
      "internal/http/routes.go": `package httpapi
func Register(r *gin.Engine) {
	r.GET("/healthz", healthz)
	r.POST("/api/v1/campaigns/send", sendCampaign)
	r.GET("/api/v1/email-preferences", getPrefs)
	r.POST("/api/v1/email-unsubscribe", unsubscribe)
}
`,
    });

    writeFiles(taskOrchDir, {
      "internal/tasksession/server.go": `package tasksession
func (s *Server) registerRoutes() {
	s.mux.HandleFunc("GET /healthz", s.handleHealthz)
	s.mux.HandleFunc("POST /api/v1/namespaces/{namespaceID}/sessions", s.withUserAuth(s.handleCreate))
	s.mux.HandleFunc("POST /api/internal/task-scheduler/claim", s.withSchedulerAuth(s.handleClaim))
}
`,
      "workers/edge/src/index.ts": `
app.get("/healthz", (c) => c.json({ ok: true }));
app.all("/api/internal/task-scheduler/*", schedulerForward);
`,
    });

    writeFiles(fluxgateDir, {
      "examples/Fluxgatefile.k3s-hybrid.example": `
accounts.svc.plus {
    @dual path /api/overlay/v1/*
    handle @dual {
        hybrid_proxy {
            mode weighted_failover
            upstream cf_worker https://edge.workers.dev { weight 80 }
            upstream go_origin http://go.internal:80 { weight 20 }
        }
    }
}
`,
      "src/metrics.rs": `
fn serve() {
  let _ = "/metrics";
  let _ = "/healthz";
}
`,
    });

    writeFiles(aiAggDir, {
      "config/Caddyfile": `
:8080 {
  handle /v1/chat/completions { reverse_proxy 127.0.0.1:3000 }
  handle /v1/models { reverse_proxy 127.0.0.1:3000 }
  handle /mcp { reverse_proxy 127.0.0.1:3001 }
}
`,
      "mcp/tools.json": JSON.stringify({
        tools: [{ name: "gateway_route_model" }],
      }),
    });

    // Category 3: Client repos & .github DB audit template
    const xconnectOneDir = path.join(f.tmpRoot, "xconnect-one");
    const xconnectAppDir = path.join(f.tmpRoot, "xconnect-app");
    const xworkmateAppDir = path.join(f.tmpRoot, "xworkmate-app");
    const dotGithubDir = path.join(f.tmpRoot, ".github");

    writeFiles(xconnectOneDir, {
      "cmd/client/config.go": `package client
const DefaultAccountsBase = "https://accounts.svc.plus/v1"
const DeepLinkPrefix = "xconnect-one://connect"
`,
    });

    writeFiles(xconnectAppDir, {
      "ios/Runner/Info.plist": `
<plist><dict>
  <key>CFBundleURLSchemes</key>
  <array><string>xconnect</string></array>
</dict></plist>
`,
      "android/app/src/main/AndroidManifest.xml": `
<manifest><application><activity><intent-filter>
  <data android:scheme="xconnect" android:host="auth" />
</intent-filter></activity></application></manifest>
`,
      "lib/config.dart": `const apiBase = "https://xconnect.svc.plus/api";`,
    });

    writeFiles(xworkmateAppDir, {
      "src/a2a.ts": `
export const AGENT_CARD = "/.well-known/agent-card.json";
export const A2A_METHOD = "tasks/send";
export const LINK = "xworkmate://session/open";
`,
    });

    writeFiles(dotGithubDir, {
      "static-analysis/templates/sql/pg-unused-objects.sql": `
WITH db_stats AS (SELECT * FROM pg_stat_database),
unused_indexes AS (SELECT * FROM pg_stat_user_indexes JOIN pg_index ON true),
zombie_tables AS (SELECT * FROM pg_stat_user_tables)
SELECT * FROM db_stats;
`,
      ".github/workflows/reusable-surface-audit.yml": `
name: Reusable Surface Audit
on:
  workflow_dispatch:
    inputs:
      report_week:
        description: Week
`,
    });

    const inv = discoverSurfaceInventory({
      portalDir: f.portalDir,
      accountsDir: f.accountsDir,
      billingDir: f.billingDir,
      contentDir: f.contentDir,
      frontendRouterDir: f.routerDir,
      observabilityDir: f.obsDir,
      gitopsDir: f.gitopsDir,
      xconnectControllerDir: xconnectCtrlDir,
      marketingEmailDir: marketingEmailDir,
      taskOrchestratorDir: taskOrchDir,
      fluxgateDir: fluxgateDir,
      aiAggregatorDir: aiAggDir,
      xconnectOneDir: xconnectOneDir,
      xconnectAppDir: xconnectAppDir,
      xworkmateAppDir: xworkmateAppDir,
      dotGithubDir: dotGithubDir,
    });

    assert.deepEqual(inv.summary.missingSources, []);
    assert.deepEqual(inv.summary.missingExtendedSources, []);
    assert.ok(inv.summary.byKind.webhook_callback >= 3);
    assert.ok(inv.summary.byKind.workflow_dispatch >= 3);
    assert.ok(inv.summary.byKind.mcp_tool >= 4);
    assert.ok(inv.summary.byKind.client_protocol >= 6);
    assert.ok(inv.summary.byKind.db_contract >= 3);
    assert.ok(inv.summary.byExtendedCategory.webhook_async_event >= 6);
    assert.ok(inv.summary.byExtendedCategory.independent_service_api >= 10);
    assert.ok(inv.summary.byExtendedCategory.non_http_surface >= 13);

    // Verify specific entries across all 3 extended categories
    const stripeWh = inv.entries.find(
      (e) => e.repo === "accounts" && e.path === "/api/billing/stripe/webhook",
    );
    assert.equal(stripeWh?.kind, "webhook_callback");
    assert.equal(stripeWh?.authMode, "webhook_signature");
    assert.equal(stripeWh?.extendedCategory, "webhook_async_event");
    assert.match(stripeWh?.notes ?? "", /sig_verify:Stripe-Signature/);
    assert.match(stripeWh?.notes ?? "", /idempotency:event_id_dedup/);

    const appleWh = inv.entries.find(
      (e) => e.repo === "accounts" && e.path === "/api/billing/apple/notifications",
    );
    assert.equal(appleWh?.kind, "webhook_callback");
    assert.match(appleWh?.notes ?? "", /sig_verify:JWS_x5c_AppStore/);

    const contentDispatch = inv.entries.find(
      (e) =>
        e.repo === "portal" &&
        e.kind === "workflow_dispatch" &&
        e.path === "/workflows/content-sync.yml#repository_dispatch:content-updated",
    );
    assert.equal(contentDispatch?.method, "EVENT");

    const ctrlHeartbeat = inv.entries.find(
      (e) => e.repo === "xconnect-controller" && e.path === "/api/overlay/v1/nodes/heartbeat",
    );
    assert.equal(ctrlHeartbeat?.kind, "backend_api");
    assert.equal(ctrlHeartbeat?.extendedCategory, "independent_service_api");
    assert.equal(ctrlHeartbeat?.authMode, "oidc_jwt");

    const mktCampaign = inv.entries.find(
      (e) => e.repo === "marketing-email-service" && e.path === "/api/v1/campaigns/send",
    );
    assert.equal(mktCampaign?.method, "POST");

    const taskClaim = inv.entries.find(
      (e) =>
        e.repo === "task-session-orchestrator" &&
        e.kind === "backend_api" &&
        e.path === "/api/internal/task-scheduler/claim",
    );
    assert.equal(taskClaim?.authMode, "scoped_token");

    const fluxDual = inv.entries.find(
      (e) => e.repo === "fluxgate" && e.path === "/api/overlay/v1/*",
    );
    assert.equal(fluxDual?.kind, "edge_route");
    assert.match(fluxDual?.notes ?? "", /hybrid_proxy:weighted_failover/);

    const aiChat = inv.entries.find(
      (e) => e.repo === "ai-aggregator-gateway" && e.path === "/v1/chat/completions",
    );
    assert.equal(aiChat?.kind, "backend_api");

    const mcpCatalog = inv.entries.find(
      (e) =>
        e.repo === "portal" &&
        e.kind === "mcp_tool" &&
        e.path === "mcp:///api/operations/mcp/operations_get_catalog",
    );
    assert.ok(mcpCatalog);
    assert.match(mcpCatalog.notes, /tools\/list/);

    const aiAggMcpTool = inv.entries.find(
      (e) =>
        e.repo === "ai-aggregator-gateway" &&
        e.kind === "mcp_tool" &&
        e.path.endsWith("/gateway_route_model"),
    );
    assert.ok(aiAggMcpTool);

    const xconnectScheme = inv.entries.find(
      (e) => e.repo === "xconnect-app" && e.method === "DEEPLINK" && e.path === "xconnect://",
    );
    assert.equal(xconnectScheme?.kind, "client_protocol");

    const xwmA2a = inv.entries.find(
      (e) =>
        e.repo === "xworkmate-app" &&
        e.method === "A2A" &&
        e.path.includes("agent-card.json"),
    );
    assert.equal(xwmA2a?.kind, "client_protocol");

    const dbView = inv.entries.find(
      (e) => e.repo === "accounts" && e.method === "VIEW" && e.path === "db://view/public.v_tenant_entitlements",
    );
    assert.equal(dbView?.kind, "db_contract");

    const dbAudit = inv.entries.find(
      (e) => e.repo === ".github" && e.method === "AUDIT_QUERY" && e.path === "db://audit/pg-unused-objects.sql",
    );
    assert.equal(dbAudit?.kind, "db_contract");
    assert.match(dbAudit?.notes ?? "", /readonly_catalog_only:true/);

    // Markdown includes extended summary sections
    const md = formatInventoryMarkdown(inv);
    assert.match(md, /按表面类型（Kind）与扩展接口类别汇总/);
    assert.match(md, /`webhook_callback`/);
    assert.match(md, /`mcp_tool`/);
    assert.match(md, /`db_contract`/);
  } finally {
    rmSync(f.tmpRoot, { recursive: true, force: true });
  }
});

test("explicitly configured missing extended dir is recorded in both missingSources and missingExtendedSources", () => {
  const f = createFixtureFleet();
  try {
    const inv = discoverSurfaceInventory({
      portalDir: f.portalDir,
      accountsDir: f.accountsDir,
      billingDir: f.billingDir,
      contentDir: f.contentDir,
      frontendRouterDir: f.routerDir,
      observabilityDir: f.obsDir,
      gitopsDir: f.gitopsDir,
      fluxgateDir: path.join(f.tmpRoot, "does-not-exist-fluxgate"),
    });
    assert.deepEqual(inv.summary.missingSources, ["fluxgate"]);
    assert.ok(inv.summary.missingExtendedSources.includes("fluxgate"));
  } finally {
    rmSync(f.tmpRoot, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// Core API v1 MCP Exposure & Fail-Closed Drift Audit Tests
// ---------------------------------------------------------------------------

function createCleanCoreV1McpFixture() {
  const openApiYaml = `openapi: 3.1.0
info:
  title: Shipyard Core API v1
  version: 1.0.0
paths:
  /.well-known/jwks.json:
    get:
      operationId: getJWKS
      x-mcp:
        expose: false
        reason: Public JWKS discovery endpoint.
      security: []
  /v1/principal:
    get:
      operationId: getPrincipal
      x-mcp:
        expose: true
        tool: core_get_principal
        layer: client
        mode: readonly
        annotations:
          readOnlyHint: true
          destructiveHint: false
          idempotentHint: true
          openWorldHint: false
      description: >-
        Multi-line folded description mentioning stripe_price_id exclusion.
      security:
        - BearerOIDC: []
  /v1/tenants:
    get:
      operationId: listTenants
      x-mcp:
        expose: true
        tool: core_list_tenants
        layer: client
        mode: readonly
        annotations:
          readOnlyHint: true
      security:
        - BearerOIDC: []
  /v1/tenants/{id}/switch:
    post:
      operationId: switchTenant
      x-mcp:
        expose: false
        reason: Mutating tenant switch endpoint.
      security:
        - BearerOIDC: []
  /v1/tenants/{id}/members:
    get:
      operationId: listTenantMembers
      x-mcp:
        expose: true
        tool: core_list_tenant_members
        layer: client
        mode: readonly
      security:
        - BearerOIDC: []
  /v1/introspect:
    post:
      operationId: introspectToken
      x-mcp:
        expose: false
        reason: Layer-3 S2S introspection.
      security:
        - ServiceToken: []
        - MutualTLS: []
  /v1/catalog/products:
    get:
      operationId: listCatalogProducts
      x-mcp:
        expose: true
        tool: core_list_catalog_products
        layer: client
        mode: readonly
      security:
        - BearerOIDC: []
  /v1/catalog/products/{product_id}:
    get:
      operationId: getCatalogProduct
      x-mcp:
        expose: true
        tool: core_get_catalog_product
        layer: client
        mode: readonly
      security:
        - BearerOIDC: []
  /v1/catalog/capabilities:
    get:
      operationId: listCatalogCapabilities
      x-mcp:
        expose: true
        tool: core_list_catalog_capabilities
        layer: client
        mode: readonly
      security:
        - BearerOIDC: []
  /v1/tenants/{tid}/entitlements:
    get:
      operationId: getTenantEntitlements
      x-mcp:
        expose: true
        tool: core_get_tenant_entitlements
        layer: client
        mode: readonly
      security:
        - BearerOIDC: []
  /v1/tenants/{tid}/entitlements:check:
    post:
      operationId: checkTenantEntitlement
      x-mcp:
        expose: true
        tool: core_check_tenant_entitlement
        layer: client
        mode: readonly
      security:
        - BearerOIDC: []
  /v1/internal/entitlements/grants:
    post:
      operationId: grantEntitlement
      x-mcp:
        expose: false
        reason: Layer-3 mutating grant endpoint.
      security:
        - ServiceToken: []
  /v1/internal/entitlements/revocations:
    post:
      operationId: revokeEntitlement
      x-mcp:
        expose: false
        reason: Layer-3 mutating revocation endpoint.
      security:
        - ServiceToken: []
  /v1/internal/usage/events:
    post:
      operationId: ingestUsageEvents
      x-mcp:
        expose: false
        reason: Layer-3 usage ingestion endpoint.
      security:
        - ServiceToken: []
  /v1/internal/audit/events:
    post:
      operationId: recordAuditEvent
      x-mcp:
        expose: false
        reason: Layer-3 audit write endpoint.
      security:
        - ServiceToken: []
  /v1/tenants/{tid}/audit-events:
    get:
      operationId: listTenantAuditEvents
      x-mcp:
        expose: true
        tool: core_list_tenant_audit_events
        layer: client
        mode: readonly
      security:
        - BearerOIDC: []
components:
  schemas: {}
`;

  const toolDefs = [
    ["core_check_tenant_entitlement", "checkTenantEntitlement", "POST", "/v1/tenants/{tid}/entitlements:check", ["tid"], true, ["action", "product_id"]],
    ["core_get_catalog_product", "getCatalogProduct", "GET", "/v1/catalog/products/{product_id}", ["product_id"], false, []],
    ["core_get_principal", "getPrincipal", "GET", "/v1/principal", [], false, []],
    ["core_get_tenant_entitlements", "getTenantEntitlements", "GET", "/v1/tenants/{tid}/entitlements", ["tid"], false, []],
    ["core_list_catalog_capabilities", "listCatalogCapabilities", "GET", "/v1/catalog/capabilities", [], false, []],
    ["core_list_catalog_products", "listCatalogProducts", "GET", "/v1/catalog/products", [], false, []],
    ["core_list_tenant_audit_events", "listTenantAuditEvents", "GET", "/v1/tenants/{tid}/audit-events", ["tid"], false, []],
    ["core_list_tenant_members", "listTenantMembers", "GET", "/v1/tenants/{id}/members", ["id"], false, []],
    ["core_list_tenants", "listTenants", "GET", "/v1/tenants", [], false, []],
  ];

  const manifest = {
    schemaVersion: "1.0.0",
    sourceSpec: "api/openapi/core-v1.yaml",
    openapiVersion: "3.1.0",
    apiVersion: "1.0.0",
    tools: toolDefs.map(([name, , , , pathParams, hasBody, bodyFields]) => ({
      name,
      description: `Tool ${name} (excludes stripe_price_id in description only)`,
      inputSchema: {
        type: "object",
        properties: Object.fromEntries(
          [...pathParams, ...(hasBody ? bodyFields : [])].map((k) => [
            k,
            { type: "string" },
          ]),
        ),
        required: [...pathParams],
        additionalProperties: false,
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    })),
    httpBindings: Object.fromEntries(
      toolDefs.map(([name, operationId, method, pathTemplate, pathParams, hasBody, bodyFields]) => [
        name,
        {
          operationId,
          method,
          pathTemplate,
          layer: "client",
          mode: "readonly",
          auth: "BearerOIDC",
          pathParams,
          queryParams: [],
          hasBody,
          bodyFields,
        },
      ]),
    ),
  };

  const facadeAppTs = `
export function createMcpFacadeHandler() {
  return async function handleRequest(request: Request, env: EdgeEnv): Promise<Response> {
    const url = new URL(request.url);
    const method = request.method.toUpperCase();
    if (url.pathname === "/healthz") {
      if (method !== "GET" && method !== "HEAD") {
        return jsonErrorResponse(err, requestId, { Allow: "GET, HEAD, OPTIONS" });
      }
      return jsonResponse({ status: "ok" }, 200);
    }
    if (url.pathname === "/mcp") {
      if (method !== "POST") {
        return jsonErrorResponse(err, requestId, { Allow: "POST, OPTIONS" });
      }
      const principal = await verifyBearerToken(request, env, kv);
      return await handleMcpJsonRpc(rawBody, { principal });
    }
    return new Response("not found", { status: 404 });
  };
}
`;

  return { openApiYaml, manifest, facadeAppTs };
}

test("Core API v1 MCP helpers parse OpenAPI x-mcp, facade routes, paths, and forbidden fields", () => {
  const { openApiYaml, facadeAppTs } = createCleanCoreV1McpFixture();

  const ops = parseOpenApiCoreV1McpOps(openApiYaml);
  assert.equal(ops.length, 16);
  const checkOp = ops.find((o) => o.operationId === "checkTenantEntitlement");
  assert.ok(checkOp);
  assert.equal(checkOp.path, "/v1/tenants/{tid}/entitlements:check");
  assert.equal(checkOp.method, "POST");
  assert.equal(checkOp.xMcp?.expose, true);
  assert.equal(checkOp.xMcp?.tool, "core_check_tenant_entitlement");
  assert.deepEqual(checkOp.security, ["BearerOIDC"]);

  const jwksOp = ops.find((o) => o.operationId === "getJWKS");
  assert.equal(jwksOp?.xMcp?.expose, false);
  assert.deepEqual(jwksOp?.security, []);

  const facadeRoutes = parseMcpFacadeRoutes(facadeAppTs);
  assert.deepEqual(
    facadeRoutes.map((r) => ({ path: r.path, methods: r.methods, authMode: r.authMode, protocol: r.protocol })),
    [
      { path: "/healthz", methods: ["GET", "HEAD"], authMode: "public", protocol: "http" },
      { path: "/mcp", methods: ["POST"], authMode: "oidc_jwt", protocol: "mcp_streamable_http" },
    ],
  );

  // Path violation guardrail checks
  assert.equal(checkMcpPathViolation("/v1/principal"), null);
  assert.equal(checkMcpPathViolation("/v1/tenants/{tid}/entitlements:check"), null);
  assert.equal(checkMcpPathViolation("/api/auth/session"), "layer1_api_path");
  assert.equal(checkMcpPathViolation("/v1/internal/entitlements/grants"), "layer3_internal_path");
  assert.equal(checkMcpPathViolation("/v1/introspect"), "layer3_introspect_path");
  assert.equal(checkMcpPathViolation("/.well-known/jwks.json"), "well_known_path");
  assert.equal(checkMcpPathViolation("/v1/tenants/{id}/switch"), "tenant_switch_path");
  assert.equal(checkMcpPathViolation("/v1/%69nternal/entitlements/grants"), "layer3_internal_path");
  assert.equal(checkMcpPathViolation("/v1/../api/users"), "path_traversal");

  // Forbidden field scanner ignores description text and catches nested schema keys + required
  assert.deepEqual(
    findForbiddenMcpFields({
      type: "object",
      description: "never include stripe_price_id or wireguard_private_key",
      properties: { product_id: { type: "string" } },
      required: ["product_id"],
    }),
    [],
  );
  const hits = findForbiddenMcpFields({
    type: "object",
    properties: {
      stripe_price_id: { type: "string" },
      meta: {
        type: "object",
        properties: { apple_product_id: { type: "string" } },
      },
      tunnel: {
        type: "array",
        items: {
          type: "object",
          properties: { wireguard_private_key: { type: "string" } },
        },
      },
    },
    required: ["llm_model"],
  });
  assert.deepEqual(
    hits.map((h) => h.field),
    ["stripe_price_id", "apple_product_id", "wireguard_private_key", "llm_model"],
  );
});

test("discoverSurfaceInventory discovers all 9 Core API v1 MCP tools + mcp-facade routes with 0 MCP drifts", () => {
  const f = createFixtureFleet();
  try {
    const { openApiYaml, manifest, facadeAppTs } = createCleanCoreV1McpFixture();
    writeFiles(f.accountsDir, {
      [CORE_V1_OPENAPI_PATH]: openApiYaml,
      [CORE_V1_MCP_MANIFEST_PATH]: JSON.stringify(manifest, null, 2),
      [CORE_V1_MCP_FACADE_PATH]: facadeAppTs,
    });

    const inv = discoverSurfaceInventory({
      portalDir: f.portalDir,
      accountsDir: f.accountsDir,
      billingDir: f.billingDir,
      contentDir: f.contentDir,
      frontendRouterDir: f.routerDir,
      observabilityDir: f.obsDir,
      gitopsDir: f.gitopsDir,
    });

    assert.deepEqual(inv.summary.mcpDriftCounts, {
      total: 0,
      mcp_layer_violation: 0,
      mcp_openapi_drift: 0,
      mcp_forbidden_field: 0,
    });

    const accountsMcpTools = inv.entries.filter(
      (e) => e.repo === "accounts" && e.kind === "mcp_tool",
    );
    assert.equal(accountsMcpTools.length, 9);

    const checkTool = accountsMcpTools.find((e) =>
      e.path.endsWith("/core_check_tenant_entitlement"),
    );
    assert.ok(checkTool);
    assert.equal(checkTool.authMode, "oidc_jwt");
    assert.equal(checkTool.coreV1Group, "Provisioning & Entitlements");
    assert.equal(checkTool.disposition, "converge_to_core_v1");
    assert.equal(checkTool.coreV1Target, "POST /v1/tenants/{tid}/entitlements:check");
    assert.match(checkTool.notes, /operationId:checkTenantEntitlement/);
    assert.match(checkTool.notes, /has_body:true/);

    // Facade routes must not collide with accounts backend GET /healthz
    const facadeHealthGet = inv.entries.find(
      (e) => e.id === "accounts:edge:mcp-facade:GET:/healthz",
    );
    const facadeHealthHead = inv.entries.find(
      (e) => e.id === "accounts:edge:mcp-facade:HEAD:/healthz",
    );
    const facadeMcpPost = inv.entries.find(
      (e) => e.id === "accounts:edge:mcp-facade:POST:/mcp",
    );
    const backendHealthGet = inv.entries.find((e) => e.id === "accounts:GET:/healthz");
    assert.ok(backendHealthGet);
    assert.ok(facadeHealthGet);
    assert.ok(facadeHealthHead);
    assert.ok(facadeMcpPost);
    assert.equal(facadeMcpPost.authMode, "oidc_jwt");
    assert.match(facadeMcpPost.notes, /protocol:mcp_streamable_http/);

    const md = formatInventoryMarkdown(inv);
    assert.match(md, /Core API v1 MCP Drifts: \*\*0\*\*/);
  } finally {
    rmSync(f.tmpRoot, { recursive: true, force: true });
  }
});

test("negative: detects mcp_layer_violation, mcp_openapi_drift, and mcp_forbidden_field", () => {
  const f = createFixtureFleet();
  try {
    const { openApiYaml, manifest, facadeAppTs } = createCleanCoreV1McpFixture();

    // Inject all 3 classes of violations into fixture:
    // 1. OpenAPI drift: remove x-mcp from getCatalogProduct, and add an extra unannotated op
    const driftedOpenApi = openApiYaml
      .replace(
        `  /v1/catalog/products/{product_id}:
    get:
      operationId: getCatalogProduct
      x-mcp:
        expose: true
        tool: core_get_catalog_product
        layer: client
        mode: readonly`,
        `  /v1/catalog/products/{product_id}:
    get:
      operationId: getCatalogProduct`,
      )
      .replace(
        `  /v1/tenants/{tid}/entitlements:
    get:
      operationId: getTenantEntitlements
      x-mcp:
        expose: true
        tool: core_get_tenant_entitlements`,
        `  /v1/tenants/{tid}/entitlements:
    get:
      operationId: getTenantEntitlements
      x-mcp:
        expose: true
        tool: core_get_tenant_entitlements_renamed`,
      );

    // 2. Mutate manifest:
    const mutatedManifest = structuredClone(manifest);
    // 2a. Forbidden fields in exposed tool inputSchema
    const principalTool = mutatedManifest.tools.find((t) => t.name === "core_get_principal");
    principalTool.inputSchema.properties.stripe_price_id = { type: "string" };
    principalTool.inputSchema.properties.nested = {
      type: "object",
      properties: {
        apple_product_id: { type: "string" },
        wireguard_private_key: { type: "string" },
        llm_model: { type: "string" },
      },
    };
    // 2b. Leak blocked /v1/internal/* op + Layer 1 /api/* + /switch + /.well-known + wrong layer/auth
    mutatedManifest.tools.push(
      {
        name: "core_grant_entitlement",
        description: "Leaked internal grant",
        inputSchema: { type: "object", properties: {}, required: [] },
        annotations: { readOnlyHint: false },
      },
      {
        name: "core_switch_tenant",
        description: "Leaked switch endpoint",
        inputSchema: { type: "object", properties: {}, required: [] },
        annotations: { readOnlyHint: false },
      },
      {
        name: "core_legacy_bff",
        description: "Layer 1 BFF leak",
        inputSchema: { type: "object", properties: {}, required: [] },
        annotations: { readOnlyHint: true },
      },
      {
        name: "core_jwks_leak",
        description: "Well-known leak",
        inputSchema: { type: "object", properties: {}, required: [] },
        annotations: { readOnlyHint: true },
      },
      {
        name: "core_missing_binding",
        description: "Tool without binding",
        inputSchema: { type: "object", properties: {}, required: [] },
        annotations: { readOnlyHint: true },
      },
    );
    mutatedManifest.httpBindings.core_grant_entitlement = {
      operationId: "grantEntitlement",
      method: "POST",
      pathTemplate: "/v1/internal/entitlements/grants",
      layer: "internal",
      mode: "write",
      auth: "ServiceToken",
      pathParams: [],
      queryParams: [],
      hasBody: true,
      bodyFields: [],
    };
    mutatedManifest.httpBindings.core_switch_tenant = {
      operationId: "switchTenant",
      method: "POST",
      pathTemplate: "/v1/tenants/{id}/switch",
      layer: "client",
      mode: "write",
      auth: "BearerOIDC",
      pathParams: ["id"],
      queryParams: [],
      hasBody: false,
      bodyFields: [],
    };
    mutatedManifest.httpBindings.core_legacy_bff = {
      operationId: "legacyBff",
      method: "GET",
      pathTemplate: "/api/auth/session",
      layer: "client",
      mode: "readonly",
      auth: "BearerOIDC",
      pathParams: [],
      queryParams: [],
      hasBody: false,
      bodyFields: [],
    };
    mutatedManifest.httpBindings.core_jwks_leak = {
      operationId: "getJWKS",
      method: "GET",
      pathTemplate: "/.well-known/jwks.json",
      layer: "client",
      mode: "readonly",
      auth: "BearerOIDC",
      pathParams: [],
      queryParams: [],
      hasBody: false,
      bodyFields: [],
    };
    mutatedManifest.httpBindings.core_orphan_binding = {
      operationId: "orphanOp",
      method: "GET",
      pathTemplate: "/v1/introspect",
      layer: "client",
      mode: "readonly",
      auth: "BearerOIDC",
      pathParams: [],
      queryParams: [],
      hasBody: false,
      bodyFields: [],
    };

    writeFiles(f.accountsDir, {
      [CORE_V1_OPENAPI_PATH]: driftedOpenApi,
      [CORE_V1_MCP_MANIFEST_PATH]: JSON.stringify(mutatedManifest, null, 2),
      [CORE_V1_MCP_FACADE_PATH]: facadeAppTs,
    });

    const inv = discoverSurfaceInventory({
      portalDir: f.portalDir,
      accountsDir: f.accountsDir,
      billingDir: f.billingDir,
      contentDir: f.contentDir,
      frontendRouterDir: f.routerDir,
      observabilityDir: f.obsDir,
      gitopsDir: f.gitopsDir,
    });

    const drifts = inv.summary.boundaryDrifts;
    assert.ok(inv.summary.mcpDriftCounts.mcp_layer_violation >= 6);
    assert.ok(inv.summary.mcpDriftCounts.mcp_openapi_drift >= 6);
    assert.equal(inv.summary.mcpDriftCounts.mcp_forbidden_field, 4);
    assert.equal(
      inv.summary.mcpDriftCounts.total,
      inv.summary.mcpDriftCounts.mcp_layer_violation +
        inv.summary.mcpDriftCounts.mcp_openapi_drift +
        inv.summary.mcpDriftCounts.mcp_forbidden_field,
    );

    // Layer violations
    assert.ok(drifts.some((d) => d.type === "mcp_layer_violation" && d.reason === "layer3_internal_path"));
    assert.ok(drifts.some((d) => d.type === "mcp_layer_violation" && d.reason === "invalid_layer"));
    assert.ok(drifts.some((d) => d.type === "mcp_layer_violation" && d.reason === "invalid_auth"));
    assert.ok(drifts.some((d) => d.type === "mcp_layer_violation" && d.reason === "tenant_switch_path"));
    assert.ok(drifts.some((d) => d.type === "mcp_layer_violation" && d.reason === "layer1_api_path"));
    assert.ok(drifts.some((d) => d.type === "mcp_layer_violation" && d.reason === "well_known_path"));
    assert.ok(drifts.some((d) => d.type === "mcp_layer_violation" && d.reason === "missing_http_binding"));

    // OpenAPI drifts
    assert.ok(drifts.some((d) => d.type === "mcp_openapi_drift" && d.reason === "missing_x_mcp_annotation" && d.operationId === "getCatalogProduct"));
    assert.ok(drifts.some((d) => d.type === "mcp_openapi_drift" && d.reason === "exposed_op_missing_in_manifest" && d.operationId === "getTenantEntitlements"));
    assert.ok(drifts.some((d) => d.type === "mcp_openapi_drift" && d.reason === "blocked_op_leaked_into_manifest" && d.operationId === "grantEntitlement"));
    assert.ok(drifts.some((d) => d.type === "mcp_openapi_drift" && d.reason === "blocked_op_leaked_into_manifest" && d.operationId === "switchTenant"));
    assert.ok(drifts.some((d) => d.type === "mcp_openapi_drift" && d.reason === "blocked_op_leaked_into_manifest" && d.operationId === "getJWKS"));
    assert.ok(drifts.some((d) => d.type === "mcp_openapi_drift" && d.reason === "manifest_tool_missing_in_openapi" && d.prefix === "core_legacy_bff"));
    assert.ok(drifts.some((d) => d.type === "mcp_openapi_drift" && d.reason === "orphan_http_binding_in_manifest" && d.prefix === "core_orphan_binding"));

    // Forbidden fields
    const forbiddenFields = drifts
      .filter((d) => d.type === "mcp_forbidden_field")
      .map((d) => d.field)
      .sort();
    assert.deepEqual(forbiddenFields, [
      "apple_product_id",
      "llm_model",
      "stripe_price_id",
      "wireguard_private_key",
    ]);

    const md = formatInventoryMarkdown(inv);
    assert.match(md, /`mcp_layer_violation`/);
    assert.match(md, /`mcp_openapi_drift`/);
    assert.match(md, /`mcp_forbidden_field`/);
  } finally {
    rmSync(f.tmpRoot, { recursive: true, force: true });
  }
});

test("negative: detectMcpDrifts reports missing manifest and invalid JSON fail-closed", () => {
  const missingManifestDrifts = detectMcpDrifts({
    hasOpenApiSpec: true,
    openApiFile: CORE_V1_OPENAPI_PATH,
    openApiOps: [],
    hasManifest: false,
    manifestFile: CORE_V1_MCP_MANIFEST_PATH,
    manifest: null,
    manifestParseError: null,
  });
  assert.equal(missingManifestDrifts.length, 1);
  assert.equal(missingManifestDrifts[0].type, "mcp_openapi_drift");
  assert.equal(missingManifestDrifts[0].reason, "missing_mcp_manifest");

  const invalidJsonDrifts = detectMcpDrifts({
    hasOpenApiSpec: true,
    openApiFile: CORE_V1_OPENAPI_PATH,
    openApiOps: [],
    hasManifest: true,
    manifestFile: CORE_V1_MCP_MANIFEST_PATH,
    manifest: null,
    manifestParseError: "Unexpected token",
  });
  assert.equal(invalidJsonDrifts.length, 1);
  assert.equal(invalidJsonDrifts[0].type, "mcp_openapi_drift");
  assert.match(invalidJsonDrifts[0].reason, /invalid_manifest_json/);
});

test("optional live accounts mirror audit (via ACCOUNTS_MIRROR_DIR) finds 9 MCP tools + mcp-facade with 0 MCP drifts", (t) => {
  const accountsMirror = process.env.ACCOUNTS_MIRROR_DIR;
  if (!accountsMirror || !existsSync(accountsMirror)) {
    t.skip("ACCOUNTS_MIRROR_DIR not set");
    return;
  }
  const reader = createSourceReader("accounts", accountsMirror, "origin/main");
  if (!reader.available) {
    t.skip("accounts origin/main not available");
    return;
  }
  const res = scanAccountsMcp(reader);
  if (!res.metadata.hasManifest || !res.metadata.hasOpenApiSpec) {
    t.skip("accounts origin/main does not yet contain Core API v1 MCP artifacts");
    return;
  }
  assert.equal(res.metadata.openApiOps.length, 16);
  assert.equal(res.entries.filter((e) => e.kind === "mcp_tool").length, 9);
  assert.equal(res.entries.filter((e) => e.kind === "edge_route").length, 3);
  assert.deepEqual(detectMcpDrifts(res.metadata), []);
});
