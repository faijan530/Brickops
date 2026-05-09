import { OnboardingStatus } from "@/types/api";

type SetupProgressProps = {
  onboarding: OnboardingStatus | null;
  hasRole: boolean;
  hasTenant: boolean;
};

export function SetupProgress({ onboarding, hasRole, hasTenant }: SetupProgressProps) {
  const items = [
    { label: "Tenant Created", detail: "Your organization is created", done: hasTenant },
    { label: "Plant Configured", detail: "Primary plant is configured", done: Boolean(onboarding?.plantSetupCompleted) },
    { label: "Roles Created", detail: "User roles are ready", done: hasRole },
    { label: "Inventory Setup", detail: "Add items, units and categories", done: Boolean(onboarding?.masterSetupCompleted) },
    { label: "Billing Setup", detail: "Configure tax, series and ledgers", done: Boolean(onboarding?.completed) }
  ];

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4">
      <h3 className="mb-3 text-xl font-semibold text-[#0F172A]">Factory Setup Progress</h3>
      <ul className="space-y-2">
        {items.map((item) => (
          <li key={item.label} className="flex items-center justify-between rounded-xl border border-slate-100 px-3 py-2">
            <div>
              <p className="text-sm font-medium text-slate-800">{item.label}</p>
              <p className="text-xs text-slate-500">{item.detail}</p>
            </div>
            <span className={`inline-block h-3.5 w-3.5 rounded-full ${item.done ? "bg-emerald-500" : "bg-slate-300"}`} />
          </li>
        ))}
      </ul>
    </section>
  );
}
