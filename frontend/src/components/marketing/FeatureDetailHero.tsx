"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  ArrowLeftRight,
  BadgePercent,
  BarChart3,
  BellRing,
  BookOpen,
  BookUser,
  Boxes,
  Building2,
  Calculator,
  CalendarCheck,
  CalendarDays,
  CalendarRange,
  CheckCircle2,
  CheckSquare,
  ClipboardCheck,
  ClipboardList,
  Blocks,
  CreditCard,
  Factory,
  FileBarChart2,
  FileCheck,
  FileSpreadsheet,
  FileText,
  Flame,
  FolderPlus,
  FolderTree,
  GitCompare,
  HandCoins,
  HardHat,
  History,
  IndianRupee,
  Info,
  Landmark,
  Layers,
  Lock,
  PackagePlus,
  PieChart,
  Receipt,
  ReceiptIndianRupee,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  SquarePen,
  Store,
  Clock,
  Tags,
  TrendingUp,
  TriangleAlert,
  User,
  UserCheck,
  Users,
  UsersRound,
  Wallet,
  WalletCards,
  type LucideIcon
} from "lucide-react";
import type { PublicFeature } from "@/modules/marketing/public-content";

export type FeatureAccentColor = "orange" | "emerald" | "blue" | "purple" | "amber" | "teal" | "indigo";

interface AccentStyle {
  eyebrowText: string;
  panelBg: string;
  panelBorder: string;
  iconBg: string;
  iconBorder: string;
  iconText: string;
  cardIconText: string;
}

const ACCENT_STYLES: Record<FeatureAccentColor, AccentStyle> = {
  orange: {
    eyebrowText: "text-[#E9500E]",
    panelBg: "bg-[#FDFAF7]",
    panelBorder: "border-[#F5E6DC]",
    iconBg: "bg-[#FFF3EB]",
    iconBorder: "border-[#FDE0CE]",
    iconText: "text-[#E9500E]",
    cardIconText: "text-[#E9500E]"
  },
  emerald: {
    eyebrowText: "text-emerald-700",
    panelBg: "bg-[#F7FDF9]",
    panelBorder: "border-emerald-100",
    iconBg: "bg-emerald-50",
    iconBorder: "border-emerald-200",
    iconText: "text-emerald-700",
    cardIconText: "text-emerald-600"
  },
  blue: {
    eyebrowText: "text-[#2563EB]",
    panelBg: "bg-[#F8FAFC]",
    panelBorder: "border-blue-100",
    iconBg: "bg-blue-50",
    iconBorder: "border-blue-200",
    iconText: "text-[#2563EB]",
    cardIconText: "text-[#2563EB]"
  },
  purple: {
    eyebrowText: "text-purple-700",
    panelBg: "bg-[#FAF8FE]",
    panelBorder: "border-purple-100",
    iconBg: "bg-purple-50",
    iconBorder: "border-purple-200",
    iconText: "text-purple-700",
    cardIconText: "text-purple-600"
  },
  amber: {
    eyebrowText: "text-amber-700",
    panelBg: "bg-[#FDFCF7]",
    panelBorder: "border-amber-100",
    iconBg: "bg-amber-50",
    iconBorder: "border-amber-200",
    iconText: "text-amber-700",
    cardIconText: "text-amber-600"
  },
  teal: {
    eyebrowText: "text-teal-700",
    panelBg: "bg-[#F6FCFA]",
    panelBorder: "border-teal-100",
    iconBg: "bg-teal-50",
    iconBorder: "border-teal-200",
    iconText: "text-teal-700",
    cardIconText: "text-teal-600"
  },
  indigo: {
    eyebrowText: "text-indigo-700",
    panelBg: "bg-[#F8F9FE]",
    panelBorder: "border-indigo-100",
    iconBg: "bg-indigo-50",
    iconBorder: "border-indigo-200",
    iconText: "text-indigo-700",
    cardIconText: "text-indigo-600"
  }
};

