import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Language } from "@/i18n/LanguageProvider";

const languageState = vi.hoisted(() => ({ language: "zh" as "zh" | "en" }));

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/",
}));

vi.mock("@/i18n/LanguageProvider", () => ({
  useLanguage: () => ({
    language: languageState.language,
    setLanguage: vi.fn(),
  }),
}));

vi.mock("@/components/common/BoundaryLink", () => ({
  default: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children?: ReactNode;
  }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

import GuidedHomeSections from "./GuidedHomeSections";

type Copy = {
  h1: string;
  layers: string[];
};

const COPY: Record<Language, Copy> = {
  zh: {
    h1: "开放的 AI 工作空间与互联工具",
    layers: ["模型层", "智能体层", "工具层", "平台层"],
  },
  en: {
    h1: "Open AI Workspace & Connectivity Tools",
    layers: ["Model Layer", "Agent Layer", "Tool Layer", "Platform Layer"],
  },
};

const OFFERINGS = [
  { name: "XWorkmate", slug: "xworkmate" },
  { name: "XConnect", slug: "xconnect" },
  { name: "XConnect Zero", slug: "xconnect-zero" },
  { name: "Open Platform", slug: "open-platform" },
] as const;

const REPOS = [
  "ai-workspace-lab/xworkmate-app",
  "ai-workspace-xstream/xconnect-app",
  "ai-workspace-xstream/xconnect-one",
  "ai-workspace-infra/platform-ops-toolkit",
];

function accordionRows(): HTMLElement[] {
  return screen
    .getAllByRole("button")
    .filter((el) => el.hasAttribute("aria-expanded"));
}

function rowFor(name: string): HTMLElement {
  const row = accordionRows().find((el) => {
    const text = el.textContent ?? "";
    if (!text.includes(name)) return false;
    // "XConnect" must not resolve to the "XConnect Zero" row.
    if (name === "XConnect" && text.includes("XConnect Zero")) return false;
    return true;
  });
  if (!row) throw new Error(`accordion row not found: ${name}`);
  return row;
}

describe.each(["zh", "en"] as const)("GuidedHomeSections (%s)", (locale) => {
  const copy = COPY[locale];

  beforeEach(() => {
    languageState.language = locale;
  });

  afterEach(() => {
    cleanup();
  });

  it("renders the company attribution eyebrow, new H1, and subtitle", () => {
    render(<GuidedHomeSections />);

    expect(screen.getByTestId("hero-company-attribution")).toHaveTextContent(
      "XWork Technologies LLC",
    );
    expect(
      screen.getByRole("heading", { level: 1, name: copy.h1 }),
    ).toBeInTheDocument();

    const h1 = screen.getByRole("heading", { level: 1 });
    const subtitle = h1.parentElement?.querySelector("p:not([data-testid])");
    expect(subtitle?.textContent?.trim().length ?? 0).toBeGreaterThan(0);
  });

  it("renders a 4-row goal accordion with XWorkmate expanded by default", () => {
    render(<GuidedHomeSections />);

    for (const { name } of OFFERINGS) {
      expect(rowFor(name)).toBeInTheDocument();
    }
    expect(rowFor("XWorkmate")).toHaveAttribute("aria-expanded", "true");
    expect(rowFor("XConnect")).toHaveAttribute("aria-expanded", "false");
    expect(rowFor("XConnect Zero")).toHaveAttribute("aria-expanded", "false");
    expect(rowFor("Open Platform")).toHaveAttribute("aria-expanded", "false");
  });

  it("expands a clicked row and collapses the previous one", () => {
    render(<GuidedHomeSections />);

    fireEvent.click(rowFor("XConnect"));
    expect(rowFor("XConnect")).toHaveAttribute("aria-expanded", "true");
    expect(rowFor("XWorkmate")).toHaveAttribute("aria-expanded", "false");

    fireEvent.click(rowFor("Open Platform"));
    expect(rowFor("Open Platform")).toHaveAttribute("aria-expanded", "true");
    expect(rowFor("XConnect")).toHaveAttribute("aria-expanded", "false");
    expect(rowFor("XWorkmate")).toHaveAttribute("aria-expanded", "false");

    fireEvent.click(rowFor("XConnect Zero"));
    expect(rowFor("XConnect Zero")).toHaveAttribute("aria-expanded", "true");
    expect(rowFor("Open Platform")).toHaveAttribute("aria-expanded", "false");
  });

  it("renders all four hexagon layers", () => {
    render(<GuidedHomeSections />);

    for (const layer of copy.layers) {
      expect(screen.getAllByText(layer).length).toBeGreaterThan(0);
    }
  });

  it("links to all four product pages and the open-source repositories", () => {
    const { container } = render(<GuidedHomeSections />);
    const hrefs = Array.from(container.querySelectorAll("a")).map(
      (a) => a.getAttribute("href") ?? "",
    );

    for (const { slug } of OFFERINGS) {
      expect(hrefs).toContain(`/products/${slug}`);
    }
    for (const repo of REPOS) {
      expect(
        hrefs.some((href) => href.includes(`github.com/${repo}`)),
        `missing GitHub link for ${repo}`,
      ).toBe(true);
    }
  });

  it("never renders svc.plus in text, links, or markup", () => {
    const { container } = render(<GuidedHomeSections />);

    expect(container.textContent ?? "").not.toMatch(/svc\.plus/i);
    expect(container.innerHTML).not.toMatch(/svc\.plus/i);
  });

  it("renders FAQPage JSON-LD", () => {
    const { container } = render(<GuidedHomeSections />);
    const scripts = Array.from(
      container.querySelectorAll('script[type="application/ld+json"]'),
    );
    const faq = scripts
      .map((s) => JSON.parse(s.textContent ?? "{}"))
      .find((json) => json["@type"] === "FAQPage");

    expect(faq).toBeDefined();
    expect(faq["@context"]).toBe("https://schema.org");
    expect(Array.isArray(faq.mainEntity)).toBe(true);
    expect(faq.mainEntity.length).toBeGreaterThan(0);
    expect(faq.mainEntity[0]["@type"]).toBe("Question");
    expect(faq.mainEntity[0].acceptedAnswer["@type"]).toBe("Answer");
  });
});
