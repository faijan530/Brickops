import type { Metadata } from "next";
import { marketingContent } from "@/modules/marketing/content";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://brickops.local";
const whatsappHref = process.env.NEXT_PUBLIC_WHATSAPP_URL ?? "#footer-contact";

export const siteConfig = {
  name: "BrickOps",
  companyName: "JASIQ Labs Private Limited",
  siteUrl,
  canonicalPath: "/",
  demoHref: "#book-demo",
  loginHref: "/login",
  registerHref: "/register",
  whatsappHref,
  isWhatsappConfigured: whatsappHref !== "#footer-contact"
};

export const marketingMetadata: Metadata = {
  metadataBase: new URL(siteConfig.siteUrl),
  title: "BrickOps - Brick Factory Management Software for Production, Stock & Sales",
  description:
    "Manage brick production, raw materials, brick stock, sales, customer payments, vendor accounts and expenses with BrickOps brick factory management software.",
  keywords: [
    "Brick Factory Management Software",
    "Brick factory ERP",
    "Fly ash brick factory software",
    "Brick manufacturing software",
    "Brick production management software",
    "Brick inventory management software",
    "Brick billing software",
    "Brick plant management system"
  ],
  alternates: {
    canonical: siteConfig.canonicalPath
  },
  openGraph: {
    type: "website",
    url: siteConfig.canonicalPath,
    title: "BrickOps - Brick Factory Management Software for Production, Stock & Sales",
    description:
      "Manage brick production, raw materials, brick stock, sales, customer payments, vendor accounts and expenses with BrickOps brick factory management software.",
    siteName: siteConfig.name,
    images: [
      {
        url: "/marketing/og-homepage.svg",
        width: 1200,
        height: 630,
        alt: "BrickOps public homepage preview"
      }
    ]
  },
  twitter: {
    card: "summary_large_image",
    title: "BrickOps - Brick Factory Management Software for Production, Stock & Sales",
    description:
      "Manage brick production, raw materials, brick stock, sales, customer payments, vendor accounts and expenses with BrickOps brick factory management software.",
    images: ["/marketing/og-homepage.svg"]
  }
};

export function getHomepageStructuredData() {
  const faqEntities = marketingContent.faqs.items.map((item) => ({
    "@type": "Question",
    name: item.question,
    acceptedAnswer: {
      "@type": "Answer",
      text: item.answer
    }
  }));

  return [
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: siteConfig.name,
      url: siteConfig.siteUrl,
      description: marketingMetadata.description
    },
    {
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      name: siteConfig.name,
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web",
      offers: {
        "@type": "Offer",
        availability: "https://schema.org/InStock",
        price: "0",
        priceCurrency: "INR",
        description: "Demo and plan details are shared based on plant count, users and operational requirements."
      },
      description: marketingMetadata.description,
      provider: {
        "@type": "Organization",
        name: siteConfig.companyName
      },
      featureList: marketingContent.productTour.tabs.map((tab) => tab.title)
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: faqEntities
    }
  ];
}