const FEATURE_CONFIG: Record<string, { icon: LucideIcon; accent: FeatureAccentColor }> = {
  "production-management": { icon: Factory, accent: "orange" },
  "inventory-management": { icon: Boxes, accent: "emerald" },
  "sales-and-billing": { icon: WalletCards, accent: "blue" },
  "customer-vendor-ledgers": { icon: HandCoins, accent: "purple" },
  "labour-management": { icon: UsersRound, accent: "amber" },
  "expense-management": { icon: ReceiptIndianRupee, accent: "teal" },
  "reports-dashboard": { icon: BarChart3, accent: "indigo" }
};

export const CAPABILITY_ICON_MAP: Record<string, LucideIcon> = {
  // Production
  "daily production entry": ClipboardCheck,
  "brick-size-wise quantity": Blocks,
  "recipe-based material consumption": ClipboardList,
  "material override with reason": SquarePen,
  "labour capture": HardHat,
  "damage tracking": TriangleAlert,
  "production history and cost snapshots": History,
  "production history and cost snapshot": History,

  // Inventory
  "material purchases": PackagePlus,
  "plant-level stock balance": Boxes,
  "material movement ledger": FileSpreadsheet,
  "stock adjustments with reason": SlidersHorizontal,
  "low-stock thresholds and alerts": BellRing,
  "opening stock support": FolderPlus,
  "vendor-linked purchases": Store,

  // Sales & Billing
  "brick-size-wise sales": Receipt,
  "gst and non-gst invoices": FileCheck,
  "partial and full payments": CreditCard,
  "customer collections": HandCoins,
  "customer outstanding": BadgePercent,
  "sales history": History,
  "cancellation and reversal-aware records": RotateCcw,

  // Customer & Vendor Ledgers
  "customer & vendor ledger": BookUser,
  "payment tracking": CreditCard,
  "outstanding reports": FileBarChart2,
  "opening balances": Wallet,
  "advance receipts and payments": Landmark,
  "advance settlement": CheckSquare,
  "account statements": FileText,

  // Labour Management
  "attendance tracking": CalendarCheck,
  "wage calculation": Calculator,
  "labour productivity reports": TrendingUp,
  "day-wise and custom-work modes": Clock,
  "labour categories": Tags,
  "daily and custom rates": IndianRupee,
  "work ledger": BookOpen,

  // Expense Management
  "expense tracking": Receipt,
  "cash in/out management": ArrowLeftRight,
  "expense reports": PieChart,
  "expense categories": FolderTree,
  "plant-level expenses": Building2,
  "cash/upi/bank/cheque methods": CreditCard,
  "cashier-linked payments": UserCheck,

  // Reports & Dashboard
  "production and stock summaries": BarChart3,
  "sales and expense reporting": TrendingUp,
  "customer and vendor dues": WalletCards,
  "labour and cashier reporting": Users,
  "today/mtd/ytd/custom periods": CalendarRange,
  "trend and plant comparison": GitCompare,
  "action center": Flame
};

export function getCapabilityIcon(label: string): LucideIcon {
  const normalized = label.trim().toLowerCase();
  if (CAPABILITY_ICON_MAP[normalized]) {
    return CAPABILITY_ICON_MAP[normalized];
  }
  for (const [key, icon] of Object.entries(CAPABILITY_ICON_MAP)) {
    if (normalized.includes(key) || key.includes(normalized)) {
      return icon;
    }
  }
  return Layers;
}

export interface FeatureDetailHeroProps {
  feature: PublicFeature;
}

