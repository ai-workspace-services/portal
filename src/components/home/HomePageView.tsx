"use client";

import Footer from "@/components/Footer";
import GuidedHomeSections from "@/components/marketing/GuidedHomeSections";
import MarketingNav from "@/components/marketing/MarketingNav";
import { COMPANY_BRAND_NAME } from "@/lib/company";

export default function HomePageView() {
  return (
    <div className="min-h-screen overflow-x-hidden bg-white">
      <MarketingNav />
      <main>
        <GuidedHomeSections />
      </main>
      <div className="mx-auto w-full max-w-6xl px-6 pb-10 lg:px-8">
        <Footer brand={`${COMPANY_BRAND_NAME} Technologies`} />
      </div>
    </div>
  );
}
