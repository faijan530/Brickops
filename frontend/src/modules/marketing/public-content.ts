import type { MarketingNavGroup } from "./types";

export type PublicFeature = {
  slug: string;
  title: string;
  eyebrow: string;
  description: string;
  problem: string;
  solution: string;
  capabilities: string[];
  workflow: string[];
  benefits: string[];
  image: string;
  imageAlt: string;
  related: string[];
};

export const publicNavigation: MarketingNavGroup[] = [
  {
    label: "Features",
    items: [
      { label: "All Features", href: "/features" },
      { label: "Production Management", href: "/features/production-management" },
      { label: "Inventory Management", href: "/features/inventory-management" },
      { label: "Sales & Billing", href: "/features/sales-and-billing" },
      { label: "Customer & Vendor Ledgers", href: "/features/customer-vendor-ledgers" },
      { label: "Labour Management", href: "/features/labour-management" },
      { label: "Expenses", href: "/features/expense-management" },
      { label: "Reports & Dashboard", href: "/features/reports-dashboard" }
    ]
  },
  {
    label: "Solutions",
    items: [
      { label: "Factory Owners", href: "/#for-roles" },
      { label: "Plant Managers", href: "/#for-roles" },
      { label: "Accountants", href: "/#for-roles" },
      { label: "Multi-Plant Businesses", href: "/#for-roles" }
    ]
  },
  { label: "How It Works", href: "/#how-it-works" },
  { label: "Pricing", href: "/pricing" },
  {
    label: "Company",
    items: [
      { label: "About BrickOps", href: "/about" },
      { label: "Contact", href: "/contact" },
      { label: "Privacy Policy", href: "/privacy" },
      { label: "Terms", href: "/terms" }
    ]
  }
];

