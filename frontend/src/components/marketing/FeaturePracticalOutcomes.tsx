"use client";

import { motion } from "framer-motion";
import {
  Activity,
  AlertCircle,
  ArrowLeftRight,
  BadgePercent,
  BarChart3,
  BellRing,
  Blocks,
  BookOpen,
  BookUser,
  Boxes,
  Building2,
  Calculator,
  CalendarCheck,
  CalendarRange,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  Clock,
  CreditCard,
  Factory,
  FileBarChart2,
  FileCheck,
  FileClock,
  FileSpreadsheet,
  FileText,
  Flame,
  FolderTree,
  GitCompare,
  HandCoins,
  HardHat,
  History,
  IndianRupee,
  Layers,
  PackageCheck,
  PackagePlus,
  PieChart,
  Receipt,
  ReceiptIndianRupee,
  RotateCcw,
  Scale,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  TrendingUp,
  UserCheck,
  Users,
  UsersRound,
  Wallet,
  WalletCards,
  type LucideIcon
} from "lucide-react";
import type { FeatureOutcomeItem, PublicFeature } from "@/modules/marketing/public-content";

const OUTCOME_ICON_MAP: Record<string, LucideIcon> = {
  // Common outcome keys
  output: BarChart3,
  visibility: BarChart3,
  materials: Boxes,
  consumption: Boxes,
  stock: ClipboardCheck,
  finished: ClipboardCheck,
  history: History,
  overrides: History,
  traceability: PackagePlus,
  plant: Building2,
  alerts: BellRing,
  dues: BadgePercent,
  outstanding: BadgePercent,
  invoice: FileCheck,
  payment: CreditCard,
  statement: FileText,
  opening: Wallet,
  advance: HandCoins,
  labour: UsersRound,
  wages: Calculator,
  ledger: FileSpreadsheet,
  expense: ReceiptIndianRupee,
  category: FolderTree,
  cashier: UserCheck,
  reports: PieChart,
  role: Users,
  comparison: GitCompare,

  // Exact title matching fallbacks
  "clearer daily output visibility": BarChart3,
  "connected material consumption": Boxes,
  "finished-stock updates from production": ClipboardCheck,
  "traceable overrides and production history": History,
  "less stock ambiguity": Boxes,
  "purchase-to-consumption traceability": PackagePlus,
  "plant-wise inventory visibility": Building2,
  "earlier low-stock attention": BellRing,
  "connected stock and sales records": PackageCheck,
  "faster customer due follow-up": BadgePercent,
  "clear invoice history": FileCheck,
  "consistent payment trail": CreditCard,
  "clearer receivables and payables": FileText,
  "traceable opening balances": Wallet,
  "advance handling without hidden adjustments": HandCoins,
  "better payment follow-up": Clock,
  "dedicated labour accountability": UsersRound,
  "clear work-to-payment history": CalendarCheck,
  "accurate outstanding visibility": WalletCards,
  "reversal-safe corrections": RotateCcw,
  "cleaner daily expense records": ReceiptIndianRupee,
  "category-wise visibility": FolderTree,
  "cashier accountability where used": UserCheck,
  "better management reporting": PieChart,
  "faster owner visibility": BarChart3,
  "role-aware financial and operational views": Users,
  "consistent period comparison": GitCompare,
  "less manual report consolidation": FileSpreadsheet
};

export function getOutcomeIcon(keyOrTitle: string): LucideIcon {
  const normalized = keyOrTitle.trim().toLowerCase();
  if (OUTCOME_ICON_MAP[normalized]) {
    return OUTCOME_ICON_MAP[normalized];
  }
  for (const [key, icon] of Object.entries(OUTCOME_ICON_MAP)) {
    if (normalized.includes(key) || key.includes(normalized)) {
      return icon;
    }
  }
  return Sparkles;
}

export interface FeaturePracticalOutcomesProps {
  feature?: PublicFeature;
  eyebrow?: string;
  heading?: string;
  description?: string;
  outcomes?: (FeatureOutcomeItem | string)[];
}

