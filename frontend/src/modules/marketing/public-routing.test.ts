import { describe, expect, it } from "vitest";
import { publicSitemapPaths } from "@/app/sitemap";
import { publicFeatures } from "./public-content";
import { buildMarketingMetadata } from "@/lib/seo/site";

describe("P2A-03 public routing and SEO", () => {
  it("sitemap contains the approved public routes only", () => {
    expect(new Set(publicSitemapPaths).size).toBe(publicSitemapPaths.length);
    expect(publicSitemapPaths).toContain("/");
    expect(publicSitemapPaths).toContain("/book-demo");
    for (const feature of publicFeatures) expect(publicSitemapPaths).toContain(`/features/${feature.slug}`);
    expect(publicSitemapPaths.some((path) => path.startsWith("/dashboard"))).toBe(false);
    expect(publicSitemapPaths.some((path) => path.startsWith("/platform-admin"))).toBe(false);
    expect(publicSitemapPaths).not.toContain("/login");
    expect(publicSitemapPaths).not.toContain("/features/dispatch-logistics");
  });

  it("metadata uses canonical public paths and can explicitly fail closed for non-production", () => {
    const metadata = buildMarketingMetadata({ title: "Test", description: "Description", path: "/features", noIndex: true });
    expect(metadata.alternates?.canonical).toBe("/features");
    expect(metadata.robots).toMatchObject({ index: false, follow: false });
  });
});
