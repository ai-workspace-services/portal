import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BookOpen, Layers3, LibraryBig } from "lucide-react";

import { PublicPageIntro } from "@/components/public/PublicPageShell";
import { BreadcrumbJsonLd } from "@/components/seo/BreadcrumbJsonLd";
import { getContentLanguage } from "@server/contentLanguage";
import openPlatformData from "@/data/content/open-platform.json";
import ebooks from "@/data/ebooks.json";

import { getDocCollections } from "./resources.server";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "文档中心 | XWork",
  description: "产品文档、电子书与解决方案合集。",
  alternates: { canonical: "https://xworktech.com/docs" },
};

export default async function DocsHomePage() {
  const isChinese = (await getContentLanguage().catch(() => "en")) === "zh";
  const collections = await getDocCollections().catch(() => []);
  const locale = isChinese ? "zh" : "en";
  const cards = [
    {
      href: "/docs/reference",
      icon: BookOpen,
      title: isChinese ? "产品文档" : "Product documentation",
      detail: collections.length
        ? isChinese
          ? `${collections.length} 个文档集合`
          : `${collections.length} documentation collections`
        : isChinese
          ? "使用指南、架构说明与运维文档"
          : "Guides, architecture, and operations documentation",
    },
    {
      href: "/ebooks",
      icon: LibraryBig,
      title: isChinese ? "电子书" : "E-books",
      detail: isChinese
        ? `${ebooks.books.length} 本 · ${ebooks.release.version} 版本`
        : `${ebooks.books.length} titles · ${ebooks.release.version}`,
    },
    {
      href: "/products/open-platform",
      icon: Layers3,
      title: isChinese ? "解决方案合集" : "Solutions collection",
      detail: openPlatformData[locale].hero.title,
    },
  ];

  return (
    <div className="space-y-8">
      <BreadcrumbJsonLd
        items={[
          { name: "Home", path: "/" },
          { name: "Docs", path: "/docs" },
        ]}
      />
      <section className="rounded-[1rem] border border-slate-900/8 bg-white/90 p-5 shadow-[var(--shadow-soft)] lg:p-6">
        <PublicPageIntro
          eyebrow={isChinese ? "文档与知识" : "Knowledge"}
          title={isChinese ? "文档中心" : "Documentation"}
          subtitle={
            isChinese
              ? "产品文档、电子书与解决方案合集。"
              : "Product documentation, e-books, and solution collections."
          }
          titleClassName="text-4xl tracking-[-0.06em] sm:text-5xl"
        />
      </section>

      <nav
        aria-label={
          isChinese ? "文档与知识入口" : "Documentation and knowledge"
        }
      >
        <ul className="grid gap-4 md:grid-cols-3">
          {cards.map(({ href, icon: Icon, title, detail }) => (
            <li key={href}>
              <Link
                href={href}
                className="group flex h-full min-h-48 flex-col rounded-[1rem] border border-slate-900/8 bg-white p-5 shadow-[var(--shadow-soft)] transition hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <Icon className="h-5 w-5 text-primary" aria-hidden="true" />
                <span className="mt-5 text-lg font-semibold text-slate-950">
                  {title}
                </span>
                <span className="mt-2 text-sm leading-6 text-text-muted">
                  {detail}
                </span>
                <span className="mt-auto flex items-center gap-2 pt-5 text-sm font-medium text-primary">
                  {isChinese ? "查看" : "Explore"}
                  <ArrowRight
                    className="h-4 w-4 transition-transform group-hover:translate-x-1"
                    aria-hidden="true"
                  />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