export function FeaturePracticalOutcomes({
  feature,
  eyebrow = "PRACTICAL OUTCOME",
  heading,
  description,
  outcomes
}: FeaturePracticalOutcomesProps) {
  const resolvedHeading =
    heading ??
    feature?.outcomesHeading ??
    "What this helps the factory team understand more clearly.";

  const resolvedDescription =
    description ??
    feature?.outcomesDescription ??
    "BrickOps turns daily production data into clear insights that help your team take better decisions, faster.";

  const resolvedOutcomes: (FeatureOutcomeItem | string)[] =
    outcomes ??
    feature?.outcomes ??
    feature?.benefits ??
    [];

  // Determine grid columns dynamically based on item count
  const getGridColsClass = (count: number) => {
    if (count <= 1) return "grid-cols-1";
    if (count <= 4) return "grid-cols-1 sm:grid-cols-2";
    return "grid-cols-1 sm:grid-cols-2 xl:grid-cols-3";
  };

  return (
    <section
      id="practical-outcomes"
      aria-labelledby="practical-outcomes-heading"
      className="py-10 sm:py-12 lg:py-14 overflow-hidden"
    >
      <div className="mx-auto w-full max-w-[1240px] px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[38%_1fr] xl:grid-cols-[40%_1fr] lg:gap-12 xl:gap-14 items-center">
          {/* Left Column Narrative */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.42, ease: "easeOut" }}
            className="flex flex-col items-start max-w-[450px]"
          >
            {/* Eyebrow */}
            <p className="text-xs sm:text-[13px] font-bold uppercase tracking-[0.16em] text-[#E9500E]">
              {eyebrow}
            </p>

            {/* Main Section Heading */}
            <h2
              id="practical-outcomes-heading"
              className="mt-2 text-2xl sm:text-3xl lg:text-[34px] xl:text-[38px] font-extrabold tracking-[-0.03em] text-[#0F1B33] leading-tight"
            >
              {resolvedHeading}
            </h2>

            {/* Subtle Orange Accent Line */}
            <div
              aria-hidden="true"
              className="mt-3.5 mb-3.5 h-[3px] w-9 sm:w-10 rounded-full bg-[#E9500E]"
            />

            {/* Supporting Copy */}
            <p className="text-xs sm:text-[14.5px] leading-relaxed text-slate-600">
              {resolvedDescription}
            </p>
          </motion.div>

          {/* Right Column Outcome Cards Grid */}
          <div className={`grid gap-3.5 sm:gap-4 ${getGridColsClass(resolvedOutcomes.length)}`}>
            {resolvedOutcomes.map((item, index) => {
              const title = typeof item === "string" ? item : item.title;
              const desc = typeof item === "string" ? "" : item.description;
              const iconKey = typeof item === "string" ? item : item.icon || item.title;
              const OutcomeIcon = getOutcomeIcon(iconKey);

              return (
                <motion.div
                  key={title}
                  initial={{ opacity: 0, y: 14, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{
                    duration: 0.35,
                    delay: Math.min(0.04 + index * 0.03, 0.3),
                    ease: "easeOut"
                  }}
                  whileHover={{ y: -2, transition: { duration: 0.16 } }}
                  whileTap={{ scale: 0.99 }}
                  className="group relative flex min-h-[145px] sm:min-h-[155px] flex-col justify-start rounded-xl sm:rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-[0_2px_8px_rgba(15,27,51,0.02)] transition-all duration-200 hover:border-slate-300 hover:shadow-[0_8px_20px_rgba(15,27,51,0.06)] cursor-default"
                >
                  {/* Icon Container */}
                  <div className="flex h-10 w-10 sm:h-11 sm:w-11 flex-none items-center justify-center rounded-lg sm:rounded-xl border border-orange-200/80 bg-[#FFF5ED] text-[#E9500E] transition-transform duration-200 group-hover:scale-105">
                    <OutcomeIcon className="h-5 w-5 stroke-[1.8]" aria-hidden="true" />
                  </div>

                  {/* Title */}
                  <h3 className="mt-3 sm:mt-3.5 text-[15px] sm:text-[16px] font-bold leading-snug tracking-[-0.015em] text-[#0F1B33]">
                    {title}
                  </h3>

                  {/* Description */}
                  {desc ? (
                    <p className="mt-1.5 text-xs sm:text-[13px] leading-relaxed text-slate-500">
                      {desc}
                    </p>
                  ) : null}
                </motion.div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

export default FeaturePracticalOutcomes;
