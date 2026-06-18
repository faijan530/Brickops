import type {
  FaqItem,
  FeatureBlock,
  MarketingNavGroup,
  MarketingScreenshot,
  MarketingStat,
  PricingPlan,
  ProductTab,
  RoleProfile,
  WorkflowStep
} from "./types";

const image = (src: string, alt: string, placeholderLabel: string): MarketingScreenshot => ({
  src,
  alt,
  width: 1600,
  height: 1000,
  placeholderLabel
});

const dashboardVisual = image(
  "/marketing/dashboard-overview.svg",
  "BrickOps dashboard overview placeholder showing the hero product area",
  "Dashboard overview placeholder - replace with a real BrickOps dashboard screenshot."
);

const productionVisual = image(
  "/marketing/production-module.svg",
  "BrickOps production module placeholder",
  "Production module placeholder - replace with a real production dashboard screenshot."
);

const inventoryVisual = image(
  "/marketing/inventory-module.svg",
  "BrickOps inventory module placeholder",
  "Inventory module placeholder - replace with a real inventory screenshot."
);

const salesVisual = image(
  "/marketing/sales-module.svg",
  "BrickOps sales module placeholder",
  "Sales module placeholder - replace with a real sales and billing screenshot."
);

const paymentsVisual = image(
  "/marketing/payments-module.svg",
  "BrickOps payments module placeholder",
  "Payments module placeholder - replace with a real customer or vendor ledger screenshot."
);

const expensesVisual = image(
  "/marketing/expenses-module.svg",
  "BrickOps expense module placeholder",
  "Expenses module placeholder - replace with a real expense tracking screenshot."
);

const reportsVisual = image(
  "/marketing/reports-module.svg",
  "BrickOps reports module placeholder",
  "Reports module placeholder - replace with a real operational report screenshot."
);

const mobileVisual = image(
  "/marketing/mobile-experience.svg",
  "BrickOps mobile experience placeholder",
  "Mobile experience placeholder - replace with real mobile captures."
);

const productLinks = {
  demo: "#book-demo",
  product: "#product-tour",
  pricing: "#pricing",
  company: "#footer",
  faq: "#faq"
};

const headerNavigation: MarketingNavGroup[] = [
  {
    label: "Product",
    items: [
      { label: "Production Management", href: "#features-production" },
      { label: "Inventory Management", href: "#features-materials" },
      { label: "Purchases", href: "#workflow" },
      { label: "Sales and Billing", href: "#features-sales" },
      { label: "Customer and Vendor Ledgers", href: "#features-vendors" },
      { label: "Expense Management", href: "#features-expenses" },
      { label: "Reports", href: "#product-tour" }
    ]
  },
  {
    label: "Solutions",
    items: [
      { label: "For Factory Owners", href: "#roles" },
      { label: "For Plant Managers", href: "#roles" },
      { label: "For Accountants", href: "#roles" },
      { label: "For Multi-Plant Businesses", href: "#pricing" }
    ]
  },
  { label: "How It Works", href: "#how-it-works" },
  { label: "Pricing", href: "#pricing" },
  { label: "Resources", href: "#faq" },
  { label: "Company", href: "#footer" }
];

const workflowSteps: WorkflowStep[] = [
  {
    id: "purchases",
    label: "Material Purchase",
    title: "Material Purchase",
    description:
      "Record supplier, quantity, unit, rate and payment status so material stock and vendor payable remain connected from day one.",
    benefits: ["Supplier-wise purchase records", "Payment status visibility", "Vendor payable connection"],
    screenshot: inventoryVisual
  },
  {
    id: "raw-materials",
    label: "Raw Material Inventory",
    title: "Raw Material Inventory",
    description:
      "Track current balances, ledger movement and low-stock attention items for fly ash, sand, cement and supporting materials.",
    benefits: ["Material balance visibility", "Movement history", "Low-stock attention"],
    screenshot: inventoryVisual
  },
  {
    id: "production",
    label: "Brick Production",
    title: "Brick Production",
    description:
      "Capture brick-size-wise output, material consumption, labour and damage from one production workflow designed for the plant floor.",
    benefits: ["Brick-size tracking", "Recipe-based consumption", "Damage and labour capture"],
    screenshot: productionVisual
  },
  {
    id: "stock",
    label: "Brick Stock",
    title: "Brick Stock",
    description:
      "See what is available, what is damaged and what is ready to sell without waiting for manual updates from multiple people.",
    benefits: ["Finished stock summary", "Damage visibility", "Sales-ready availability"],
    screenshot: productionVisual
  },
  {
    id: "sales",
    label: "Sales and Billing",
    title: "Sales and Billing",
    description:
      "Create sales entries, issue invoices, record collections and keep each customer account updated through connected transaction history.",
    benefits: ["Sales entry and invoicing", "Partial or full payment capture", "Customer ledger history"],
    screenshot: salesVisual
  },
  {
    id: "payments",
    label: "Payments, Expenses and Reports",
    title: "Payments, Expenses and Reports",
    description:
      "Monitor customer dues, vendor payments, expense categories and summary reports without shifting between registers and spreadsheets.",
    benefits: ["Customer and vendor due visibility", "Expense tracking", "Operational report summaries"],
    screenshot: reportsVisual
  }
];

