import type { MarketingNavGroup } from "./types";

export type FeatureCapabilityItem = {
  title: string;
  description: string;
};

export type FeatureWorkflowStep = {
  title: string;
  description: string;
  icon?: string;
};

export type FeatureOutcomeItem = {
  title: string;
  description: string;
  icon?: string;
};

export type PublicFeature = {
  slug: string;
  title: string;
  eyebrow: string;
  description: string;
  problem: string;
  solution: string;
  capabilities: FeatureCapabilityItem[];
  workflow: (FeatureWorkflowStep | string)[];
  workflowDescription?: string;
  workflowNote?: string;
  outcomesHeading?: string;
  outcomesDescription?: string;
  outcomes?: FeatureOutcomeItem[];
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
    workflowDescription: "A connected process from production entry to stock update — built for accuracy, visibility and control.",
    workflowNote: "Each step is linked, so every change stays accurate across your entire brick plant.",
    workflow: [
      {
        title: "Choose plant and production date",
        description: "Select the plant where production is done and set the production date.",
        icon: "plant"
      },
      {
        title: "Select brick size and recipe",
        description: "Pick the brick size and recipe to define the production requirements.",
        icon: "recipe"
      },
      {
        title: "Record produced quantity",
        description: "Enter the quantity produced for the selected recipe.",
        icon: "quantity"
      },
      {
        title: "Review calculated material use",
        description: "System calculates material consumption based on the recipe.",
        icon: "calculator"
      },
      {
        title: "Save production and update stock history",
        description: "Save the entry and update stock balance and production history.",
        icon: "stock"
      }
    ],
    outcomesHeading: "What this helps the factory team understand more clearly.",
    outcomesDescription: "BrickOps turns daily production data into clear insights that help your team take better decisions, faster.",
    outcomes: [
      {
        title: "Clearer daily output visibility",
        description: "See exact production by size, recipe and date in real time.",
        icon: "output"
      },
      {
        title: "Connected material consumption",
        description: "Materials are consumed as per recipe and always stay connected.",
        icon: "materials"
      },
      {
        title: "Finished-stock updates from production",
        description: "Finished stock updates automatically as production is recorded.",
        icon: "stock"
      },
      {
        title: "Traceable overrides and production history",
        description: "Every override is tracked with reason and full production history.",
        icon: "history"
      }
    ],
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
    workflowDescription: "From material arrival to production consumption — track raw stock movements without guesswork.",
    workflowNote: "Real-time material traceability prevents stock discrepancies across all your brick plants.",
    workflow: [
      {
        title: "Configure materials and units",
        description: "Set up raw material masters, measurement units and opening stock balances.",
        icon: "settings"
      },
      {
        title: "Record purchase or opening stock",
        description: "Log incoming supplier materials with invoices and purchase quantities.",
        icon: "purchase"
      },
      {
        title: "Production consumes configured materials",
        description: "Material balances deduct automatically based on daily brick production recipes.",
        icon: "consume"
      },
      {
        title: "Use controlled adjustments when required",
        description: "Apply verified physical stock corrections with mandatory audit reasons.",
        icon: "adjust"
      },
      {
        title: "Review current balance and movement history",
        description: "Inspect real-time stock levels and detailed material ledgers anytime.",
        icon: "ledger"
      }
    ],
    outcomesHeading: "What this helps the factory team understand more clearly.",
    outcomesDescription: "BrickOps connects stock movement with purchases and production so your inventory stays accurate in real time.",
    outcomes: [
      {
        title: "Less stock ambiguity",
        description: "Know exact material on hand across all factory locations without physical recount delays.",
        icon: "materials"
      },
      {
        title: "Purchase-to-consumption traceability",
        description: "Track raw materials from supplier purchase to daily recipe consumption.",
        icon: "traceability"
      },
      {
        title: "Plant-wise inventory visibility",
        description: "Monitor separate material balances for every plant location with zero confusion.",
        icon: "plant"
      },
      {
        title: "Earlier low-stock attention",
        description: "Receive automatic alerts when essential materials reach minimum reorder thresholds.",
        icon: "alerts"
      }
    ],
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
    workflowDescription: "A unified sales-to-ledger workflow connecting orders, dispatches, invoices and customer dues.",
    workflowNote: "Every sale automatically updates stock deductions and party ledgers in real time.",
    workflow: [
      {
        title: "Choose customer and plant",
        description: "Select the buyer account, dispatch plant location and delivery terms.",
        icon: "customer"
      },
      {
        title: "Add brick quantities and rates",
        description: "Enter brick sizes, vehicle load counts, unit rates and applicable taxes.",
        icon: "rate"
      },
      {
        title: "Record payment status",
        description: "Capture advance, cash, online payment or log full amount on credit.",
        icon: "payment"
      },
      {
        title: "Create sale and invoice",
        description: "Generate GST or standard invoices and automatically deduct finished brick stock.",
        icon: "invoice"
      },
      {
        title: "Track remaining outstanding in the customer account",
        description: "Customer ledger and receivables reflect remaining balance instantly.",
        icon: "outstanding"
      }
    ],
    outcomesHeading: "What this helps the factory team understand more clearly.",
    outcomesDescription: "BrickOps unifies sales orders, invoicing, stock deduction and payment tracking in one connected workflow.",
    outcomes: [
      {
        title: "Connected stock and sales records",
        description: "Finished brick stock deducts automatically upon invoice and dispatch confirmation.",
        icon: "stock"
      },
      {
        title: "Faster customer due follow-up",
        description: "View real-time receivables and overdue balances directly on customer invoices.",
        icon: "dues"
      },
      {
        title: "Clear invoice history",
        description: "Generate GST-compliant tax invoices and track bill amendments with full audit trails.",
        icon: "invoice"
      },
      {
        title: "Consistent payment trail",
        description: "Capture cash, bank, and UPI receipts linked to specific orders and party accounts.",
        icon: "payment"
      }
    ],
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
    workflowDescription: "Double-entry party ledgers linked to every purchase, sale, payment and advance settlement.",
    workflowNote: "Complete audit trail ensures flawless party reconciliation and payment follow-ups.",
    workflow: [
      {
        title: "Create customer or vendor account",
        description: "Set up party profiles with GST details, credit limits and opening balances.",
        icon: "account"
      },
      {
        title: "Record opening position when required",
        description: "Establish verified historical balances before starting daily entries.",
        icon: "opening"
      },
      {
        title: "Sales or purchases update the account",
        description: "Operational transactions post directly to debits and credits without duplicate entry.",
        icon: "transaction"
      },
      {
        title: "Record payments or advances",
        description: "Log receipts and payouts with payment mode references and unallocated advances.",
        icon: "advance"
      },
      {
        title: "Review current balance and full history",
        description: "Generate printable statements, aging summaries and reconciled party balances.",
        icon: "statement"
      }
    ],
    outcomesHeading: "What this helps the factory team understand more clearly.",
    outcomesDescription: "BrickOps keeps customer and supplier balances fully transparent with traceable ledgers and statements.",
    outcomes: [
      {
        title: "Clearer receivables and payables",
        description: "Access unified party statements with real-time balance calculations.",
        icon: "statement"
      },
      {
        title: "Traceable opening balances",
        description: "Establish verified starting positions with complete audit notes and migration records.",
        icon: "opening"
      },
      {
        title: "Advance handling without hidden adjustments",
        description: "Manage buyer deposits and supplier prepayments with clear settlement workflows.",
        icon: "advance"
      },
      {
        title: "Better payment follow-up",
        description: "Automate aging reports and statement generation for faster debt recovery.",
        icon: "dues"
      }
    ],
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
    workflowDescription: "Track daily attendance, contractor piece-rates and payouts without messy expense confusion.",
    workflowNote: "Separate labour accounting prevents operational payroll from distorting general plant expenses.",
    workflow: [
      {
        title: "Add labour account and category",
        description: "Group workforce into moulding, loading, kiln burning or general plant labour.",
        icon: "labour-group"
      },
      {
        title: "Record day-wise or custom work",
        description: "Log daily attendance, shift hours or piece-rate brick counts per gang.",
        icon: "attendance"
      },
      {
        title: "Outstanding updates from work",
        description: "Earned wages compute automatically and update each worker's wage ledger.",
        icon: "wages"
      },
      {
        title: "Record payment through the labour flow",
        description: "Disburse weekly or daily wage advances and settle balances with clear receipts.",
        icon: "payout"
      },
      {
        title: "Review ledger and remaining balance",
        description: "Inspect worker-wise payout histories and outstanding dues with full audit trail.",
        icon: "ledger"
      }
    ],
    outcomesHeading: "What this helps the factory team understand more clearly.",
    outcomesDescription: "BrickOps organizes workforce attendance, piece-rates and wage payouts without confusing them with plant expenses.",
    outcomes: [
      {
        title: "Dedicated labour accountability",
        description: "Separate plant workforce costs from general operations and petty expenses.",
        icon: "labour"
      },
      {
        title: "Clear work-to-payment history",
        description: "Link daily attendance and piece-rate brick counts directly to wage disbursement.",
        icon: "wages"
      },
      {
        title: "Accurate outstanding visibility",
        description: "Track unpaid worker wages, advances, and piece-rate gang balances accurately.",
        icon: "ledger"
      },
      {
        title: "Reversal-safe corrections",
        description: "Modify attendance or rate entries with transparent adjustment history.",
        icon: "history"
      }
    ],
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
    workflowDescription: "Structured expense recording and petty cash drawer tracking for transparent factory accounting.",
    workflowNote: "Every rupee spent is verified with plant-level categorization and cashier shift accountability.",
    workflow: [
      {
        title: "Choose plant and category",
        description: "Assign expenses to fuel, machinery maintenance, consumables or administrative heads.",
        icon: "category"
      },
      {
        title: "Enter amount and date",
        description: "Log expense values with vendor bill attachments, remarks and transaction dates.",
        icon: "amount"
      },
      {
        title: "Record payment method/cashier",
        description: "Select payment mode (Cash, UPI, Bank) and link to active cashier shift.",
        icon: "cashier"
      },
      {
        title: "Save expense",
        description: "Store transaction and instantly update plant cost ledgers and cash drawer balances.",
        icon: "save"
      },
      {
        title: "Review totals and history",
        description: "Analyze category breakdowns, cash-in/out reports and periodic spending trends.",
        icon: "reports"
      }
    ],
    outcomesHeading: "What this helps the factory team understand more clearly.",
    outcomesDescription: "BrickOps tracks factory expenditure and cashier cash flow with structured categorisation and shift accountability.",
    outcomes: [
      {
        title: "Cleaner daily expense records",
        description: "Categorize fuel, repairs, consumables, and admin costs with proof attachments.",
        icon: "expense"
      },
      {
        title: "Category-wise visibility",
        description: "Identify high-cost operating areas with instant category breakdown charts.",
        icon: "category"
      },
      {
        title: "Cashier accountability where used",
        description: "Reconcile daily cash drawer opening and closing positions per shift.",
        icon: "cashier"
      },
      {
        title: "Better management reporting",
        description: "Generate comprehensive expense summaries for owners and chartered accountants.",
        icon: "reports"
      }
    ],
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
    workflowDescription: "Real-time operational summaries and actionable insights without waiting for end-of-day reports.",
    workflowNote: "Live operational dashboards empower owners and plant managers to make confident decisions.",
    workflow: [
      {
        title: "Select reporting period",
        description: "Choose Today, MTD, YTD or custom date ranges for precise performance analysis.",
        icon: "period"
      },
      {
        title: "Select an authorized plant or tenant-wide view",
        description: "Filter analytics for a specific manufacturing plant or compare all branches.",
        icon: "plant-filter"
      },
      {
        title: "Review summary cards and trends",
        description: "Monitor production volume, raw material stock, revenue and overdue collections.",
        icon: "trends"
      },
      {
        title: "Open the relevant report",
        description: "Drill into detailed ledgers, stock registers, labour sheets or sales invoices.",
        icon: "report"
      },
      {
        title: "Drill into items that need action",
        description: "Address low-stock warnings, overdue payment follow-ups and production bottlenecks.",
        icon: "action"
      }
    ],
    outcomesHeading: "What this helps the factory team understand more clearly.",
    outcomesDescription: "BrickOps transforms operational entries into real-time management insights across all your plants.",
    outcomes: [
      {
        title: "Faster owner visibility",
        description: "Monitor plant output, sales, collections, and expenses without waiting for evening reports.",
        icon: "output"
      },
      {
        title: "Role-aware financial and operational views",
        description: "Deliver tailored dashboards for plant managers, dispatch clerks, and business owners.",
        icon: "role"
      },
      {
        title: "Consistent period comparison",
        description: "Compare daily, MTD, and YTD performance across all operational units.",
        icon: "comparison"
      },
      {
        title: "Less manual report consolidation",
        description: "Eliminate spreadsheet compilation errors with automatically synced plant data.",
        icon: "reports"
      }
    ],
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
