import type { Metadata } from "next";
import { marketingFaqs, publicFeatures } from "@/modules/marketing/public-content";

const configuredSiteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
const defaultSiteUrl = process.env.NODE_ENV === "production" ? "https://brickops.co.in" : "http://localhost:3000";
const siteUrl = configuredSiteUrl && /^https?:\/\//.test(configuredSiteUrl) ? configuredSiteUrl.replace(/\/$/, "") : defaultSiteUrl;
const whatsappNumber = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER?.trim().replace(/[^\d]/g, "") || "7999109861";
const whatsappHref = process.env.NEXT_PUBLIC_WHATSAPP_URL?.trim() || `https://wa.me/91${whatsappNumber}`;
const supportEmail = process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim() || "support@jasiqlabs.com";
const supportPhone = process.env.NEXT_PUBLIC_SUPPORT_PHONE?.trim() || "+91 79991 09861";
const registeredAddress = process.env.NEXT_PUBLIC_REGISTERED_ADDRESS?.trim()
  || "Sr. No. 222/1, Building No. 8, Lower, Upper & Podium Floors, 1st to 5th Floor, Raheja Woods, Kalyani Nagar, Yerwada, Pune, Maharashtra 411006, India";

export const siteConfig = {
  name: "BrickOps",
  brandName: "BrickOps by JASIQ Labs",
  companyName: "JASIQ Labs Private Limited",
  companyCin: "U62011PN2025PTC244154",
  registeredAddress,
  supportEmail,
  supportEmailHref: `mailto:${supportEmail}`,
  supportPhone,
  supportPhoneHref: `tel:${supportPhone.replace(/[^\d+]/g, "")}`,
  siteUrl,
  isProductionSite: process.env.NEXT_PUBLIC_MARKETING_INDEXABLE === "true" && siteUrl.startsWith("https://"),
  demoHref: "/book-demo",
  watchDemoHref: "https://youtu.be/bc1BbvlWmNY",
  loginHref: "/login",
  whatsappHref,
  isWhatsappConfigured: /^https:\/\/(?:wa\.me|api\.whatsapp\.com)\//.test(whatsappHref)
};

const homeTitle = "BrickOps - Brick Factory Management Software for Production, Stock & Sales";
const homeDescription = "BrickOps by JASIQ Labs helps brick factories manage production, raw materials, finished stock, sales, customer and vendor accounts, labour, expenses and reports.";

export const marketingMetadata: Metadata = buildMarketingMetadata({
  title: homeTitle,
  description: homeDescription,
  path: "/"
});

export function buildMarketingMetadata(input: { title: string; description: string; path: string; noIndex?: boolean }): Metadata {
  const path = input.path.startsWith("/") ? input.path : `/${input.path}`;
  const noIndex = input.noIndex ?? !siteConfig.isProductionSite;
  return {
    metadataBase: new URL(siteConfig.siteUrl),
    title: input.title,
    description: input.description,
    alternates: { canonical: path },
    robots: noIndex ? { index: false, follow: false } : { index: true, follow: true },
    openGraph: {
      type: "website",
      url: path,
      title: input.title,
      description: input.description,
      siteName: siteConfig.brandName,
      images: [{ url: "/marketing/og-homepage.svg", width: 1200, height: 630, alt: "BrickOps by JASIQ Labs" }]
    },
    twitter: {
      card: "summary_large_image",
      title: input.title,
      description: input.description,
      images: ["/marketing/og-homepage.svg"]
    },
    verification: {
      google: "bkl8zG8ukDm41NDZnXhyLJb-ZcEZO9x5HXzNH4Ls23Y"
    }
  };
}

export function getHomepageStructuredData() {
  return [
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: siteConfig.brandName,
      url: siteConfig.siteUrl,
      description: homeDescription
    },
    {
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      name: siteConfig.name,
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web",
      description: homeDescription,
      provider: {
        "@type": "Organization",
        name: siteConfig.companyName,
        email: siteConfig.supportEmail,
        telephone: siteConfig.supportPhone,
        address: siteConfig.registeredAddress
      },
      featureList: publicFeatures.map((feature) => feature.eyebrow)
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: marketingFaqs.map((item) => ({
        "@type": "Question",
        name: item.question,
        acceptedAnswer: { "@type": "Answer", text: item.answer }
      }))
    }
  ];
}
