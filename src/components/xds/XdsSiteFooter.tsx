"use client";

import Footer, { type FooterProps } from "@/components/Footer";

export default function XdsSiteFooter({
  brand = "XWork Technologies",
  catalogMode = false,
}: FooterProps) {
  return <Footer brand={brand} catalogMode={catalogMode} />;
}
