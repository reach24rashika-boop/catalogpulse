import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "CatalogPulse",
    template: "%s | CatalogPulse",
  },
  description:
    "B2B Product Catalog Management, Automated CSV Ingestion Pipeline, RBAC & AI Enrichment Platform.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased text-slate-900 bg-slate-50">{children}</body>
    </html>
  );
}
