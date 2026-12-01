import type { NextRequest } from "next/server";

import {
  DSH_MARKET_REPO,
  DSH_MARKET_SITE,
  officialInstallCommand,
} from "@/config/dshDefaultPlugins";
import { getAccountSession } from "@/server/account/session";
import {
  loadOfficialCatalog,
  resolveDefaultPlugins,
} from "@/server/dsh-market/catalog";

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

  let plugins;
  try {
    plugins = resolveDefaultPlugins(await loadOfficialCatalog());
  } catch {
    plugins = resolveDefaultPlugins([]);
  }

  return Response.json(
    {
      source: {
        marketRepo: DSH_MARKET_REPO,
        marketSite: DSH_MARKET_SITE,
        installHint: officialInstallCommand("<plugin>"),
      },
      hostInstallPending: true,
      plugins,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
