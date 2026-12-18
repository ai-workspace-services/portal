import { readFile, writeFile } from "node:fs/promises";

const OPEN_NEXT_FORWARDED_HOST_RE =
  /"x-forwarded-host"\s*:\s*result\.internalEvent\.headers\.host\b/g;

const OPEN_NEXT_FORWARDED_HOST_REPLACEMENT =
  '"x-forwarded-host": result.internalEvent.headers["x-forwarded-host"] || result.internalEvent.headers.host || new URL(result.internalEvent.url).host';

/**
 * Rewrites OpenNext's edge converter so it preserves an existing
 * `x-forwarded-host` header (and falls back to `host` or the request URL host)
 * instead of overwriting it with `"undefined"` when `headers.host` is absent.
 */
export function patchOpenNextForwardedHostSource(source) {
  let replacements = 0;
  const patched = source.replace(OPEN_NEXT_FORWARDED_HOST_RE, () => {
    replacements += 1;
    return OPEN_NEXT_FORWARDED_HOST_REPLACEMENT;
  });

  if (replacements === 0) {
    throw new Error(
      'Failed to patch OpenNext middleware handler: expected `"x-forwarded-host": result.internalEvent.headers.host` pattern was not found.',
    );
  }

  return patched;
}

/**
 * Reads, patches, and writes `.open-next/middleware/handler.mjs` in place.
 */
export async function patchOpenNextMiddlewareForwardedHost(handlerPath) {
  const source = await readFile(handlerPath, "utf8");
  const patched = patchOpenNextForwardedHostSource(source);
  await writeFile(handlerPath, patched, "utf8");
}
