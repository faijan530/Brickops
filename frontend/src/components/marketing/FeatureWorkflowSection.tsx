"use client";

import { motion } from "framer-motion";
import {
  Activity,
  AlertCircle,
  Archive,
  ArrowDown,
  ArrowLeftRight,
  ArrowRight,
  BadgePercent,
  BarChart3,
  Blocks,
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
  Clock,
  CreditCard,
  Factory,
  FileBarChart2,
  FileCheck,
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
  RefreshCw,
  Scale,
  Settings2,
  ShieldCheck,
  SlidersHorizontal,
  Tags,
  TrendingUp,
  Truck,
  UserCheck,
  UserPlus,
  Users,
  UsersRound,
  Wallet,
  WalletCards,
  type LucideIcon
} from "lucide-react";
import type { FeatureWorkflowStep, PublicFeature } from "@/modules/marketing/public-content";

const WORKFLOW_ICON_MAP: Record<string, LucideIcon> = {
  // Production Management Icons
  plant: Factory,
  factory: Factory,
  "choose plant and production date": Factory,
  recipe: Blocks,
  "select brick size and recipe": Blocks,
  quantity: ClipboardList,
  "record produced quantity": ClipboardList,
  calculator: Calculator,
  "review calculated material use": Calculator,
  stock: PackageCheck,
  "save production and update stock history": PackageCheck,

  // Inventory Management Icons
  settings: Settings2,
  "configure materials and units": Settings2,
  purchase: PackagePlus,
  "record purchase or opening stock": PackagePlus,
  consume: RefreshCw,
  "production consumes configured materials": RefreshCw,
  adjust: SlidersHorizontal,
  "use controlled adjustments when required": SlidersHorizontal,
  ledger: FileSpreadsheet,
  "review current balance and movement history": FileSpreadsheet,

  // Sales & Billing Icons
  customer: UserCheck,
  "choose customer and plant": UserCheck,
  rate: Receipt,
  "add brick quantities and rates": Receipt,
  payment: CreditCard,
  "record payment status": CreditCard,
  invoice: FileCheck,
  "create sale and invoice": FileCheck,
  outstanding: BadgePercent,
  "track remaining outstanding in the customer account": BadgePercent,

  // Customer & Vendor Ledgers Icons
  account: BookUser,
  "create customer or vendor account": BookUser,
  opening: Wallet,
  "record opening position when required": Wallet,
  transaction: ArrowLeftRight,
  "sales or purchases update the account": ArrowLeftRight,
  advance: HandCoins,
  "record payments or advances": HandCoins,
  statement: FileText,
  "review current balance and full history": FileText,

  // Labour Management Icons
  "labour-group": UsersRound,
  "add labour account and category": UsersRound,
  attendance: CalendarCheck,
  "record day-wise or custom work": CalendarCheck,
  wages: Calculator,
  "outstanding updates from work": Calculator,
  payout: WalletCards,
  "record payment through the labour flow": WalletCards,
  "review ledger and remaining balance": BookOpen,

  // Expenses & Cashier Icons
  category: FolderTree,
  "choose plant and category": FolderTree,
  amount: ReceiptIndianRupee,
  "enter amount and date": ReceiptIndianRupee,
  cashier: UserCheck,
  "record payment method/cashier": UserCheck,
  save: CheckCircle2,
  "save expense": CheckCircle2,
  reports: PieChart,
  "review totals and history": PieChart,

  // Reports & Dashboard Icons
  period: CalendarRange,
  "select reporting period": CalendarRange,
  "plant-filter": Building2,
  "select an authorized plant or tenant-wide view": Building2,
  trends: BarChart3,
  "review summary cards and trends": BarChart3,
  report: FileBarChart2,
  "open the relevant report": FileBarChart2,
  action: Flame,
  "drill into items that need action": Flame
};

export function getWorkflowStepIcon(titleOrIconKey: string): LucideIcon {
  const normalized = titleOrIconKey.trim().toLowerCase();
  if (WORKFLOW_ICON_MAP[normalized]) {
    return WORKFLOW_ICON_MAP[normalized];
  }
  for (const [key, icon] of Object.entries(WORKFLOW_ICON_MAP)) {
    if (normalized.includes(key) || key.includes(normalized)) {
      return icon;
    }
  }
  return Blocks;
}

