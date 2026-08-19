import {
  Building2,
  CheckCircle2,
  FileClock,
  History,
  RotateCcw,
  ShieldCheck,
  UserRoundCheck,
} from "lucide-react";

const flow = [
  {
    step: "01",
    title: "Recorded transaction",
    text: "Important stock and financial movements are captured in structured records.",
    icon: FileClock,
    accent: "orange",
  },
  {
    step: "02",
    title: "History retained",
    text: "Transaction history remains available instead of relying on overwritten balances.",
    icon: History,
    accent: "orange",
  },
  {
    step: "03",
    title: "Controlled correction",
    text: "Supported posted flows are corrected through reversals instead of silent rewrites.",
    icon: RotateCcw,
    accent: "emerald",
  },
  {
    step: "04",
    title: "Traceable result",
    text: "The current position can be reviewed together with the history behind it.",
    icon: ShieldCheck,
    accent: "emerald",
  },
] as const;

const principles = [
  {
    title: "Transaction history",
    text: "Important stock and financial movements keep a reviewable transaction history.",
    proof: "History stays visible",
    icon: History,
    tone: "orange",
  },
  {
    title: "Plant-level context",
    text: "Operational records stay connected to the relevant plant and its working context.",
    proof: "Connected to the right plant",
    icon: Building2,
    tone: "emerald",
  },
  {
    title: "Role-aware access",
    text: "People work with the actions and records allowed for their responsibilities.",
    proof: "Access by responsibility",
    icon: UserRoundCheck,
    tone: "blue",
  },
  {
    title: "Safer corrections",
    text: "Supported posted transactions use controlled reversals rather than hidden balance edits.",
    proof: "No silent rewrite",
    icon: RotateCcw,
    tone: "amber",
  },
] as const;

const toneClasses = {
  orange: {
    icon: "border-orange-200 bg-orange-50 text-[#E9500E]",
    proof: "border-orange-100 bg-orange-50 text-orange-900",
  },
  emerald: {
    icon: "border-emerald-200 bg-emerald-50 text-emerald-700",
    proof: "border-emerald-100 bg-emerald-50 text-emerald-900",
  },
  blue: {
    icon: "border-blue-200 bg-blue-50 text-blue-700",
    proof: "border-blue-100 bg-blue-50 text-blue-900",
  },
  amber: {
    icon: "border-amber-200 bg-amber-50 text-amber-700",
    proof: "border-amber-100 bg-amber-50 text-amber-900",
  },
} as const;

export function RecordTrust() {
  return (
    <section className="relative overflow-hidden bg-[#FCFBF8] py-16 sm:py-20 lg:py-24" id="records-you-can-trust">
      <div aria-hidden className="absolute inset-0 bg-[radial-gradient(circle_at_12%_18%,rgba(233,80,14,0.06),transparent_28%),radial-gradient(circle_at_88%_78%,rgba(5,150,105,0.06),transparent_30%)]" />

      <div className="relative mx-auto w-full max-w-[1280px] px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-4xl text-center">
          <p className="text-sm font-bold uppercase tracking-[0.18em] text-[#E9500E]">Built for accountability</p>
          <h2 className="mt-4 text-4xl font-bold tracking-[-0.04em] text-[#0F1B33] sm:text-5xl lg:text-[56px] lg:leading-[1.02]">
            Records you can trust.
            <span className="block text-[#E9500E]">Know what changed.</span>
          </h2>
          <p className="mx-auto mt-5 max-w-3xl text-base leading-7 text-slate-600 sm:text-lg">
            BrickOps keeps important operational and financial movements connected to their history, plant context and responsible access.
          </p>
        </div>

        <div className="mt-10 rounded-[30px] bg-[#0D1930] p-5 shadow-[0_28px_80px_rgba(15,27,51,0.16)] sm:p-7 lg:mt-12 lg:p-8">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4 lg:gap-0">
            {flow.map((item, index) => {
              const Icon = item.icon;
              const emerald = item.accent === "emerald";
              return (
                <div key={item.step} className="relative px-1 text-center sm:px-3 lg:px-6">
                  {index < flow.length - 1 ? (
                    <div aria-hidden className="absolute left-[72%] top-9 hidden h-px w-[56%] bg-white/15 lg:block" />
                  ) : null}
                  <div className={`mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border ${emerald ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-300" : "border-orange-400/30 bg-orange-400/10 text-orange-300"}`}>
                    <Icon className="h-6 w-6" strokeWidth={1.8} />
                  </div>
                  <p className={`mt-4 text-xs font-bold tracking-[0.14em] ${emerald ? "text-emerald-300" : "text-orange-300"}`}>{item.step}</p>
                  <h3 className="mt-1 text-base font-bold text-white sm:text-lg">{item.title}</h3>
                  <p className="mx-auto mt-2 max-w-[230px] text-xs leading-5 text-slate-300 sm:text-sm sm:leading-6">{item.text}</p>
                </div>
              );
            })}
          </div>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {principles.map((item) => {
            const Icon = item.icon;
            const tone = toneClasses[item.tone];
            return (
              <article key={item.title} className="flex min-h-[250px] flex-col rounded-[26px] border border-slate-200 bg-white p-5 shadow-[0_18px_50px_rgba(15,23,42,0.05)] sm:p-6">
                <div className={`flex h-12 w-12 items-center justify-center rounded-2xl border ${tone.icon}`}>
                  <Icon className="h-5 w-5" strokeWidth={1.9} />
                </div>
                <h3 className="mt-5 text-xl font-bold tracking-[-0.02em] text-[#0F1B33]">{item.title}</h3>
                <p className="mt-3 text-sm leading-6 text-slate-600">{item.text}</p>
                <div className={`mt-auto flex items-center gap-2 rounded-2xl border px-3 py-3 text-xs font-semibold ${tone.proof}`}>
                  <CheckCircle2 className="h-4 w-4 flex-none" />
                  <span>{item.proof}</span>
                </div>
              </article>
            );
          })}
        </div>

        <div className="mt-6 rounded-[28px] bg-[#0D1930] px-5 py-5 text-white sm:px-7 lg:flex lg:items-center lg:justify-between lg:gap-8 lg:px-8">
          <div className="flex items-start gap-4">
            <div className="flex h-11 w-11 flex-none items-center justify-center rounded-2xl border border-emerald-400/30 bg-emerald-400/10 text-emerald-300">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-bold">Built for accountable operations</h3>
              <p className="mt-1 max-w-xl text-sm leading-6 text-slate-300">Structured records, controlled corrections and responsibility-aware access help keep the operating picture understandable.</p>
            </div>
          </div>
          <div className="mt-5 grid grid-cols-2 gap-2 lg:mt-0 lg:flex lg:flex-wrap lg:justify-end">
            {["Structured records", "Plant context", "Controlled reversals", "Role-aware access"].map((item) => (
              <span key={item} className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-center text-xs font-semibold text-slate-200">{item}</span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
