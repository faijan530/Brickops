import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PublicFeaturePage } from "@/components/marketing/PublicFeaturePage";
import { publicFeatureBySlug, publicFeatures } from "@/modules/marketing/public-content";
import { buildMarketingMetadata } from "@/lib/seo/site";

export const dynamicParams = false;

export function generateStaticParams() {
  return publicFeatures.map((feature) => ({ slug: feature.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const feature = publicFeatureBySlug[slug];
  if (!feature) return {};
  return buildMarketingMetadata({
    title: `${feature.eyebrow} for Brick Factories | BrickOps`,
    description: feature.description,
    path: `/features/${feature.slug}`
  });
}

export default async function FeatureDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const feature = publicFeatureBySlug[slug];
  if (!feature) notFound();
  return <PublicFeaturePage feature={feature} />;
}
