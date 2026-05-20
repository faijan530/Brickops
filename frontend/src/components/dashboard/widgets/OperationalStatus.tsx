import { OnboardingStatus, PlantDto } from "@/types/api";
import { StatusCard } from "../cards/StatusCard";

type OperationalStatusProps = {
  plant: PlantDto | null;
  roleName: string;
  onboarding: OnboardingStatus | null;
};

export function OperationalStatus({ plant, roleName, onboarding }: OperationalStatusProps) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4">
      <h3 className="mb-3 text-xl font-semibold text-[#0F172A]">Operational Status</h3>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        <StatusCard
          title="Plant Status"
          value={plant ? "Active" : "Pending"}
          note={plant ? "Workspace operational" : "Create a plant to continue"}
          icon={<span className="text-xs font-semibold">PL</span>}
          tone="green"
        />
        <StatusCard
          title="Active Role"
          value={roleName}
          note="Permission-based access"
          icon={<span className="text-xs font-semibold">RL</span>}
          tone="blue"
        />
        <StatusCard
          title="Inventory Module"
          value={onboarding?.masterSetupCompleted ? "Configured" : "Not Setup"}
          note={onboarding?.masterSetupCompleted ? "Master data available" : "Setup required to use inventory"}
          icon={<span className="text-xs font-semibold">IV</span>}
          tone="purple"
        />
        <StatusCard
          title="Sales Workflow"
          value={onboarding?.completed ? "Ready" : "Not Setup"}
          note={onboarding?.completed ? "Core setup completed" : "Setup required to use sales module"}
          icon={<span className="text-xs font-semibold">DP</span>}
          tone="orange"
        />
      </div>
    </section>
  );
}


