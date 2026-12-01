import { NextRequest } from "next/server";

import { getAccountSession } from "@/server/account/session";
import {
  loadOfficialCatalog,
  searchCatalog,
} from "@/server/dsh-market/catalog";
import {
  DSH_MARKET_REPO,
  DSH_MARKET_SITE,
  DSH_PLUGIN_CATALOG_URL,
} from "@/config/dshDefaultPlugins";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest): Promise<Response> {
  const session = await getAccountSession(request).catch(() => ({
    token: undefined,
    user: null,
  }));
  if (!session.token && !session.user) {
    return Response.json(
      { error: { code: "unauthorized", message: "Authentication required." } },
      { status: 401 },
    );
  }

  try {
    const catalog = await loadOfficialCatalog();
    const query = request.nextUrl.searchParams.get("q") ?? "";
    const limit = Number(request.nextUrl.searchParams.get("limit") ?? "40");
    return Response.json(
      {
        source: {
          catalog: DSH_PLUGIN_CATALOG_URL,
          marketRepo: DSH_MARKET_REPO,
          marketSite: DSH_MARKET_SITE,
        },
        total: catalog.length,
        plugins: searchCatalog(catalog, query, Number.isFinite(limit) ? limit : 40),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return Response.json(
      {
        error: {
          code: "catalog_unreachable",
          message: "The official DSH plugin catalog is unreachable.",
        },
      },
      { status: 502 },
    );
  }
}
