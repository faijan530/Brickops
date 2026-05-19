import { ActionCard } from "../cards/ActionCard";

const actions = [
  { title: "Add Production", description: "Record a new production batch", accent: "orange" as const, disabled: true },
  { title: "Create Dispatch", description: "Create a new dispatch entry", accent: "blue" as const, href: "/dashboard/dispatches" },
  { title: "Deliveries", description: "Confirm and track deliveries", accent: "teal" as const, href: "/dashboard/deliveries" },
  { title: "Manage Inventory", description: "View and update inventory stock", accent: "green" as const, disabled: true },
  { title: "Open Masters", description: "Manage masters and settings", accent: "purple" as const, href: "/dashboard/masters" },
  { title: "Manage Plants", description: "Add or manage your plants", accent: "amber" as const, disabled: true },
  { title: "Invite User", description: "Add team members to your workspace", accent: "teal" as const, disabled: true }
];

export function QuickActions() {
  return (
    <section>
      <h3 className="mb-3 text-2xl font-semibold tracking-tight text-[#0F172A]">Quick Actions</h3>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
        {actions.map((action) => (
          <ActionCard
            key={action.title}
            title={action.title}
            description={action.description}
            href={action.href}
            disabled={action.disabled}
            accent={action.accent}
            icon={<span className="text-xs font-semibold">GO</span>}
          />
        ))}
      </div>
    </section>
  );
}
