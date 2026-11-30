import type { Metadata } from "next";
import HomePageView from "@/components/home/HomePageView";

export const metadata: Metadata = {
  alternates: {
    canonical: "https://xworktech.com",
  },
};

export default function HomePage() {
  return <HomePageView />;
}
