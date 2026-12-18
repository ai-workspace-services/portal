import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import {
  patchOpenNextForwardedHostSource,
  patchOpenNextMiddlewareForwardedHost,
} from "./open-next-forwarded-host.mjs";

const SAMPLE_CONVERTER_SOURCE = `
function convertTo(result) {
  return {
    headers: {
      ...result.internalEvent.headers,
      "x-forwarded-host": result.internalEvent.headers.host,
    },
  };
}
`;

test("patchOpenNextForwardedHostSource preserves x-forwarded-host when host is undefined", () => {
  const patched = patchOpenNextForwardedHostSource(SAMPLE_CONVERTER_SOURCE);
  assert.match(
    patched,
    /"x-forwarded-host": result\.internalEvent\.headers\["x-forwarded-host"\] \|\| result\.internalEvent\.headers\.host \|\| new URL\(result\.internalEvent\.url\)\.host/,
  );

  const convertTo = new Function(`${patched}; return convertTo;`)();

  const forwardedOnly = convertTo({
    internalEvent: {
      url: "https://fallback.example/robots.txt",
      headers: { "x-forwarded-host": "www.svc.plus" },
    },
  });
  assert.equal(forwardedOnly.headers["x-forwarded-host"], "www.svc.plus");

  const hostOnly = convertTo({
    internalEvent: {
      url: "https://fallback.example/robots.txt",
      headers: { host: "xworktech.com" },
    },
  });
  assert.equal(hostOnly.headers["x-forwarded-host"], "xworktech.com");

  const urlFallback = convertTo({
    internalEvent: {
      url: "https://xconnect.svc.plus/robots.txt",
      headers: {},
    },
  });
  assert.equal(urlFallback.headers["x-forwarded-host"], "xconnect.svc.plus");
});

test("patchOpenNextForwardedHostSource throws if pattern is missing", () => {
  assert.throws(
    () => patchOpenNextForwardedHostSource("export const noop = () => {};"),
    /expected `"x-forwarded-host": result\.internalEvent\.headers\.host` pattern was not found/,
  );
});

test("patchOpenNextMiddlewareForwardedHost patches handler.mjs on disk", async () => {
  const tempRoot = await mkdtemp(path.join(os.tmpdir(), "opennext-patch-"));
  try {
    const handlerPath = path.join(tempRoot, ".open-next", "middleware", "handler.mjs");
    await mkdir(path.dirname(handlerPath), { recursive: true });
    await writeFile(handlerPath, SAMPLE_CONVERTER_SOURCE, "utf8");

    await patchOpenNextMiddlewareForwardedHost(handlerPath);

    const updated = await readFile(handlerPath, "utf8");
    assert.ok(
      updated.includes(
        'result.internalEvent.headers["x-forwarded-host"] || result.internalEvent.headers.host || new URL(result.internalEvent.url).host',
      ),
    );
  } finally {
    await rm(tempRoot, { recursive: true, force: true });
  }
});

test("build-open-next-boundary.mjs invokes patchOpenNextMiddlewareForwardedHost", async () => {
  const builderSource = await readFile(
    new URL("./build-open-next-boundary.mjs", import.meta.url),
    "utf8",
  );
  assert.match(builderSource, /open-next-forwarded-host\.mjs/);
  assert.match(builderSource, /patchOpenNextMiddlewareForwardedHost\(/);
});
