const actions = [
  { title: "New Sale", description: "Create a new sale entry", accent: "orange" as const, href: "/dashboard/sales/new" },
  { title: "Finished Stock", description: "Check available finished goods", accent: "emerald" as const, href: "/dashboard/production/finished-stock" },
  { title: "Customer Ledger", description: "Review customer outstanding", accent: "violet" as const, href: "/dashboard/customers" }
];

export function QuickActions() {
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      {actions.map((action) => (
        <a key={action.title} href={action.href} className="rounded-2xl border border-slate-200 bg-white p-4 hover:border-slate-300">
          <p className="text-sm font-semibold text-slate-800">{action.title}</p>
          <p className="mt-1 text-xs text-slate-600">{action.description}</p>
        </a>
      ))}
    </div>
  );
}

