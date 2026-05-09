import { OnboardingStatus, PlantDto } from "@/types/api";

type WelcomeBannerProps = {
  plant: PlantDto | null;
  roleName: string;
  onboarding: OnboardingStatus | null;
};

export function WelcomeBanner({ plant, roleName, onboarding }: WelcomeBannerProps) {
  const tenantReady = Boolean(onboarding);
  const plantReady = Boolean(onboarding?.plantSetupCompleted);
  const roleReady = Boolean(roleName);

  return (
    <section className="rounded-2xl border border-orange-100 bg-gradient-to-r from-orange-50 via-white to-amber-50 p-5 sm:p-6">
      <div className="grid gap-5 lg:grid-cols-[1.2fr_0.8fr]">
        <div>
          <p className="text-sm font-semibold text-[#C2410C]">Welcome to BrickOpsTM</p>
          <h2 className="mt-1 text-3xl font-semibold tracking-tight text-[#0F172A] sm:text-4xl">Your workspace is ready</h2>
          <p className="mt-2 text-slate-700">Start managing production, inventory, dispatch and billing operations from your digital workspace.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <span className="rounded-xl bg-white px-3 py-2 text-sm font-medium text-slate-700">Active Plant: {plant?.name ?? "Not selected"}</span>
            <span className="rounded-xl bg-white px-3 py-2 text-sm font-medium text-slate-700">Your Role: {roleName}</span>
          </div>
        </div>

        <div className="rounded-2xl border border-white/70 bg-white/80 p-4">
          <ul className="space-y-2 text-sm text-slate-700">
            <li className="flex items-center gap-2">{statusDot(tenantReady)} Tenant configured</li>
            <li className="flex items-center gap-2">{statusDot(plantReady)} Plant active</li>
            <li className="flex items-center gap-2">{statusDot(roleReady)} Roles initialized</li>
          </ul>
          <p className="mt-3 border-t border-slate-200 pt-3 text-sm font-medium text-emerald-700">
            {onboarding?.completed ? "Factory setup is complete." : "Continue setup to unlock all modules."}
          </p>
        </div>
      </div>
    </section>
  );
}

function statusDot(done: boolean) {
  return <span className={`inline-block h-2.5 w-2.5 rounded-full ${done ? "bg-emerald-500" : "bg-slate-300"}`} />;
}
