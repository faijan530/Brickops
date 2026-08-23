import type { MarketingNavGroup } from "./types";

export type FeatureCapabilityItem = {
  title: string;
  description: string;
};

export type PublicFeature = {
  slug: string;
  title: string;
  eyebrow: string;
  description: string;
  problem: string;
  solution: string;
  capabilities: FeatureCapabilityItem[];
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
    description: "Record brick-size-wise production, material consumption, labour and damage from a workflow designed specifically for brick manufacturing.",
    problem: "When production is maintained in registers and material consumption is calculated separately, owners cannot quickly verify output, usage and damaged stock.",
    solution: "BrickOps connects production entries with configured brick recipes, material consumption, finished stock and production history.",
    capabilities: [
      { title: "Daily production entry", description: "Record daily brick production with size-wise details." },
      { title: "Brick-size-wise quantity", description: "Track quantity produced for each brick size." },
      { title: "Recipe-based material consumption", description: "Consume materials as per brick recipes automatically." },
      { title: "Material override with reason", description: "Make manual material changes with proper reasons." },
      { title: "Labour capture", description: "Record labour, wages and work details." },
      { title: "Damage tracking", description: "Track damaged bricks and adjust stock accurately." },
      { title: "Production history and cost snapshot", description: "View production history and cost insights anytime." }
    ],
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
    description: "Track raw materials from purchase to consumption with real-time stock balance and movement control.",
    problem: "Separate purchase and stock registers make it difficult to know the actual material balance or why a quantity changed.",
    solution: "BrickOps maintains plant-level material stock and movement history linked to purchases, production and adjustments.",
    capabilities: [
      { title: "Material purchases", description: "Record incoming raw materials with vendor details and quantities." },
      { title: "Plant-level stock balance", description: "Monitor real-time balance of raw materials across plants." },
      { title: "Material movement ledger", description: "Track stock ins, outs, and consumption in a dedicated ledger." },
      { title: "Stock adjustments with reason", description: "Apply verified stock corrections with mandatory audit reasons." },
      { title: "Low-stock thresholds and alerts", description: "Get notified when critical raw materials fall below minimum levels." },
      { title: "Opening stock support", description: "Set up opening inventory positions during plant onboarding." },
      { title: "Vendor-linked purchases", description: "Connect material receipts directly to vendor accounts and bills." }
    ],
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
    description: "Manage brick sales, invoices and collections together and keep customer payments and outstanding amounts connected.",
    problem: "Sales, stock deduction, invoice records and payment follow-up often live in different registers or files.",
    solution: "BrickOps connects the sale with stock movement, invoice information, collections and the customer account history.",
    capabilities: [
      { title: "Brick-size-wise sales", description: "Record customer dispatch and sales by specific brick dimensions." },
      { title: "GST and non-GST invoices", description: "Generate compliant GST tax invoices or standard bills." },
      { title: "Partial and full payments", description: "Accept flexible customer payments linked directly to invoices." },
      { title: "Customer collections", description: "Track cash, bank, UPI and cheque collections effortlessly." },
      { title: "Customer outstanding", description: "Maintain real-time overdue amounts and payment follow-ups." },
      { title: "Sales history", description: "Review comprehensive order and dispatch history anytime." },
      { title: "Cancellation and reversal-aware records", description: "Handle order cancellations and credit notes without ledger breaks." }
    ],
    workflow: ["Choose customer and plant", "Add brick quantities and rates", "Record payment status", "Create sale and invoice", "Track remaining outstanding in the customer account"],
    benefits: ["Connected stock and sales records", "Faster customer due follow-up", "Clear invoice history", "Consistent payment trail"],
    image: "/marketing/dashboard_img1.png",
    imageAlt: "Sanitized BrickOps sales and billing interface preview",
    related: ["customer-vendor-ledgers", "reports-dashboard", "inventory-management"]
  },
  {
    slug: "customer-vendor-ledgers",
    eyebrow: "Accounts & Collections",
    title: "See what customers owe and what you owe vendors",
    description: "Track customer and vendor dues, payments and cash flow in one place.",
    problem: "When payment records are spread across notebooks and messages, outstanding balances become difficult to reconcile.",
    solution: "BrickOps maintains customer and vendor account summaries backed by transaction histories, payment allocation and advance settlement records.",
    capabilities: [
      { title: "Customer & vendor ledger", description: "Access connected double-entry statements for buyers and suppliers." },
      { title: "Payment tracking", description: "Track receipts, payouts, and pending payment schedules." },
      { title: "Outstanding reports", description: "Generate aging and balance summaries for immediate follow-up." },
      { title: "Opening balances", description: "Record initial debit and credit balances with full audit trails." },
      { title: "Advance receipts and payments", description: "Manage unallocated advance amounts safely without balance confusion." },
      { title: "Advance settlement", description: "Offset advance deposits against future invoices and purchases." },
      { title: "Account statements", description: "Download and share formatted PDF statements with parties." }
    ],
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
    description: "Manage labour attendance, wages and productivity across your plant.",
    problem: "Daily wages, custom work and labour payments become difficult to reconcile when they are treated as informal expense notes.",
    solution: "BrickOps provides dedicated labour categories, work entries, account ledgers and payment history with plant-level traceability.",
    capabilities: [
      { title: "Attendance tracking", description: "Record daily worker attendance and gang strength at the plant." },
      { title: "Wage calculation", description: "Compute daily, piece-rate, or monthly wages automatically." },
      { title: "Labour productivity reports", description: "Evaluate brick output per worker and gang efficiency." },
      { title: "Day-wise and custom-work modes", description: "Support both standard shifts and task-based contractor work." },
      { title: "Labour categories", description: "Organize workers by roles such as moulding, loading, and kiln burning." },
      { title: "Daily and custom rates", description: "Configure role-based rates and piece-rate pricing rules." },
      { title: "Work ledger", description: "Maintain clean worker payment histories and balance dues." }
    ],
    workflow: ["Add labour account and category", "Record day-wise or custom work", "Outstanding updates from work", "Record payment through the labour flow", "Review ledger and remaining balance"],
    benefits: ["Dedicated labour accountability", "Clear work-to-payment history", "Accurate outstanding visibility", "Reversal-safe corrections"],
    image: "/marketing/dashboard_img1.png",
    imageAlt: "Sanitized BrickOps labour interface preview",
    related: ["production-management", "expense-management", "reports-dashboard"]
  },
  {
    slug: "expense-management",
    eyebrow: "Expenses & Cashier",
    title: "Understand where factory money is being spent",
    description: "Record day-to-day expenses and manage cash transactions with ease.",
    problem: "Small daily expenses are easy to miss when bills, cash notes and payment details are maintained in different places.",
    solution: "BrickOps stores structured expense entries and ledger history so managers can review spend by period, category and payment method.",
    capabilities: [
      { title: "Expense tracking", description: "Log plant operational costs, fuel, maintenance, and petty cash." },
      { title: "Cash in/out management", description: "Track daily cash drawer balances with complete traceability." },
      { title: "Expense reports", description: "Analyze expense breakdowns by category, date range, and plant." },
      { title: "Expense categories", description: "Group spending under fuel, machinery, consumables, and admin." },
      { title: "Plant-level expenses", description: "Isolate expenses per plant or view aggregate business costs." },
      { title: "Cash/UPI/bank/cheque methods", description: "Support multi-mode payment recordings with proof references." },
      { title: "Cashier-linked payments", description: "Assign expense logging to cashier shifts with shift-end summaries." }
    ],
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
    capabilities: [
      { title: "Production and stock summaries", description: "Monitor daily brick yields, current stock, and plant output." },
      { title: "Sales and expense reporting", description: "Evaluate revenue, collections, and operating costs in real time." },
      { title: "Customer and vendor dues", description: "Stay on top of accounts receivable, aging debt, and supplier payables." },
      { title: "Labour and cashier reporting", description: "Inspect wage payouts, worker productivity, and cashier balances." },
      { title: "Today/MTD/YTD/custom periods", description: "Filter performance metrics across dynamic operational timeframes." },
      { title: "Trend and plant comparison", description: "Compare production capacity and financial health across locations." },
      { title: "Action Center", description: "Highlight urgent tasks, low-stock warnings, and payment delays." }
    ],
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
