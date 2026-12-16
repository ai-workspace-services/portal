import "server-only"

import { headers } from "next/headers"

export type ContentLanguage = "zh" | "en"

export const LANGUAGE_COOKIE_NAME = "cloudnative-suite.language"

// `LanguageProvider` renders the first pass as `zh` on every runtime and only
// applies the visitor's stored/browser preference after hydration. When content
// is pinned to that same default, the document is identical for every visitor,
// which is what makes a content route prerenderable at all.
const DEFAULT_LANGUAGE: ContentLanguage =
  (process.env.NEXT_PUBLIC_DEFAULT_LANGUAGE || "").trim().toLowerCase() === "en" ? "en" : "zh"

// `request` — negotiate per request via `x-language` / `cookie` / `accept-language`.
//             The default, because the VPS/Node runtime is the baseline deployment
//             and a render costs nothing there.
// `static`   — one cacheable document per URL. Required for ISR/SSG and for
//              `output: export`, so the Workers and static-export builds pin it
//              (see the build scripts in package.json).
const REQUEST_NEGOTIATION = (process.env.CONTENT_LANGUAGE_MODE || "request").trim().toLowerCase() !== "static"

export function getDefaultContentLanguage(): ContentLanguage {
  return DEFAULT_LANGUAGE
}

function parseExplicitLanguage(raw: string | null | undefined): ContentLanguage | null {
  const value = (raw || "").trim().toLowerCase()
  if (!value) return null
  if (value === "zh" || value.startsWith("zh-") || value.startsWith("zh_")) return "zh"
  if (value === "en" || value.startsWith("en-") || value.startsWith("en_")) return "en"
  return null
}

function parseLanguageCookie(cookieHeader: string | null | undefined): ContentLanguage | null {
  if (!cookieHeader) return null
  const pairs = cookieHeader.split(";")
  const candidateNames = new Set([LANGUAGE_COOKIE_NAME, "NEXT_LOCALE", "lang"])
  for (const pair of pairs) {
    const idx = pair.indexOf("=")
    if (idx <= 0) continue
    const key = pair.slice(0, idx).trim()
    if (!candidateNames.has(key)) continue
    let rawValue = pair.slice(idx + 1).trim()
    try {
      rawValue = decodeURIComponent(rawValue)
    } catch {
      // Keep raw cookie value if malformed URI encoding
    }
    const parsed = parseExplicitLanguage(rawValue)
    if (parsed) return parsed
  }
  return null
}

function parseAcceptLanguage(header: string | null | undefined): ContentLanguage | null {
  if (!header) return null
  const entries = header
    .split(",")
    .map((part, index) => {
      const [rawTag, ...params] = part.trim().split(";")
      const tag = rawTag?.trim().toLowerCase() || ""
      let q = 1
      for (const param of params) {
        const [k, v] = param.trim().split("=")
        if (k?.trim().toLowerCase() === "q" && v !== undefined) {
          const parsedQ = Number.parseFloat(v.trim())
          if (Number.isFinite(parsedQ)) q = parsedQ
        }
      }
      return { tag, q, index }
    })
    .filter((entry) => entry.tag && entry.q > 0)
    .sort((a, b) => b.q - a.q || a.index - b.index)

  for (const entry of entries) {
    const parsed = parseExplicitLanguage(entry.tag)
    if (parsed) return parsed
  }
  return null
}

export function resolveRequestLanguageFromHeaders(store: {
  get(name: string): string | null
}): ContentLanguage {
  const fromHeader = parseExplicitLanguage(store.get("x-language"))
  if (fromHeader) return fromHeader

  const fromCookie = parseLanguageCookie(store.get("cookie"))
  if (fromCookie) return fromCookie

  const fromAccept = parseAcceptLanguage(store.get("accept-language"))
  if (fromAccept) return fromAccept

  return DEFAULT_LANGUAGE
}

/**
 * Language for a route that is allowed to render dynamically — API handlers and
 * anything explicitly opted out of static rendering. Reading headers here is
 * what marks the caller dynamic, so never call it from a cacheable page.
 */
export async function getRequestContentLanguage(): Promise<ContentLanguage> {
  const store = await headers()
  return resolveRequestLanguageFromHeaders(store)
}

/**
 * Language for content rendered inside a cacheable page. Falls back to per
 * request negotiation unless `CONTENT_LANGUAGE_MODE=static` pins it.
 */
export async function getContentLanguage(): Promise<ContentLanguage> {
  if (!REQUEST_NEGOTIATION) return DEFAULT_LANGUAGE
  return getRequestContentLanguage()
}
