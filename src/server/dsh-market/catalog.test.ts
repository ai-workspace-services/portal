import { describe, expect, it } from "vitest";

import { resolveDefaultPlugins, searchCatalog } from "./catalog";
import type { CatalogPlugin } from "./catalog";

const sample: CatalogPlugin[] = [
  {
    name: "dshmarket",
    title: "dsh-market/dsh-market",
    description: "Official market",
    inOfficialCatalog: true,
  },
  {
    name: "dsh-deja",
    title: "dsh-deja",
    description: "Memory",
    inOfficialCatalog: true,
  },
];

describe("official DSH plugin catalog helpers", () => {
  it("searches by name and description", () => {
    expect(searchCatalog(sample, "deja").map((item) => item.name)).toEqual([
      "dsh-deja",
    ]);
  });

  it("marks default plugins that are missing from the official catalog", () => {
    const resolved = resolveDefaultPlugins(sample);
    const market = resolved.find((item) => item.installName === "dshmarket");
    const nvidia = resolved.find(
      (item) => item.installName === "@ai-workspace-lab/dsh-nvidia-cloud-provider",
    );
    const incompatible = resolved.find(
      (item) => item.installName === "@deepseek-ai/dsh-cua-bundle",
    );
    expect(market?.inOfficialCatalog).toBe(true);
    expect(market?.policy).toBe("enabled");
    expect(nvidia?.inOfficialCatalog).toBe(false);
    expect(nvidia?.policy).toBe("enabled");
    expect(incompatible?.policy).toBe("installed_incompatible");
    expect(incompatible?.installCommand).toContain(
      "dsh plugin --profile web add @deepseek-ai/dsh-cua-bundle",
    );
  });

  it("reserves mausbot.svc.plus on dsh-dbot-class plugins without treating it as a Bridge URL", () => {
    const resolved = resolveDefaultPlugins([
      ...sample,
      {
        name: "ds-harness-remote",
        title: "ds-harness-remote",
        description: "remote",
        inOfficialCatalog: true,
      },
    ]);
    const remote = resolved.find((item) => item.installName === "ds-harness-remote");
    const market = resolved.find((item) => item.installName === "dshmarket");
    expect(remote?.remoteEntry?.status).toBe("reserved");
    expect(remote?.remoteEntry?.url).toBe("https://mausbot.svc.plus");
    expect(market?.remoteEntry).toBeUndefined();

    const catalogHits = searchCatalog(
      [
        {
          name: "dsh-remote-bot-bridge",
          description: "bot-to-bot",
          inOfficialCatalog: true,
        },
      ],
      "remote-bot",
    );
    expect(catalogHits[0]?.remoteEntry?.url).toBe("https://mausbot.svc.plus");
    expect(catalogHits[0]?.remoteEntry?.url).not.toContain("ai-desktop.svc.plus");
    expect(catalogHits[0]?.remoteEntry?.url).not.toContain("bridge.svc.plus");
    expect(catalogHits[0]?.remoteEntry?.note).toContain("尚未并入生产工作区");
    expect(catalogHits[0]?.remoteEntry?.note).toContain("不是 https://ai-desktop.svc.plus");
    expect(catalogHits[0]?.remoteEntry?.note).toContain("不是 https://bridge.svc.plus");
    expect(catalogHits[0]?.remoteEntry?.note).toContain("xworkmate-bridge.svc.plus");
  });
});