const productTabs: ProductTab[] = [
  {
    id: "dashboard",
    label: "Dashboard",
    title: "See the daily operating picture from one dashboard",
    description:
      "Review production, stock, dues, expenses and follow-up actions from a single management view built for factory owners and supervisors.",
    benefits: ["Central operational summaries", "Quick issue visibility", "Plant-ready overview cards"],
    ctaLabel: "Explore Dashboard Overview",
    ctaHref: "#hero",
    screenshot: dashboardVisual
  },
  {
    id: "production",
    label: "Production",
    title: "Record daily production and material use",
    description: "Record daily production and track the materials consumed for each brick size.",
    benefits: ["Brick-size-wise production", "Recipe-based material consumption", "Damage and labour tracking"],
    ctaLabel: "Explore Production Management",
    ctaHref: "#features-production",
    screenshot: productionVisual
  },
  {
    id: "inventory",
    label: "Inventory",
    title: "Track raw materials and stock movement clearly",
    description: "Maintain purchase-linked inventory balances, movement history and low-stock items across materials.",
    benefits: ["Material balance snapshots", "Stock adjustment history", "Low-stock attention workflow"],
    ctaLabel: "Explore Inventory Management",
    ctaHref: "#features-materials",
    screenshot: inventoryVisual
  },
  {
    id: "sales",
    label: "Sales",
    title: "Manage sales and customer statements from one workflow",
    description: "Record brick sales, issue invoices and review complete customer statements without scattered records.",
    benefits: ["Sales entry", "Invoice generation", "Customer outstanding visibility"],
    ctaLabel: "Explore Sales and Billing",
    ctaHref: "#features-sales",
    screenshot: salesVisual
  },
  {
    id: "payments",
    label: "Payments",
    title: "Track customer collections and vendor payments",
    description: "Keep receivables and payables connected to their source transactions and review balances by party.",
    benefits: ["Customer payment recording", "Vendor payment history", "Outstanding balance tracking"],
    ctaLabel: "Explore Ledgers and Payments",
    ctaHref: "#features-vendors",
    screenshot: paymentsVisual
  },
  {
    id: "expenses",
    label: "Expenses",
    title: "Record operational spend with better visibility",
    description: "Track date, category and payment method for every expense to understand how money is being spent.",
    benefits: ["Expense entry", "Category-based tracking", "Payment method visibility"],
    ctaLabel: "Explore Expense Management",
    ctaHref: "#features-expenses",
    screenshot: expensesVisual
  },
  {
    id: "reports",
    label: "Reports",
    title: "Review actionable reports without manual consolidation",
    description: "View operational and financial reports that help management act faster at the plant and head office.",
    benefits: ["Filtered report summaries", "Readable totals", "Export-ready reporting placeholders"],
    ctaLabel: "Explore Operational Reports",
    ctaHref: "#reliability",
    screenshot: reportsVisual
  }
];

