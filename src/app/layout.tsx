import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { getSiteUrl } from "@/lib/format";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

const siteUrl = getSiteUrl();

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "RightModel — Free LLM Cost Audit by Meterline",
  description:
    "Compare 6 LLM providers and see exact monthly savings from model downgrades, prompt caching, batch pricing, and smart routing. Deterministic math, zero login.",
  openGraph: {
    title: "RightModel — Stop overpaying for frontier LLM tokens",
    description:
      "Describe your LLM workload in plain English and get a defensible, deterministic cost breakdown across OpenAI, Anthropic, Gemini, Mistral, DeepSeek, and Llama.",
    type: "website",
    siteName: "RightModel by Meterline",
  },
  twitter: {
    card: "summary_large_image",
    title: "RightModel — Free LLM Cost Audit by Meterline",
    description:
      "Instant, deterministic savings breakdown across 6 LLM providers. No login required.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable}`}>
      <body className="font-sans antialiased min-h-screen bg-[#FAFAF9] text-slate-900">
        {children}
      </body>
    </html>
  );
}
