"use client";

import { useParams, useRouter } from "next/navigation";
import { useCustomerById } from "@/modules/master-data/hooks";
import { useCustomerPaymentQueueSync, useCustomerSummary } from "@/modules/customer/hooks";
import { CardSkeleton } from "@/components/ui/loading";
import { RetryState, EmptyState as FeedbackEmpty } from "@/components/feedback";
import { CustomerQuickLookup } from "@/modules/customer/components/CustomerQuickLookup";
import { PageBackLink } from "@/components/dashboard/navigation/PageBackLink";

export default function CustomerDetailPage() {
  useCustomerPaymentQueueSync();
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const id = params.id;

  const customer = useCustomerById(id);
  const summary = useCustomerSummary(id);

  if (customer.isLoading || summary.isLoading) {
    return <div className="space-y-4"><PageBackLink href="/dashboard/customers" label="Back to Customers" /><CardSkeleton /><CardSkeleton /></div>;
  }
  if (customer.error) return <div className="space-y-4"><PageBackLink href="/dashboard/customers" label="Back to Customers" /><RetryState message="Unable to load customer details." onRetry={() => void customer.refetch()} /></div>;
  if (!customer.data) return <div className="space-y-4"><PageBackLink href="/dashboard/customers" label="Back to Customers" /><FeedbackEmpty title="Customer not found" description="This customer may be inactive or unavailable." /></div>;

  return (
    <div className="space-y-4">
      <PageBackLink href="/dashboard/customers" label="Back to Customers" />
      <section className="rounded-2xl border border-slate-200 bg-white p-4">
        <h2 className="text-2xl font-semibold text-slate-900">{customer.data.name}</h2>
        <p className="mt-1 text-sm text-slate-600">
          {customer.data.mobile ?? "-"} | {customer.data.district ?? "-"} | GSTIN: {customer.data.gstin ?? "-"}
        </p>
        <p className="mt-1 text-xs text-slate-500">{customer.data.address ?? "-"}</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Total Sales</p>
            <p className="mt-1 text-2xl font-bold text-slate-900 font-mono">
              ₹{new Intl.NumberFormat("en-IN").format(Number(summary.data?.totalSales ?? 0))}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Total Received</p>
            <p className="mt-1 text-2xl font-bold text-emerald-600 font-mono">
              ₹{new Intl.NumberFormat("en-IN").format(Number(summary.data?.totalReceived ?? 0))}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Current Outstanding</p>
            <p className={`mt-1 text-2xl font-bold font-mono ${Number(summary.data?.currentOutstanding ?? 0) > 0 ? "text-rose-600" : "text-slate-900"}`}>
              ₹{new Intl.NumberFormat("en-IN").format(Number(summary.data?.currentOutstanding ?? 0))}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Available Advance</p>
            <p className="mt-1 text-2xl font-bold text-emerald-600 font-mono">
              ₹{new Intl.NumberFormat("en-IN").format(Number(summary.data?.availableAdvance ?? 0))}
            </p>
          </div>
        </div>

        <div className="mt-4 grid gap-2 md:grid-cols-[1fr_auto] md:items-end">
          <CustomerQuickLookup
            selectedCustomerId={id}
            onSelect={(selected) => {
              if (selected.id !== id) router.push(`/dashboard/customers/${selected.id}`);
            }}
          />
          <button className="onboard-btn-primary px-4 py-2" type="button" onClick={() => router.push(`/dashboard/customers/${id}/statement`)}>
            View Statement
          </button>
        </div>
      </section>
    </div>
  );
}