const featureBlocks: FeatureBlock[] = [
  {
    id: "features-production",
    title: "Track What Was Produced and What Is Ready to Sell",
    description:
      "Record daily production by brick size, track consumed materials and view available or damaged brick stock.",
    features: [
      "Daily production entry",
      "Recipe-based material consumption",
      "Brick-size tracking",
      "Labour tracking",
      "Damage recording",
      "Brick stock"
    ],
    screenshots: [productionVisual, dashboardVisual]
  },
  {
    id: "features-materials",
    title: "Track Every Material from Purchase to Consumption",
    description:
      "Manage cement, fly ash, sand and other materials with purchase records, stock balances and movement history.",
    features: [
      "Material purchases",
      "Inventory balance",
      "Material ledger",
      "Stock adjustments",
      "Low-stock alerts",
      "Vendor payable connection"
    ],
    screenshots: [inventoryVisual]
  },
  {
    id: "features-sales",
    title: "Manage Sales, Collections and Customer Dues Clearly",
    description:
      "Record sales, collect partial or complete payments and review each customer's complete statement.",
    features: [
      "Sales entry",
      "Customer outstanding",
      "Payment recording",
      "Customer ledger",
      "Invoice generation",
      "Receipt and statement viewing"
    ],
    screenshots: [salesVisual]
  },
  {
    id: "features-vendors",
    title: "Know What You Purchased, Paid and Still Owe",
    description: "Track material purchases, vendor payments and pending balances from one vendor account.",
    features: [
      "Vendor account summary",
      "Purchase-linked payable",
      "Partial payments",
      "Vendor ledger",
      "Payment history"
    ],
    screenshots: [paymentsVisual]
  },
  {
    id: "features-expenses",
    title: "Understand Where Factory Money Is Being Spent",
    description:
      "Record expenses by date, category and payment method and generate clear management reports.",
    features: [
      "Expense entry",
      "Category-based tracking",
      "Payment-method tracking",
      "Filtered totals",
      "Detailed reports",
      "Export support"
    ],
    screenshots: [expensesVisual, reportsVisual]
  }
];

const roles: RoleProfile[] = [
  {
    id: "owner",
    label: "Factory Owner",
    description:
      "See production, stock and financial summaries without depending on manual phone updates from separate teams.",
    benefits: [
      "View production, stock and financial summaries",
      "Monitor customer and vendor dues",
      "Review expenses",
      "Access management reports"
    ],
    screenshot: dashboardVisual
  },
  {
    id: "plant-manager",
    label: "Plant Manager",
    description: "Keep daily plant execution accurate with faster entries and clearer material and damage visibility.",
    benefits: [
      "Record production",
      "Check material availability",
      "Track damage and labour",
      "Review stock movements"
    ],
    screenshot: productionVisual
  },
  {
    id: "accountant",
    label: "Accountant",
    description: "Manage ledgers, invoices and expense records from connected operational data rather than scattered files.",
    benefits: [
      "Record customer and vendor payments",
      "Manage invoices",
      "Review ledgers",
      "Track expenses"
    ],
    screenshot: paymentsVisual
  },
  {
    id: "sales-staff",
    label: "Sales Staff",
    description: "Create sales and customer collections quickly while keeping outstanding balances visible in context.",
    benefits: [
      "Create sales",
      "Record customer collections",
      "Review customer outstanding",
      "Access invoices"
    ],
    screenshot: salesVisual
  }
];

const pricingPlans: PricingPlan[] = [
  {
    name: "Starter",
    description: "For a small single-plant factory.",
    features: [
      "Production",
      "Inventory",
      "Purchases",
      "Sales",
      "Customer and vendor ledgers",
      "Expenses",
      "Basic reports"
    ]
  },
  {
    name: "Business",
    description: "For factories with larger teams.",
    features: [
      "Everything in Starter",
      "More users",
      "Advanced reports",
      "Additional management controls",
      "Priority support"
    ],
    highlight: true
  },
  {
    name: "Multi-Plant",
    description: "For businesses managing multiple plants.",
    features: ["Central oversight", "Plant-level records", "Cross-plant reports", "Custom onboarding", "Dedicated support"]
  }
];

const faqs: FaqItem[] = [
  {
    question: "Is BrickOps only for fly ash brick factories?",
    answer:
      "BrickOps is designed for brick manufacturing workflows and can support different brick types based on factory configuration."
  },
  {
    question: "Can BrickOps be used on mobile?",
    answer: "Yes. BrickOps is designed to work on desktop, tablet and mobile devices."
  },
  {
    question: "Can my employees have separate accounts?",
    answer: "Yes. Users can be assigned roles and permissions based on their responsibilities."
  },
  {
    question: "Can I manage more than one plant?",
    answer: "Yes. Multi-plant management can be enabled according to the selected plan."
  },
  {
    question: "Can BrickOps track customer dues?",
    answer:
      "Yes. Customer purchases, payments and outstanding balances can be reviewed through customer accounts."
  },
  {
    question: "Can I track vendor payments?",
    answer: "Yes. Vendor purchases, payments and pending balances are available in vendor accounts."
  },
  {
    question: "Can reports be exported?",
    answer: "Supported reports can be printed or exported according to the enabled implementation."
  },
  {
    question: "Will your team help with setup?",
    answer:
      "Onboarding support can include plant setup, master data and user guidance depending on the selected plan."
  }
];

const heroStats: MarketingStat[] = [
  { label: "Today's Production", value: "15,500 pcs", tone: "orange" },
  { label: "Available Brick Stock", value: "45,000 pcs", tone: "blue" },
  { label: "Customer Due", value: "INR 27,020", tone: "green" },
  { label: "Vendor Due", value: "INR 1,09,600", tone: "slate" }
];

