"use client";

import Footer, { type FooterProps } from "@/components/Footer";

export default function XdsSiteFooter({
  brand = "XWorkmate",
  catalogMode = false,
}: FooterProps) {
  return <Footer brand={brand} catalogMode={catalogMode} />;
}