export function FeatureDetailHero({ feature }: FeatureDetailHeroProps) {
  const config = FEATURE_CONFIG[feature.slug] ?? { icon: Boxes, accent: "orange" };
  const accent = ACCENT_STYLES[config.accent] ?? ACCENT_STYLES.orange;
  const FeatureIcon = config.icon;

  return (
    <section className="relative overflow-hidden bg-white pt-5 pb-10 sm:pt-7 sm:pb-12 lg:pt-8 lg:pb-14">
      <div className="relative mx-auto w-full max-w-[1240px] px-4 sm:px-6 lg:px-8">
        {/* Back Link with entrance motion */}
        <motion.div
          initial={{ opacity: 0, x: -8 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.3, ease: "easeOut" }}
          className="mb-4 sm:mb-6"
        >
          <Link
            href="/features"
            className="inline-flex items-center text-xs sm:text-sm font-semibold text-slate-600 transition-colors duration-150 hover:text-[#0F1B33]"
          >
            <ArrowLeft className="mr-1.5 h-3.5 w-3.5" />
            All features
          </Link>
        </motion.div>

        {/* 2-Column Hero Grid */}
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[46%_54%] lg:items-center lg:gap-10 xl:gap-12">
          {/* Left Column: Information, Actions, and Trust */}
          <div className="flex flex-col">
            <FeatureHeroContent feature={feature} accent={accent} />
            <FeatureHeroActions />
            <FeatureTrustRow />
          </div>

          {/* Right Column: Capability Panel */}
          <div className="w-full">
            <FeatureCapabilityPanel
              feature={feature}
              accent={accent}
              FeatureIcon={FeatureIcon}
            />
          </div>
        </div>
      </div>
    </section>
  );
}

interface FeatureHeroContentProps {
  feature: PublicFeature;
  accent: AccentStyle;
}

export function FeatureHeroContent({ feature, accent }: FeatureHeroContentProps) {
  return (
    <div className="flex flex-col">
      {/* Dynamic Eyebrow with motion */}
      <motion.p
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: "easeOut" }}
        className={`text-[11px] sm:text-xs font-bold uppercase tracking-[0.16em] ${accent.eyebrowText}`}
      >
        {feature.eyebrow}
      </motion.p>

      {/* Main Headline with motion */}
      <motion.h1
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.06, ease: "easeOut" }}
        className="mt-2.5 max-w-[510px] text-3xl font-extrabold leading-[1.12] tracking-[-0.035em] text-[#0F1B33] sm:text-4xl lg:text-[42px] xl:text-[46px]"
      >
        {feature.title}
      </motion.h1>

      {/* Description with motion */}
      <motion.p
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.12, ease: "easeOut" }}
        className="mt-3.5 max-w-[490px] text-sm leading-[1.6] text-slate-600 sm:text-base lg:text-[16.5px]"
      >
        {feature.description}
      </motion.p>
    </div>
  );
}

export function FeatureHeroActions() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.18, ease: "easeOut" }}
      className="mt-6 flex flex-col items-stretch gap-3 sm:mt-7 sm:flex-row sm:items-center sm:gap-3.5"
    >
      {/* Primary CTA */}
      <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
        <Link
          href="/pricing"
          className="inline-flex min-h-[48px] sm:min-h-[50px] w-full sm:w-auto items-center justify-center rounded-xl sm:rounded-2xl bg-[#E9500E] px-6 sm:px-7 text-sm sm:text-[15px] font-bold text-white shadow-[0_10px_24px_rgba(233,80,14,0.20)] transition-colors duration-150 hover:bg-[#D44508]"
        >
          View Plans &amp; Trials
          <ArrowRight className="ml-2 h-4 w-4" />
        </Link>
      </motion.div>

      {/* Secondary CTA */}
      <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
        <Link
          href="/book-demo"
          className="inline-flex min-h-[48px] sm:min-h-[50px] w-full sm:w-auto items-center justify-center rounded-xl sm:rounded-2xl border border-slate-200 bg-white px-6 sm:px-7 text-sm sm:text-[15px] font-bold text-[#0F1B33] shadow-sm transition-colors duration-150 hover:bg-slate-50 hover:border-slate-300"
        >
          <CalendarDays className="mr-2 h-4 w-4 text-slate-700" />
          Book a Free Demo
        </Link>
      </motion.div>
    </motion.div>
  );
}

