"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { ArrowLeft, CheckCircle2, CreditCard, LockKeyhole, ReceiptText, ShieldCheck } from "lucide-react";
import { fetchPublicPlans, type PublicPlan } from "@/modules/marketing/public-api";
import {
  confirmCheckout,
  createCheckout,
  getBillingAccount,
  updateBillingAccount,
  type BillingAccountInput,
  type CheckoutCreateResult
} from "@/modules/subscription/api";
import { useAuthStore } from "@/store/auth.store";
import { getErrorMessage } from "@/utils/error";

type RazorpaySuccess = {
  razorpay_payment_id: string;
  razorpay_subscription_id: string;
  razorpay_signature: string;
};

type RazorpayOptions = {
  key: string;
  subscription_id: string;
  name: string;
  description: string;
  currency: string;
  amount?: number;
  handler: (response: RazorpaySuccess) => void | Promise<void>;
  modal?: { ondismiss?: () => void };
  notes?: Record<string, string>;
  theme?: { color?: string };
};

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => { open: () => void };
  }
}

const emptyBilling: BillingAccountInput = {
  billingName: "",
  billingEmail: null,
  billingMobile: "",
  gstin: null,
  addressLine1: null,
  addressLine2: null,
  city: null,
  state: null,
  stateCode: null,
  postalCode: null
};

export default function CheckoutPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-950 p-8 text-white">Loading checkout...</div>}>
      <CheckoutContent />
    </Suspense>
  );
}

function CheckoutContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const accessToken = useAuthStore((state) => state.accessToken);
  const [hydrated, setHydrated] = useState(() => useAuthStore.persist.hasHydrated());
  const [plans, setPlans] = useState<PublicPlan[]>([]);
  const [billing, setBilling] = useState<BillingAccountInput>(emptyBilling);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [checkout, setCheckout] = useState<CheckoutCreateResult | null>(null);
  const [paymentState, setPaymentState] = useState<"idle" | "preparing" | "awaiting" | "confirming" | "cancelled" | "error">("idle");

  const planCode = (searchParams.get("plan") ?? "").trim().toUpperCase();
  const billingCycle = searchParams.get("cycle") === "MONTHLY" ? "MONTHLY" : "YEARLY";

  useEffect(() => {
    if (hydrated) return;
    return useAuthStore.persist.onFinishHydration(() => setHydrated(true));
  }, [hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    if (!accessToken) {
      const next = encodeURIComponent(`/checkout?plan=${encodeURIComponent(planCode)}&cycle=${billingCycle}`);
      router.replace(`/register?plan=${encodeURIComponent(planCode || "FREE")}&cycle=${billingCycle}&next=${next}`);
      return;
    }
    if (!planCode || planCode === "FREE") {
      router.replace(planCode === "FREE" ? "/onboarding/plant" : "/pricing");
      return;
    }

    let active = true;
    setLoading(true);
    Promise.all([fetchPublicPlans(), getBillingAccount()])
      .then(([publicPlans, account]) => {
        if (!active) return;
        setPlans(publicPlans);
        setBilling({
          billingName: account.billingName,
          billingEmail: account.billingEmail,
          billingMobile: account.billingMobile,
          gstin: account.gstin,
          addressLine1: account.addressLine1,
          addressLine2: account.addressLine2,
          city: account.city,
          state: account.state,
          stateCode: account.stateCode,
          postalCode: account.postalCode
        });
        setError(null);
      })
      .catch((err) => active && setError(getErrorMessage(err, "Unable to prepare secure checkout.")))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [accessToken, billingCycle, hydrated, planCode, router]);

  const plan = useMemo(() => plans.find((row) => row.code === planCode), [plans, planCode]);
  const publicPrice = useMemo(() => plan?.prices.find((price) => price.billingCycle === billingCycle), [plan, billingCycle]);

  const updateField = (field: keyof BillingAccountInput, value: string) => {
    setBilling((current) => ({ ...current, [field]: value.trim() === "" ? null : value }));
    setCheckout(null);
  };

  const reviewTotal = async () => {
    if (!billing.billingName?.trim() || !billing.billingMobile?.trim()) {
      setError("Billing name and mobile number are required before payment review.");
      return;
    }
    try {
      setError(null);
      setPaymentState("preparing");
      await updateBillingAccount({
        ...billing,
        billingName: billing.billingName.trim(),
        billingEmail: billing.billingEmail?.trim() || null,
        billingMobile: billing.billingMobile.trim(),
        gstin: billing.gstin?.trim().toUpperCase() || null,
        addressLine1: billing.addressLine1?.trim() || null,
        addressLine2: billing.addressLine2?.trim() || null,
        city: billing.city?.trim() || null,
        state: billing.state?.trim() || null,
        stateCode: billing.stateCode?.trim() || null,
        postalCode: billing.postalCode?.trim() || null
      });

      const storageKey = `brickops-checkout:${planCode}:${billingCycle}`;
      let idempotencyKey = sessionStorage.getItem(storageKey);
      if (!idempotencyKey) {
        idempotencyKey = `web-${crypto.randomUUID()}`;
        sessionStorage.setItem(storageKey, idempotencyKey);
      }
      const result = await createCheckout({ planCode, billingCycle, idempotencyKey });
      setCheckout(result);
      setPaymentState("idle");
    } catch (err) {
      setPaymentState("error");
      setError(getErrorMessage(err, "Unable to calculate the final subscription total."));
    }
  };

  const continueToPayment = async () => {
    if (!checkout?.providerCheckout) {
      setError("Secure payment is not ready yet. Please review the final total again.");
      return;
    }

    const provider = checkout.providerCheckout;
    if (provider.provider === "stub") {
      try {
        setPaymentState("confirming");
        await confirmCheckout(checkout.checkout.id, {
          providerSubscriptionId: provider.providerSubscriptionId,
          providerPaymentId: `pay_stub_${checkout.checkout.id.replace(/-/g, "")}`,
          providerSignature: "stub-valid-signature"
        });
        router.push(`/checkout/success?checkoutId=${encodeURIComponent(checkout.checkout.id)}`);
      } catch (err) {
        setPaymentState("error");
        setError(getErrorMessage(err, "Unable to confirm the test payment."));
      }
      return;
    }

    try {
      setPaymentState("preparing");
      await loadRazorpay();
      if (!window.Razorpay) throw new Error("Secure checkout failed to load");

      const instance = new window.Razorpay({
        key: provider.publicKey,
        subscription_id: provider.providerSubscriptionId,
        name: "BrickOps by JASIQ Labs",
        description: `${plan?.name ?? planCode} ${billingCycle === "YEARLY" ? "annual" : "monthly"} subscription`,
        currency: provider.currency,
        amount: provider.amountMinor,
        theme: { color: "#E9500E" },
        notes: { brickopsCheckoutId: checkout.checkout.id },
        modal: {
          ondismiss: () => {
            setPaymentState("cancelled");
            setError(null);
          }
        },
        handler: async (response) => {
          try {
            setPaymentState("confirming");
            await confirmCheckout(checkout.checkout.id, {
              providerSubscriptionId: response.razorpay_subscription_id,
              providerPaymentId: response.razorpay_payment_id,
              providerSignature: response.razorpay_signature
            });
            router.push(`/checkout/success?checkoutId=${encodeURIComponent(checkout.checkout.id)}`);
          } catch (err) {
            setPaymentState("error");
            setError(getErrorMessage(err, "Payment was submitted, but secure confirmation is still pending. Please do not pay again."));
          }
        }
      });
      setPaymentState("awaiting");
      instance.open();
    } catch (err) {
      setPaymentState("error");
      setError(getErrorMessage(err, "Unable to open secure payment. Your account and selected plan are safe."));
    }
  };

  if (!hydrated || loading) {
    return <CheckoutLoading />;
  }

  if (!plan || !publicPrice) {
    return (
      <div className="min-h-screen bg-[#F7F9FC] px-4 py-16">
        <div className="mx-auto max-w-xl rounded-[28px] border border-slate-200 bg-white p-8 text-center shadow-sm">
          <h1 className="text-2xl font-bold text-slate-950">This plan is not available for self-serve checkout</h1>
          <p className="mt-3 text-slate-600">Please return to current pricing and choose an available plan.</p>
          <Link href="/pricing" className="mt-6 inline-flex min-h-12 items-center rounded-2xl bg-[#E9500E] px-5 font-semibold text-white">Back to Pricing</Link>
        </div>
      </div>
    );
  }

  const final = checkout?.checkout;

  return (
    <div className="min-h-screen bg-[#F7F9FC] text-[#14213A]">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex min-h-20 max-w-[1180px] items-center justify-between gap-4 px-4 sm:px-6">
          <div>
            <Link href="/" className="text-xl font-bold text-[#0F1B33]">Brick<span className="text-[#E9500E]">Ops</span></Link>
            <p className="text-xs font-medium text-slate-500">Secure Subscription Checkout</p>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <Link href="/pricing" className="inline-flex min-h-11 items-center rounded-xl px-3 font-semibold text-slate-600 hover:bg-slate-100"><ArrowLeft className="mr-1.5 h-4 w-4" />Pricing</Link>
            <Link href="/contact" className="hidden font-semibold text-slate-600 sm:inline">Need help?</Link>
          </div>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-[1180px] gap-7 px-4 py-8 sm:px-6 lg:grid-cols-[minmax(0,1fr)_390px] lg:py-12">
        <div className="space-y-6">
          <section className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-[0_18px_50px_rgba(15,23,42,0.05)] sm:p-7">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 flex-none items-center justify-center rounded-2xl bg-orange-50 text-orange-700"><CreditCard className="h-5 w-5" /></div>
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-orange-700">Step 1 · Billing details</p>
                <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">Review your billing identity</h1>
                <p className="mt-2 text-sm leading-6 text-slate-600">We use these details only for subscription billing and invoice/receipt records. Your factory operational data is not requested here.</p>
              </div>
            </div>

            <div className="mt-7 grid gap-4 sm:grid-cols-2">
              <Field label="Billing name" required value={billing.billingName ?? ""} onChange={(v) => updateField("billingName", v)} />
              <Field label="Mobile" required inputMode="numeric" value={billing.billingMobile ?? ""} onChange={(v) => updateField("billingMobile", v)} />
              <Field label="Billing email" type="email" value={billing.billingEmail ?? ""} onChange={(v) => updateField("billingEmail", v)} />
              <Field label="GSTIN (optional)" value={billing.gstin ?? ""} onChange={(v) => updateField("gstin", v.toUpperCase())} />
              <Field label="Address line 1" value={billing.addressLine1 ?? ""} onChange={(v) => updateField("addressLine1", v)} />
              <Field label="Address line 2" value={billing.addressLine2 ?? ""} onChange={(v) => updateField("addressLine2", v)} />
              <Field label="City" value={billing.city ?? ""} onChange={(v) => updateField("city", v)} />
              <Field label="State" value={billing.state ?? ""} onChange={(v) => updateField("state", v)} />
              <Field label="State code" inputMode="numeric" value={billing.stateCode ?? ""} onChange={(v) => updateField("stateCode", v)} />
              <Field label="PIN code" inputMode="numeric" value={billing.postalCode ?? ""} onChange={(v) => updateField("postalCode", v)} />
            </div>

            <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm leading-6 text-slate-600">
              <strong className="text-slate-900">Why GST/address?</strong> They are used only when needed to calculate place-of-supply and generate the correct subscription invoice. Historical invoices remain unchanged if you edit these details later.
            </div>
          </section>

          {paymentState === "cancelled" ? (
            <StatusCard tone="warning" title="Payment not completed" text="Your account, selected plan and checkout are saved. You can retry payment without creating a duplicate subscription." />
          ) : null}
          {paymentState === "confirming" ? (
            <StatusCard tone="info" title="Confirming payment securely…" text="Please do not pay again. BrickOps is verifying the provider payment before activating your subscription." />
          ) : null}
          {error ? <StatusCard tone="error" title="We could not continue" text={error} /> : null}
        </div>

        <aside className="lg:sticky lg:top-6 lg:self-start">
          <div className="overflow-hidden rounded-[28px] border border-slate-200 bg-white shadow-[0_22px_70px_rgba(15,23,42,0.08)]">
            <div className="border-b border-slate-200 bg-[#0F1B33] p-6 text-white">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-orange-300">Selected plan</p>
              <div className="mt-2 flex items-end justify-between gap-3">
                <div><h2 className="text-2xl font-bold">{plan.name}</h2><p className="mt-1 text-sm text-slate-300">{billingCycle === "YEARLY" ? "Annual billing" : "Monthly billing"}</p></div>
                <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold">{plan.maxPlants ?? "Flexible"} plant{plan.maxPlants === 1 ? "" : "s"}</span>
              </div>
            </div>

            <div className="p-6">
              <SummaryRow label="Base price" value={formatMoney(final?.subtotal ?? publicPrice.amount, publicPrice.currency)} />
              {final ? <>
                <SummaryRow label="Discount" value={final.discountAmount > 0 ? `−${formatMoney(final.discountAmount, final.currency)}` : "₹0"} />
                <SummaryRow label="Tax" value={formatMoney(final.taxAmount, final.currency)} />
                <div className="my-4 border-t border-slate-200" />
                <SummaryRow label="Amount due now" value={formatMoney(final.totalDue, final.currency)} strong />
              </> : (
                <div className="mt-4 rounded-2xl bg-orange-50 p-3 text-xs leading-5 text-orange-900">Final tax and payable amount will be calculated by BrickOps after your billing details are reviewed.</div>
              )}

              <div className="mt-6 space-y-3 text-sm text-slate-600">
                <Trust icon={<LockKeyhole className="h-4 w-4" />} text="Payment details stay with the secure provider." />
                <Trust icon={<ReceiptText className="h-4 w-4" />} text="Invoice and payment receipt are created after confirmation." />
                <Trust icon={<ShieldCheck className="h-4 w-4" />} text="Browser success alone never activates a paid plan." />
              </div>

              {!final ? (
                <button type="button" onClick={reviewTotal} disabled={paymentState === "preparing"} className="mt-7 min-h-[54px] w-full rounded-2xl bg-[#E9500E] px-5 font-semibold text-white shadow-[0_16px_36px_rgba(233,80,14,0.22)] hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-60">
                  {paymentState === "preparing" ? "Calculating secure total…" : "Review Final Total"}
                </button>
              ) : (
                <button type="button" onClick={continueToPayment} disabled={paymentState === "preparing" || paymentState === "confirming"} className="mt-7 min-h-[54px] w-full rounded-2xl bg-[#E9500E] px-5 font-semibold text-white shadow-[0_16px_36px_rgba(233,80,14,0.22)] hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-60">
                  {paymentState === "preparing" ? "Opening secure payment…" : paymentState === "confirming" ? "Confirming payment…" : "Continue to Secure Payment"}
                </button>
              )}
              <p className="mt-3 text-center text-xs leading-5 text-slate-500">You will see the exact server-calculated total before the payment provider opens.</p>
            </div>
          </div>
        </aside>
      </main>
    </div>
  );
}