export const publicFeatures: PublicFeature[] = [
  {
    slug: "production-management",
    eyebrow: "Production Management",
    title: "Know what your plant produced every day",
    description: "Record brick-size-wise production, material consumption, labour and damage from a workflow designed for brick manufacturing.",
    problem: "When production is maintained in registers and material consumption is calculated separately, owners cannot quickly verify output, usage and damaged stock.",
    solution: "BrickOps connects production entries with configured brick recipes, material consumption, finished stock and production history.",
    capabilities: ["Daily production entry", "Brick-size-wise quantity", "Recipe-based material consumption", "Material override with reason", "Labour capture", "Damage tracking", "Production history and cost snapshots"],
    workflow: ["Choose plant and production date", "Select brick size and recipe", "Record produced quantity", "Review calculated material use", "Save production and update stock history"],
    benefits: ["Clearer daily output visibility", "Connected material consumption", "Finished-stock updates from production", "Traceable overrides and production history"],
    image: "/marketing/dashboard_img.png",
    imageAlt: "Sanitized BrickOps production interface preview",
    related: ["inventory-management", "labour-management", "reports-dashboard"]
  },
  {
    slug: "inventory-management",
    eyebrow: "Inventory Management",
    title: "Track raw materials from purchase to consumption",
    description: "Keep fly ash, sand, cement and other materials connected to purchases, stock movements, production consumption and low-stock attention.",
    problem: "Separate purchase and stock registers make it difficult to know the actual material balance or why a quantity changed.",
    solution: "BrickOps maintains plant-level material stock and movement history linked to purchases, production and adjustments.",
    capabilities: ["Material purchases", "Plant-level stock balance", "Material movement ledger", "Stock adjustments with reason", "Low-stock thresholds and alerts", "Opening stock support", "Vendor-linked purchases"],
    workflow: ["Configure materials and units", "Record purchase or opening stock", "Production consumes configured materials", "Use controlled adjustments when required", "Review current balance and movement history"],
    benefits: ["Less stock ambiguity", "Purchase-to-consumption traceability", "Plant-wise inventory visibility", "Earlier low-stock attention"],
    image: "/marketing/dashboard_img.png",
    imageAlt: "Sanitized BrickOps inventory interface preview",
    related: ["production-management", "customer-vendor-ledgers", "reports-dashboard"]
  },
  {
    slug: "sales-and-billing",
    eyebrow: "Sales & Billing",
    title: "Manage brick sales, invoices and collections together",
    description: "Create sales, deduct finished stock, generate invoices and keep customer payments and outstanding amounts connected.",
    problem: "Sales, stock deduction, invoice records and payment follow-up often live in different registers or files.",
    solution: "BrickOps connects the sale with stock movement, invoice information, collections and the customer account history.",
    capabilities: ["Brick-size-wise sales", "GST and non-GST invoices", "Partial and full payments", "Customer collections", "Customer outstanding", "Sales history", "Cancellation and reversal-aware records"],
    workflow: ["Choose customer and plant", "Add brick quantities and rates", "Record payment status", "Create sale and invoice", "Track remaining outstanding in the customer account"],
    benefits: ["Connected stock and sales records", "Faster customer due follow-up", "Clear invoice history", "Consistent payment trail"],
    image: "/marketing/dashboard_img1.png",
    imageAlt: "Sanitized BrickOps sales and billing interface preview",
    related: ["customer-vendor-ledgers", "reports-dashboard", "inventory-management"]
  },
  {
    slug: "customer-vendor-ledgers",
    eyebrow: "Customer & Vendor Accounts",
    title: "See what customers owe and what you owe vendors",
    description: "Review purchases, sales, payments, advances, opening balances and outstanding amounts through connected account histories.",
    problem: "When payment records are spread across notebooks and messages, outstanding balances become difficult to reconcile.",
    solution: "BrickOps maintains customer and vendor account summaries backed by transaction histories, payment allocation and advance settlement records.",
    capabilities: ["Customer outstanding", "Vendor payable", "Opening balances", "Advance receipts and payments", "Advance settlement", "Payment history", "Account statements"],
    workflow: ["Create customer or vendor account", "Record opening position when required", "Sales or purchases update the account", "Record payments or advances", "Review current balance and full history"],
    benefits: ["Clearer receivables and payables", "Traceable opening balances", "Advance handling without hidden adjustments", "Better payment follow-up"],
    image: "/marketing/dashboard_img1.png",
    imageAlt: "Sanitized BrickOps customer and vendor account preview",
    related: ["sales-and-billing", "inventory-management", "reports-dashboard"]
  },
  {
    slug: "labour-management",
    eyebrow: "Labour Management",
    title: "Track labour work and payments without mixing them into expenses",
    description: "Maintain labour accounts, work entries, opening balances, payments and reversals in a dedicated labour workflow.",
    problem: "Daily wages, custom work and labour payments become difficult to reconcile when they are treated as informal expense notes.",
    solution: "BrickOps provides dedicated labour categories, work entries, account ledgers and payment history with plant-level traceability.",
    capabilities: ["Day-wise and custom-work modes", "Labour categories", "Daily and custom rates", "Opening balance", "Work ledger", "Labour payments", "Payment/work reversals", "Outstanding reports"],
    workflow: ["Add labour account and category", "Record day-wise or custom work", "Outstanding updates from work", "Record payment through the labour flow", "Review ledger and remaining balance"],
    benefits: ["Dedicated labour accountability", "Clear work-to-payment history", "Accurate outstanding visibility", "Reversal-safe corrections"],
    image: "/marketing/dashboard_img1.png",
    imageAlt: "Sanitized BrickOps labour interface preview",
    related: ["production-management", "expense-management", "reports-dashboard"]
  },
  {
    slug: "expense-management",
    eyebrow: "Expense Management",
    title: "Understand where factory money is being spent",
    description: "Record operational expenses by plant, category, payment method and cashier with clear history and reporting.",
    problem: "Small daily expenses are easy to miss when bills, cash notes and payment details are maintained in different places.",
    solution: "BrickOps stores structured expense entries and ledger history so managers can review spend by period, category and payment method.",
    capabilities: ["Expense categories", "Plant-level expenses", "Cash/UPI/bank/cheque methods", "Cashier-linked payments", "Cancellation and reversal history", "Date and category filters", "Expense reports"],
    workflow: ["Choose plant and category", "Enter amount and date", "Record payment method/cashier", "Save expense", "Review totals and history"],
    benefits: ["Cleaner daily expense records", "Category-wise visibility", "Cashier accountability where used", "Better management reporting"],
    image: "/marketing/dashboard_img1.png",
    imageAlt: "Sanitized BrickOps expense interface preview",
    related: ["reports-dashboard", "labour-management", "customer-vendor-ledgers"]
  },
  {
    slug: "reports-dashboard",
    eyebrow: "Dashboard & Reports",
    title: "See the operating picture without waiting for manual reports",
    description: "Review production, stock, sales, dues, expenses, labour, cashier and operational follow-up from role-aware dashboards and reports.",
    problem: "Owners often wait for staff to compile daily or monthly information before they can understand what happened at the plant.",
    solution: "BrickOps brings role- and plant-scoped summaries, trends, reports and action items together from recorded operations.",
    capabilities: ["Today/MTD/YTD/custom periods", "Production and stock summaries", "Sales/purchase/expense reporting", "Customer/vendor dues", "Labour and cashier reporting", "Trend and plant comparison", "Action Center", "PDF export where enabled by plan"],
    workflow: ["Select reporting period", "Select an authorized plant or tenant-wide view", "Review summary cards and trends", "Open the relevant report", "Drill into items that need action"],
    benefits: ["Faster owner visibility", "Role-aware financial and operational views", "Consistent period comparison", "Less manual report consolidation"],
    image: "/marketing/dashboard_img.png",
    imageAlt: "Sanitized BrickOps dashboard preview",
    related: ["production-management", "sales-and-billing", "expense-management"]
  }
];

export const marketingFaqs = [
  { question: "Is BrickOps only for fly ash brick factories?", answer: "BrickOps is designed around brick-manufacturing workflows and can support different brick types through factory configuration.", category: "product" },
  { question: "Can BrickOps be used on mobile?", answer: "Yes. BrickOps is designed with responsive screens for desktop, tablet and mobile use.", category: "product" },
  { question: "Can staff use separate accounts?", answer: "Yes. Staff can use role-based accounts so access and activity are not dependent on shared credentials.", category: "operations" },
  { question: "Can I manage multiple plants?", answer: "BrickOps supports plant-based operations and authorized multi-plant access. Commercial plan limits are configured separately.", category: "operations" },
  { question: "Does BrickOps track customer and vendor dues?", answer: "Yes. Customer outstanding and vendor payable are maintained through connected transaction and payment histories.", category: "product" },
  { question: "Will your team help with setup?", answer: "A demo can include the setup approach for plants, materials, brick sizes, users and opening data based on your requirements.", category: "getting-started" }
];

export const publicFeatureBySlug = Object.fromEntries(publicFeatures.map((feature) => [feature.slug, feature])) as Partial<Record<string, PublicFeature>>;
