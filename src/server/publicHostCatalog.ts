import "server-only";

import type { MetadataRoute } from "next";

import {
  getBlogList,
  getDocCollections,
  type BlogPostPayload,
  type DocCollectionPayload,
} from "@/lib/docsServiceClient";
import {
  blogCatalogEntries,
  buildHostStaticSitemapEntries,
  docCatalogEntries,
  getConsolePublicContentUrls,
  resolveSitemapLastModified,
} from "@/lib/public-sitemap";
import {
  BRAND_ORIGIN,
  CONSOLE_ORIGIN,
  type SiteHostProfile,
} from "@/lib/seoHostPolicy";

export type HostPublicCatalog = {
  profile: SiteHostProfile;
  sitemapEntries: MetadataRoute.Sitemap;
  docEntries: MetadataRoute.Sitemap;
  blogEntries: MetadataRoute.Sitemap;
  consoleUrls: string[];
};

async function fetchSafeDocCollections(): Promise<DocCollectionPayload[]> {
  return Promise.all([
    getDocCollections("zh", { summary: true }),
    getDocCollections("en", { summary: true }),
  ])
    .then((results) => results.flat())
    .catch((error) => {
      console.warn("Documentation catalog unavailable", error);
      return [];
    });
}

async function fetchSafeBlogPosts(): Promise<BlogPostPayload[]> {
  return getBlogList({
    page: 1,
    pageSize: 100,
    lang: "default",
    summary: true,
  })
    .then((payload) => (Array.isArray(payload?.posts) ? payload.posts : []))
    .catch((error) => {
      console.warn("Blog catalog unavailable", error);
      return [];
    });
}

export async function loadHostPublicCatalog(
  profile: SiteHostProfile,
  options: { includeConsoleDynamic?: boolean } = {},
): Promise<HostPublicCatalog> {
  const lastModified = resolveSitemapLastModified();
  const staticEntries = buildHostStaticSitemapEntries(profile, lastModified);

  if (profile === "xconnect" || profile === "svc-plus" || profile === "internal") {
    return {
      profile,
      sitemapEntries: staticEntries,
      docEntries: [],
      blogEntries: [],
      consoleUrls: [],
    };
  }

  if (profile === "console") {
    if (!options.includeConsoleDynamic) {
      return {
        profile,
        sitemapEntries: [],
        docEntries: [],
        blogEntries: [],
        consoleUrls: getConsolePublicContentUrls(),
      };
    }

    const [collections, posts] = await Promise.all([
      fetchSafeDocCollections(),
      fetchSafeBlogPosts(),
    ]);
    const docEntries = dedupeEntries(
      docCatalogEntries(CONSOLE_ORIGIN, collections),
    );
    const blogEntries = dedupeEntries(
      blogCatalogEntries(CONSOLE_ORIGIN, posts),
    );
    return {
      profile,
      sitemapEntries: [],
      docEntries,
      blogEntries,
      consoleUrls: [
        ...getConsolePublicContentUrls(),
        ...docEntries.map((entry) => entry.url),
        ...blogEntries.map((entry) => entry.url),
      ],
    };
  }

  // brand profile (xworktech.com)
  const collections = await fetchSafeDocCollections();
  const docEntries = dedupeEntries(docCatalogEntries(BRAND_ORIGIN, collections));
  const sitemapEntries = dedupeEntries([...staticEntries, ...docEntries]);

  return {
    profile,
    sitemapEntries,
    docEntries,
    blogEntries: [],
    consoleUrls: [],
  };
}

function dedupeEntries(entries: MetadataRoute.Sitemap): MetadataRoute.Sitemap {
  return [...new Map(entries.map((entry) => [entry.url, entry])).values()];
}
