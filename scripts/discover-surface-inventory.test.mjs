import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import {
  SCHEMA_VERSION,
  discoverSurfaceInventory,
  formatInventoryMarkdown,
  parseCapabilitiesModule,
  parseCliArgs,
  parseEdgeRoutingYaml,
  parseGrafanaConfigMapDashboards,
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
  const parsed = parseCliArgs(["--git-ref", "origin/main", "--format", "md", "--fail-on-missing-sources"]);
  assert.equal(parsed.gitRef, "origin/main");
  assert.equal(parsed.format, "md");
  assert.equal(parsed.failOnMissingSources, true);
});
