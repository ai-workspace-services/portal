import type { Metadata } from "next";

import { EbookCatalog } from "@/components/docs/EbookCatalog";
import ProductSolutions from "@/components/products/ProductSolutions";
import openPlatformData from "@/data/content/open-platform.json";
import { getContentLanguage } from "@server/contentLanguage";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "电子书与解决方案合集 | XWork",
  description: "电子书下载与 Open Platform 解决方案合集。",
  alternates: { canonical: "https://xworktech.com/ebooks" },
};

export default async function EbooksPage() {
  const language = await getContentLanguage().catch(() => "en");
  const locale = language === "zh" ? "zh" : "en";
  const solution = openPlatformData[locale];

  return (
    <div className="space-y-10">
      <EbookCatalog isChinese={locale === "zh"} />
      <ProductSolutions solutions={solution.solutions} language={locale} />
    </div>
  );
}
