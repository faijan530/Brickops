import { Prisma } from "@prisma/client";
import { AppError } from "../../../core/exceptions/app-error";
import { prisma } from "../../../core/prisma/client";
import { getBillingProvider } from "../provider/billing-provider.factory";
import type { ProviderCheckoutVerification } from "../provider/payment-provider";
import { BillingProviderReconciliationService } from "./billing-provider-reconciliation.service";

type RecoveryMappingRow = { id: string; tenantId: string; subscriptionId: string; provider: string; providerSubscriptionId: string; status: string; paymentMethodFamily: string | null };

export class BillingPaymentRecoveryService {
  private readonly reconciliation = new BillingProviderReconciliationService();

  async start(tenantId: string, idempotencyKey: string) {
    const context = await this.context(tenantId);
    const provider = getBillingProvider();
    const snapshot = await provider.fetchSubscription(context.mapping.providerSubscriptionId);
    if (snapshot.id !== context.mapping.providerSubscriptionId) throw new AppError("Provider subscription does not match BrickOps billing", 409, "BILLING_PROVIDER_REFERENCE_MISMATCH");
    const recoveryRequired = ["PAST_DUE", "GRACE", "SUSPENDED"].includes(context.subscription.status) || ["pending", "halted"].includes(snapshot.status);
    if (!recoveryRequired) throw new AppError("Subscription does not currently require payment recovery", 409, "BILLING_PAYMENT_RECOVERY_NOT_REQUIRED", { userMessage: "Your subscription does not currently need payment recovery. Refresh the billing page to see the latest status." });

    let checkout = await provider.preparePaymentRecoveryCheckout(context.mapping.providerSubscriptionId);
    const hostedUrl = provider.name === "razorpay" ? trustedRazorpayHostedUrl(snapshot.shortUrl) : null;
    const paymentMethod = (snapshot.paymentMethodFamily ?? context.mapping.paymentMethodFamily ?? "").toUpperCase();
    if ((snapshot.status === "pending" || snapshot.status === "halted") && hostedUrl) {
      checkout = { provider: provider.name, providerSubscriptionId: context.mapping.providerSubscriptionId, mode: "HOSTED_PAGE", publicKey: checkout.publicKey, subscriptionCardChange: false, hostedUrl };
    } else if (provider.name === "razorpay" && ["UPI", "UPI_AUTOPAY", "EMANDATE"].includes(paymentMethod)) {
      throw new AppError("Secure hosted recovery link is unavailable for this mandate", 503, "BILLING_PAYMENT_RECOVERY_LINK_UNAVAILABLE", {
        userMessage: "Secure payment recovery is temporarily unavailable for this mandate. Please retry shortly; your existing BrickOps data remains safe."
      });
    }

    const eventKey = `payment-recovery-start-${idempotencyKey}`.slice(0, 120);
    await prisma.subscriptionEvent.upsert({
      where: { tenantId_idempotencyKey: { tenantId, idempotencyKey: eventKey } },
      create: { tenantId, subscriptionId: context.subscription.id, eventType: "PAYMENT_RECOVERY_STARTED", previousStatus: context.subscription.status, newStatus: context.subscription.status, reason: "Tenant owner started self-serve subscription payment recovery", idempotencyKey: eventKey, metadata: { provider: provider.name, providerSubscriptionId: context.mapping.providerSubscriptionId, providerStatus: snapshot.status, paymentMethodFamily: snapshot.paymentMethodFamily, recoveryMode: checkout.mode ?? "CHECKOUT" } },
      update: {}
    });
    return {
      checkout: { provider: checkout.provider, providerSubscriptionId: checkout.providerSubscriptionId, mode: checkout.mode ?? "CHECKOUT", publicKey: checkout.publicKey, subscriptionCardChange: checkout.subscriptionCardChange, hostedUrl: checkout.hostedUrl ?? null },
      providerStatus: snapshot.status,
      internalStatus: context.subscription.status,
      message: checkout.hostedUrl ? "Complete payment recovery on Razorpay's secure subscription page, then return to BrickOps and refresh." : "Update the payment method in secure checkout. BrickOps restores paid access only after provider payment reconciliation."
    };
  }

