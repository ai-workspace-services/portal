// Public company identity shown on every brand-domain page. Keep these in one
// place so the footer, contact surfaces, and product pages cannot drift apart
// (the site previously showed a legacy copyright owner and personal mailboxes).

export const COMPANY_LEGAL_NAME = "XWork Technologies LLC";
export const COMPANY_BRAND_NAME = "XWork";
export const COMPANY_SITE_URL = "https://xworktech.com";
export const COMPANY_SUPPORT_EMAIL = "support@xworktech.com";
export const COMPANY_CONTACT_EMAIL = "haitaopan@xworktech.com";
export const COMPANY_GITHUB_URL = "https://github.com/shipyard-kit";
type ProductSourceLink = {
  label: string;
  href: string;
};

export type ProductSources = {
  organization?: ProductSourceLink;
  repositories: ProductSourceLink[];
  downloads: ProductSourceLink[];
};

const repo = (fullName: string): ProductSourceLink => ({
  label: fullName,
  href: `https://github.com/${fullName}`,
});

const latestRelease = (fullName: string, label: string): ProductSourceLink => ({
  label,
  href: `https://github.com/${fullName}/releases/latest`,
});

// Source repositories and release artifacts per product page. Every entry is a
// public GitHub repository; downloads point at GitHub Releases so the artifact,
// its checksum, and the commit it was built from are visible side by side.
export const PRODUCT_SOURCES: Record<string, ProductSources> = {
  xworkmate: {
    repositories: [
      repo("shipyard-products/xworkmate-app"),
      repo("shipyard-products/xworkmate-bridge"),
      repo("shipyard-products/xworkspace-core-skills"),
      repo("shipyard-products/openclaw-multi-session-plugins"),
    ],
    downloads: [
      latestRelease("shipyard-products/xworkmate-app", "XWorkmate App (macOS / Windows / Linux / Android)"),
      latestRelease("shipyard-products/xworkmate-bridge", "XWorkmate Bridge runtime"),
    ],
  },
  xconnect: {
    repositories: [
      repo("shipyard-products/xconnect-app"),
      repo("shipyard-products/xconnect-one"),
      repo("shipyard-products/xconnect-gateway"),
      repo("shipyard-products/xconnect-edge-agent"),
    ],
    downloads: [
      latestRelease("shipyard-products/xconnect-app", "XConnect App (macOS / Windows / Linux / Android / iOS)"),
      latestRelease("shipyard-products/xconnect-one", "XConnect One"),
    ],
  },
  "xconnect-zero": {
    repositories: [
      repo("shipyard-products/xconnect-one"),
      repo("shipyard-products/xconnect-gateway"),
    ],
    downloads: [
      latestRelease(
        "shipyard-products/xconnect-one",
        "XConnect-One (macOS / Linux / Docker / Windows)",
      ),
    ],
  },
  "ai-workspace": {
    repositories: [
      repo("shipyard-kit/portal"),
      repo("shipyard-kit/accounts"),
      repo("shipyard-kit/edge-gateway"),
    ],
    downloads: [latestRelease("shipyard-kit/portal", "AI Workspace Portal release")],
  },
  "open-platform": {
    organization: {
      label: "cloud-neutral-infra",
      href: "https://github.com/cloud-neutral-infra",
    },
    repositories: [
      repo("shipyard-kit/portal"),
      repo("shipyard-kit/accounts"),
      repo("cloud-neutral-infra/platform-ops-toolkit"),
      repo("cloud-neutral-infra/gitops"),
      repo("cloud-neutral-infra/iac_modules"),
      repo("cloud-neutral-infra/playbooks"),
    ],
    downloads: [
      latestRelease("cloud-neutral-infra/platform-ops-toolkit", "Platform Ops Toolkit release"),
    ],
  },
  "global-mesh": {
    repositories: [repo("cloud-neutral-infra/global-mesh")],
    downloads: [],
  },
};

export type ProductServiceDomain = {
  domain: string;
  live: boolean;
};

// Dedicated service runtime domains paired with xworktech.com product pages.
// Keep `live: false` until DNS, TLS, and edge Ingress are active so public pages
// never emit broken external links during crawler or ad-destination checks.
export const PRODUCT_SERVICE_DOMAINS: Record<
  "xworkmate" | "xconnect" | "xconnect-zero" | "open-platform",
  ProductServiceDomain
> = {
  xworkmate: { domain: "xworkmate.svc.plus", live: false },
  xconnect: { domain: "xconnect.svc.plus", live: true },
  "xconnect-zero": { domain: "xconnect-zero.svc.plus", live: false },
  "open-platform": { domain: "openplatform.svc.plus", live: false },
};