export const marketingContent = {
  announcement: {
    label: "Built for Brick Manufacturers",
    text: "Production, stock, sales and payment workflows for fly ash, red brick and concrete brick operations.",
    href: productLinks.demo
  },
  header: {
    navigation: headerNavigation
  },
  hero: {
    eyebrow: "Built for Brick Manufacturers",
    title: "Brick Factory Management Software for Production, Stock, Sales and Payments",
    description:
      "Manage raw materials, daily production, finished brick stock, sales, customer dues, vendor payments and expenses from one simple platform.",
    trustPoints: [
      "Works on mobile and desktop",
      "Designed for daily factory operations",
      "Easy role-based access for your team"
    ],
    labels: ["Production", "Inventory", "Sales", "Payments"],
    screenshot: dashboardVisual,
    mobileScreenshot: mobileVisual,
    stats: heroStats
  },
  trustStrip: {
    title: "Built for modern brick manufacturing operations",
    description:
      "Simple tools that help factory teams work faster, stay organised, and access important information from anywhere.",
    items: ["Mobile Friendly", "Role-Based Access", "Operational Reports", "Easy Factory Setup"]
  },
  problems: [
    {
      title: "Stock confusion",
      description: "Raw material and finished brick stock may not match physical availability."
    },
    {
      title: "Production visibility",
      description: "Owners cannot easily compare production, consumption and damaged stock."
    },
    {
      title: "Payment tracking",
      description: "Customer dues and vendor payments remain spread across registers and messages."
    },
    {
      title: "Delayed reporting",
      description: "Management depends on calls and manual updates for daily factory information."
    }
  ],
  beforeAfter: {
    before: ["Registers", "Excel sheets", "WhatsApp updates", "Manual customer dues", "Separate vendor records", "Delayed reports"],
    after: [
      "Central operational records",
      "Live stock summaries",
      "Production tracking",
      "Customer and vendor ledgers",
      "Expense monitoring",
      "Clear management reports"
    ]
  },
  workflow: {
    steps: workflowSteps
  },
  productTour: {
    tabs: productTabs
  },
  featureBlocks,
  roles,
  howItWorks: [
    {
      step: "01",
      title: "Configure your factory",
      description: "Add your plant, materials, units, brick sizes, expense categories and users."
    },
    {
      step: "02",
      title: "Record daily operations",
      description: "Enter purchases, production, sales, payments, adjustments and expenses."
    },
    {
      step: "03",
      title: "Review and take action",
      description: "Monitor stock, dues, alerts and reports from one dashboard."
    }
  ],
  mobileExperience: {
    description:
      "BrickOps is designed for plant teams who record daily operations from factories, offices and remote locations.",
    screens: ["New expense", "Production entry", "Sales list", "Customer payment", "Dashboard", "Expense report"],
    benefits: [
      "Touch-friendly controls",
      "Responsive cards",
      "Mobile filters",
      "Compact lists",
      "Clear loading and error feedback"
    ],
    screenshot: mobileVisual
  },
  reliability: [
    {
      title: "Role-based access",
      description: "Users only see the modules and actions relevant to their responsibilities."
    },
    {
      title: "Audit-friendly records",
      description: "Important financial and stock actions maintain clear activity history."
    },
    {
      title: "Plant-based records",
      description: "Operational data remains connected to the relevant factory plant."
    },
    {
      title: "Human-readable feedback",
      description: "Clear validation, loading and error states help users complete work confidently."
    }
  ],
  testimonials: {
    enabled: false
  },
  pricing: {
    plans: pricingPlans,
    note: "Pricing depends on plant count, users and operational requirements."
  },
  faqs: {
    items: faqs
  },
  finalCta: {
    title: "Ready to Manage Your Brick Factory More Clearly?",
    description:
      "See how BrickOps can simplify production, stock, sales, payments and expenses for your factory.",
    assurance: ["No commitment required", "Demo based on your actual factory workflow"]
  },
  footer: {
    description:
      "Brick factory management software for production, inventory, sales, payments and operational reporting.",
    product: ["Features", "Production Management", "Inventory Management", "Sales and Billing", "Expense Management", "Reports", "Pricing"],
    solutions: ["Factory Owners", "Plant Managers", "Accountants", "Multi-Plant Businesses"],
    company: ["About", "Contact", "Book a Demo", "Privacy Policy", "Terms of Service"],
    resources: ["Blog", "Help Centre", "FAQs", "Product Updates"]
  }
};
