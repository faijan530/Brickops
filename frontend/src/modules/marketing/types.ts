export type MarketingNavLink = {
  label: string;
  href: string;
};

export type MarketingNavGroup = {
  label: string;
  href?: string;
  items?: MarketingNavLink[];
};

export type MarketingStat = {
  label: string;
  value: string;
  tone: "orange" | "blue" | "green" | "slate";
};

export type MarketingScreenshot = {
  src: string;
  alt: string;
  width: number;
  height: number;
  placeholderLabel: string;
};

export type WorkflowStep = {
  id: string;
  label: string;
  title: string;
  description: string;
  benefits: string[];
  screenshot: MarketingScreenshot;
};

export type ProductTab = {
  id: string;
  label: string;
  title: string;
  description: string;
  benefits: string[];
  ctaLabel: string;
  ctaHref: string;
  screenshot: MarketingScreenshot;
};

export type FeatureBlock = {
  id: string;
  title: string;
  description: string;
  features: string[];
  screenshots: MarketingScreenshot[];
};

export type RoleProfile = {
  id: string;
  label: string;
  description: string;
  benefits: string[];
  screenshot: MarketingScreenshot;
};

export type PricingPlan = {
  name: string;
  description: string;
  features: string[];
  highlight?: boolean;
};

export type FaqItem = {
  question: string;
  answer: string;
  category?: string;
};