export function FeatureTrustRow() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.24, ease: "easeOut" }}
      className="mt-6 flex flex-col gap-2.5 pt-1 sm:mt-7 sm:flex-row sm:items-center sm:gap-3.5 lg:gap-4 text-slate-600 text-xs sm:text-[12.5px] font-medium"
    >
      {/* Trust Point 1 */}
      <div className="flex items-center gap-2">
        <ShieldCheck className="h-4 w-4 flex-none text-[#059669]" />
        <span>Trusted by brick plants across India</span>
      </div>

      {/* Vertical Separator */}
      <div aria-hidden className="hidden sm:block h-3.5 w-[1px] bg-slate-200/80 flex-none" />

      {/* Trust Point 2 */}
      <div className="flex items-center gap-2">
        <CheckCircle2 className="h-4 w-4 flex-none text-[#6366F1]" />
        <span>Built for real plant operations</span>
      </div>

      {/* Vertical Separator */}
      <div aria-hidden className="hidden sm:block h-3.5 w-[1px] bg-slate-200/80 flex-none" />

      {/* Trust Point 3 */}
      <div className="flex items-center gap-2">
        <Lock className="h-4 w-4 flex-none text-[#0284C7]" />
        <span>Secure, role-based access</span>
      </div>
    </motion.div>
  );
}

interface FeatureCapabilityPanelProps {
  feature: PublicFeature;
  accent: AccentStyle;
  FeatureIcon: LucideIcon;
}

export function FeatureCapabilityPanel({ feature, accent, FeatureIcon }: FeatureCapabilityPanelProps) {
  const capabilities = feature.capabilities.slice(0, 6);

  return (
    <motion.div
      initial={{ opacity: 0, y: 18, scale: 0.99 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.45, delay: 0.1, ease: "easeOut" }}
      className={`relative w-full overflow-hidden rounded-2xl sm:rounded-[24px] border p-5 sm:p-5.5 lg:p-6 shadow-[0_16px_40px_-15px_rgba(15,27,51,0.04)] ${accent.panelBg} ${accent.panelBorder}`}
    >
      {/* Panel Header */}
      <div className="flex items-center gap-3.5 sm:gap-4">
        {/* Dynamic Feature Icon Container */}
        <motion.div
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.35, delay: 0.15 }}
          className={`flex h-11 w-11 sm:h-13 sm:w-13 flex-none items-center justify-center rounded-xl sm:rounded-2xl border ${accent.iconBg} ${accent.iconBorder} ${accent.iconText}`}
        >
          <FeatureIcon className="h-5.5 w-5.5 sm:h-6.5 sm:w-6.5 stroke-[1.8]" />
        </motion.div>

        {/* Header Text */}
        <div className="min-w-0 flex-1">
          <p className="text-[11px] sm:text-xs font-bold uppercase tracking-[0.14em] text-slate-600">
            Inside this workflow
          </p>
          <p className="mt-0.5 text-xs sm:text-[13.5px] font-medium text-slate-600 truncate">
            Key capabilities included in {feature.eyebrow}.
          </p>
        </div>
      </div>

      {/* Dynamic Capability Grid */}
      <div className="mt-3.5 sm:mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 sm:gap-2.5">
        {capabilities.map((item, index) => {
          const label = typeof item === "string" ? item : item.title;
          const CapIcon = getCapabilityIcon(label);
          return (
            <motion.div
              key={label}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 0.16 + index * 0.04, ease: "easeOut" }}
              whileHover={{ y: -2, transition: { duration: 0.15 } }}
              className="flex min-h-[52px] sm:min-h-[56px] items-center gap-2.5 rounded-xl sm:rounded-2xl border border-[#EDEAE3] bg-white p-2.5 sm:p-3 shadow-[0_1px_4px_rgba(15,27,51,0.02)] transition-shadow duration-150 hover:shadow-md cursor-default"
            >
              <div className={`flex-none ${accent.cardIconText}`}>
                <CapIcon className="h-4.5 w-4.5 stroke-[1.8]" />
              </div>
              <span className="text-xs sm:text-[13px] font-bold leading-snug text-[#0F1B33]">
                {label}
              </span>
            </motion.div>
          );
        })}
      </div>

      {/* Panel Footer Note */}
      <div className="mt-3.5 border-t border-[#F0E4DC] pt-3 flex items-start gap-2 text-[11px] sm:text-xs text-slate-500 leading-relaxed">
        <Info className="mt-0.5 h-3.5 w-3.5 sm:h-4 sm:w-4 flex-none text-slate-400" />
        <p>
          The complete capability list appears below.
          <br className="hidden sm:inline" /> Availability may also depend on plan configuration.
        </p>
      </div>
    </motion.div>
  );
}

export default FeatureDetailHero;