  async confirm(tenantId: string, input: ProviderCheckoutVerification) {
    const context = await this.context(tenantId);
    const provider = getBillingProvider();
    if (input.providerSubscriptionId !== context.mapping.providerSubscriptionId) throw new AppError("Payment subscription does not match this tenant", 400, "BILLING_PROVIDER_REFERENCE_MISMATCH");
    const verified = await provider.verifyCheckout(input);
    if (!verified) throw new AppError("Payment recovery verification failed", 400, "BILLING_SIGNATURE_INVALID");
    const payment = await provider.fetchPayment(input.providerPaymentId);
    if (payment.id !== input.providerPaymentId || (payment.subscriptionId && payment.subscriptionId !== input.providerSubscriptionId)) throw new AppError("Recovered payment does not match subscription", 409, "BILLING_PROVIDER_REFERENCE_MISMATCH");
    const eventKey = `payment-recovery-confirmed-${provider.name}-${input.providerPaymentId}`.slice(0, 120);
    await prisma.subscriptionEvent.upsert({
      where: { tenantId_idempotencyKey: { tenantId, idempotencyKey: eventKey } },
      create: { tenantId, subscriptionId: context.subscription.id, eventType: "PAYMENT_RECOVERY_AUTHORIZATION_VERIFIED", previousStatus: context.subscription.status, newStatus: context.subscription.status, reason: "Tenant owner completed provider-verified payment recovery authorization", idempotencyKey: eventKey, metadata: { provider: provider.name, providerSubscriptionId: input.providerSubscriptionId, providerPaymentId: input.providerPaymentId } },
      update: {}
    });
    const reconciliation = await this.reconciliation.reconcileOne(input.providerSubscriptionId, "PAYMENT_RECOVERY");
    const refreshed = await prisma.tenantSubscription.findUnique({ where: { tenantId } });
    return { verified: true, subscriptionStatus: refreshed?.status ?? context.subscription.status, restored: refreshed?.status === "ACTIVE", reconciliation };
  }

  async reconcileNow(tenantId: string) {
    const context = await this.context(tenantId);
    return this.reconciliation.reconcileOne(context.mapping.providerSubscriptionId, "PAYMENT_RECOVERY");
  }

  private async context(tenantId: string) {
    const subscription = await prisma.tenantSubscription.findUnique({ where: { tenantId } });
    if (!subscription) throw new AppError("Subscription not found", 404, "SUBSCRIPTION_NOT_FOUND");
    const mappings = await prisma.$queryRaw<RecoveryMappingRow[]>(Prisma.sql`
      SELECT "id", "tenantId", "subscriptionId", "provider", "providerSubscriptionId", "status", "paymentMethodFamily" FROM billing."ProviderSubscription" WHERE "tenantId" = ${tenantId}::uuid AND "subscriptionId" = ${subscription.id}::uuid AND "status" <> 'CANCELLED' ORDER BY "updatedAt" DESC LIMIT 1
    `);
    const mapping = mappings[0];
    if (!mapping) throw new AppError("Provider subscription is missing", 409, "BILLING_PROVIDER_SUBSCRIPTION_NOT_FOUND");
    const provider = getBillingProvider();
    if (mapping.provider !== provider.name) throw new AppError("Payment provider mismatch", 409, "BILLING_PROVIDER_REFERENCE_MISMATCH");
    return { subscription, mapping };
  }
}

function trustedRazorpayHostedUrl(value: string | null) {
  if (!value) return null;
  try {
    const url = new URL(value); const host = url.hostname.toLowerCase();
    if (url.protocol !== "https:") return null;
    if (host === "rzp.io" || host.endsWith(".rzp.io") || host === "razorpay.com" || host.endsWith(".razorpay.com")) return url.toString();
    return null;
  } catch { return null; }
}
