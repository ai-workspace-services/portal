"use client";

import Footer from "@/components/Footer";
import GuidedHomeSections, { type OfferingId } from "@/components/marketing/GuidedHomeSections";
import MarketingNav from "@/components/marketing/MarketingNav";
import { COMPANY_BRAND_NAME } from "@/lib/company";

export default function HomePageView({ initialIntent, campaign }: { initialIntent?: OfferingId; campaign?: string } = {}) {
  return (
    <div className="min-h-screen overflow-x-hidden bg-white text-slate-900">
      <MarketingNav />
      <main>
        <GuidedHomeSections initialIntent={initialIntent} campaign={campaign} />
      </main>
      <div className="pb-10">
        <Footer brand={`${COMPANY_BRAND_NAME} Technologies`} />
      </div>
    </div>
  );
}
