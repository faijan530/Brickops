import {
  ArrowRight,
  Boxes,
  Check,
  CircleDollarSign,
  Factory,
  FileSpreadsheet,
  FileText,
  MessageCircle,
  NotebookTabs,
  PackageCheck,
  UserRound,
  X
} from "lucide-react";

const scatteredSources = [
  {
    title: "Registers",
    description: "Production and stock entries in physical books.",
    icon: NotebookTabs,
    tone: "bg-orange-50 text-orange-700 ring-orange-100"
  },
  {
    title: "Excel",
    description: "Separate sheets and versions maintained manually.",
    icon: FileSpreadsheet,
    tone: "bg-emerald-50 text-emerald-700 ring-emerald-100"
  },
  {
    title: "WhatsApp",
    description: "Updates stay inside chats and are hard to reconcile.",
    icon: MessageCircle,
    tone: "bg-green-50 text-green-700 ring-green-100"
  },
  {
    title: "Paper notes",
    description: "Payments, dues and calculations kept separately.",
    icon: FileText,
    tone: "bg-slate-100 text-slate-700 ring-slate-200"
  }
] as const;

const connectedFlow = [
  {
    title: "Production",
    description: "Today's recorded output.",
    icon: Factory
  },
  {
    title: "Raw Materials",
    description: "Purchases and consumption.",
    icon: Boxes
  },
  {
    title: "Finished Stock",
    description: "Current recorded stock.",
    icon: PackageCheck
  },
  {
    title: "Sales / Payments",
    description: "Sales, collections and dues.",
    icon: CircleDollarSign
  },
  {
    title: "One Operating Picture",
    description: "Connected records. Clearer decisions.",
    icon: Check
  }
] as const;

const ownerQuestions = [
  {
    title: "Aaj kitna production hua?",
    description: "See today's recorded production.",
    icon: Factory
  },
  {
    title: "Kitna finished stock hai?",
    description: "Know the current recorded stock position.",
    icon: PackageCheck
  },
  {
    title: "Customers se kitna lena hai?",
    description: "Review customer outstanding and collections.",
    icon: UserRound
  },
  {
    title: "Vendors ko kitna dena hai?",
    description: "Review vendor outstanding and payments.",
    icon: CircleDollarSign
  }
] as const;