export interface FeatureWorkflowSectionProps {
  feature?: PublicFeature;
  title?: string;
  eyebrow?: string;
  description?: string;
  steps?: (FeatureWorkflowStep | string)[];
  note?: string;
  accent?: string;
}

export function FeatureWorkflowSection({
  feature,
  title = "How the workflow fits together.",
  eyebrow = "SIMPLE WORKFLOW",
  description,
  steps,
  note
}: FeatureWorkflowSectionProps) {
  const resolvedSteps = steps ?? feature?.workflow ?? [];
  const resolvedDescription =
    description ??
    feature?.workflowDescription ??
    "A connected process from production entry to stock update — built for accuracy, visibility and control.";
  const resolvedNote =
    note ??
    feature?.workflowNote ??
    "Each step is linked, so every change stays accurate across your entire brick plant.";

  return (
    <section
      id="workflow-section"
      aria-labelledby="workflow-heading"
      className="relative overflow-hidden bg-[#FAF9F6] py-10 sm:py-12 lg:py-14 border-t border-slate-200/80"
    >
      <div className="mx-auto w-full max-w-[1240px] px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: "easeOut" }}
          className="max-w-[580px] lg:max-w-[640px]"
        >
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#E9500E]">
            {eyebrow}
          </p>
          <h2
            id="workflow-heading"
            className="mt-2 text-2xl sm:text-3xl lg:text-[34px] font-extrabold tracking-[-0.03em] text-[#0F1B33] leading-tight"
          >
            {title.endsWith(".") ? (
              <>{title.slice(0, -1)}<span className="text-[#E9500E]">.</span></>
            ) : (
              title
            )}
          </h2>
          <p className="mt-2 sm:mt-2.5 max-w-[560px] text-xs sm:text-[14px] leading-relaxed text-slate-600">
            {resolvedDescription}
          </p>
        </motion.div>

        {/* Workflow Steps Layout */}
        <div className="mt-7 sm:mt-9 lg:mt-10">
          {/* Desktop & Large Screen Horizontal Connected Layout */}
          <div className="hidden lg:flex lg:items-stretch lg:justify-between">
            {resolvedSteps.map((step, index) => {
              const stepTitle = typeof step === "string" ? step : step.title;
              const stepDesc = typeof step === "string" ? "" : step.description;
              const stepIconKey = typeof step === "string" ? step : step.icon || step.title;
              const StepIcon = getWorkflowStepIcon(stepIconKey);
              const formattedIndex = String(index + 1).padStart(2, "0");
              const isLast = index === resolvedSteps.length - 1;

              return (
                <div key={stepTitle} className="flex items-stretch flex-1 min-w-0">
                  {/* Step Card */}
                  <motion.div
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.35,
                      delay: 0.06 + index * 0.04,
                      ease: "easeOut"
                    }}
                    whileHover={{ y: -2, transition: { duration: 0.15 } }}
                    className="relative flex flex-col justify-start flex-1 rounded-2xl border border-slate-200/90 bg-white p-3.5 sm:p-4 pt-5.5 sm:pt-6 shadow-[0_2px_8px_rgba(15,27,51,0.02)] transition-all duration-200 hover:border-orange-200/90 hover:shadow-[0_6px_18px_rgba(233,80,14,0.06)] min-h-[220px] sm:min-h-[235px]"
                  >
                    {/* Floating Number Badge centered over top edge */}
                    <div
                      aria-hidden="true"
                      className="absolute -top-3 left-1/2 -translate-x-1/2 flex h-6 w-8 sm:h-6.5 sm:w-9 items-center justify-center rounded-full border border-orange-200/90 bg-white text-[11px] sm:text-xs font-bold text-[#E9500E] shadow-sm select-none z-10"
                    >
                      {formattedIndex}
                    </div>

                    {/* Step Icon Wrapper */}
                    <div className="flex h-9 w-9 sm:h-10 sm:w-10 flex-none items-center justify-center rounded-xl border border-orange-200/80 bg-orange-50/80 text-[#E9500E] mb-2.5 sm:mb-3">
                      <StepIcon className="h-4.5 w-4.5 sm:h-5 sm:w-5 stroke-[1.8]" aria-hidden="true" />
                    </div>

                    {/* Step Title */}
                    <h3 className="text-[13.5px] sm:text-[14.5px] font-bold leading-snug tracking-[-0.015em] text-[#0F1B33]">
                      {stepTitle}
                    </h3>

                    {/* Step Description */}
                    {stepDesc ? (
                      <p className="mt-1.5 text-[11px] sm:text-[12.5px] leading-relaxed text-slate-500">
                        {stepDesc}
                      </p>
                    ) : null}
                  </motion.div>

                  {/* Horizontal Process Connector between steps */}
                  {!isLast ? (
                    <div
                      aria-hidden="true"
                      className="flex items-center justify-center flex-none w-7 sm:w-8 lg:w-9 xl:w-11 px-0.5 self-start mt-[42px] -translate-y-1/2"
                    >
                      <div className="relative flex items-center justify-center w-full">
                        {/* Connecting Line with Dots on ends */}
                        <div className="absolute inset-x-0 h-[1.5px] bg-[#FDBA74]" />
                        <div className="absolute -left-0.5 h-1.5 w-1.5 rounded-full bg-[#E9500E]" />
                        <div className="absolute -right-0.5 h-1.5 w-1.5 rounded-full bg-[#E9500E]" />

                        {/* Circular Arrow Badge */}
                        <div className="relative z-10 flex h-6 w-6 items-center justify-center rounded-full border border-orange-200/90 bg-white text-[#E9500E] shadow-sm">
                          <ArrowRight className="h-3 w-3 stroke-[2.5]" />
                        </div>
                      </div>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>

          {/* Tablet 2/3-column Grid Flow (sm to lg) */}
          <div className="hidden sm:grid sm:grid-cols-2 md:grid-cols-3 lg:hidden gap-3.5">
            {resolvedSteps.map((step, index) => {
              const stepTitle = typeof step === "string" ? step : step.title;
              const stepDesc = typeof step === "string" ? "" : step.description;
              const stepIconKey = typeof step === "string" ? step : step.icon || step.title;
              const StepIcon = getWorkflowStepIcon(stepIconKey);
              const formattedIndex = String(index + 1).padStart(2, "0");

              return (
                <motion.div
                  key={stepTitle}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.35,
                    delay: 0.05 + index * 0.03,
                    ease: "easeOut"
                  }}
                  className="relative rounded-2xl border border-slate-200/90 bg-white p-4 pt-5.5 shadow-[0_2px_8px_rgba(15,27,51,0.02)] min-h-[170px] flex flex-col justify-start"
                >
                  {/* Floating Number Badge */}
                  <div
                    aria-hidden="true"
                    className="absolute -top-3 left-4 flex h-6 w-8 items-center justify-center rounded-full border border-orange-200/90 bg-white text-[11px] font-bold text-[#E9500E] shadow-sm select-none z-10"
                  >
                    {formattedIndex}
                  </div>

                  {/* Step Icon Wrapper */}
                  <div className="flex h-9 w-9 flex-none items-center justify-center rounded-xl border border-orange-200/80 bg-orange-50/80 text-[#E9500E] mb-2.5">
                    <StepIcon className="h-4.5 w-4.5 stroke-[1.8]" aria-hidden="true" />
                  </div>

                  {/* Step Title */}
                  <h3 className="text-[13.5px] font-bold leading-snug tracking-[-0.015em] text-[#0F1B33]">
                    {stepTitle}
                  </h3>

                  {/* Step Description */}
                  {stepDesc ? (
                    <p className="mt-1 text-[11.5px] leading-relaxed text-slate-500">
                      {stepDesc}
                    </p>
                  ) : null}
                </motion.div>
              );
            })}
          </div>

          {/* Mobile Vertical Sequential Flow (< sm) */}
          <div className="flex flex-col sm:hidden">
            {resolvedSteps.map((step, index) => {
              const stepTitle = typeof step === "string" ? step : step.title;
              const stepDesc = typeof step === "string" ? "" : step.description;
              const stepIconKey = typeof step === "string" ? step : step.icon || step.title;
              const StepIcon = getWorkflowStepIcon(stepIconKey);
              const formattedIndex = String(index + 1).padStart(2, "0");
              const isLast = index === resolvedSteps.length - 1;

              return (
                <div key={stepTitle} className="flex flex-col items-center w-full">
                  {/* Step Card */}
                  <motion.div
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.35,
                      delay: 0.04 + index * 0.03,
                      ease: "easeOut"
                    }}
                    className="relative w-full rounded-2xl border border-slate-200/90 bg-white p-4 pt-5 shadow-[0_2px_8px_rgba(15,27,51,0.02)]"
                  >
                    {/* Floating Number Badge */}
                    <div
                      aria-hidden="true"
                      className="absolute -top-3 left-4 flex h-6 w-8 items-center justify-center rounded-full border border-orange-200/90 bg-white text-[11px] font-bold text-[#E9500E] shadow-sm select-none z-10"
                    >
                      {formattedIndex}
                    </div>

                    {/* Step Icon Wrapper */}
                    <div className="flex h-9 w-9 flex-none items-center justify-center rounded-xl border border-orange-200/80 bg-orange-50/80 text-[#E9500E] mb-2.5">
                      <StepIcon className="h-4.5 w-4.5 stroke-[1.8]" aria-hidden="true" />
                    </div>

                    {/* Step Title */}
                    <h3 className="text-[13.5px] font-bold leading-snug tracking-[-0.015em] text-[#0F1B33]">
                      {stepTitle}
                    </h3>

                    {/* Step Description */}
                    {stepDesc ? (
                      <p className="mt-1 text-[11.5px] leading-relaxed text-slate-500">
                        {stepDesc}
                      </p>
                    ) : null}
                  </motion.div>

                  {/* Vertical Connector between steps */}
                  {!isLast ? (
                    <div
                      aria-hidden="true"
                      className="flex flex-col items-center justify-center py-1.5 my-0.5"
                    >
                      <div className="h-1 w-1 rounded-full bg-[#E9500E]" />
                      <div className="w-[1.5px] h-2 bg-orange-300" />
                      <div className="flex h-5 w-5 items-center justify-center rounded-full border border-orange-200/90 bg-white text-[#E9500E] shadow-sm my-0.5">
                        <ArrowDown className="h-2.5 w-2.5 stroke-[2.5]" />
                      </div>
                      <div className="w-[1.5px] h-2 bg-orange-300" />
                      <div className="h-1 w-1 rounded-full bg-[#E9500E]" />
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>

        {/* Bottom Supporting / Trust Note */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.22, ease: "easeOut" }}
          className="mt-7 sm:mt-9 flex items-center justify-center gap-2.5 sm:gap-3 text-center px-2"
        >
          {/* Left Decorative Dots */}
          <div
            aria-hidden="true"
            className="hidden sm:flex items-center gap-1 opacity-35 text-orange-400"
          >
            <span className="h-0.5 w-0.5 rounded-full bg-current" />
            <span className="h-0.5 w-0.5 rounded-full bg-current" />
            <span className="h-0.5 w-0.5 rounded-full bg-current" />
            <span className="h-0.5 w-0.5 rounded-full bg-current" />
          </div>

          {/* Shield Check Badge & Text */}
          <div className="flex items-center gap-2 text-slate-600 text-xs sm:text-[13px] font-medium">
            <div className="flex h-6 w-6 sm:h-6.5 sm:w-6.5 flex-none items-center justify-center rounded-full border border-orange-200/90 bg-orange-50/90 text-[#E9500E] shadow-sm">
              <ShieldCheck className="h-3.5 w-3.5 sm:h-4 sm:w-4 stroke-[2.2]" aria-hidden="true" />
            </div>
            <span>{resolvedNote}</span>
          </div>

          {/* Right Decorative Dots */}
          <div
            aria-hidden="true"
            className="hidden sm:flex items-center gap-1 opacity-35 text-orange-400"
          >
            <span className="h-0.5 w-0.5 rounded-full bg-current" />
            <span className="h-0.5 w-0.5 rounded-full bg-current" />
            <span className="h-0.5 w-0.5 rounded-full bg-current" />
            <span className="h-0.5 w-0.5 rounded-full bg-current" />
          </div>
        </motion.div>
      </div>
    </section>
  );
}

export default FeatureWorkflowSection;