function Field({ label, value, onChange, required, type = "text", inputMode }: { label: string; value: string; onChange: (value: string) => void; required?: boolean; type?: string; inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"] }) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-semibold text-slate-800">{label}{required ? <span className="ml-1 text-red-500">*</span> : null}</span>
      <input type={type} inputMode={inputMode} value={value} onChange={(event) => onChange(event.target.value)} className="min-h-[52px] w-full rounded-2xl border border-slate-300 bg-white px-4 text-slate-950 outline-none transition focus:border-orange-600 focus:ring-4 focus:ring-orange-100" />
    </label>
  );
}

function SummaryRow({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return <div className={`flex items-center justify-between gap-4 py-2 ${strong ? "text-base font-bold text-slate-950" : "text-sm text-slate-600"}`}><span>{label}</span><span>{value}</span></div>;
}

function Trust({ icon, text }: { icon: React.ReactNode; text: string }) {
  return <div className="flex gap-2.5"><span className="mt-0.5 text-emerald-600">{icon}</span><span>{text}</span></div>;
}

function StatusCard({ tone, title, text }: { tone: "warning" | "info" | "error"; title: string; text: string }) {
  const classes = tone === "warning" ? "border-amber-200 bg-amber-50 text-amber-900" : tone === "error" ? "border-red-200 bg-red-50 text-red-800" : "border-blue-200 bg-blue-50 text-blue-900";
  return <div role="status" className={`rounded-[22px] border p-5 ${classes}`}><p className="font-bold">{title}</p><p className="mt-1 text-sm leading-6">{text}</p></div>;
}

function CheckoutLoading() {
  return <div className="min-h-screen bg-[#F7F9FC] px-4 py-10"><div className="mx-auto grid max-w-[1180px] gap-6 lg:grid-cols-[1fr_390px]"><div className="h-[560px] animate-pulse rounded-[28px] bg-slate-200" /><div className="h-[430px] animate-pulse rounded-[28px] bg-slate-200" /></div></div>;
}

function formatMoney(amount: number, currency: string) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency, maximumFractionDigits: 2 }).format(amount);
}

function loadRazorpay() {
  if (window.Razorpay) return Promise.resolve();
  return new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[data-brickops-razorpay="true"]');
    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error("Razorpay checkout failed to load")), { once: true });
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.dataset.brickopsRazorpay = "true";
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Razorpay checkout failed to load"));
    document.body.appendChild(script);
  });
}
