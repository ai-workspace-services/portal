import type { Metadata } from "next";
import OpenPlatformSolutionView from "@/components/products/OpenPlatformSolutionView";
import openPlatformData from "@/data/content/open-platform.json";

export const metadata: Metadata = {
  title: "Open Platform — 开源云中立基础设施平台",
  description: openPlatformData.zh.hero.subtitle,
  alternates: { canonical: "https://xworktech.com/products/open-platform" },
};

export default function OpenPlatformPage() {
  return <OpenPlatformSolutionView />;
}