export function PlantProblemSolution() {
  return (
    <section className="relative overflow-hidden border-b border-slate-200 bg-white py-16 sm:py-20 lg:py-24">
      <div
        aria-hidden
        className="absolute inset-0 opacity-40 [background-image:linear-gradient(rgba(15,27,51,0.025)_1px,transparent_1px),linear-gradient(90deg,rgba(15,27,51,0.025)_1px,transparent_1px)] [background-size:38px_38px] [mask-image:linear-gradient(to_bottom,black,transparent_88%)]"
      />

      <div className="relative mx-auto w-full max-w-[1360px] px-4 sm:px-6 lg:px-8">
        <header className="mx-auto max-w-4xl text-center">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#D9470A] sm:text-sm">
            Why fly-ash brick plants need BrickOps
          </p>
          <h2 className="mt-3 text-3xl font-bold tracking-[-0.04em] text-[#0F1B33] sm:text-4xl lg:text-[50px] lg:leading-[1.06]">
            Your plant is working. <span className="block">But the information is <span className="text-[#E9500E]">everywhere.</span></span>
          </h2>
          <p className="mx-auto mt-5 max-w-3xl text-base leading-7 text-slate-600 sm:text-lg sm:leading-8">
            Production, stock, dues and expenses often sit across registers, Excel, WhatsApp and paper notes — making it difficult for the owner to know the actual position.
          </p>
        </header>

        <div className="relative mt-10 grid gap-5 lg:grid-cols-[0.9fr_1.35fr] lg:items-stretch lg:gap-6">
          <article className="relative overflow-hidden rounded-[30px] border border-orange-100 bg-[linear-gradient(145deg,#fffaf7_0%,#fff7ed_48%,#ffffff_100%)] p-5 shadow-[0_20px_55px_rgba(15,23,42,0.05)] sm:p-6 lg:h-full lg:p-7">
            <div className="text-center">
              <div className="inline-flex items-center gap-2 rounded-full bg-orange-50 px-3 py-1.5 text-sm font-bold text-orange-700 ring-1 ring-orange-100">
                <X className="h-4 w-4" /> Without BrickOps
              </div>
              <p className="mt-3 text-sm font-medium text-slate-600">Scattered records. Manual checking. Slow answers.</p>
            </div>

            <div className="relative mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
              {scatteredSources.map(({ title, description, icon: Icon, tone }) => (
                <div key={title} className="relative rounded-2xl border border-slate-200 bg-white px-3 py-4 text-center shadow-sm">
                  <span className={`mx-auto flex h-11 w-11 items-center justify-center rounded-full ring-1 ${tone}`}>
                    <Icon className="h-5 w-5" />
                  </span>
                  <h3 className="mt-3 text-sm font-bold text-[#0F1B33]">{title}</h3>
                  <p className="mt-1 hidden text-xs leading-5 text-slate-500 sm:block lg:hidden xl:block">{description}</p>
                </div>
              ))}
            </div>

            <div aria-hidden className="mx-auto mt-3 h-8 w-px border-l border-dashed border-orange-300" />

            <div className="mx-auto max-w-[310px] rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_12px_30px_rgba(15,23,42,0.06)]">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 flex-none items-center justify-center rounded-full bg-slate-100 text-[#0F1B33] ring-1 ring-slate-200">
                  <UserRound className="h-5 w-5" />
                </span>
                <div>
                  <p className="font-bold text-[#0F1B33]">Plant Owner</p>
                  <p className="text-xs leading-5 text-slate-500">Trying to piece everything together</p>
                </div>
              </div>
            </div>

            <div aria-hidden className="mx-auto h-7 w-px border-l border-dashed border-orange-400" />

            <div className="mx-auto flex max-w-[310px] items-center justify-center gap-2 rounded-2xl border border-orange-300 bg-white px-4 py-3 text-center font-bold text-[#E9500E] shadow-sm">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-orange-50 text-sm">?</span>
              “Actual position kya hai?”
            </div>
          </article>

          <article className="relative overflow-hidden rounded-[30px] border border-emerald-100 bg-[linear-gradient(145deg,#fbfffd_0%,#f0fdf4_50%,#ffffff_100%)] p-5 shadow-[0_20px_55px_rgba(15,23,42,0.05)] sm:p-6 lg:flex lg:h-full lg:flex-col lg:p-7">
            <div className="text-center">
              <div className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1.5 text-sm font-bold text-emerald-700 ring-1 ring-emerald-100">
                <Check className="h-4 w-4" /> With BrickOps
              </div>
              <p className="mt-3 text-sm font-medium text-slate-600">Recorded operations connected into one operating picture.</p>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-3 lg:mt-7 lg:grid-cols-5 lg:gap-2 xl:gap-3">
              {connectedFlow.map(({ title, description, icon: Icon }, index) => {
                const isLast = index === connectedFlow.length - 1;
                return (
                  <div key={title} className={`relative ${isLast ? "col-span-2 lg:col-span-1" : ""}`}>
                    {isLast ? (
                      <span aria-hidden className="absolute -top-[22px] left-1/2 z-10 flex h-7 w-7 -translate-x-1/2 items-center justify-center rounded-full border border-emerald-100 bg-white text-emerald-600 shadow-sm lg:hidden">
                        <ArrowRight className="h-4 w-4 rotate-90" />
                      </span>
                    ) : null}
                    <div className={`h-full rounded-2xl border px-3 py-4 text-center sm:p-4 ${isLast ? "border-emerald-300 bg-emerald-50 shadow-[0_12px_35px_rgba(5,150,105,0.12)] ring-1 ring-emerald-100" : "border-slate-200 bg-white shadow-sm"}`}>
                      <span className={`mx-auto flex h-11 w-11 items-center justify-center rounded-full sm:h-12 sm:w-12 ${isLast ? "bg-emerald-600 text-white" : "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100"}`}>
                        <Icon className="h-5 w-5" />
                      </span>
                      <h3 className="mt-3 text-[13px] font-bold leading-5 text-[#0F1B33] sm:text-sm">{title}</h3>
                      <p className="mt-1.5 text-[11px] leading-[18px] text-slate-500 sm:mt-2 sm:text-xs sm:leading-5">{description}</p>
                    </div>
                    {!isLast ? (
                      <span aria-hidden className="absolute -right-[17px] top-1/2 z-10 hidden h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full border border-emerald-100 bg-white text-emerald-600 shadow-sm lg:flex">
                        <ArrowRight className="h-4 w-4" />
                      </span>
                    ) : null}
                  </div>
                );
              })}
            </div>

            <div className="mt-4 flex items-center justify-center gap-2 rounded-2xl border border-emerald-100 bg-white/80 px-4 py-3 text-center text-sm font-semibold text-slate-700 lg:mt-auto">
              <span className="flex h-7 w-7 flex-none items-center justify-center rounded-full bg-emerald-600 text-white"><Check className="h-4 w-4" /></span>
              <span>One connected operating view. <span className="hidden sm:inline">Clearer decisions from recorded plant data.</span><span className="sm:hidden">Clearer decisions.</span></span>
            </div>
          </article>

          <div aria-hidden className="absolute left-[40%] top-1/2 z-20 hidden h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-slate-200 bg-white text-[#0F1B33] shadow-[0_10px_30px_rgba(15,23,42,0.12)] lg:flex">
            <ArrowRight className="h-5 w-5" />
          </div>
        </div>

        <div className="mt-10 text-center sm:mt-12">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#D9470A] sm:text-sm">Questions owners ask every day</p>
          <h2 className="mt-2 text-2xl font-bold tracking-[-0.03em] text-[#0F1B33] sm:text-3xl">Get the answers without joining five different records.</h2>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 sm:mt-6 lg:grid-cols-4">
          {ownerQuestions.map(({ title, description, icon: Icon }, index) => (
            <article key={title} className="group rounded-[20px] border border-slate-200 bg-white p-3 shadow-[0_12px_32px_rgba(15,23,42,0.04)] transition hover:-translate-y-0.5 hover:border-orange-200 hover:shadow-[0_18px_40px_rgba(15,23,42,0.08)] sm:rounded-[22px] sm:p-5">
              <div className="flex items-start justify-between gap-2 sm:gap-4">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-orange-50 text-orange-700 ring-1 ring-orange-100 sm:h-11 sm:w-11">
                  <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
                </span>
                <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#E9500E] px-1 text-[9px] font-bold text-white sm:h-6 sm:min-w-6 sm:px-1.5 sm:text-[10px]">0{index + 1}</span>
              </div>
              <h3 className="mt-3 text-sm font-bold leading-5 tracking-tight text-[#0F1B33] sm:mt-4 sm:text-lg">{title}</h3>
              <p className="mt-2 hidden text-sm leading-6 text-slate-600 sm:block">{description}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
