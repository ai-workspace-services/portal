import { describe, expect, it, vi } from "vitest";

import { DEFAULT_DOWNLOAD_CHANNELS_CONFIG } from "./channels-types";
import {
  fetchProductReleaseMatrix,
  parseReleaseMatrixDocument,
} from "./release-matrix";

const SAMPLE_MATRIX = {
  schemaVersion: 1,
  product: "xconnect",
  generatedAt: "2026-11-23T07:35:00Z",
  defaultChannel: "latest",
  channels: {
    stable: null,
    latest: {
      tag: "latest-43702841981-33947f3",
      version: "1.0.0",
      buildNumber: "1",
      msiVersion: "1.0.1",
      channel: "latest",
      commitSha: "33947f3",
      publishedAt: "2026-11-15T10:29:28Z",
      mirrors: { cn: { synced: true }, global: { synced: true } },
      platforms: [
        {
          id: "windows",
          label: "Windows",
          labelZh: "Windows",
          arch: "x64",
          supportStatus: "supported",
          packages: [
            {
              name: "xconnect-windows.msi",
              format: "msi",
              arch: "x64",
              path: "/releases/xconnect/latest-43702841981-33947f3/xconnect-windows.msi",
              size: 91004928,
              sha256: "abc123",
              primary: true,
              audience: "end_user",
            },
          ],
        },
      ],
    },
  },
  history: [
    {
      tag: "latest-43702841981-33947f3",
      version: "1.0.0",
      channel: "latest",
      matrixPath: "/releases/xconnect/latest-43702841981-33947f3/matrix.json",
    },
  ],
};

describe("release-matrix loader", () => {
  it("parses valid matrix and rejects malformed documents", () => {
    expect(parseReleaseMatrixDocument(SAMPLE_MATRIX)?.product).toBe("xconnect");
    expect(parseReleaseMatrixDocument({ schemaVersion: 2 })).toBeUndefined();
    expect(
      parseReleaseMatrixDocument({
        schemaVersion: 1,
        product: "xconnect",
        channels: { stable: null, latest: null },
      }),
    ).toBeUndefined();
  });

  it("fetches preferred mirror first and fails over to peer mirror", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockRejectedValueOnce(new Error("cn catalog timeout"))
      .mockResolvedValueOnce(new Response(JSON.stringify({ schemaVersion: 1, products: { xconnect: { releaseMatrixUrl: "https://dl.svc.plus/releases/xconnect/release-matrix.json" } } }), { status: 200 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify(SAMPLE_MATRIX), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
      );

    const result = await fetchProductReleaseMatrix(
      "xconnect",
      DEFAULT_DOWNLOAD_CHANNELS_CONFIG,
      "cn",
      fetchMock,
    );

    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      "https://cn-repo.svc.plus/repo-index.json",
      expect.any(Object),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      3,
      "https://dl.svc.plus/releases/xconnect/release-matrix.json",
      expect.any(Object),
    );
    expect(result?.fetchedFrom).toBe("global");
    expect(result?.matrix.channels.latest?.tag).toBe(
      "latest-43702841981-33947f3",
    );
  });

  it("uses the distribution catalog and rejects matrix URLs outside the configured mirror", async () => {
    const fetchMock = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(JSON.stringify({ schemaVersion: 1, products: { xconnect: { releaseMatrixUrl: "https://evil.example/matrix.json" } } }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ schemaVersion: 1, products: { xconnect: { releaseMatrixUrl: "https://cn-dl.svc.plus/releases/xconnect/release-matrix.json" } } }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify(SAMPLE_MATRIX), { status: 200 }));
    const result = await fetchProductReleaseMatrix("xconnect", DEFAULT_DOWNLOAD_CHANNELS_CONFIG, "global", fetchMock);
    expect(fetchMock).toHaveBeenNthCalledWith(1, "https://repo.svc.plus/repo-index.json", expect.any(Object));
    expect(fetchMock).toHaveBeenNthCalledWith(2, "https://cn-repo.svc.plus/repo-index.json", expect.any(Object));
    expect(fetchMock).toHaveBeenNthCalledWith(3, "https://cn-dl.svc.plus/releases/xconnect/release-matrix.json", expect.any(Object));
    expect(result?.matrix.product).toBe("xconnect");
  });

  it("shows the release promoted by distribution while the mirror points to a newer build", async () => {
    const published = { ...SAMPLE_MATRIX.channels.latest, tag: "build-promoted" };
    const matrix = { ...SAMPLE_MATRIX, history: [{ tag: "build-promoted", version: "1.0.0", channel: "latest", matrixPath: "/releases/xconnect/build-promoted/matrix.json" }] };
    const fetchMock = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(JSON.stringify({ schemaVersion: 1, products: { xconnect: { latest: { tag: "build-promoted" }, releaseMatrixUrl: "https://dl.svc.plus/releases/xconnect/release-matrix.json" } } }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify(matrix), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify(published), { status: 200 }));
    const result = await fetchProductReleaseMatrix("xconnect", DEFAULT_DOWNLOAD_CHANNELS_CONFIG, "global", fetchMock);
    expect(result?.matrix.channels.latest?.tag).toBe("build-promoted");
    expect(fetchMock).toHaveBeenNthCalledWith(3, "https://dl.svc.plus/releases/xconnect/build-promoted/matrix.json", expect.any(Object));
  });

  it("hides stable until distribution promotes one", async () => {
    const matrix = { ...SAMPLE_MATRIX, channels: { ...SAMPLE_MATRIX.channels, stable: { ...SAMPLE_MATRIX.channels.latest, tag: "stable-not-promoted", channel: "stable" } } };
    const fetchMock = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(JSON.stringify({ schemaVersion: 1, products: { xconnect: { stable: null, releaseMatrixUrl: "https://dl.svc.plus/releases/xconnect/release-matrix.json" } } }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify(matrix), { status: 200 }));
    const result = await fetchProductReleaseMatrix("xconnect", DEFAULT_DOWNLOAD_CHANNELS_CONFIG, "global", fetchMock);
    expect(result?.matrix.channels.stable).toBeNull();
  });

  it("returns undefined when all mirrors fail", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response("not found", { status: 404 }));

    const result = await fetchProductReleaseMatrix(
      "xconnect",
      DEFAULT_DOWNLOAD_CHANNELS_CONFIG,
      "global",
      fetchMock,
    );

    expect(result).toBeUndefined();
  });
});
