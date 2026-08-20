import type { MetadataRoute } from "next";
import { publicFeatures } from "@/modules/marketing/public-content";
import { siteConfig } from "@/lib/seo/site";

export const publicSitemapPaths = [
  "/",
  "/features",
  ...publicFeatures.map((feature) => `/features/${feature.slug}`),
  "/pricing",
  "/about",
  "/contact",
  "/book-demo",
  "/privacy",
  "/terms",
  "/refund-policy",
  "/shipping-policy"
];

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  return publicSitemapPaths.map((path) => ({
    url: `${siteConfig.siteUrl}${path === "/" ? "" : path}`,
    lastModified: now,
    changeFrequency: path === "/" || path === "/pricing" ? "weekly" : "monthly",
    priority: path === "/" ? 1 : path === "/book-demo" ? 0.9 : path.startsWith("/features") ? 0.8 : 0.6
  }));
}
